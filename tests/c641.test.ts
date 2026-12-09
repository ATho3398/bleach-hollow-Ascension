// C.641 진화체 능력 3차 ② 사신 8종 (GDD 8-7 v6.368 — 원문·수치 docs/drafts/evo-picks-1112.md 12-03 절, 수치 provisional):
// 운중뢰 · 칠보단혼사 · 이소 · 벽력화륜 · 한매 · 환혼 · 정심 · 만화경. 데이터 = uniques.json forms[진화체 id].shinigami(종족·진화체 분기 코드 없음)
import { describe, expect, it } from 'vitest';
import { useImmediateHits } from './helpers/hitDelay';
import { BALANCE } from '../src/config/balance';
import { getEnemy } from '../src/data/enemies';
import { getForm } from '../src/data/evolution';
import { evoFormEntry, evoReleaseBlocked, evoText, validateEvoUniques } from '../src/data/evolution/uniques';
import {
  BASIC_SKILL_ID, applyInput, createCombat, drainCombatEvents, evoStat, spawnSecondsNow, step, ticksOf,
  type Block, type CombatEvent, type CombatParams, type CombatSkill, type CombatState,
} from '../src/engine/combat';
import { evoParamsOf } from '../src/engine/evolution';
import { evoUniqueLines } from '../src/ui/evolutionPanel';
useImmediateHits();

const SH = 'shinigami';
const EIGHT = ['t4:thunder:special', 't4:poison:special', 'h4:fusion:water+earth', 'h4:fusion:fire+thunder', 'h4:restraint', 'h4:awakened', 'h4:stable', 'h4:complete'];
const LB = BALANCE.provisional.liberation;
const STILL: Partial<CombatParams> = { critChance: 0, blockCritChance: 0, enemyCritChance: 0, enemyDamageVariance: 0, voidChance: 0, enemyPassive: true, enemyImmortal: true, motion: undefined };
let uid = 63900;
const ev = (id: string) => evoParamsOf(getForm(id), SH)!;
const N = (id: string) => ev(id).nums;
const mk = (extra: Partial<CombatParams>): CombatState => createCombat(7, { enemy: getEnemy('test-a'), params: { ...STILL, trayCapacity: 0, ...extra } });
const skill = (id: string, element: string, family: string | null): CombatSkill => ({ id, element, family, category: 'special', role: 'attack', powerInAttacks: 1, chainBonus: null, powerMultiplier: 1 });
const FIRE = skill('t-fire-a', 'fire', 'family-a');
const THUNDER = skill('t-thunder-b', 'thunder', 'family-b');
const WATER = skill('t-water-a', 'water', 'family-a');
const EARTH = skill('t-earth-a', 'earth', 'family-a');
const POISON = skill('t-poison', 'poison', null);
const of = (sk: CombatSkill): Block => ({ uid: uid++, kind: 'skill', traitId: sk.id, family: sk.family, element: sk.element });
const basic = (): Block => ({ uid: uid++, kind: 'skill', traitId: BASIC_SKILL_ID, family: 'family-a' });
const tick = (s: CombatState, n = 1): CombatEvent[] => {
  const out: CombatEvent[] = [];
  for (let i = 0; i < n && s.status === 'playing'; i++) {
    step(s);
    out.push(...drainCombatEvents(s));
  }
  return out;
};
/** 블록 묶음을 바 끝에 놓고 쓴다 */
const useBlocks = (s: CombatState, blocks: Block[]): CombatEvent[] => {
  const at = s.tray.length;
  s.tray.push(...blocks);
  applyInput(s, { type: 'use', cell: at });
  return drainCombatEvents(s);
};
const procs = (evs: CombatEvent[], text: string) => evs.filter((e): e is Extract<CombatEvent, { kind: 'evo-proc' }> => e.kind === 'evo-proc' && e.text === text);
const blockDmg = (evs: CombatEvent[]) => evs.filter((e): e is Extract<CombatEvent, { kind: 'block' }> => e.kind === 'block').reduce((a, e) => a + e.damage, 0);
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

