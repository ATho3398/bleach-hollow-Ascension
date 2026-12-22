// 사다리 가드 측정 (레벨 디자인 v3 코딩 F, GDD 7-16 v6.445 — 기획D docs/drafts/level-design-1205.md ②·④·⑧장, 옛 측정 스크립트 scripts/level-ladder-1205.ts 를 balance 구간 'ladder' 로).
// 성장 사다리의 칸마다 대표 몸(사람형 봇) × 그 칸 권장 스테이지 노멀: 일반 처치 초·강적 승률·챕터 보스 승률. 적 세기 = 게임 식 그대로(바퀴 1 × 챕터 사냥터 × 스테이지 R·A).
// 대표 몸: 1~3단계 = 단계 기준 능력치 + 그 칸 노력치(공격 30·공속 20·지능 30·체력 20%) + 블록, 4단계 이후 = 진화체 모양 측정 몸(evoBodyParams) 타입마다 3몸.
// 환생 = 노력치 상한(3200 + 340 × 환생 1~5회) 만큼 노력치 · 붕옥 = 붕옥 데미지(hogyokuDamage, 강마다 +1%) · 초월자 = 초월자마다 전 능력치 +2%(999 위로도).
import { BALANCE } from '../../src/config/balance';
import { BOSSES } from '../../src/data/bosses';
import { ENEMIES, scaleEnemy } from '../../src/data/enemies';
import { FORM_TABLE } from '../../src/data/evolution';
import { chapterOfStage } from '../../src/data/adventure';
import { groundBossId } from '../../src/data/bosses';
import type { EnemyDef, StatId } from '../../src/data/schema';
import { addEnhance, buildCombatParams, gainTrait, isBasicBlockTrait, newBuild } from '../../src/engine/absorb';
import { createCombat, elapsedSeconds, liberationStartGaugeOf, playCombatHuman, uniformStats, withDuelRule, type CombatParams } from '../../src/engine/combat';
import type { RankHolderDef } from '../../src/data/ranks';
import { duelRuleOfHolder } from '../../src/data/ranks/rules';
import { holderEnemy, holderRA } from '../../src/engine/rank';
import { abilityFor, applyEvolutionToParams, newEvolution, refStatOf, STAT_MAX, zeroStats, type EvolutionState } from '../../src/engine/evolution';
import { bossSetupFrom, bossSetupOf, chapterBossScaleOf, chapterEliteAttack } from '../../src/engine/expedition';
import { getBossRush } from '../../src/data/bossRush';
import { petAttackOf } from '../../src/engine/pet';
import { PETS } from '../../src/data/pets';
import { contentStageRA } from '../../src/engine/contentLevels';
import { stageEnemyScale } from '../../src/engine/difficulty';
import { chapterEnemyPool } from '../../src/engine/enemyPool';
import { pickFromPool } from '../../src/engine/enemyPool';
import { createRng } from '../../src/engine/rng';
import { getGround } from '../../src/data/grounds';
import { SPECIAL_ELEMENT_IDS } from '../../src/data/elements';
import { evoProfileTargets, type ProfileTarget } from './evoProfile';
import { evoBalSkills, EVO_BAL_NEUTRAL_ELEMENTS, evoBodyParams } from './evoUniqueBalance';

/** 사다리 칸 (대표 몸 — 마스터 추천안 provisional: '그 칸에 막 들어선 평균 몸') */
export interface Rung {
  id: string;
  name: string;
  /** 진화 단계 tierIndex (0 = 1단계) */
  tier: number;
  /** 노력치 총량 (환생 칸 = 상한까지) */
  ev: number;
  skills: number;
  enhance: number;
  ascended: boolean;
  pet: boolean;
  /** 붕옥 데미지 (0.75 = 75강 +75%) */
  hogyoku: number;
  /** 초월자 보유 수 (전 능력치 +2%씩, 999 위로도) */
  transcendents: number;
  /** 권장 스테이지 (노멀) — 일반·강적을 잰다 */
  stage: string;
  /** 챕터 보스 스테이지 (그 칸이 '이제 막' 잡는 보스, 없으면 null) */
  boss: string | null;
}

const RB = BALANCE.provisional.rebirth as { evCapPerRebirth: number; evCapRebirthMax: number };
const EV_MAX = (BALANCE.provisional.stats.evCapTotal as readonly number[])[3] ?? 3200;
const EV_REBIRTH = EV_MAX + RB.evCapPerRebirth * RB.evCapRebirthMax;

