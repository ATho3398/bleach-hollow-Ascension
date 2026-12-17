// C.837 (GDD 3-8·5-1·6-1·10-2 v6.552, 사용자 2026-12-14):
// ① "장비랑 무기 각각 열리기 전까진 드랍 안되게" — 모든 경로(원정 전투·대기 보상·우라하라·요일던전·보스전·토벌전·탑·챕터 보스 어려움) 0, 장비·무기 따로 판정
// ② "영옥은 모험으로 안나오고, 그냥 스테이지 클리어할 때만 무조건 1개임. 보스까지 잡을 떄." — 클리어마다 1(반복 포함 = provisional), 보스 첫 처치·챕터 영옥·대기 보상 0
// ③ "대기보상 너무 많이 주는데" — 대기 1시간 = 직접 모험 1시간의 20~25%(교감 절반~최대, provisional)
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import type { CombatState } from '../src/engine/combat';
import { createExpedition, playExpedition } from '../src/engine/expedition';
import { idleYield } from '../src/engine/idle';
import { bossRushEntries, raidBattleCount, raidEntries } from '../src/engine/specialDungeon';
import { createTowerCombat, towerFloor } from '../src/engine/tower';
import { getWandererItem } from '../src/data/shop';
import { migrateStarsToAdventure, settleStageClear } from '../src/engine/adventure';
import {
  claimIdle, idleGearOutlook, idlePendingYield, meetWanderer, migrateSave, newSaveData, recordExpedition, recordTowerBattle, SAVE_FORMAT_VERSION,
  settleFreeBoss, settleSpecialRun, type SaveData,
} from '../src/game';
import type { ExpeditionState } from '../src/engine/expedition';

const NOW = Date.UTC(2026, 11, 14, 3);
const fake = (won: boolean): CombatState => ({ status: won ? 'won' : 'lost', lossReason: won ? null : 'hp', tick: 100, enemy: { def: { id: 'e1' } }, player: { hp: 50, maxHp: 100 }, params: { playerStartHpFraction: 1 } } as unknown as CombatState);
const fresh = (open: { gear?: boolean; weapon?: boolean } = {}): SaveData => {
  const s = newSaveData('hollow', NOW);
  s.nest.hunger = 0;
  s.nest.weakened = false;
  if (open.gear) s.shared.unlocks.gear = 0;
  if (open.weapon) s.shared.unlocks.weapon = 0;
  return s;
};
/** 장비·무기 아이템 합계 (장비 보관함 · 가방 각인석 · 제련석) */
const loot = (s: SaveData) => ({
  gear: s.shared.gear.items.length,
  engrave: Object.values(s.shared.engraves).reduce((a, b) => a + (b ?? 0), 0),
  refine: s.shared.refineStones,
});
/** 모든 경로를 한 번씩: 원정 드롭 정산 · 대기 보상 · 요일던전(장비·장비 재료) · 보스전 · 토벌전 · 탑 10층 · 챕터 보스 어려움 첫 클리어 · 우라하라 진열 */
function allPaths(s: SaveData): { wandererKinds: string[] } {
  // 원정 드롭 정산 (옛 중간 저장에 남은 드롭까지 막는다)
  const e = createExpedition({ factionId: 'hollow', seed: 11, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id: '1-1', diff: 'normal' }, branch: true });
  Object.assign(e, { phase: 'ended', outcome: 'returned', endReason: 'battle-lost', lapsCompleted: 1,
    gearFinds: [{ roll: { kind: 'armor', grade: 'normal', star: 1, opt: 'light', stats: {} }, lap: 1, from: 'elite' }],
    engraveFinds: [{ stone: 'eg:atk:normal', lap: 1, from: 'boss' }] });
  recordExpedition(s, e, NOW);
  // 대기 보상 24시간 (장비 확정 몫이 있는 길이)
  s.idlePending = { from: NOW, hours: 24, activeHours: 24 };
  claimIdle(s, NOW + 1, () => 0);
  // 요일던전 장비·장비 재료 · 보스전 · 토벌전
  settleSpecialRun(s, { mode: 'daily', target: 'gear', star: 2, battles: [fake(true), fake(true), fake(true)], total: 3, quit: false }, NOW + 2);
  settleSpecialRun(s, { mode: 'daily', target: 'gearMat', star: 2, battles: [fake(true), fake(true), fake(true)], total: 3, quit: false }, NOW + 3);
  const b = bossRushEntries()[0]!;
  settleSpecialRun(s, { mode: 'boss', target: b.id, bossId: b.bossId, star: 2, battles: [fake(true)], total: 1, quit: false }, NOW + 4);
  const r = raidEntries()[0]!;
  const total = raidBattleCount(r);
  settleSpecialRun(s, { mode: 'raid', target: r.id, bossId: r.boss.id, star: 2, battles: Array.from({ length: total }, () => fake(true)), total, quit: false }, NOW + 5);
  // 탑 10층 첫 클리어 (영웅 장신구)
  s.tower.best = 9;
  const c = createTowerCombat(towerFloor(10), {}, 3); c.status = 'won';
  recordTowerBattle(s, towerFloor(10), c, NOW + 6);
  // 챕터 보스 어려움 첫 클리어 (영웅 장신구)
  migrateStarsToAdventure(s.adventure, 3);
  for (const id of ['1-1', '1-2', '1-3']) settleStageClear(s.adventure, id, 'hard');
  const h = createExpedition({ factionId: 'hollow', seed: 5, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id: '1-4', diff: 'hard' }, branch: true });
  Object.assign(h, { phase: 'ended', outcome: 'returned', endReason: 'map-clear', lapsCompleted: 1 });
  recordExpedition(s, h, NOW + 7);
  // 우라하라 진열 (여러 칸 굴림)
  const kinds = new Set<string>();
  for (let i = 0; i < 40; i++) {
    s.shared.wanderer.visit = null;
    s.shared.wanderer.met = true;
    const v = meetWanderer(s, { seed: 1000 + i * 17, runId: 1, difficulty: 4 }, { lap: 1, cell: i, at: NOW + 8 });
    for (const st of v?.stock ?? []) kinds.add(getWandererItem(st.itemId)!.kind);
  }
  return { wandererKinds: [...kinds] };
}

