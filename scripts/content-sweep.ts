// 다른 콘텐츠 난이도 측정·맞춤 (GDD 6-16·6-18·11-2, C.960): scripts/lib/contentChain.ts 의 칸들을 이어 깨기 봇 몸(scripts/story-sweep.ts bodies)으로.
// 실행: npx vite-node scripts/content-sweep.ts -- --dir=<폴더> [--only=tower,daily,boss,raid,rank,endless --k=2]        승률 표
//       npx vite-node scripts/content-sweep.ts -- --dir=<폴더> --fit [--only=tower,daily,boss,raid,rank --cells=tower:30,daily:6 --keep-hp --k=1]          칸마다 배율을 이분 탐색해 목표 승률에 맞춘 값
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
interface Row { key: string; order: number; win: number; n: number; power: number; laps?: number; fit?: string }

const CX = BALANCE.provisional.adventure.content;
type Knob = { get: () => number; set: (v: number) => void };
const at = (t: Record<string | number, number>, k: string | number, dflt: number): Knob => ({ get: () => t[k] ?? dflt, set: (v) => { t[k] = v; } });
/** 맞춤 때 움직이는 두 배율: hp = 전투 시간(secs 목표), attack = 승률. 토벌전은 길 전투가 섞여 공격만 */
function knobs(c: ContentCell): { hp: Knob | null; attack: Knob; secs: number; /** 체력 배율이 공격에도 곱해지나 */ joint: boolean } | null {
  const n = Number(c.id), T = BALANCE.provisional.tower, D = BALANCE.provisional.specialDungeon.daily;
  if (c.group === 'tower') {
    const boss = c.label.includes('보스');
    if (n === 50 || (!boss && !c.label.includes('강적'))) return null; // 50층 = 다 키운 몸 기준(사다리 가드)
    return { hp: at(boss ? T.bossScaleByFloor : T.eliteScaleByFloor, n, boss ? T.bossScale : T.eliteScale), attack: at(T.attackByFloor, n, 1), secs: boss ? 45 : 35, joint: true };
  }
  if (c.group === 'daily') return { hp: at(D.levelScale as unknown as Record<number, number>, n - 1, 1), attack: at(D.levelAttack as unknown as Record<number, number>, n - 1, 1), secs: 70, joint: true };
  if (c.diff !== undefined && (c.diff !== 2 || c.id === 'br-yhwach' || c.id === 'raid-tybw')) return null; // 벽
  if (c.group === 'boss') return { hp: at(CX.bossRushScale, c.id, 1), attack: at(CX.bossRushAttack, c.id, 1), secs: 45, joint: true };
  if (c.group === 'raid') return { hp: null, attack: at(CX.raidAttack, c.id, 1), secs: 0, joint: false };
  return { hp: at(CX.rank.rankHp as unknown as Record<number, number>, n - 1, 1), attack: at(CX.rank.rankAttack as unknown as Record<number, number>, n - 1, 1), secs: 45, joint: false };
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
  for (const r of [...by.values()].sort((a, b) => a.order - b.order)) console.log(`${r.key}: ${r.fit !== undefined ? `${r.fit} → ` : ''}${r.laps !== undefined ? `${(r.laps / r.n).toFixed(2)}바퀴 · 보스 잡음 ` : ''}${Math.round((r.win / r.n) * 100)}% (전투력 ${Math.round(r.power / r.n)})`);
} else {
  const me = Number(arg('shard'));
  const files = fs.readdirSync(DIR).filter((f) => /^p\d+\.json$/.test(f)).sort((a, b) => Number(a.slice(1, -5)) - Number(b.slice(1, -5)));
  const load = (f: string): PlayerFile => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')) as PlayerFile;
  const seedOf = (c: ContentCell, p: number, k: number): number => 300000 + p * 1009 + k * 7919 + c.order * 31;
  if (FIT) { // 칸을 워커에 나눠 이분 탐색
    const players = files.map(load);
    const cells = contentCells().filter((c) => want(c.group) && (!arg('cells') || arg('cells').split(',').includes(`${c.group}:${c.id}`)) && knobs(c));
    for (const c of cells.filter((_, i) => i % WORKERS === me)) {
      const k = knobs(c)!, t = targetOf(c), bodies = players.map((d) => ({ p: d.player, s: c.body(d) })), n = bodies.length * K;
      const run = (every = 1): { w: number; secs: number } => { let w = 0, s = 0, g = 0; bodies.forEach((b, bi) => { if (bi % every) return; for (let i = 0; i < K; i++) { const r = c.play(b.s, seedOf(c, b.p, i)); g++; s += r.secs; if (r.win) w++; } }); return { w: w / g, secs: s / g }; };
      if (k.hp && !argv.includes('--keep-hp')) { // ① 약한 공격으로 시간만: 체력 배율 이분 탐색
        const h0 = k.hp.get(), a0 = Math.min(0.8, k.attack.get()); // 센 공격으로 재면 봇이 먼저 쓰러져 시간이 짧게 나온다
        let lo = h0 / 6, hi = h0 * 10;
        for (let i = 0; i < 7; i++) {
          const h = Math.sqrt(lo * hi);
          k.hp.set(h); k.attack.set(k.joint ? (a0 * h0) / h : a0);
          if (run(2).secs < k.secs) lo = h; else hi = h;
        }
        k.hp.set(Math.round(Math.sqrt(lo * hi) * 100) / 100);
      }
      // ② 승률: 공격 배율 이분 탐색
      let lo = 0.05, hi = 40, best = { v: 1, w: -9, secs: 0 };
      for (let i = 0; i < 10; i++) {
        const v = Math.round(Math.sqrt(lo * hi) * 100) / 100;
        k.attack.set(v);
        const r = run();
        if (Math.abs(r.w - t) <= Math.abs(best.w - t)) best = { v, ...r };
        if (r.w > t) lo = v; else hi = v;
      }
      console.log(JSON.stringify({ key: c.label, order: c.order, win: best.w * n, n, power: bodies.reduce((a, b) => a + combatPowerOfSave(b.s), 0) * K, fit: `체력 ${k.hp?.get() ?? '-'} 공격 ${best.v} (${best.secs.toFixed(0)}초)` } satisfies Row));
    }
  } else for (const f of files.filter((_, i) => i % WORKERS === me)) {
    const d = load(f);
    for (const c of contentCells()) {
      if (!want(c.group) || (arg('cells') && !arg('cells').split(',').includes(`${c.group}:${c.id}`))) continue;
      const s = c.body(d);
      let w = 0;
      for (let k = 0; k < K; k++) if (c.play(s, seedOf(c, d.player, k)).win) w++;
      console.log(JSON.stringify({ key: c.label, order: c.order, win: w, n: K, power: combatPowerOfSave(s) * K } satisfies Row));
    }
    if (want('endless')) for (const [gi, g] of [{ rebirths: 1, hogyoku: 0 }, { rebirths: 5, hogyoku: 0 }, { rebirths: 5, hogyoku: 150 }].entries()) for (const lv of [1, 5, 10, 15, 20]) {
      const r = playEndless(d, g, lv, 91000 + d.player * 1009 + lv);
      console.log(JSON.stringify({ key: `무한 ${lv} (환생 ${g.rebirths} · 붕옥 ${g.hogyoku}강)`, order: 500 + gi * 30 + lv, win: r.boss > 0 ? 1 : 0, n: 1, laps: r.laps, power: combatPowerOfSave(r.save) } satisfies Row));
    }
  }
}