/** 사다리 칸이 싸우는 고정 세기 (C.958): 성장 한 칸의 체감을 재는 자라서 스토리 표를 다시 재도 안 움직인다(스토리 난이도 자체는 balance 'story' 구간). 1~3챕터 = C.906 R, 4챕터부터 = 다른 콘텐츠와 같은 고정표 */
const RUNG_R: Record<string, number> = { '1-3': 56, '1-4': 58, '2-3': 75, '2-7': 122, '3-1': 126, '3-10': 176 };
export const rungRA = (id: string): { R: number; A: number } => { const c = contentStageRA(id); return { R: RUNG_R[id] ?? c.R, A: c.A }; };

/** 사다리 칸 표 (레벨 디자인 v3 ④장 — 칸 → '이제 막' 스테이지) */
export const RUNGS: Rung[] = [
  // C.900 (GDD 6-8 v6.613 스토리 1~3챕터 난이도 계단): 1~3단계 칸의 대표 몸·권장 스테이지를 새 진행 곡선(scripts/c903-story-stairs.ts 이어 깨기 측정)에 맞춤 —
  //  1단계 = 1-3~1-4 를 깨는 몸(노력치 52 → 81, 옛 48 · 1-3/1-4 그대로) · 2단계 = 2-1~2-4(노력치 97 → 204 상한, 2-4 쯤 3단계가 됨 — 옛 2-7) · 3단계 = 2-5~3-1(노력치 233 → 324 상한 — 옛 3-7)
  { id: 'L1', name: '1단계', tier: 0, ev: 56, skills: 2, enhance: 0, ascended: false, pet: false, hogyoku: 0, transcendents: 0, stage: '1-3', boss: '1-4' },
  { id: 'L2', name: '2단계', tier: 1, ev: 150, skills: 2, enhance: 3, ascended: false, pet: false, hogyoku: 0, transcendents: 0, stage: '2-3', boss: null },
  { id: 'L3', name: '3단계', tier: 2, ev: 245, skills: 2, enhance: 8, ascended: false, pet: false, hogyoku: 0, transcendents: 0, stage: '3-1', boss: '2-7' },
  { id: 'L4', name: '갓 4단계', tier: 3, ev: 324, skills: 2, enhance: 12, ascended: false, pet: false, hogyoku: 0, transcendents: 0, stage: '3-10', boss: '3-10' },
  { id: 'L5', name: '해방(아란칼/만해)', tier: 3, ev: 800, skills: 2, enhance: 25, ascended: true, pet: false, hogyoku: 0, transcendents: 0, stage: '4-7', boss: '4-7' },
  { id: 'L6', name: '등급 하(노력치 1400)', tier: 3, ev: 1400, skills: 2, enhance: 40, ascended: true, pet: false, hogyoku: 0, transcendents: 0, stage: '5-6', boss: '5-6' },
  { id: 'L7', name: '등급 중(2000)', tier: 3, ev: 2000, skills: 2, enhance: 60, ascended: true, pet: false, hogyoku: 0, transcendents: 0, stage: '6-5', boss: '6-5' },
  { id: 'L8', name: '등급 상(2600)', tier: 3, ev: 2600, skills: 2, enhance: 80, ascended: true, pet: false, hogyoku: 0, transcendents: 0, stage: '7-5', boss: '7-5' },
  { id: 'L9', name: `노력치 최대(${EV_MAX})`, tier: 3, ev: EV_MAX, skills: 2, enhance: 100, ascended: true, pet: true, hogyoku: 0, transcendents: 0, stage: '8-3', boss: null },
  { id: 'L10', name: `환생 ${RB.evCapRebirthMax}회(노력치 ${EV_REBIRTH})`, tier: 3, ev: EV_REBIRTH, skills: 2, enhance: 100, ascended: true, pet: true, hogyoku: 0, transcendents: 0, stage: '8-6', boss: null },
  { id: 'L11', name: '붕옥 75강(+75%)', tier: 3, ev: EV_REBIRTH, skills: 2, enhance: 100, ascended: true, pet: true, hogyoku: 0.75, transcendents: 0, stage: '8-8', boss: null },
  { id: 'L12', name: '붕옥 150강(+150%)', tier: 3, ev: EV_REBIRTH, skills: 2, enhance: 100, ascended: true, pet: true, hogyoku: 1.5, transcendents: 0, stage: '8-10', boss: null },
  { id: 'L13', name: '초월자 6', tier: 3, ev: EV_REBIRTH, skills: 2, enhance: 100, ascended: true, pet: true, hogyoku: 1.5, transcendents: 6, stage: '8-12', boss: '8-12' },
];

