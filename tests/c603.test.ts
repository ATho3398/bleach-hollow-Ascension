// C.603 (GDD 7절 v6.295 — 사용자 2026-12-01 "그리고 전투 첫 시작하면, 블록 계산식 맞춰서 3개 주고 시작하고, 지금 블록 쓰면, 좀 이상한게, 모션 먼저 나오고,
// 딜레이 n초동안 멀뚱히 있다가 다음 공격 하거든?? 블록 누른 시점부터 선딜레이, 딜 들어가는 시점, 후딜레이 싹 맞추고, 그 딜레이동안 모션이 정확히 나오게 해서
// 기다린다는 느낌보단, 스킬 사용중이구나가 느껴지게 만들어. 그리고, 블록 연달아쓰면, 그 블록들 순서 메겨서 기존 모션 끝나야 다음 블록 사용되고 딜 들어가고 이런식으로 진행하고."):
// ① 전투 시작 블록 3개(출현표 평소 뽑기·칸 상한·생성 타이머 0부터) ② 블록 하나 = 선딜 + 타격 + 후딜 = 기준 길이(모션이 꽉 채움) ③ 연속 사용 = 누른 순서 줄 — 앞이 끝나야 다음(빨리 감기 없음)
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getEnemy } from '../src/data/enemies';
import {
  BASIC_SKILL_ID, applyInput, blockHitDelayOf, blockMotionBusy, blockMotionOf, createCombat, drainCombatEvents, step, ticksOf,
  type Block, type CombatEvent, type CombatParams, type CombatState,
} from '../src/engine/combat';
import { botInput } from '../src/engine/combat/bot';

const CX = BALANCE.provisional.combat;
const normal = getEnemy('test-a');
let uid = 50000;
const blk = (family: string): Block => ({ uid: uid++, kind: 'skill', traitId: BASIC_SKILL_ID, family });
/** 짧은 몸(0.4초 동작, 타격 0.1초)으로 기준 길이(1·2단계 1.2초)를 꽉 채우는지 본다 */
const SHORT = { fastMax: 1.5, basic: { total: 0.6, hit: 0.3 }, block: { total: 0.4, hit: 0.1 }, blockLength: CX.motion.blockLength };
const mk = (params: Partial<CombatParams> = {}, seed = 3): CombatState =>
  createCombat(seed, { enemy: normal, params: { critChance: 0, blockCritChance: 0, enemyCritChance: 0, enemyDamageVariance: 0, voidChance: 0, ...params } });
const quiet = (params: Partial<CombatParams> = {}): CombatState => {
  const s = mk({ motion: SHORT, hitDelay: { ...CX.hitDelay, block: 0.1 }, ...params });
  s.tray = [];
  s.spawnTimer = 1e9;
  s.enemy.hp = s.enemy.maxHp = 1e12;
  s.enemy.attackTimer = 1e9;
  s.enemy.actionTimer = 1e9;
  s.params.timeLimitSeconds = 1e9;
  return s;
};
const run = (s: CombatState, ticks: number): { tick: number; e: CombatEvent }[] => {
  const out: { tick: number; e: CombatEvent }[] = [];
  for (let i = 0; i < ticks && s.status === 'playing'; i++) {
    step(s);
    for (const e of drainCombatEvents(s)) out.push({ tick: s.tick, e });
  }
  return out;
};

/** C.610 띵·띵·띵은 화면만 (엔진은 시작에 3개) — 그대로 */
const settleStart = (s: ReturnType<typeof mk>) => s;

