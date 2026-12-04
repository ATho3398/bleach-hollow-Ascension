// 측정 결과 빠르게 보기: npx vite-node scripts/trait-sim/peek.ts -- file.json [file2.json ...]
import { readFileSync } from 'node:fs';
const files = process.argv.slice(2).filter((a) => a.endsWith('.json'));
type A = { g: number; w: number; secs: number; dur: number; taken: number };
const rows = files.flatMap((f) => JSON.parse(readFileSync(f, 'utf8')) as any[]);
const sec = (a: A) => (a.w ? a.secs / a.w : NaN);
const key = (r: any) => `${r.cell}|${r.factionId}|${r.inv}`;
const base = new Map<string, any>();
for (const r of rows) if (r.variant === 'base') base.set(key(r), r);
const pct = (x: number) => `${x >= 0 ? '+' : ''}${(x * 100).toFixed(1)}`;
for (const r of rows) {
  const b = base.get(key(r));
  if (!b) continue;
  const d = (c: string) => pct(1 - sec(r.res[c]) / sec(b.res[c]));
  const w = (c: string) => `${(r.res[c].w / r.res[c].g * 100).toFixed(0)}`;
  const procs = Object.entries(r.res.track.procs).map(([k, v]) => `${k}:${((v as number) / r.res.track.fights).toFixed(1)}`).join(' ');
  console.log(`${r.cell.padEnd(16)} ${r.factionId.slice(0, 4)} ${r.inv.padEnd(5)} ${r.name.padEnd(8)} n${d('n').padStart(6)} e${d('e').padStart(6)} b${d('b').padStart(6)} t${d('tower').padStart(6)} | win e${w('e')} b${w('b')} | maze ${r.res.maze.clear}/${r.res.maze.runs} | ${procs}`);
}
