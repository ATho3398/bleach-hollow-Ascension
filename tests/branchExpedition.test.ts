// 미로 모험 연결 (GDD 6-17 v6.311~ 사각 미로, C.609 2단계 — 옛 갈래 지도 C.593 시험 자리): 일반 모험 = 사각 미로 한 판 ·
// 칸 = 걸음 · 갈림길이 아니면 자동으로 걷고 갈림길에서만 카드(수동 = 기다림, 자동 = 무작위) · 칸 내용대로 · 목적지(보스/출구) = 클리어 ·
// 체크포인트(귀환/계속 — 고정 던전은 다음에 거기서) · 고정 던전 간 칸 기억 · 소모품 한 판 3번 · 런 로그(시드·밟은 칸·카드·자동) · 세이브 형식 108
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getMazeDungeon } from '../src/data/maze';
import {
  abortExpedition, advance, botBranchPick, branchChoices, branchMapOf, buildRunRecord, canAbort, chooseContinue, chooseRelease, chooseReturn, createExpedition,
  enterBranchNode, finishBattle, finishRest, lapItemUsed, markLapItem, mazeChoices, mazeHint, pickBranchTiles, playExpedition, restoreExpedition, serializeExpedition,
  resolveEvent, setBranchAuto, startBattle, type ExpeditionState,
} from '../src/engine/expedition';
import { SAVE_FORMAT_VERSION, SAVE_MIGRATIONS, migrateSave, newSaveData, rememberMaze, sanitizeMazeMemory } from '../src/game';

const DECK = ['prey-nest-a', 'prey-nest-a', 'elite-den-a', 'env-fog', 'rest-a', 'prey-nest-b', 'env-ruin', 'elite-den-b'];
const mk = (over: Partial<Parameters<typeof createExpedition>[0]> = {}) =>
  createExpedition({ factionId: 'hollow', seed: 11, hunger: 10, condition: 100, deck: DECK, branch: true, ...over });
const MZ = BALANCE.provisional.maze;

function winBattle(exp: ExpeditionState): void {
  const b = startBattle(exp);
  b.enemy.hp = 0;
  b.status = 'won';
  finishBattle(exp, b);
  if (exp.phase === 'absorb') chooseRelease(exp);
}
/** 걷기 중이 될 때까지 전투·휴식·이벤트·체크포인트를 넘긴다(계속) */
function settle(exp: ExpeditionState): void {
  for (let g = 0; g < 10 && exp.phase !== 'moving' && exp.phase !== 'ended'; g++) {
    if (exp.phase === 'battle') winBattle(exp);
    else if (exp.phase === 'rest') finishRest(exp);
    else if (exp.phase === 'nest-choice') chooseContinue(exp);
    else if (exp.phase === 'event') {
      exp.eventPending = null; // 이벤트를 넘긴다 (C.742: 미로 모양이 바뀌어 이벤트 칸 바로 뒤가 갈림길이 되는 시드 — 걸린 이벤트가 남으면 중간 저장 검사가 손상으로 봄)
      exp.phase = 'moving';
    }
  }
}
/** 다음 갈림길까지 걷는다 (자동 걸음 + 칸 처리). 갈림길이면 그 선택지, 끝나면 [] */
function toJunction(exp: ExpeditionState): string[] {
  for (let g = 0; g < 500 && exp.phase !== 'ended'; g++) {
    settle(exp);
    if (exp.phase !== 'moving') continue;
    const ch = branchChoices(exp);
    if (ch.length) return ch;
    if (advance(exp) === null && exp.phase === 'moving') return [];
  }
  return [];
}

