// 4단계 특성 풀 (GDD 8-6, 코딩381 — 사용자 2026-12-05 "특성은 구현 시키자 게임에 이제"): 풀 무작위·중복 제외·히든 확률·조건부 켜짐/꺼짐·
// 마이그레이션·전투 간 0 초기화·평타 없는 몸 대체·연타 변경·육성 특성·고유 능력으로 옮긴 소멸선/치우치지 않는 힘
import { describe, expect, it } from 'vitest';
import { useImmediateHits } from './helpers/hitDelay';
import { BALANCE } from '../src/config/balance';
import { getEnemy } from '../src/data/enemies';
import { FORM_TABLE, getForm } from '../src/data/evolution';
import { BASIC_SKILL_ID, applyInput, createCombat, drainCombatEvents, step, type Block, type CombatEvent, type CombatParams, type CombatState } from '../src/engine/combat';
import { addEv, applyEvolutionToParams, evoParamsOf, gainEvolutionAbility, newAbilityLoadout, newEvolution, recordEvolutionAbsorb, type EvolutionState } from '../src/engine/evolution';
import {
  firstNormalTraitOf, pickPoolTrait, T4_PREFIX, TRAIT_POOL_CELLS, trait4CondsOf, trait4ParamsOf, traitCondOn, traitDescription, traitGrowthOf, traitPoolCellOf, traitPoolDef, validateTraitPool,
} from '../src/engine/evolution/traitPool';
import { migrateSave, newSaveData, SAVE_FORMAT_VERSION } from '../src/game';
import { changeRisk } from '../src/engine/absorb/risk';
import { t4BasicPre, type T4Fx } from '../src/engine/combat/trait4';
import { abilityLines, equippedAbilitiesOf } from '../src/engine/evolution/formAbilities';
import { abilityGainRow } from '../src/ui/evolutionPanel';

useImmediateHits();
const T4 = BALANCE.provisional.trait4;
const STILL: Partial<CombatParams> = { critChance: 0, blockCritChance: 0, enemyCritChance: 0, enemyDamageVariance: 0, voidChance: 0, enemyPassive: true, enemyImmortal: true, motion: undefined };
const mk = (extra: Partial<CombatParams>, seed = 7): CombatState => createCombat(seed, { enemy: getEnemy('test-a'), params: { ...STILL, trayCapacity: 0, ...extra } });
const t4p = (fx: T4Fx[], conds = trait4CondsOf({})): CombatParams['trait4'] => ({ fx, conds });
const tick = (s: CombatState, n = 1): CombatEvent[] => {
  const out: CombatEvent[] = [];
  for (let i = 0; i < n && s.status === 'playing'; i++) { step(s); out.push(...drainCombatEvents(s)); }
  return out;
};
const atkDmg = (evs: CombatEvent[]) => evs.filter((e): e is Extract<CombatEvent, { kind: 'player-attack' }> => e.kind === 'player-attack').map((e) => e.damage);
const firstBasic = (s: CombatState): number => {
  for (let i = 0; i < 5000; i++) { const d = atkDmg(tick(s)); if (d.length) return d[0]!; }
  throw new Error('평타 없음');
};
let uid = 81000;
const basicBlock = (): Block => ({ uid: uid++, kind: 'skill', traitId: BASIC_SKILL_ID, family: 'family-a' });
const blockDamage = (s: CombatState): number => {
  const at = s.tray.length;
  s.tray.push(basicBlock());
  applyInput(s, { type: 'use', cell: at });
  return drainCombatEvents(s).filter((e): e is Extract<CombatEvent, { kind: 'block' }> => e.kind === 'block').reduce((a, e) => a + e.damage, 0);
};

