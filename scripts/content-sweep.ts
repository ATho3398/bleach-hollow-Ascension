// 다른 콘텐츠 난이도 측정·맞춤 (GDD 6-16·6-18·11-2, C.958): scripts/lib/contentChain.ts 의 칸들을 이어 깨기 봇 몸(scripts/story-sweep.ts bodies)으로.
// 실행: npx vite-node scripts/content-sweep.ts -- --dir=<폴더> [--only=tower,daily,boss,raid,rank,endless --k=2]        승률 표
//       npx vite-node scripts/content-sweep.ts -- --dir=<폴더> --fit [--only=tower,daily,boss,raid,rank --k=1]          칸마다 배율을 이분 탐색해 목표 승률에 맞춘 값
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { BALANCE } from '../src/config/balance';
import { combatPowerOfSave } from '../src/home';
import { contentCells, playEndless, type ContentCell } from './lib/contentChain';
import type { PlayerFile } from './lib/storyBodies';

const argv = process.argv.slice(2).filter((a) => a !== '--');
const arg = (k: string, d = ''): string => argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const DIR = arg('dir'), K = Number(arg('k', '2')), WORKERS = 4, FIT = argv.includes('--fit');
const want = (m: string): boolean => !arg('only') || arg('only').split(',').includes(m);
interface Row { key: string; order: number; win: number; n: number; power: number; laps?: number; fit?: number }

const CX = BALANCE.provisional.adventure.content;
/** 맞춤 때 움직이는 배율 하나 (balance 값 그대로 덮어써 본다) */
function knob(c: ContentCell): { get: () => number; set: (v: number) => void } | null {
  const n = Number(c.id);
  if (c.group === 'tower') {
    const T = BALANCE.provisional.tower, t = c.label.includes('보스') ? T.bossScaleByFloor : c.label.includes('강적') ? T.eliteScaleByFloor : null;
    return t ? { get: () => t[n] ?? (t === T.bossScaleByFloor ? T.bossScale : T.eliteScale), set: (v) => { t[n] = v; } } : null;
  }
  if (c.group === 'daily') { const t = BALANCE.provisional.specialDungeon.daily.levelScale as number[]; return { get: () => t[n - 1]!, set: (v) => { t[n - 1] = v; } }; }
  if (c.diff !== undefined && c.diff !== 2) return null;
  if (c.group === 'boss') return { get: () => CX.bossRushScale[c.id] ?? 1, set: (v) => { CX.bossRushScale[c.id] = v; } };
  if (c.group === 'raid') return { get: () => CX.raidAttack[c.id] ?? 1, set: (v) => { CX.raidAttack[c.id] = v; } };
  const t = CX.rank.rankAttack as number[];
  return { get: () => t[n - 1]!, set: (v) => { t[n - 1] = v; } };
}
/** 목표 승률 (provisional): 탑 강적 78%·보스 60% · 요일던전 85% · 보스전·토벌전 노멀 60% · 쟁탈전 10번 66% → 1번 25% */
function targetOf(c: ContentCell): number {
  if (c.group === 'tower') return c.label.includes('보스') ? 0.6 : 0.78;
  if (c.group === 'daily') return 0.85;
  return c.group === 'rank' ? 0.25 + ((Number(c.id) - 1) / 9) * 0.41 : 0.6;
}

if (!arg('shard')) {
  const outs = await Promise.all(Array.from({ length: WORKERS }, (_, i) => new Promise<string>((ok, no) => {
    const c = spawn(path.resolve('node_modules/.bin/vite-node'), ['scripts/content-sweep.ts', '--', ...argv, `--shard=${i}`], { stdio: ['ignore', 'pipe', 'inherit'] });
    let o = '';
    c.stdout.on('data', (d: Buffer) => { o += d.toString(); });
    c.on('close', (code) => (code === 0 ? ok(o) : no(new Error(`워커 ${i} 실패 ${code}`))));
  })));
  const rows = outs.flatMap((o) => o.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l) as Row));
  const by = new Map<string, Row>();
  for (const r of rows) { const b = by.get(r.key); if (b) { b.win += r.win; b.n += r.n; b.power += r.power; if (r.laps !== undefined) b.laps = (b.laps ?? 0) + r.laps; } else by.set(r.key, { ...r }); }
  for (const r of [...by.values()].sort((a, b) => a.order - b.order)) console.log(`${r.key}: ${r.fit !== undefined ? `배율 ${r.fit} → ` : ''}${r.laps !== undefined ? `${(r.laps / r.n).toFixed(2)}바퀴 · 보스 잡음 ` : ''}${Math.round((r.win / r.n) * 100)}% (전투력 ${Math.round(r.power / r.n)})`);
} else {
  const me = Number(arg('shard'));
  const files = fs.readdirSync(DIR).filter((f) => /^p\d+\.json$/.test(f)).sort((a, b) => Number(a.slice(1, -5)) - Number(b.slice(1, -5)));
  const load = (f: string): PlayerFile => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')) as PlayerFile;
  const seedOf = (c: ContentCell, p: number, k: number): number => 300000 + p * 1009 + k * 7919 + c.order * 31;
  if (FIT) { // 칸을 워커에 나눠 이분 탐색
    const players = files.map(load);
    const cells = contentCells().filter((c) => want(c.group) && knob(c));
    for (const c of cells.filter((_, i) => i % WORKERS === me)) {
      const k = knob(c)!, t = targetOf(c), bodies = players.map((d) => ({ p: d.player, s: c.body(d) }));
      const win = (v: number): number => { k.set(v); let w = 0; for (const b of bodies) for (let i = 0; i < K; i++) if (c.play(b.s, seedOf(c, b.p, i))) w++; return w / (bodies.length * K); };
      let best = { v: k.get(), w: win(k.get()) }, lo = best.w > t ? best.v : best.v / 8, hi = best.w > t ? best.v * 12 : best.v;
      for (let i = 0; i < 7; i++) {
        const v = Math.round(Math.sqrt(lo * hi) * 100) / 100, w = win(v);
        if (Math.abs(w - t) <= Math.abs(best.w - t)) best = { v, w };
        if (w > t) lo = v; else hi = v;
      }
      const n = bodies.length * K;
      console.log(JSON.stringify({ key: c.label, order: c.order, win: best.w * n, n, power: bodies.reduce((a, b) => a + combatPowerOfSave(b.s), 0) * K, fit: best.v } satisfies Row));
    }
  } else for (const f of files.filter((_, i) => i % WORKERS === me)) {
    const d = load(f);
    for (const c of contentCells()) {
      if (!want(c.group)) continue;
      const s = c.body(d);
      let w = 0;
      for (let k = 0; k < K; k++) if (c.play(s, seedOf(c, d.player, k))) w++;
      console.log(JSON.stringify({ key: c.label, order: c.order, win: w, n: K, power: combatPowerOfSave(s) * K } satisfies Row));
    }
    if (want('endless')) for (const [gi, g] of [{ rebirths: 1, hogyoku: 0 }, { rebirths: 5, hogyoku: 0 }, { rebirths: 5, hogyoku: 150 }].entries()) for (const lv of [1, 5, 10, 15, 20]) {
      const r = playEndless(d, g, lv, 91000 + d.player * 1009 + lv);
      console.log(JSON.stringify({ key: `무한 ${lv} (환생 ${g.rebirths} · 붕옥 ${g.hogyoku}강)`, order: 500 + gi * 30 + lv, win: r.boss > 0 ? 1 : 0, n: 1, laps: r.laps, power: combatPowerOfSave(r.save) } satisfies Row));
    }
  }
}
