// 측정 결과 → 칸별 실측 · 판정 · 추천 수치 (trait-sim-1204).
// 실행: npx vite-node scripts/trait-sim/report.ts -- --in=A.json,B.json,... [--verify=V.json,...] --md=out.md --rec=recPool.json
// 세기(실측) = 처리량 % + 버티기 % × SUR_W(0.5) (초안의 '1 ≈ 평균 처리량 또는 버티기 +1%'):
//   처리량 = 특성 없음 처치 초 ÷ 특성 처치 초 − 1 (이긴 판 평균, 일반·강적·보스 평균 → 갓 4단계 몸·다 키운 몸 평균 → 호로·사신 평균)
//   버티기 = 특성 없음 (초당 실제로 잃은 체력 − 특성 회복) ÷ 특성 쪽 − 1 (같은 평균) — 빨리 잡아서 덜 맞는 몫은 빼고, 방어막·흡혈·회복은 넣는다
// 목표 = 실측 일반 기준 G(속성 일반 칸 조건 없는 일반 특성의 중앙값) × 초안 추정 세기 ÷ 9. 벗어나면 주 수치를 목표 ÷ 실측 배로(선형 추정) 추천 → --verify 로 재측정.
import { readFileSync, writeFileSync } from 'node:fs';
import POOL4 from '../../src/data/evolution/traitPool4.json';

const arg = (k: string): string | undefined => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
type A = { g: number; w: number; secs: number; dur: number; taken: number; net: number };
interface Row { cell: string; cellName: string; formId: string; factionId: string; category: string; inv: string; star: number; variant: string; name: string; hidden: boolean; est: number | null; cond: string | null; growth: string | null; hasPet: boolean;
  res: { n: A; e: A; b: A; tower: A; stars: Record<string, A>; groups: Record<string, A>; maze: { runs: number; clear: number; hpLeft: number; fights: number }; track: { fights: number; ticks: number; procs: Record<string, number>; onTicks: Record<string, number> } } }
const load = (list: string | undefined): Row[] => (list ? list.split(',').flatMap((f) => JSON.parse(readFileSync(f, 'utf8')) as Row[]) : []);
const rows = load(arg('in'));
const verify = load(arg('verify'));
const yeonta = arg('yeonta') ? JSON.parse(readFileSync(arg('yeonta')!, 'utf8')) as { factionId: string; inv: string; variant: string; star: number; r: { n: { w: number; g: number; secs: number }; e: { w: number; g: number; secs: number } } }[] : [];

/** 버티기 무게 (마스터 판단): 측정 몸 승률이 이미 90%대라 버티기(EHP) 1%는 처리 1%보다 값이 낮다 — 질긴 몸(버티기 +8) ≈ 완력(처리 +5)의 강적·보스 승률·미로 클리어 변화가 비슷 → 0.5 */
const SUR_W = 0.5;
const sec = (a: A | undefined) => (a && a.w ? a.secs / a.w : NaN);
const tps = (a: A | undefined) => (a && a.dur > 0 ? Math.max(1e-6, a.net) / a.dur : NaN);
const mean = (xs: number[]) => { const v = xs.filter((x) => Number.isFinite(x)); return v.length ? v.reduce((p, c) => p + c, 0) / v.length : NaN; };
const median = (xs: number[]) => { const v = xs.filter(Number.isFinite).sort((a, b) => a - b); if (!v.length) return NaN; const m = Math.floor(v.length / 2); return v.length % 2 ? v[m]! : (v[m - 1]! + v[m]!) / 2; };
const f1 = (x: number) => (Number.isFinite(x) ? `${x >= 0 ? '+' : ''}${x.toFixed(1)}` : '—');
const key = (r: Pick<Row, 'cell' | 'factionId' | 'inv'>) => `${r.cell}|${r.factionId}|${r.inv}`;

function baseMap(rs: Row[]): Map<string, Row> { const m = new Map<string, Row>(); for (const r of rs) if (r.variant === 'base') m.set(key(r), r); return m; }
const BASE = baseMap(rows);