describe('① 해금 전 장비·무기 드롭 0 — 모든 경로, 따로 판정', () => {
  it('둘 다 잠김: 장비·각인석·제련석 0, 우라하라에도 없음, 대기 보상 미리 보기 장비 0', () => {
    const s = fresh();
    s.idlePending = { from: NOW, hours: 24, activeHours: 24 };
    expect(idlePendingYield(s)!.gear).toBe(0);
    expect(idlePendingYield(s)!.gearChance).toBe(0);
    expect(idleGearOutlook(s).owed).toBe(0);
    s.idlePending = null;
    const before = loot(s);
    const { wandererKinds } = allPaths(s);
    expect(loot(s)).toEqual(before);
    expect(s.runLog.gear.filter((g) => g.kind === 'get' || g.kind === 'autoSell')).toHaveLength(0);
    for (const k of ['gear', 'engrave', 'refine']) expect(wandererKinds).not.toContain(k);
    expect(s.runLog.idle.at(-1)!.gear).toBe(0);
  });
  it('장비만 열림: 장비는 나오고 각인석·제련석은 0, 우라하라 = 장비 품목만', () => {
    const s = fresh({ gear: true });
    const before = loot(s);
    const { wandererKinds } = allPaths(s);
    const after = loot(s);
    expect(after.gear).toBeGreaterThan(before.gear);
    expect([after.engrave, after.refine]).toEqual([before.engrave, before.refine]);
    expect(wandererKinds).toContain('gear');
    for (const k of ['engrave', 'refine']) expect(wandererKinds).not.toContain(k);
  });
  it('둘 다 열림: 각인석·제련석도 나온다', () => {
    const s = fresh({ gear: true, weapon: true });
    const before = loot(s);
    allPaths(s);
    const after = loot(s);
    expect(after.engrave).toBeGreaterThan(before.engrave);
    expect(after.refine).toBeGreaterThan(before.refine);
  });
  it('원정 엔진: 무기 드롭 플래그(weaponDrops)가 없으면 장비만 켜도 각인석을 굴리지 않는다', () => {
    let engraves = 0;
    for (let i = 0; i < 20; i++) {
      const s = fresh();
      const e = createExpedition({ factionId: 'hollow', seed: 300 + i, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id: '1-3', diff: 'normal' }, branch: { auto: true }, gearDrops: true });
      expect(e.weaponDrops).toBeUndefined();
      playExpedition(e, { returnAfterLap: 1, absorb: 'absorb' });
      engraves += e.engraveFinds?.length ?? 0;
    }
    expect(engraves).toBe(0);
    const s = fresh();
    const off = createExpedition({ factionId: 'hollow', seed: 1, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, gearDrops: false, weaponDrops: false });
    expect([off.gearDrops, off.weaponDrops]).toEqual([undefined, undefined]);
  });
  it('세이브 형식 136: 진행 중 원정 weaponDrops = 옛 gearDrops && 무기 열림', () => {
    expect(SAVE_FORMAT_VERSION).toBeGreaterThanOrEqual(136);
    for (const [open, gearDrops, want] of [[true, true, true], [false, true, undefined], [true, false, undefined]] as const) {
      const s = fresh(open ? { gear: true, weapon: true } : { gear: true });
      const raw = JSON.parse(JSON.stringify(s));
      raw.meta = { ...(raw.meta ?? {}), format: 135 };
      raw.activeExpedition = { exp: { gearDrops, weaponDrops: true } };
      const m = migrateSave(raw) as SaveData;
      expect((m.activeExpedition as unknown as { exp: { weaponDrops?: boolean } } | null)?.exp?.weaponDrops, `${open}/${gearDrops}`).toBe(want);
    }
  });
});