describe('미로 모드 켜기', () => {
  it('branch: true = 미로(바퀴 1·떠돌이 칸 없음) · 출발 칸에서 시작 · 스토리·튜토리얼은 무시', () => {
    const e = mk();
    const m = branchMapOf(e)!;
    expect(e.branch).toMatchObject({ at: m.start, visited: [m.start], auto: false, picked: [], itemCharges: MZ.itemCharges, cards: [], dungeon: null, known: [] });
    expect(e.maxLaps).toBe(1);
    expect(e.wildCells).toEqual([]);
    expect(m.width * m.height).toBe(MZ.size[0] * MZ.size[1]);
    expect(createExpedition({ factionId: 'hollow', seed: 11, hunger: 10, condition: 100, deck: DECK }).branch).toBeUndefined();
    expect(mk({ tutorial: true }).branch).toBeUndefined();
    expect(mk({ branch: { auto: true } }).branch!.auto).toBe(true);
  });
  it('같은 시드 = 같은 미로 · 다른 시드 = 다른 미로', () => {
    expect(branchMapOf(mk())).toEqual(branchMapOf(mk()));
    expect(branchMapOf(mk({ seed: 12 }))).not.toEqual(branchMapOf(mk()));
  });
});

describe('걷기 = 칸 = 걸음 · 갈림길에서만 카드', () => {
  it('갈림길이 아니면 advance 가 한 칸씩 걷고, 갈림길이면 수동은 기다린다(null) · 카드 수 = 갈래 수', () => {
    const e = mk();
    const ch = toJunction(e);
    expect(ch.length).toBeGreaterThanOrEqual(2);
    const m = branchMapOf(e)!;
    expect(ch).toEqual(mazeChoices(m, e.branch!.at));
    const before = e.branch!.visited.length;
    expect(advance(e)).toBeNull();
    expect(e.branch!.visited.length).toBe(before);
    // 한 걸음 = 칸 하나 (시간·진화 걸음)
    const t = e.elapsedSeconds;
    enterBranchNode(e, ch[1]!);
    expect(e.branch!.at).toBe(ch[1]);
    expect(e.elapsedSeconds).toBeCloseTo(t + BALANCE.expedition.secondsPerTile);
    expect(e.branch!.cards).toHaveLength(1);
  });
  it('갈 수 없는 칸은 오류 · 자동 모드는 시드 난수로 카드(결정적)', () => {
    const e = mk();
    expect(() => enterBranchNode(e, '99,99')).toThrow(/갈 수 없는/);
    const a = mk({ branch: { auto: true } });
    const b = mk({ branch: { auto: true } });
    for (let i = 0; i < 40; i++) {
      settle(a);
      settle(b);
      advance(a);
      advance(b);
    }
    expect(a.branch!.visited).toEqual(b.branch!.visited);
    expect(a.branch!.cards).toEqual(b.branch!.cards);
    expect(a.branch!.autoPicks).toBe(a.branch!.cards.length);
    setBranchAuto(a, false);
    expect(a.branch!.auto).toBe(false);
  });
  it('밟은 칸은 늘 이어진 길이고 되돌아가지 않는다', () => {
    const e = playExpedition(mk({ seed: 3 }), { returnAfterLap: 1, fullHp: true });
    const m = branchMapOf(e)!;
    const v = e.branch!.visited;
    expect(v[0]).toBe(m.start);
    expect(new Set(v).size).toBe(v.length);
    for (let i = 1; i < v.length; i++) expect(m.cells[v[i - 1]!]!.next).toContain(v[i]);
  });
});

