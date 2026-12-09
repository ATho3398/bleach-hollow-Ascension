/** C.536 호로 불·물리(소로) 여우불 재설계 (GDD 8-7 v6.196, 사용자 2026-11-24 "소로 여우불은 저거 말고, 여우불일 때 블록쓰면 화상으로 바꿔.
 *  그리고 여우불 1개당 효과로 바꾸고. 여우불 5개이상+화상이면 더 더 쎄지는거로 ㄱㄱ")
 *  여우불 0개 = 화상 없음 · 1~4개 = 개수 × 1개당 · 5개 이상 + 미화상 = 개수 × 1개당 · 5개 이상 + 이미 화상 = 개수 × 센 화상 1개당 (덮어쓰기) */
import { describe, expect, it } from 'vitest';
import { useImmediateHits } from './helpers/hitDelay';
import { BALANCE, BALANCE_VERSION } from '../src/config/balance';
import { getEnemy } from '../src/data/enemies';
import { getForm } from '../src/data/evolution';
import { validateEvoUniques } from '../src/data/evolution/uniques';
import { BASIC_SKILL_ID, applyInput, createCombat, drainCombatEvents, evoStat, statusMarksOf, step, ticksOf, type Block, type CombatEvent, type CombatParams, type CombatState } from '../src/engine/combat';
import { evoParamsOf } from '../src/engine/evolution';
import { evoUniqueLines } from '../src/ui/evolutionPanel';
import { PATCH_LABEL } from '../src/version';
useImmediateHits();

type Nums = Record<string, number> & { release: Record<string, number> };
const n = BALANCE.provisional.evoUniques.forms['t4:fire:physical']!.hollow as Nums;
const STILL: Partial<CombatParams> = { critChance: 0, blockCritChance: 0, enemyCritChance: 0, enemyDamageVariance: 0, voidChance: 0, enemyPassive: true, enemyImmortal: true };
let uid = 90000;
const mk = (extra: Partial<CombatParams> = {}): CombatState =>
  createCombat(7, { enemy: getEnemy('test-a'), params: { ...STILL, trayCapacity: 0, playerElements: ['fire'], playerAttackSeconds: 100, evo: evoParamsOf(getForm('t4:fire:physical'), 'hollow')!, ...extra } });
/** 여우불을 k 개로 (스택마다 따로 시간 — 충분히 길게) */
const fox = (s: CombatState, k: number) => {
  s.evo!.stacks.fox = { n: k, exp: Array.from({ length: k }, () => s.tick + 100000) };
};
/** 불 블록 1체인 */
const fire = (s: CombatState): CombatEvent[] => {
  const at = s.tray.length;
  s.tray.push({ uid: uid++, kind: 'skill', traitId: BASIC_SKILL_ID, family: 'family-a' } as Block);
  applyInput(s, { type: 'use', cell: at });
  return drainCombatEvents(s);
};
const procs = (evs: CombatEvent[]) => evs.filter((e) => e.kind === 'evo-proc').map((e) => (e as { text: string }).text);

const burn = (s: CombatState) => s.evo!.stacks.burn?.n ?? 0;
/** 불 블록 한 번 뒤 화상 스택 (C.638): 진화체 규칙이 add 만큼 → 공통 규칙이 이 블록에서 1 소모 → 공통 +burnAdd (상한 burnMax) */
const after = (b0: number, add: number) => {
  let b = Math.min(n.burnMax!, b0 + add);
  if (b > 0) b -= 1;
  return Math.min(n.burnMax!, b + n.burnAdd!);
};
const blockAndBurn = (evs: CombatEvent[]) => ({
  block: evs.find((e): e is Extract<CombatEvent, { kind: 'block' }> => e.kind === 'block')!.damage,
  burn: evs.filter((e): e is Extract<CombatEvent, { kind: 'evo-proc' }> => e.kind === 'evo-proc' && e.text === '화상!').reduce((a, e) => a + e.damage, 0),
});