describe('데이터', () => {
  it('26칸(일반 15 + 히든 11) · 칸마다 히든 1개 · 설명 자리 값 다 채움 · 종족 무관', () => {
    expect(validateTraitPool()).toEqual([]);
    expect(TRAIT_POOL_CELLS.filter((c) => !c.hiddenCell)).toHaveLength(15);
    expect(TRAIT_POOL_CELLS.filter((c) => c.hiddenCell)).toHaveLength(11);
    // 4단계 진화체 중 칸이 없는 것 = 실패형(특성 없음)·은퇴 진화체만
    const none = FORM_TABLE.filter((f) => f.tier === 4 && !f.retired && !traitPoolCellOf(f.id)).map((f) => f.id);
    expect(none).toEqual(['h4:fail']);
    expect(traitDescription('wanryeok')).toBe('힘 +12%');
    expect(traitDescription('geupso-norigi')).toBe(`일반 공격 치명 확률 +${Math.round((T4.fx['geupso-norigi']![0]!.basic as number) * 100)}%p`);
  });
});

describe('풀 무작위 (진화 판정 시드, 결정적)', () => {
  it('같은 시드 = 같은 결과 · 시드가 다르면 칸 안 여러 특성', () => {
    const a = pickPoolTrait('t4:water:physical', [], 12345);
    expect(pickPoolTrait('t4:water:physical', [], 12345)).toEqual(a);
    const seen = new Set<string>();
    for (let i = 0; i < 300; i++) seen.add(pickPoolTrait('t4:water:physical', [], i * 7919)!.id);
    expect([...seen].sort()).toEqual(traitPoolCellOf('t4:water:physical')!.traits.map((k) => T4_PREFIX + k).sort());
  });
  it('이미 가진 특성은 후보에서 빠지고, 풀을 다 가지면 없음 · 실패형 = 없음', () => {
    const cell = traitPoolCellOf('t4:normal:special')!;
    const owned = cell.traits.slice(0, cell.traits.length - 1).map((k) => T4_PREFIX + k);
    for (let i = 0; i < 50; i++) expect(pickPoolTrait('t4:normal:special', owned, i)!.id).toBe(T4_PREFIX + cell.traits[cell.traits.length - 1]);
    expect(pickPoolTrait('t4:normal:special', cell.traits.map((k) => T4_PREFIX + k), 1)).toBeNull();
    expect(pickPoolTrait('h4:fail', [], 1)).toBeNull();
    // 공유 특성(쌓은 기세)은 같은 id — 불 물리에서 가졌으면 불 특수에서 다시 안 뜬다
    for (let i = 0; i < 100; i++) expect(pickPoolTrait('t4:fire:special', ['t4:gise'], i)!.id).not.toBe('t4:gise');
  });
  it('히든 확률: 일반 칸 10% · 히든 칸 15% (2만 번)', () => {
    const rate = (formId: string) => {
      let h = 0;
      const n = 20000;
      for (let i = 0; i < n; i++) if (pickPoolTrait(formId, [], (i * 2654435761) >>> 0)!.hidden) h++;
      return h / n;
    };
    expect(rate('t4:earth:mixed')).toBeCloseTo(T4.hiddenChance, 1);
    expect(Math.abs(rate('t4:earth:mixed') - 0.1)).toBeLessThan(0.01);
    expect(Math.abs(rate('h4:frenzy') - 0.15)).toBeLessThan(0.01);
  });
  it('4단계 진화: 3단계 특성 자리에 풀 특성 · 칸 +1 · 각성형은 허우적 자리에', () => {
    const l = newAbilityLoadout();
    gainEvolutionAbility(l, getForm('t3:water'), undefined, 'hollow', 1);
    expect(Object.keys(l.owned)).toEqual(['el:water']);
    const g = gainEvolutionAbility(l, getForm('t4:water:physical'), getForm('t3:water'), 'hollow', 99);
    expect(g.kind).toBe('replaced');
    expect(Object.keys(l.owned)).toHaveLength(1);
    expect(Object.keys(l.owned)[0]!.startsWith(T4_PREFIX)).toBe(true);
    expect(l.slots).toBe(2);
    const a = newAbilityLoadout();
    a.owned['uniq:fail'] = 1;
    a.equipped = ['uniq:fail'];
    const ga = gainEvolutionAbility(a, getForm('h4:awakened'), getForm('h3:passage'), 'hollow', 5);
    expect(ga.kind).toBe('replaced');
    expect('uniq:fail' in a.owned).toBe(false);
    // 실패형 = 특성 없음 (3단계 특성만 사라짐)
    const f = newAbilityLoadout();
    gainEvolutionAbility(f, getForm('h3:fail'), undefined, 'hollow', 1);
    expect(gainEvolutionAbility(f, getForm('h4:fail'), getForm('h3:fail'), 'hollow', 3).kind).toBe('none');
  });
  it('진화 결과 줄: 히든이면 라벨 "히든 특성!"', () => {
    const row = abilityGainRow({ kind: 'new', id: 't4:kangta', hidden: true }, 1, 'hollow')!;
    expect(row.label).toBe('히든 특성!');
    expect(row.value).toContain('강타');
    expect(abilityGainRow({ kind: 'new', id: 't4:wanryeok' }, 1, 'hollow')!.label).toBe('특성');
  });
});

