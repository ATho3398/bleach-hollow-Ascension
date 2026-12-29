// C.56 (S-12, GDD 22-1·22-7 v5.21): 환생 — 초기화·남김, 노력치 10% 누적 계승, 능력치 상한 999, 보상, 환생 전용 히든, 세이브 형식 20
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { FACTIONS, getFaction } from '../src/data/factions';
import { FORM_TABLE, formName, getForm } from '../src/data/evolution';
import { TRAITS } from '../src/data/traits';
import { STAT_IDS } from '../src/data/schema';
import { gainTrait, newBuild } from '../src/engine/absorb';
import { addEv, currentStats, evCaps, evolutionCandidates, evolve, judgeEvolution, newEvolution, STAT_MAX, zeroStats, type EvolutionState } from '../src/engine/evolution';
import { parseFactionConfig } from '../src/engine/faction';
import { canRebirth, inheritableTraits, nextCarry, rebirthEvCapGain, rebirthStars, sanitizeRebirth, startingCarry } from '../src/engine/rebirth';
import { claimTutorialGoals, migrateSave, newSaveData, performRebirth, SAVE_FORMAT_VERSION, type SaveData } from '../src/game';
import { rebirthFinalText, rebirthLists } from '../src/ui/rebirthView';
import { useLegacyMigrations } from './helpers/legacyGate';

useLegacyMigrations(); // 옛 형식 마이그레이션 시험 (C.120, GDD 61장)

const RB = BALANCE.provisional.rebirth;
const traitIds = TRAITS.filter((t) => !t.boss && t.element !== 'normal').slice(0, 3).map((t) => t.id); // C.184: 노멀 skill 특성은 기본 블록(GDD 111장 1)

/** 마지막 단계(C.220: 4단계 바스트로데)에 닿은 세이브: 장착 특성 3개, 노력치 상한까지, 번호·수련·자원이 조금씩 있다 */
function tier5Save(factionId = 'hollow'): SaveData {
  const s = newSaveData(factionId, 1000);
  const e = s.evolution;
  e.tierIndex = 3;
  e.formHistory = ['t2:base', 't3:fire', 't4:fire:physical'];
  e.formId = 't4:fire:physical';
  e.ability = 'atk';
  e.steps = 33;
  e.ev = { hp: 20, atk: 20, int: 0, def: 0, spr: 0, aspd: 0, bspd: 0 };
  s.build = newBuild();
  for (let i = 0; i < 4; i++) s.build.slots.push(null);
  for (const id of traitIds) gainTrait(s.build, id);
  s.formDex = [...e.formHistory];
  s.rank.ladder = [...s.rank.ladder.slice(-1), ...s.rank.ladder.slice(0, -1)]; // 플레이어가 No.1
  s.rank.history.everRanked = true;
  s.rank.wins = 4;
  s.training.completed = true;
  s.training.points = 61;
  s.training.tickets = 2;
  s.shared.soulCrystals = 7;
  s.shared.jade = 3;
  s.shared.tradeCoins = 50;
  s.nest.risk = 70;
  s.nest.hunger = 90;
  s.nest.condition = 10;
  s.nest.weakened = true;
  return s;
}

describe('환생 진입 (22-7)', () => {
  it('마지막 단계(4단계)만, 원정 중이면 못 한다', () => {
    const low = newSaveData('hollow', 1);
    low.evolution.tierIndex = 2;
    expect(canRebirth(low.evolution)).toBe(false);
    expect(performRebirth(low)).toEqual({ ok: false, reason: 'tier' });
    const s = tier5Save();
    expect(canRebirth(s.evolution)).toBe(true);
    s.activeExpedition = {} as never;
    expect(performRebirth(s)).toEqual({ ok: false, reason: 'expedition' });
    expect(s.rebirth.count).toBe(0);
  });
  it('이어지는 블록 = 장착 + 보유 흡수 블록 전부 (C.866)', () => {
    expect(inheritableTraits(tier5Save().build).sort()).toEqual([...traitIds].sort());
  });
});

