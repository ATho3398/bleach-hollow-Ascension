// 갈래 지도 모험 연결 (GDD 6-17 v6.294, C.593 2단계): 일반 모험을 바퀴 대신 지도로 — 출발 전 타일 최대 5개 · 칸 종류대로 처리 · 자동 모드(갈림길 무작위) ·
// 소모품 한 판 3번·휴식 칸 충전 · 귀환 = 휴식 칸에서만 · 지도 세기(C.597 bossScale·restHeal) · 보스를 이기면 지도 클리어 귀환 · 중간 저장 · 런 로그(시드·지나온 칸·자동 여부)
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import {
  BOSS_NODE_ID, abortExpedition, advance, botBranchPick, branchChoices, branchMapOf, buildRunRecord, canAbort, chooseContinue, chooseRelease, chooseReturn, createExpedition,
  enterBranchNode, finishBattle, finishRest, lapItemUsed, markLapItem, pickBranchTiles, playExpedition, restoreExpedition, serializeExpedition, setBranchAuto, startBattle,
  type ExpeditionState,
} from '../src/engine/expedition';

const DECK = ['prey-nest-a', 'prey-nest-a', 'elite-den-a', 'env-fog', 'rest-a', 'prey-nest-b', 'env-ruin', 'elite-den-b'];
const mk = (over: Partial<Parameters<typeof createExpedition>[0]> = {}) =>
  createExpedition({ factionId: 'hollow', seed: 11, hunger: 10, condition: 100, deck: DECK, branch: true, ...over });
const BM = BALANCE.provisional.branchMap;

function winBattle(exp: ExpeditionState): void {
  const b = startBattle(exp);
  b.enemy.hp = 0;
  b.status = 'won';
  finishBattle(exp, b);
  if (exp.phase === 'absorb') chooseRelease(exp);
}

describe('지도 모드 켜기', () => {
  it('branch: true = 지도(바퀴 1·떠돌이 칸 없음) · 스토리·튜토리얼·토벌전은 무시', () => {
    const e = mk();
    expect(e.branch).toMatchObject({ at: null, visited: [], auto: false, picked: [], itemCharges: BM.itemCharges });
    expect(e.maxLaps).toBe(1);
    expect(e.wildCells).toEqual([]);
    expect(branchMapOf(e)!.start).toEqual(branchChoices(e));
    expect(createExpedition({ factionId: 'hollow', seed: 11, hunger: 10, condition: 100, deck: DECK }).branch).toBeUndefined();
    expect(mk({ tutorial: true }).branch).toBeUndefined();
    expect(mk({ branch: { auto: true } }).branch!.auto).toBe(true);
  });
  it('같은 시드 = 같은 지도', () => {
    expect(branchMapOf(mk())).toEqual(branchMapOf(mk()));
    expect(branchMapOf(mk({ seed: 12 }))).not.toEqual(branchMapOf(mk()));
  });
});

describe('출발 전 타일 고르기 (최대 5)', () => {
  it('가진 타일 안에서 · 5개 넘으면 거절 · 출발 뒤엔 못 바꿈', () => {
    const e = mk();
    expect(pickBranchTiles(e, DECK.slice(0, 6)).ok).toBe(false);
    expect(pickBranchTiles(e, ['event-merchant']).ok).toBe(false);
    expect(pickBranchTiles(e, ['prey-nest-a', 'prey-nest-a', 'rest-a']).ok).toBe(true);
    expect(pickBranchTiles(e, ['prey-nest-a', 'prey-nest-a', 'prey-nest-a']).ok).toBe(false); // 가진 2장보다 많이
    enterBranchNode(e, branchChoices(e)[0]!);
    expect(pickBranchTiles(e, []).ok).toBe(false);
  });
});