describe('조건부 켜짐/꺼짐', () => {
  it('문턱: 교감 70 · 컨디션 80 · 배부름 70 · 리스크 60~99 · 전투 안 조건은 null', () => {
    expect(trait4CondsOf({ bond: 69, condition: 80, fullness: 70 })).toMatchObject({ bond: false, condition: true, full: true });
    expect(traitCondOn('bond', { bond: 70 })).toBe(true);
    expect(traitCondOn('risk60', { risk: 60 })).toBe(true);
    expect(traitCondOn('risk60', { risk: 100 })).toBe(false);
    expect(traitCondOn('hp80', {})).toBeNull();
    expect(traitCondOn('liberation', {})).toBeNull();
  });
  it('집중(컨디션 80↑ 지능 +n%): 조건이 꺼지면 효과 0', () => {
    const fx = trait4ParamsOf(['t4:jipjung'])!.fx;
    const on = mk({ trait4: t4p(fx, trait4CondsOf({ condition: 90 })) });
    const off = mk({ trait4: t4p(fx, trait4CondsOf({ condition: 10 })) });
    const base = mk({});
    expect(on.player.stats.int).toBeCloseTo(base.player.stats.int * (1 + (T4.fx.jipjung![0]!.pct as number)));
    expect(off.player.stats.int).toBeCloseTo(base.player.stats.int);
  });
  it('상태 화면 줄: 이름 + 효과 + 히든 · 조건 키', () => {
    const l = newAbilityLoadout();
    l.owned = { 't4:kangta': 1, 't4:danjjak': 1 };
    l.equipped = Object.keys(l.owned);
    const lines = abilityLines(equippedAbilitiesOf(null, l), 'hollow');
    expect(lines.find((x) => x.name === '강타')).toMatchObject({ slot: '4단계', hidden: true });
    expect(lines.find((x) => x.name === '단짝')).toMatchObject({ cond: 'bond' });
  });
});