describe('칸 내용', () => {
  it('휴식 칸 = 회복(+restHeal) 뒤 귀환/계속 창 · 소모품 +1 충전(최대 3) · 걷기 중에도 귀환 (C.744)', () => {
    const e = mk();
    expect(canAbort(e)).toBe(true); // C.744: 옛 '귀환은 휴식 칸에서만'(C.593) 삭제
    e.branch!.itemCharges = 1;
    e.hpFraction = 0.2;
    e.phase = 'rest';
    expect(canAbort(e)).toBe(true);
    finishRest(e);
    expect(e.hpFraction!).toBeGreaterThan(0.2 + MZ.restHeal - 1e-9);
    expect(e.phase).toBe('nest-choice');
    expect(e.branch!.itemCharges).toBe(2);
    chooseContinue(e);
    expect(e.phase).toBe('moving');
    expect(e.lap).toBe(1);
  });
  it('소모품 = 한 판 3번', () => {
    const e = mk();
    for (let i = 0; i < MZ.itemCharges; i++) expect(markLapItem(e, 'item-x', 'walk')).toBe(true);
    expect(lapItemUsed(e)).toBe(true);
    expect(markLapItem(e, 'item-x', 'walk')).toBe(false);
  });
  it('목적지 보스 = 장 보스 × bossScale · 이기면 클리어(map-clear) · 보스 골드 × bossGoldScale', () => {
    const e = playExpedition(mk({ seed: 7 }), { returnAfterLap: 1, fullHp: true, playBattle: (b) => { b.enemy.hp = 0; b.status = 'won'; } });
    expect(e.endReason).toBe('map-clear');
    const m = branchMapOf(e)!;
    expect(e.branch!.at).toBe(m.goal);
    expect(e.battles.at(-1)!.enemyClass).toBe('boss');
  });
});

describe('고정 던전 · 체크포인트 (GDD 6-17 ⑪·⑫)', () => {
  const D = getMazeDungeon('test-vault')!;
  it('시험 던전 = 시드 고정(어느 원정이든 같은 미로) · 출구 목적지 · 체크포인트 칸', () => {
    expect(D).toMatchObject({ id: 'test-vault', test: true });
    const a = mk({ seed: 1, branch: { dungeon: 'test-vault' } });
    const b = mk({ seed: 999, branch: { dungeon: 'test-vault' } });
    expect(branchMapOf(a)).toEqual(branchMapOf(b));
    const m = branchMapOf(a)!;
    expect(m.goalKind).toBe('exit');
    expect(Object.values(m.cells).some((c) => c.kind === 'checkpoint')).toBe(true);
    expect(() => mk({ branch: { dungeon: '없는-던전' } })).toThrow(/없는 던전/);
  });
  it('체크포인트 = 귀환/계속 창 → 귀환하면 런 로그 checkpoint · 기억에 남아 다음엔 거기서 · 간 칸 기억', () => {
    const e = mk({ seed: 2, branch: { dungeon: 'test-vault' } });
    const m = branchMapOf(e)!;
    for (let g = 0; g < 400 && e.phase !== 'ended'; g++) {
      if (e.phase === 'nest-choice' && m.cells[e.branch!.at]!.kind === 'checkpoint') break;
      if (e.phase === 'moving') {
        const ch = branchChoices(e);
        if (ch.length) enterBranchNode(e, ch[0]!);
        else advance(e);
      } else settle(e);
    }
    expect(m.cells[e.branch!.at]!.kind).toBe('checkpoint');
    const cp = e.branch!.at;
    chooseReturn(e);
    const rec = buildRunRecord(e);
    expect(rec.map).toMatchObject({ dungeon: 'test-vault', checkpoint: cp, visited: e.branch!.visited });
    const track = { mazeMemory: {} as ReturnType<typeof sanitizeMazeMemory> };
    rememberMaze(track, rec.map);
    expect(track.mazeMemory['test-vault']).toEqual({ known: e.branch!.visited, checkpoint: cp });
    // 다음 원정: 기억 칸을 받고 체크포인트에서 시작
    const next = mk({ seed: 5, branch: { dungeon: 'test-vault', known: track.mazeMemory['test-vault']!.known, resumeAt: cp } });
    expect(next.branch!.at).toBe(cp);
    expect(next.branch!.known).toEqual(e.branch!.visited);
    // 체크포인트가 아닌 칸으로는 이어 가지 않는다(출발)
    expect(mk({ branch: { dungeon: 'test-vault', resumeAt: m.start === '0,0' ? '1,1' : '0,0' } }).branch!.at).toBe(m.start);
    // 클리어·패배로 끝나면 체크포인트를 지운다(처음부터), 간 칸은 더해진다
    rememberMaze(track, { dungeon: 'test-vault', visited: [m.goal] });
    expect(track.mazeMemory['test-vault']!.checkpoint).toBeNull();
    expect(track.mazeMemory['test-vault']!.known).toContain(m.goal);
    // 무작위 던전은 기억하지 않는다
    rememberMaze(track, { visited: ['1,1'] });
    expect(Object.keys(track.mazeMemory)).toEqual(['test-vault']);
  });
});

