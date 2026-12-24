// 조합 점검 (GDD 7-16, C.960): 스토리 끝에 닿은 봇 몸(story-sweep bodies)에 전설 하나·칭호 하나·뽑기 특성 하나만 바꿔 끼워 같은 스테이지 승률이 얼마나 달라지나. 고치지 않고 보기만 한다
// 실행: npx vite-node scripts/combo-sweep.ts -- --dir=<폴더> [--stage=8-12 --only=legend,title,trait,pair,set --k=1 --diff=hard --claw=<발톱 초> --grow=<환생>,<붕옥>]
//       set = 전설 4칸(방어구 1 + 장신구 3)을 다 갖춘 조합: --sets='대장 하오리+견성겸+은백풍화사+향전의 발톱;…' (없으면 발톱 없는 조합 전부, --with=견성겸 이면 그 전설이 든 것만)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { autoEquipPlan } from '../src/autoEquip';
import { GEAR_LEGENDS } from '../src/data/gear';
import { TITLES } from '../src/data/titles';
import { equipGear, grantGear, rollGear } from '../src/engine/gear';
import { DETACH_TRAITS, equipDetach, unequipDetach } from '../src/engine/traitShop';
import type { SaveData } from '../src/game';
import { bodyFor, growBody, type PlayerFile } from './lib/storyBodies';
import { cleared, runStage } from './lib/storyChain';

const argv = process.argv.slice(2).filter((a) => a !== '--');
const arg = (k: string, d = ''): string => argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const DIR = arg('dir'), K = Number(arg('k', '1')), STAGE = arg('stage', '8-12'), WORKERS = 4;
const only = arg('only', 'legend,title,trait').split(',');
const diff = arg('diff', 'normal') as 'normal' | 'hard';
if (arg('claw')) for (const g of GEAR_LEGENDS) for (const f of g.unique) if (f.kind === 'critSpawn') f.seconds = Number(arg('claw')); // 측정에만 덮어쓰기

const strip = (s: SaveData): void => { // 전설을 모두 빼고 그 칸은 남은 장비 가운데 제일 센 것으로
  const g = s.shared.gear, gone = new Set(g.items.filter((x) => x.legend).map((x) => x.uid));
  for (const slot of Object.keys(g.equipped) as (keyof typeof g.equipped)[]) if (gone.has(g.equipped[slot] ?? '')) g.equipped[slot] = null;
  g.items = g.items.filter((x) => !gone.has(x.uid));
  for (const [slot, uid] of autoEquipPlan(s)) equipGear(g, uid, slot);
};
const wear = (s: SaveData, id: string, acc: 'acc1' | 'acc2' | 'acc3' = 'acc1'): void => {
  const g = GEAR_LEGENDS.find((x) => x.id === id)!;
  const it = grantGear(s.shared.gear, rollGear({ grade: 'legendary', star: 4, legend: id }, () => 0.5), 0);
  if (it) equipGear(s.shared.gear, it.uid, g.kind === 'armor' ? 'armor' : g.kind === 'weapon' ? 'weapon' : acc);
};
const noTraits = (s: SaveData): void => { const l = s.evolution.abilities; if (l) for (const id of [...(l.detached ?? [])]) unequipDetach(l, id); };
type Var = { key: string; make: (s: SaveData) => void };
const vars: Var[] = [];
if (only.includes('legend')) vars.push({ key: '전설|없음', make: strip }, ...GEAR_LEGENDS.map((g) => ({ key: `전설|${g.name}`, make: (s: SaveData) => { strip(s); wear(s, g.id); } })));
if (only.includes('title')) vars.push({ key: '칭호|없음', make: (s) => { strip(s); } }, ...TITLES.filter((t) => t.effects?.length).map((t) => ({ key: `칭호|${t.id}`, make: (s: SaveData) => { strip(s); s.titles.push({ titleId: t.id, at: 0, seen: true } as SaveData['titles'][number]); s.titleWorn = t.id; } })));
if (only.includes('trait')) vars.push({ key: '특성|없음', make: (s) => { strip(s); noTraits(s); } }, ...DETACH_TRAITS.map((t) => ({ key: `특성|${t.name}`, make: (s: SaveData) => { strip(s); noTraits(s); const l = s.evolution.abilities; if (l) equipDetach(l, [t.id], t.id); } })));
if (only.includes('pair')) for (const a of GEAR_LEGENDS.filter((g) => g.kind === 'armor')) for (const b of GEAR_LEGENDS.filter((g) => g.kind === 'accessory')) vars.push({ key: `짝|${a.name} + ${b.name}`, make: (s) => { strip(s); wear(s, a.id); wear(s, b.id); } });
if (only.includes('set')) {
  const names = (kind: string): string[] => GEAR_LEGENDS.filter((g) => g.kind === kind && !g.unique.some((f) => f.kind === 'critSpawn')).map((g) => g.name);
  const acc = names('accessory');
  const all = names('armor').flatMap((a) => acc.flatMap((x, i) => acc.slice(i + 1).flatMap((y, j) => acc.slice(i + j + 2).map((z) => [a, x, y, z]))));
  const list = arg('sets') ? arg('sets').split(';').map((x) => x.split('+')) : all.filter((x) => !arg('with') || x.includes(arg('with')));
  for (const set of list) vars.push({ key: `조합|${set.join(' + ')}`, make: (s) => { strip(s); set.filter((n) => n !== '-').forEach((n, i) => wear(s, GEAR_LEGENDS.find((g) => g.name === n)!.id, `acc${Math.max(1, i)}` as 'acc1')); } });
}

