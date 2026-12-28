// 스토리 공격 지수 A 자동 맞춤 (GDD 6-8·7-16, C.960): 저장된 몸(story-sweep bodies)으로 스테이지마다 A 를 이분 탐색해 목표 첫 시도 승률에 맞춘다. R(체력·전투 시간)은 손으로 정한 값 그대로.
// 실행: npx vite-node scripts/story-fit.ts -- --dir=<폴더> --out=<A json> [--over=<R 등 덮어쓰기> --diff=hard --k=2 --stages=.. --near=1.4 --steps=3]. 시드는 스테이지마다 달라 오차가 챕터에 쏠리지 않는다(C.983)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { STAGES } from '../src/data/adventure';
import { BALANCE } from '../src/config/balance';
import { stageRA } from '../src/engine/difficulty';
import { storyTargetOf } from './lib/storyTarget';
import { bodyFor, type PlayerFile } from './lib/storyBodies';
import { applyOver, cleared, runStage, type Over } from './lib/storyChain';

const argv = process.argv.slice(2).filter((a) => a !== '--');
const arg = (k: string, d = ''): string => argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const DIR = arg('dir'), K = Number(arg('k', '2')), WORKERS = 4, STEPS = Number(arg('steps', '6'));
/** --near=1.4 = 지금 A 의 ÷1.4 ~ ×1.4 안에서만 찾는다 (거의 맞은 표를 다듬을 때 — 단계 수를 줄여도 된다) */
const NEAR = Number(arg('near', '0'));
const diff = arg('diff', 'normal') as 'normal' | 'hard';
const over: Over = arg('over') ? JSON.parse(fs.readFileSync(arg('over'), 'utf8')) as Over : {};
applyOver(over);
const only = arg('stages') ? new Set(arg('stages').split(',')) : null;
const list = STAGES.filter((s) => !only || only.has(s.id));

if (!arg('shard')) {
  const outs = await Promise.all(Array.from({ length: WORKERS }, (_, i) => new Promise<string>((ok, no) => {
    const c = spawn(path.resolve('node_modules/.bin/vite-node'), ['scripts/story-fit.ts', '--', ...argv, `--shard=${i}`], { stdio: ['ignore', 'pipe', 'inherit'] });
    let o = '';
    c.stdout.on('data', (d: Buffer) => { o += d.toString(); });
    c.on('close', (code) => (code === 0 ? ok(o) : no(new Error(`워커 ${i} 실패 ${code}`))));
  })));
  const rows = outs.flatMap((o) => o.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l) as { id: string; A: number; win: number; target: number; secs: number; esecs: number }));
  rows.sort((a, b) => STAGES.findIndex((s) => s.id === a.id) - STAGES.findIndex((s) => s.id === b.id));
  const key = diff === 'hard' ? 'hardA' : 'A';
  fs.writeFileSync(arg('out'), JSON.stringify({ ...over, [key]: { ...(over[key] ?? {}), ...Object.fromEntries(rows.map((r) => [r.id, r.A])) } }, null, 1));
  for (const r of rows) console.log(`${r.id.padEnd(5)} R${stageRA(r.id, diff).R} A ${r.A.toFixed(2)} 승 ${Math.round(r.win * 100)}% (목표 ${Math.round(r.target * 100)}) 일반 ${r.secs.toFixed(1)}초 강적 ${r.esecs.toFixed(1)}초`);
} else {
  const files = fs.readdirSync(DIR).filter((f) => /^p\d+\.json$/.test(f)).map((f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')) as PlayerFile);
  const row = (id: string) => (diff === 'hard' ? BALANCE.provisional.adventure.hardStages : BALANCE.provisional.adventure.stages).find((s) => s.id === id)!;
  for (const st of list.filter((_, i) => i % WORKERS === Number(arg('shard')))) {
    const bodies = files.map((f) => bodyFor(f, st.id, diff));
    let secs = 0, n = 0, es = 0, en = 0;
    const play = (A: number): number => {
      row(st.id).A = A;
      let w = 0; secs = n = es = en = 0;
      for (const b of bodies) for (let k = 0; k < K; k++) {
        const e = runStage(b.save, st.id, 700000 + STAGES.indexOf(st) * 100003 + b.player * 1009 + k * 7919, diff);
        if (cleared(e)) w++;
        for (const x of e.battles) if (x.won) { if (x.enemyClass === 'normal') { secs += x.durationSeconds ?? 0; n++; } else if (x.enemyClass === 'elite') { es += x.durationSeconds ?? 0; en++; } }
      }
      return w / (bodies.length * K);
    };
    const target = storyTargetOf(st.id);
    const from = NEAR ? row(st.id).A : 1;
    let lo = NEAR ? from / NEAR : 0.3, hi = NEAR ? from * NEAR : 12, best = { A: from, win: play(from), secs: secs / Math.max(1, n), es: es / Math.max(1, en) };
    if (best.win > target) lo = from; else hi = from;
    for (let i = 0; i < STEPS; i++) {
      const A = Math.round(Math.sqrt(lo * hi) * 100) / 100, win = play(A);
      if (Math.abs(win - target) <= Math.abs(best.win - target)) best = { A, win, secs: secs / Math.max(1, n), es: es / Math.max(1, en) };
      if (win > target) lo = A; else hi = A;
    }
    console.log(JSON.stringify({ id: st.id, A: best.A, win: best.win, target, secs: best.secs, esecs: best.es }));
  }
}