describe('봇으로 한 판 끝까지 · 런 로그', () => {
  it('수동(봇 카드 고르기) · 자동 모두 클리어 또는 패배로 끝나고, 런 로그에 시드·밟은 칸·카드·자동 여부', () => {
    for (const auto of [false, true]) {
      for (const seed of [1, 2, 3]) {
        const e = playExpedition(mk({ seed, branch: { auto } }), { returnAfterLap: 1, fullHp: true });
        expect(e.phase).toBe('ended');
        expect(['map-clear', 'battle-lost', 'exhausted']).toContain(e.endReason);
        const rec = buildRunRecord(e);
        expect(rec.map).toMatchObject({ seed: e.branch!.seed, visited: e.branch!.visited, auto, cards: e.branch!.cards, picked: DECK.slice(0, MZ.picksMax) });
        if (auto) expect(rec.map!.autoPicks).toBe(e.branch!.cards.length);
        if (e.endReason === 'map-clear') expect(e.branch!.at).toBe(branchMapOf(e)!.goal);
      }
    }
  });
  it('봇 카드 고르기 = 기척만 본다: 체력 낮으면 휴식 기척, 여유 있으면 강적 기척', () => {
    let low = 0;
    let high = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const e = mk({ seed });
      const m = branchMapOf(e)!;
      for (const c of Object.values(m.cells)) {
        if (c.next.length < 2) continue;
        e.branch!.at = c.id;
        const kinds = c.next.map((n) => mazeHint(m, c.id, n).kind);
        if (kinds.includes('rest') && !kinds.every((k) => k === 'rest')) {
          e.hpFraction = 0.2;
          expect(mazeHint(m, c.id, botBranchPick(e, c.next)).kind).toBe('rest');
          low++;
        }
        if (kinds.includes('elite') && !kinds.every((k) => k === 'elite')) {
          e.hpFraction = 1;
          expect(mazeHint(m, c.id, botBranchPick(e, c.next)).kind).toBe('elite');
          high++;
        }
      }
    }
    expect(low).toBeGreaterThan(0);
    expect(high).toBeGreaterThan(0);
  });
});

describe('출발 전 타일 (최대 5)', () => {
  it('가진 타일 안에서 · 5개 넘으면 거절 · 출발 뒤엔 못 바꿈', () => {
    const e = mk();
    expect(pickBranchTiles(e, DECK.slice(0, 6)).ok).toBe(false);
    expect(pickBranchTiles(e, ['event-merchant']).ok).toBe(false);
    expect(pickBranchTiles(e, ['prey-nest-a', 'prey-nest-a', 'rest-a']).ok).toBe(true);
    expect(pickBranchTiles(e, ['prey-nest-a', 'prey-nest-a', 'prey-nest-a']).ok).toBe(false);
    advance(e);
    expect(pickBranchTiles(e, []).ok).toBe(false);
  });
});

