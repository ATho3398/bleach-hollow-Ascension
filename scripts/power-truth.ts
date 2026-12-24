// 전투력 대조 (GDD 8-1·9-3, C.968): 장비 옵션·전설 고유 효과를 하나씩 더했을 때 '전투력 변화'와 '이어 깨기 봇의 실제 승률 변화'의 방향·크기가 맞나.
// 실행: npx vite-node scripts/power-truth.ts -- --dir=<story-sweep bodies 폴더> [--k=6 --only=block,dodge --stages=5-4,8-9]
//   --raw=<파일> 이 있으면 판 결과를 거기 남기고, 이미 있으면 판은 다시 안 돌리고 전투력만 지금 식으로 다시 셈한다(식을 고칠 때).
//   같은 몸·같은 시드로 효과를 켠 판과 끈 판을 짝지어 잰다. 표 = 효과 · 전투력 % · 승률 차 ± 표준오차 · 세기(이긴 판 = 1 + 남은 체력, 진 판 = 이긴 전투 몫) 차
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { GEAR_LEGENDS } from '../src/data/gear';
import { STAT_IDS } from '../src/data/schema';
import type { UniqueFx } from '../src/data/uniqueFx';
import { combatPower } from '../src/engine/combatPower';
import { addUniqueFx, emptyCarry, GEAR_ELEMENT_IDS, type GearCarry } from '../src/engine/gear';
import type { SaveData } from '../src/game';
import { bodyParamsOf, withCarry } from '../src/home';
import { loadoutCarry } from '../src/weapon';
import type { PlayerFile } from './lib/storyBodies';
import { cleared, runStage } from './lib/storyChain';

const argv = process.argv.slice(2).filter((a) => a !== '--');
const arg = (k: string, d = ''): string => argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const DIR = arg('dir'), K = Number(arg('k', '6')), WORKERS = 4, only = arg('only').split(',').filter(Boolean);
const STAGE_LIST = arg('stages', '2-7,3-9,4-6,5-4,6-2,7-2,7-4,8-3,8-6,8-9,8-11,8-12').split(',');

type Put = (c: GearCarry) => void;
const pct = (o: Partial<Record<(typeof STAT_IDS)[number], number>>): Put => (c) => { c.pct = { ...c.pct }; for (const [k, v] of Object.entries(o) as [(typeof STAT_IDS)[number], number][]) c.pct[k] = (c.pct[k] ?? 0) + v; };
const all = (v: number): Put => pct(Object.fromEntries(STAT_IDS.map((k) => [k, v])));
/** 줄 옵션 = 전설 공통 효과 줄 큰 값 둘레 (표본 오차보다 크게) */
const LIST: [string, Put][] = [
  ['기준: 모든 능력치 +5%', all(0.05)], ['기준: 모든 능력치 +10%', all(0.1)],
  ...(['hp', 'atk', 'int', 'def', 'spr'] as const).map((k): [string, Put] => [`줄 ${k} +20%`, pct({ [k]: 0.2 })]),
  ['줄 crit +6%', (c) => { c.crit += 0.06; }], ['줄 dodge +5%', (c) => { c.dodge += 0.05; }], ['줄 dodge +10%', (c) => { c.dodge += 0.1; }], ['줄 taken −8%', (c) => { c.taken += 0.08; }],
  ['줄 block +5%', (c) => { c.blockShare = (c.blockShare ?? 0) + 0.05; }], ['줄 block +10%', (c) => { c.blockShare = (c.blockShare ?? 0) + 0.1; }],
  ['줄 motion −6%', (c) => { c.motion = (c.motion ?? 0) + 0.06; }], ['줄 motion −15%', (c) => { c.motion = (c.motion ?? 0) + 0.15; }], ['줄 motion −30%', (c) => { c.motion = (c.motion ?? 0) + 0.3; }],
  ['영웅 힘 +14%', pct({ atk: 0.14 })], ['영웅 지능 +14%', pct({ int: 0.14 })], ['영웅 치명 +3%', (c) => { c.crit += 0.03; }], ['영웅 블록 +4%p', (c) => { c.blockShare = (c.blockShare ?? 0) + 0.04; }],
  ['줄 allElem +8%', (c) => { for (const e of GEAR_ELEMENT_IDS) c.elem[e] = (c.elem[e] ?? 0) + 0.08; }],
  ...GEAR_LEGENDS.flatMap((l) => l.unique.map((f): [string, Put] => [`${l.name} ${f.kind}`, (c) => { addUniqueFx(c, [f as UniqueFx]); }])),
];
const LINES = LIST.filter(([n]) => !only.length || only.some((o) => n.includes(o)));
interface Out { i: number; f: string; st: string; cat: string; p: number; w: number; s: number }
const RAW = arg('raw');
const carryOf = (s: SaveData): GearCarry => ({ ...emptyCarry(), factionId: s.factionId, risk: s.nest.risk, ...structuredClone(loadoutCarry(s) ?? {}) });
const load = (f: string): PlayerFile => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')) as PlayerFile;

