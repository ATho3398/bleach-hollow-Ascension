// 스토리 난이도 전체 측정 (GDD 6-8·7-16): 이어 깨기 봇 N명이 스테이지마다 '처음 도전하는 몸'을 남기고(bodies), 그 몸으로 스테이지 전체를 다시 재서 승률 표를 만든다(sweep).
// 실행: npx vite-node scripts/story-sweep.ts -- bodies --dir=<폴더> [--n=24]            (봇 키우기 — 폴더에 p<번호>.json)
//       npx vite-node scripts/story-sweep.ts -- sweep --dir=<폴더> [--k=4 --diff=hard --aid=item,pet --stages=6-1,6-2 --over=<조정값 json> --out=<결과 json>]
//   --over = { "R": {"6-1": 360}, "A": {"6-1": 0.9}, "boss": {"6": 0.8}, "elite": {"6": 2} } — 파일 값은 그대로 두고 측정에만 덮어쓴다
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { STAGES } from '../src/data/adventure';
import { stageRA } from '../src/engine/difficulty';
import { bodyFor, type PlayerFile } from './lib/storyBodies';
import { applyOver, CATEGORIES, chainPlayerOf, cleared, FACTION_IDS, playChain, runStage, type EntryBody } from './lib/storyChain';
import { stageRecommendedPower } from '../src/engine/expedition';

const argv = process.argv.slice(2).filter((a) => a !== '--');
const arg = (k: string, d = ''): string => argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const mode = argv[0] ?? 'sweep';
const DIR = arg('dir');
const FROM = Number(arg('from', '0')), N = Number(arg('n', '24')), K = Number(arg('k', '4')), WORKERS = 4;
const diff = arg('diff', 'normal') as 'normal' | 'hard';
const shard = arg('shard');
const SEED = Number(arg('seed', '500000'));
if (!DIR) throw new Error('--dir 가 필요하다');
if (arg('over')) applyOver(JSON.parse(fs.readFileSync(arg('over'), 'utf8')));
const aid = { item: arg('aid').includes('item'), pet: arg('aid').includes('pet') };

export interface Row { stage: string; player: number; faction: string; cat: string; power: number; wins: number; games: number; fights: number; secs: number; nSecs: number; nN: number; eSecs: number; eN: number; died: Record<string, number> }

if (!shard) {
  const t0 = Date.now();
  fs.mkdirSync(DIR, { recursive: true });
  const bin = path.resolve('node_modules/.bin/vite-node');
  const outs = await Promise.all(Array.from({ length: WORKERS }, (_, i) => new Promise<string>((ok, no) => {
    const c = spawn(bin, ['scripts/story-sweep.ts', '--', ...argv, `--shard=${i}`], { stdio: ['ignore', 'pipe', 'inherit'] });
    let o = '';
    c.stdout.on('data', (d: Buffer) => { o += d.toString(); });
    c.on('close', (code) => (code === 0 ? ok(o) : no(new Error(`워커 ${i} 실패 ${code}`))));
  })));
  if (mode === 'sweep') {
    const rows = outs.flatMap((o) => o.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l) as Row));
    if (arg('out')) fs.writeFileSync(arg('out'), JSON.stringify(rows));
    const pct = (r: Row[]) => { const g = r.reduce((a, x) => a + x.games, 0); return g ? String(Math.round((r.reduce((a, x) => a + x.wins, 0) / g) * 100)).padStart(3) : '  -'; };
    console.log(`diff=${diff} aid=${arg('aid') || '없음'} k=${K}`);
    console.log('stage    R     A   승률 | 호로 사신 | 물리 특수 혼합 | 전투력(권장) | 일반초 강적초 | 진 곳');
    for (const st of STAGES) {
      const r = rows.filter((x) => x.stage === st.id);
      if (!r.length) continue;
      const sum = (f: (x: Row) => number) => r.reduce((a, x) => a + f(x), 0);
      const died: Record<string, number> = {};
      for (const x of r) for (const [k, v] of Object.entries(x.died)) died[k] = (died[k] ?? 0) + v;
      const ra = stageRA(st.id, diff);
      console.log(`${st.id.padEnd(5)} ${String(ra.R).padStart(5)} ${ra.A.toFixed(2).padStart(5)} ${pct(r)}% | ${FACTION_IDS.map((f) => pct(r.filter((x) => x.faction === f))).join(' ')} | ${CATEGORIES.map((c) => pct(r.filter((x) => x.cat === c))).join(' ')} | ${String(Math.round(sum((x) => x.power) / r.length)).padStart(6)} (${stageRecommendedPower(st.id, diff)}) | ${(sum((x) => x.nSecs) / Math.max(1, sum((x) => x.nN))).toFixed(1)} ${(sum((x) => x.eSecs) / Math.max(1, sum((x) => x.eN))).toFixed(1)} | ${Object.entries(died).map(([k, v]) => `${k}:${v}`).join(' ')}`);
    }
  } else process.stdout.write(outs.join(''));
  console.error(`${((Date.now() - t0) / 1000).toFixed(0)}초`);
} else {
  const me = Number(shard);
  if (mode === 'bodies') {
    for (let p = FROM + me; p < N; p += WORKERS) {
      const list: EntryBody[] = [];
      const r = playChain({ ...chainPlayerOf(p), aid, onEntry: (b) => list.push(b) });
      fs.writeFileSync(path.join(DIR, `p${p}.json`), JSON.stringify({ player: p, entries: list, final: r.save }));
      console.log(`p${p} ${r.rows.map((x) => (x.first ? 'O' : x.tries > 6 ? '#' : String(x.tries))).join('')}`);
    }
  } else {
    const only = arg('stages') ? new Set(arg('stages').split(',')) : null;
    const files = fs.readdirSync(DIR).filter((f) => /^p\d+\.json$/.test(f)).sort((a, b) => Number(a.slice(1, -5)) - Number(b.slice(1, -5)));
    files.filter((_, i) => i % WORKERS === me).forEach((f) => {
      const d = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')) as PlayerFile;
      for (const st of STAGES) {
        if (only && !only.has(st.id)) continue;
        const b = bodyFor(d, st.id, diff);
        const row: Row = { stage: b.stage, player: b.player, faction: b.factionId, cat: b.category, power: b.power, wins: 0, games: 0, fights: 0, secs: 0, nSecs: 0, nN: 0, eSecs: 0, eN: 0, died: {} };
        for (let k = 0; k < K; k++) {
          const e = runStage(b.save, b.stage, SEED + STAGES.indexOf(st) * 100003 + b.player * 1009 + k * 7919, diff, aid);
          row.games++;
          if (cleared(e)) row.wins++;
          else { const x = e.battles[e.battles.length - 1]; const w = `${x?.enemyClass ?? '?'}`; row.died[w] = (row.died[w] ?? 0) + 1; }
          row.fights += e.battles.length;
          for (const x of e.battles) if (x.won) { if (x.enemyClass === 'normal') { row.nSecs += x.durationSeconds ?? 0; row.nN++; } else if (x.enemyClass === 'elite') { row.eSecs += x.durationSeconds ?? 0; row.eN++; } }
        }
        console.log(JSON.stringify(row));
      }
    });
  }
}
