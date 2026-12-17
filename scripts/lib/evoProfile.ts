// 진화체 모양 측정·자동 분류·목표 비교 (C.523, GDD 8-7 '진화체 밸런스 표기 = 성장 곡선 × 전투 성향' v6.171)
// 사용자 2026-11-23 (GDD v6.173: 성향 6 — 지구전·체인 뺌, 맞추는 방식 = 12칸 점수표·넓이·모양·바닥/천장, 곡선·성향은 개발용 내부 표기): "노력치 작, 블록 작 안해도 강하지만, 작 해도 리턴이 낮은 경우(저점 높고 고점 낮음) / 노력치작 안하면 개약한데, 노력치작 하면 개쎄짐 / … /
//   일반 모험은 잘 못하는데, 보스전, 강적 등에는 강함" → 성장 곡선 5(평탄·노력·블록·동반·특성) × 전투 성향 6(한방·강적·잡몹·선공·생존·해방).
// npm run balance 의 'evoProfile' 구간·테스트가 같이 쓴다. 종족·진화체 분기 없음 — 몸 목록은 FORM_TABLE(4단계) × FACTIONS, 목표는 balanceProfiles.json,
// 기준·문턱은 BALANCE.provisional.evoProfile(전부 마스터AR provisional). 기준 몸은 C.520(scripts/lib/evoUniqueBalance.ts)과 같다 — 고유 능력은 켠 채.
import { BALANCE } from '../../src/config/balance';
import { FORM_TABLE, formName } from '../../src/data/evolution';
import { FACTIONS, getFaction } from '../../src/data/factions';
import { evoExtraPetSlots, evoFormEntry } from '../../src/data/evolution/uniques';
import { balanceProfileOf, curveName, leanName, PROFILE_CURVES, PROFILE_LEANS, type BalanceProfile } from '../../src/data/evolution/balanceProfiles';
import { formCategoryOf, STAT_IDS, type StatId } from '../../src/data/schema';
import { createCombat, elapsedSeconds, liberationActive, playCombatHuman, type CombatState } from '../../src/engine/combat';
import { evCapsForEffort, evoIntervalFullAspd, refStatOf } from '../../src/engine/evolution';
import { enemyAtDifficulty, recommendedDifficulty } from '../../src/engine/difficulty';
import { bossSetupOf, enemyScale } from '../../src/engine/expedition';
import { ENEMIES, scaleEnemy } from '../../src/data/enemies';
import { BOSSES } from '../../src/data/bosses';
import { PATCH_LABEL } from '../../src/version';
import { buildElementOf, buildElement2Of, evoBalExemptReason, evoBalKey, evoBodyParams, median, type EvoBalTarget, type EvoBodyInvest } from './evoUniqueBalance';

const P = (): typeof BALANCE.provisional.evoProfile => BALANCE.provisional.evoProfile;

/** 요구 스탯(investFocus) 표기 — 문서용 (C.528) */
export const STAT_NAMES_KO: Record<StatId, string> = { hp: '체력', atk: '공격', int: '지능', def: '방어', spr: '정신', aspd: '공속', bspd: '블록속도' };

export const INVESTS = ['none', 'ev', 'blk', 'both'] as const;
export type InvestId = (typeof INVESTS)[number];
export const INVEST_NAMES: Record<InvestId, string> = { none: '무투자', ev: '노력치만', blk: '블록만', both: '둘 다' };
export const CONTENTS = ['n', 'e', 'b'] as const;
export type ContentId = (typeof CONTENTS)[number];
export const CONTENT_NAMES: Record<ContentId, string> = { n: '일반', e: '강적', b: '보스' };

export interface ProfileTarget extends EvoBalTarget { hasAbility: boolean; goal: BalanceProfile | null }

/** 측정 대상: 4단계 진화체(retired 제외) × 종족 전부 — 고유 능력이 없는 몸(부오·프레네시·아직 안 짠 히든 등)도 같은 기준 몸으로 */
export function evoProfileTargets(): ProfileTarget[] {
  const out: ProfileTarget[] = [];
  for (const form of FORM_TABLE) {
    if (form.retired || form.tier !== 4) continue;
    for (const { id: factionId } of FACTIONS) {
      const entry = evoFormEntry(form.id, factionId);
      const ability = entry?.ability ?? null;
      out.push({
        formId: form.id, factionId, tier: form.tier, category: formCategoryOf(form, factionId) ?? 'physical', element: buildElementOf(form), ...(buildElement2Of(form) ? { element2: buildElement2Of(form)! } : {}),
        usesPet: evoExtraPetSlots(form.id, factionId) > 0 || JSON.stringify(ability ?? {}).includes('petPower') || JSON.stringify(ability ?? {}).includes('"pet":true'), // C.643 카사도르 '펫 필수'
        exempt: ability ? evoBalExemptReason(ability) : null, hasAbility: ability !== null, goal: balanceProfileOf(form.id, factionId),
      });
    }
  }
  return out;
}

/** 노력치만: 그 단계 노력치 상한 합계를 타입별 비율로(능력치 하나 상한 안). 합 = 상한 합계 이하.
 *  C.528 (GDD 8-7 v6.181 '측정 노력치 칸 = 능력이 요구하는 스탯에 몰아 찍기', 마스터AS): 목표에 investFocus(그 진화체 능력이 요구하는 능력치)가 있으면
 *  그 능력치를 능력치 하나 상한까지 먼저 채우고, 남은 합계를 지금 규칙(evSplit, 요구 능력치 몫은 빼고 나머지 비율을 다시 나눔)대로. 게임 규칙·상한은 그대로(측정만) */
export function evProfileAllocation(t: Pick<EvoBalTarget, 'tier' | 'category'> & { goal?: Pick<BalanceProfile, 'investFocus'> | null }): Partial<Record<StatId, number>> {
  const cap = evCapsForEffort(t.tier - 1); // C.575: 측정 몸 = 진화체 능력 기준 노력치(옛 4단계 472) — 노력치 총력 5800 과 따로
  const split = P().invest.evSplit[t.category] ?? P().invest.evSplit.mixed!;
  const out: Partial<Record<StatId, number>> = {};
  const focus = t.goal?.investFocus ?? null;
  if (focus === null) {
    for (const s of STAT_IDS) if (split[s]) out[s] = Math.min(cap.perStat, Math.floor(cap.total * split[s]!));
    return out;
  }
  // C.530 (GDD 8-7 v6.186 '공속 진화체 = 일반 공격 간격 0.6초가 다 키움'): 공속은 간격 intervalFull(0.6초)에 닿는 만큼만(기준 몸 공속 = 그 단계 기준 능력치, 못 닿으면 상한까지) — 장비는 넣지 않는다
  out[focus] = focus === 'aspd' ? Math.min(cap.perStat, Math.max(0, Math.ceil(evoIntervalFullAspd() - refStatOf(t.tier - 1)))) : cap.perStat;
  const rest = cap.total - out[focus]!;
  const w = STAT_IDS.reduce((a, s) => a + (s === focus ? 0 : split[s] ?? 0), 0);
  for (const s of STAT_IDS) if (s !== focus && split[s] && w > 0) out[s] = Math.min(cap.perStat, Math.floor(rest * split[s]! / w));
  return out;
}

/** 노력치만 칸의 몰기 스탯 (C.625, 마스터AT 12-02 '몰기 스탯 = 그 진화체 고유 능력이 쓰는 스탯'): 능력 데이터 effortBasis 가 'attackInterval'(공속 간격으로 키움)이면 공속,
 *  아니면 없음(능력 effort = 그 몸 타입 주 노력치 합이라 어느 주 스탯이든 같이 셈 → 타입 비율 evSplit 그대로). 옛 C.528 = 목표 표 investFocus(지능·블록속도 몰기)라
 *  지능 몰기 칸이 몸 자체로 크게 뜨고(니에블라·루시에르나가 넓이 +40%) 블록속도 몰기 칸은 같은 타입 중앙값보다 처져 노력 곡선이 능력과 상관없이 갈렸다 */
export function measureFocusOf(t: Pick<EvoBalTarget, 'formId' | 'factionId'>): StatId | null {
  return evoFormEntry(t.formId, t.factionId)?.ability?.effortBasis === 'attackInterval' ? 'aspd' : null;
}

/** 투자 칸 → 기준 몸에 얹을 것. 무투자 = 노력치 0·그 진화체 속성 공격 블록 baseSkills(1)개(강화 0 — C.525 마스터 결정: 블록으로 켜지는 능력도 켜지게), 블록만 = 그 속성 공격 특성 2개 + 강화 표준, 둘 다 = 둘 다 */
export function evoProfileInvest(t: EvoBalTarget & { goal?: Pick<BalanceProfile, 'investFocus'> | null }, inv: InvestId): EvoBodyInvest {
  const blk = inv === 'blk' || inv === 'both';
  const ev = inv === 'ev' || inv === 'both';
  // C.625: 노력치만 칸 = 표준 빌드 블록 수(evSkills) — 무투자 칸만 baseSkills(1). 몰기 스탯 = 능력 데이터(measureFocusOf), 목표 표의 investFocus 는 문서용
  const focus = measureFocusOf(t);
  return { skills: blk ? 2 : ev ? P().invest.evSkills : P().invest.baseSkills, enhance: blk ? P().invest.enhance : 0, ev: ev ? evProfileAllocation({ ...t, goal: focus ? { investFocus: focus } : null }) : null };
}

export interface CellStat { win: number; secs: number; games: number }
export interface ProfileMeasure {
  target: ProfileTarget;
  star: number;
  cells: Record<InvestId, Record<ContentId, CellStat>>;
  /** 강적 처치 초(이긴 판) 분포: 투자 칸마다 변동계수·하위 10% 시간 ÷ 평균을 낸 뒤 평균 (한방 성향) */
  spread: { cv: number; p10: number };
  /** 전투 시간대별 초당 피해: 앞 1/3 · 뒤 1/3 (선공 성향 — 지구전은 GDD v6.173 에서 뺌) — 모든 판 합 */
  timeline: { front: number; back: number };
  /** 해방 중 · 밖 초당 피해 (해방 성향). 해방이 한 틱도 없으면 in = null */
  lib: { in: number | null; out: number };
}

