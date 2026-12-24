// C.977 (사용자 2026-12-24): 장신구 옵션 '모션 시간' −% (GDD 7-2·9-1) · 자동 흡수 '블록 종류' (6-17 ③) · 자동 진행 설정 = [자동 진행] 누르면 뜨는 창 (6-2·6-17)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getEnemy } from '../src/data/enemies';
import { getFaction } from '../src/data/factions';
import {
  AUTO_ABSORB_FAMILIES, autoAbsorbChoice, defaultAutoAbsorbOptions, newBuild, sanitizeAutoAbsorbOptions, type AutoAbsorbState,
} from '../src/engine/absorb';
import {
  BASIC_SKILL_ID, applyInput, blockHitDelayOf, blockMotionOf, blockMotionTarget, createCombat, defaultCombatParams, step, type CombatParams, type CombatState,
} from '../src/engine/combat';
import { ACC_OPTIONS, applyGearToParams, emptyCarry } from '../src/engine/gear';
import { migrateSave, newSaveData } from '../src/game';
import { gearLinesText, gearName } from '../src/inventory';
import { STAT_IDS } from '../src/data/schema';

const GX = BALANCE.provisional.gear;
const base = (): CombatParams => defaultCombatParams();
const withMotion = (v: number): CombatParams => {
  const p = base();
  applyGearToParams(p, { ...emptyCarry(), motion: v });
  return p;
};
let uid = 1;
/** 조용한 전투에서 블록 n번을 이어 쓰고 몸동작이 차지한 틱 수를 잰다 */
function motionTicks(p: CombatParams, n: number): number {
  const s: CombatState = createCombat(1, { enemy: getEnemy('test-a'), params: { ...p, blockPlayDamage: 1, critChance: 0, blockPlayCrit: 0 } });
  s.enemy.hp = s.enemy.maxHp = 1e12;
  s.enemy.attackTimer = s.enemy.actionTimer = s.spawnTimer = 1e9;
  s.params.timeLimitSeconds = 1e9;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    s.tray = [{ uid: uid++, kind: 'skill', traitId: BASIC_SKILL_ID, family: 'family-a' }];
    const t = s.tick;
    expect(applyInput(s, { type: 'use', cell: 0 })).toBe(true);
    sum += s.motion!.cur!.endTick - t;
    while (s.motion!.cur) step(s);
  }
  return sum;
}

describe('모션 시간 −% (GDD 7-2·9-1)', () => {
  it('블록 몸동작 길이와 타격 시각이 같은 비율로 준다 · 상한 30%', () => {
    const p = base();
    for (const cut of [0.06, 0.3]) {
      const q = withMotion(cut);
      for (const c of [1, 2, 3]) {
        const k = `family-a:${c}`;
        expect(blockMotionTarget(q.motion, c)).toBeCloseTo(blockMotionTarget(p.motion, c)! * (1 - cut), 9);
        expect(blockMotionOf(q, k)!.total).toBeCloseTo(blockMotionOf(p, k)!.total * (1 - cut), 9);
        expect(blockMotionOf(q, k)!.hit).toBeCloseTo(blockMotionOf(p, k)!.hit * (1 - cut), 9);
        expect(blockHitDelayOf(q, k)).toBeCloseTo(blockHitDelayOf(p, k) * (1 - cut), 9);
      }
    }
    expect(withMotion(0.9).motion!.blockCut).toBe(GX.motionCap);
    expect(GX.motionCap).toBe(0.3);
  });
  it('0.1초 틱에 묻히지 않는다: 10번 이어 쓰면 평균이 정확한 길이', () => {
    const full = motionTicks(base(), 10);
    expect(full).toBe(Math.round(blockMotionTarget(base().motion, 1)! * 100));
    for (const cut of [0.03, 0.06, 0.15]) expect(Math.abs(motionTicks(withMotion(cut), 10) - full * (1 - cut))).toBeLessThan(1);
  });
  it('평타·적·마무리 연출·몸동작 없는 블록은 그대로', () => {
    const p = base(), q = withMotion(0.3);
    expect(q.motion!.basic).toEqual(p.motion!.basic);
    expect(q.hitDelay).toEqual(p.hitDelay);
    const { blockCut, ...rest } = q.motion!;
    expect(blockCut).toBe(0.3);
    expect(rest).toEqual(p.motion);
    expect({ ...q, motion: null }).toEqual({ ...p, motion: null }); // 다른 칸(마무리 연출 finisherCine 포함)은 안 건드린다
    const none = { motion: { ...q.motion!, block: { total: 0, hit: 0 }, blockBy: {} }, hitDelay: q.hitDelay };
    expect(blockMotionOf(none, null)).toBeNull();
    expect(blockHitDelayOf(none, null)).toBe(p.hitDelay.block);
  });
  it('옵션 풀·이름·글: 장신구 옵션, 전설 줄 4~10%', () => {
    expect(ACC_OPTIONS).toContain('motion');
    expect(GX.accLines.motion).toEqual([[0.02, 0.03], [0.05, 0.07]]);
    expect(GX.legendOpts.accessory.motion).toEqual([0.04, 0.1]);
    for (const id of ['hollow', 'shinigami']) {
      const f = getFaction(id);
      expect(gearName({ kind: 'accessory', grade: 'epic', opt: 'motion' }, f)).toMatch(/^영웅 모션 /);
      expect(gearLinesText({ motion: 0.06 }, f)).toBe('모션 시간 −6%');
    }
  });
});

