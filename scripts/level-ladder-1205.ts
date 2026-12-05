// 레벨 디자인 측정 (기획D 2026-12-05, docs/drafts/level-design-1205.md) — 측정 전용, 게임 코드·수치는 바꾸지 않는다.
// 사용자 2026-12-05 "1단계, 2단계, 3단계, 4단계, 아란칼, 등급별, 1~4환생, 붕옥 10렙업 수준마다 깰 수 있는 던전이 싹싹 있어야돼"
//
// 하는 일: 성장 사다리의 칸(대표 몸)마다, '연속 난이도'(적 기준 능력치 R) 위에서 일반·강적·미로 보스의 승률·처치 초를 잰다.
//  - R ≤ 97.5(★4) = 지금 ★ 식 그대로(k = R ÷ 50, 체력 1 + (k−1)×hpGrowth, 공격 1 + (k−1)×attackGrowth)
//  - R > 97.5 = ★4 → ★5 '다 키운 몸'(peakRefStat) 사이를 로그 보간(체력·공격 배율 둘 다 — ★5 의 peak 보정 포함), 그 위는 같은 기울기로 연장
//  - 강적 입문 보정(eliteEase)은 ★ 사이를 로그 보간
// 대표 몸: 1~3단계 = 단계 기준 능력치 + 그 단계 노력치 상한 절반 + 표준 블록, 4단계 이후 = 진화체 모양 측정 몸(evoBodyParams) 중 타입별 3몸
// 실행: npx vite-node scripts/level-ladder-1205.ts [-- --quick] [-- --rungs=L1,L4]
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

const args = process.argv.slice(2).join(' ');
const QUICK = args.includes('--quick');
const ONLY = /--rungs=([\w,]+)/.exec(args)?.[1]?.split(',') ?? null;

const DX = BALANCE.provisional.difficulty as any;
const W = refStatOf(0); // 50
const R4 = refStatOf(3); // 97.5
const RP = peakRefStat(); // ≈ 554.6
const starScale = (k: number) => ({ hp: 1 + (k - 1) * DX.hpGrowth, attack: 1 + (k - 1) * DX.attackGrowth });
const S4 = starScale(R4 / W);
const SP0 = starScale(RP / W);
const SPn = { hp: SP0.hp * DX.peak.normal.hp, attack: SP0.attack * DX.peak.normal.attack };
const SPe = { hp: SP0.hp * DX.peak.elite.hp, attack: SP0.attack * DX.peak.elite.attack };

/** 연속 난이도: 적 기준 능력치 R → 일반/강적 체력·공격 배율 */
export function contScale(R: number, cls: 'normal' | 'elite' | 'boss'): { hp: number; attack: number } {
  if (R <= R4) {
    const s = starScale(R / W);
    if (cls !== 'elite') return s;
    // eliteEase ★1 0.7 · ★2 0.9 · ★3 1.15 · ★4 1 — ★ 사이 로그 보간
    const stars = [W, refStatOf(1), refStatOf(2), R4];
    const ease = [DX.eliteEase[1]?.hp ?? 1, DX.eliteEase[2]?.hp ?? 1, DX.eliteEase[3]?.hp ?? 1, 1];
    let e = 1;
    for (let i = 0; i < 3; i++) if (R >= stars[i]! && R <= stars[i + 1]!) { const u = Math.log(R / stars[i]!) / Math.log(stars[i + 1]! / stars[i]!); e = ease[i]! * Math.pow(ease[i + 1]! / ease[i]!, u); }
    if (R < W) e = ease[0]!;
    return { hp: s.hp * e, attack: s.attack * e };
  }
  const top = cls === 'elite' ? SPe : SPn;
  const u = Math.log(R / R4) / Math.log(RP / R4); // 0 = ★4, 1 = ★5 다 키운 몸, >1 연장
  return { hp: S4.hp * Math.pow(top.hp / S4.hp, u), attack: S4.attack * Math.pow(top.attack / S4.attack, u) };
}

