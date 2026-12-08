// C.731 측정 (GDD 6-17 자동 진행 ② 자동 블록): 자동 진행 원정(갈림길·흡수 자동)에서 전투를 자동 조종(createAutoPilot)으로 — 자동 블록 켜기/끄기 비교.
// 전투마다 블록 사용 수·3체인 수·전투 시간·승패. 실행: npx vite-node scripts/c731-auto-blocks-sim.ts [-- --n=20]
import { createExpedition, playExpedition, type ExpeditionState } from '../src/engine/expedition';
import { BASIC_GUARD_ID, myBlockRuleOf, playCombatAuto, type CombatState } from '../src/engine/combat';
import { newSaveData } from '../src/game';

const args = process.argv.slice(2).join(' ');
const N = Number(/--n=(\d+)/.exec(args)?.[1] ?? 20);
const STAGES = ['1-1', '1-4', '2-1'];

type Tot = { battles: number; won: number; blocks: number; chain3: number; sec: number };
function run(stage: string, seed: number, blocks: boolean, tot: Tot) {
  const s = newSaveData('hollow', 0);
  let exp: ExpeditionState | null = null;
  const playBattle = (cs: CombatState) => {
    const rule = myBlockRuleOf(cs.params, { enhance: exp!.build.enhance });
    // 막기 버튼(같은 'block' 사건)은 세지 않는다
    playCombatAuto(cs, { blocks, rule }, (st) => {
      for (const e of st.events) if (e.kind === 'block' && e.traitId !== BASIC_GUARD_ID) { tot.blocks++; if (e.chain >= 3) tot.chain3++; }
    });
    tot.battles++;
    if (cs.status === 'won') tot.won++;
    tot.sec += cs.tick * cs.params.tickSeconds;
  };
  exp = createExpedition({ factionId: 'hollow', seed, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id: stage, diff: 'normal', run: 1 }, branch: { auto: true } });
  playExpedition(exp, { returnAfterLap: 1, absorb: 'absorb', playBattle });
}
const out: Record<string, unknown> = {};
for (const stage of STAGES) {
  for (const blocks of [true, false]) {
    const tot: Tot = { battles: 0, won: 0, blocks: 0, chain3: 0, sec: 0 };
    for (let i = 0; i < N; i++) run(stage, 7000 + i, blocks, tot);
    out[`${stage} ${blocks ? '켜기' : '끄기'}`] = {
      runs: N, battles: tot.battles, winRate: +(tot.won / tot.battles).toFixed(3),
      blocksPerBattle: +(tot.blocks / tot.battles).toFixed(2), chain3PerBattle: +(tot.chain3 / tot.battles).toFixed(2),
      avgBattleSec: +(tot.sec / tot.battles).toFixed(1),
    };
  }
}
console.log(JSON.stringify(out, null, 2));