describe('자동 흡수 블록 종류 (GDD 6-17 ③)', () => {
  const room = Object.fromEntries(STAT_IDS.map((x) => [x, 5]));
  const st = (over: Partial<AutoAbsorbState> = {}): AutoAbsorbState => ({ build: newBuild(), evRoom: room, risk: 0, riskLimit: 100, bossTrait: null, ...over });
  const enemy = { element: 'fire', ev: { atk: 1 }, candidates: ['t-fire-a', 't-fire-b', 't-fire-c'], strength: 1 };
  const opt = (families: string[], stats: string[] = ['atk']) => sanitizeAutoAbsorbOptions({ elements: ['fire', 'blood'], families, stats });
  it('고른 종류 안에서만 고른다 (보스 블록 → 새 블록 → 가진 블록)', () => {
    expect(autoAbsorbChoice(enemy, opt(['family-b']), st())).toEqual({ mode: 'both', blockId: 't-fire-b' });
    expect(autoAbsorbChoice(enemy, opt(['family-b', 'family-c']), st({ build: { owned: ['t-fire-b'] } }))).toEqual({ mode: 'both', blockId: 't-fire-c' });
    expect(autoAbsorbChoice(enemy, opt(['family-b']), st({ build: { owned: ['t-fire-b'] } }))).toEqual({ mode: 'both', blockId: 't-fire-b' });
    const boss = { ...enemy, candidates: ['t-fire-b', 'boss-sand-maw'] }; // 보스 블록 = family-a
    expect(autoAbsorbChoice(boss, opt(['family-a', 'family-b']), st({ bossTrait: 'boss-sand-maw' })).blockId).toBe('boss-sand-maw');
    expect(autoAbsorbChoice(boss, opt(['family-b']), st({ bossTrait: 'boss-sand-maw' })).blockId).toBe('t-fire-b');
  });
  it('고른 종류의 블록이 없으면 속성이 안 맞은 것과 같다', () => {
    const only = { ...enemy, candidates: ['t-fire-a'] };
    expect(autoAbsorbChoice(only, opt(['family-b']), st())).toEqual({ mode: 'stat' });
    expect(autoAbsorbChoice(only, opt(['family-b'], []), st())).toEqual({ mode: 'none' });
    expect(autoAbsorbChoice(only, opt([]), st())).toEqual({ mode: 'stat' });
  });
  it('종류가 없는 블록(혈·독 등)은 종류로 거르지 않는다', () => {
    expect(autoAbsorbChoice({ ...enemy, element: 'blood', candidates: ['t-blood'] }, opt([]), st())).toEqual({ mode: 'both', blockId: 't-blood' });
  });
  it('옛 저장값(형식 155) = 종류 전부 켜짐, 고른 속성·능력치 그대로', () => {
    expect(defaultAutoAbsorbOptions().families).toEqual([...AUTO_ABSORB_FAMILIES]);
    const old = JSON.parse(JSON.stringify(newSaveData('hollow', 1)));
    old.meta.format = 155;
    old.autoAbsorb = { elements: ['fire'], stats: ['atk'] };
    expect(migrateSave(old)!.autoAbsorb).toEqual({ elements: ['fire'], families: [...AUTO_ABSORB_FAMILIES], stats: ['atk'] });
  });
});

describe('자동 진행 설정 창 화면 증명 (GDD 6-2·6-17)', () => {
  it('호로·사신: 창 안 스크롤 없음 · 뒤로 = 스테이지 창 · [진행] = 저장 + 자동 출발 · 잠김 = 안 열림', () => {
    type Win = { scroll: boolean; overflow: string[]; text: string };
    const p = JSON.parse(readFileSync('docs/captures/c977/proof.json', 'utf8')) as { errors: string[]; runs: Record<string, { stage: Win; settings: Win | null; afterBack?: { settings: number; stage: number }; afterGo?: string; saved?: string[] }> };
    expect(p.errors).toEqual([]);
    for (const [k, id] of [['hollow-r1', 'hollow'], ['shinigami-r1', 'shinigami']] as const) {
      const r = p.runs[k]!;
      expect(r.stage.scroll || r.settings!.scroll).toBe(false);
      expect(r.stage.text).not.toContain('흡수할');
      expect(r.settings!.text).toContain(`흡수할 블록 종류 모두 선택 모두 해제 ${getFaction(id).families.map((f) => f.abbr).join(' ')}`);
      expect(r.afterBack).toEqual({ settings: 0, stage: 1 });
      expect(r.afterGo).toContain('is-auto');
      expect(r.saved).toEqual(['["family-a","family-c"]']);
    }
    expect(p.runs['shinigami-r0']!.settings).toBeNull();
  });
});