interface Side { thr: number; sur: number; thrC: Record<string, number>; winE: number; winB: number; maze: number; mazeHp: number; procs: Record<string, number>; on: Record<string, number>; groups: Record<string, number>; stars: Record<string, number> }
function side(r: Row, b: Row): Side {
  const thrC: Record<string, number> = {};
  for (const c of ['n', 'e', 'b', 'tower'] as const) thrC[c] = (sec(b.res[c]) / sec(r.res[c]) - 1) * 100;
  const tb = mean(['n', 'e', 'b'].map((c) => tps(b.res[c as 'n']))); const tt = mean(['n', 'e', 'b'].map((c) => tps(r.res[c as 'n'])));
  const groups: Record<string, number> = {};
  for (const g of Object.keys(r.res.groups)) groups[g] = (sec(b.res.groups[g]) / sec(r.res.groups[g]) - 1) * 100;
  const stars: Record<string, number> = {};
  for (const st of Object.keys(r.res.stars)) stars[st] = (sec(b.res.stars[st]) / sec(r.res.stars[st]) - 1) * 100;
  const procs: Record<string, number> = {}; const on: Record<string, number> = {};
  for (const [k, v] of Object.entries(r.res.track.procs)) procs[k] = v / r.res.track.fights;
  for (const [k, v] of Object.entries(r.res.track.onTicks)) on[k] = v / Math.max(1, r.res.track.ticks);
  return {
    thr: mean([thrC.n!, thrC.e!, thrC.b!]), sur: (tb / tt - 1) * 100, thrC,
    winE: (r.res.e.w / r.res.e.g - b.res.e.w / b.res.e.g) * 100, winB: (r.res.b.w / r.res.b.g - b.res.b.w / b.res.b.g) * 100,
    maze: (r.res.maze.clear - b.res.maze.clear) / Math.max(1, r.res.maze.runs) * 100, mazeHp: (r.res.maze.hpLeft - b.res.maze.hpLeft) / Math.max(1, r.res.maze.runs) * 100,
    procs, on, groups, stars,
  };
}

interface TraitAgg { cell: string; cellName: string; id: string; name: string; hidden: boolean; hiddenCell: boolean; est: number | null; cond: string | null; growth: string | null;
  power: number; thr: number; sur: number; byInv: Record<string, { thr: number; sur: number; thrC: Record<string, number> }>; byFaction: Record<string, number>;
  winE: number; winB: number; maze: number; mazeHp: number; procs: Record<string, number>; on: Record<string, number>; groups: Record<string, number>; stars: Record<string, number> }

function aggregate(rs: Row[], base: Map<string, Row>): TraitAgg[] {
  const byTrait = new Map<string, Row[]>();
  for (const r of rs) if (r.variant !== 'base') { const k = `${r.cell}|${r.variant}`; (byTrait.get(k) ?? byTrait.set(k, []).get(k)!).push(r); }
  const cellsMeta = new Map((POOL4 as unknown as { cells: { id: string; hiddenCell?: boolean }[] }).cells.map((c) => [c.id, c]));
  const out: TraitAgg[] = [];
  for (const [, list] of byTrait) {
    const r0 = list[0]!;
    const sides = list.map((r) => ({ r, s: side(r, base.get(key(r))!) })).filter((x) => x.s);
    const combat = sides.filter((x) => x.r.inv !== 'half');
    const byInv: TraitAgg['byInv'] = {};
    for (const inv of ['fresh', 'full', 'half']) {
      const xs = sides.filter((x) => x.r.inv === inv);
      if (!xs.length) continue;
      const thrC: Record<string, number> = {};
      for (const c of ['n', 'e', 'b', 'tower']) thrC[c] = mean(xs.map((x) => x.s.thrC[c]!));
      byInv[inv] = { thr: mean(xs.map((x) => x.s.thr)), sur: mean(xs.map((x) => x.s.sur)), thrC };
    }
    const byFaction: Record<string, number> = {};
    for (const f of ['hollow', 'shinigami']) byFaction[f] = mean(combat.filter((x) => x.r.factionId === f).map((x) => x.s.thr + x.s.sur));
    const merge = (pick: (s: Side) => Record<string, number>) => { const o: Record<string, number> = {}; const ks = new Set(combat.flatMap((x) => Object.keys(pick(x.s)))); for (const k of ks) o[k] = mean(combat.map((x) => pick(x.s)[k] ?? NaN)); return o; };
    const thr = mean(['fresh', 'full'].map((i) => byInv[i]?.thr ?? NaN)); const sur = mean(['fresh', 'full'].map((i) => byInv[i]?.sur ?? NaN));
    out.push({ cell: r0.cell, cellName: r0.cellName, id: r0.variant, name: r0.name, hidden: r0.hidden, hiddenCell: !!cellsMeta.get(r0.cell.replace('+exec', ''))?.hiddenCell, est: r0.est, cond: r0.cond, growth: r0.growth,
      power: (Number.isFinite(thr) ? thr : 0) + SUR_W * (Number.isFinite(sur) ? sur : 0), thr, sur, byInv, byFaction,
      winE: mean(combat.map((x) => x.s.winE)), winB: mean(combat.map((x) => x.s.winB)), maze: mean(combat.map((x) => x.s.maze)), mazeHp: mean(combat.map((x) => x.s.mazeHp)),
      procs: merge((s) => s.procs), on: merge((s) => s.on), groups: merge((s) => s.groups), stars: mean(sides.filter((x) => x.r.inv === 'fresh').map(() => 0)) === 0 ? (() => { const o: Record<string, number> = {}; for (const st of ['1', '2', '3', '4', '5']) o[st] = mean(sides.filter((x) => x.r.inv === 'fresh').map((x) => x.s.stars[st] ?? NaN)); return o; })() : {} });
  }
  return out;
}

