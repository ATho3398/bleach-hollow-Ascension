// 빈 블록 얻는 조건이 실제로 되나 (GDD 8-3, C.983): 봇 몸으로 그 챕터 보스전을 블록 0번(일반 공격·막기·해방만)으로 치러, 게임 판정(checkBlankBlock)으로 얻는 비율을 센다. 앞 전투는 평소대로(--whole = 모험 내내 블록 0번)
// 실행: npx vite-node scripts/blank-block-check.ts -- --dir=<story-sweep bodies 폴더> [--stages=8-12 --n=24 --whole --shard=0/4]
import fs from 'node:fs';
import { BOSSES } from '../src/data/bosses';
import { botInput, elapsedSeconds, playCombatHuman, step, withExecuteGuard, type CombatState } from '../src/engine/combat';
import { checkBlankBlock } from '../src/game';
import { growBody, type Grow, type PlayerFile } from './lib/storyBodies';
import { runStage, type Aid } from './lib/storyChain';

const arg = (k: string, d = ''): string => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const DIR = arg('dir'), N = Number(arg('n', '24')), STAGES = arg('stages', '8-12').split(','), WHOLE = process.argv.includes('--whole'), [me, of] = arg('shard', '0/1').split('/').map(Number) as [number, number];
const GROWS: [string, Grow, Aid][] = [['다 깬 몸', { rebirths: 0, hogyoku: 0 }, {}], ['다 깬 몸 + 물약·펫', { rebirths: 0, hogyoku: 0 }, { item: true, pet: true }], ['환생 1', { rebirths: 1, hogyoku: 0 }, {}], ['환생 3', { rebirths: 3, hogyoku: 0 }, {}], ['환생 5 · 붕옥 30', { rebirths: 5, hogyoku: 30 }, {}]];

/** 블록을 안 누르는 사람: 바가 빈 것처럼 보고 막기·해방·소모품만 */
function playNoBlocks(c: CombatState): void {
  while (c.status === 'playing') {
    step(c, withExecuteGuard(c, botInput({ ...c, tray: [] })));
    c.events.length = 0;
  }
}
for (const st of STAGES) for (const [name, g, aid] of GROWS) {
  let got = 0, n = 0, secs = 0;
  for (let p = me; p < N; p += of) {
    const s = growBody((JSON.parse(fs.readFileSync(`${DIR}/p${p}.json`, 'utf8')) as PlayerFile).final, g);
    const e = runStage(s, st, 700000 + p * 1009, 'normal', aid, false, undefined, (c) => {
      const boss = BOSSES.some((b) => b.id === c.enemy.def.id);
      if (boss || WHOLE) playNoBlocks(c); else playCombatHuman(c);
      if (boss) secs += elapsedSeconds(c);
    });
    delete s.shared.blankBlock;
    n++;
    if (checkBlankBlock(s, e, 1)) got++;
  }
  console.log([st, name, got, n, (secs / n).toFixed(0)].join('\t'));
}