describe('환생 결과: 초기화와 남김 (22-7)', () => {
  it('단계·진화체·경로·걸음·번호·리스크·허기·컨디션은 처음으로, 흡수한 블록·속성 강화·도감·칭호·등급 이력·수련·자원·스킨은 남는다', () => {
    const s = tier5Save();
    s.skin = 'grandfisher';
    s.titles = [{ id: 'x' } as never];
    s.build.enhance = { fire: 12 };
    const before = s.build.slots.filter(Boolean).slice(0, BALANCE.absorb.slotCount); // 1단계 칸 수만큼 장착, 나머지는 보유
    const r = performRebirth(s, 5000);
    expect(r.ok).toBe(true);
    const e = s.evolution;
    expect([e.tierIndex, e.formId, e.formHistory, e.steps, e.ability]).toEqual([0, null, [], 0, null]);
    expect(e.ev).toEqual(zeroStats());
    expect(s.build.slots).toHaveLength(BALANCE.absorb.slotCount);
    expect(s.build.slots.filter(Boolean)).toEqual(before); // 고르기 없이 전부 이어진다 (C.866)
    expect(new Set(s.build.owned)).toEqual(new Set(traitIds));
    expect(s.build.enhance).toEqual({ fire: 12 });
    expect(s.build.main).toBeUndefined();
    expect(s.rank.ladder[s.rank.ladder.length - 1]).toBe('player');
    expect([s.rank.wins, s.rank.history.everRanked]).toEqual([0, true]);
    expect([s.nest.risk, s.nest.weakened]).toEqual([0, false]);
    expect(s.nest.hunger).toBe(BALANCE.provisional.nest.startHunger);
    expect(s.nest.condition).toBe(BALANCE.provisional.nest.startCondition);
    expect(s.formDex).toEqual(['t2:base', 't3:fire', 't4:fire:physical']);
    expect(s.titles).toHaveLength(1);
    expect([s.training.completed, s.training.points, s.training.tickets]).toEqual([true, 61, 2]);
    expect(s.shared.tradeCoins).toBe(50);
    expect(s.skin).toBe('grandfisher');
    expect(s.lastScreen).toBe('room');
  });
  it('블록 없이도 환생할 수 있다', () => {
    const s = tier5Save();
    s.build = newBuild();
    expect(performRebirth(s).ok).toBe(true);
    expect(s.build.slots).toEqual(['t-normal-a', 't-normal-b', 't-normal-c']);
  });
  it('보상: 영옥 10 은 첫 환생만(붕옥 재료 없음 — C.425 v6.015), 튜토리얼 first-rebirth 를 켠다', () => {
    const s = tier5Save();
    const r1 = performRebirth(s);
    expect(r1.ok && r1.jade).toBe(RB.firstJade);
    expect([s.shared.soulCrystals, s.shared.jade]).toEqual([7, 3 + RB.firstJade]);
    expect(claimTutorialGoals(s, 6000).map((g) => g.goal.id)).toContain('first-rebirth');
    const jadeAfterClaims = s.shared.jade; // C.60: 튜토리얼 목표마다 영옥 +1
    s.evolution.tierIndex = 4;
    const r2 = performRebirth(s);
    expect(r2.ok && r2.jade).toBe(0);
    expect(s.shared.jade).toBe(jadeAfterClaims);
    expect(claimTutorialGoals(s, 7000).map((g) => g.goal.id)).not.toContain('first-rebirth');
  });
  it('런 로그: 횟수·시각·이전 생 최종 진화체·단계·속성·계승 특성·계승 노력치', () => {
    const s = tier5Save();
    performRebirth(s, 4242);
    expect(s.runLog.rebirths).toEqual([{
      at: 4242, count: 1, factionId: 'hollow', prevFormId: 't4:fire:physical', prevTierIndex: 3, prevElements: ['fire'], keptTraitId: null, keptTraitIds: inheritableTraits(tier5Save().build), evCapGain: rebirthEvCapGain({ count: 0 }, tier5Save().evolution), carry: { hp: 2, atk: 2, int: 0, def: 0, spr: 0, aspd: 0, bspd: 0 }, runsCompleted: 0,
    }]);
  });
});