// C.638 (GDD 8-7 v6.365 불 공통 화상 스택, 사용자 2026-12-03): C.536 의 결정(여우불 0개 = 화상 없음 · 1개 이상 = 개수 비례 · 5개 이상 + 이미 화상 = 센 화상)은 그대로,
// 화상의 모양만 '6초 버프 받는 피해 +개수 × 1개당'(evoStat dealt) → '화상 스택 +개수 × foxBurn(센 화상 foxBoost)'(공격마다 1 소모 · 방어 무시 추가 피해)
describe('C.536 소로 여우불 → 화상 (1개당 · 5개 이상 + 화상 = 센 화상) — C.638 화상 스택', () => {
  it('데이터 검사 통과 · 수치 = 여우불 2.5초·강화 문턱 5개 그대로, 센 화상 1개당 > 1개당', () => {
    expect(validateEvoUniques()).toEqual([]);
    expect(n).toMatchObject({ seconds: 2.5, need: 5 });
    expect(n.foxBoost!).toBeGreaterThan(n.foxBurn!);
    expect(n.burnGrow!).toBeGreaterThan(0); // 노력 곡선(시간 제한 능력 규칙): 1스택 몫 × (1 + 기울기 × 공속 투자율)
  });
  it('공속을 다 키운 몸(effort 1): 1스택 몫 × (1 + 기울기)', () => {
    const s = mk({ evo: { ...evoParamsOf(getForm('t4:fire:physical'), 'hollow')!, effort: 1 } });
    step(s);
    fox(s, 3);
    const b0 = Math.min(n.burnMax!, 3 * n.foxBurn!);
    const r = blockAndBurn(fire(s));
    expect(r.burn).toBeCloseTo(r.block * b0 * n.burnPct! * (1 + n.burnGrow!), 4);
  });
  it('여우불 0개 = 여우불 화상 없음(불 공통 +1 만)', () => {
    const s = mk();
    step(s);
    fox(s, 0);
    expect(procs(fire(s))).toEqual([]);
    expect(burn(s)).toBe(n.burnAdd);
    expect(evoStat(s, 'dealt')).toBe(0);
  });
  it('여우불 3개 = 화상 +3 × foxBurn', () => {
    const s = mk();
    step(s);
    fox(s, 3);
    expect(procs(fire(s))).toContain('여우불 화상!');
    expect(burn(s)).toBeCloseTo(after(0, 3 * n.foxBurn!), 6);
    expect(statusMarksOf(s, 'hollow').find((m) => m.key === 'evo-s-burn')?.on).toBe('foe');
  });
  it('여우불 5개 + 화상 없음 = 5 × foxBurn (센 화상 아님)', () => {
    const s = mk();
    step(s);
    fox(s, 5);
    const ps = procs(fire(s));
    expect(ps).toContain('여우불 화상!');
    expect(ps).not.toContain('센 화상!');
    expect(burn(s)).toBeCloseTo(after(0, 5 * n.foxBurn!), 6);
  });
  it('여우불 5개 + 이미 화상 = 센 화상 5 × foxBoost (발동 글자 한 번)', () => {
    const s = mk();
    step(s);
    fox(s, 2);
    fire(s);
    const b0 = burn(s);
    expect(b0).toBeGreaterThan(0);
    fox(s, 5);
    const ps = procs(fire(s));
    expect(ps.filter((x) => x === '센 화상!').length).toBe(1);
    expect(ps).not.toContain('여우불 화상!');
    expect(burn(s)).toBeCloseTo(after(b0, 5 * n.foxBoost!), 6);
  });
  it('여우불 4개 + 이미 화상 = 센 화상 아님 · 화상은 시간으로 안 꺼짐', () => {
    const s = mk();
    step(s);
    fox(s, 1);
    fire(s);
    const b0 = burn(s);
    fox(s, 4);
    expect(procs(fire(s))).toContain('여우불 화상!');
    expect(burn(s)).toBeCloseTo(after(b0, 4 * n.foxBurn!), 6);
    const b1 = burn(s);
    for (let i = 0, t = ticksOf(s.params, 30); i < t; i++) step(s);
    expect(burn(s)).toBe(b1);
  });
  it('레스렉시온: 여우불 3초 · 1스택 몫 = 해방 값', () => {
    const s = mk({ liberationUnique: true, liberationSeconds: 120 });
    step(s);
    s.liberation.gauge = 100;
    applyInput(s, { type: 'liberate' });
    drainCombatEvents(s);
    fox(s, 3);
    const b0 = Math.min(n.burnMax!, 3 * n.foxBurn!);
    const r = blockAndBurn(fire(s));
    expect(r.burn).toBeCloseTo(r.block * b0 * n.release.burnPct!, 4);
  });
  it('설명: 문턱 없는 화상 · 센 화상 · 불 공통 화상 한 줄 · 투자 괄호 없음', () => {
    const t = evoUniqueLines('t4:fire:physical', 'hollow', '레스렉시온').map((l) => l.text).join(' / ');
    // C.753 (옛 기대 '여우불이 있을 때 불 블록을 쓰면 적에게 화상' · '여우불이 n개 이상일 때 이미 화상인 적에게 불 블록을 쓰면 센 화상' · '일반 공격·블록이 맞을 때마다 화상 1을 써서')
    expect(t).toContain('여우불이 있을 때 불 블록 사용 시 적에게 화상');
    expect(t).toContain(`여우불 ${n.need}스택 이상이고 적이 이미 화상이면 대신 화상`);
    expect(t).toContain('일반 공격·블록 적중 시 화상 1스택 소모');
    expect(t).not.toMatch(/키울수록|다 키우면|\{/);
  });
  it('패치 C.536 · BALANCE 169', () => {
    expect(Number(PATCH_LABEL.slice(2))).toBeGreaterThanOrEqual(536);
    expect(BALANCE_VERSION).toBeGreaterThanOrEqual(169);
  });
});
