// C.643 진화체 능력 3차 ③ 호로 8종 + 실패형 2종 + 센 몸 너프 (GDD 8-7 — 원문·수치 docs/drafts/evo-picks-1112.md 12-03 절, 수치 provisional):
// 호로 아르코이리스·아르바·아유노·칼마·카사도르·프레네시·판타노·센테야 / 실패형 둔도(사신)·아라포(호로). 데이터 = uniques.json forms[진화체 id].hollow·shinigami(종족·진화체 분기 코드 없음)
// 새 장치: 확률 거르기 chance · 실수 miss·chainCut · 쉼 rest · 리스크 risk · 해방 연장 releaseExtend · 표식 convert(mark) · 능력이 준 블록 gift · 펫 협공 hit pet · 흡혈 상한 heal drain ·
// 조건 src·pet · 출처 elemDmgMax·amountPct·mark: · 늘 붙는 효과 elementDamage·spawnWeight·releaseGauge·maxHp · 블록 저절로 없음 spawnRule none
import { describe, expect, it } from 'vitest';
import { useImmediateHits } from './helpers/hitDelay';
import { BALANCE } from '../src/config/balance';
import { getEnemy } from '../src/data/enemies';
import { getForm } from '../src/data/evolution';
import { evoFormEntry, evoReleaseBlocked, validateEvoUniques } from '../src/data/evolution/uniques';
import {
  BASIC_SKILL_ID, applyInput, createCombat, drainCombatEvents, evoStat, step, ticksOf,
  type Block, type CombatEvent, type CombatParams, type CombatSkill, type CombatState,
} from '../src/engine/combat';
import { sameChainKind } from '../src/engine/combat/tray';
import { evoResting } from '../src/engine/combat/evoUnique';
import { applyEvolutionToParams, evoParamsOf, newEvolution } from '../src/engine/evolution';
import { applyFrenzy } from '../src/engine/expedition/expedition';
import { evoUniqueLines } from '../src/ui/evolutionPanel';
useImmediateHits();

const HO = 'hollow';
const SH = 'shinigami';
const EIGHT = ['h4:complete', 'h4:awakened', 'h4:restraint', 'h4:stable', 'h4:hunter', 'h4:frenzy', 'h4:fusion:water+earth', 'h4:fusion:fire+thunder'];
const STILL: Partial<CombatParams> = { critChance: 0, blockCritChance: 0, enemyCritChance: 0, enemyDamageVariance: 0, voidChance: 0, enemyPassive: true, enemyImmortal: true, motion: undefined };
let uid = 64200;
const ev = (id: string, fac = HO) => evoParamsOf(getForm(id), fac)!;
const N = (id: string, fac = HO) => ev(id, fac).nums;
const mk = (extra: Partial<CombatParams>): CombatState => createCombat(7, { enemy: getEnemy('test-a'), params: { ...STILL, trayCapacity: 0, ...extra } });
const skill = (id: string, element: string, family: string | null): CombatSkill => ({ id, element, family, category: 'special', role: 'attack', powerInAttacks: 1, chainBonus: null, powerMultiplier: 1 });
const FIRE = skill('t-fire-a', 'fire', 'family-a');
const THUNDER = skill('t-thunder-b', 'thunder', 'family-b');
const WATER = skill('t-water-a', 'water', 'family-a');
const EARTH = skill('t-earth-a', 'earth', 'family-a');
const NORMAL = skill('t-normal-a', 'normal', 'family-a');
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
const useBlocks = (s: CombatState, blocks: Block[]): CombatEvent[] => {
  const at = s.tray.length;
  s.tray.push(...blocks);
  applyInput(s, { type: 'use', cell: at });
  return drainCombatEvents(s);
};
const procs = (evs: CombatEvent[], text: string) => evs.filter((e): e is Extract<CombatEvent, { kind: 'evo-proc' }> => e.kind === 'evo-proc' && e.text === text);
const blockDmg = (evs: CombatEvent[]) => evs.filter((e): e is Extract<CombatEvent, { kind: 'block' }> => e.kind === 'block').reduce((a, e) => a + e.damage, 0);
const atkDmg = (evs: CombatEvent[]) => evs.filter((e): e is Extract<CombatEvent, { kind: 'player-attack' }> => e.kind === 'player-attack').map((e) => e.damage);
const basics = (s: CombatState, n: number): CombatEvent[] => {
  const out: CombatEvent[] = [];
  let got = 0;
  for (let i = 0; i < 5000 && got < n && s.status === 'playing'; i++) {
    const before = s.basicCount ?? 0;
    const evs = tick(s);
    got += (s.basicCount ?? 0) - before;
    out.push(...evs);
  }
  return out;
};