describe('중간 저장 · 세이브 형식 108', () => {
  it('미로 상태가 그대로 왕복 · 옛 갈래 지도 모양(지금 칸 null·층:줄)은 손상', () => {
    const e = mk();
    toJunction(e);
    const snap = JSON.parse(JSON.stringify(serializeExpedition(e, 1)));
    const r = restoreExpedition(snap);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.exp.branch).toEqual(e.branch);
    const bad = JSON.parse(JSON.stringify(snap));
    bad.exp.branch.at = null;
    expect(restoreExpedition(bad)).toMatchObject({ ok: false, reason: 'corrupt' });
    const bad2 = JSON.parse(JSON.stringify(snap));
    bad2.exp.branch.cards = ['north'];
    expect(restoreExpedition(bad2)).toMatchObject({ ok: false, reason: 'corrupt' });
  });
  it('107 → 108: 트랙마다 mazeMemory {} · 진행 중 옛 갈래 지도 원정은 귀환으로 정산(런 로그 한 줄, 중간 저장 비움)', () => {
    expect(SAVE_FORMAT_VERSION).toBe(147) // C.919 형식 142 (옛 141) // C.915 형식 141; // C.820 형식 135 (옛 134) // C.798 형식 134 (옛 133) // C.792 형式 132 (옛 131) // C.777 형식 131 (옛 130) // C.767 형식 130 (옛 129) // C.755 형식 129 (옛 128) // C.751 형식 128 (옛 127) // C.748 형식 127 (옛 126) // C.738 형식 126 (옛 125) // C.732 형식 124 (옛 123) // C.731 형식 123 (옛 122) // 코딩 F 형식 122 (옛 121) // C.702 형식 121 (옛 120) // C.680 형식 118 (옛 117) // C.663 형식 116 (옛 115) // C.661 형식 115 (옛 114) // C.659 형식 114 (옛 113) // C.657 형식 113 (옛 112) // C.650 형식 112 (옛 111) // C.648 형식 111 (옛 110) // C.618 형식 109 (옛 108)
    expect(SAVE_MIGRATIONS[107]).toBeTypeOf('function');
    const s = newSaveData('hollow', 1);
    const exp = createExpedition({ factionId: 'hollow', seed: 4, hunger: 10, condition: 100, deck: DECK, runId: 1 });
    const snap = JSON.parse(JSON.stringify(serializeExpedition(exp, 1)));
    snap.exp.maxLaps = 1;
    snap.exp.branch = { seed: 1, at: '3:2', visited: ['1:0', '2:1', '3:2'], auto: false, autoPicks: 0, picked: [], itemCharges: 3 };
    const old = JSON.parse(JSON.stringify(s));
    old.meta.format = 107;
    delete old.mazeMemory;
    old.activeExpedition = snap;
    const runs = old.runLog.runs.length;
    const m = migrateSave(old)!;
    expect(m.meta.format).toBe(147); // C.919 형식 142 (옛 141) // C.820 형식 135 (옛 134) // C.798 형식 134 (옛 133) // C.792 형式 132 (옛 131) // C.777 형식 131 (옛 130) // C.767 형식 130 (옛 129) // C.755 형식 129 (옛 128) // C.751 형식 128 (옛 127) // C.748 형식 127 (옛 126) // C.738 형식 126 (옛 125) // C.731 형식 123 (옛 122) // C.659 형식 114 (옛 113) // C.650 형식 112 (옛 111)
    expect(m.mazeMemory).toEqual({});
    expect(m.activeExpedition).toBeNull();
    expect(m.runLog.runs.length).toBe(runs + 1);
    expect(m.runLog.runs.at(-1)).toMatchObject({ outcome: 'returned' });
    // 새 모양이면 건드리지 않는다
    const fresh = JSON.parse(JSON.stringify(s));
    fresh.meta.format = 107;
    const live = mk();
    fresh.activeExpedition = JSON.parse(JSON.stringify(serializeExpedition(live, 1)));
    expect(migrateSave(fresh)!.activeExpedition).not.toBeNull();
  });
  it('기억 정리: 칸 id 모양만 · 체크포인트 문자열/null', () => {
    expect(sanitizeMazeMemory({ a: { known: ['1,2', 'x', 3, '1,2'], checkpoint: 'bad' }, b: 5 })).toEqual({ a: { known: ['1,2'], checkpoint: null } });
  });
});

