// C.638 진화체 능력 3차 ① 공통 장치 (GDD 8-7 v6.365 '진화체 능력 전수 확정', 사용자 2026-12-03 · 마스터AU 결정 — 수치 provisional):
// 불 공통 화상 스택(옛 SHARED_BURN '받는 피해 +8%' 대체) · 흙 공통 방어막 파열은 공통 특성 이름 없이 · 허무 공통 = 처형 ·
// 다음 패치(사신 8종)가 쓸 공용 장치: 섞인 체인(chainMix·mix) · 일반 공격 없음(noBasic) · 모션 뒤 버프(afterMotion) · 출처 investMax ·
// 늘 붙는 효과 poisonDotPower·spawnSpeed · 봇 힌트 botSequence · 속성 공통 스택(elementCommon.stacks)
import { describe, expect, it } from 'vitest';
import { useImmediateHits } from './helpers/hitDelay';
import { BALANCE } from '../src/config/balance';
import { getEnemy } from '../src/data/enemies';
import { FORM_TABLE, getForm } from '../src/data/evolution';
import { evoFormEntry, evoNumsOf, validateEvoUniques, withElementCommon, type EvoAbilityDef, type EvoFile } from '../src/data/evolution/uniques';
import raw from '../src/data/evolution/uniques.json';
import {
  BASIC_SKILL_ID, applyInput, botInput, createCombat, drainCombatEvents, evoStat, spawnSecondsNow, step, ticksOf,
  type Block, type CombatEvent, type CombatParams, type CombatSkill, type CombatState, type EvoParams,
} from '../src/engine/combat';
import { chainGroup, runsOf } from '../src/engine/combat/tray';
import { evoChainLinkOf } from '../src/engine/combat/evoUnique';
import { evoParamsOf } from '../src/engine/evolution';
useImmediateHits();

const foe = getEnemy('test-a');
const STILL: Partial<CombatParams> = { critChance: 0, blockCritChance: 0, enemyCritChance: 0, enemyDamageVariance: 0, voidChance: 0, enemyPassive: true, enemyImmortal: true };
let uid = 63800;
const blk = (over: Partial<Block> = {}): Block => ({ uid: uid++, kind: 'skill', traitId: BASIC_SKILL_ID, family: 'family-a', ...over });
const mk = (extra: Partial<CombatParams>, seed = 7): CombatState => createCombat(seed, { enemy: foe, params: { ...STILL, trayCapacity: 0, ...extra } });
const evoOf = (ability: EvoAbilityDef, nums: Record<string, number> = {}): EvoParams => ({ formId: 'test', ability, nums, relNums: { ...nums } });
const tick = (s: CombatState, n = 1): CombatEvent[] => {
  const out: CombatEvent[] = [];
  for (let i = 0; i < n && s.status === 'playing'; i++) {
    step(s);
    out.push(...drainCombatEvents(s));
  }
  return out;
};
const basics = (s: CombatState, n: number): CombatEvent[] => {
  const out: CombatEvent[] = [];
  let got = 0;
  for (let i = 0; i < 5000 && got < n && s.status === 'playing'; i++) {
    const evs = tick(s);
    got += evs.filter((e) => e.kind === 'player-attack').length;
    out.push(...evs);
  }
  return out;
};
const skill = (id: string, element: string, family: string): CombatSkill => ({ id, element, family, category: 'special', role: 'attack', powerInAttacks: 1, chainBonus: null, powerMultiplier: 1 });
const procs = (evs: CombatEvent[], text: string) => evs.filter((e): e is Extract<CombatEvent, { kind: 'evo-proc' }> => e.kind === 'evo-proc' && e.text === text);
const FACS = ['hollow', 'shinigami'];

