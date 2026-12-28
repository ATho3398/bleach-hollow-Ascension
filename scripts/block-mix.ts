// 블록 칸 구성 비교 (GDD 7-6·8-3, C.980): 같은 몸·같은 스테이지에서 칸 구성만 바꿔 승률·전투 시간·메인 등장 % 를 잰다 — 나오는 블록 종류가 가장 적은 조합(노멀 진화체 + 빈 블록 + 메인 블록 확률)이 얼마나 센지.
// 실행: npx vite-node scripts/block-mix.ts -- --dir=<story-sweep bodies 폴더> [--stages=8-3,8-6,8-9 --k=2 --diff=hard --mixes=비움,1칸,2칸,3칸 --seat=0.1 --fam=0.3 (노멀 칸 배율·계열 겹침을 측정에만 덮어씀)]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { BALANCE } from '../src/config/balance';
import { getTrait, TRAITS } from '../src/data/traits';
import { gainTrait, newBuild, setBlank, slotKind } from '../src/engine/absorb';
import { mainShareOf, spawnTableOf } from '../src/engine/combat';
import { emptyCarry } from '../src/engine/gear';
import { setForm } from '../src/engine/testMode';
import { syncTrackFormMain, type SaveData } from '../src/game';
import { bodyParamsOf, withCarry } from '../src/home';
import { loadoutCarry } from '../src/weapon';
import { bodyFor, type PlayerFile } from './lib/storyBodies';
import { cleared, runStage } from './lib/storyChain';

const argv = process.argv.slice(2).filter((a) => a !== '--');
const arg = (k: string, d = ''): string => argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const DIR = arg('dir'), K = Number(arg('k', '2')), STAGES = arg('stages', '8-3,8-6,8-9').split(','), WORKERS = 4;
const FORMS = arg('forms', 't4:fire:physical,t4:water:special,t4:thunder:mixed,t4:earth:physical,t4:normal:physical,t4:normal:special').split(',');
const diff = arg('diff', 'normal') as 'normal' | 'hard';
if (arg('seat')) (BALANCE.provisional.absorb.enhance as { basicPerEmptySlot: number }).basicPerEmptySlot = Number(arg('seat'));
if (arg('fam')) (BALANCE.provisional.combat as { familySpawnSlowdown: number }).familySpawnSlowdown = Number(arg('fam'));
const BONUS = Number(arg('bonus', '0.2')); // 코등이 +100 = 10%p + 장신구·각인석
const ELS = ['fire', 'water', 'thunder', 'earth'];
const FAM = [...new Set(TRAITS.map((t) => t.family).filter((f): f is string => !!f))].sort();
const blockOf = (el: string, fam: string): string => TRAITS.find((t) => t.kind === 'skill' && !t.boss && t.role === 'attack' && t.element === el && t.family === fam)!.id;

/** 칸 구성: 메인 계열 m · 메인 속성 el → 끼울 블록 (같은 블록은 한 칸에만). '종류 최소' = 노멀 자리 하나를 빈 블록으로 막고 나머지를 비움 + 메인 블록 확률 +BONUS */
function mixes(el: string, m: string): Record<string, { ids: string[]; blank?: boolean; bonus?: number; main?: number }> {
  const others = FAM.filter((f) => f !== m), rest = ELS.filter((e) => e !== el), own = el === 'normal' ? 'fire' : el;
  // 채우는 순서 = 자기 속성 다른 계열 둘 → 다른 속성 메인 계열 (노멀 진화체는 착용 불가 자리가 있어 2칸이 끝)
  const three = [blockOf(own, others[0]!), blockOf(own, others[1]!), blockOf(rest[0]!, m)];
  return {
    '비움': { ids: [] },
    '1칸': { ids: three.slice(0, 1) },
    '2칸': { ids: three.slice(0, 2) },
    '3칸': { ids: three },
    '빈 블록': { ids: [], blank: true },
    '빈 블록 + 메인 확률': { ids: [], blank: true, bonus: BONUS },
    '3칸 + 메인 확률': { ids: three, bonus: BONUS },
    ...Object.fromEntries([40, 50, 60, 75, 80, 100].map((n) => [`메인 ${n}%`, { ids: [], blank: n >= 60, main: n / 100 }])), // 서브는 노멀 그대로, 60% 부터 빈 블록 + 옵션으로 맞춤
  };
}