describe('타일 = 소모품 · 특수 방 (GDD 6-17 v6.314, C.611)', () => {
  const R = BALANCE.provisional.maze.rooms;
  it('타일이 없어도 이벤트 칸 = 기본 특수 방 표에서 · 가져간 타일 = 그 바탕 id 가중치 + · grade 종류는 상위 방', async () => {
    const { roomWeights } = await import('../src/engine/expedition');
    const none = roomWeights([]);
    expect(Object.fromEntries(none.weights)).toEqual(R.base);
    expect(none.grade.size).toBe(0);
    const w = roomWeights(['rest-a', 'event-merchant', 'env-fog-plus']);
    expect(w.weights.get('rest-a')).toBe(R.base['rest-a']! + R.boostByKind.rest!.chance);
    expect(w.weights.get('event-merchant')).toBe(R.base['event-merchant']! + R.boostByKind.event!.chance);
    expect(w.weights.get('env-fog')).toBe(R.base['env-fog']! + R.boostByKind.environment!.chance); // 상위 타일은 바탕 id 로
    expect([...w.grade].sort()).toEqual(['environment', 'rest']);
  });
  it('이벤트 칸을 밟으면 특수 방이 런 로그에 남는다(고른 타일이 없어도)', () => {
    let rooms = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const e = playExpedition(mk({ seed, deck: [] }), { returnAfterLap: 1, fullHp: true });
      const r = buildRunRecord(e).map!.rooms ?? [];
      rooms += r.length;
      for (const id of r) expect(Object.keys(R.base).map((k) => [k, `${k}-plus`]).flat()).toContain(id);
    }
    expect(rooms).toBeGreaterThan(0);
  });
  it('미로에 방이 없는 타일(메아리)은 못 가져감', () => {
    const e = mk({ deck: [...DECK, 'echo'] });
    expect(pickBranchTiles(e, ['echo'])).toMatchObject({ ok: false });
  });
  it('출발하면 가져간 타일이 가방에서 사라진다 (자동 모드여도)', async () => {
    const { spendBranchTiles } = await import('../src/game');
    const save = { tiles: { collection: { 'rest-a': 2, 'prey-nest-a': 1 } as Record<string, number> } };
    const e = mk({ branch: { auto: true } });
    pickBranchTiles(e, ['rest-a', 'prey-nest-a']);
    expect(spendBranchTiles(save as never, e)).toEqual(['rest-a', 'prey-nest-a']);
    expect(save.tiles.collection).toEqual({ 'rest-a': 1 });
  });
  it('미로 영구 타일 굴림 = 걸은 칸 ÷ 12 를 간 바퀴로', () => {
    let got = 0;
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const e = playExpedition(mk({ seed }), { returnAfterLap: 1, fullHp: true, playBattle: (b) => { b.enemy.hp = 0; b.status = 'won'; } });
      got += e.acquired.length;
    }
    expect(got).toBeGreaterThan(0);
  });
  it("상점 '타일 배치 칸 +1' 판매 중지", async () => {
    const { goldRows } = await import('../src/shop');
    const { getFaction } = await import('../src/data/factions');
    const s = newSaveData('hollow', 1);
    expect(goldRows(s, getFaction('hollow')).some((r) => r.id.includes('deck'))).toBe(false);
  });
});