describe('불 공통 화상 스택 (C.638)', () => {
  const fireForms = FORM_TABLE.filter((f) => f.tier === 4 && !f.retired && f.label.elements.includes('fire'));
  it('데이터 검사 통과 · 불 속성 진화체(고유 능력이 있는 칸)마다 화상 스택(적에게)·규칙 3개·수치 칸 · 옛 시간 화상 버프 없음', () => {
    expect(validateEvoUniques()).toEqual([]);
    let n = 0;
    for (const f of fireForms) for (const fac of FACS) {
      const a = evoFormEntry(f.id, fac)?.ability;
      if (!a) continue;
      n++;
      expect(a.stacks?.burn?.on, `${f.id}/${fac}`).toBe('foe');
      expect(a.stacks?.burn?.seconds, '시간으로 안 사라짐').toBeUndefined();
      expect((a.rules ?? []).filter((r) => r.proc === '화상!' && (r.do ?? []).some((x) => x.stack === 'burn' && x.act === 'consume')).map((r) => r.on).sort()).toEqual(['basic', 'block']);
      expect(a.buffs?.burn, `${f.id}/${fac} 옛 시간 화상`).toBeUndefined();
      expect((a.passives ?? []).some((p) => p.per === 'buff:burn')).toBe(false);
      const nums = evoNumsOf(f.id, fac);
      for (const k of ['burnAdd', 'burnPct', 'burnMax', 'burnGrow']) expect(typeof nums[k], `${f.id}/${fac} ${k}`).toBe('number');
      expect(typeof a.description === 'string' ? a.description : a.description['*']).toContain('화상');
    }
    expect(n).toBeGreaterThanOrEqual(6); // 불 물리·특수·혼합 × 두 종족
    // 불이 아닌 진화체에는 없다
    for (const fac of FACS) expect(evoFormEntry('t4:water:mixed', fac)?.ability?.stacks?.burn).toBeUndefined();
  });
  it('불 블록 = 화상 +1(시간으로 안 사라짐, 최대 burnMax) · 일반 공격·블록이 맞을 때마다 1 소모 → 그 피해 × 화상 수 × burnPct 를 방어 무시로 더', () => {
    const ev = evoParamsOf(getForm('t4:fire:mixed'), 'shinigami')!;
    const n = ev.nums;
    const fire = skill('t-fire-a', 'fire', 'family-a');
    const s = mk({ evo: ev, skills: [fire], playerElements: ['normal'] });
    s.player.attackTimer = 1e9;
    for (let k = 0; k < n.burnMax! + 5; k++) {
      s.tray.push(blk({ traitId: fire.id, element: 'fire' }));
      applyInput(s, { type: 'use', cell: s.tray.length - 1 });
    }
    drainCombatEvents(s);
    // 불 블록마다: (화상이 있으면) 1 소모 → +burnAdd — 1 에서 늘지 않음
    expect(s.evo!.stacks.burn!.n).toBe(n.burnAdd);
    s.evo!.stacks.burn!.n = 30;
    s.tray.push(blk({ traitId: fire.id, element: 'fire' }));
    applyInput(s, { type: 'use', cell: s.tray.length - 1 });
    drainCombatEvents(s);
    tick(s, ticksOf(s.params, 20));
    const b0 = s.evo!.stacks.burn!.n;
    expect(b0).toBeLessThanOrEqual(30); // 직접 넣은 값은 상한 밖 — 더하는 쪽만 상한(cap)
    // 노멀 블록(불 아님)도 맞으면 1 소모 · 추가 피해 = 그 블록 피해 × 화상 수 × burnPct
    s.evo!.stacks.burn!.n = 4;
    s.tray.push(blk());
    applyInput(s, { type: 'use', cell: s.tray.length - 1 });
    const evs = drainCombatEvents(s);
    const b = evs.find((e): e is Extract<CombatEvent, { kind: 'block' }> => e.kind === 'block')!;
    const hit = procs(evs, '화상!')[0]!;
    expect(hit.damage).toBeCloseTo(b.damage * 4 * n.burnPct!, 6);
    expect(s.evo!.stacks.burn!.n).toBe(3);
    // 일반 공격도
    s.player.attackTimer = 1;
    const e2 = basics(s, 1);
    const atk = e2.find((e): e is Extract<CombatEvent, { kind: 'player-attack' }> => e.kind === 'player-attack')!;
    expect(procs(e2, '화상!')[0]!.damage).toBeCloseTo(atk.damage * 3 * n.burnPct!, 6);
    expect(s.evo!.stacks.burn!.n).toBe(2);
  });
  it('불 블록 더하기는 상한 burnMax 까지', () => {
    const ev = evoParamsOf(getForm('t4:fire:mixed'), 'hollow')!;
    const s = mk({ evo: ev, playerElements: ['fire'] });
    s.player.attackTimer = 1e9;
    s.evo!.stacks.burn = { n: ev.nums.burnMax! };
    s.tray.push(blk(), blk(), blk());
    applyInput(s, { type: 'use', cell: 0 });
    drainCombatEvents(s);
    expect(s.evo!.stacks.burn!.n).toBeLessThanOrEqual(ev.nums.burnMax!);
  });
});

