// 4단계 진화체끼리 비교 (GDD 8-7 '진화체 밸런스', 7-16): 이어 깨기 봇이 남긴 같은 몸에 진화체만 갈아 끼워 6~8챕터 일반(·탑·보스전)을 잰다 — 준비도가 같으니 진화체 차이만 남는다.
// 실행: npx vite-node scripts/story-sweep.ts -- bodies --dir=<폴더> --n=96   (몸 먼저)
//       npx vite-node scripts/form-sweep.ts -- --dir=<폴더> [--stages=6-1,… 기본 6~8챕터 전부 --forms=t4:fire --k=1 --content --own=0 --evo=<고유 능력 덮어쓰기 json> --out=<결과 json>]
//   오차(±) = 봇 사람끼리 평균의 표준오차 — 같은 봇이 여러 스테이지를 하므로 판수로 나누지 않는다
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { BALANCE } from '../src/config/balance';
import { STAGES } from '../src/data/adventure';
import { FORM_TABLE, formName } from '../src/data/evolution';
import { contentCells } from './lib/contentChain';
import { applyEvoOver, entryOf, fits, formCells, withForm } from './lib/formSwap';
import type { PlayerFile } from './lib/storyBodies';
import { cleared, runStage } from './lib/storyChain';

const argv = process.argv.slice(2).filter((a) => a !== '--');
const arg = (k: string, d = ''): string => argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const DIR = arg('dir'), K = Number(arg('k', '1')), WORKERS = 4, OWN = arg('own', '1') !== '0';
const stages = arg('stages') ? arg('stages').split(',') : STAGES.filter((s) => s.chapter >= 6).map((s) => s.id);
/** 탑·보스전 일부: 45층 강적 · 40층 보스 · 보스전 아이젠·긴조 노멀 · 쟁탈전 3번 */
const CONTENT = (c: { group: string; id: string; diff?: number }): boolean => (c.group === 'tower' && ['40', '45'].includes(c.id)) || (c.group === 'boss' && c.diff === 2 && ['aizen', 'ginjo'].includes(c.id)) || (c.group === 'rank' && c.id === '3');
const forms = formCells().filter((c) => !arg('forms') || arg('forms').split(',').some((x) => `${c.formId}/${c.factionId}`.startsWith(x)));
interface Row { form: string; faction: string; player: number; stage: string; win: number; n: number; nSecs: number; nN: number; eSecs: number; eN: number; died: string[] }
if (arg('void')) (BALANCE.provisional.combat as { voidPowerHiddenInAttacks: number }).voidPowerHiddenInAttacks = Number(arg('void'));
if (arg('stun')) (BALANCE.provisional.combat as { voidStunSeconds: number }).voidStunSeconds = Number(arg('stun'));
if (arg('evo')) applyEvoOver(JSON.parse(fs.readFileSync(arg('evo'), 'utf8')));

