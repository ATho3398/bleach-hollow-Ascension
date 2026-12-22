// 코드 점검 2026-12-22 중 결정 뒤 고친 것: 무한 모험 승리 회복 · 펫 친밀도(A4) · 사냥꾼형 끝까지(E1) · 기기 시계(G1·G2·T5) · 융합·자세 해제 예약(C6) · 토벌전 이탈(U8) · 우라하라 잠긴 품목(G5)
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { createCombat, KIT_TRAIT_PREFIX, playCombatBot, type Block, type CombatParams, type CombatState } from '../src/engine/combat';
import { kitSwapTray } from '../src/engine/combat/core/gauge';
import { switchStance } from '../src/engine/combat/core/stance';
import { buildCombatParams } from '../src/engine/absorb/build';
import { applyEvolutionToParams } from '../src/engine/evolution';
import { getEnemy } from '../src/data/enemies';
import { testGrantTranscendent } from '../src/engine/testMode';
import {
  advance, botEvent, chooseContinue, chooseRelease, chooseReturn, createExpedition, finishBattle, finishRest, isStageLapEnd, startBattle, winHealOf, type ExpeditionState,
} from '../src/engine/expedition';
import { tier4HiddenCandidates } from '../src/engine/evolution/judge';
import { dayKey, gainBond, newNest, tickNestOnline } from '../src/engine/nest';
import { newTickets, spendTicket, ticketsLeft } from '../src/engine/specialDungeon';
import { wandererHereAt } from '../src/engine/wanderer';
import { accrueIdle, cancelEvolution, performEvolution, expireWanderer, loadSave, markSeen, meetWanderer, newSaveData, recordExpedition, SAVE_KEY, switchKitMode, type SaveData } from '../src/game';
import { getWandererItem } from '../src/data/shop';
import { shopDailyLeft } from '../src/shop';
import { uiSource } from './helpers/uiSource';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const T0 = Date.UTC(2026, 11, 22, 3); // KST 12-22 12:00
const EX = BALANCE.provisional.endless as { lapGrowth: number };
function noGrowth<T>(fn: () => T): T {
  const g = EX.lapGrowth;
  EX.lapGrowth = 0;
  try { return fn(); } finally { EX.lapGrowth = g; }
}
const PET = 'pet-soul';
function saveWithPet(): SaveData {
  const s = newSaveData('hollow', 0);
  s.shared.unlocks = { ...s.shared.unlocks, pet: 1 };
  return s;
}
function run(s: SaveData, mode: 'stage' | 'endless', seed = 4242, extra: object = {}): ExpeditionState {
  return createExpedition({ factionId: 'hollow', seed, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, runId: 1, stage: { id: '1-1', diff: 'normal', mode, level: 1 }, branch: { auto: true }, ...extra } as never);
}
function step(exp: ExpeditionState, status: 'won' | 'lost' = 'won'): void {
  exp.hunger = 0;
  if (exp.phase === 'moving') advance(exp);
  else if (exp.phase === 'battle') {
    exp.hpFraction = 1;
    const b = startBattle(exp);
    if (status === 'won') playCombatBot(b);
    b.status = status;
    finishBattle(exp, b);
  } else if (exp.phase === 'absorb') chooseRelease(exp);
  else if (exp.phase === 'rest') finishRest(exp);
  else if (exp.phase === 'event') botEvent(exp);
  else if (exp.phase === 'nest-choice') chooseContinue(exp);
}
function toLapEnd(exp: ExpeditionState, lap: number): void {
  for (let g = 0; g < 9000 && exp.phase !== 'ended'; g++) {
    if (isStageLapEnd(exp) && (exp.stage!.run ?? 1) >= lap) return;
    step(exp);
  }
}
function toEnd(exp: ExpeditionState, status: 'won' | 'lost' = 'won'): void {
  for (let g = 0; g < 9000 && exp.phase !== 'ended'; g++) step(exp, status);
}

describe('무한 모험 승리 회복 (GDD 6-10)', () => {
  it('4바퀴째부터 이겨도 회복이 없다 · 스토리는 10%', () => noGrowth(() => {
    const heal = (exp: ExpeditionState): number => {
      for (let g = 0; g < 900 && exp.phase !== 'battle'; g++) step(exp);
      const b = startBattle(exp);
      b.status = 'won';
      b.player.hp = b.player.maxHp * 0.5;
      const before = b.player.hp / b.player.maxHp;
      finishBattle(exp, b);
      return exp.hpFraction - before;
    };
    const s = newSaveData('hollow', 0);
    expect(heal(run(s, 'stage'))).toBeCloseTo(winHealOf(1), 5);
    const exp = run(s, 'endless');
    expect(heal(exp)).toBeCloseTo(0.1, 5);
    for (const lap of [2, 4]) {
      toLapEnd(exp, lap - 1);
      chooseContinue(exp);
      expect(exp.stage!.run).toBe(lap);
      expect(heal(exp)).toBeCloseTo(winHealOf(lap), 5);
    }
  }));
});