describe('데이터 (종족 분기 없음)', () => {
  it('호로 8종 + 실패형 2종 칸 · 데이터 검사 통과', () => {
    expect(validateEvoUniques()).toEqual([]);
    for (const id of EIGHT) expect(evoParamsOf(getForm(id), HO), id).toBeTruthy();
    expect(evoParamsOf(getForm('h4:fail'), HO)).toBeTruthy();
    expect(evoParamsOf(getForm('h4:fail'), SH)).toBeTruthy();
  });
  it('프레네시 = 해방 있음 복귀 · 둔도 = 해방 없음 그대로 · 아라포 = 레스렉시온 있음', () => {
    expect(evoReleaseBlocked('h4:frenzy', HO)).toBe(false);
    expect(evoReleaseBlocked('h4:fail', SH)).toBe(true);
    expect(evoReleaseBlocked('h4:fail', HO)).toBe(false);
  });
  it('설명: {키} 다 채워짐 · 능력치를 얼마 찍어야 하는지 안 씀 · 지각 파열 이름 없음', () => {
    for (const [id, fac] of [...EIGHT.map((x) => [x, HO]), ['h4:fail', HO], ['h4:fail', SH]] as [string, string][]) {
      const t = evoUniqueLines(id, fac, '레스렉시온').map((l) => l.text).join(' / ');
      expect(t, id).not.toMatch(/\{|키울수록|다 키우면|노력치를|투자|지각 파열/);
      expect(t.length, id).toBeGreaterThan(20);
    }
  });
});

describe('아르코이리스 (호로 4속성형) — 2체인으로 주속성 순환', () => {
  const n = N('h4:complete');
  it('불 → 흙 → 물 → 뇌 → 불 (2체인마다) · 2체인 말고 블록 switchAt 개 = 저절로 다음', () => {
    const s = mk({ evo: ev('h4:complete'), skills: [FIRE, THUNDER] });
    s.player.attackTimer = 1e9;
    expect(s.evo!.stacks.mF!.n).toBe(1);
    const order = ['mE', 'mW', 'mT', 'mF'];
    for (const k of order) {
      const r = useBlocks(s, [of(FIRE), of(FIRE)]);
      expect(procs(r, '주속성 전환!').length).toBe(1);
      expect(s.evo!.stacks[k]!.n, k).toBe(1);
      for (const o of order.filter((x) => x !== k)) expect(s.evo!.stacks[o]!.n, o).toBe(0);
    }
    for (let i = 0; i < Math.floor(n.switchAt! / 3); i++) useBlocks(s, [of(THUNDER), of(THUNDER), of(THUNDER)]);
    expect(s.evo!.stacks.mF!.n).toBe(1); // 6개 < 8
    const r = useBlocks(s, [of(THUNDER), of(THUNDER), of(THUNDER)]); // 9개
    expect(procs(r, '주속성 전환!').length).toBe(1);
    expect(s.evo!.stacks.mE!.n).toBe(1);
  });
  it('주속성 속성 피해 + (4속성 중 최대 + mainFlat) · 주속성 블록 출현 ×(1 + mainWeight)', () => {
    const s = mk({ evo: ev('h4:complete'), skills: [FIRE, THUNDER], elementDamage: { normal: 0, fire: 0, water: 20, earth: 0, thunder: 5 } });
    const plain = mk({ skills: [FIRE, THUNDER], elementDamage: { normal: 0, fire: 0, water: 20, earth: 0, thunder: 5 } });
    s.player.attackTimer = 1e9;
    plain.player.attackTimer = 1e9;
    const r = blockDmg(useBlocks(s, [of(FIRE)])) / blockDmg(useBlocks(plain, [of(FIRE)]));
    expect(r).toBeCloseTo(1 + 0.2 + n.mainFlat!, 6); // 불 = 주속성: 물 20% 가 최대
    const t = blockDmg(useBlocks(s, [of(THUNDER)])) / blockDmg(useBlocks(plain, [of(THUNDER)]));
    expect(t).toBeCloseTo(1, 6); // 뇌는 주속성 아님 (원래 칸 5% 는 둘 다)
  });
});

describe('아르바 (호로 각성형) — 일반 공격 4번째마다 특수 공격', () => {
  const n = N('h4:awakened');
  it('every 번째 평타만 피해 +shot(투자 0) · 방어 pierce 무시 · 글자', () => {
    const s = mk({ evo: { ...ev('h4:awakened'), effort: 0 }, skills: [] });
    const e = basics(s, n.every!);
    const d = atkDmg(e);
    expect(d.length).toBe(n.every!);
    expect(procs(e, '새벽 일격!').length).toBe(1);
    expect(d[n.every! - 1]! / d[0]!).toBeGreaterThan(1 + n.shot! - 1e-6); // 방어 무시 몫까지
  });
});

describe('아유노 (호로 절제형) — 블록 → 강화 평타', () => {
  const n = N('h4:restraint');
  it('블록 체인 수 × perChain 번 강화 충전(남은 횟수에 더함) · 강화 평타 +moonPower', () => {
    const s = mk({ evo: { ...ev('h4:restraint'), effort: 0 } });
    s.player.attackTimer = 1e9;
    useBlocks(s, [basic(), basic()]);
    expect(s.evo!.charges.moon!.n).toBe(2 * n.perChain!);
    useBlocks(s, [basic()]);
    expect(s.evo!.charges.moon!.n).toBe(3 * n.perChain!);
    s.player.attackTimer = 1;
    const e = basics(s, 1);
    expect(procs(e, '달빛 일격!').length).toBe(1);
    expect(s.evo!.charges.moon!.n).toBe(3 * n.perChain! - 1);
  });
});

describe('칼마 (호로 안정형) — 블록 저절로 없음 · 평타 n번마다 블록 · 블록 = 리스크 −1', () => {
  const n = N('h4:stable');
  it('블록이 저절로 안 생기고(전투 시작 블록도 없음) 평타 every 번마다 1개', () => {
    const s = mk({ evo: ev('h4:stable'), trayCapacity: 8, startBlocks: 3 });
    expect(s.tray.length).toBe(0);
    basics(s, n.every! - 1);
    expect(s.tray.length).toBe(0);
    basics(s, 1);
    expect(s.tray.length).toBe(1);
  });
  it('블록 = 피해 없음 · 리스크 riskNeg (0 아래로 안 감) · 리스크 0 에서 쓰면 다음 평타 체인 수 번 +calmPower', () => {
    const s = mk({ evo: ev('h4:stable'), riskStart: 1 });
    s.player.attackTimer = 1e9;
    const r = useBlocks(s, [basic(), basic()]);
    expect(blockDmg(r)).toBe(0);
    expect(s.riskGained).toBe(-1);
    expect(s.evo!.charges.calm?.n ?? 0).toBe(0); // 쓸 때 리스크 1
    useBlocks(s, [basic(), basic(), basic()]); // 리스크 0 에서
    expect(s.riskGained).toBe(-1); // 0 아래로 안 감
    expect(s.evo!.charges.calm!.n).toBe(3);
    expect(s.evo!.charges.calm!.value).toBeCloseTo(n.calmPower!, 9);
  });
  it('레스렉시온 중 평타 every − 1 번마다 (release 값)', () => {
    expect(ev('h4:stable').relNums.every).toBe(n.every! - 1);
  });
});

describe('카사도르 (호로 사냥꾼) — 펫 필수 · 펫이 노멀 블록을 사냥꾼 블록으로', () => {
  const n = N('h4:hunter');
  const pet = { petId: 'p', seconds: 3, fraction: 0.2 };
  it('펫이 있으면 petEvery 초마다 맨 앞 노멀 블록 → 사냥꾼 블록 · 펫이 없으면 아무것도 안 함', () => {
    const s = mk({ evo: ev('h4:hunter'), skills: [NORMAL, FIRE], playerElements: ['normal'], petAttack: { ...pet, fraction: 0 } });
    s.player.attackTimer = 1e9;
    s.tray.push(of(FIRE), of(NORMAL), of(NORMAL));
    tick(s, ticksOf(s.params, n.petEvery!));
    expect(s.tray.map((b) => b.mark ?? '-')).toEqual(['-', 'hunt', '-']);
    const none = mk({ evo: ev('h4:hunter'), skills: [NORMAL], playerElements: ['normal'] });
    none.player.attackTimer = 1e9;
    none.tray.push(of(NORMAL));
    tick(none, ticksOf(none.params, n.petEvery! * 2));
    expect(none.tray[0]!.mark).toBeUndefined();
  });
  it('사냥꾼 블록끼리만 체인(특성이 달라도) · 표식 없는 블록과는 안 묶임', () => {
    const a = { ...of(NORMAL), mark: 'hunt' };
    const b = { ...of(FIRE), mark: 'hunt' };
    expect(sameChainKind(a, b)).toBe(true);
    expect(sameChainKind(a, of(NORMAL))).toBe(false);
  });
  it('바가 사냥꾼 블록뿐이면 맨 앞 1개 강화 → 강화 1개당 그 체인 +plusPer · 쓰면 펫이 그 피해 × petShare 를 더', () => {
    const s = mk({ evo: { ...ev('h4:hunter'), effort: 0 }, skills: [NORMAL], playerElements: ['normal'], petAttack: { ...pet, fraction: 0 } });
    s.player.attackTimer = 1e9;
    s.tray.push({ ...of(NORMAL), mark: 'hunt' }, { ...of(NORMAL), mark: 'hunt' });
    tick(s, ticksOf(s.params, n.petEvery!));
    expect(s.tray.map((b) => !!b.markPlus)).toEqual([true, false]);
    const ref = mk({ evo: { ...ev('h4:hunter'), effort: 0 }, skills: [NORMAL], playerElements: ['normal'] });
    ref.player.attackTimer = 1e9;
    const plainDmg = blockDmg(useBlocks(ref, [{ ...of(NORMAL), mark: 'hunt' }, { ...of(NORMAL), mark: 'hunt' }]));
    const blocks = s.tray.splice(0);
    const r = useBlocks(s, blocks);
    expect(blockDmg(r) / plainDmg).toBeCloseTo(1 + n.plusPer!, 6);
    const petHits = r.filter((e): e is Extract<CombatEvent, { kind: 'pet-attack' }> => e.kind === 'pet-attack');
    expect(petHits.length).toBe(1);
    expect(petHits[0]!.damage).toBeCloseTo(blockDmg(r) * n.petShare!, 6);
  });
});

describe('프레네시 (호로 폭주형) — 해방 있음 · 블록 해방 게이지 + · 레스렉시온 중 블록 = 시간 +', () => {
  const n = N('h4:frenzy');
  it('블록 해방 게이지 ×(1 + gauge)', () => {
    const s = mk({ evo: ev('h4:frenzy'), liberationEnabled: true, liberationStartGauge: 0 });
    const ref = mk({ liberationEnabled: true, liberationStartGauge: 0 });
    for (const x of [s, ref]) x.player.attackTimer = 1e9;
    const g0 = [s.liberation.gauge, ref.liberation.gauge];
    useBlocks(s, [basic(), basic()]);
    useBlocks(ref, [basic(), basic()]);
    expect(evoStat(s, 'releaseGauge')).toBeCloseTo(n.gauge!, 9);
    expect(s.liberation.gauge - g0[0]!).toBeGreaterThan((ref.liberation.gauge - g0[1]!) * (1 + n.gauge! / 2)); // 블록 몫 ×(1 + gauge) — 피해로 차는 몫은 그대로
  });
  it('레스렉시온 중 블록 = +체인 수 × extend 초 (한 번에 extendMax 초까지), 평소엔 없음', () => {
    const s = mk({ evo: ev('h4:frenzy'), liberationUnique: true });
    s.player.attackTimer = 1e9;
    useBlocks(s, [basic(), basic()]);
    expect(s.evo!.relExt).toBe(0);
    s.liberation.ticksLeft = ticksOf(s.params, 10);
    const t0 = s.liberation.ticksLeft;
    const r = useBlocks(s, [basic(), basic(), basic()]);
    expect(procs(r, '폭주 연장!').length).toBe(1);
    expect(s.liberation.ticksLeft - t0).toBe(ticksOf(s.params, 3 * n.extend!));
    for (let i = 0; i < 10; i++) useBlocks(s, [basic(), basic(), basic()]);
    expect(s.evo!.relExt).toBe(ticksOf(s.params, n.extendMax!));
  });
});

describe('판타노 (호로 융합 물흙 → 교·하이브리드) — 수비·반격 자세', () => {
  const n = N('h4:fusion:water+earth');
  it('처음 = 수비 자세 · 물 블록 = 반격 · 흙 블록 = 수비', () => {
    const s = mk({ evo: ev('h4:fusion:water+earth'), skills: [WATER, EARTH], playerElements: ['water'] });
    s.player.attackTimer = 1e9;
    expect(s.evo!.stacks.guard!.n).toBe(1);
    useBlocks(s, [of(WATER)]);
    expect([s.evo!.stacks.guard!.n, s.evo!.stacks.counter!.n]).toEqual([0, 1]);
    useBlocks(s, [of(EARTH)]);
    expect([s.evo!.stacks.guard!.n, s.evo!.stacks.counter!.n]).toEqual([1, 0]);
  });
  it('수비 자세: 평타마다 그 피해 × guardShield 방어막(상한 guardCap)', () => {
    const s = mk({ evo: { ...ev('h4:fusion:water+earth'), effort: 0 }, skills: [WATER, EARTH], playerElements: ['water'] });
    const d = atkDmg(basics(s, 1))[0]!;
    expect(s.player.shield ?? 0).toBeCloseTo(Math.min(d * n.guardShield!, s.player.maxHp * n.guardCap!), 6);
  });
  it('반격 자세: 맞은 피해(최대 체력 1%당) 치명 +critPer·치명 피해 +critDmgPer, 상한 critMax', () => {
    const s = mk({ evo: ev('h4:fusion:water+earth'), skills: [WATER, EARTH], playerElements: ['water'], enemyPassive: false });
    s.player.attackTimer = 1e9;
    useBlocks(s, [of(WATER)]);
    for (let i = 0; i < 3000 && s.player.hp >= s.player.maxHp; i++) tick(s);
    const lostPct = (1 - s.player.hp / s.player.maxHp) * 100;
    expect(evoStat(s, 'crit')).toBeCloseTo(Math.min(n.critMax!, lostPct * n.critPer!), 6);
  });
});

describe('센테야 (호로 융합 불뇌) — 3체인 뒤 반대 속성 블록 2개 · 다음 반대 3체인 +', () => {
  const n = N('h4:fusion:fire+thunder');
  it('불 3체인 → 바 끝 빈 칸에 뇌 블록 gift 개(받은 블록 표시) · 받은 블록이 낀 뇌 3체인 = 위력 +bonus, 다시 블록을 주지 않음 (너프 ⑥)', () => {
    const s = mk({ evo: { ...ev('h4:fusion:fire+thunder'), effort: 0 }, skills: [FIRE, THUNDER], playerElements: ['fire'], trayCapacity: 8 });
    s.player.attackTimer = 1e9;
    const r = useBlocks(s, [of(FIRE), of(FIRE), of(FIRE)]);
    expect(procs(r, '밤을 찢어라!').length).toBe(1);
    expect(s.tray.map((b) => [b.element, !!b.gift])).toEqual([['thunder', true], ['thunder', true]]);
    expect(s.evo!.stacks.wantT!.n).toBe(1);
    const gifts = s.tray.splice(0);
    const r2 = useBlocks(s, [...gifts, of(THUNDER)]);
    expect(procs(r2, '뇌명!').length).toBe(1);
    expect(procs(r2, '밤을 찢어라!').length).toBe(0); // 받은 블록이 낀 3체인 — 불 블록을 다시 안 줌
    expect(s.tray.length).toBe(0);
    expect(s.evo!.stacks.wantT!.n).toBe(0);
  });
  it('반대 속성 첫 블록이 3체인이 아니면 기회가 사라진다', () => {
    const s = mk({ evo: ev('h4:fusion:fire+thunder'), skills: [FIRE, THUNDER], playerElements: ['fire'], trayCapacity: 8 });
    s.player.attackTimer = 1e9;
    useBlocks(s, [of(FIRE), of(FIRE), of(FIRE)]);
    s.tray.splice(0);
    useBlocks(s, [of(THUNDER)]);
    expect(s.evo!.stacks.wantT!.n).toBe(0);
    expect(n.bonus).toBeGreaterThan(0);
  });
});

describe('실패형 — 둔도(사신) 실수 · 아라포(호로) 지침', () => {
  it('둔도: 평타 실수 = 피해 없음 · 블록 실수 = 체인 −1 (1체인은 빗나감) — 확률 1 로 고정해 본다', () => {
    const base = ev('h4:fail', SH);
    const always = { ...base, nums: { ...base.nums, basicMiss: 1, blockMiss: 1 }, relNums: { ...base.relNums, basicMiss: 1, blockMiss: 1 } };
    const s = mk({ evo: always });
    const e = basics(s, 2);
    expect(atkDmg(e)).toEqual([]);
    expect(procs(e, '실수!').length).toBe(2);
    expect(s.enemy.hp).toBe(s.enemy.maxHp);
    s.player.attackTimer = 1e9;
    expect(blockDmg(useBlocks(s, [basic()]))).toBe(0);
    const never = { ...base, nums: { ...base.nums, basicMiss: 0, blockMiss: 0 }, relNums: { ...base.relNums, basicMiss: 0, blockMiss: 0 } };
    const ref = mk({ evo: never });
    ref.player.attackTimer = 1e9;
    const two = blockDmg(useBlocks(ref, [basic(), basic()]));
    expect(blockDmg(useBlocks(s, [basic(), basic(), basic()]))).toBeCloseTo(two, 6); // 3체인 실수 = 2체인 피해
  });
  it('아라포: 최대 체력 ×(1 + hpCut) · 지침 tiredMax 면 restSeconds 초 쉼 — 평타·블록 사용 없음, 블록 생성은 계속', () => {
    const n = N('h4:fail', HO);
    const s = mk({ evo: ev('h4:fail', HO), trayCapacity: 8 });
    const ref = mk({ trayCapacity: 8 });
    expect(s.player.maxHp / ref.player.maxHp).toBeCloseTo(1 + n.hpCut!, 6);
    s.player.attackTimer = 1e9;
    for (let i = 0; i < n.tiredMax! / n.perBlock! - 1; i++) useBlocks(s, [basic()]);
    expect(evoResting(s)).toBe(false);
    const r = useBlocks(s, [basic()]);
    expect(procs(r, '지침!').length).toBe(1);
    expect(r.some((e) => e.kind === 'evo-rest')).toBe(true);
    expect(evoResting(s)).toBe(true);
    s.tray.push(basic());
    expect(applyInput(s, { type: 'use', cell: 0 })).toBeFalsy(); // 쉬는 동안 블록 못 씀
    const spawn0 = s.spawnTimer;
    s.player.attackTimer = 1;
    const e = tick(s, 5);
    expect(s.spawnTimer).toBeLessThan(spawn0); // 블록 생성 시계는 계속 돈다
    e.push(...tick(s, ticksOf(s.params, n.restSeconds!) - 10));
    expect(e.filter((x) => x.kind === 'player-attack').length).toBe(0);
    tick(s, 10);
    expect(evoResting(s)).toBe(false);
  });
});

describe('센 몸 너프 (마스터AU 12-03)', () => {
  it('① 폭주(리스크 돌파) 중 공허 블록 위력 상한 voidPowerFrenzyMax — 히든 8 → 4, 일반 1 그대로', () => {
    const CB = BALANCE.provisional.combat;
    const of = (formId: string): Partial<CombatParams> => {
      const p: Partial<CombatParams> = {};
      applyEvolutionToParams(p, { ...newEvolution(), tierIndex: getForm(formId).tier - 1, formId, formHistory: ['t2:base', formId] }, HO);
      applyFrenzy(p);
      return p;
    };
    expect(CB.voidPowerFrenzyMax).toBe(4);
    expect(of('h4:fusion:fire+thunder').voidPowerInAttacks).toBe(CB.voidPowerFrenzyMax); // 4단계 히든 8 → 4
    expect(of('h3:passage').voidPowerInAttacks).toBe(CB.voidPowerHiddenInAttacks); // 3단계 히든 통로 그대로 (canyon 3단계 가드)
    expect(of('t4:fire:mixed').voidPowerInAttacks).toBe(CB.voidPowerInAttacks); // 일반 몸 1 그대로
  });
  it('② 추파카브라 고정 혈 블록 회복 = 흡혈 — 한 전투 흡혈 상한(최대 체력 × drainCapFraction) 안', () => {
    const rules = evoFormEntry('t4:blood:physical', HO)!.ability!.rules!;
    const heal = rules.flatMap((r) => r.do).find((a) => a.act === 'heal')!;
    expect(heal.drain).toBe(true);
    const s = mk({ evo: ev('t4:blood:physical'), drainCapFraction: 0.08, trayCapacity: 8 });
    s.player.attackTimer = 1e9;
    s.player.hp = s.player.maxHp * 0.2;
    s.evo!.stacks.stored!.n = s.player.maxHp * 0.5;
    const at = s.tray.findIndex((b) => b.fixed);
    applyInput(s, { type: 'use', cell: at });
    expect(s.player.hp).toBeCloseTo(s.player.maxHp * (0.2 + 0.08), 6);
  });
  it('⑤ 니에블라 잔상 = 체인 안 됨·늘 1개 단독', () => {
    const s = mk({ evo: ev('t4:water:special'), skills: [WATER], playerElements: ['water'], trayCapacity: 8, blockCritChance: 1 });
    s.player.attackTimer = 1e9;
    for (let i = 0; i < 30 && !s.tray.some((b) => b.echo); i++) useBlocks(s, [of(WATER), of(WATER)]);
    const echo = s.tray.find((b) => b.echo)!;
    expect(echo.solo).toBe(true);
    expect(sameChainKind(echo, { ...echo, uid: uid++ })).toBe(false);
  });
  it('③ 무랄라 · ④ 반석(그대로) · ⑦ 정심 명경', () => {
    const F = BALANCE.provisional.evoUniques.forms as Record<string, Record<string, Record<string, number>>>;
    expect(F['t4:earth:special']!.hollow!.endMult).toBeLessThan(4.5); // 무랄라 (옛 4.5)
    expect(F['t4:earth:physical']!.shinigami!.perShieldGrow).toBe(0.275); // C.961 무투자 값을 올리고 기울기를 낮춤(다 키운 값 0.102 그대로, 옛 기대 16) // 반석 = 그대로 (기준 측정 12칸 '둘 다' 강적 ×1.06 — 너프하면 넓이 −9 → −15% 띠 밖)
    expect(F['h4:stable']!.shinigami).toMatchObject({ calmEvery: 1, calmSeconds: 8 }); // 정심 (옛 2번마다·12초)
  });
});