export interface ProfileSeeds { n: number; e: number; b: number }

interface Acc { g: number; w: number; secs: number; times: number[] }
interface Track { front: number; frontT: number; back: number; backT: number; lib: number; libT: number; out: number; outT: number; tick: number }

const POOL = ENEMIES.filter((e) => !e.testOnly);

function fightTracked(s: CombatState, tr: Track): CombatState {
  const dmg: number[] = [];
  const lib: boolean[] = [];
  let prev = s.enemy.hp;
  const end = playCombatHuman(s, {
    onStep: (x) => {
      const d = Math.max(0, prev - x.enemy.hp);
      prev = x.enemy.hp;
      dmg.push(d);
      lib.push(liberationActive(x));
    },
  });
  const T = dmg.length;
  const third = Math.floor(T / 3);
  for (let i = 0; i < T; i++) {
    const d = dmg[i]!;
    if (i < third) { tr.front += d; tr.frontT++; }
    if (i >= T - third) { tr.back += d; tr.backT++; }
    if (lib[i]) { tr.lib += d; tr.libT++; } else { tr.out += d; tr.outT++; }
  }
  tr.tick = end.params.tickSeconds;
  return end;
}

function runContent(t: ProfileTarget, inv: InvestId, star: number, seeds: ProfileSeeds, tr: Track): Record<ContentId, Acc> {
  const acc: Record<ContentId, Acc> = { n: { g: 0, w: 0, secs: 0, times: [] }, e: { g: 0, w: 0, secs: 0, times: [] }, b: { g: 0, w: 0, secs: 0, times: [] } };
  const add = (c: ContentId, end: CombatState) => {
    const a = acc[c];
    a.g++;
    if (end.status === 'won') { a.w++; const sec = elapsedSeconds(end); a.secs += sec; a.times.push(sec); }
  };
  for (const ascended of [false, true]) {
    const params = evoBodyParams(t, true, ascended, star, evoProfileInvest(t, inv));
    for (const [cls, c, n] of [['normal', 'n', seeds.n], ['elite', 'e', seeds.e]] as const) {
      POOL.filter((e) => e.class === cls).forEach((base, ei) => {
        for (let k = 1; k <= n; k++) add(c, fightTracked(createCombat(70000 + ei * 211 + k * 37 + star, { enemy: enemyAtDifficulty(base, star), params: { ...params } }), tr));
      });
    }
    BOSSES.filter((b) => b.difficulty === star).forEach((boss, bi) => {
      for (let k = 1; k <= seeds.b; k++) add('b', fightTracked(createCombat(71000 + bi * 307 + k * 41, { enemy: scaleEnemy(boss.enemy, enemyScale(1, 'forest', boss.difficulty, 0, 'boss')), params: { ...params }, boss: bossSetupOf(boss.id) }), tr));
    });
  }
  return acc;
}

function spreadOf(times: readonly number[]): { cv: number; p10: number } {
  if (times.length < 2) return { cv: 0, p10: 1 };
  const mean = times.reduce((a, b) => a + b, 0) / times.length;
  const sd = Math.sqrt(times.reduce((a, b) => a + (b - mean) ** 2, 0) / times.length);
  const s = [...times].sort((a, b) => a - b);
  return { cv: mean > 0 ? sd / mean : 0, p10: mean > 0 ? s[Math.floor(s.length * 0.1)]! / mean : 1 };
}

/** 한 몸: 투자 4칸 × 권장 ★ 일반·강적·보스, 해방 전 몸·레스렉시온/만해 몸을 같은 판 수로 합침 (같은 시드 — 투자 칸끼리 짝 비교) */
export function measureEvoProfile(t: ProfileTarget, seeds: ProfileSeeds = P().seeds): ProfileMeasure {
  const star = recommendedDifficulty(t.tier - 1);
  const tr: Track = { front: 0, frontT: 0, back: 0, backT: 0, lib: 0, libT: 0, out: 0, outT: 0, tick: 0.05 };
  const cells = {} as Record<InvestId, Record<ContentId, CellStat>>;
  const spreads: { cv: number; p10: number }[] = [];
  for (const inv of INVESTS) {
    const acc = runContent(t, inv, star, seeds, tr);
    cells[inv] = { n: cellOf(acc.n), e: cellOf(acc.e), b: cellOf(acc.b) };
    spreads.push(spreadOf(acc.e.times));
  }
  const ps = (ticks: number) => (ticks > 0 ? ticks * tr.tick : 0);
  const dps = (d: number, ticks: number) => (ps(ticks) > 0 ? d / ps(ticks) : 0);
  return {
    target: t, star, cells,
    spread: { cv: spreads.reduce((a, s) => a + s.cv, 0) / spreads.length, p10: spreads.reduce((a, s) => a + s.p10, 0) / spreads.length },
    timeline: { front: dps(tr.front, tr.frontT), back: dps(tr.back, tr.backT) },
    lib: { in: tr.libT > 0 ? dps(tr.lib, tr.libT) : null, out: dps(tr.out, tr.outT) },
  };
}

const cellOf = (a: Acc): CellStat => ({ win: a.g ? a.w / a.g : 0, secs: a.w ? a.secs / a.w : 0, games: a.g });

/** 칸 값 = 승률 ÷ 처치 초 (초당 기대 처치 수에 비례). 한 판도 못 이기면 0 */
export const cellValue = (c: CellStat): number => (c.secs > 0 ? c.win / c.secs : 0);

// ── 분류 ──

/** 분류에 쓰는 측정 요약 (테스트가 직접 만들 수 있게 측정과 분리) */
export type ProfileInput = Pick<ProfileMeasure, 'target' | 'cells' | 'spread' | 'timeline' | 'lib'>;

export interface TierMedians {
  cell: Record<InvestId, Record<ContentId, number>>;
  cv: number; late: number; lib: number; loss: number; eliteWin: number; value: number;
}

const EPS = 1e-6;
const pc = (x: number) => (x * 100).toFixed(0);
const lg = (x: number): number => Math.log(Math.max(EPS, x));
const lateOf = (r: ProfileInput): number => (r.timeline.front > 0 ? r.timeline.back / r.timeline.front : 1);
const libOf = (r: ProfileInput): number | null => (r.lib.in !== null && r.lib.out > 0 ? r.lib.in / r.lib.out : null);
const lossOf = (r: ProfileInput): number => 1 - INVESTS.reduce((a, i) => a + (r.cells[i].e.win + r.cells[i].b.win) / 2, 0) / INVESTS.length;
const eliteWinOf = (r: ProfileInput): number => INVESTS.reduce((a, i) => a + r.cells[i].e.win, 0) / INVESTS.length;

/** 칸 값 ÷ 같은 단계 그 칸 중앙값 */
function rel(r: ProfileInput, m: Pick<TierMedians, 'cell'>, i: InvestId, c: ContentId): number {
  const med = m.cell[i][c];
  return med > 0 ? cellValue(r.cells[i][c]) / med : 0;
}

/** 가치 총량 = Σ 투자 가중 × 콘텐츠 가중 × 상대 칸 값 (중앙값 몸 ≈ 1) */
export function profileValue(r: ProfileInput, m: Pick<TierMedians, 'cell'>): number {
  const W = P().value;
  let v = 0;
  for (const i of INVESTS) for (const c of CONTENTS) v += (W.invest[i] ?? 0) * (W.content[c] ?? 0) * rel(r, m, i, c);
  return v;
}

/** 같은 단계 중앙값 (몸 목록 rs 는 한 단계) */
export function tierMedians(rs: readonly ProfileInput[]): TierMedians {
  const cell = {} as TierMedians['cell'];
  for (const i of INVESTS) cell[i] = { n: median(rs.map((r) => cellValue(r.cells[i].n))), e: median(rs.map((r) => cellValue(r.cells[i].e))), b: median(rs.map((r) => cellValue(r.cells[i].b))) };
  const libs = rs.map(libOf).filter((x): x is number => x !== null);
  const partial = { cell };
  return {
    cell, cv: median(rs.map((r) => r.spread.cv)), late: median(rs.map(lateOf)), lib: libs.length ? median(libs) : 1,
    loss: median(rs.map(lossOf)), eliteWin: median(rs.map(eliteWinOf)), value: median(rs.map((r) => profileValue(r, partial))),
  };
}

export interface CurveFeatures { lo: number; hi: number; ev: number; blk: number; syn: number; both: number }
export type Confidence = '높음' | '중간' | '낮음';
export interface ProfileVerdict {
  key: string;
  feat: CurveFeatures;
  /** sim = 원형마다 코사인 유사도 */
  curve: { id: string; conf: Confidence; sim: Record<string, number> };
  lean: { id: string | null; conf: Confidence | null; scores: Record<string, number> };
  value: number;
  /** 넓이(가치 총량) ÷ 같은 단계 중앙값 − 1 */
  valueDev: number;
  /** 바닥 미달 칸(승률 < floor, 예 '무투자 보스 0%') */
  floor: string[];
  /** 같은 단계에서 1등인 칸 수 (12칸 전부면 천장 위반) — classifyAll 이 채움 */
  topCells: number;
}

/** 곡선 특징 (같은 단계 중앙값 대비 log 비): 콘텐츠 가중 평균 상대 값 P[투자] 로 lo = log P[무투자], hi = log P[둘 다], ev·blk = 그 투자만 했을 때 오른 몫, syn = 둘 다 − ev − blk */
export function curveFeatures(r: ProfileInput, m: Pick<TierMedians, 'cell'>): CurveFeatures {
  const W = P().value.content;
  const pv = (i: InvestId) => CONTENTS.reduce((a, c) => a + (W[c] ?? 0) * rel(r, m, i, c), 0);
  const lo = lg(pv('none'));
  const hi = lg(pv('both'));
  const ev = lg(pv('ev')) - lo;
  const blk = lg(pv('blk')) - lo;
  const both = hi - lo;
  return { lo, hi, ev, blk, syn: both - ev - blk, both };
}