describe('① 전투 시작 블록 3개 (출현표 평소 뽑기)', () => {
  it('balance 값 3 · 모든 전투가 3개를 받고 시작 · 생성 타이머는 간격 하나(0부터)', () => {
    expect(CX.startBlocks).toBe(3);
    expect(CX.useQueue).toBe(true);
    for (const seed of [1, 2, 3, 4]) {
      const s = settleStart(mk({}, seed));
      expect(s.tray).toHaveLength(3);
      const spawns = drainCombatEvents(s).filter((e) => e.kind === 'spawn');
      expect(spawns).toHaveLength(3);
    }
    const s = mk();
    const first = s.spawnTimer;
    let n = 0;
    while (s.tray.length === 3 && n < 200) {
      step(s);
      n++;
    }
    expect(n).toBeGreaterThanOrEqual(first - 1); // 옛: 첫 블록은 간격의 절반 뒤
  });
  it('칸 수 상한: 바가 2칸이면 2개만', () => {
    expect(settleStart(mk({ trayCapacity: 2 })).tray).toHaveLength(2);
    expect(settleStart(mk({ trayCapacity: 0 })).tray).toHaveLength(0);
  });
  it('폭주(공허) 블록 몫도 출현표 그대로 — 공허 확률 1이면 3개 모두 공허', () => {
    const s = settleStart(mk({ voidChance: 1, voidChanceMax: 1 }));
    expect(s.tray.map((b) => b.kind)).toEqual(['void', 'void', 'void']);
  });
  it('각본(튜토리얼) 전투는 각본이 블록을 정한다 — 시작 블록 없음', () => {
    const s = createCombat(1, { enemy: normal, script: { allow: ['use'], held: false } as never });
    expect(s.tray).toHaveLength(0);
  });
});

describe('② 블록 시간줄 = 선딜레이 → 타격 → 후딜레이, 합 = 기준 길이 (모션이 꽉 채움)', () => {
  it('짧은 몸(0.4초, 타격 0.1): 몸동작 = 기준 1.2초 · 1배 · 준비 동작 2배(0.2) + 타격 멈춤 0.7 + 돌아옴 0.3 (C.610 — 옛 C.603 배율 1/3·선딜 0.3)', () => {
    const p = quiet().params;
    const m = blockMotionOf(p, null, 1)!;
    expect(m.total).toBeCloseTo(1.2, 9);
    expect(m.rate).toBe(1);
    expect(m.hit).toBeCloseTo(0.2, 9); // 선딜 = 준비 동작 0.1 × 2
    expect(m.hold).toBeCloseTo(0.7, 9);
    expect(blockHitDelayOf(p, null, 1)).toBeCloseTo(m.hit, 9);
    const pre = m.hit;
    const post = m.total - m.hit;
    expect(pre + post).toBeCloseTo(1.2, 9); // 선딜 + 후딜 = 기준 길이 (타격은 그 사이 한 순간)
  });
  it('엔진: 누른 틱부터 기준 길이 동안 몸동작 줄 · 피해는 선딜 끝 틱(타격) · 끝나는 틱부터 평타 — 서 있는 구간 0', () => {
    const s = quiet();
    s.tray.push(blk('family-a'));
    const hp0 = s.enemy.hp;
    expect(applyInput(s, { type: 'use', cell: 0 })).toBe(true);
    drainCombatEvents(s);
    const len = ticksOf(s.params, 1.2);
    const hitTick = Math.ceil(blockHitDelayOf(s.params, null, 1) / s.params.tickSeconds - 1e-6); // 선딜레이 = 0.2초 (C.610 — 옛 0.3)
    let landed = -1;
    let busy = 0;
    while (blockMotionBusy(s) && busy < 100) {
      step(s);
      busy++;
      if (landed < 0 && s.enemy.hp < hp0) landed = busy;
    }
    expect(busy).toBe(len); // 선딜 + 후딜 = 몸동작 줄 = 기준 길이
    expect(Math.abs(landed - hitTick)).toBeLessThanOrEqual(1); // 피해 = 타격 순간 (선딜이 끝난 틱)
    expect(landed).toBeLessThan(len);
  });
});