describe('노력치 계승 (22-7): 10% 누적, 상한 없음', () => {
  it('환생할 때마다 (이번 생 노력치 + 계승분) × 10% 를 누적에 더하고 새 생은 정수 부분을 받는다', () => {
    const s = tier5Save();
    performRebirth(s);
    expect(s.rebirth.carry.hp).toBeCloseTo(2);
    expect(s.evolution.carry).toEqual({ hp: 2, atk: 2, int: 0, def: 0, spr: 0, aspd: 0, bspd: 0 });
    // 두 번째 생: 노력치 다시 20 → 누적 2 + (20 + 2) × 0.1 = 4.2
    s.evolution.tierIndex = 4;
    s.evolution.ev = { hp: 20, atk: 0, int: 0, def: 0, spr: 0, aspd: 5, bspd: 0 };
    performRebirth(s);
    expect(s.rebirth.carry.hp).toBeCloseTo(4.2);
    expect(s.rebirth.carry.aspd).toBeCloseTo(0.5);
    expect(s.evolution.carry!.hp).toBe(4);
    expect(s.evolution.carry!.aspd).toBe(0);
    expect(s.rebirth.count).toBe(2);
  });
  it('누적 상한이 없다 (큰 값도 그대로 쌓인다)', () => {
    const big = nextCarry({ carry: { ...zeroStats(), hp: 500 } }, { ev: { ...zeroStats(), hp: 40 }, carry: { ...zeroStats(), hp: 500 } });
    expect(big.hp).toBeCloseTo(554);
    expect(startingCarry(big).hp).toBe(554);
  });
  it('계승분은 단계 노력치 상한과 따로: 1단계에서도 흡수 노력치를 상한까지 더 쌓는다', () => {
    const e = newEvolution(1);
    e.carry = { ...zeroStats(), hp: 30 };
    addEv(e, { hp: 99 });
    expect(e.ev.hp).toBe(evCaps(0).perStat);
    expect(currentStats(e, 'hollow').hp).toBe(getFaction('hollow').baseStats.hp + evCaps(0).perStat + 30);
  });
  it('능력치 절대 상한 999 (6개 모두)', () => {
    expect(STAT_MAX).toBe(999);
    const e = newEvolution(1);
    e.carry = { hp: 5000, atk: 5000, int: 5000, def: 5000, spr: 5000, aspd: 5000, bspd: 5000 };
    for (const k of STAT_IDS) expect(currentStats(e, 'hollow')[k]).toBe(999);
  });
});

describe('★ 표시 (22-7)', () => {
  it('0회 없음, 1~4회 ★ 횟수만큼, 5회부터 ★ + 숫자', () => {
    expect([0, 1, 2, 4, 5, 12].map(rebirthStars)).toEqual(['', '★', '★★', '★★★★', '★5', '★12']);
  });
});

describe('환생 조건형 히든 (GDD 126장 7 허무형·각성형, C.220 — 옛 환생 전용 히든 h5:reborn 은 각성형으로)', () => {
  const ctxOf = (rebirths: number) => {
    const build = newBuild();
    for (let i = 0; i < 4; i++) build.slots.push(null);
    for (const id of traitIds) gainTrait(build, id);
    return { factionId: 'hollow', build, hunger: 20, condition: 80, rebirths };
  };
  const t3 = (): EvolutionState => {
    const e = newEvolution(77);
    e.tierIndex = 2;
    e.formHistory = ['t2:base', 't3:fire'];
    e.formId = 't3:fire';
    e.steps = 999;
    for (const el of ['blood', 'poison', 'kyo', 'blood', 'poison', 'kyo']) { e.absorbs++; e.elementAbsorbs[el] = (e.elementAbsorbs[el] ?? 0) + 1; }
    return e;
  };
  /** C.531 (GDD 8-8 v6.166): 허무형 조건을 채운 3단계 — 그 단계 허무 블록 10개 흡수 + 미루기 3회 */
  const t3void = (): EvolutionState => {
    const e = t3();
    e.elementAbsorbs.kyo = 10;
    e.absorbs += 8;
    e.cancels = 2; // C.571 허무형 취소 2회
    return e;
  };
  it('데이터: 4단계 히든 각성형(혼합)·허무형 하나씩', () => {
    const f = getForm('h4:awakened');
    expect([f.tier, f.hidden, f.label.kind, f.elements, f.label.category]).toEqual([4, true, 'awakened', undefined, 'mixed']);
    expect(formName(f, 'hollow', ['fire'])).toBe('아르바'); // 220장 3: 레스렉시온 이름
    expect(formName(getForm('h4:void'), 'shinigami')).toBe('공화'); // 참백도 이름
  });
  // C.531 (GDD 8-8 v6.166, 사용자 2026-11-23 "허무 흡수10번에 미루기 3번하면 허무"): 허무형 = 그 단계 허무 블록 10개 흡수 + 미루기 3회 이상.
  // 옛 기대값: C.497 '미루기 0회 + 빈사로 귀환했을 때만 후보'(사용자 11-18) → 폐기. 환생 횟수와 무관한 것은 그대로
  it('허무형은 허무 블록 10개 흡수 + 미루기 3회일 때만 후보 — 빈사·환생 횟수와 무관', () => {
    expect(evolutionCandidates(t3(), ctxOf(1)).hidden.map((c) => c.formId)).not.toContain('h4:void');
    expect(evolutionCandidates(t3(), { ...ctxOf(0), collapsed: true }).hidden.map((c) => c.formId)).not.toContain('h4:void'); // 옛 조건만으로는 아니다
    expect(evolutionCandidates(t3void(), ctxOf(0)).hidden.map((c) => c.formId)).toContain('h4:void');
    expect(evolutionCandidates(t3void(), ctxOf(5)).hidden.map((c) => c.formId)).toContain('h4:void');
    // 3단계 진화에는 나오지 않는다 (통로 없이 직접)
    const e2 = t3void();
    e2.tierIndex = 1;
    expect(evolutionCandidates(e2, ctxOf(9)).hidden.map((c) => c.formId)).not.toContain('h4:void');
  });
  it('조건을 채운 히든이 있으면 일반보다 우선 — 실제로 진화한다', () => {
    const e = t3void();
    const r = evolve(e, ctxOf(0).build, ctxOf(0), 0);
    expect(r.ok && r.form.id).toBe('h4:void');
  });
  it('performEvolution 이 둥지 빈사를 판정에 넘긴다', async () => {
    const { performEvolution } = await import('../src/game');
    const s = newSaveData('hollow', 3);
    s.evolution = t3void();
    s.build = ctxOf(0).build;
    s.nest.hunger = 20;
    s.nest.condition = 80;
    s.nest.collapsed = true;
    const r = performEvolution(s, 0);
    expect(r.ok && r.record.snapshot!.candidates.map((c) => c.formId)).toContain('h4:void');
    expect(r.ok && r.record.snapshot!.collapsed).toBe(true); // 빈사는 기록으로 그대로 넘긴다(허무형 조건은 아님, C.531)
    expect(r.ok && r.record.snapshot!.cancels).toBe(2);
  });
});

