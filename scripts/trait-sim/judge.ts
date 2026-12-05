// 4단계 특성 풀 판정 (C.647, GDD 8-6): sim.ts 결과 → 칸별 실측 표 + 판정.
// 세기 = 처치 시간 단축 % (일반·강적·보스 평균, 갓 4단계·다 키운 몸 평균, 호로·사신 평균) + 버티기 % × 0.5 (trait-sim-1204 와 같은 정의).
// 판정: 같은 칸 일반 특성끼리 세기 차이 ≤ 5 · 히든 특성 > 같은 칸 일반 최고. 육성 특성(★ 칸)은 미로 연전 클리어·남은 체력으로 따로.
// 실행: npx vite-node scripts/trait-sim/judge.ts -- --in=a.json,b.json --md=out.md
import { readFileSync, writeFileSync } from 'node:fs';

const arg = (k: string): string | undefined => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
type A = { g: number; w: number; secs: number; dur: number; taken: number; net: number };
interface Row { cell: string; cellName: string; factionId: string; inv: string; variant: string; name: string; hidden: boolean; cond: string | null; growth: string | null;
  res: { n: A; e: A; b: A; maze: { runs: number; clear: number; hpLeft: number } } }
// 여러 파일이면 뒤 파일이 같은 (칸·특성·종족·투자) 줄을 덮는다 (수치 조정 재측정)
const rows = [...new Map((arg('in') ?? '').split(',').filter(Boolean).flatMap((f) => JSON.parse(readFileSync(f, 'utf8')) as Row[]).map((r) => [`${r.cell}|${r.variant}|${r.factionId}|${r.inv}`, r] as const)).values()];
const SUR_W = 0.5;
const sec = (a: A) => (a.w ? a.secs / a.w : NaN);
const tps = (a: A) => (a.dur > 0 ? Math.max(1e-6, a.net) / a.dur : NaN);
const mean = (xs: number[]) => { const v = xs.filter(Number.isFinite); return v.length ? v.reduce((p, c) => p + c, 0) / v.length : NaN; };
const f1 = (x: number) => (Number.isFinite(x) ? `${x >= 0 ? '+' : ''}${x.toFixed(1)}` : '—');
const key = (r: Row) => `${r.cell}|${r.factionId}|${r.inv}`;
const base = new Map<string, Row>();
for (const r of rows) if (r.variant === 'base') base.set(key(r), r);

interface Agg { cell: string; cellName: string; id: string; name: string; hidden: boolean; cond: string | null; growth: string | null; thr: number; sur: number; power: number; fresh: number; full: number; ho: number; sh: number; maze: number; mazeHp: number }
const groups = new Map<string, Row[]>();
for (const r of rows) if (r.variant !== 'base') { const k = `${r.cell}|${r.variant}`; (groups.get(k) ?? groups.set(k, []).get(k)!).push(r); }
const aggs: Agg[] = [];
for (const [, list] of groups) {
  const r0 = list[0]!;
  const one = (r: Row) => {
    const b = base.get(key(r))!;
    const thr = mean((['n', 'e', 'b'] as const).map((c) => (sec(b.res[c]) / sec(r.res[c]) - 1) * 100));
    const sur = (mean((['n', 'e', 'b'] as const).map((c) => tps(b.res[c]))) / mean((['n', 'e', 'b'] as const).map((c) => tps(r.res[c]))) - 1) * 100;
    return { r, thr, sur, p: thr + SUR_W * (Number.isFinite(sur) ? sur : 0), maze: (r.res.maze.clear - b.res.maze.clear) / Math.max(1, r.res.maze.runs) * 100, mazeHp: (r.res.maze.hpLeft - b.res.maze.hpLeft) / Math.max(1, r.res.maze.runs) * 100 };
  };
  const xs = list.filter((r) => r.inv !== 'half' || r0.growth).map(one);
  const combat = xs.filter((x) => x.r.inv !== 'half');
  aggs.push({ cell: r0.cell, cellName: r0.cellName, id: r0.variant, name: r0.name, hidden: r0.hidden, cond: r0.cond, growth: r0.growth,
    thr: mean(combat.map((x) => x.thr)), sur: mean(combat.map((x) => x.sur)), power: mean(combat.map((x) => x.p)),
    fresh: mean(combat.filter((x) => x.r.inv === 'fresh').map((x) => x.p)), full: mean(combat.filter((x) => x.r.inv === 'full').map((x) => x.p)),
    ho: mean(combat.filter((x) => x.r.factionId === 'hollow').map((x) => x.p)), sh: mean(combat.filter((x) => x.r.factionId === 'shinigami').map((x) => x.p)),
    maze: mean(xs.map((x) => x.maze)), mazeHp: mean(xs.map((x) => x.mazeHp)) });
}
const L: string[] = ['| 칸 | 특성 | 세기 | 처치 시간 단축 | 버티기 | 갓4단계 / 다 키움 | 호로 / 사신 | 미로 클리어 %p |', '|---|---|---|---|---|---|---|---|'];
const verdicts: string[] = [];
for (const cell of [...new Set(aggs.map((a) => a.cell))]) {
  const list = aggs.filter((a) => a.cell === cell);
  for (const a of list) L.push(`| ${a.cell} | ${a.name}${a.hidden ? ' (히든)' : ''}${a.cond ? ` [${a.cond}]` : ''}${a.growth ? ' · 육성' : ''} | ${a.growth ? '—' : f1(a.power)} | ${f1(a.thr)}% | ${f1(a.sur)}% | ${f1(a.fresh)} / ${f1(a.full)} | ${f1(a.ho)} / ${f1(a.sh)} | ${f1(a.maze)} (체력 ${f1(a.mazeHp)}) |`);
  const gens = list.filter((a) => !a.hidden && !a.growth);
  const hid = list.find((a) => a.hidden && !a.growth);
  if (gens.length >= 2) {
    const ps = gens.map((a) => a.power);
    const spread = Math.max(...ps) - Math.min(...ps);
    verdicts.push(`${cell}: 일반끼리 차이 ${spread.toFixed(1)} ${spread <= 5 ? '✓' : '✗ ±5 밖'} (${gens.map((g) => `${g.name} ${f1(g.power)}`).join(' · ')})${hid ? ` · 히든 ${hid.name} ${f1(hid.power)} ${hid.power > Math.max(...ps) ? '✓ 위' : '✗ 위 아님'}` : ''}`);
  } else if (hid && gens.length === 1) verdicts.push(`${cell}: 기본 ${gens[0]!.name} ${f1(gens[0]!.power)} · 히든 ${hid.name} ${f1(hid.power)} ${hid.power > gens[0]!.power ? '✓ 위' : '✗ 위 아님'}`);
}
writeFileSync(arg('md') ?? 'trait-judge.md', `${L.join('\n')}\n\n${verdicts.map((v) => `- ${v}`).join('\n')}\n`);
for (const v of verdicts) console.log(v);
