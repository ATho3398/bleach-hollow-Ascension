// C.712 측정 (GDD 6-7 챕터 적 풀, 마스터AW 2026-12-08): 4-1·6-1·8-1 노멀을 그 칸 권장 몸(갓 4단계·등급 중·노력치 최대)으로 — 일반·강적 승률·처치 초.
// 몸 만들기 = 레벨 디자인 v3 측정 스크립트(plan-level-design-1205 의 scripts/level-ladder-1205.ts) 그대로, 적 = 챕터 적 풀(chapterEnemyPool) 가중 뽑기, 세기 = stageScaleFor.
// 실행: npx vite-node scripts/c712-chapter-ladder.ts [-- --n=40]
import { BALANCE } from '../src/config/balance';
import { BOSSES } from '../src/data/bosses';
import { ENEMIES, scaleEnemy } from '../src/data/enemies';
import { FORM_TABLE } from '../src/data/evolution';
import { getGround } from '../src/data/grounds';
import type { EnemyDef, StatId } from '../src/data/schema';
import { addEnhance, buildCombatParams, gainTrait, isBasicBlockTrait, newBuild } from '../src/engine/absorb';
import { createCombat, elapsedSeconds, liberationStartGaugeOf, playCombatHuman, uniformStats, type CombatParams } from '../src/engine/combat';
import { peakRefStat } from '../src/engine/difficulty';
import { abilityFor, applyEvolutionToParams, newEvolution, refStatOf, STAT_MAX, zeroStats, type EvolutionState } from '../src/engine/evolution';
import { bossSetupOf } from '../src/engine/expedition';
import { petAttackOf } from '../src/engine/pet';
import { PETS } from '../src/data/pets';
import { evoProfileTargets, type ProfileTarget } from './lib/evoProfile';
import { mazeBossesOf } from './lib/peakDifficulty';
import { evoBalSkills, EVO_BAL_NEUTRAL_ELEMENTS, evoBodyParams } from './lib/evoUniqueBalance';

import { getChapter, getStage } from '../src/data/adventure';
import { stageRA, stageScaleFor } from '../src/engine/difficulty';
import { chapterEnemyPool, pickFromPool, type PoolEntry } from '../src/engine/enemyPool';
import { createRng } from '../src/engine/rng';
interface Rung { id: string; name: string; tier: number; ev: number; skills: number; enhance: number; ascended: boolean; pet: boolean; statMul: number; note?: string }
// 대표 몸 (마스터 추천안 provisional — '그 칸에 막 들어선 평균 몸'): 노력치 = 그 칸에서 평균적으로 모았을 양
const RUNGS: Rung[] = [
  { id: 'L4', name: '4단계(갓)', tier: 3, ev: 324, skills: 2, enhance: 12, ascended: false, pet: false, statMul: 1 },
  { id: 'L7', name: '등급 6~3번', tier: 3, ev: 2000, skills: 2, enhance: 60, ascended: true, pet: false, statMul: 1 },
  { id: 'L9', name: '노력치 최대', tier: 3, ev: 3200, skills: 2, enhance: 100, ascended: true, pet: false, statMul: 1 },
];

/** 노력치 E 배분: 1~3단계 = 공격 30·공속 20·지능 30·체력 20%(능력치 하나 0.7 상한 안).
 *  4단계 = C.646(GDD 8-1 v6.373) 뒤 '똑똑한 배분': 공속은 능력치만의 끝(약 360 → 평타 0.5초)까지만, 나머지 = 공격 35·지능 35·체력 30%(능력치 하나 999−종족값까지), 넘친 몫 방어 */
const ASPD_CAP_STAT = 360;
function evAlloc(tier: number, E: number): Partial<Record<StatId, number>> {
  if (tier < 3) return { atk: Math.round(E * 0.3), aspd: Math.round(E * 0.2), int: Math.round(E * 0.3), hp: Math.round(E * 0.2) };
  const base = refStatOf(3);
  const room = Math.floor(STAT_MAX - base);
  const out: Partial<Record<StatId, number>> = {};
  let left = E;
  const aspd = Math.min(Math.round(E * 0.3), Math.max(0, Math.round(ASPD_CAP_STAT - base)), left); out.aspd = aspd; left -= aspd;
  const rest = left;
  for (const [k, w] of [['atk', 0.35], ['int', 0.35], ['hp', 0.3]] as const) { const v = Math.min(room, Math.floor(rest * w)); out[k] = v; left -= v; }
  out.def = Math.min(room, left);
  return out;
}

interface Body { label: string; category: string; factionId: string; params: (R: number) => Partial<CombatParams>; bossFaction: string }

function lowBody(r: Rung, factionId: string, element: string, category: string): Body {
  return {
    label: `${factionId}/${element}/${category}`, category, factionId, bossFaction: factionId,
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
      for (const [k, v] of Object.entries(evAlloc(r.tier, r.ev)) as [StatId, number][]) params.playerStats[k] = Math.min(STAT_MAX, (params.playerStats[k] + v) * r.statMul);
      params.liberationStartGauge = liberationStartGaugeOf();
      params.riskStart = 30;
      params.refStat = R;
      return params;
    },
  };
}