/** 노력치 E 배분: 1~3단계 = 공격 30·공속 20·지능 30·체력 20%. 4단계 = 공속은 능력치 360(평타 0.5초)까지, 나머지 공격 35·지능 35·체력 30%(능력치 하나 999−기준까지), 넘친 몫 방어 → 정신력 */
const ASPD_CAP_STAT = 360;
export function evAlloc(tier: number, E: number): Partial<Record<StatId, number>> {
  if (tier < 3) return { atk: Math.round(E * 0.3), aspd: Math.round(E * 0.2), int: Math.round(E * 0.3), hp: Math.round(E * 0.2) };
  const base = refStatOf(3);
  const room = Math.floor(STAT_MAX - base);
  const out: Partial<Record<StatId, number>> = {};
  let left = E;
  const aspd = Math.min(Math.round(E * 0.3), Math.max(0, Math.round(ASPD_CAP_STAT - base)), left); out.aspd = aspd; left -= aspd;
  const rest = left;
  for (const [k, w] of [['atk', 0.35], ['int', 0.35], ['hp', 0.3]] as const) { const v = Math.min(room, Math.floor(rest * w)); out[k] = v; left -= v; }
  for (const k of ['def', 'spr'] as const) { const v = Math.min(room, left); out[k] = v; left -= v; }
  return out;
}

export interface LadderBody { label: string; factionId: string; params: (R: number) => Partial<CombatParams> }

const TBONUS = (BALANCE.provisional.hogyoku as { perTranscendentBonus: number }).perTranscendentBonus;

function finish(params: Partial<CombatParams>, r: Rung, R: number): Partial<CombatParams> {
  if (r.transcendents > 0) for (const k of Object.keys(params.playerStats!) as StatId[]) params.playerStats![k] = params.playerStats![k] * (1 + TBONUS * r.transcendents);
  if (r.hogyoku > 0) params.hogyokuDamage = r.hogyoku;
  if (r.pet && PETS[0] && !params.petAttack) params.petAttack = petAttackOf({ id: PETS[0].id, level: 10 });
  params.refStat = R;
  return params;
}

function lowBody(r: Rung, factionId: string, element: string, category: string): LadderBody {
  return {
    label: `${factionId}/${element}/${category}`, factionId,
    params: (R) => {
      const b = newBuild();
      for (const id of evoBalSkills({ factionId, category, element }).slice(0, r.skills)) if (!gainTrait(b, id).ok && isBasicBlockTrait(id)) addEnhance(b, 'normal');
      if (r.enhance > 0) for (const el of new Set(element === 'normal' ? EVO_BAL_NEUTRAL_ELEMENTS : [element])) for (let i = 0; i < r.enhance; i++) addEnhance(b, el);
      const params = buildCombatParams(b, factionId);
      const formId = r.tier === 0 ? null : r.tier === 1 ? 't2:base' : `t3:${element}`;
      const form = formId ? FORM_TABLE.find((f) => f.id === formId) : undefined;
      const hist = r.tier === 0 ? [] : r.tier === 1 ? ['t2:base'] : ['t2:base', formId!];
      const evo: EvolutionState = { ...newEvolution(), tierIndex: r.tier, formId: form ? formId : null, formHistory: hist, ability: form ? abilityFor(zeroStats(), form) : null };
      applyEvolutionToParams(params, evo, factionId);
      params.playerStats = uniformStats(refStatOf(r.tier));
      for (const [k, v] of Object.entries(evAlloc(r.tier, r.ev)) as [StatId, number][]) params.playerStats[k] = Math.min(STAT_MAX, params.playerStats[k] + v);
      params.liberationStartGauge = liberationStartGaugeOf();
      params.riskStart = 30;
      return finish(params, r, R);
    },
  };
}

function highBody(r: Rung, t: ProfileTarget): LadderBody {
  return {
    label: `${t.factionId}/${t.formId}`, factionId: t.factionId,
    params: (R) => finish(evoBodyParams(t, true, r.ascended, 4, { skills: r.skills, enhance: r.enhance, ev: evAlloc(3, r.ev) }), r, R),
  };
}