/** 성향 점수 (특징 ÷ 문턱, 1 이상이면 그 성향) */
export function leanScores(r: ProfileInput, m: TierMedians): Record<string, number> {
  const T = P().lean.thresholds;
  const R = (c: ContentId) => INVESTS.reduce((a, i) => a + rel(r, m, i, c), 0) / INVESTS.length;
  const Rn = R('n'), Re = R('e'), Rb = R('b');
  const late = lg(lateOf(r)) - lg(m.late);
  const lib = libOf(r);
  const f: Record<string, number> = {
    burst: (lg(r.spread.cv) - lg(m.cv)) * (eliteWinOf(r) > m.eliteWin + 1e-9 ? 0.5 : 1),
    elite: lg((Re + Rb) / 2) - lg(Rn),
    mob: lg(Rn) - lg(Rb),
    opener: -late,
    survive: (lg(m.loss + 0.02) - lg(lossOf(r) + 0.02)) * ((Rn + Re + Rb) / 3 > 1.05 ? 0.5 : 1),
    release: lib === null ? 0 : lg(lib) - lg(m.lib),
  };
  const out: Record<string, number> = {};
  for (const { id } of PROFILE_LEANS) out[id] = (f[id] ?? 0) / (T[id] ?? 1);
  return out;
}

/** 자동 분류: 곡선 = 방향이 가장 가까운 원형(특징 ÷ d 와 원형의 코사인 유사도), 성향 = 점수가 가장 큰 것(1 미만이면 없음). 확신도 규칙 = balance provisional.evoProfile.
 *  m = 모양 기준(같은 단계·같은 타입 중앙값), mv = 가치 총량 기준(같은 단계 중앙값) */
export function classifyProfile(r: ProfileInput, m: TierMedians, mv: TierMedians = m): ProfileVerdict {
  const C = P().curve;
  const feat = curveFeatures(r, m);
  const x = [feat.lo, feat.hi, feat.ev, feat.blk, feat.syn].map((v) => v / C.d);
  const norm = Math.hypot(...x);
  const sim: Record<string, number> = {};
  for (const { id } of PROFILE_CURVES) {
    const p = C.prototypes[id]!;
    const pv = [p.lo, p.hi, p.ev, p.blk, p.syn];
    const pn = Math.hypot(...pv);
    sim[id] = norm > 0 && pn > 0 ? x.reduce((a, v, i) => a + v * pv[i]!, 0) / (norm * pn) : 0;
  }
  const order = Object.keys(sim).sort((a, b) => sim[b]! - sim[a]!);
  const c1 = sim[order[0]!]!;
  const conf: Confidence = c1 >= C.confHigh.cos && norm >= C.confHigh.norm ? '높음' : c1 >= C.confMid.cos && norm >= C.confMid.norm ? '중간' : '낮음';
  const scores = leanScores(r, m);
  const best = Object.keys(scores).sort((a, b) => scores[b]! - scores[a]!)[0]!;
  const L = P().lean;
  const s = scores[best]!;
  const value = profileValue(r, mv);
  return {
    key: evoBalKey(r.target), feat, curve: { id: order[0]!, conf, sim },
    lean: s >= 1 ? { id: best, conf: s >= L.confHigh ? '높음' : s >= L.confMid ? '중간' : '낮음', scores } : { id: null, conf: null, scores },
    value, valueDev: mv.value > 0 ? value / mv.value - 1 : 0, floor: floorMisses(r), topCells: 0,
  };
}

/** 바닥(GDD v6.173 8-7 ③): 12칸 중 승률이 콘텐츠별 최저선 아래인 칸 */
export function floorMisses(r: ProfileInput): string[] {
  const F = P().floor;
  const out: string[] = [];
  for (const i of INVESTS) for (const c of CONTENTS) if (r.cells[i][c].win < (F[c] ?? 0) - 1e-9) out.push(`${INVEST_NAMES[i]} ${CONTENT_NAMES[c]} ${pc(r.cells[i][c].win)}%`);
  return out;
}

/** 12칸 점수표 (투자 4 × 일반·강적·보스, 같은 단계 칸별 중앙값 = 100) */
export function scoreTable(r: ProfileInput, m: Pick<TierMedians, 'cell'>): Record<InvestId, Record<ContentId, number>> {
  const out = {} as Record<InvestId, Record<ContentId, number>>;
  for (const i of INVESTS) out[i] = { n: rel(r, m, i, 'n') * 100, e: rel(r, m, i, 'e') * 100, b: rel(r, m, i, 'b') * 100 };
  return out;
}

/** 모양 기준 묶음 = 단계 + 타입 */
export const shapeGroupOf = (t: Pick<EvoBalTarget, 'tier' | 'category'>): string => `${t.tier}/${t.category}`;

/** 중앙값(단계별 = 가치 총량, 단계·타입별 = 모양) + 몸마다 분류 */
export function classifyAll(rs: readonly ProfileInput[]): { medians: Map<number, TierMedians>; shapeMedians: Map<string, TierMedians>; verdicts: ProfileVerdict[] } {
  const medians = new Map<number, TierMedians>();
  for (const tier of new Set(rs.map((r) => r.target.tier))) medians.set(tier, tierMedians(rs.filter((r) => r.target.tier === tier)));
  const shapeMedians = new Map<string, TierMedians>();
  for (const g of new Set(rs.map((r) => shapeGroupOf(r.target)))) shapeMedians.set(g, tierMedians(rs.filter((r) => shapeGroupOf(r.target) === g)));
  // 넓이(총점)도 같은 단계·같은 타입 중앙값 대비 (C.524): 칸마다 단계 전체 중앙값으로 나누면 특수 몸의 큰 블록 투자 이득이 '둘 다' 칸 중앙값을 끌어올려
  //  물리 몸이 '둘 다 < 노력치만'처럼 보였다(절대값은 마르티요 강적 초당 처치 노력치만 4.33 → 둘 다 5.40). 타입 차 자체는 typeGap 으로 따로 적는다(후반 보류 19-3)
  const verdicts = rs.map((r) => { const m = shapeMedians.get(shapeGroupOf(r.target))!; return classifyProfile(r, m, m); });
  // 천장: 같은 단계에서 칸마다 칸 값 1등(같은 값이면 모두 1등)을 센다
  for (const tier of medians.keys()) {
    const idx = rs.map((r, k) => (r.target.tier === tier ? k : -1)).filter((k) => k >= 0);
    for (const i of INVESTS) for (const c of CONTENTS) {
      const top = Math.max(...idx.map((k) => cellValue(rs[k]!.cells[i][c])));
      for (const k of idx) if (cellValue(rs[k]!.cells[i][c]) >= top - 1e-12) verdicts[k]!.topCells++;
    }
  }
  return { medians, shapeMedians, verdicts };
}

/** 목표 비교 가드 (balanceProfile 이 있는 몸만): 곡선 조건 · 목표 성향 점수 ≥ 1 · 가치 총량 같은 단계 중앙값 ±band. 실패 한 줄씩 */
export function judgeProfileGoal(goal: BalanceProfile, v: ProfileVerdict): string[] {
  const G0 = P().guard;
  const ov = P().guardByKey?.[v.key] ?? {}; // 칸별 기준 갱신 (C.603)
  const G = { ...G0, effort: { ...G0.effort, ...(ov.evMin !== undefined ? { evMin: ov.evMin } : {}), ...(ov.timedHiMin !== undefined ? { timedHiMin: ov.timedHiMin } : {}) } };
  const f = v.feat;
  const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
  const fails: string[] = [];
  const head = `진화체 모양: ${v.key} 목표 ${goal.curve ?? '곡선 미정'}${goal.lean ? `·${goal.lean}` : ''}`;
  if (goal.curve === 'flat' && !(f.lo >= G.flat.loMin && f.both <= G.flat.bothGainMax)) fails.push(`${head} — 평탄 곡선 조건(저점 ≥ +${pct(G.flat.loMin)} · 둘 다 이득 ≤ 중앙값) 밖: 저점 ${pct(f.lo)} · 둘 다 이득 ${pct(f.both)}`);
  if (goal.curve === 'effort' && !(f.ev >= G.effort.evMin && f.ev - f.blk >= G.effort.overBlk)) fails.push(`${head} — 노력 곡선 조건(노력치 이득 ≥ +${pct(G.effort.evMin)} · 블록 이득보다 큼) 밖: 노력치 ${pct(f.ev)} · 블록 ${pct(f.blk)}`);
  if (goal.timed !== undefined && !(f.hi >= G.effort.timedHiMin)) fails.push(`${head} — 시간 제한 능력 고점(둘 다 ≥ +${pct(G.effort.timedHiMin)}) 밖: 고점 ${pct(f.hi)}`);
  if (goal.curve === 'block' && !(f.blk >= G.block.blkMin && f.blk - f.ev >= G.block.overEv)) fails.push(`${head} — 블록 곡선 조건(블록 이득 ≥ +${pct(G.block.blkMin)} · 노력치 이득보다 큼) 밖: 블록 ${pct(f.blk)} · 노력치 ${pct(f.ev)}`);
  if (goal.curve === 'joint' && !(f.syn >= G.joint.synMin && f.both >= G.joint.bothGainMin)) fails.push(`${head} — 동반 곡선 조건(같이 키움 상승 ≥ +${pct(G.joint.synMin)} · 둘 다 이득 ≥ +${pct(G.joint.bothGainMin)}) 밖: 상승 ${pct(f.syn)} · 둘 다 ${pct(f.both)}`);
  if (goal.curve === 'trait' && !(f.lo <= G.trait.loMax && f.hi <= G.trait.hiMax)) fails.push(`${head} — 특성 곡선 조건(저점·고점 ≤ ${pct(G.trait.loMax)}) 밖: 저점 ${pct(f.lo)} · 고점 ${pct(f.hi)}`);
  if (goal.lean !== null && !((v.lean.scores[goal.lean] ?? 0) >= 1)) fails.push(`${head} — 성향 점수 ${(v.lean.scores[goal.lean] ?? 0).toFixed(2)} < 1`);
  const V = P().value;
  const low = goal.curve === 'trait' ? V.traitLow : -V.band;
  if (v.valueDev < low - 1e-9 || v.valueDev > V.band + 1e-9) fails.push(`${head} — 넓이(총점) ${(v.valueDev >= 0 ? '+' : '') + pct(v.valueDev)} 가 같은 단계 중앙값 ${pct(low)} ~ +${pct(V.band)} 밖`);
  if (v.floor.length) fails.push(`${head} — 바닥(승률 최저선) 미달 칸: ${v.floor.join(', ')}`);
  if (v.topCells > P().ceiling.maxTopCells) fails.push(`${head} — 천장: 12칸 중 ${v.topCells}칸이 같은 단계 1등`);
  return fails;
}