describe('② 영옥 = 스테이지 클리어 때만 1개', () => {
  it('클리어마다 1 — 노멀·어려움·다시 깨도 (provisional), 챕터 영옥 없음', () => {
    const s = fresh();
    for (let i = 0; i < 3; i++) expect(settleStageClear(s.adventure, '1-1', 'normal')!.jade).toBe(1);
    expect(BALANCE.provisional.adventure.jade.perClear).toBe(1);
    expect(BALANCE.provisional.adventure.chapterBossJade).toEqual({});
  });
  it('모험 정산: 보스까지 잡고 귀환(map-clear)이면 지갑 +1, 아니면 0 · 보스 첫 처치 영옥 0', () => {
    const s = fresh();
    const run = (endReason: string, seed: number) => {
      const e = createExpedition({ factionId: 'hollow', seed, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id: '1-1', diff: 'normal' }, branch: true });
      Object.assign(e, { phase: 'ended', outcome: endReason === 'map-clear' ? 'returned' : 'defeated', endReason, lapsCompleted: 1 });
      const j0 = s.shared.jade;
      recordExpedition(s, e, NOW + seed);
      return s.shared.jade - j0;
    };
    expect(run('battle-lost', 1)).toBe(0);
    expect(run('map-clear', 2)).toBe(1);
    expect(run('map-clear', 3)).toBe(1);
    const exp = { runId: 9, difficulty: 1, evolution: s.evolution, freeBoss: { beaten: [], appear: null, result: { bossId: 'sand-maw', won: true, durationSeconds: 10, phase: 2, seals: 0, lossReason: null } } } as unknown as ExpeditionState;
    const j0 = s.shared.jade;
    settleFreeBoss(s, exp, NOW);
    expect(s.shared.jade).toBe(j0);
    expect(exp.bossFirstJade).toBeUndefined();
  });
  it('대기 보상에는 영옥이 없다', () => {
    const s = fresh({ gear: true });
    s.idlePending = { from: NOW, hours: 24, activeHours: 24 };
    const j0 = s.shared.jade;
    claimIdle(s, NOW + 1, () => 0);
    expect(s.shared.jade).toBe(j0);
    expect(Object.keys(idleYield(24, 1))).not.toContain('jade');
  });
});

describe('③ 대기 1시간 = 직접 모험 1시간의 20~25% (교감 절반~최대, provisional)', () => {
  // 직접 모험 1시간 측정값 (scripts/c840-idle-ratio.ts — 새 세이브 봇, 1-1·1-3·1-5·2-1 노멀 각 30판, 걷기 + 전투 1배)
  const DIRECT = { steps: 441, gold: 1747, gear: 14.7, ev: 416, food: 21.3 }; // C.837 걸음 단축 뒤
  const IX = BALANCE.provisional.idle;
  const mid = (IX.rateMin + IX.rateMax) / 2;
  // C.915: 걸음·노력치는 대기 보상에서 뺐고, 골드는 직접 모험 골드를 ×25 로 올려 비율 대신 '하루 ≈ 만' 앵커로 본다
  for (const k of ['gear'] as const) {
    it(`${k}: 교감 최대 ≤ 25% · 교감 절반 ≥ 20%`, () => {
      expect(IX.fullHour[k] * IX.rateMax / DIRECT[k]).toBeLessThanOrEqual(0.25 + 1e-9);
      expect(IX.fullHour[k] * IX.rateMax / DIRECT[k]).toBeGreaterThanOrEqual(0.2);
      expect(IX.fullHour[k] * mid / DIRECT[k]).toBeGreaterThanOrEqual(0.2 - 0.005);
    });
  }
  it('C.915 대기 보상에 걸음·노력치 없음 · 골드 교감 최대 하루 ≈ 10,000 · 먹이 25% 이하 · 상한 시간 그대로', () => {
    expect('steps' in IX.fullHour || 'ev' in IX.fullHour).toBe(false);
    const y = idleYield(24, IX.rateMax);
    expect([y.steps, y.ev]).toEqual([0, 0]);
    expect(y.gold).toBeGreaterThanOrEqual(9000);
    expect(y.gold).toBeLessThanOrEqual(12000);
    expect(IX.fullHour.food * IX.rateMax / DIRECT.food).toBeLessThanOrEqual(0.25);
    expect(IX.maxHours).toBe(24);
  });
  it('교감 0 에서도 10분이면 1바퀴(받을 수 있음)', () => {
    expect(idleYield(IX.minMinutes / 60, IX.rateMin).laps).toBeGreaterThanOrEqual(1);
  });
});