describe('칸 처리', () => {
  it('1층 = 전투 · 고를 수 없는 칸은 오류 · 지나온 칸 기록', () => {
    const e = mk();
    const m = branchMapOf(e)!;
    expect(() => enterBranchNode(e, BOSS_NODE_ID)).toThrow(/갈 수 없는/);
    const first = branchChoices(e)[0]!;
    const ev = enterBranchNode(e, first)!;
    expect(ev.kind).toBe('battle');
    expect(e.phase).toBe('battle');
    expect(e.branch!.visited).toEqual([first]);
    expect(m.nodes[first]!.kind).toBe('battle');
    winBattle(e);
    expect(branchChoices(e)).toEqual(m.nodes[first]!.next);
  });
  it('수동 모드에선 advance 가 기다린다(null) · 자동 모드는 시드 난수로 고른다(결정적)', () => {
    const e = mk();
    expect(advance(e)).toBeNull();
    expect(e.branch!.visited).toEqual([]);
    setBranchAuto(e, true);
    const a = mk({ branch: { auto: true } });
    const b = mk({ branch: { auto: true } });
    advance(a);
    advance(b);
    expect(a.branch!.visited).toEqual(b.branch!.visited);
    expect(a.branch!.autoPicks).toBe(1);
  });
  it('휴식 칸 = 회복 뒤 귀환/계속 창 · 소모품 +1 충전(최대 3) · 귀환은 휴식 칸에서만', () => {
    const e = mk();
    expect(canAbort(e)).toBe(false); // 걷기 중 귀환 없음
    e.branch!.itemCharges = 1;
    e.phase = 'rest';
    expect(canAbort(e)).toBe(true);
    finishRest(e);
    expect(e.phase).toBe('nest-choice');
    expect(e.branch!.itemCharges).toBe(2);
    chooseContinue(e);
    expect(e.phase).toBe('moving');
    expect(e.lap).toBe(1);
    e.phase = 'rest';
    finishRest(e);
    chooseReturn(e);
    expect(e.endReason).toBe('returned');
  });
  it('지도 세기 (C.597): 휴식 칸 체력 + restHeal · 보스 = 장 보스 × bossScale', () => {
    expect(BM.restHeal).toBe(0.35);
    expect(BM.bossScale).toBe(0.6);
    const e = mk();
    e.hpFraction = 0.2;
    e.phase = 'rest';
    finishRest(e);
    const lapOnly = mk({ branch: undefined });
    lapOnly.hpFraction = 0.2;
    lapOnly.phase = 'rest';
    finishRest(lapOnly);
    expect(e.hpFraction! - lapOnly.hpFraction!).toBeCloseTo(BM.restHeal, 5);
    // 보스: 같은 몸·같은 ★ 에서 지도 보스 체력 = 장 보스 체력 × bossScale
    const m = branchMapOf(e)!;
    const last = Object.values(m.nodes).find((n) => n.floor === m.floors)!;
    e.phase = 'moving';
    e.branch!.at = last.id;
    enterBranchNode(e, BOSS_NODE_ID);
    const mapBoss = startBattle(e).enemy.maxHp;
    const raw = mk({ branch: undefined });
    raw.freeBoss!.appear = { bossId: e.freeBoss!.appear!.bossId, lap: raw.lap, cell: 1 };
    let full = 0;
    for (let i = 0; i < 12 && raw.phase !== 'ended'; i++) {
      const ev = advance(raw);
      if (raw.phase === 'battle') { full = startBattle(raw).enemy.maxHp; break; }
      if (!ev) break;
    }
    expect(full).toBeGreaterThan(0);
    expect(mapBoss / full).toBeCloseTo(BM.bossScale, 2);
  });
  it('소모품 = 한 판 3번 (바퀴 1번 규칙 대신)', () => {
    const e = mk();
    for (let i = 0; i < BM.itemCharges; i++) {
      expect(lapItemUsed(e)).toBe(false);
      expect(markLapItem(e, 'item-x', 'walk')).toBe(true);
    }
    expect(lapItemUsed(e)).toBe(true);
    expect(markLapItem(e, 'item-x', 'walk')).toBe(false);
  });
  it('걷기 중 [귀환하기]는 막힘 (abortExpedition)', () => {
    const e = mk();
    expect(() => abortExpedition(e)).toThrow();
  });
});

describe('봇으로 한 판 끝까지', () => {
  it('수동(봇 길 고르기) · 자동 모두 지도 클리어 또는 패배로 끝나고, 런 로그에 시드·지나온 칸·자동 여부', () => {
    for (const auto of [false, true]) {
      for (const seed of [1, 2, 3]) {
        const e = playExpedition(mk({ seed, branch: { auto } }), { returnAfterLap: 1, fullHp: true });
        expect(e.phase).toBe('ended');
        expect(['map-clear', 'battle-lost', 'exhausted']).toContain(e.endReason);
        const m = branchMapOf(e)!;
        const v = e.branch!.visited;
        expect(v.length).toBeGreaterThan(0);
        // 지나온 칸은 이어진 길
        expect(m.start).toContain(v[0]);
        for (let i = 1; i < v.length; i++) expect(m.nodes[v[i - 1]!]!.next).toContain(v[i]);
        if (e.endReason === 'map-clear') expect(v[v.length - 1]).toBe(BOSS_NODE_ID);
        const rec = buildRunRecord(e);
        expect(rec.map).toMatchObject({ seed: e.branch!.seed, visited: v, auto, picked: DECK.slice(0, BM.picksMax) });
        if (auto) expect(rec.map!.autoPicks).toBe(v.length);
      }
    }
  });
  it('봇 길 고르기: 체력 낮으면 휴식 먼저, 여유 있으면 강적 먼저', () => {
    const e = mk({ seed: 5 });
    const m = branchMapOf(e)!;
    const fake = Object.values(m.nodes).find((n) => n.next.some((c) => m.nodes[c]!.kind === 'rest') && n.next.some((c) => m.nodes[c]!.kind !== 'rest'));
    if (!fake) return;
    e.hpFraction = 0.2;
    expect(m.nodes[botBranchPick(e, fake.next)]!.kind).toBe('rest');
    e.hpFraction = 1;
    expect(m.nodes[botBranchPick(e, fake.next)]!.kind).not.toBe('rest');
  });
});

describe('중간 저장', () => {
  it('지도 상태가 그대로 왕복 · 손상된 지도 칸은 corrupt', () => {
    const e = mk();
    pickBranchTiles(e, ['rest-a']);
    enterBranchNode(e, branchChoices(e)[0]!);
    const snap = JSON.parse(JSON.stringify(serializeExpedition(e, 1)));
    const r = restoreExpedition(snap);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.exp.branch).toEqual(e.branch);
      expect(branchMapOf(r.exp)).toEqual(branchMapOf(e));
    }
    snap.exp.branch.visited = 'x';
    expect(restoreExpedition(snap)).toMatchObject({ ok: false, reason: 'corrupt' });
  });
});

describe('세이브 형식 106 (C.597)', () => {
  it('105 → 106: 값 변환 없음 — 새 칸(원정 중간 저장 branch · 런 로그 map)은 없어도 되는 칸', async () => {
    const { SAVE_FORMAT_VERSION, SAVE_MIGRATIONS, migrateSave, newSaveData } = await import('../src/game');
    expect(SAVE_FORMAT_VERSION).toBe(107);
    expect(SAVE_MIGRATIONS[105]).toBeTypeOf('function');
    const old = JSON.parse(JSON.stringify(newSaveData('hollow', 1)));
    old.meta.format = 105;
    const m = migrateSave(old)!;
    expect(m.meta.format).toBe(107);
    expect(m.activeExpedition ?? null).toBeNull();
  });
});