describe('튜토리얼 미로 (GDD 13-2 v6.313 · 5-8 v6.317, C.611)', () => {
  const tut = (seed: number) => createExpedition({ factionId: 'hollow', seed, hunger: 10, condition: 100, deck: [], tutorial: true, branch: { dungeon: 'tutorial' } });
  // 갈림길 바로 다음 칸 = 보물 방 (GDD 13-2 v6.333, C.617 — 옛 보급 칸 C.611): 같은 보물 창, 내용 = 던전 supply(구급상자 1·첫 끼니 1)
  it('튜토리얼 + 튜토리얼 던전 = 손으로 짠 미로 · 갈림길 카드 2장 · 어느 쪽이든 2걸음 뒤 보물 방(C.694) → 각본 전투 → 튜토리얼 흡수로 끝', () => {
    for (const pick of [0, 1]) {
      const e = tut(3 + pick);
      const m = branchMapOf(e)!;
      expect(e.tutorial).toBe(true);
      expect(m.goalKind).toBe('exit');
      toJunctionNoBattle(e);
      const ch = branchChoices(e);
      expect(ch).toHaveLength(2);
      let ev = enterBranchNode(e, ch[pick]!);
      expect(ev).not.toMatchObject({ kind: 'event' }); // 갈래 첫 칸 = 빈 길 (C.694 — 2걸음 걸은 뒤 보물)
      for (let g = 0; g < 4 && !(ev && ev.kind === 'event'); g++) ev = advance(e);
      expect(ev).toMatchObject({ kind: 'event', event: 'treasure' });
      expect(m.cells[e.branch!.at]!.kind).toBe('treasure');
      expect(e.eventPending?.treasure).toEqual({ supply: { items: { 'med-cure': 1 }, food: { tutorial: 1 } } });
      expect(e.branch!.supplies ?? 0).toBe(0); // 챙기기 전
      expect(resolveEvent(e, null)).toMatchObject({ ok: true, text: '보물을 챙겼습니다' });
      expect(e.branch!.supplies).toBe(1);
      for (let g = 0; g < 20 && e.phase === 'moving'; g++) advance(e);
      expect(e.phase).toBe('battle');
      expect(Object.values(m.cells).some((c) => c.kind === 'supply')).toBe(false); // 옛 보급 칸 없음
      winBattle(e);
      expect(e.phase).toBe('ended');
      expect(e.endReason).toBe('tutorial-clear');
      expect(e.foodLoot).toEqual([]); // 튜토리얼 원정은 먹이 드롭 없음 (v6.317)
      expect(buildRunRecord(e).map).toMatchObject({ dungeon: 'tutorial', supplies: 1 });
    }
    // 튜토리얼이 아니면 던전 없이는 미로가 아니고, 튜토리얼도 던전이 없으면 옛 고정 길
    expect(createExpedition({ factionId: 'hollow', seed: 1, hunger: 10, condition: 100, deck: [], tutorial: true }).branch).toBeUndefined();
  });
  it('보급 정산 = 구급상자 1·첫 끼니 1 — 이미 그만큼 가졌으면 안 줌 · 회복 안내 구급상자도 이미 있으면 건너뜀', async () => {
    const { grantMazeSupplies } = await import('../src/game');
    const { recoverGrantBag } = await import('../src/recoverTutorial');
    const s = newSaveData('hollow', 1);
    expect(grantMazeSupplies(s, { dungeon: 'tutorial', supplies: 1 })).toEqual({ items: [['med-cure', 1]], food: [['tutorial', 1]] });
    expect(s.shared.items['med-cure']).toBe(1);
    expect(s.shared.food.tutorial).toBe(1);
    expect(grantMazeSupplies(s, { dungeon: 'tutorial', supplies: 1 })).toEqual({ items: [], food: [] });
    expect(grantMazeSupplies(s, { dungeon: 'tutorial' })).toEqual({ items: [], food: [] }); // 보급 칸을 안 밟음
    s.nest.collapsed = true;
    recoverGrantBag(s);
    expect(s.shared.items['med-cure']).toBe(1); // 다시 주지 않음
    expect(s.help.guides['recover-cure']).toBe('done');
    // 옛 세이브·못 주운 경우: 옛 지급 그대로
    const old = newSaveData('hollow', 2);
    old.nest.collapsed = true;
    recoverGrantBag(old);
    expect(old.shared.items['med-cure']).toBe(1);
  });
});

/** 튜토리얼 미로 첫 갈림길까지 (전투 전) */
function toJunctionNoBattle(exp: ExpeditionState): void {
  for (let g = 0; g < 20 && exp.phase === 'moving' && branchChoices(exp).length === 0; g++) advance(exp);
}
