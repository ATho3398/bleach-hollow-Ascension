// C.736 측정 (GDD 6-17 v6.466 스토리 모험 고정 맵): 스테이지 하나(보스까지 전체)를 '갓 그 스테이지 권장 단계 몸' 봇 N판 — 클리어율·분(걷기+전투)·전투 수.
// 몸 = C.712 사다리 대표 몸(scripts/c712-chapter-ladder.ts RUNGS 근사: 단계·노력치·흡수 특성 2·강화)을 세이브 진화·빌드로. 자동 진행 30% 귀환 규칙, 흡수 = 봇.
// 4단계 이후 칸(해방·등급·노력치 최대·붕옥·초월)은 노력치만 늘린 4단계 근사 — 붕옥·초월자·환생 계승은 안 넣음(8챕터 뒤쪽 클리어율은 참고).
// 실행: npx vite-node scripts/c736-story-rec.ts [-- --n=30 --stages=1-1,1-4,2-1]
import { BALANCE } from '../src/config/balance';
import { FORM_TABLE } from '../src/data/evolution';
import type { StatId } from '../src/data/schema';
import { addEnhance, gainTrait, isBasicBlockTrait } from '../src/engine/absorb';
import { abilityFor, refStatOf, STAT_MAX, zeroStats } from '../src/engine/evolution';
import { createExpedition, playExpedition } from '../src/engine/expedition';
import { newSaveData } from '../src/game';
import { CHAPTERS, getStage, type StageRung } from '../src/data/adventure';
import { evoBalSkills } from './lib/evoUniqueBalance';