describe('③ 연속 사용 = 누른 순서 줄 (앞 블록 후딜레이까지 끝나야 다음 — 빨리 감기·앞 자르기 없음)', () => {
  const three = () => {
    const s = quiet();
    s.tray.push(blk('family-a'), blk('family-b'), blk('family-c'));
    const uids = s.tray.map((b) => b.uid);
    // C.610 (GDD 7절 v6.320 예약): 누르면 바에서 바로 빠지므로 셋 다 맨 앞 칸 — 옛 C.603 은 바에 남아 cell 0·0·1
    applyInput(s, { type: 'use', cell: 0 });
    applyInput(s, { type: 'use', cell: 0 });
    applyInput(s, { type: 'use', cell: 0 });
    return { s, uids, first: drainCombatEvents(s) };
  };
  it('첫 블록만 바로 쓰이고, 나머지는 바에서 바로 빠져 예약 1·2 (옛 C.603: 바에 남아 줄 순서 숫자)', () => {
    const { s, uids, first } = three();
    expect(first.filter((e) => e.kind === 'swing' && e.hit.kind === 'block')).toHaveLength(1);
    expect(s.useQueue?.map((r) => r.blocks.map((b) => b.uid))).toEqual([[uids[1]], [uids[2]]]);
    expect(first.filter((e) => e.kind === 'block-queue').map((e) => e.kind === 'block-queue' && e.order)).toEqual([1, 2]);
    expect(s.tray).toHaveLength(0); // 바가 빔 — 빈 칸엔 바로 다른 블록이 생길 수 있다
    expect(applyInput(s, { type: 'use', cell: 0 })).toBe(false); // 바가 비어 누를 블록 없음
  });
  it('차례가 오면 그 순간 블록 사건·몸동작(1배)이 나고, 간격 = 기준 길이 (줄 선 블록 배속 1)', () => {
    const { s } = three();
    const len = ticksOf(s.params, 1.2);
    const evs = run(s, len * 3);
    const starts = evs.filter((x) => x.e.kind === 'block-motion');
    expect(starts.map((x) => x.e)).toEqual([2, 3].map((id) => expect.objectContaining({ kind: 'block-motion', id, rate: 1, trim: 0 }))); // C.610: hit·hold 도 실림
    expect(starts[0]!.tick).toBe(len); // 첫 블록(0틱에 시작)이 끝난 틱
    expect(starts[1]!.tick - starts[0]!.tick).toBe(len);
    const blocks = evs.filter((x) => x.e.kind === 'swing' && x.e.hit.kind === 'block');
    expect(blocks.map((x) => x.tick)).toEqual(starts.map((x) => x.tick)); // 이펙트 시작 = 실제 시작 순간
    expect(evs.some((x) => x.e.kind === 'motion-hasten')).toBe(false);
  });
  it('평타는 줄 전체 동안 멈춤 — 마지막 블록이 끝난 뒤에야 평타', () => {
    const { s } = three();
    s.player.attackTimer = 1;
    const len = ticksOf(s.params, 1.2);
    const evs = run(s, len * 3 + 30);
    const basics = evs.filter((x) => x.e.kind === 'swing' && x.e.hit.kind === 'player-attack');
    expect(basics.length).toBeGreaterThan(0);
    expect(basics[0]!.tick).toBeGreaterThanOrEqual(len * 3);
  });
  it('몸동작 없는 블록(공허)은 줄 없이 바로 · 줄 끄기(useQueue false)는 옛 동작', () => {
    const s = quiet();
    s.tray.push(blk('family-a'), { uid: uid++, kind: 'void', traitId: null });
    applyInput(s, { type: 'use', cell: 0 });
    drainCombatEvents(s);
    expect(applyInput(s, { type: 'use', cell: 0 })).toBe(true);
    expect(drainCombatEvents(s).some((e) => e.kind === 'block' && e.block === 'void')).toBe(true);
    const o = quiet({ useQueue: false });
    o.tray.push(blk('family-a'), blk('family-b'));
    applyInput(o, { type: 'use', cell: 0 });
    applyInput(o, { type: 'use', cell: 0 });
    expect(drainCombatEvents(o).filter((e) => e.kind === 'swing' && e.hit.kind === 'block')).toHaveLength(2);
  });
  it('봇은 블록 시간줄 중엔 블록을 누르지 않고 기다린다(소모품·장비는 쓴다)', () => {
    const s = quiet();
    s.tray.push(blk('family-a'), blk('family-a'), blk('family-a'), blk('family-b'));
    applyInput(s, { type: 'use', cell: 3 });
    expect(blockMotionBusy(s)).toBe(true);
    const inp = botInput(s);
    expect(inp?.type === 'use').toBe(false);
  });
});