const aggs = aggregate(rows, BASE);
const vaggs = verify.length ? aggregate(verify, baseMap(verify)) : [];
const G = median(aggs.filter((a) => !a.hidden && !a.hiddenCell && !a.cond && !a.growth && a.est === 9).map((a) => a.power));
const targetOf = (a: TraitAgg) => (a.est ? G * a.est / 9 : NaN);
const BAND = 3; // 목표 ± (%p) — 같은 칸 일반 ±5% 규칙보다 조금 좁게

// 주 수치 (추천 때 곱할 필드)
const PRIMARY: Record<string, string[]> = {
  stat: ['pct'], hurtHalve: ['chance'], firstBasics: ['bonus'], basicByFoeHp: ['max'], nthBasic: ['bonus'], blockQuickFollow: ['bonus'], chain3Buff: ['bonus'], chain3NextBlocks: ['bonus'],
  critUp: ['basic', 'block'], critHaste: ['secs'], hurtCritBuff: ['crit'], critDmgHpAbove: ['bonus'], critDmgPerCrit: ['per'], blockCritPerTray: ['per'], blockCritNextBlock: ['bonus'], critDmg: ['basic', 'block'],
  blockCritDmgPerChain: ['per'], basicThenBlockCrit: ['crit'], critChainBuff: ['crit'], crossCrit: ['bonus'], stackDealt: ['per', 'max'], trueExtra: ['basic', 'block'], hurtNextBasic: ['bonus'], basicStackStat: ['per'],
  nthBlock: ['bonus'], blockRamp: ['per', 'max'], timeRamp: ['per', 'max'], alternate: ['bonus'], hurtToBasic: ['ratio'], lowHpHeal: ['heal'], capBigHit: ['cut'], foeSlow: ['pct'], blockShield: ['perChain'], hurtNextBlock: ['bonus'],
  hurtAccumNullify: ['at:inv'], intervalPct: ['pct'], speedToPower: ['per'], intervalCut: ['secs'], nthBasicHaste: ['secs'], blockThenBasic: ['bonus'], startBlocks: ['n'], libExtend: ['per'], basicDrain: ['pct'], basicByLostHp: ['per', 'max'],
  foeWeaken: ['per', 'max'], foeMaxHpCut: ['pct', 'elite'], foeSlowStack: ['per'], startShieldDmg: ['pct'], chain3TrueBlock: ['pct'], overload: ['pct'], fullTrayBlock: ['bonus'], resonance: ['secs'], revive: ['bonus'], basicStackPower: ['per', 'max'],
  basicFoeLow: ['bonus'], hurtStackBasic: ['per'], blockAge: ['per', 'max'], calm: ['per'], pctHpEvery: ['pct'], petSignal: ['bonus'], hpGateStun: ['bonus'], execLine: ['add', 'fallback'], execLineRamp: ['add', 'max', 'fallbackPer', 'fallbackMax'],
};
const round = (x: number, ref: number) => { const step = Math.abs(ref) >= 1 ? 0.5 : Math.abs(ref) >= 0.1 ? 0.01 : 0.005; return Math.round(x / step) * step; };