describe('흙 공통 방어막 파열 — 공통 특성 이름 없이 (마스터AU 12-03 결정 1)', () => {
  it('흙 진화체 설명에 「지각 파열」 이름이 없다 · 동작(규칙)·수치는 그대로', () => {
    for (const id of ['t4:earth:physical', 't4:earth:mixed', 't4:earth:special']) for (const fac of FACS) {
      const a = evoFormEntry(id, fac)!.ability!;
      const d = typeof a.description === 'string' ? a.description : a.description['*']!;
      expect(d).not.toContain('지각 파열');
      expect(d).toContain('방어막이 깨지거나 시간이 다 돼 사라질 때'); // C.753 (옛 기대 '방어막이 깨지거나 사라지면')
      expect((a.rules ?? []).some((r) => r.on === 'shieldBreak' && r.do.some((x) => x.act === 'stun'))).toBe(true);
      expect(evoNumsOf(id, fac).quakeStun).toBeGreaterThan(0);
    }
  });
});

describe('허무 공통 = 처형 (사용자 2026-12-03 "허무는 특성이 처형 있잖아")', () => {
  it('허무 속성(kyo)을 가진 4단계 진화체는 두 종족 모두 처형 특성(소멸선)', () => {
    const voids = FORM_TABLE.filter((f) => f.tier === 4 && !f.retired && f.label.elements.includes('kyo'));
    expect(voids.length).toBeGreaterThan(0);
    for (const f of voids) for (const fac of FACS) {
      const t = evoFormEntry(f.id, fac)?.innateTrait; // 코딩381 (GDD 8-6): 소멸선은 4단계 특성 풀이 대신한 옛 한 줄 특성 자리에서 허무형 고유 능력으로 옮김
      expect(t, `${f.id}/${fac}`).toBe('obliteration');
      expect((raw as unknown as EvoFile).traits[t!]!.effect).toBe('execute');
    }
  });
});

describe('속성 공통 스택 (elementCommon.stacks)', () => {
  it('진화체에 같은 이름 스택이 있으면 진화체 쪽이 이긴다 · 없으면 공통 스택이 붙는다', () => {
    const d: EvoFile = {
      provisional: true, traits: {},
      elementCommon: { fire: { description: ' · c', rules: [], stacks: { burn: { max: 'm', on: 'foe' }, extra: { max: 1 } } } },
      forms: { f1: { hollow: { ability: { description: 'a', stacks: { burn: { max: 'own' } } } } } },
    };
    const m = withElementCommon(d, () => ['fire']);
    expect(m.forms.f1!.hollow!.ability!.stacks).toEqual({ burn: { max: 'own' }, extra: { max: 1 } });
    expect(m.forms.f1!.hollow!.ability!.description).toBe('a · c');
  });
});

