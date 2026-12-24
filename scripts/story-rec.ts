// 스토리 권장 전투력 재기 (GDD 6-8, C.960): 스테이지마다 앞뒤 진행 몸(전투력이 다른 몸)을 여럿 넣어 '전투력 → 첫 시도 승률' 곡선(로지스틱)을 만들고 승률 70% 지점을 읽는다.
// 그 뒤 앞 스테이지보다 낮아지지 않게 올려 채운다 → balance adventure.recPower. 실행: npx vite-node scripts/story-rec.ts -- --dir=<폴더> [--diff=hard --over=.. --out=.. --stages=8-12(그 스테이지만 — 앞 스테이지에 맞춰 올려 채우기 없음)]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { STAGES } from '../src/data/adventure';
import { combatPowerOfSave } from '../src/home';
import { growBody, HARD_AT, type Grow, type PlayerFile } from './lib/storyBodies';
import { applyOver, cleared, runStage } from './lib/storyChain';

const argv = process.argv.slice(2).filter((a) => a !== '--');
const arg = (k: string, d = ''): string => argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const DIR = arg('dir'), WORKERS = 4, diff = arg('diff', 'normal') as 'normal' | 'hard', WIN = 0.7;
if (arg('over')) applyOver(JSON.parse(fs.readFileSync(arg('over'), 'utf8')));
/** 그 스테이지 순번에서 몇 칸 앞뒤 몸을 쓰나 · 그 위는 다 깬 뒤 더 키운 몸 */
const OFFS = diff === 'normal' ? [-4, -2, 0, 2, 4, 7] : [-4, -2, 0, 2, 4, 7];
const GROWS: Grow[] = [{ rebirths: 1, hogyoku: 0 }, { rebirths: 3, hogyoku: 0 }, { rebirths: 5, hogyoku: 0 }, { rebirths: 5, hogyoku: 30 }, { rebirths: 5, hogyoku: 75 }];

const only = arg('stages') ? new Set(arg('stages').split(',')) : null;

interface Pt { id: string; p: number; w: number }
/** 로지스틱 회귀 (x = ln 전투력): 승률 WIN 이 되는 전투력. 값이 관측 범위를 벗어나면 범위 끝 */
function powerAt(pts: Pt[]): number {
  const xs = pts.map((q) => Math.log(q.p)), m = xs.reduce((a, b) => a + b, 0) / xs.length;
  let a = 0, b = 1;
  for (let it = 0; it < 60; it++) {
    let ga = 0, gb = -b * 0.02, haa = 1e-6, hab = 0, hbb = 0.02;
    pts.forEach((q, i) => { const x = xs[i]! - m, y = 1 / (1 + Math.exp(-(a + b * x))), v = y * (1 - y); ga += q.w - y; gb += (q.w - y) * x; haa += v; hab += v * x; hbb += v * x * x; });
    const det = haa * hbb - hab * hab, da = (hbb * ga - hab * gb) / det, db = (haa * gb - hab * ga) / det;
    a += Math.max(-1, Math.min(1, da)); b += Math.max(-3, Math.min(3, db));
  }
  const lo = Math.min(...pts.map((q) => q.p)), hi = Math.max(...pts.map((q) => q.p));
  if (b <= 0.2) return hi;
  return Math.min(hi, Math.max(lo, Math.exp(m + (Math.log(WIN / (1 - WIN)) - a) / b)));
}

if (!arg('shard')) {
  const outs = await Promise.all(Array.from({ length: WORKERS }, (_, i) => new Promise<string>((ok, no) => {
    const c = spawn(path.resolve('node_modules/.bin/vite-node'), ['scripts/story-rec.ts', '--', ...argv, `--shard=${i}`], { stdio: ['ignore', 'pipe', 'inherit'] });
    let o = '';
    c.stdout.on('data', (d: Buffer) => { o += d.toString(); });
    c.on('close', (code) => (code === 0 ? ok(o) : no(new Error(`워커 ${i} 실패 ${code}`))));
  })));
  const pts = outs.flatMap((o) => o.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l) as Pt));
  const rec: Record<string, number> = {};
  let prev = 0;
  for (const st of STAGES) {
    if (only && !only.has(st.id)) continue;
    const q = pts.filter((x) => x.id === st.id), raw = powerAt(q);
    const v = Math.max(prev + 10, Math.round(raw / 10) * 10);
    rec[st.id] = prev = v;
    const at = (lo: number, hi: number) => { const r = q.filter((x) => x.p >= v * lo && x.p < v * hi); return r.length ? `${Math.round((r.reduce((a, x) => a + x.w, 0) / r.length) * 100)}%(${r.length})` : '-'; };
    console.log(`${st.id.padEnd(5)} 70% 지점 ${Math.round(raw)} → 권장 ${v} · 빨강 ${at(0, 0.8)} 노랑 ${at(0.8, 1)} 초록 ${at(1, 1.25)} 초록 위 ${at(1.25, 99)}`);
  }
  if (arg('out')) fs.writeFileSync(arg('out'), JSON.stringify(rec));
} else {
  const files = fs.readdirSync(DIR).filter((f) => /^p\d+\.json$/.test(f)).sort((a, b) => Number(a.slice(1, -5)) - Number(b.slice(1, -5)));
  for (const f of files.filter((_, i) => i % WORKERS === Number(arg('shard')))) {
    const d = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')) as PlayerFile;
    const line = [...d.entries.map((e) => ({ s: e.save, p: e.power })), ...[d.final, ...GROWS.map((g) => growBody(d.final, g))].map((s) => ({ s, p: combatPowerOfSave(s) }))];
    STAGES.forEach((st, i) => {
      if (only && !only.has(st.id)) return;
      const next = STAGES.findIndex((s) => s.id === HARD_AT[st.chapter]);
      const base = diff === 'normal' ? i : next < 0 ? STAGES.length : next; // 어려움 = 그 챕터를 도전하는 몸(HARD_AT) 둘레
      for (const k of new Set(OFFS.map((o) => Math.min(line.length - 1, Math.max(0, base + o))))) {
        const b = line[k]!;
        console.log(JSON.stringify({ id: st.id, p: b.p, w: cleared(runStage(b.s, st.id, 1300000 + d.player * 1009 + k * 7919, diff)) ? 1 : 0 } satisfies Pt));
      }
    });
  }
}