/** 목표 미달로 남긴 몸 (C.524 → C.525 재조정 3회 규칙, docs/automation.md 4장) — 목표 모양 가드에서 벗어나도 경고만. 키 = 진화체 id/종족.
 *  C.525: 무투자·노력치만 칸에도 그 속성 공격 블록 1개(측정 고침) · 시간 제한 능력 = 노력 곡선·고점 ≥ +10%(GDD v6.178, balanceProfiles.json timed).
 *  C.528: 노력치 칸 = 요구 스탯 몰기(investFocus, GDD v6.181) — 시간 제한 몸 사유는 C.528 수치, 그 밖은 C.525 수치(사유 그대로) + 새로 미달 4(무랄라·콜리브리·반석·섬뢰각).
 *  C.530: 공속 몸 = 간격 0.6초까지(GDD v6.186) — 콜리브리·반석·섬뢰각 통과로 뺌(29 → 26), 라나·소로·나다 사유 C.530 수치
 *  C.625 (마스터AT 12-02 측정 정의 변경): 노력치만 칸 = 표준 빌드 블록 2개 · 몰기 스탯 = 능력 데이터(measureFocusOf) — 경고 63 → 53, 추파카브라·주홍장·반석 통과로 뺌(27 → 24). 아래 사유 숫자는 옛 측정 기준(그 패치 때 값) */