describe('전투', () => {
  it('전투가 끝나면 모든 특성 효과 0 — 새 전투는 새 상태(기합 첫 일반 공격 4번이 다시)', () => {
    const fx = trait4ParamsOf(['t4:gihap'])!.fx;
    const a = mk({ trait4: t4p(fx) });
    const plain = firstBasic(mk({}));
    const k = 1 + (T4.fx.gihap![0]!.bonus as number);
    expect(firstBasic(a)).toBeCloseTo(plain * k);
    for (let i = 0; i < 6; i++) firstBasic(a);
    expect(a.t4!.basics).toBeGreaterThan(4);
    const b = mk({ trait4: t4p(fx) });
    expect(b.t4!.basics).toBe(0);
    expect(firstBasic(b)).toBeCloseTo(plain * k);
  });
  it('평타 없는 몸(사신 한매): 일반 공격 효과가 블록에 붙는다', () => {
    const evo = evoParamsOf(getForm('h4:restraint'), 'shinigami')!;
    const fx: T4Fx[] = [{ kind: 'basicPct', bonus: 1 }];
    const without = blockDamage(mk({ evo, trayCapacity: 8 }));
    const withFx = blockDamage(mk({ evo, trayCapacity: 8, trait4: t4p(fx) }));
    expect(withFx).toBeGreaterThan(without * 1.5);
  });
  it('블록 피해 0 블록: 블록 피해 강화는 다음 일반 공격으로 (한 번)', () => {
    const s = mk({ trait4: t4p([]) });
    s.t4!.carryBlockToBasic = 0.5;
    expect(t4BasicPre(s, 1, 1).mult).toBeCloseTo(1.5);
    expect(t4BasicPre(s, 1, 1).mult).toBeCloseTo(1);
  });
  it('3단계 뇌 연타 = 연격 6% + 일반 공격 +8%', () => {
    const p: Partial<CombatParams> = {};
    applyEvolutionToParams(p, { ...newEvolution(), tierIndex: 2, formId: 't3:thunder', formHistory: ['t2:base', 't3:thunder'], ability: 'atk' }, 'hollow');
    expect(p.abilityEffects!.doubleHit).toBeCloseTo(0.06);
    expect(p.abilityEffects!.basicBonus).toBeCloseTo(0.08);
  });
  it('고유 능력으로 옮긴 특성: 허무형 몸 = 소멸선(센 값), 사신 천평환 = 치우치지 않는 힘', () => {
    const evo = (formId: string, fac: string) => {
      const p: Partial<CombatParams> = {};
      applyEvolutionToParams(p, { ...newEvolution(), tierIndex: 3, formId, formHistory: ['t2:base', formId], ability: 'atk', abilities: newAbilityLoadout() }, fac);
      return p.abilityEffects!;
    };
    expect(evo('h4:void', 'hollow').execute?.line).toBeCloseTo(BALANCE.provisional.evoUniques.traits.obliteration!.line!);
    expect(evo('h4:void', 'shinigami').execute).toBeTruthy();
    expect(evo('t4:normal:mixed', 'shinigami').offenseMax).toBe(true);
    expect(evo('t4:normal:mixed', 'hollow').offenseMax).toBeUndefined();
  });
  it('칸에 든 풀 특성 → 전투 재료 params.trait4 (효과 목록 + 이름)', () => {
    const p: Partial<CombatParams> = {};
    const l = newAbilityLoadout();
    l.owned = { 't4:kangta': 1 };
    l.equipped = ['t4:kangta'];
    applyEvolutionToParams(p, { ...newEvolution(), tierIndex: 3, formId: 't4:normal:physical', formHistory: [], ability: 'atk', abilities: l }, 'hollow');
    expect(p.trait4!.fx).toEqual([{ ...T4.fx.kangta![0], src: '강타' }]);
  });
});

describe('육성 특성 (전투 밖)', () => {
  const evoWith = (ids: string[]): EvolutionState => {
    const e = { ...newEvolution(), tierIndex: 3, formId: 't4:normal:mixed', formHistory: [] } as EvolutionState;
    e.abilities = { ...newAbilityLoadout(), owned: Object.fromEntries(ids.map((x) => [x, 1])), equipped: ids };
    return e;
  };
  it('성장 = 노력치 +8% · 단련 = 체력·방어 +20% · 대지 수양 = 흡수 체력·방어 +30%', () => {
    const base = addEv(evoWith([]), { atk: 1, hp: 1 });
    const g = addEv(evoWith(['t4:seongjang']), { atk: 1, hp: 1 });
    expect(g.atk! / base.atk!).toBeCloseTo(1.08, 2);
    const d = addEv(evoWith(['t4:dallyeon']), { atk: 1, hp: 1 });
    expect(d.hp! / base.hp!).toBeCloseTo(1.2, 2);
    expect(d.atk!).toBeCloseTo(base.atk!, 5);
    const ab = recordEvolutionAbsorb(evoWith(['t4:daeji']), 'water', { def: 1 });
    const ab0 = recordEvolutionAbsorb(evoWith([]), 'water', { def: 1 });
    expect(ab.def! / ab0.def!).toBeCloseTo(1.3, 2);
    expect(addEv(evoWith(['t4:daeji']), { def: 1 }).def!).toBeCloseTo(ab0.def!, 5); // 흡수가 아니면 그대로
  });
  it('냉정 = 리스크 오르는 양 −15% (내리는 양은 그대로)', () => {
    const st = { risk: 0, riskPeak: 0, breakthrough: null, lap: 1, pos: 0, events: [], evolution: evoWith(['t4:naengjeong']) } as unknown as Parameters<typeof changeRisk>[0];
    changeRisk(st, 20, 'void-block');
    expect(st.risk).toBeCloseTo(17);
    changeRisk(st, -10, 'void-block');
    expect(st.risk).toBeCloseTo(7);
  });
  it('합: 수습·절식·회복', () => {
    expect(traitGrowthOf(['t4:suseup', 't4:jeolsik', 't4:hoebok'])).toMatchObject({ winHeal: 0.08, hunger: 0.2, endHealPerBlock: 0.03 });
  });
});