describe('펫 친밀도와 바퀴 끝 펫 (A4, GDD 9-4)', () => {
  const laps = (exp: ExpeditionState): number => {
    const s = saveWithPet();
    s.shared.pets.owned[PET] = { laps: 0 } as never;
    exp.pet = { id: PET } as never;
    recordExpedition(s, exp, T0);
    return (s.shared.pets.owned[PET] as { laps: number }).laps;
  };
  it('스토리 = 이기면 1, 지면 0', () => {
    const s = saveWithPet();
    const win = run(s, 'stage');
    toEnd(win);
    expect(win.endReason).toBe('map-clear');
    expect(laps(win)).toBe(1);
    const lose = run(s, 'stage');
    toEnd(lose, 'lost');
    expect(laps(lose)).toBe(0);
  });
  it('무한 모험 = 마친 바퀴 수 (귀환 2, 3바퀴째에 져도 2)', () => noGrowth(() => {
    const s = saveWithPet();
    const back = run(s, 'endless');
    toLapEnd(back, 2);
    chooseReturn(back);
    expect(laps(back)).toBe(2);
    const lost = run(s, 'endless');
    toLapEnd(lost, 2);
    chooseContinue(lost);
    toEnd(lost, 'lost');
    expect(laps(lost)).toBe(2);
  }));
  it('바퀴 끝마다 펫을 굴린다 (무한 = 바퀴마다, 스토리 = 이긴 판)', () => noGrowth(() => {
    const P = BALANCE.provisional.pets as { lapDropChance: number };
    const c = P.lapDropChance;
    P.lapDropChance = 1;
    try {
      const s = saveWithPet();
      const e = run(s, 'endless', 4242, { petDrops: true });
      toLapEnd(e, 3);
      expect(e.petFinds!.map((x) => x.lap)).toEqual([1, 2, 3]);
      const st = run(s, 'stage', 4242, { petDrops: true });
      toEnd(st);
      expect(st.petFinds).toHaveLength(1);
      const lost = run(s, 'stage', 4242, { petDrops: true });
      toEnd(lost, 'lost');
      expect(lost.petFinds).toHaveLength(0);
    } finally { P.lapDropChance = c; }
  }));
});

it('사냥꾼형: 무한 모험 5바퀴째 이상 강적 2마리 처치 3번 → h4:hunter 진화 (E1, 무한 모험 전용이 의도 — 한 번에 걸음이 다 차므로 첫 진화는 취소하고 이어 간다)', () => noGrowth(() => {
  const s = newSaveData('hollow', 0);
  s.help = { ...s.help, guides: {} } as never;
  s.evolution.tierIndex = 2;
  s.evolution.formId = 't3:normal';
  s.build.owned.push('t-water-a'); // 블록이 하나도 없으면 망한 진화체 강제
  const H = BALANCE.provisional.evolution.hidden;
  for (let k = 0; k < H.hunterRuns; k++) {
    const exp = run(s, 'endless', 700 + k * 13, { runId: k + 1 });
    for (let g = 0; g < 30000 && exp.phase !== 'ended'; g++) {
      if (exp.battles.filter((b) => b.won && b.enemyClass === 'elite' && b.lap >= H.hunterLap).length >= H.hunterElites && isStageLapEnd(exp)) break;
      step(exp);
    }
    chooseReturn(exp);
    Object.assign(exp, { hunger: 0, condition: 100 }); // 돌봄은 멀쩡하게 (망한 진화체 강제가 아니게)
    recordExpedition(s, exp, T0 + k, { holdEvolution: true });
    expect(s.evolution.hunterRuns).toBe(k + 1);
    if (k === 0) expect(cancelEvolution(s, T0)).not.toBeNull(); // 진화 연출 3번 터치 = 취소
  }
  expect(s.evolution.pending).toBeTruthy(); // 새 후보(사냥꾼)가 생겨 다시 진화 차례
  expect(tier4HiddenCandidates(s.evolution, { build: s.build, hunger: 0 } as never).map((c) => c.formId)).toContain('h4:hunter');
  performEvolution(s, T0 + 9, s.evolution.pending!);
  expect(s.evolution.formId).toBe('h4:hunter');
  const st = newSaveData('hollow', 0);
  const story = run(st, 'stage');
  toEnd(story);
  recordExpedition(st, story, T0);
  expect(st.evolution.hunterRuns ?? 0).toBe(0);
}));