type Fx = Record<string, unknown> & { kind: string };
interface TraitDef { id: string; name: string; est?: number; fx?: Fx[] }
const pool = structuredClone(POOL4) as unknown as { cells: { id: string; traits: TraitDef[] }[] };
const recs: { cell: string; id: string; name: string; from: string; to: string; k: number; reason: string }[] = [];
const broken: { cell: string; id: string; name: string; why: string }[] = [];
for (const a of aggs) {
  if (a.growth || !a.est || a.cell.endsWith('+exec')) continue; // 소멸선 있는 몸 비교는 보고만
  const tgt = targetOf(a);
  if (Math.abs(a.power - tgt) <= BAND) continue;
  const def = pool.cells.find((c) => c.id === a.cell)!.traits.find((t) => t.id === a.id)!;
  if (a.power < 0.8) { broken.push({ cell: a.cell, id: a.id, name: a.name, why: `실측 ${f1(a.power)} — 수치를 올려도 거의 0 (기믹 문제)` }); continue; }
  const k = Math.min(3, Math.max(0.35, tgt / a.power));
  const from: string[] = []; const to: string[] = [];
  for (const fx of def.fx ?? []) for (const fld of PRIMARY[fx.kind] ?? []) {
    const [name, mode] = fld.split(':') as [string, string | undefined];
    const v = fx[name];
    if (typeof v !== 'number') continue;
    const nv = mode === 'inv' ? round(v / k, v) : name === 'n' ? Math.max(1, Math.round(v * k)) : round(v * k, v);
    from.push(`${name} ${v}`); to.push(`${name} ${nv}`);
    fx[name] = nv;
  }
  recs.push({ cell: a.cell, id: a.id, name: a.name, from: from.join(' · '), to: to.join(' · '), k, reason: `실측 ${f1(a.power)} → 목표 ${tgt.toFixed(1)}` });
}
if (arg('rec')) writeFileSync(arg('rec')!, JSON.stringify(pool, null, 2));