const args = process.argv.slice(2).join(' ');
const N = Number(/--n=(\d+)/.exec(args)?.[1] ?? 30);
const LIST = /--all/.test(args) ? CHAPTERS.flatMap((c) => c.stages.map((x) => x.id)) : /--stages=([\d,-]+)/.exec(args)?.[1]?.split(',') ?? CHAPTERS.flatMap((c) => [c.stages[0]!.id, c.stages[c.stages.length - 1]!.id]);
// 칸 → [단계 index, 노력치 합, 강화 수]
const RUNG: Record<StageRung, [number, number, number]> = {
  t1: [0, 0, 0], t2: [1, 40, 4], t3: [2, 120, 8], t4: [3, 324, 12], ascended: [3, 1200, 40], rankLow: [3, 2000, 60], rankMid: [3, 2600, 80], rankHigh: [3, 3200, 100],
  evMax: [3, 3200, 100], hogyoku: [3, 3200, 100], transcend: [3, 3200, 100],
};
const EL = 'fire';
function evAlloc(tier: number, E: number): Partial<Record<StatId, number>> {
  if (tier < 3) return { atk: Math.round(E * 0.3), aspd: Math.round(E * 0.2), int: Math.round(E * 0.3), hp: Math.round(E * 0.2) };
  const base = refStatOf(3);
  const room = Math.floor(STAT_MAX - base);
  const out: Partial<Record<StatId, number>> = {};
  let left = E;
  const aspd = Math.min(Math.round(E * 0.3), Math.max(0, Math.round(360 - base)), left); out.aspd = aspd; left -= aspd;
  const rest = left;
  for (const [k, w] of [['atk', 0.35], ['int', 0.35], ['hp', 0.3]] as const) { const v = Math.min(room, Math.floor(rest * w)); out[k] = v; left -= v; }
  out.def = Math.min(room, left);
  return out;
}
function body(rec: StageRung) {
  const s = newSaveData('hollow', 0);
  const [tier, E, enh] = RUNG[rec];
  if (tier > 0) {
    const formId = tier === 1 ? 't2:base' : `t3:${EL}`;
    const form = FORM_TABLE.find((f) => f.id === formId);
    s.evolution.tierIndex = tier;
    s.evolution.formId = form ? formId : null;
    s.evolution.formHistory = tier === 1 ? ['t2:base'] : ['t2:base', formId];
    s.evolution.ability = form ? abilityFor(zeroStats(), form) : null;
    s.evolution.ev = { ...zeroStats(), ...evAlloc(tier, E) } as typeof s.evolution.ev;
    for (const id of evoBalSkills({ factionId: 'hollow', category: 'physical', element: EL }).slice(0, 2)) if (!gainTrait(s.build, id).ok && isBasicBlockTrait(id)) addEnhance(s.build, 'normal');
    for (let i = 0; i < enh; i++) addEnhance(s.build, EL);
  }
  return s;
}
// --estimate: 3챕터 이후는 위 근사 몸이 권장 칸 몸보다 약해(진짜 4단계 진화체·해방·등급이 아님) 시간을 못 잼 → 센 몸(체력 가득)으로 걸어 걷기 분·적 등급별 전투 수를 세고,
// 전투 분 = 등급별 목표 초(GDD 7-15 가드: 일반 16초·강적 33초·보스 40초) × 수 — '권장 몸이면 이 시간' 어림
const EST = /--estimate/.test(args);
const SEC: Record<string, number> = { normal: 16, elite: 33, boss: 40 };
// 어림 모드: 8챕터 공격 지수 A(환생 몸 기준 벽)에 센 몸도 맞아 쓰러지므로 걷기 측정 동안만 A = 1 (적 체력은 바로 끝나 상관없음)
if (EST) {
  for (const c of CHAPTERS) for (const x of c.stages) (x as { A: number }).A = 1;
  for (const x of BALANCE.provisional.adventure.stages) x.A = 1;
}
const avg = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN);
console.log(`n=${N} | 스테이지(바퀴·권장) | 클리어율 | 분(전체 평균) | 클리어 판 분 | 걷기 분 | 전투 수 | 끝난 이유`);
for (const id of LIST) {
  const st = getStage(id)!;
  const rs = Array.from({ length: N }, (_, i) => {
    const s = body(EST ? 'evMax' : st.rec);
    if (EST) s.evolution.testExtraDamage = { basic: 1e6, block: 1e6 }; // 전투는 바로 끝(시간은 목표 초로 셈) — 걷기·전투 수만 본다
    const exp = createExpedition({ factionId: 'hollow', seed: 5000 + i * 131, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id, diff: 'normal' }, branch: { auto: true } });
    playExpedition(exp, { returnAfterLap: 1, absorb: 'absorb', minContinueHp: BALANCE.provisional.autoRun.returnHpBelow, ...(EST ? { fullHp: true } : {}) });
    if (EST) {
      const fightSec = exp.battles.reduce((a, b) => a + (SEC[b.enemyClass] ?? 16), 0);
      const cls: Record<string, number> = {};
      for (const b of exp.battles) cls[b.enemyClass] = (cls[b.enemyClass] ?? 0) + 1;
      return { reason: exp.endReason!, min: (exp.elapsedSeconds + fightSec) / 60, walk: exp.elapsedSeconds / 60, fights: exp.battles.length, cls };
    }
    return { reason: exp.endReason!, min: (exp.elapsedSeconds + exp.battles.reduce((a, b) => a + (b.durationSeconds ?? 0), 0)) / 60, walk: exp.elapsedSeconds / 60, fights: exp.battles.length };
  });
  const clear = rs.filter((r) => r.reason === 'map-clear');
  const reasons: Record<string, number> = {};
  for (const r of rs) reasons[r.reason] = (reasons[r.reason] ?? 0) + 1;
  console.log(`${id}(${st.steps}걸음·${st.rec})`, `${Math.round((clear.length / N) * 100)}%`, avg(rs.map((r) => r.min)).toFixed(1), avg(clear.map((r) => r.min)).toFixed(1), avg(rs.map((r) => r.walk)).toFixed(1), avg(rs.map((r) => r.fights)).toFixed(1), JSON.stringify(reasons), EST ? JSON.stringify(Object.fromEntries(Object.entries(rs.reduce((a, r) => { for (const [k, v] of Object.entries((r as { cls?: Record<string, number> }).cls ?? {})) a[k] = (a[k] ?? 0) + v; return a; }, {} as Record<string, number>)).map(([k, v]) => [k, +(v / N).toFixed(1)]))) : '');
}