interface Rung { id: string; name: string; tier: number; ev: number; skills: number; enhance: number; ascended: boolean; pet: boolean; statMul: number; note?: string }
// 대표 몸 (마스터 추천안 provisional — '그 칸에 막 들어선 평균 몸'): 노력치 = 그 칸에서 평균적으로 모았을 양
const RUNGS: Rung[] = [
  { id: 'L1', name: '1단계', tier: 0, ev: 48, skills: 1, enhance: 0, ascended: false, pet: false, statMul: 1 },
  { id: 'L2', name: '2단계', tier: 1, ev: 150, skills: 2, enhance: 3, ascended: false, pet: false, statMul: 1 },
  { id: 'L3', name: '3단계', tier: 2, ev: 260, skills: 2, enhance: 8, ascended: false, pet: false, statMul: 1 },
  { id: 'L4', name: '4단계(갓)', tier: 3, ev: 324, skills: 2, enhance: 12, ascended: false, pet: false, statMul: 1 },
  { id: 'L5', name: '아란칼/만해', tier: 3, ev: 800, skills: 2, enhance: 25, ascended: true, pet: false, statMul: 1 },
  { id: 'L6', name: '등급 10~7번', tier: 3, ev: 1400, skills: 2, enhance: 40, ascended: true, pet: false, statMul: 1 },
  { id: 'L7', name: '등급 6~3번', tier: 3, ev: 2000, skills: 2, enhance: 60, ascended: true, pet: false, statMul: 1 },
  { id: 'L8', name: '등급 2~1번', tier: 3, ev: 2600, skills: 2, enhance: 80, ascended: true, pet: false, statMul: 1 },
  { id: 'L9', name: '노력치 최대(★5 기준)', tier: 3, ev: 3200, skills: 2, enhance: 100, ascended: true, pet: false, statMul: 1 },
  { id: 'L10', name: '환생 1(펫)', tier: 3, ev: 3200, skills: 2, enhance: 100, ascended: true, pet: true, statMul: 1, note: '펫 공격 = 실측 · 특성 칸 +1 은 측정 밖' },
  { id: 'L11', name: '붕옥 반각성 끝(75강 +7.5%)', tier: 3, ev: 3200, skills: 2, enhance: 100, ascended: true, pet: true, statMul: 1.075 },
  { id: 'L12', name: '붕옥 완전(150강 +15%)', tier: 3, ev: 3200, skills: 2, enhance: 100, ascended: true, pet: true, statMul: 1.15 },
  // 환생 계승분(GDD 11-4: 1~3단계는 단계 상한과 따로 셈) — 4단계 노력치 3200 에서 환생할 때마다 계승 +320 (10%) 가정
  { id: 'B1a', name: '환생1 1단계(계승 320)', tier: 0, ev: 48 + 320, skills: 1, enhance: 0, ascended: false, pet: true, statMul: 1 },
  { id: 'B1c', name: '환생1 3단계(계승 320)', tier: 2, ev: 260 + 320, skills: 2, enhance: 8, ascended: false, pet: true, statMul: 1 },
  { id: 'B4a', name: '환생4 1단계(계승 1280)', tier: 0, ev: 48 + 1280, skills: 1, enhance: 0, ascended: false, pet: true, statMul: 1 },
  { id: 'B4c', name: '환생4 3단계(계승 1280)', tier: 2, ev: 260 + 1280, skills: 2, enhance: 8, ascended: false, pet: true, statMul: 1 },
  { id: 'L13', name: '초월자 6(+27%)', tier: 3, ev: 3200, skills: 2, enhance: 100, ascended: true, pet: true, statMul: 1.27 },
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

const POOL = ENEMIES.filter((e) => !e.testOnly);
const NORMALS = POOL.filter((e) => e.class === 'normal');
const ELITES = POOL.filter((e) => e.class === 'elite');
const BOSS_SCALE = BALANCE.provisional.maze.bossScale;

interface Cell { g: number; w: number; secs: number }
const cellNew = (): Cell => ({ g: 0, w: 0, secs: 0 });
function fight(c: Cell, seed: number, enemy: EnemyDef, params: Partial<CombatParams>, boss?: string) {
  const s = playCombatHuman(createCombat(seed, { enemy, params: { ...params }, ...(boss ? { boss: bossSetupOf(boss) } : {}) }));
  c.g++;
  if (s.status === 'won') { c.w++; c.secs += elapsedSeconds(s); }
}

/** 몸들 × R 하나: 일반·강적·미로 보스(장 보스 × bossScale) — 'story' 보스 = 장 보스 그대로(× 1/bossScale) */
function measure(bodies: Body[], R: number): { n: Cell; e: Cell; b: Cell; sb: Cell } {
  const out = { n: cellNew(), e: cellNew(), b: cellNew(), sb: cellNew() };
  const nN = QUICK ? 6 : NORMALS.length, nE = QUICK ? 4 : ELITES.length, bSeeds = QUICK ? 2 : 4;
  bodies.forEach((body, bi) => {
    const p = body.params(R);
    const ns = contScale(R, 'normal'), es = contScale(R, 'elite');
    NORMALS.slice(0, nN).forEach((e, i) => fight(out.n, 1000 + bi * 97 + i * 13, scaleEnemy(e, ns), p));
    ELITES.slice(0, nE).forEach((e, i) => { for (let k = 0; k < 2; k++) fight(out.e, 2000 + bi * 97 + i * 13 + k, scaleEnemy(e, es), p); });
    mazeBossesOf(body.bossFaction).forEach(({ bossId, groundId }, gi) => {
      const boss = BOSSES.find((x) => x.id === bossId)!;
      const g = getGround(groundId).strength;
      const base = scaleEnemy(boss.enemy, { hp: g.hp * ns.hp, attack: g.attack * ns.attack });
      for (let k = 0; k < bSeeds; k++) {
        fight(out.b, 3000 + bi * 97 + gi * 31 + k, scaleEnemy(base, { hp: BOSS_SCALE, attack: BOSS_SCALE }), p, bossId);
        if (k < bSeeds / 2) fight(out.sb, 4000 + bi * 97 + gi * 31 + k, base, p, bossId);
      }
    });
  });
  return out;
}

const pct = (c: Cell) => (c.g ? Math.round((c.w / c.g) * 100) : 0);
const sec = (c: Cell) => (c.w ? (c.secs / c.w).toFixed(1) : '—');

// R 격자: 40 부터 ×1.1 (★1 50 · ★2 62.5 · ★3 78.3 · ★4 97.5 · ★5 554.6 근처를 지남)
const GRID: number[] = [];
for (let R = 40; R <= 1500; R *= QUICK ? 1.21 : 1.1) GRID.push(Math.round(R * 10) / 10);

console.log(`레벨 디자인 측정 (기획D 12-05) — R = 적 기준 능력치(★1 ${W} · ★2 ${refStatOf(1)} · ★3 ${refStatOf(2).toFixed(1)} · ★4 ${R4} · ★5 ${RP.toFixed(1)})${QUICK ? ' [quick]' : ''}`);
console.log(`일반 ${NORMALS.length}종 · 강적 ${ELITES.length}종 · 미로 보스 = 장 보스 × ${BOSS_SCALE}, 스토리 보스 = 장 보스 그대로`);
const summary: string[] = [];
for (const r of RUNGS) {
  if (ONLY && !ONLY.includes(r.id)) continue;
  const bodies = bodiesOf(r);
  console.log(`\n## ${r.id} ${r.name} — 몸 ${bodies.length} (노력치 ${r.ev}, 블록 ${r.skills}개 강화 ${r.enhance}, 해방 ${r.ascended ? '레스렉시온/만해' : '기본'}${r.pet ? ', 펫' : ''}${r.statMul !== 1 ? `, 능력치 ×${r.statMul}` : ''})${r.note ? ' — ' + r.note : ''}`);
  console.log('  R      일반 승/초     강적 승/초     미로보스 승/초  스토리보스 승/초');
  let comfy = 0, fit = 0, edge = 0, wall = 0, started = false;
  let lastN = Infinity;
  for (const R of GRID) {
    const m = measure(bodies, R);
    const line = `  ${String(R).padEnd(6)} ${String(pct(m.n)).padStart(3)}% ${sec(m.n).padStart(5)}  ${String(pct(m.e)).padStart(3)}% ${sec(m.e).padStart(5)}  ${String(pct(m.b)).padStart(3)}% ${sec(m.b).padStart(5)}  ${String(pct(m.sb)).padStart(3)}% ${sec(m.sb).padStart(5)}`;
    // 너무 쉬운 칸(일반 4초 미만)은 생략하고 처음 한 줄만
    const nS = m.n.w ? m.n.secs / m.n.w : 99;
    if (nS < 4 && pct(m.b) >= 95) { if (!started) { console.log(line + '  (이 아래는 너무 쉬움, 생략)'); started = true; } lastN = nS; continue; }
    started = true;
    console.log(line);
    if (pct(m.e) >= 90 && pct(m.b) >= 85) comfy = R;
    if (pct(m.e) >= 70 && pct(m.b) >= 55) fit = R;
    if (pct(m.e) >= 45 && pct(m.b) >= 25) edge = R;
    if (pct(m.e) < 20 && pct(m.b) < 5) { wall = R; break; }
    lastN = nS;
  }
  const s = `${r.id} ${r.name}: 여유(강적≥90·미로보스≥85) R≤${comfy || '—'} · 적정(강적≥70·보스≥55) R≤${fit || '—'} · 이제 막(강적≥45·보스≥25) R≤${edge || '—'} · 벽(강적<20·보스<5) R≥${wall || '—'}`;
  console.log('  → ' + s);
  summary.push(s);
}
console.log('\n# 요약');
for (const s of summary) console.log(s);