describe('섞인 체인 (chainMix · 규칙 거르기 mix)', () => {
  const fire = skill('t-fire-a', 'fire', 'family-a');
  const thunder = skill('t-thunder-b', 'thunder', 'family-b');
  const water = skill('t-water-a', 'water', 'family-a');
  const F = (traitId: string, element: string, family = 'family-a') => blk({ traitId, element, family });
  const ability: EvoAbilityDef = {
    description: 'mix',
    chainMix: [['fire', 'thunder']],
    stacks: { a: {}, b: {}, c: {} },
    rules: [
      { on: 'block', mix: { fire: 3 }, do: [{ act: 'add', stack: 'a', value: 1 }] },
      { on: 'block', mix: { fire: 2, thunder: 1 }, do: [{ act: 'add', stack: 'b', value: 1 }] },
      { on: 'blockPre', mix: { thunder: 3 }, do: [{ act: 'add', stack: 'c', value: 1 }] },
    ],
  };
  it('묶음 안 속성 블록끼리는 같은 블록이 아니어도 체인 · 다른 속성(물)은 끊김 · 연결 없는 몸은 옛 규칙', () => {
    const p = { evo: evoOf(ability) };
    const link = evoChainLinkOf(p);
    const t = [F(fire.id, 'fire'), F(thunder.id, 'thunder', 'family-b'), F(fire.id, 'fire'), F(water.id, 'water')];
    expect(chainGroup(t, 0, 3, link)).toEqual([0, 1, 2]);
    expect(chainGroup(t, 3, 3, link)).toEqual([3]);
    expect(runsOf(t, link).map((r) => r.length)).toEqual([3, 1]);
    expect(evoChainLinkOf({ evo: null })).toBeUndefined();
    expect(chainGroup(t, 0, 3)).toEqual([0]);
  });
  it('구성(순서 무관)으로 규칙이 갈린다: 불3 · 불2뇌1 · 뇌3(blockPre) · 불1뇌2 는 어느 것도 아님', () => {
    const s = mk({ evo: evoOf(ability), skills: [fire, thunder], playerElements: ['normal'] });
    s.player.attackTimer = 1e9;
    const useAll = (els: string[]) => {
      for (const el of els) s.tray.push(el === 'fire' ? F(fire.id, 'fire') : F(thunder.id, 'thunder', 'family-b'));
      applyInput(s, { type: 'use', cell: s.tray.length - 1 });
      drainCombatEvents(s);
    };
    useAll(['fire', 'fire', 'fire']);
    useAll(['thunder', 'fire', 'fire']);
    useAll(['fire', 'thunder', 'fire']);
    useAll(['thunder', 'thunder', 'thunder']);
    useAll(['fire', 'thunder', 'thunder']);
    expect(s.tray.length).toBe(0); // 다섯 번 모두 3체인으로 묶여 다 쓰였다
    expect(s.evo!.stacks.a!.n).toBe(1);
    expect(s.evo!.stacks.b!.n).toBe(2);
    expect(s.evo!.stacks.c!.n).toBe(1);
  });
  it('검사: mix 는 chainMix 묶음 속성만 · block·blockPre 에서만', () => {
    const bad: EvoFile = {
      provisional: true, traits: {},
      forms: { 't4:fire:mixed': { hollow: { ability: { description: 'x', chainMix: [['fire', 'thunder']], rules: [{ on: 'block', mix: { water: 1 }, do: [{ act: 'clear', stack: 's' }] }, { on: 'basic', mix: { fire: 1 }, do: [{ act: 'clear', stack: 's' }] }], stacks: { s: {} } } } } },
    };
    const errs = validateEvoUniques(bad, { traits: {}, forms: {} } as never);
    expect(errs.some((e) => e.includes('mix 속성 water'))).toBe(true);
    expect(errs.some((e) => e.includes('mix 는 block·blockPre'))).toBe(true);
  });
});

describe('일반 공격 없음 (noBasic)', () => {
  it('평타 타이머가 돌지 않는다 — 블록은 그대로', () => {
    const s = mk({ evo: evoOf({ description: 'n', noBasic: true }) });
    const evs = tick(s, ticksOf(s.params, 20));
    expect(evs.filter((e) => e.kind === 'player-attack').length).toBe(0);
    s.tray.push(blk());
    expect(applyInput(s, { type: 'use', cell: 0 })).toBe(true);
    const plain = mk({ evo: evoOf({ description: 'p' }) });
    expect(tick(plain, ticksOf(plain.params, 20)).filter((e) => e.kind === 'player-attack').length).toBeGreaterThan(0);
  });
});