describe('기기 시계 (G1·G2·T5)', () => {
  it('날짜를 앞뒤로 오가도 입장권이 다시 차지 않는다', () => {
    const t = newTickets();
    let used = 0;
    for (let i = 0; i < 30; i++) for (const at of [T0, T0 + 7 * DAY, T0 - 3 * DAY]) while (spendTicket(t, 'daily', at)) used++;
    const n = BALANCE.provisional.specialDungeon.tickets.daily.refill;
    expect(used).toBe(n * 2); // T0 와 T0+7 한 번씩
    let boss = 0;
    for (let i = 0; i < 10; i++) for (const at of [T0, T0 + 7 * DAY]) while (spendTicket(t, 'boss', at)) boss++;
    expect(boss).toBeLessThanOrEqual(BALANCE.provisional.specialDungeon.tickets.boss.refill * 2);
  });
  it('시계가 30일 앞섰다 돌아와도 다음 날이면 입장권이 찬다', () => {
    const t = newTickets();
    while (spendTicket(t, 'daily', T0));
    while (spendTicket(t, 'daily', T0 + 30 * DAY));
    expect(ticketsLeft(t, 'daily', T0)).toBe(0);
    while (spendTicket(t, 'daily', T0));
    expect(ticketsLeft(t, 'daily', T0 + DAY)).toBeGreaterThan(0);
  });
  it('교감 하루 상한도 되돌리기로 풀리지 않고, 다음 날에는 풀린다', () => {
    const n = newNest(T0);
    const max = BALANCE.provisional.nest.bond.dailyMax;
    let got = 0;
    for (let i = 0; i < 10; i++) for (const at of [T0, T0 + 3 * DAY]) got += gainBond(n, 20, at);
    expect(got).toBe(max * 2);
    gainBond(n, 1, T0);
    expect(gainBond(n, 20, T0 + DAY)).toBe(max);
  });
  it('상점 하루 판매도 같다', () => {
    const s = newSaveData('hollow', 0);
    const id = Object.entries(BALANCE.provisional.battleItems).find(([, b]) => b.effect === 'heal')![0];
    s.shared.shopDaily = { day: dayKey(T0 + 5 * DAY), bought: { [id]: 1 } };
    expect(shopDailyLeft(s, id, T0)).toBe(0);
    expect(shopDailyLeft(s, id, T0 + 6 * DAY)).toBeGreaterThan(0);
  });
  it('날짜 = 한국 시각 0시 (기기 시간대를 바꿔도 같다)', () => {
    expect(dayKey(Date.UTC(2026, 11, 22, 14, 59))).toBe('2026-12-22');
    expect(dayKey(Date.UTC(2026, 11, 22, 15, 0))).toBe('2026-12-23');
  });
  it('시계가 30일 앞섰다 돌아오면 대기 보상·시간 흐름은 24시간 안에 다시 흐른다', () => {
    const s = newSaveData('hollow', T0);
    s.runLog.runs.push({} as never);
    markSeen(s, T0 + 30 * DAY);
    s.nest.lastTickMs = T0 + 30 * DAY;
    markSeen(s, T0);
    tickNestOnline(s.nest, T0);
    expect(accrueIdle(s, T0 + HOUR)).toBeNull();
    expect(accrueIdle(s, T0 + 26 * HOUR)!.added).toBeGreaterThan(0);
    expect(tickNestOnline(s.nest, T0 + 26 * HOUR)).not.toBeNull();
    markSeen(s, T0 + 27 * HOUR);
    markSeen(s, T0 + 26 * HOUR); // 24시간 안쪽 되돌림은 지금처럼 앞선 값 유지
    expect(s.lastSeenAt).toBe(T0 + 27 * HOUR);
  });
  it('앞선 시계에서 만난 우라하라는 되돌리면 떠난 것으로 친다', () => {
    const s = newSaveData('hollow', 0);
    s.shared.wanderer.visit = { at: T0 + 10 * DAY, runId: 1, tier: 'normal', stock: [] } as never;
    expect(wandererHereAt(s.shared.wanderer, T0)).toBe(false);
    expect(expireWanderer(s, T0)).toBe(true);
    expect(s.shared.wanderer.visit).toBeNull();
  });
  it('시계 기록 칸은 저장·불러오기를 오간다', () => {
    const s = newSaveData('hollow', T0);
    gainBond(s.nest, 1, T0);
    gainBond(s.nest, 1, T0 + DAY);
    spendTicket(s.tower.tickets, 'daily', T0);
    spendTicket(s.tower.tickets, 'daily', T0 + DAY);
    const r = loadSave({ getItem: (k: string) => (k === SAVE_KEY ? JSON.stringify(s) : null), setItem: () => {}, removeItem: () => {} } as never)!;
    expect(r.nest.bondDays).toEqual(s.nest.bondDays);
    expect(r.tower.tickets).toEqual(s.tower.tickets);
  });
});

