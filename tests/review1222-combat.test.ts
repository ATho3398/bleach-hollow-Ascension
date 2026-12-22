// 코드 점검 2026-12-22 전투: 꺼진 특수 블록 예약(C1) · 아라포 쉼 동안 예약(C2) · 예약한 고정 블록이 돌아올 자리(C5) · 멈춘 동안 처형 원(C7) · 거절된 발도 떼기 기록(C8)
import { describe, expect, it } from 'vitest';
import { useImmediateHits } from './helpers/hitDelay';
import { BALANCE } from '../src/config/balance';
import { getEnemy } from '../src/data/enemies';
import { getForm } from '../src/data/evolution';
import {
  BASIC_SKILL_ID, applyInput, createCombat, drainCombatEvents, evoResting, evoSpecialUsable, foeExecuteRingOf, step, ticksOf,
  type Block, type CombatParams, type CombatState,
} from '../src/engine/combat';
import { applyEvolutionToParams, evoParamsOf } from '../src/engine/evolution';
import { buildCombatParams } from '../src/engine/absorb/build';
import { newSaveData, switchKitMode } from '../src/game';
import { testGrantTranscendent } from '../src/engine/testMode';
useImmediateHits();

const CX = BALANCE.provisional.combat;
const MOTION = { fastMax: 1.5, basic: { total: 0.6, hit: 0.3 }, block: { total: 0.4, hit: 0.1 }, blockLength: CX.motion.blockLength };
let uid = 98000;
const blk = (family = 'family-a'): Block => ({ uid: uid++, kind: 'skill', traitId: BASIC_SKILL_ID, family });
const mk = (extra: Partial<CombatParams>, enemy = 'test-a'): CombatState => {
  const s = createCombat(7, { enemy: getEnemy(enemy), params: { critChance: 0, blockCritChance: 0, enemyCritChance: 0, enemyDamageVariance: 0, voidChance: 0, enemyImmortal: true, motion: MOTION, useQueue: true, ...extra } });
  s.spawnTimer = 1e9;
  s.player.attackTimer = 1e9;
  s.enemy.attackTimer = 1e9;
  s.enemy.actionTimer = 1e9;
  return s;
};
const run = (s: CombatState, secs: number) => { for (let i = 0; i < ticksOf(s.params, secs); i++) step(s); drainCombatEvents(s); };
const chupa = () => {
  const s = mk({ evo: evoParamsOf(getForm('t4:blood:physical'), 'hollow')! });
  expect(s.tray[0]?.traitId).toBe('evo:vessel');
  return s;
};
const vessels = (s: CombatState) => s.tray.filter((b) => b.traitId === 'evo:vessel').length;

describe('예약과 꺼진 블록', () => {
  it('꺼진 고정 혈 블록은 다른 블록 동작 중에 눌러도 거절되고 남는다 (C1)', () => {
    const s = chupa();
    s.tray.push(blk());
    expect(evoSpecialUsable(s, s.tray[0])).toBe(false);
    expect(applyInput(s, { type: 'use', cell: 1 })).toBe(true);
    expect(applyInput(s, { type: 'use', cell: 0 })).toBe(false);
    run(s, 5);
    expect(vessels(s)).toBe(1);
  });
  it('예약한 뒤 꺼졌으면 차례가 와도 사라지지 않고 바로 돌아온다 (C1)', () => {
    const s = chupa();
    s.tray.push(blk());
    s.evo!.stacks.stored!.n = s.player.maxHp * 0.5;
    applyInput(s, { type: 'use', cell: 1 });
    expect(applyInput(s, { type: 'use', cell: 0 })).toBe(true);
    s.evo!.stacks.stored!.n = 0;
    run(s, 5);
    expect(vessels(s)).toBe(1);
  });
  it('예약한 고정 블록이 돌아올 자리를 남겨 바가 칸 수를 넘지 않는다 (C5)', () => {
    const s = chupa();
    s.tray.push(blk());
    s.evo!.stacks.stored!.n = s.player.maxHp * 0.5;
    applyInput(s, { type: 'use', cell: 1 });
    applyInput(s, { type: 'use', cell: 0 });
    while (s.tray.length < s.params.trayCapacity - 1) s.tray.push(blk('family-b'));
    s.spawnTimer = 1;
    let max = 0;
    for (let i = 0; i < ticksOf(s.params, 4); i++) { step(s); if (s.useQueue?.length) s.spawnTimer = Math.min(s.spawnTimer, 1); max = Math.max(max, s.tray.length); }
    expect(vessels(s)).toBe(1);
    expect(max).toBeLessThanOrEqual(s.params.trayCapacity);
  });
  it('아라포: 쉬는 동안 줄 선 블록은 기다렸다가 쓰이고, 새 예약은 거절된다 (C2)', () => {
    const s = mk({ evo: evoParamsOf(getForm('h4:fail'), 'hollow')! });
    s.tray = [blk(), blk('family-b'), blk('family-c'), blk('family-a')];
    s.evo!.stacks.tired = { ...(s.evo!.stacks.tired ?? {}), n: 1e6 } as never;
    const used = () => s.skillsUsed.length;
    applyInput(s, { type: 'use', cell: 0 });
    step(s);
    if (!evoResting(s)) s.evo!.restUntil = s.tick + ticksOf(s.params, 2);
    const at = used();
    s.useQueue = [{ blocks: [s.tray.shift()!] }];
    expect(applyInput(s, { type: 'use', cell: 0 })).toBe(false);
    run(s, 1);
    expect(evoResting(s)).toBe(true);
    expect([used() - at, s.useQueue!.length]).toEqual([0, 1]);
    run(s, 4);
    expect([used() - at, s.useQueue!.length]).toEqual([1, 0]);
  });
});

it('적이 멈춘 동안 처형 원도 멈춘다 (C7)', () => {
  const s = mk({}, 'kyo-basic');
  s.player.hp = s.player.maxHp * 0.02;
  step(s);
  const left = () => foeExecuteRingOf(s)!.hitTick - s.tick;
  const a = left();
  s.enemy.stunTicks = 40;
  for (let i = 0; i < 40; i++) step(s);
  expect(s.status).toBe('playing');
  expect(left()).toBe(a);
  for (let i = 0; i < a + 60 && s.status === 'playing'; i++) step(s);
  expect(s.lossReason).toBe('executed');
});

it('거절된 발도 떼기도 입력 기록에 남는다 (C8)', () => {
  const sv = newSaveData('hollow', 0);
  testGrantTranscendent(sv, 'ichigo', 2000);
  switchKitMode(sv, 'tybw');
  const p: Partial<CombatParams> = { ...buildCombatParams(sv.build, sv.factionId) };
  applyEvolutionToParams(p, sv.evolution, sv.factionId, 0, false);
  const s = createCombat(1, { enemy: getEnemy('test-a'), params: p });
  s.tray = [];
  applyInput(s, { type: 'stance' });
  s.tray = [{ uid: 5, kind: 'skill', traitId: 'kit:odachi', family: null, element: null, solo: true }];
  expect(applyInput(s, { type: 'draw', cell: 0 })).toBe(true);
  s.stunTicks = 30;
  expect(applyInput(s, { type: 'draw-release' })).toBe(false);
  expect(s.kit!.draw).toBeNull();
  expect(s.inputs.at(-1)!.input.type).toBe('draw-release');
});