const bodyCache = new Map<string, LadderBody[]>();
/** 칸의 대표 몸들: 1~3단계 = 두 종족 × 타입 3 (3단계는 불·물·흙 돌려 가며), 4단계 = 진화체 모양 측정 몸 중 타입마다 3몸(두 종족 섞어) */
export function rungBodies(r: Rung): LadderBody[] {
  const hit = bodyCache.get(r.id);
  if (hit) return hit;
  let out: LadderBody[];
  if (r.tier < 3) {
    out = [];
    const els = r.tier < 2 ? ['normal'] : ['fire', 'water', 'earth'];
    for (const f of ['hollow', 'shinigami']) for (const c of ['physical', 'special', 'mixed']) out.push(lowBody(r, f, els[out.length % els.length]!, c));
  } else {
    const all = evoProfileTargets().filter((t) => !t.formId.includes('fail'));
    const pick: ProfileTarget[] = [];
    for (const c of ['physical', 'special', 'mixed']) {
      const mine = all.filter((t) => t.category === c);
      const step = Math.max(1, Math.floor(mine.length / 3));
      for (let i = 0; i < 3 && i * step < mine.length; i++) pick.push(mine[i * step]!);
    }
    out = pick.map((t) => highBody(r, t));
  }
  bodyCache.set(r.id, out);
  return out;
}

const POOL = ENEMIES.filter((e) => !e.testOnly);
const NORMALS = POOL.filter((e) => e.class === 'normal');
const ELITES = POOL.filter((e) => e.class === 'elite');

export interface LadderCell { g: number; w: number; secs: number }
export const cellWin = (c: LadderCell): number => (c.g ? c.w / c.g : 0);
export const cellSecs = (c: LadderCell): number => (c.w ? c.secs / c.w : 0);
const newCell = (): LadderCell => ({ g: 0, w: 0, secs: 0 });
function fight(c: LadderCell, seed: number, enemy: EnemyDef, params: Partial<CombatParams>, boss?: string): void {
  const rush = boss ? getBossRush(boss) : undefined; // 보스전 보스(br-…)는 data/bossRush
  const s = playCombatHuman(createCombat(seed, { enemy, params: { ...params }, ...(boss ? { boss: rush ? bossSetupFrom(rush) : bossSetupOf(boss) } : {}) }));
  c.g++;
  if (s.status === 'won') { c.w++; c.secs += elapsedSeconds(s); }
}

export interface LadderSeeds { n: number; e: number; eSeeds: number; b: number }
export const LADDER_SEEDS: LadderSeeds = { n: 10, e: 8, eSeeds: 2, b: 4 };

/** 스테이지 적 배율 (게임 식: 바퀴 1 × 챕터 사냥터 × 스테이지 R·A — 노멀) */
function stageScale(stageId: string, cls: 'normal' | 'elite' | 'boss'): { hp: number; attack: number } {
  const g = getGround(chapterOfStage(stageId)!.groundId).strength, ra = rungRA(stageId);
  const d = stageEnemyScale(ra.R, ra.A, cls);
  return { hp: g.hp * d.hp, attack: g.attack * d.attack * (cls === 'elite' ? chapterEliteAttack(stageId, 'normal') : 1) };
}

/** 그 스테이지에서 잴 적 목록: 챕터 적 풀 표(C.712 adventure.chapterPools — 4~8챕터)가 있으면 그 가중치로 n 마리 뽑음(시드 고정, 혈·독·허무는 special 이 있을 때만), 없으면(1~3챕터) 공유 표 앞에서 n 마리 */
function stageFoes(stageId: string, cls: 'normal' | 'elite', n: number): EnemyDef[] {
  const ch = chapterOfStage(stageId)!;
  const CP = BALANCE.provisional.adventure.chapterPools[ch.no];
  if (!CP) return (cls === 'normal' ? NORMALS : ELITES).slice(0, n);
  const g = getGround(ch.groundId);
  const ground = ch.elements ? { ...g, elements: [...ch.elements] } : g;
  const pool = chapterEnemyPool(cls, CP, ground).filter((p) => CP.special !== undefined || !SPECIAL_ELEMENT_IDS.includes(p.enemy.element));
  const rng = createRng(ch.no * 7919 + (cls === 'elite' ? 13 : 7));
  return Array.from({ length: n }, () => pickFromPool(rng, pool));
}