if (!arg('shard')) {
  const have = RAW && fs.existsSync(RAW);
  const outs = have ? [fs.readFileSync(RAW, 'utf8')] : await Promise.all(Array.from({ length: WORKERS }, (_, i) => new Promise<string>((ok, no) => {
    const c = spawn(path.resolve('node_modules/.bin/vite-node'), ['scripts/power-truth.ts', '--', ...argv, `--shard=${i}`], { stdio: ['ignore', 'pipe', 'inherit'] });
    let o = '';
    c.stdout.on('data', (d: Buffer) => { o += d.toString(); });
    c.on('close', (code) => (code === 0 ? ok(o) : no(new Error(`워커 ${i} 실패 ${code}`))));
  })));
  const rows = outs.flatMap((o) => o.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l) as Out));
  if (RAW && !have) fs.writeFileSync(RAW, rows.map((x) => JSON.stringify(x)).join('\n'));
  if (have) for (const f of new Set(rows.map((x) => x.f))) {
    const d = load(f), mine = rows.filter((x) => x.f === f);
    for (const st of new Set(mine.map((x) => x.st))) {
      const s = d.entries.find((e) => e.stage === st)!.save, body = bodyParamsOf(s), p0 = combatPower(withCarry(body, carryOf(s)));
      const p = LINES.map(([, put]) => { const c = carryOf(s); put(c); return combatPower(withCarry(body, c)) / p0 - 1; });
      for (const x of mine) if (x.st === st) x.p = p[x.i]!;
    }
  }
  const st = (xs: number[]) => { const m = xs.reduce((a, b) => a + b, 0) / xs.length; return [m, Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length / xs.length)] as const; };
  console.log('효과\t전투력 %\t승률차 %p\t±\t세기차\t±\t판');
  LINES.forEach(([n], i) => {
    const r = rows.filter((x) => x.i === i), [w, we] = st(r.map((x) => x.w)), [s, se] = st(r.map((x) => x.s)), [p] = st(r.map((x) => x.p));
    console.log(`${n}\t${(p * 100).toFixed(1)}\t${(w * 100).toFixed(1)}\t${(we * 100).toFixed(1)}\t${s.toFixed(3)}\t${se.toFixed(3)}\t${r.length}`);
  });
  // 맞바꿈 대조: 효과 둘의 차이가 표본 오차의 3배를 넘는데 전투력 방향이 반대인 짝 (물리·특수·혼합 몸 따로) — 카드 ▲▼ 가 거꾸로 보이는 곳
  for (const cat of ['physical', 'special', 'mixed']) {
    const v = LINES.map(([n], i) => { const r = rows.filter((x) => x.i === i && x.cat === cat); return { n, p: st(r.map((x) => x.p))[0], s: st(r.map((x) => x.s)) }; });
    let bad = 0, total = 0; const worst: [number, string][] = [];
    v.forEach((a, i) => v.slice(i + 1).forEach((b) => {
      const ds = a.s[0] - b.s[0], z = Math.abs(ds) / Math.hypot(a.s[1], b.s[1]); if (!(z > 3)) return;
      total++; const dp = a.p - b.p; if (dp * ds < 0 && Math.abs(dp) > 0.002) { bad++; worst.push([Math.abs(dp), `${a.n} ↔ ${b.n} (전투력 ${(dp * 100).toFixed(1)}%, 세기 ${ds.toFixed(3)})`]); }
    }));
    console.log(`\n${cat}: 방향이 반대인 짝 ${bad}/${total}`); worst.sort((a, b) => b[0] - a[0]).slice(0, Number(arg('worst', '6'))).forEach((w) => console.log('  ' + w[1]));
    if (arg('cats')) v.forEach((x) => console.log(`  ${x.n}\t${(x.p * 100).toFixed(1)}\t${x.s[0].toFixed(3)}\t${x.s[1].toFixed(3)}`));
  }
} else {
  const files = fs.readdirSync(DIR).filter((f) => /^p\d+\.json$/.test(f)).sort();
  for (const f of files.filter((_, i) => i % WORKERS === Number(arg('shard')))) {
    const d = load(f);
    for (const st of STAGE_LIST) {
      const ent = d.entries.find((e) => e.stage === st)!, s = ent.save, body = bodyParamsOf(s);
      const carry = (): GearCarry => carryOf(s);
      const play = (c: GearCarry, k: number) => {
        const e = runStage(s, st, 2300000 + d.player * 1009 + k * 7919, 'normal', {}, false, c), w = cleared(e) ? 1 : 0;
        const won = e.battles.filter((b) => (b as { won?: boolean }).won !== false).length;
        return { w, s: w ? 1 + (e.hpFraction ?? 0) : Math.min(1, won / 12) };
      };
      const base = carry(), p0 = combatPower(withCarry(body, base)), b = Array.from({ length: K }, (_, k) => play(base, k));
      LINES.forEach(([, put], i) => {
        const c = carry(); put(c);
        const p = combatPower(withCarry(body, c)) / p0 - 1;
        for (let k = 0; k < K; k++) { const x = play(c, k); console.log(JSON.stringify({ i, f, st, cat: ent.category, p, w: x.w - b[k]!.w, s: x.s - b[k]!.s } satisfies Out)); }
      });
    }
  }
}