if (!arg('shard')) {
  const outs = await Promise.all(Array.from({ length: WORKERS }, (_, i) => new Promise<string>((ok, no) => {
    const c = spawn(path.resolve('node_modules/.bin/vite-node'), ['scripts/combo-sweep.ts', '--', ...argv, `--shard=${i}`], { stdio: ['ignore', 'pipe', 'inherit'] });
    let o = '';
    c.stdout.on('data', (d: Buffer) => { o += d.toString(); });
    c.on('close', (code) => (code === 0 ? ok(o) : no(new Error(`워커 ${i} 실패 ${code}`))));
  })));
  const sum = new Map<string, { w: number; n: number }>();
  for (const l of outs.flatMap((o) => o.trim().split('\n').filter(Boolean))) { const r = JSON.parse(l) as { key: string; w: number; n: number }; const c = sum.get(r.key) ?? { w: 0, n: 0 }; c.w += r.w; c.n += r.n; sum.set(r.key, c); }
  console.log(`${STAGE} ${diff} 첫 시도 승률 (소모품·펫 없음)`);
  for (const g of new Set(vars.map((v) => v.key.split('|')[0]!))) {
    console.log(`[${g}]`);
    for (const [k, c] of [...sum].filter(([k]) => k.startsWith(`${g}|`)).sort((a, b) => b[1].w / b[1].n - a[1].w / a[1].n)) console.log(`  ${k.split('|')[1]} ${Math.round((c.w / c.n) * 100)}% (${c.n}판)`);
  }
} else {
  const files = fs.readdirSync(DIR).filter((f) => /^p\d+\.json$/.test(f)).filter((_, i) => i % WORKERS === Number(arg('shard')));
  for (const f of files) {
    const d = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')) as PlayerFile, src = arg('grow') ? growBody(d.final, { rebirths: Number(arg('grow').split(',')[0]), hogyoku: Number(arg('grow').split(',')[1] ?? 0) }) : bodyFor(d, STAGE, diff).save;
    for (const v of vars) {
      const s = structuredClone(src);
      v.make(s);
      let w = 0;
      for (let k = 0; k < K; k++) if (cleared(runStage(s, STAGE, 1700000 + d.player * 1009 + k * 7919, diff))) w++;
      console.log(JSON.stringify({ key: v.key, w, n: K }));
    }
  }
}