if (!arg('shard')) {
  const outs = await Promise.all(Array.from({ length: WORKERS }, (_, i) => new Promise<string>((ok, no) => {
    const c = spawn(path.resolve('node_modules/.bin/vite-node'), ['scripts/block-mix.ts', '--', ...argv, `--shard=${i}`], { stdio: ['ignore', 'pipe', 'inherit'] });
    let o = '';
    c.stdout.on('data', (d: Buffer) => { o += d.toString(); });
    c.on('close', (code) => (code === 0 ? ok(o) : no(new Error(`워커 ${i} 실패 ${code}`))));
  })));
  const rows = outs.flatMap((o) => o.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l) as { form: string; mix: string; win: number; n: number; secs: number; fights: number; uses: number; chain3: number; main: number }));
  for (const form of FORMS) for (const mix of new Set(rows.map((r) => r.mix))) {
    const r = rows.filter((x) => x.form === form && x.mix === mix), s = (f: (x: (typeof r)[0]) => number) => r.reduce((a, x) => a + f(x), 0);
    console.log(`${form.padEnd(20)} ${mix.padEnd(16)} 승률 ${((s((x) => x.win) / s((x) => x.n)) * 100).toFixed(0).padStart(3)}% (${s((x) => x.n)}판) · 전투 ${(s((x) => x.secs) / s((x) => x.fights)).toFixed(1)}초 · 3체인 ${((s((x) => x.chain3) / Math.max(1, s((x) => x.uses))) * 100).toFixed(0)}% · 메인 ${((s((x) => x.main) / r.length) * 100).toFixed(1)}%`);
  }
} else {
  const me = Number(arg('shard'));
  const files = fs.readdirSync(DIR).filter((f) => /^p\d+\.json$/.test(f)).sort();
  files.filter((_, i) => i % WORKERS === me).forEach((f) => {
    const d = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')) as PlayerFile;
    for (const form of FORMS) {
      const s: SaveData = structuredClone(bodyFor(d, STAGES[0]!, 'normal').save);
      setForm(s, form, 0);
      const enhance = { ...(s.build.enhance ?? {}) };
      const top = Math.max(0, ...Object.values(enhance));
      const el = form.split(':')[1]!, main = s.build.main;
      if (!main) throw new Error(`메인 없음 ${form}`);
      for (const [mix, { ids, blank, bonus, main: want }] of Object.entries(mixes(el, getTrait(main).family!)).filter(([k]) => !arg('mixes') || arg('mixes').split(',').includes(k))) {
        const t = structuredClone(s);
        t.build = newBuild();
        for (const e of [...ELS, 'normal']) (t.build.enhance ??= {})[e] = Math.round(top / 2); // 속성 강화 차이를 없애 구성만 비교
        syncTrackFormMain(t);
        for (const id of ids) gainTrait(t.build, id);
        if (blank) setBlank(t.build, t.build.slots.findIndex((_, i) => slotKind(t.build, i) === 'basic'));
        const gear = { ...emptyCarry(), ...structuredClone(loadoutCarry(t) ?? {}) };
        const shareNow = (): number => mainShareOf(spawnTableOf(withCarry(bodyParamsOf(t), gear)).entries);
        gear.blockShare = (gear.blockShare ?? 0) + (bonus ?? 0);
        if (want !== undefined) { gear.blockShare = 0; const base = shareNow(); if (base > want + 0.001) continue; gear.blockShare = want - base; }
        const row = { form, mix, win: 0, n: 0, secs: 0, fights: 0, uses: 0, chain3: 0, main: shareNow() };
        for (const st of STAGES) for (let k = 0; k < K; k++) {
          const e = runStage(t, st, 900000 + d.player * 1009 + k * 7919, diff, {}, false, gear);
          row.n++; if (cleared(e)) row.win++;
          for (const b of e.battles) { row.uses += b.blocksByChain.reduce((a, n) => a + n, 0); row.chain3 += b.blocksByChain[2] ?? 0; }
          for (const b of e.battles) if (b.won) { row.secs += b.durationSeconds ?? 0; row.fights++; }
        }
        console.log(JSON.stringify(row));
      }
    }
  });
}