export const EVO_PROFILE_KNOWN: Readonly<Record<string, string>> = {
  't4:normal:mixed/hollow':
    '호로 에스칼레라(노력·시간 제한, 동반 → 노력 v6.178) — C.528 요구 스탯 블록속도 몰기: 노력치 4.2%·블록 10.3%·고점 −8%. 체인당 2%×(1+20 → 32 → 50 → 60×노력치)·지속 ×(1+3 → 4×노력치)로 노력치 이득 16%까지 올렸지만 고점(둘 다)이 −2%(버프가 혼합 몸 평타 몫에만 붙음) → C.527 값 — 3회',
  't4:water:physical/hollow':
    '호로 라나(노력·시간 제한, 특성 → 노력 v6.178) — C.530 공속 = 간격 0.6초까지(노력치 119): 노력치 −13%·넓이 −14%(C.528 −18%·−16%). 다 키우면 스택당 치명 +42%p × 6스택이 이미 치명 상한 100%p(C.527)에 닿아 기울기 ×20 → ×35 도 그대로 — 기울기로 못 올림 → C.527 값 — 1회(같은 사유)',
  't4:fire:physical/hollow':
    '호로 소로(노력·시간 제한, 사용자 예) — C.536 여우불 재설계(GDD v6.196 — 여우불 1개 이상 + 불 블록 = 개수 × 1개당 화상, 5개 이상 + 화상 = 센 화상): 노력치 +4.7%·고점 통과·넓이 +10%(옛 C.530 노력치 +3%·고점 +10% 미달). 개수 비례만(1개당 3%, 기울기 없음)은 무투자 몸도 여우불 2~3개라 노력치 −4.6% → 1개당 1%·기울기 ×7(+4.5%) → 0.5%·×18(+4.7%) — 3회. 0.6초 간격이면 여우불이 4~5개라 개수 차가 작아 노력치 이득이 15% 에 못 미침',
  't4:fire:mixed/hollow':
    '호로 브라사(노력·시간 제한, 블록 → 노력 v6.178) — C.528 블록속도 몰기: 노력치 2.3%·블록 5.3%. 열기(화상 3초)가 판당 몇 번이라 열기당 피해 ×(1+30 → 45×노력치)도 +1%p → C.527 값. 3초·10%p(사용자 확정) 그대로 — 1회(반응 없음)',
  't4:earth:mixed/hollow':
    '호로 토르투가(노력·생존·시간 제한, 평탄 → 노력 v6.178) — C.528 블록속도 몰기: 노력치 3.9%·블록 14.3%(생존 통과). 방어막이 블록 사용으로 생겨 블록 투자가 더 크게 늘림 — 반사 기울기 ×10 → ×16 → ×26(노력치 11%), 기본 40 → 20%·다 키운 값 유지(노력치 12%)로도 블록 이득 15% 를 못 넘음 → C.527 값 — 3회',
  't4:thunder:mixed/hollow':
    '호로 게파르도(노력·시간 제한, 평탄 → 노력 v6.178) — C.528 블록속도 몰기: 노력치 −8.9%·블록 10.8%. 낙뢰(2체인 2번 연달아)가 판당 드물어 간격 −% 기울기 ×2 → ×3·지속 ×1 → ×2 에도 그대로 → C.527 값 — 1회(반응 없음)',
  't4:thunder:mixed/shinigami':
    '사신 비전(노력·시간 제한, C.524 평탄 → 노력으로 되돌림) — C.528 블록속도 몰기: 노력치 −1.6%·넓이 +8%(저점 +13% = 뇌 혼합 몸). 간격 −0.1초가 거의 늘 켜져 있어 기울기 ×4 → ×6·지속 ×2 → ×3 에도 그대로 → C.527 값 — 1회(반응 없음)',
  't4:thunder:special/hollow':
    '호로 토르멘타(노력·시간 제한, 블록 → 노력 v6.178) — C.528 블록속도 몰기: 노력치 1.4%. 자기장(2체인 바로 뒤 3체인)이 그 속성 블록 체인으로 켜져 「노력치만」 칸(속성 블록 1개)엔 드묾 — 지속 피해 기울기 ×15 → ×22 에도 +1.7%p → C.527 값. 필드 5초(사용자 확정) 그대로 — 1회(반응 거의 없음)',
  't4:poison:special/hollow':
    '호로 비보라(노력·강적·시간 제한, 특성 → 노력 v6.178) — C.528 블록속도 몰기: 노력치 −4.1%. 독 스택이 블록 체인 수로 쌓여 「노력치만」 칸엔 맹독이 드묾 — 기울기 ×10 → ×16 에도 +1.4%p → C.527 값 — 1회(반응 거의 없음)',
  'h4:void/hollow':
    '호로 나다(노력·해방·시간 제한, 평탄 → 노력 v6.178) — C.530 공속 = 간격 0.6초까지: 노력치 −10%(해방 통과, C.528 −13%). 저점 +12% = 몸(소멸선 처형). 허무 버프 기울기 ×10 → ×16·지속 ×2 → ×3 = 노력치 −5%(목표 +15% 까지 멂) → C.527 값 — 1회',
  'h4:void/shinigami':
    '사신 공화(노력·잡몹·시간 제한, 특성 → 노력 v6.178) — 허무 스택은 원정 동안 쌓여(carry) 한 전투 측정에선 2개에 거의 못 닿아 능력이 0 — 측정 밖',
  't4:fire:special/shinigami':
    '사신 석양홍(노력·해방·시간 제한, 블록 → 노력 v6.178) — C.528 블록속도 몰기: 노력치 −2.8%. 석양 충전(화상 걸린 적에게 귀 블록)이 불·귀 블록으로 켜져 「노력치만」 칸엔 드묾 — 석양 기울기 ×6 → ×10 에도 +1.3%p → C.527 값 — 1회(반응 거의 없음)',
  't4:water:special/hollow':
    '호로 니에블라(블록·한방) — 블록 7.5%·한방 0.52. 2·3체인 치명 + 블록 투자 비례(×5 → ×30)로도 블록 이득 9~10%, 강적 시간 흔들림이 거의 안 늚 → C.524 값 — 3회',
  't4:water:special/shinigami':
    '사신 연우(블록·한방) — 블록 −0.4%·한방 0.13. 장마 3체인 치명 피해 블록 투자 비례를 ×15 까지 올려도 그대로 → C.524 값 — 3회 · C.621: 3체인 ×4.4 → ×3.2·치명·치명 피해 기울기 반 — 넓이 +24% → +19%',
  't4:water:mixed/hollow':
    '호로 바라쿠다(동반) — 상승 −4.5%. 다음 평타 치명 +(1·3·5회 사용자 확정)가 혼합 몸 평타 몫에만 붙어 ×20 비례도 그대로 → C.524 값 — 3회',
  't4:water:mixed/shinigami':
    '사신 백랑파(동반·한방) — 상승 −3.1%. 확정 횟수 2 → 3 도 그대로, 블록 치명 +·비례는 새 동작이라 안 씀 → C.524 값 — 3회',
  't4:fire:special/hollow':
    '호로 루시에르나가(블록·해방) — 블록 1.4%·해방 −0.31. 불빛 소모(3체인)가 판당 몇 번이라 위력 +×(1+40×블록)·화상 +6%p 도 블록 3% → C.524 값 — 3회',
  't4:fire:physical/shinigami':
    '사신 봉수대(동반) — 상승 5.1%·둘 다 7.5%. 무투자 칸에 불 블록이 생겨 폭렬 피해가 저점에도 붙음 — 봉화당 1~1.6%·불 블록당 ×(1+5~10×노력치×블록)도 상승 8%·넓이 +11~12% → 넓이 안 값(1.6%·×5) — 3회',
  't4:normal:special/shinigami':
    '사신 현음(블록) — 블록 1.6%. 4체인 이상이 드물어 사현 배율 ×1.4 → ×1.7 도 그대로(4·5체인 피해 블록 비례는 C.524 에서 새 동작이라 되돌림) → C.524 값 — 3회',
  't4:earth:special/shinigami':
    '사신 만리장(특성) — 저점 −2.2%. 무투자 칸에 흙 블록 1개가 생겨도 굳음 +피해·방어막을 줄여 봐도(×1.4 → ×1.05) 저점 그대로(저점 = 몸) → C.524 값 — 3회',
  't4:earth:mixed/shinigami':
    '사신 태산압정(평탄·선공) — 저점 4.9%·선공 −0.20. 방어막이 블록으로만 생겨 흙 추가 피해·방어막을 올려도 선공이 안 생김(전투 시작 n초 규칙은 새 동작이라 C.524 에서 되돌림) → C.524 값 — 3회',
  'h4:frenzy/shinigami':
    '사신 흑귀(평탄·해방) — 해방 통과, 저점 4.7%(문턱 5%). 게이지당 0.27 → 0.33% 면 저점 4.9%·둘 다 이득 +2.6%(블록 이득 +12% = 몸) → C.524 값 — 3회',
  'h4:hunter/shinigami':
    '사신 추성(평탄·강적 = 사용자 강제) — 저점 −1.0%·강적 0.36, 블록 이득 +14% = 몸(펫 블록). 시간 제한 능력 아님(표식 = 평타 횟수)이라 곡선 그대로, 펫 70%·표식 10 = 사용자 확정 — 2차 능력 때',
  't4:thunder:special/shinigami':
    '사신 운중뢰(노력·시간 제한) — C.641 넓이 +4%(안). 노력치 4.4%·고점 3.9%: 벽력 낙뢰(1→2→3체인 창)가 블록 체인 순서로 켜져 「노력치만」 칸(표준 블록 2개)엔 드묾 — 낙뢰 기울기 ×0.5 → ×3 에도 그대로 → 되돌림(토르멘타와 같은 사유) — 1회(반응 없음)',
  't4:poison:special/shinigami':
    '사신 칠보단혼사(노력·시간 제한) — C.641 넓이 −5%(안). 노력치 8.5%·고점 −10%: 칠보가 독 블록 체인 수로 쌓여 혼독(3초)이 「노력치만」 칸엔 드묾 — 혼독 기울기 ×0.5 → ×3 에도 그대로 → 되돌림(비보라와 같은 사유) — 1회(반응 없음)',
  'h4:fusion:water+earth/shinigami':
    '사신 이소(평탄) — C.641 넓이 −0%(안)·보스 승률 켬 59%/끔 47%. 저점 4.8%(문턱 5%) — 진흙 감속 3 → 3.5% 에도 그대로 → 되돌림 — 1회(경계)',
  'h4:fusion:fire+thunder/shinigami':
    '사신 벽력화륜(노력) — C.641 넓이 +8%(안). 섞인 체인만으로 +30%p(측정 진단) → 섞인 체인 피해 −30%·블록 생성 −30% 로 맞춤. 노력치 10%·블록 10%: 화상 1스택 몫 기울기 0 → ×4 = 노력치 13%·넓이 +10% 경계 → 되돌림 — 1회',
  'h4:restraint/shinigami':
    '사신 한매(평탄, 일반 공격 없음) — C.641 넓이 −6%(안, 마스터AU 결정 ④ 평타 0 인 채 측정). 저점 4%·둘 다 이득 −22%: 평타가 없어 노력치(공격·공속) 칸 이득이 없고 블록 몫만 — 몸 구조 — 0회(모양은 몸 몫)',
  'h4:awakened/shinigami':
    '사신 환혼(히든 각성형) — 넓이 +21% 는 목표(사용자 2026-12-03 "각성형 두 캐릭터가 존나 쎄야댐. 다른 히든형보다" — 실패형 계보 보상, 히든 최상위). C.641 측정: 히든 다음 순위 나다 +10%·벽력화륜 +8% — 히든 중 1위로 둠',
  'h4:stable/shinigami':
    '사신 정심(잡몹 = 사용자 강제, 해방 없음) — C.643 마스터AU 너프 ⑦ 명경 3체인 2번마다 12초 → 3체인마다 8초로 넓이 −15 → −12%(여전히 띠 밖 — 목표 미달 유지). C.641 넓이 −15%·무투자/블록만 보스 0%/6%(잡몹 성향 통과). 해방 없는 몸은 보스 칸이 0 근처(호로 프레네시 해방 없음 때와 같은 현상 — 해방 몫) — 「명경」(해방 효과) 연달아 2번 → 3체인 2번마다 · 6 → 12초 · 진단으로 늘 켬 + 피해 +50% 에도 보스 무투자 16% → 수치로 못 메움 — 3회',
  // ── C.643 호로 8종·실패형 2종·너프 (코딩376 — 3회 조정: 1회 출발값 → 2회 센테야·아르바·칼마·실패형·너프 → 3회 칼마 투자 큰 쪽 비례·반석) ──
  't4:earth:physical/shinigami':
    '사신 반석(블록·생존) — C.643 마스터AU 너프 ④(블록 투자 기울기 ×16 낮춤) 측정: 기준 측정 12칸 「둘 다」(노력치·블록 풀강)가 이미 강적 ×1.06(느림)·넓이 −9%라 ×12·×14 면 −17·−15% → 기울기 그대로 ×16. 그래도 넓이 −13%(실패형·호로 히든 물리 칸이 올라 물리 중앙값 상승 — 능력 수치 그대로) — 3회',
  't4:blood:physical/hollow':
    '호로 추파카브라(평탄·생존) — C.643 마스터AU 너프 ②: 고정 혈 블록 회복을 흡혈 전투 상한 안으로(적 ×10 보스 승률 100% → 63%) → 넓이 +9 → +2%·생존 성향 점수 0.32. 생존 몫을 빼는 것이 지시라 성향 미달 — 1회(지시)',
  'h4:fusion:water+earth/hollow':
    '호로 판타노(특성 — 측정 곡선) — C.643 넓이 −1%(안). 저점 −4%(문턱 −5%)·고점 −8%: 수비 자세 방어막(평타 피해 30%)이 무투자 몸에서도 켜져 저점이 문턱 근처 — 사용자 직접 안 수치(30%·40%)라 그대로 — 1회',
  'h4:fusion:fire+thunder/hollow':
    '호로 센테야(블록 — 측정 곡선) — C.643 넓이 +13 → +8%(반대 3체인 +50 → +25%·블록 피해 −10% — 받은 블록 2개가 몫의 대부분). 블록 이득 12%·노력치 14%: 받은 블록이 일반 공격 몫 없이 블록 체인만 늘려 노력·블록이 같이 오름 — 3회',
  'h4:fail/shinigami':
    '사신 둔도(실패형·노력 — 측정 곡선) — C.643 클리어 평균 맞춤(사용자 "둔도랑 아라포 클리어 평균값 맞춰서"): 넓이 −48 → +2%(±5% 안, 평타·블록 피해 +130%). 무투자·블록만 보스 0%·3% = 해방 없는 실패형 몸 바닥(정심과 같은 현상) — 3회',
  'h4:awakened/hollow':
    '호로 아르바(히든 각성형) — 넓이 +24% 는 목표(사용자 2026-12-03 "각성형 두 캐릭터가 존나 쎄야댐. 다른 히든형보다" — 실패형 계보 보상, 히든 최상위: 아르바 +24·환혼 +21, 다음 센테야 +8). 4번째 특수 공격 ×3 → ×4(+300%)·투자 큰 쪽 기울기 ×2 — 2회',
  'h4:frenzy/hollow':
    '호로 프레네시(평탄·해방) — C.643 해방 있음 복귀(사용자 12-03), 넓이 +5%(안). 해방 성향 0.61: 해방 게이지 +50%·레스렉시온 +체인 수×0.5초(최대 +6초) — 측정 전투가 짧아 연장 몫이 작음 — 1회',
  'h4:restraint/hollow':
    '호로 아유노(평탄) — C.643 넓이 −4%(안). 저점 −2%(문턱 +5%): 블록 → 강화 평타(체인 수×2번 +100%)가 블록이 있어야 켜져 무투자 칸이 낮음 — 1회',
  'h4:stable/hollow':
    '호로 칼마(노력·잡몹 = 강제 성향) — C.643 블록 피해 없음(사용자 직접 안)·블록 저절로 없음이라 출발값 넓이 −71% → 평타 피해 +30 → +200 → +330% × (1 + 투자율 큰 쪽) 로 −9%(안). 노력치 이득 −15%: 블록 투자(블록 피해 0)도 같이 키워야 띠 안이라 블록 칸이 오름 · 리스크 0 효과는 측정 리스크 50 에서 안 켜짐 — 3회',
  'h4:hunter/hollow':
    '호로 카사도르(평탄·강적 = 강제 성향) — C.643 펫 필수(펫이 노멀 블록 → 사냥꾼 블록), 넓이 +1%(안). 강적 성향 0.62: 펫 협공(사냥꾼 블록 피해 40%)이 일반·강적에 똑같이 붙어 강적 쪽만 오르지 않음(특성 강적·보스 +20% 그대로) — 1회',
  't4:earth:special/hollow':
    '호로 무랄라(노력·시간 제한) — C.528 블록속도 몰기: 곡선 통과(노력치 +30%), 고점 0.3%(C.527) → 방어막 기울기 ×6 → ×10 → ×14 로 고점 +14% 통과, 넓이 +13.4%(±10% 밖). 기본 방어막 절반·다 키운 값 유지(3회째)로도 저점이 그대로(+1%, 무투자 칸 방어막 이득이 작음) → ×14 — 3회 · C.621(진화체 밸런스 AI 재량 2차): 기울기 21.5 → 6 — 넓이 +42% → +16%, 노력 곡선 통과·고점 8.5%(4 면 넓이 +8% 지만 노력치 12.6% 로 곡선 미달 → 6)',
  // ── C.645 측정 누적 제거 (코딩379 — 기준만 갱신, 능력 수치 그대로) ──
  't4:normal:physical/hollow':
    '호로 마르티요(노력) — C.645 측정 누적 제거(해방 ×1.1 이 같은 params 로 도는 측정 판마다 쌓이던 버그 — 옛 보스 칸은 판마다 커진 몸으로 잼): 4단계 기준 몸(균일 97.5) ★4 보스 승률이 대부분 0% 로 내려 보스 칸 값이 흙·혈 몸(이기는 몸)만 남아 넓이가 갈라짐 — 능력 수치 그대로, 후반 보스 보정 보류(automation 3장). 넓이 −5 → −21%·무투자/블록만 보스 0%',
  't4:normal:physical/shinigami':
    '사신 백련(노력) — C.645 측정 누적 제거(해방 ×1.1 이 같은 params 로 도는 측정 판마다 쌓이던 버그 — 옛 보스 칸은 판마다 커진 몸으로 잼): 4단계 기준 몸(균일 97.5) ★4 보스 승률이 대부분 0% 로 내려 보스 칸 값이 흙·혈 몸(이기는 몸)만 남아 넓이가 갈라짐 — 능력 수치 그대로, 후반 보스 보정 보류(automation 3장). 넓이 +0 → −13%·무투자/블록만 보스 0%',
  't4:water:physical/shinigami':
    '사신 노도(노력·시간 제한) — C.645 측정 누적 제거(해방 ×1.1 이 같은 params 로 도는 측정 판마다 쌓이던 버그 — 옛 보스 칸은 판마다 커진 몸으로 잼): 4단계 기준 몸(균일 97.5) ★4 보스 승률이 대부분 0% 로 내려 보스 칸 값이 흙·혈 몸(이기는 몸)만 남아 넓이가 갈라짐 — 능력 수치 그대로, 후반 보스 보정 보류(automation 3장). 넓이 −0 → −11%·무투자 보스 2%·블록만 5%',
  't4:fire:mixed/shinigami':
    '사신 천일야장도(평탄) — C.645 측정 누적 제거(해방 ×1.1 이 같은 params 로 도는 측정 판마다 쌓이던 버그 — 옛 보스 칸은 판마다 커진 몸으로 잼): 4단계 기준 몸(균일 97.5) ★4 보스 승률이 대부분 0% 로 내려 보스 칸 값이 흙·혈 몸(이기는 몸)만 남아 넓이가 갈라짐 — 능력 수치 그대로, 후반 보스 보정 보류(automation 3장). 넓이 +10 → +3%(안)·저점 −7%·무투자/블록만 보스 0%·13%',
  't4:earth:physical/hollow':
    '호로 에스카라바호(노력·선공·시간 제한) — C.645 측정 누적 제거(해방 ×1.1 이 같은 params 로 도는 측정 판마다 쌓이던 버그 — 옛 보스 칸은 판마다 커진 몸으로 잼): 4단계 기준 몸(균일 97.5) ★4 보스 승률이 대부분 0% 로 내려 보스 칸 값이 흙·혈 몸(이기는 몸)만 남아 넓이가 갈라짐 — 능력 수치 그대로, 후반 보스 보정 보류(automation 3장). 넓이 −6 → +45%(보스 칸 1428 = 남이 0% 일 때 이김)·블록 이득 159%·고점 0.2%',
  't4:thunder:physical/hollow':
    '호로 콜리브리(노력) — C.645 측정 누적 제거(해방 ×1.1 이 같은 params 로 도는 측정 판마다 쌓이던 버그 — 옛 보스 칸은 판마다 커진 몸으로 잼): 4단계 기준 몸(균일 97.5) ★4 보스 승률이 대부분 0% 로 내려 보스 칸 값이 흙·혈 몸(이기는 몸)만 남아 넓이가 갈라짐 — 능력 수치 그대로, 후반 보스 보정 보류(automation 3장). 넓이 −9 → −29%·무투자/블록만 보스 0%',
  't4:thunder:physical/shinigami':
    '사신 섬뢰각(특성) — C.645 측정 누적 제거(해방 ×1.1 이 같은 params 로 도는 측정 판마다 쌓이던 버그 — 옛 보스 칸은 판마다 커진 몸으로 잼): 4단계 기준 몸(균일 97.5) ★4 보스 승률이 대부분 0% 로 내려 보스 칸 값이 흙·혈 몸(이기는 몸)만 남아 넓이가 갈라짐 — 능력 수치 그대로, 후반 보스 보정 보류(automation 3장). 넓이 −17 → −36%·무투자/블록만 보스 0%',
  't4:blood:physical/shinigami':
    '사신 주홍장(평탄·생존) — C.645 측정 누적 제거(해방 ×1.1 이 같은 params 로 도는 측정 판마다 쌓이던 버그 — 옛 보스 칸은 판마다 커진 몸으로 잼): 4단계 기준 몸(균일 97.5) ★4 보스 승률이 대부분 0% 로 내려 보스 칸 값이 흙·혈 몸(이기는 몸)만 남아 넓이가 갈라짐 — 능력 수치 그대로, 후반 보스 보정 보류(automation 3장). 넓이 +3 → +107%(보스 칸 2564 = 남이 0% 일 때 이김)',
  'h4:complete/hollow':
    '호로 아르코이리스(블록) — C.645 측정 누적 제거(해방 ×1.1 이 같은 params 로 도는 측정 판마다 쌓이던 버그 — 옛 보스 칸은 판마다 커진 몸으로 잼): 4단계 기준 몸(균일 97.5) ★4 보스 승률이 대부분 0% 로 내려 보스 칸 값이 흙·혈 몸(이기는 몸)만 남아 넓이가 갈라짐 — 능력 수치 그대로, 후반 보스 보정 보류(automation 3장). 넓이 −1 → −14%·블록 29%·노력치 46%·무투자/블록만 보스 0%·2%',
  'h4:complete/shinigami':
    '사신 만화경(평탄) — C.645 측정 누적 제거(해방 ×1.1 이 같은 params 로 도는 측정 판마다 쌓이던 버그 — 옛 보스 칸은 판마다 커진 몸으로 잼): 4단계 기준 몸(균일 97.5) ★4 보스 승률이 대부분 0% 로 내려 보스 칸 값이 흙·혈 몸(이기는 몸)만 남아 넓이가 갈라짐 — 능력 수치 그대로, 후반 보스 보정 보류(automation 3장). 넓이 −2 → −15%·저점 −21%·무투자/블록만 보스 0%·3%',
  'h4:fail/hollow':
    '호로 아라포(실패형·평탄) — C.645 측정 누적 제거(해방 ×1.1 이 같은 params 로 도는 측정 판마다 쌓이던 버그 — 옛 보스 칸은 판마다 커진 몸으로 잼): 4단계 기준 몸(균일 97.5) ★4 보스 승률이 대부분 0% 로 내려 보스 칸 값이 흙·혈 몸(이기는 몸)만 남아 넓이가 갈라짐 — 능력 수치 그대로, 후반 보스 보정 보류(automation 3장). 넓이 +1 → −17%·저점 −19%·무투자/블록만 보스 0%',
};