if (!arg('shard')) {
  const t0 = Date.now();
  const outs = await Promise.all(Array.from({ length: WORKERS }, (_, i) => new Promise<string>((ok, no) => {
    const c = spawn(path.resolve('node_modules/.bin/vite-node'), ['scripts/form-sweep.ts', '--', ...argv, `--shard=${i}`], { stdio: ['ignore', 'pipe', 'inherit'] });
    let o = '';
    c.stdout.on('data', (d: Buffer) => { o += d.toString(); });
    c.on('close', (code) => (code === 0 ? ok(o) : no(new Error(`워커 ${i} 실패 ${code}`))));
  })));
  const rows = outs.flatMap((o) => o.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l) as Row));
  if (arg('out')) fs.writeFileSync(arg('out'), JSON.stringify(rows));
  const mean = (r: Row[]): number => r.reduce((a, x) => a + x.win, 0) / Math.max(1, r.reduce((a, x) => a + x.n, 0));
  const cell = (r: Row[]): string => {
    if (!r.length) return '   -   ';
    const by = [...new Set(r.map((x) => x.player))].map((p) => mean(r.filter((x) => x.player === p)));
    const m = by.reduce((a, b) => a + b, 0) / by.length, se = Math.sqrt(by.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, by.length - 1) / by.length);
    return `${String(Math.round(m * 100)).padStart(3)}±${String(Math.round(se * 100)).padStart(2)}`;
  };
  const isStory = (r: Row): boolean => /^\d+-\d+$/.test(r.stage);
  const out = forms.map((c) => {
    const r = rows.filter((x) => x.form === c.formId && x.faction === c.factionId), st = r.filter(isStory);
    const sum = (f: (x: Row) => number) => st.reduce((a, x) => a + f(x), 0);
    const died: Record<string, number> = {};
    for (const x of st) for (const d of x.died) died[d] = (died[d] ?? 0) + 1;
    return { key: mean(st), line: `${c.formId.padEnd(22)} ${c.factionId.padEnd(9)} ${formName(FORM_TABLE.find((f) => f.id === c.formId)!, c.factionId)} | ${cell(st)} | ${[6, 7, 8].map((n) => cell(st.filter((x) => x.stage.startsWith(`${n}-`)))).join(' ')} | 일반 ${(sum((x) => x.nSecs) / Math.max(1, sum((x) => x.nN))).toFixed(1)}초 강적 ${(sum((x) => x.eSecs) / Math.max(1, sum((x) => x.eN))).toFixed(1)}초 | 진 곳 ${Object.entries(died).map(([k, v]) => `${k}:${v}`).join(' ')}${argv.includes('--content') ? ` | ${[...new Set(rows.filter((x) => !isStory(x)).map((x) => x.stage))].map((s) => `${s} ${cell(r.filter((x) => x.stage === s))}`).join(' · ')}` : ''}` };
  }).sort((a, b) => b.key - a.key);
  for (const o of out) console.log(o.line);
  console.log(`전체 평균 ${cell(rows.filter(isStory))} · ${((Date.now() - t0) / 1000).toFixed(0)}초`);
} else {
  const files = fs.readdirSync(DIR).filter((f) => /^p\d+\.json$/.test(f)).sort((a, b) => Number(a.slice(1, -5)) - Number(b.slice(1, -5)));
  const me = Number(arg('shard')), cells = argv.includes('--content') ? contentCells().filter(CONTENT) : [];
  for (const [i, f] of files.entries()) {
    if (Math.floor(i / 6) % WORKERS !== me) continue; // 6명 = 종족 × 타입 한 바퀴씩 고르게
    const d = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')) as PlayerFile;
    for (const c of forms) {
      if (!fits(c, d.player)) continue;
      const base = { form: c.formId, faction: c.factionId, player: d.player };
      for (const id of stages) {
        const body = withForm(entryOf(d, id), c.formId, OWN);
        const row: Row = { ...base, stage: id, win: 0, n: 0, nSecs: 0, nN: 0, eSecs: 0, eN: 0, died: [] };
        for (let k = 0; k < K; k++) {
          const e = runStage(body, id, 700000 + d.player * 1009 + k * 7919);
          row.n++;
          if (cleared(e)) row.win++; else row.died.push(String(e.battles[e.battles.length - 1]?.enemyClass ?? '?'));
          for (const x of e.battles) if (x.won) { if (x.enemyClass === 'normal') { row.nSecs += x.durationSeconds ?? 0; row.nN++; } else { row.eSecs += x.durationSeconds ?? 0; row.eN++; } }
        }
        console.log(JSON.stringify(row));
      }
      for (const cc of cells) {
        const body = withForm(cc.body(d), c.formId, OWN);
        let win = 0;
        for (let k = 0; k < K * 2; k++) if (cc.play(body, 300000 + d.player * 1009 + k * 7919 + cc.order * 31).win) win++;
        console.log(JSON.stringify({ ...base, stage: cc.label, win, n: K * 2, nSecs: 0, nN: 0, eSecs: 0, eN: 0, died: [] } satisfies Row));
      }
    }
  }
}