// ── markdown ──
const L: string[] = [];
const pr = (o: Record<string, number>, max = 4) => Object.entries(o).filter(([, v]) => Number.isFinite(v) && v > 0.05).sort((x, y) => y[1] - x[1]).slice(0, max).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(' · ');
const GROUP_KO: Record<string, string> = { 'n:fast': '빠른 적', 'n:slow': '느린 적(한 방)', 'e:heavy': '강공격 강적', 'e:stance': '자세 강적', 'n:physical': '물리 적', 'n:special': '특수 적', 'e:physical': '물리 강적', 'e:special': '특수 강적' };
L.push(`세기(실측) = 처리량 % + 버티기 % × ${SUR_W}. 실측 일반 기준 G = **${G.toFixed(1)}** (속성 일반 칸 · 조건 없는 일반 특성(추정 9) 실측 중앙값). 목표 = G × 추정 ÷ 9 (조건부 13 → ${(G * 13 / 9).toFixed(1)} · 히든 12 → ${(G * 12 / 9).toFixed(1)} · 히든 칸 기본 10 → ${(G * 10 / 9).toFixed(1)} · 히든 칸 히든 14 → ${(G * 14 / 9).toFixed(1)}), 허용 ±${BAND}.`);
L.push('');
const cellIds = [...new Set(aggs.map((a) => a.cell))];
for (const c of cellIds) {
  const list = aggs.filter((a) => a.cell === c);
  L.push(`### ${list[0]!.cellName}`);
  const gens = list.filter((a) => !a.hidden && !a.cond && !a.growth && !a.hiddenCell);
  if (gens.length >= 2) { const ps = gens.map((a) => a.power); L.push(`- 일반끼리 차이 ${(Math.max(...ps) - Math.min(...ps)).toFixed(1)} ${Math.max(...ps) - Math.min(...ps) > 5 ? '⚠ ±5 밖' : '(±5 안)'}`); }
  for (const a of list) {
    if (a.growth) {
      const h = a.byInv.half; const f = a.byInv.full;
      L.push(`- **${a.name}**${a.hidden ? ' (히든)' : ''} · 육성 — 반쯤 키운 몸 처리 ${f1(h?.thr ?? NaN)}·버티기 ${f1(h?.sur ?? NaN)} / 다 키운 몸 ${f1(f?.thr ?? NaN)}·${f1(f?.sur ?? NaN)} · 미로 클리어 ${f1(a.maze)}%p·남은 체력 ${f1(a.mazeHp)}%p`);
      continue;
    }
    const tgt = targetOf(a);
    const flag = Number.isFinite(tgt) && Math.abs(a.power - tgt) > BAND ? (a.power > tgt ? ' ⬆ 셈' : ' ⬇ 약함') : '';
    const fr = a.byInv.fresh; const fu = a.byInv.full;
    const fac = Math.abs((a.byFaction.hollow ?? 0) - (a.byFaction.shinigami ?? 0)) > 4 ? ` · 호로 ${f1(a.byFaction.hollow!)} / 사신 ${f1(a.byFaction.shinigami!)}` : '';
    L.push(`- **${a.name}**${a.hidden ? ' (히든)' : ''}${a.cond ? ` [${a.cond}]` : ''} 추정 ${a.est ?? '—'} → 실측 **${a.power.toFixed(1)}**${flag}${fac}`);
    L.push(`  - 처리 갓4단계 ${f1(fr?.thr ?? NaN)} (일반 ${f1(fr?.thrC.n ?? NaN)}·강적 ${f1(fr?.thrC.e ?? NaN)}·보스 ${f1(fr?.thrC.b ?? NaN)}·탑 ${f1(fr?.thrC.tower ?? NaN)}) / 다 키움 ${f1(fu?.thr ?? NaN)} (일반 ${f1(fu?.thrC.n ?? NaN)}·강적 ${f1(fu?.thrC.e ?? NaN)}·보스 ${f1(fu?.thrC.b ?? NaN)}·탑 ${f1(fu?.thrC.tower ?? NaN)}) · 버티기 ${f1(a.sur)}`);
    const extra: string[] = [];
    if (Math.abs(a.winE) >= 1.5 || Math.abs(a.winB) >= 1.5) extra.push(`승률 강적 ${f1(a.winE)}%p·보스 ${f1(a.winB)}%p`);
    if (Math.abs(a.maze) >= 5) extra.push(`미로 클리어 ${f1(a.maze)}%p`);
    const p = pr(a.procs); if (p) extra.push(`발동/전투 ${p}`);
    const o = Object.entries(a.on).filter(([, v]) => v > 0.005).map(([k, v]) => `${k} ${(v * 100).toFixed(0)}%`).join(' · '); if (o) extra.push(`켜진 시간 ${o}`);
    const gdev = Object.entries(a.groups).filter(([g, v]) => GROUP_KO[g] && Number.isFinite(v) && Math.abs(v - a.thr) > 4).map(([g, v]) => `${GROUP_KO[g]} ${f1(v)}`); if (gdev.length) extra.push(`적별 ${gdev.join(' · ')}`);
    const st = Object.entries(a.stars).filter(([, v]) => Number.isFinite(v)); if (st.length && Math.max(...st.map((x) => x[1])) - Math.min(...st.map((x) => x[1])) > 4) extra.push(`★별 ${st.map(([k, v]) => `★${k} ${f1(v)}`).join(' ')}`);
    if (extra.length) L.push(`  - ${extra.join(' · ')}`);
    const va = vaggs.find((v) => v.cell === a.cell && v.id === a.id);
    const rc = recs.find((r) => r.cell === a.cell && r.id === a.id);
    if (rc) L.push(`  - 추천: ${rc.from} → **${rc.to}**${va ? ` (재측정 ${va.power.toFixed(1)}, 목표 ${tgt.toFixed(1)})` : ''}`);
  }
  L.push('');
}
if (yeonta.length) {
  L.push('### 3단계 뇌 연타 (지금 15% vs 바꿀 안 연격 6% + 평타 +8%)');
  for (const f of ['hollow', 'shinigami']) for (const inv of ['none', 'both']) {
    const g = (v: string) => yeonta.find((y) => y.factionId === f && y.inv === inv && y.variant === v)!;
    const s = (v: string, c: 'n' | 'e') => g(v).r[c].secs / g(v).r[c].w;
    const thr = (v: string) => mean([(s('none', 'n') / s(v, 'n') - 1) * 100, (s('none', 'e') / s(v, 'e') - 1) * 100]);
    L.push(`- ${f === 'hollow' ? '호로' : '사신'} 3단계 뇌 · ${inv === 'none' ? '무투자' : '둘 다'} ★${g('now').star}: 지금 ${f1(thr('now'))} / 바꿀 안 ${f1(thr('new'))}`);
  }
  L.push('');
}
writeFileSync(arg('md') ?? 'trait-sim-body.md', L.join('\n'));
console.log(`G=${G.toFixed(2)} traits=${aggs.length} recs=${recs.length} broken=${broken.length}`);
for (const r of recs) console.log(`REC ${r.cell} ${r.name}: ${r.reason} · ${r.from} → ${r.to}`);
for (const b of broken) console.log(`BROKEN ${b.cell} ${b.name}: ${b.why}`);