/** 몸들 × 스테이지 하나(노멀): 일반·강적, boss 스테이지가 있으면 챕터 보스(장 보스 × chapterBossScale) */
export function measureStage(bodies: LadderBody[], stageId: string, bossStage: string | null, seeds: LadderSeeds = LADDER_SEEDS): { n: LadderCell; e: LadderCell; b: LadderCell | null } {
  const out = { n: newCell(), e: newCell(), b: bossStage ? newCell() : null };
  const R = rungRA(stageId).R;
  const ns = stageScale(stageId, 'normal'), es = stageScale(stageId, 'elite');
  bodies.forEach((body, bi) => {
    const p = body.params(R);
    stageFoes(stageId, 'normal', seeds.n).forEach((e, i) => fight(out.n, 1000 + bi * 97 + i * 13, scaleEnemy(e, ns), p));
    stageFoes(stageId, 'elite', seeds.e).forEach((e, i) => { for (let k = 0; k < seeds.eSeeds; k++) fight(out.e, 2000 + bi * 97 + i * 13 + k, scaleEnemy(e, es), p); });
    if (bossStage && out.b) {
      const ch = chapterOfStage(bossStage)!;
      const bossId = groundBossId(body.factionId, ch.groundId);
      const boss = bossId ? BOSSES.find((x) => x.id === bossId) : undefined;
      if (boss) {
        const bs = stageScale(bossStage, 'boss');
        const k = chapterBossScaleOf(bossStage, 'normal');
        const pb = body.params(rungRA(bossStage).R);
        for (let s = 0; s < seeds.b; s++) fight(out.b, 3000 + bi * 97 + s * 31, scaleEnemy(boss.enemy, { hp: bs.hp * k, attack: bs.attack * k }), pb, boss.id);
      }
    }
  });
  return out;
}

/** 몸들 × 적 하나(이미 배율을 입힌 적) × 시드 n: 승률·처치 초 (탑·요일던전·보스전·번호 쟁탈전 참고 줄) */
export function measureFoe(bodies: LadderBody[], R: number, enemy: EnemyDef, seeds: number, seedBase: number, boss?: string, startHp = 1): LadderCell {
  const c = newCell();
  bodies.forEach((body, bi) => {
    const p = { ...body.params(R), playerStartHpFraction: startHp };
    for (let s = 0; s < seeds; s++) fight(c, seedBase + bi * 97 + s * 31, enemy, p, boss);
  });
  return c;
}

/** R 에 가장 가까운(로그) 권장 스테이지를 가진 칸 (4단계 이상만 고를 수 있게 from) */
export function rungForR(R: number, from = 0): Rung {
  let best = RUNGS[from]!;
  for (const r of RUNGS.slice(from)) if (Math.abs(Math.log(rungRA(r.stage).R / R)) < Math.abs(Math.log(rungRA(best.stage).R / R))) best = r;
  return best;
}

// ── 번호 쟁탈전 (GDD 11-2) ──
export interface HolderCell extends LadderCell { byBody: LadderCell[] }
/** 그 번호의 권장 칸: No.10 = 갓 4단계, No.1 = 등급 상, 나머지 = R 에 가장 가까운 4단계 칸(등급 상을 넘지 않게 — 1번보다 센 몸으로 재지 않는다) */
export function rungForHolder(h: RankHolderDef): Rung {
  const id = h.rank === 10 ? 'L4' : h.rank === 1 ? 'L8' : null;
  const top = RUNGS.findIndex((x) => x.id === 'L8');
  const near = rungForR(holderRA(h).R, 3);
  return id ? RUNGS.find((x) => x.id === id)! : RUNGS.indexOf(near) > top ? RUNGS[top]! : near;
}
/** 번호 보유자 한 명을 그 상대 규칙을 켜고 잰다. noRule = 규칙 끔(비교용), scale = 번호별 배율(rankHp·rankAttack) 대신 써 볼 값,
 *  rung = 다른 칸 몸으로, item = 회복 소모품을 든 몸(규칙이 막으면 못 씀) */
export function measureHolder(h: RankHolderDef, seeds: number, seedBase: number, o: { noRule?: boolean; scale?: { hp: number; attack: number }; rung?: string; item?: boolean } = {}): HolderCell {
  const R = holderRA(h).R;
  const rule = o.noRule ? null : duelRuleOfHolder(h.id);
  const K = BALANCE.provisional.adventure.content.rank;
  const enemy = o.scale ? scaleEnemy(holderEnemy(h), { hp: o.scale.hp / K.rankHp[h.rank - 1]!, attack: o.scale.attack / K.rankAttack[h.rank - 1]! }) : holderEnemy(h);
  const item = o.item ? { battleItem: { id: 'battle-potion', effect: 'heal' as const, fraction: 0.25 } } : {};
  const c: HolderCell = { ...newCell(), byBody: [] };
  rungBodies(o.rung ? RUNGS.find((x) => x.id === o.rung)! : rungForHolder(h)).forEach((body, bi) => {
    const b = newCell();
    const setup = withDuelRule({ enemy, params: { ...body.params(R), ...item } }, rule);
    for (let i = 0; i < seeds; i++) {
      const s = playCombatHuman(createCombat(seedBase + bi * 97 + i * 31, setup));
      b.g++;
      if (s.status === 'won') { b.w++; b.secs += elapsedSeconds(s); }
    }
    c.byBody.push(b);
    c.g += b.g; c.w += b.w; c.secs += b.secs;
  });
  return c;
}