/** 목표 모양 가드를 경고로만 보는 까닭 (null = 실패로): 측정 제외(능력치 기반 — 균일 기준 몸에서 0) · 고유 능력 없는 몸(강제 성향만 — 2차 능력 때 맞춤) · 목표 미달 목록 */
export function profileGoalHeld(t: Pick<ProfileTarget, 'formId' | 'factionId' | 'exempt' | 'hasAbility'>, known: Readonly<Record<string, string>> = EVO_PROFILE_KNOWN): string | null {
  if (t.exempt) return `측정 제외 — ${t.exempt}`;
  if (!t.hasAbility) return '고유 능력 없음 — 2차 능력 때 맞춤';
  return known[evoBalKey(t)] ?? null;
}

/** 타입 차 (C.524 — 실제 규칙, 후반 보류 GDD 19-3): 같은 단계·같은 타입 중앙값 몸의 투자 칸 값(콘텐츠 가중) ÷ 같은 단계 중앙값. 특수 몸은 블록 투자 이득이 커서 '둘 다'가 높다 */
export function typeGap(cls: Pick<ReturnType<typeof classifyAll>, 'medians' | 'shapeMedians'>): { group: string; tier: number; category: string; invest: Record<InvestId, number>; value: number }[] {
  const W = P().value.content;
  const out: { group: string; tier: number; category: string; invest: Record<InvestId, number>; value: number }[] = [];
  for (const [group, sm] of cls.shapeMedians) {
    const [tierS, category] = group.split('/') as [string, string];
    const tm = cls.medians.get(Number(tierS));
    if (!tm) continue;
    const invest = {} as Record<InvestId, number>;
    for (const i of INVESTS) invest[i] = CONTENTS.reduce((a, c) => a + (W[c] ?? 0) * (tm.cell[i][c] > 0 ? sm.cell[i][c] / tm.cell[i][c] : 0), 0);
    const IW = P().value.invest;
    out.push({ group, tier: Number(tierS), category, invest, value: INVESTS.reduce((a, i) => a + (IW[i] ?? 0) * invest[i], 0) });
  }
  return out.sort((a, b) => a.group.localeCompare(b.group));
}

// ── 출력 (npm run balance 표 · docs/drafts 문서) ──

export const profileName = (t: Pick<EvoBalTarget, 'formId' | 'factionId'>): string => {
  const form = FORM_TABLE.find((f) => f.id === t.formId);
  return `${form ? formName(form, t.factionId) : t.formId}(${getFaction(t.factionId).name ?? t.factionId})`;
};
const CAT_NAMES: Record<string, string> = { physical: '물리', special: '특수', mixed: '혼합' };
const sg = (x: number) => `${x >= 0 ? '+' : ''}${(x * 100).toFixed(0)}%`;

/** 곡선별·성향별 몇 종 + 가치 총량 평균 (자동 추정 기준) */
export function profileDistribution(vs: readonly ProfileVerdict[]): { curves: { id: string; name: string; n: number; value: number }[]; leans: { id: string | null; name: string; n: number; value: number }[] } {
  const avg = (xs: ProfileVerdict[]) => (xs.length ? xs.reduce((a, v) => a + v.valueDev, 0) / xs.length : 0);
  return {
    curves: PROFILE_CURVES.map((c) => { const xs = vs.filter((v) => v.curve.id === c.id); return { id: c.id, name: c.name, n: xs.length, value: avg(xs) }; }),
    leans: [...PROFILE_LEANS.map((l) => ({ id: l.id as string | null, name: l.name })), { id: null, name: '성향 없음' }].map((l) => { const xs = vs.filter((v) => v.lean.id === l.id); return { ...l, n: xs.length, value: avg(xs) }; }),
  };
}