describe('모션 뒤 버프 (buff afterMotion) · 출처 investMax', () => {
  const ability: EvoAbilityDef = {
    description: 'm',
    buffs: { w: {} },
    rules: [{ on: 'block', chain: [1], do: [{ act: 'buff', buff: 'w', value: 1, seconds: 1, afterMotion: true }] }],
    passives: [{ stat: 'dealt', value: 0.1, grow: { value: 1, per: 'investMax' } }],
  };
  it('버프 시간 = 그 체인 수 블록 모션 길이 + seconds (몸동작 표가 없으면 seconds 만)', () => {
    const a = mk({ evo: evoOf(ability), motion: undefined });
    a.tray.push(blk());
    applyInput(a, { type: 'use', cell: 0 });
    expect(a.evo!.buffs.w!.until - a.tick).toBe(ticksOf(a.params, 1));
    const motion = BALANCE.provisional.combat.motion as CombatParams['motion'];
    const b = mk({ evo: evoOf(ability), motion: { ...motion!, blockLength: { default: [1.2] } } });
    b.tray.push(blk());
    applyInput(b, { type: 'use', cell: 0 });
    expect(b.evo!.buffs.w!.until - b.tick).toBe(ticksOf(b.params, 1.2) + ticksOf(b.params, 1));
  });
  it('investMax = 노력치 투자율·블록 투자율 중 큰 쪽', () => {
    const s = mk({ evo: { ...evoOf(ability), effort: 0.6 } });
    expect(evoStat(s, 'dealt')).toBeCloseTo(0.1 * (1 + 0.6), 9);
    const t = mk({ evo: { ...evoOf(ability), effort: 0.2 } });
    expect(evoStat(t, 'dealt')).toBeCloseTo(0.1 * (1 + 0.2), 9); // 블록 투자 0 (skills 없음)
  });
});

describe('늘 붙는 효과 poisonDotPower · spawnSpeed', () => {
  it('poisonDotPower: 적에게 건 독 지속 피해 틱마다 × (1 + 값)', () => {
    const dotOf = (v: number) => {
      const s = mk({ evo: evoOf({ description: 'p', passives: [{ stat: 'poisonDotPower', value: v }] }) });
      s.player.attackTimer = 1e9;
      s.enemy.dot = { ticks: 10, perTick: 2 };
      const e = tick(s, 1).find((x): x is Extract<CombatEvent, { kind: 'dot' }> => x.kind === 'dot' && x.target === 'enemy')!;
      return e.damage;
    };
    expect(dotOf(0)).toBeCloseTo(2, 9);
    expect(dotOf(0.8)).toBeCloseTo(3.6, 9);
  });
  it('spawnSpeed: 블록 생성 간격 ÷ (1 + 값)', () => {
    const a = mk({ trayCapacity: 8, evo: evoOf({ description: 'a' }) });
    const b = mk({ trayCapacity: 8, evo: evoOf({ description: 'b', passives: [{ stat: 'spawnSpeed', value: 0.25 }] }) });
    expect(spawnSecondsNow(b)).toBeCloseTo(Math.max(BALANCE.provisional.combat.spawnSecondsMin, Math.round((spawnSecondsNow(a) / 1.25) * 100) / 100), 1);
    expect(spawnSecondsNow(b)).toBeLessThan(spawnSecondsNow(a));
  });
});

describe('봇 힌트 botSequence (측정용 사람형 봇)', () => {
  it('바에 1·2·3체인 묶음이 다 있으면 1체인부터 → 앞에 쓴 체인 다음 크기', () => {
    const fire = skill('t-fire-a', 'fire', 'family-a');
    const water = skill('t-water-a', 'water', 'family-a');
    const thunder = skill('t-thunder-a', 'thunder', 'family-a');
    const s = mk({ trayCapacity: 8, motion: undefined, evo: evoOf({ description: 's', botSequence: [1, 2, 3] }), skills: [fire, water, thunder] }); // 모션 없음 — 쓴 뒤 바로 다음 입력
    s.tray.length = 0; // 전투 시작 블록 비움
    s.tray.push(
      blk({ traitId: fire.id, element: 'fire' }), blk({ traitId: fire.id, element: 'fire' }), blk({ traitId: fire.id, element: 'fire' }),
      blk({ traitId: water.id, element: 'water' }),
      blk({ traitId: thunder.id, element: 'thunder' }), blk({ traitId: thunder.id, element: 'thunder' }),
    );
    expect(botInput(s)).toEqual({ type: 'use', cell: 3 });
    applyInput(s, { type: 'use', cell: 3 });
    drainCombatEvents(s);
    expect(botInput(s)).toEqual({ type: 'use', cell: 3 }); // 뇌 2체인 (물이 빠져 3번 칸)
  });
});
