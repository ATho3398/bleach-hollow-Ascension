// 코드 점검 2026-12-22: 초월자 전투 모드 유지(E2) · 예약한 블록의 숙성(C3)·굳음(C4) · 새 종족 json 만 넣어도 안 멈춤(T1·T2)
import { describe, expect, it } from 'vitest';
import { useImmediateHits } from './helpers/hitDelay';
import { BALANCE } from '../src/config/balance';
import { getEnemy } from '../src/data/enemies';
import { COMBOS, FORM_TABLE, getForm, parseCombos } from '../src/data/evolution';
import { FACTIONS } from '../src/data/factions';
import { PHYS_ELEMENT_IDS, physAbilityName, physBlockName, physElementOf } from '../src/data/evolution/physBlocks';
import { pickFaction } from '../src/data/schema';
import { TITLES } from '../src/data/titles';
import { TRAITS } from '../src/data/traits';
import { BASIC_SKILL_ID, applyInput, createCombat, drainCombatEvents, step, ticksOf, type Block, type CombatEvent, type CombatParams, type CombatState } from '../src/engine/combat';
import { cloneEvolution, evoParamsOf, newEvolution } from '../src/engine/evolution';
import { trait4CondsOf } from '../src/engine/evolution/traitPool';
import type { T4Fx } from '../src/engine/combat/trait4';
useImmediateHits();

it('진화 상태를 복사해도 초월자 전투 모드가 남는다 (E2, GDD 12-4)', () => {
  const e = newEvolution(1);
  e.kit = { id: 'ichigo', levels: { a: 2 }, mode: 'tybw' } as typeof e.kit;
  const c = cloneEvolution(e);
  expect(c.kit).toEqual(e.kit);
  c.kit!.levels.a = 9;
  expect(e.kit!.levels.a).toBe(2);
});

const CX = BALANCE.provisional.combat;
const MOTION = { fastMax: 1.5, basic: { total: 0.6, hit: 0.3 }, block: { total: 0.4, hit: 0.1 }, blockLength: CX.motion.blockLength };
let uid = 97000;
const blk = (family = 'family-a'): Block => ({ uid: uid++, kind: 'skill', traitId: BASIC_SKILL_ID, family });
const mk = (extra: Partial<CombatParams>): CombatState => {
  const s = createCombat(7, { enemy: getEnemy('test-a'), params: { critChance: 0, blockCritChance: 0, enemyCritChance: 0, enemyDamageVariance: 0, voidChance: 0, enemyPassive: true, enemyImmortal: true, motion: MOTION, useQueue: true, ...extra } });
  s.tray = [];
  s.spawnTimer = 1e9;
  return s;
};
const tick = (s: CombatState, n = 1): CombatEvent[] => {
  const out: CombatEvent[] = [];
  for (let i = 0; i < n; i++) { step(s); out.push(...drainCombatEvents(s)); }
  return out;
};
const blockDmg = (evs: CombatEvent[], chain: number) => evs.filter((e): e is Extract<CombatEvent, { kind: 'block' }> => e.kind === 'block' && e.chain === chain).map((e) => e.damage);
/** 묶음(n개)을 secs 초 묵힌 뒤 바로 / 다른 블록 동작 중에 예약해서 쓴 피해 */
const useGroup = (extra: Partial<CombatParams>, n: number, secs: number, queued: boolean) => {
  const s = mk(extra);
  s.tray.push(...Array.from({ length: n }, () => blk()));
  tick(s, ticksOf(s.params, secs));
  if (queued) {
    s.tray.push(blk('family-b'));
    applyInput(s, { type: 'use', cell: n });
    drainCombatEvents(s);
  }
  expect(applyInput(s, { type: 'use', cell: 0 })).toBe(true);
  expect(s.useQueue?.length ?? 0).toBe(queued ? 1 : 0);
  const evs = [...drainCombatEvents(s), ...tick(s, ticksOf(s.params, 4))];
  return { dmg: blockDmg(evs, n).at(-1), shield: evs.some((e) => e.kind === 'evo-proc' && e.text === '굳음!') };
};

describe('예약한 블록 (C3·C4)', () => {
  it('숙성: 예약해서 써도 묵힌 만큼 세다', () => {
    const t = { trait4: { fx: [{ kind: 'blockAge', per: 0.08, max: 0.4 }] as T4Fx[], conds: trait4CondsOf({}) } };
    const now = useGroup(t, 2, 3.02, false);
    expect(useGroup(t, 2, 3.02, true).dmg).toBeCloseTo(now.dmg!, 6);
    expect(useGroup(t, 2, 0.05, true).dmg).toBeLessThan(now.dmg!);
  });
  it('굳음: 굳은 3체인은 예약해서 써도 굳은 효과, 덜 굳은 묶음은 기다리는 동안 굳지 않는다', () => {
    const p = { playerElements: ['earth'], evo: evoParamsOf(getForm('t4:earth:special'), 'shinigami')! };
    const now = useGroup(p, 3, 2.1, false);
    expect(now.shield).toBe(true);
    const q = useGroup(p, 3, 2.1, true);
    expect(q.shield).toBe(true);
    expect(q.dmg).toBeCloseTo(now.dmg!, 6);
    expect(useGroup(p, 3, 1.8, true).shield).toBe(false);
  });
});

describe('새 종족 json 만 넣은 상태 (T1·T2, GDD 2-1)', () => {
  it('표시 글이 없는 종족도 이름을 고른다 · 콤보 검사가 앱을 멈추지 않는다', () => {
    expect(pickFaction({ a: '가', b: '나' }, 'c')).toBe('가');
    expect(pickFaction({ a: '가', '*': '공통' }, 'c')).toBe('공통');
    for (const el of PHYS_ELEMENT_IDS) expect(physBlockName(el, 'new-faction') && physAbilityName(el, 'new-faction')).toBeTruthy();
    const raw = JSON.parse(JSON.stringify(COMBOS)) as { name: Record<string, string> }[];
    for (const c of raw) delete c.name[FACTIONS[1]!.id];
    expect(() => parseCombos(raw)).not.toThrow();
    raw[0]!.name = {};
    expect(() => parseCombos(raw)).toThrow(/이름 없음/);
  });
  it('지금 있는 종족은 표시 글이 모두 있다 (빠지면 여기서 잡는다)', () => {
    const miss: string[] = [];
    const chk = (what: string, m: Record<string, unknown>) => { for (const f of FACTIONS) if ((m[f.id] ?? m['*']) === undefined) miss.push(`${what}: ${f.id}`); };
    for (const c of COMBOS) chk(c.id, c.name);
    for (const t of TRAITS) { chk(t.id, t.name); chk(`${t.id} 설명`, t.description as Record<string, unknown>); }
    for (const t of TITLES) if (!t.factions) chk(t.id, t.name);
    for (const el of PHYS_ELEMENT_IDS) { const d = physElementOf(el)!; chk(el, d.block.name); chk(el, d.ability.name); chk(el, d.block.proc); chk(el, d.ability.proc); }
    expect(FORM_TABLE.length).toBeGreaterThan(0);
    expect(miss).toEqual([]);
  });
});