describe('세이브 형식 20', () => {
  it('형식 19 → 20: 환생 0회·계승 없음·환생 기록 빈 목록, 진화 계승 없음', () => {
    const s = JSON.parse(JSON.stringify(newSaveData('hollow', 5))) as Record<string, unknown> & { meta: { format: number }; runLog: Record<string, unknown> };
    s.meta.format = 19;
    delete s.rebirth;
    delete s.runLog.rebirths;
    const m = migrateSave(s)!;
    expect(SAVE_FORMAT_VERSION).toBeGreaterThanOrEqual(20);
    expect(m.meta.format).toBe(SAVE_FORMAT_VERSION);
    expect(m.rebirth).toEqual({ count: 0, carry: zeroStats(), evCapBonus: zeroStats() });
    expect(m.runLog.rebirths).toEqual([]);
    expect(m.evolution.carry).toBeUndefined();
    expect(currentStats(m.evolution, 'hollow')).toEqual(getFaction('hollow').baseStats);
  });
  it('깨진 환생 값은 고친다', () => {
    expect(sanitizeRebirth({ count: -3, carry: { hp: 'x', atk: 2.5 } })).toEqual({ count: 0, carry: { ...zeroStats(), atk: 2.5 }, evCapBonus: zeroStats() });
  });
  it('환생한 세이브를 저장했다 다시 열어도 그대로', () => {
    const s = tier5Save();
    performRebirth(s);
    const m = migrateSave(JSON.parse(JSON.stringify(s)))!;
    expect(m.rebirth).toEqual(s.rebirth);
    expect(m.evolution.carry).toEqual(s.evolution.carry);
    expect(m.runLog.rebirths).toHaveLength(1);
  });
});

describe('종족 설정 (분기 없음)', () => {
  it('두 종족 모두 환생 문구가 있고, 없으면 설정 오류', () => {
    expect(getFaction('hollow').rebirth.name).toBe('환생');
    expect(getFaction('shinigami').rebirth.name).toBe('환생');
    for (const f of FACTIONS) {
      expect(() => parseFactionConfig({ ...f, rebirth: undefined })).toThrow(/rebirth/);
      const lists = rebirthLists(f);
      expect(lists.resets.join()).toContain(f.tierNames[0]);
      expect(lists.keeps.join()).toContain('등급 이력'); // 해방 자격은 C.134 에 폐기 (GDD 83장)
      expect(rebirthFinalText(f).body).toContain('되돌릴 수 없습니다');
    }
  });
});