it('우라하라는 해금 전 장신구·설계도를 진열하지 않는다 (G5)', () => {
  const kinds = (open: string[]): { acc: number; bp: number } => {
    const s = newSaveData('hollow', 0);
    s.shared.wanderer.met = true;
    s.shared.unlocks = Object.fromEntries(['gear', ...open].map((k) => [k, 1]));
    let acc = 0, bp = 0;
    for (let i = 0; i < 400; i++) {
      s.shared.wanderer.visit = null;
      const v = meetWanderer(s, { seed: i * 977, runId: i }, { lap: 1, cell: 3, at: i })!;
      for (const x of v.stock) {
        const w = getWandererItem(x.itemId)!;
        if (w.kind === 'gear' && w.item?.startsWith('accessory')) acc++;
        if (w.kind === 'blueprint') bp++;
      }
    }
    return { acc, bp };
  };
  expect(kinds([])).toEqual({ acc: 0, bp: 0 });
  const all = kinds(['accessory', 'smith']);
  expect(all.acc).toBeGreaterThan(0);
  expect(all.bp).toBeGreaterThan(0);
});

it('토벌전은 30분 넘게 비워도 새로고침하지 않고 판이 남는다 (U8)', () => {
  const src = uiSource('app');
  const i = src.indexOf('let expiredReload');
  const body = src.slice(i, src.indexOf('installAppAway();', i));
  expect(body).toContain('raidRuns.has(activeExp)');
  expect(body.indexOf('raidRuns.has(activeExp)')).toBeLessThan(body.indexOf('window.location.reload()'));
});

describe('예약한 전용 블록도 융합·자세를 따라 바뀐다 (C6)', () => {
  const fight = (id: string, mode?: string): CombatState => {
    const sv = newSaveData('hollow', 0);
    testGrantTranscendent(sv, id, 2000);
    if (mode) switchKitMode(sv, mode);
    const p: Partial<CombatParams> = { ...buildCombatParams(sv.build, sv.factionId), useQueue: true };
    applyEvolutionToParams(p, sv.evolution, sv.factionId, 0, false);
    return createCombat(1, { enemy: getEnemy('test-a'), params: p });
  };
  const kb = (uid: number, id: string): Block => ({ uid, kind: 'skill', traitId: KIT_TRAIT_PREFIX + id, family: null, element: null }) as never;
  const ids = (l: Block[]) => l.map((b) => b.traitId!.slice(KIT_TRAIT_PREFIX.length));
  it('융합이 풀리면 예약한 해방 전용 블록이 원래 블록으로', () => {
    const s = fight('aizen');
    const src = s.params.kit!.blocks.find((b) => b.releaseSwap && s.params.kit!.blocks.find((x) => x.id === b.releaseSwap)?.releaseOnly)!;
    s.tray = [];
    s.useQueue = [{ blocks: [kb(900, src.releaseSwap!)] }];
    kitSwapTray(s, false);
    expect(ids(s.useQueue[0]!.blocks)).toEqual([src.id]);
    kitSwapTray(s, true);
    expect(ids(s.useQueue[0]!.blocks)).toEqual([src.releaseSwap]);
  });
  it('자세를 바꾸면 예약한 자세 블록도 그 자세 블록으로', () => {
    const s = fight('ichigo', 'tybw');
    const st = s.params.kit!.stance!.stances;
    s.tray = [kb(900, st[0]!.block)];
    s.useQueue = [{ blocks: [kb(901, st[0]!.block)] }];
    s.kit!.stance = 0;
    expect(switchStance(s)).toBe(true);
    expect([ids(s.tray), ids(s.useQueue[0]!.blocks)]).toEqual([[st[1]!.block], [st[1]!.block]]);
  });
});