describe('세이브 형식 110 (109 → 110): 옛 4단계 특성 → 같은 칸 풀의 첫 일반 특성', () => {
  const old109 = (fac: string, formId: string, owned: Record<string, number>) => {
    const s = newSaveData(fac, 1000) as unknown as Record<string, any>;
    s.meta.format = 109;
    Object.assign(s.evolution, { tierIndex: 3, formId, formHistory: ['t2:base', formId] });
    s.evolution.abilities = { ...newAbilityLoadout(), owned, equipped: Object.keys(owned), slots: 3, tier4Ever: true };
    return s;
  };
  it('형식 110 · evo: 한 줄 특성 · el4: · 4단계 히든 uniq: · 실패형 · 3단계 몫은 그대로', () => {
    expect(SAVE_FORMAT_VERSION).toBe(149) // C.919 형식 142 (옛 141) // C.915 형식 141; // C.820 형식 135 (옛 134) // C.798 형식 134 (옛 133) // C.792 형式 132 (옛 131) // C.777 형식 131 (옛 130) // C.767 형식 130 (옛 129) // C.755 형식 129 (옛 128) // C.751 형식 128 (옛 127) // C.748 형식 127 (옛 126) // C.738 형식 126 (옛 125) // C.732 형식 124 (옛 123) // C.731 형식 123 (옛 122) // 코딩 F 형식 122 (옛 121) // C.702 형식 121 (옛 120) // C.680 형식 118 (옛 117) // C.663 형식 116 (옛 115) // C.661 형식 115 (옛 114) // C.659 형식 114 (옛 113) // C.657 형식 113 (옛 112) // C.650 형식 112 (옛 111) // C.648 형식 111 (옛 110)
    const a = migrateSave(old109('shinigami', 't4:water:physical', { 'evo:crit6': 1, 'el:fire': 1 }))!;
    expect(a.evolution.abilities!.owned).toEqual({ 't4:geupso-norigi': 1, 'el:fire': 1 });
    expect(a.evolution.abilities!.equipped).toEqual(['t4:geupso-norigi', 'el:fire']);
    const v = migrateSave(old109('hollow', 'h4:void', { 'evo:obliteration': 1 }))!;
    expect(Object.keys(v.evolution.abilities!.owned)).toEqual([firstNormalTraitOf('h4:void')]);
    const e = migrateSave(old109('hollow', 't4:earth:mixed', { 'el4:earth': 1.5 }))!;
    expect(Object.keys(e.evolution.abilities!.owned)).toEqual(['t4:gudeun-ttang']);
    const h = migrateSave(old109('hollow', 'h4:hunter', { 'uniq:hunter': 1, 'uniq:fail': 1 }))!;
    expect(Object.keys(h.evolution.abilities!.owned)).toEqual(['t4:chugyeok', 'uniq:fail']);
    const f = migrateSave(old109('hollow', 'h4:fail', { 'uniq:fail': 1 }))!;
    expect(Object.keys(f.evolution.abilities!.owned)).toEqual(['uniq:fail']);
  });
  it('같은 칸 특성이 둘이면 하나만 · 모르는 t4: id 는 불러올 때 버린다', () => {
    const d = migrateSave(old109('hollow', 't4:water:physical', { 'el4:water': 1.5, 'evo:crit6': 1 }))!;
    expect(Object.keys(d.evolution.abilities!.owned)).toEqual(['t4:geupso-norigi']);
    const bad = old109('hollow', 't4:water:physical', { 't4:nope': 1, 't4:wanryeok': 1 });
    bad.meta.format = SAVE_FORMAT_VERSION;
    expect(Object.keys(migrateSave(bad)!.evolution.abilities!.owned)).toEqual(['t4:wanryeok']);
    expect(traitPoolDef('t4:nope')).toBeNull();
  });
});