function highBody(r: Rung, t: ProfileTarget): Body {
  return {
    label: `${t.factionId}/${t.formId}`, category: t.category, factionId: t.factionId, bossFaction: t.factionId,
    params: (R) => {
      const params = evoBodyParams(t, true, r.ascended, 4, { skills: r.skills, enhance: r.enhance, ev: evAlloc(3, r.ev) });
      if (r.statMul !== 1) for (const k of Object.keys(params.playerStats!) as StatId[]) params.playerStats![k] = Math.min(STAT_MAX * r.statMul, params.playerStats![k] * r.statMul);
      if (r.pet && PETS[0] && !params.petAttack) params.petAttack = petAttackOf({ id: PETS[0].id, level: 10 });
      params.refStat = R;
      return params;
    },
  };
}

function bodiesOf(r: Rung): Body[] {
  if (r.tier < 3) {
    const out: Body[] = [];
    const els = r.tier < 2 ? ['normal'] : ['fire', 'water', 'earth'];
    for (const f of ['hollow', 'shinigami']) for (const c of ['physical', 'special', 'mixed']) out.push(lowBody(r, f, els[out.length % els.length]!, c));
    return out;
  }
  // 4단계: 진화체 모양 측정 몸 중 타입마다 3몸(두 종족 섞어, 고유 능력 있는 몸 먼저)
  const all = evoProfileTargets().filter((t) => !t.formId.includes('fail'));
  const pick: ProfileTarget[] = [];
  for (const c of ['physical', 'special', 'mixed']) {
    const mine = all.filter((t) => t.category === c);
    const step = Math.max(1, Math.floor(mine.length / 3));
    for (let i = 0; i < 3 && i * step < mine.length; i++) pick.push(mine[i * step]!);
  }
  return pick.map((t) => highBody(r, t));
}


const N = Number(/--n=(\d+)/.exec(process.argv.slice(2).join(' '))?.[1] ?? 40);
interface Cell { g: number; w: number; secs: number }
const cellNew = (): Cell => ({ g: 0, w: 0, secs: 0 });
function fight(c: Cell, seed: number, enemy: EnemyDef, params: Partial<CombatParams>) {
  const s = playCombatHuman(createCombat(seed, { enemy, params: { ...params } }));
  c.g++;
  if (s.status === 'won') { c.w++; c.secs += elapsedSeconds(s); }
}
/** 가중치대로 시드 고정 뽑기 */
function draw(pool: PoolEntry[], seed: number): EnemyDef {
  const rng = createRng(seed >>> 0);
  return pickFromPool(rng, pool);
}
const pct = (c: Cell) => (c.g ? Math.round((c.w / c.g) * 100) : 0);
const sec = (c: Cell) => (c.w ? (c.secs / c.w).toFixed(1) : '—');
console.log(`C.712 챕터 적 풀 측정 — 스테이지 노멀 × 권장 칸 몸(사람형 봇) · 일반·강적 각 몸마다 ${N}판(챕터 풀 가중 뽑기) · 목표(레벨 디자인 v3 ③장): 일반 12~18초 · 강적 승률 70~85%`);
for (const [stageId, rungId] of [['4-1', 'L4'], ['6-1', 'L7'], ['8-1', 'L9']] as const) {
  const r = RUNGS.find((x) => x.id === rungId)!;
  const ch = getStage(stageId)!.chapter;
  const CP = BALANCE.provisional.adventure.chapterPools[ch]!;
  const c = getChapter(ch)!;
  const g = getGround(c.groundId);
  const ground = { elements: c.elements ?? g.elements, elementWeight: g.elementWeight };
  const { R } = stageRA(stageId, 'normal');
  const np = chapterEnemyPool('normal', CP, ground), ep = chapterEnemyPool('elite', CP, ground);
  const n = cellNew(), e = cellNew();
  bodiesOf(r).forEach((body, bi) => {
    const p = body.params(R);
    for (let i = 0; i < N; i++) {
      const ne = draw(np, 7000 + bi * 1009 + i);
      fight(n, 1000 + bi * 97 + i, scaleEnemy(ne, stageScaleFor(stageId, 'normal', 'normal')), p);
      const ee = draw(ep, 9000 + bi * 1009 + i);
      fight(e, 2000 + bi * 97 + i, scaleEnemy(ee, stageScaleFor(stageId, 'normal', 'elite')), p);
    }
  });
  console.log(`${stageId} (R ${R} · A ${stageRA(stageId, 'normal').A}) · ${r.name} 몸 ${bodiesOf(r).length}개: 일반 승률 ${pct(n)}% · ${sec(n)}초 / 강적 승률 ${pct(e)}% · ${sec(e)}초`);
}