/** 몸 한 줄 (npm run balance 출력) */
export function profileLine(r: ProfileMeasure, v: ProfileVerdict, m: TierMedians): string {
  const cells = INVESTS.map((i) => CONTENTS.map((c) => pc(rel(r, m, i, c)).padStart(3)).join('/')).join('  ');
  return `  ${profileName(r.target).padEnd(16)} ${r.target.formId.padEnd(22)} ${(CAT_NAMES[r.target.category] ?? r.target.category).padEnd(2)} ${r.target.hasAbility ? '능' : '·'}  ${cells}   ${curveName(v.curve.id)}(${v.curve.conf}) · ${leanName(v.lean.id)}${v.lean.conf ? `(${v.lean.conf})` : ''}  넓이 ${sg(v.valueDev)}${Math.abs(v.valueDev) > P().value.band ? ' ◆' : ''}${v.floor.length ? ` 바닥 미달 ${v.floor.length}` : ''}${r.target.goal ? `  목표 ${r.target.goal.curve ?? '곡선 미정'}${r.target.goal.lean ? `·${r.target.goal.lean}` : ''}` : ''}`;
}

/** docs/drafts/evo-profile-*.md 전체 (규칙·12칸 점수표·넓이·바닥/천장·분포) — npm run balance -- --only=evoProfile --profile-md=경로 */
export function profileMarkdown(rows: readonly ProfileMeasure[], cls: ReturnType<typeof classifyAll>, date: string, balanceVersion: number): string {
  const E = P();
  const L: string[] = [];
  const vOf = (r: ProfileMeasure) => cls.verdicts.find((v) => v.key === evoBalKey(r.target))!;
  const nameOf = (key: string) => profileName(rows.find((x) => evoBalKey(x.target) === key)!.target);
  L.push(`# 진화체 모양 실측 (${PATCH_LABEL}, ${date}, BALANCE ${balanceVersion}, GDD 8-7)`, '');
  L.push('> **개발용 내부 표기** — 곡선·성향은 게임 화면·도감 등 플레이어에게 보이지 않는다(사용자 2026-11-23). 배정·조정 = 마스터.', '');
  L.push('- 사용자 원문(11-23): "노력치 작, 블록 작 안해도 강하지만, 작 해도 리턴이 낮은 경우(저점 높고 고점 낮음) / 노력치작 안하면 개약한데, 노력치작 하면 개쎄짐 / 블록작 안하면 개약한데 블록작 하면 개쎄짐 / 노력, 블록작 같이 해야 점점 강해짐 / 저점도 낮고 고점도 낮지만, 특성이 매력적이라서 가져가야함. / 클리어 확률 자체는 조금 낮지만, 운만 좋으면 훨씬 빠르게 클리어 가능 / 일반 모험은 잘 못하는데, 보스전, 강적 등에는 강함" · "지구전도 없애자. 생존성향이랑 겹치니까. 체인성향도 없애" · "ㅇㅇ 그렇게 하고"(맞추는 방식).');
  L.push('- 표기(GDD 8-7 v6.173) = 성장 곡선 5(평탄·노력·블록·동반·특성) × 전투 성향 6(한방·강적·잡몹·선공·생존·해방). 이 표는 **지금 몸의 측정된 모양**(자동 추정) — 목표는 `src/data/evolution/balanceProfiles.json`(1차 배정 마스터AS 11-23, `docs/drafts/evo-assign-1123.md`), 목표 대비 = 7절.');
  L.push('- 다시 뽑기: `npm run balance -- --only=evoProfile --profile-md=docs/drafts/evo-profile-1123.md` (약 75초). 측정 코드 `scripts/lib/evoProfile.ts`, 기준·문턱 `BALANCE.provisional.evoProfile`(전부 마스터AR provisional).', '');
  L.push('## 1. 재는 법');
  L.push(`- 몸: 4단계 진화체 ${rows.length}칸(진화체 ${new Set(rows.map((r) => r.target.formId)).size}종 × 종족 2, 고유 능력 있음 ${rows.filter((r) => r.target.hasAbility).length}칸). 기준 몸 = C.520 과 같음(4단계 기준 능력치 균일 97.5 · 리스크 50 · 해방 전 몸 + 레스렉시온/만해 몸 같은 판 수 · 고유 능력 켬).`);
  L.push(`- 투자 4칸: **무투자**(노력치 0 · 그 진화체 속성 공격 블록 ${E.invest.baseSkills}개(강화 0) — C.525, 블록으로 켜지는 능력도 켜지게) / **노력치만**(무투자 + 4단계 노력치 상한 합계 ${evCapsForEffort(3).total}을 타입별로 — 물리 공격·공속 35%씩, 특수 지능·블록속도 35%씩, 혼합 넷에 17.5%씩, 나머지 체력·방어·정신 10%씩. **C.528(GDD v6.181)**: 목표에 요구 스탯(investFocus)이 있는 몸은 그 능력치를 능력치 하나 상한 ${evCapsForEffort(3).perStat}까지 먼저 몰고 남은 ${evCapsForEffort(3).total - evCapsForEffort(3).perStat}을 위 비율(요구 스탯 몫 뺀 나머지)대로 — 배정표 = 7절 \'요구 스탯\' 열) / **블록만**(그 속성 공격 특성 2개 + 그 속성 강화 ${E.invest.enhance}단계 = 블록 위력 +50%) / **둘 다**.`);
  L.push(`- 콘텐츠 3: 권장 ★(★4) 일반 24종 × ${E.seeds.n}판 · 강적 24종 × ${E.seeds.e}판 · ★4 보스 2종 × ${E.seeds.b}판, 몸 2개(해방 전/해방) — 투자 칸마다 같은 시드(짝 비교). 사람형 봇.`);
  L.push('- 칸 값 = 승률 ÷ 처치 초(초당 기대 처치 수). **12칸 점수 = 같은 단계·같은 타입(물리·특수·혼합) 몸들의 그 칸 중앙값 대비 ×100** (C.524 — 단계 전체 중앙값이면 특수 몸의 큰 블록 투자 이득이 물리 몸 \'둘 다\'를 낮게 보이게 함. 타입 차 = 8절).');
  L.push('- 성향 지표: 한방 = 강적 처치 초 변동계수(투자 칸마다 낸 뒤 평균)·하위 10% 시간 ÷ 평균 · 선공 = 전투 앞 1/3 초당 피해 ÷ 뒤 1/3 · 해방 = 해방 중 초당 피해 ÷ 밖 · 생존 = 강적·보스 패배율 · 강적/잡몹 = 콘텐츠별 점수 비. (지구전·체인은 v6.173 에서 뺌)', '');
  L.push('## 2. 맞추는 방식 · 자동 분류 규칙 (provisional)');
  L.push(`- ① **넓이(총점)** = Σ 칸 무게 × 12칸 점수, 칸 무게 = 투자(무투자 ${E.value.invest.none}·노력치 ${E.value.invest.ev}·블록 ${E.value.invest.blk}·둘 다 ${E.value.invest.both}) × 콘텐츠(일반 ${E.value.content.n}·강적 ${E.value.content.e}·보스 ${E.value.content.b}). 같은 단계·같은 타입 중앙값 ±${E.value.band * 100}%(특성 곡선 ${E.value.traitLow * 100}%까지) — 밖 = ◆.`);
  L.push('- ② **모양**: 같은 단계·**같은 타입**(물리·특수·혼합) 중앙값 대비 — 몸 타입 차(물리 몸 = 전투 앞쪽이 셈, 특수 몸 = 블록이 쌓이는 뒤쪽이 셈)가 모양을 덮지 않게. 곡선 특징(log 비, 콘텐츠 가중): 저점 lo = 무투자, 고점 hi = 둘 다, 노력치 이득 ev = 노력치만 − 무투자, 블록 이득 blk = 블록만 − 무투자, 같이 키움 상승 syn = (둘 다 − 무투자) − ev − blk.');
  L.push(`- 곡선 = 특징 ÷ d(${E.curve.d})와 **방향(코사인 유사도)이 가장 가까운** 원형: ${PROFILE_CURVES.map((c) => { const p = E.curve.prototypes[c.id]!; return `${c.name}(lo ${p.lo}·hi ${p.hi}·ev ${p.ev}·blk ${p.blk}·syn ${p.syn})`; }).join(' · ')}. 확신도 높음 = 유사도 ≥ ${E.curve.confHigh.cos} 이고 중앙에서 ${E.curve.confHigh.norm}d 이상, 중간 = ${E.curve.confMid.cos}·${E.curve.confMid.norm}d, 나머지 낮음(같은 타입 중앙값 근처 — 곡선이 뚜렷하지 않음).`);
  L.push(`- 성향 = 점수(특징 ÷ 문턱)가 가장 큰 것, 1 미만이면 성향 없음. 문턱: ${PROFILE_LEANS.map((l) => `${l.name} ${E.lean.thresholds[l.id]}`).join(' · ')} (log 비). 한방은 강적 승률이 중앙값보다 높으면 ×0.5, 생존은 처치 속도가 중앙값 +5% 넘으면 ×0.5. 확신도 높음 ≥ ${E.lean.confHigh} · 중간 ≥ ${E.lean.confMid}.`);
  L.push(`- ③ **바닥** = 칸마다 승률 최저선(일반 ${pc(E.floor.n!)}% · 강적 ${pc(E.floor.e!)}% · 보스 ${pc(E.floor.b!)}%) · **천장** = 같은 단계에서 12칸 전부 1등 금지(1등 칸 ≤ ${E.ceiling.maxTopCells}).`);
  L.push(`- 목표 비교 가드(balanceProfile 이 있는 몸만, balance:check — 목표가 든 단계만 잼): 곡선 조건(평탄 = 저점 ≥ +${E.guard.flat.loMin * 100}% · 둘 다 이득 ≤ 중앙값 / 노력 = 노력치 이득 ≥ +${E.guard.effort.evMin * 100}% · 블록 이득 이상, 시간 제한 능력(timed, GDD v6.178)이면 고점 ≥ +${E.guard.effort.timedHiMin * 100}%도 / 블록 = 대칭 / 동반 = 상승 ≥ +${E.guard.joint.synMin * 100}% · 둘 다 이득 ≥ +${E.guard.joint.bothGainMin * 100}% / 특성 = 저점·고점 ≤ ${E.guard.trait.loMax * 100}%) · 목표 성향 점수 ≥ 1 · 넓이 · 바닥 · 천장. 곡선 null = 성향만 정한 몸. 목표가 비어 있는 몸은 C.520 중앙값 ±10%p 가드 그대로.`, '');
  const all = cls.verdicts;
  const d = profileDistribution(all);
  const ab = profileDistribution(all.filter((v) => rows.find((r) => evoBalKey(r.target) === v.key)!.target.hasAbility));
  L.push('## 3. 분포 (자동 추정)');
  L.push('| 성장 곡선 | 전체 54칸 | 고유 능력 35칸 | 넓이 평균(전체) |', '|---|---|---|---|');
  d.curves.forEach((c, i) => L.push(`| ${c.name} | ${c.n} | ${ab.curves[i]!.n} | ${sg(c.value)} |`));
  L.push('', '| 전투 성향 | 전체 54칸 | 고유 능력 35칸 | 넓이 평균(전체) |', '|---|---|---|---|');
  d.leans.forEach((l, i) => L.push(`| ${l.name} | ${l.n} | ${ab.leans[i]!.n} | ${sg(l.value)} |`));
  const cc = (c: Confidence) => all.filter((v) => v.curve.conf === c).length;
  L.push('', `- 곡선 확신도: 높음 ${cc('높음')} · 중간 ${cc('중간')} · 낮음 ${cc('낮음')}칸 (낮음 = 같은 타입 중앙값 근처라 곡선이 뚜렷하지 않음). 성향이 잡힌 몸 ${all.filter((v) => v.lean.id !== null).length}칸.`);
  const clear = all.filter((v) => v.curve.conf !== '낮음' || (v.lean.conf !== null && v.lean.conf !== '낮음'));
  L.push(`- 모양이 뚜렷한 몸(곡선 확신 중간 이상 또는 성향 확신 중간 이상, ${clear.length}칸): ${clear.map((v) => `${nameOf(v.key)} ${curveName(v.curve.id).replace(' 곡선', '')}(${v.curve.conf})${v.lean.id ? `·${leanName(v.lean.id).replace(' 성향', '')}(${v.lean.conf})` : ''}`).join(' / ')}`);
  L.push(`- 바닥 미달 ${all.filter((v) => v.floor.length).length}칸 · 천장(12칸 전부 1등) ${all.filter((v) => v.topCells > E.ceiling.maxTopCells).length}칸 · 넓이 ◆ ${all.filter((v) => v.valueDev > E.value.band || v.valueDev < -E.value.band).length}칸.`, '');
  L.push('## 4. 12칸 점수표 (같은 단계·같은 타입 중앙값 = 100) · 넓이 · 바닥/천장');
  L.push('| 진화체(종족) | id | 타입 | 고유 능력 | 무투자 일/강/보 | 노력치만 | 블록만 | 둘 다 | 넓이(총점) | 추정 곡선(확신) | 추정 성향(확신) | 바닥 미달 | 1등 칸 |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  const sorted = [...rows].sort((a, b) => a.target.factionId.localeCompare(b.target.factionId) || a.target.formId.localeCompare(b.target.formId));
  for (const r of sorted) {
    const v = vOf(r);
    const sc = scoreTable(r, cls.shapeMedians.get(shapeGroupOf(r.target))!);
    const cells = INVESTS.map((i) => CONTENTS.map((c) => sc[i][c].toFixed(0)).join('/'));
    const off = v.valueDev > E.value.band || v.valueDev < -E.value.band;
    L.push(`| ${profileName(r.target)} | ${r.target.formId} | ${CAT_NAMES[r.target.category] ?? r.target.category} | ${r.target.hasAbility ? (r.target.exempt ? '있음(측정 제외)' : '있음') : '없음'} | ${cells.join(' | ')} | ${(v.value * 100).toFixed(0)} (${sg(v.valueDev)})${off ? ' ◆' : ''} | ${curveName(v.curve.id)}(${v.curve.conf}) | ${leanName(v.lean.id)}${v.lean.conf ? `(${v.lean.conf})` : ''} | ${v.floor.length ? v.floor.join(', ') : '-'} | ${v.topCells} |`);
  }
  L.push('');
  L.push('## 5. 원값 (승률·초·성향 지표)');
  L.push('| 진화체(종족) | 강적 승률 무/노/블/둘 | 강적 초 무/노/블/둘 | 보스 승률 무/노/블/둘 | 일반 초 무/둘 | 한방 cv·하위10% | 앞÷뒤 피해 | 해방 중÷밖 | 곡선 특징 lo/hi/ev/blk/syn | 성향 점수 상위 2 |', '|---|---|---|---|---|---|---|---|---|---|');
  for (const r of sorted) {
    const v = vOf(r);
    const f = v.feat;
    const top = Object.entries(v.lean.scores).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([id, x]) => `${leanName(id).replace(' 성향', '')} ${x.toFixed(2)}`).join(' · ');
    const lib = libOf(r);
    L.push(`| ${profileName(r.target)} | ${INVESTS.map((i) => pc(r.cells[i].e.win)).join('/')} | ${INVESTS.map((i) => r.cells[i].e.secs.toFixed(1)).join('/')} | ${INVESTS.map((i) => pc(r.cells[i].b.win)).join('/')} | ${r.cells.none.n.secs.toFixed(1)}/${r.cells.both.n.secs.toFixed(1)} | ${r.spread.cv.toFixed(2)}·${r.spread.p10.toFixed(2)} | ${(1 / lateOf(r)).toFixed(2)} | ${lib === null ? '해방 없음' : lib.toFixed(2)} | ${[f.lo, f.hi, f.ev, f.blk, f.syn].map((x) => x.toFixed(2)).join('/')} | ${top} |`);
  }
  L.push('');
  const flagged = [...all].filter((v) => v.valueDev > E.value.band || v.valueDev < -E.value.band).sort((a, b) => Math.abs(b.valueDev) - Math.abs(a.valueDev));
  L.push(`## 6. 넓이 차가 큰 몸 (같은 단계·같은 타입 중앙값 ±${E.value.band * 100}% 밖, ${flagged.length}칸 — 특성 곡선 목표면 ${E.value.traitLow * 100}%까지 허용)`);
  for (const v of flagged) L.push(`- ${nameOf(v.key)} \`${v.key}\` ${sg(v.valueDev)} — ${curveName(v.curve.id)}·${leanName(v.lean.id)}`);
  L.push('');
  // 7. 목표 대비 (balanceProfiles.json 이 있는 몸)
  const goals = sorted.filter((r) => r.target.goal);
  const judged = goals.map((r) => ({ r, fails: judgeProfileGoal(r.target.goal!, vOf(r)), held: profileGoalHeld(r.target) }));
  L.push(`## 7. 목표 대비 (목표가 있는 ${goals.length}칸 — 통과 ${judged.filter((j) => j.fails.length === 0).length} · 미달 ${judged.filter((j) => j.fails.length > 0).length}, 그중 경고로 둔 칸 ${judged.filter((j) => j.fails.length > 0 && j.held).length})`);
  L.push('| 진화체(종족) | 목표 | 요구 스탯 | 추정 | 곡선 특징 lo/hi/ev/blk/syn/both | 목표 성향 점수 | 넓이 | 결과 |', '|---|---|---|---|---|---|---|---|');
  for (const { r, fails, held } of judged) {
    const v = vOf(r);
    const g = r.target.goal!;
    const f = v.feat;
    const why = fails.map((x) => x.replace(/^진화체 모양: \S+ 목표 \S+ — /, '')).join(' / ');
    L.push(`| ${profileName(r.target)} | ${g.curve ? curveName(g.curve) : '곡선 없음'}${g.lean ? `·${leanName(g.lean)}` : ''}${g.timed ? '⏱' : ''} | ${g.investFocus ? STAT_NAMES_KO[g.investFocus] : '-'} | ${curveName(v.curve.id)}·${leanName(v.lean.id)} | ${[f.lo, f.hi, f.ev, f.blk, f.syn, f.both].map((x) => x.toFixed(2)).join('/')} | ${g.lean ? (v.lean.scores[g.lean] ?? 0).toFixed(2) : '-'} | ${sg(v.valueDev)} | ${fails.length === 0 ? '통과' : `미달${held ? `(경고 — ${held.split(' — ')[0]})` : ''}: ${why}`} |`);
  }
  L.push('');
  L.push('## 8. 타입 차 (실제 규칙 — 후반 보류 GDD 19-3, 고치지 않음)');
  L.push('- 같은 단계·같은 타입 중앙값 몸의 투자 칸 값(콘텐츠 가중) ÷ 같은 단계 중앙값 ×100. 특수 몸은 블록이 피해 대부분이라 블록 투자(특성·강화)와 지능 노력치가 곱으로 붙고, 물리 몸은 평타가 대부분이라 블록 투자 이득이 작다.');
  L.push('| 단계/타입 | 무투자 | 노력치만 | 블록만 | 둘 다 | 넓이 |', '|---|---|---|---|---|---|');
  for (const g of typeGap(cls)) L.push(`| ${g.tier}단계 ${CAT_NAMES[g.category] ?? g.category} | ${(g.invest.none * 100).toFixed(0)} | ${(g.invest.ev * 100).toFixed(0)} | ${(g.invest.blk * 100).toFixed(0)} | ${(g.invest.both * 100).toFixed(0)} | ${(g.value * 100).toFixed(0)} |`);
  L.push('');
  return L.join('\n');
}