describe('데이터 (종족 분기 없음)', () => {
  // C.643: 호로 칸도 고유 능력이 생겼다(3차 ③) — 옛 기대 = 호로 칸 없음(다음 세션)
  it('8종 모두 사신 칸에 고유 능력 · 데이터 검사 통과 · 호로 칸도 C.643 부터 있음', () => {
    expect(validateEvoUniques()).toEqual([]);
    for (const id of EIGHT) {
      expect(evoFormEntry(id, SH)?.ability, id).toBeTruthy();
      expect(evoParamsOf(getForm(id), SH), id).toBeTruthy();
    }
    for (const id of ['h4:fusion:water+earth', 'h4:fusion:fire+thunder', 'h4:restraint', 'h4:awakened', 'h4:stable', 'h4:complete']) expect(evoFormEntry(id, 'hollow')?.ability, id).toBeTruthy();
  });
  it('설명: 수치가 다 채워짐 · 능력치를 얼마나 찍어야 하는지 안 씀 · 지각 파열 이름 없음', () => {
    for (const id of EIGHT) {
      const t = evoUniqueLines(id, SH, '만해').map((l) => l.text).join(' / ');
      expect(t, id).not.toMatch(/\{|키울수록|다 키우면|지각 파열/);
    }
    expect(evoText(evoFormEntry('h4:fusion:water+earth', SH)!.ability!.description, SH)).toContain('방어막이 깨지거나 시간이 다 돼 사라질 때'); // C.753 (옛 기대 '방어막이 깨지거나 사라지면') · 이소 = 흙 속성 — 자기 능력 설명 안의 한 줄
  });
});

describe('운중뢰 (뇌·특수) — 1→2→3체인 벽력 낙뢰', () => {
  const n = N('t4:thunder:special');
  it('1체인 → gap1 초 안 2체인 → gap2 초 안 3체인 = 그 3체인 피해 × boltMult 뇌 한 번 더', () => {
    const s = mk({ evo: ev('t4:thunder:special'), playerElements: ['thunder'] });
    s.player.attackTimer = 1e9;
    useBlocks(s, [basic()]);
    useBlocks(s, [basic(), basic()]);
    const r = useBlocks(s, [basic(), basic(), basic()]);
    const bolt = procs(r, '벽력 낙뢰!')[0]!;
    expect(bolt.damage).toBeCloseTo(blockDmg(r) * n.boltMult!, 6);
    expect(r.some((e) => e.kind === 'evo-fx')).toBe(true);
  });
  it('창을 넘기면(2체인 뒤 gap2 초 지나서 3체인) 없음 · 순서가 다르면 없음', () => {
    const s = mk({ evo: ev('t4:thunder:special'), playerElements: ['thunder'] });
    s.player.attackTimer = 1e9;
    useBlocks(s, [basic()]);
    useBlocks(s, [basic(), basic()]);
    tick(s, ticksOf(s.params, n.gap2! + 0.2));
    expect(procs(useBlocks(s, [basic(), basic(), basic()]), '벽력 낙뢰!').length).toBe(0);
    const t = mk({ evo: ev('t4:thunder:special'), playerElements: ['thunder'] });
    t.player.attackTimer = 1e9;
    useBlocks(t, [basic(), basic()]);
    expect(procs(useBlocks(t, [basic(), basic(), basic()]), '벽력 낙뢰!').length).toBe(0); // 1체인부터 시작해야
  });
});

describe('칠보단혼사 (독·특수) — 칠보 → 단혼 → 혼독', () => {
  const n = N('t4:poison:special');
  it('독 블록 = 칠보 +체인 수 · 칠보 need 이상 = need 소모·특수 블록 「단혼」(바에 1개) · 단혼 = 독 피해 + 혼독(독 지속 피해 +hondok)', () => {
    const s = mk({ evo: ev('t4:poison:special'), skills: [POISON], playerElements: ['poison'], trayCapacity: 8 });
    s.player.attackTimer = 1e9;
    s.spawnTimer = 1e9;
    s.tray.length = 0;
    useBlocks(s, [of(POISON), of(POISON), of(POISON)]);
    expect(s.evo!.stacks.chilbo!.n).toBe(3);
    useBlocks(s, [of(POISON), of(POISON), of(POISON)]);
    const r = useBlocks(s, [of(POISON)]);
    expect(procs(r, '단혼!').length).toBe(1);
    expect(s.evo!.stacks.chilbo!.n).toBe(7 - n.need!);
    expect(s.tray.filter((b) => b.traitId === 'evo:danhon').length).toBe(1);
    useBlocks(s, [of(POISON), of(POISON), of(POISON)]);
    useBlocks(s, [of(POISON), of(POISON), of(POISON)]);
    expect(s.tray.filter((b) => b.traitId === 'evo:danhon').length).toBe(1); // 바에 1개까지
    expect(evoStat(s, 'poisonDotPower')).toBe(0);
    const at = s.tray.findIndex((b) => b.traitId === 'evo:danhon');
    applyInput(s, { type: 'use', cell: at });
    const e2 = drainCombatEvents(s);
    expect(procs(e2, '혼독!')[0]!.damage).toBeGreaterThan(0);
    expect(evoStat(s, 'poisonDotPower')).toBeCloseTo(n.hondok!, 6);
    tick(s, ticksOf(s.params, n.hondokSeconds! + 0.1));
    expect(evoStat(s, 'poisonDotPower')).toBe(0);
  });
});

describe('이소 (물흙·혼합) — 흙 방어막·흙 스택 → 물 블록이 진흙으로', () => {
  const n = N('h4:fusion:water+earth');
  it('흙 블록 = 방어막(체인별) + 흙 +체인 수 · 물 블록 = 체인 수만큼 흙 → 진흙 · 진흙 1당 적 공격 속도 − · 진흙 + 방어막이면 평타마다 남은 방어막 × mudHit', () => {
    const s = mk({ evo: ev('h4:fusion:water+earth'), skills: [WATER, EARTH], playerElements: ['water'] });
    s.player.attackTimer = 1e9;
    useBlocks(s, [of(EARTH), of(EARTH), of(EARTH)]);
    expect((s.player.shield ?? 0) / s.player.maxHp).toBeCloseTo(n.s3!, 6);
    expect(s.evo!.stacks.earth!.n).toBe(3);
    const r = useBlocks(s, [of(WATER), of(WATER)]);
    expect(procs(r, '진흙!').length).toBe(1);
    expect(s.evo!.stacks.earth!.n).toBe(1);
    expect(s.evo!.stacks.mud!.n).toBe(2);
    expect(evoStat(s, 'foeAttackSlow')).toBeCloseTo(2 * n.mudSlow!, 6);
    const sh = s.player.shield!;
    s.player.attackTimer = 1;
    const e = basics(s, 1);
    expect(procs(e, '진흙 일격!')[0]!.damage).toBeGreaterThan(0);
    expect(procs(e, '진흙 일격!')[0]!.damage).toBeLessThanOrEqual(sh * n.mudHit! * 1.5 + 1e-9); // 치명·배율 포함 strike
  });
  it('흙 진화체 공통 방어막 파열이 붙는다(시간 방어막이 끝나면 피해 + 경직)', () => {
    const rules = evoFormEntry('h4:fusion:water+earth', SH)!.ability!.rules!;
    expect(rules.filter((r) => r.proc === '파열!').map((r) => r.on).sort()).toEqual(['shieldBreak', 'shieldEnd']);
  });
});

describe('벽력화륜 (불뇌·혼합) — 섞인 체인 3체인 구성 4종 · 불 공통 화상', () => {
  const n = N('h4:fusion:fire+thunder');
  const mk2 = () => {
    const s = mk({ evo: ev('h4:fusion:fire+thunder'), skills: [FIRE, THUNDER], playerElements: ['fire'] });
    s.player.attackTimer = 1e9;
    return s;
  };
  it('불·뇌 블록은 섞여 체인 · 섞인 체인은 피해 mixCut', () => {
    const a = mk2();
    const pure = blockDmg(useBlocks(a, [of(FIRE), of(FIRE)]));
    const b = mk2();
    const mixed = blockDmg(useBlocks(b, [of(FIRE), of(THUNDER)]));
    expect(b.tray.length).toBe(0); // 2체인으로 묶여 같이 쓰임
    expect(mixed / pure).toBeCloseTo(1 + n.mixCut!, 6);
  });
  it('불2뇌1 = 화상 +burnPlus · 불3 = 화상 전부 소모, 1개당 위력 +perBurn', () => {
    const s = mk2();
    useBlocks(s, [of(THUNDER), of(FIRE), of(FIRE)]); // 누른 블록 = 맨 앞(뇌) — 불 공통 +1 없음, 이 블록이 화상 1 을 바로 씀
    expect(s.evo!.stacks.burn!.n).toBe(n.burnPlus! - 1);
    const b0 = s.evo!.stacks.burn!.n;
    const ref = mk2();
    const plain = blockDmg(useBlocks(ref, [of(FIRE), of(FIRE), of(FIRE)]));
    const r = useBlocks(s, [of(FIRE), of(FIRE), of(FIRE)]);
    expect(procs(r, '화륜!').length).toBe(1);
    expect(blockDmg(r) / plain).toBeCloseTo(1 + b0 * n.perBurn!, 6);
    expect(s.evo!.stacks.burn!.n).toBe(n.burnAdd); // 다 쓰고 공통 +1
  });
  it('불1뇌2 = 화상 +holdBurn(순증 +1)·다음 평타 holdHits 번은 화상이 안 줄어듦 · 뇌3 = 다음 평타 boltHits 번 뇌 추가 피해', () => {
    const s = mk2();
    useBlocks(s, [of(THUNDER), of(FIRE), of(THUNDER)]);
    const b0 = s.evo!.stacks.burn!.n;
    expect(b0).toBe(n.holdBurn! - 1);
    s.player.attackTimer = 1;
    basics(s, n.holdHits!);
    expect(s.evo!.stacks.burn!.n).toBe(b0);
    basics(s, 1);
    expect(s.evo!.stacks.burn!.n).toBe(b0 - 1);
    s.player.attackTimer = 1e9;
    useBlocks(s, [of(THUNDER), of(THUNDER), of(THUNDER)]);
    s.player.attackTimer = 1;
    const e = basics(s, n.boltHits! + 1);
    expect(procs(e, '벽력 일격!').length).toBe(n.boltHits);
  });
});

describe('한매 (절제형·특수) — 일반 공격 없음 · 매화', () => {
  const n = N('h4:restraint');
  it('일반 공격 없음 · 블록 생성 속도 +spawn · 블록 피해 +power (평타 몫 재배분, 마스터AU 결정 ④)', () => {
    const s = mk({ evo: ev('h4:restraint'), trayCapacity: 8 });
    expect(tick(s, ticksOf(s.params, 20)).filter((e) => e.kind === 'player-attack').length).toBe(0);
    expect(evoStat(s, 'spawnSpeed')).toBeCloseTo(n.spawn!, 6);
    expect(evoStat(s, 'blockPower')).toBeCloseTo(n.power!, 6);
    const plain = mk({ trayCapacity: 8 });
    expect(spawnSecondsNow(s)).toBeLessThan(spawnSecondsNow(plain));
  });
  it('1·2체인 = 피해 weakNeg·매화 +체인 수 · 3체인 = 매화 전부, 1개당 위력 +perPlum', () => {
    const s = mk({ evo: ev('h4:restraint') });
    const ref = mk({ evo: { ...ev('h4:restraint'), ability: { description: 'x' } } });
    const r1 = blockDmg(useBlocks(s, [basic(), basic()]));
    expect(r1 / blockDmg(useBlocks(ref, [basic(), basic()]))).toBeCloseTo(1 + n.weakNeg! + n.power!, 6); // 블록 피해 + 는 더하기로 합침
    useBlocks(s, [basic()]);
    expect(s.evo!.stacks.plum!.n).toBe(3);
    const r3 = useBlocks(s, [basic(), basic(), basic()]);
    expect(procs(r3, '매화!').length).toBe(1);
    expect(blockDmg(r3) / blockDmg(useBlocks(ref, [basic(), basic(), basic()]))).toBeCloseTo(1 + 3 * n.perPlum! + n.power!, 6);
    expect(s.evo!.stacks.plum!.n).toBe(0);
  });
});

describe('환혼 (각성형·혼합) — 특이 효과 없이 피해만 크게', () => {
  const n = N('h4:awakened');
  it('평타·블록 피해 +power × (1 + powerGrow × 노력치·블록 투자 중 큰 쪽) · 특수 블록·스택 없음', () => {
    const a = evoFormEntry('h4:awakened', SH)!.ability!;
    expect(a.specials).toBeUndefined();
    expect(a.rules ?? []).toEqual([]);
    const s = mk({ evo: { ...ev('h4:awakened'), effort: 0.5 } });
    expect(evoStat(s, 'basicPower')).toBeCloseTo(n.power! * (1 + n.powerGrow! * 0.5), 6);
    expect(evoStat(s, 'blockPower')).toBeCloseTo(n.power! * (1 + n.powerGrow! * 0.5), 6);
  });
});

describe('정심 (안정형·특수) — 해방 없음 · 3체인 두 번마다 해방 효과 「명경」', () => {
  const n = N('h4:stable');
  it('해방 없음(레스렉시온/만해·기본 해방 막힘)', () => {
    expect(evoReleaseBlocked('h4:stable', SH)).toBe(true);
    expect(evoReleaseBlocked('h4:stable', 'hollow')).toBe(false); // 칼마는 그대로
  });
  it('명경 값 = 해방(레스렉시온/만해) 고유 효과 값 그대로: 공속 · 블록 생성(기본 해방 × 고유) · 전 능력치 배율의 피해 몫', () => {
    expect(n.calmAspd).toBeCloseTo(LB.uniqueAttackSpeed - 1, 9);
    expect(n.calmSpawn).toBeCloseTo(LB.spawnSpeed * LB.uniqueChainSpeed - 1, 9);
    expect(n.calmDealt).toBeCloseTo(LB.uniqueStatMultiplier - 1, 9);
  });
  // C.643 (마스터AU 너프 ⑦ '명경 발동 조건이나 크기를 한 번 더'): 3체인 2번마다 12초 → 3체인마다 8초 — 옛 기대 = 첫 3체인엔 명경 없음
  it('3체인 calmEvery 번마다 calmSeconds 초 명경 (사이에 다른 블록을 써도 셈) · 끝나면 꺼짐', () => {
    const s = mk({ evo: ev('h4:stable') });
    s.player.attackTimer = 1e9;
    expect(n.calmEvery).toBe(1);
    useBlocks(s, [basic()]);
    expect(evoStat(s, 'attackSpeed')).toBe(0);
    const r = useBlocks(s, [basic(), basic(), basic()]);
    expect(procs(r, '명경!').length).toBe(1);
    expect(evoStat(s, 'attackSpeed')).toBeCloseTo(n.calmAspd!, 6);
    expect(evoStat(s, 'spawnSpeed')).toBeCloseTo(n.calmSpawn!, 6);
    expect(evoStat(s, 'dealt')).toBeCloseTo(n.calmDealt!, 6);
    tick(s, ticksOf(s.params, n.calmSeconds! + 0.1));
    expect(evoStat(s, 'attackSpeed')).toBe(0);
  });
});

describe('만화경 (4속성형·혼합) — 빛깔 4색', () => {
  const n = N('h4:complete');
  it('물·불·흙·뇌 블록 = 그 빛깔 켜짐(1개당 주는 피해 +perLight) · 다 켜진 뒤 첫 블록 위력 +fullBonus 뒤 모두 꺼짐 · 블록 피해 baseCut', () => {
    const s = mk({ evo: ev('h4:complete'), skills: [WATER, FIRE, EARTH, THUNDER] });
    s.player.attackTimer = 1e9;
    expect(evoStat(s, 'blockPower')).toBeCloseTo(n.baseCut!, 6);
    for (const sk of [WATER, FIRE, EARTH]) useBlocks(s, [of(sk)]);
    expect(evoStat(s, 'dealt')).toBeCloseTo(3 * n.perLight!, 6);
    useBlocks(s, [of(THUNDER)]);
    expect(evoStat(s, 'dealt')).toBeCloseTo(4 * n.perLight!, 6);
    const ref = mk({ evo: ev('h4:complete'), skills: [WATER, FIRE, EARTH, THUNDER] });
    ref.player.attackTimer = 1e9;
    for (const k of ['lw', 'lf', 'le', 'lt']) ref.evo!.stacks[k] = { n: 0 };
    const plain = blockDmg(useBlocks(ref, [basic()]));
    const r = useBlocks(s, [basic()]);
    expect(procs(r, '만화경!').length).toBe(1);
    expect(blockDmg(r) / plain).toBeCloseTo(((1 + n.fullBonus! + n.baseCut!) / (1 + n.baseCut!)) * (1 + 4 * n.perLight!), 6); // 블록 피해 + 는 더하기로 합침 · 다 켜진 동안 주는 피해 + 도 같이
    expect(evoStat(s, 'dealt')).toBe(0);
  });
  it('일반 공격 every 번마다 블록 1개가 더 생긴다', () => {
    const s = mk({ evo: ev('h4:complete'), trayCapacity: 8 });
    s.tray.length = 0;
    s.spawnTimer = 1e9;
    basics(s, n.every!);
    expect(s.tray.length).toBe(1);
  });
});
