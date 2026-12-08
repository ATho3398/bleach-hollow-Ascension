// C.733 측정 (GDD 6-17 v6.463 한 모험 = 여러 바퀴): 1-1 일반, 갓 1단계 몸(새 세이브) 봇이 한 모험을 끝까지 — 바퀴 끝 창 자동 규칙(체력 30% 아래 귀환, autoRun.returnHpBelow)
// 과 '늘 계속' 두 정책. 끝난 이유·클리어까지 바퀴·시간(걷기 + 전투). 실행: npx vite-node scripts/c731-stage-laps.ts [-- --n=200 --stage=1-1]
import { BALANCE } from '../src/config/balance';
import { createExpedition, playExpedition } from '../src/engine/expedition';
import { newSaveData } from '../src/game';
import { getStage } from '../src/data/adventure';

const args = process.argv.slice(2).join(' ');
const N = Number(/--n=(\d+)/.exec(args)?.[1] ?? 200);
const STAGES = (/--stages=([\d,-]+)/.exec(args)?.[1] ?? '1-1,1-3,1-4').split(',');
let STAGE = '1-1';
let MODE: 'stage' | 'endless' = 'stage';

function one(seed: number, minHp: number | undefined) {
  const s = newSaveData('hollow', 0);
  const exp = createExpedition({ factionId: 'hollow', seed, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id: STAGE, diff: 'normal', ...(MODE === 'endless' ? { mode: 'endless' as const } : {}) }, branch: { auto: true } });
  playExpedition(exp, { returnAfterLap: 1, absorb: 'absorb', ...(minHp !== undefined ? { minContinueHp: minHp } : {}) });
  const battleSec = exp.battles.reduce((a, b) => a + (b.durationSeconds ?? 0), 0);
  return { laps: exp.stage?.run ?? 1, reason: exp.endReason!, min: (exp.elapsedSeconds + battleSec) / 60, battles: exp.battles.length };
}
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const r2 = (x: number) => Math.round(x * 100) / 100;
function policy(minHp: number | undefined) {
  const rs = Array.from({ length: N }, (_, i) => one(7000 + i * 31, minHp));
  const clear = rs.filter((r) => r.reason === 'map-clear');
  const reasons: Record<string, number> = {};
  for (const r of rs) reasons[r.reason] = (reasons[r.reason] ?? 0) + 1;
  const lapHist: Record<number, number> = {};
  for (const r of clear) lapHist[r.laps] = (lapHist[r.laps] ?? 0) + 1;
  return {
    endReasons: reasons, clearRate: r2(clear.length / N),
    clear: { avgLaps: r2(avg(clear.map((r) => r.laps))), avgMin: r2(avg(clear.map((r) => r.min))), avgBattles: r2(avg(clear.map((r) => r.battles))), lapHist },
    all: { avgLaps: r2(avg(rs.map((r) => r.laps))), avgMin: r2(avg(rs.map((r) => r.min))) },
  };
}
const out: Record<string, unknown> = {};
for (const id of STAGES) { STAGE = id; MODE = 'stage'; out[`${id} 스테이지(${getStage(id)!.laps}바퀴)`] = { auto30: policy(BALANCE.provisional.autoRun.returnHpBelow) }; }
// 무한 모드 1-1 (엔진만): 보스를 잡으면 클리어가 아니라 바퀴 끝 창 — 봇은 늘 계속이라 쓰러지거나 귀환할 때까지. 참고용(보스까지 바퀴는 c702 확률표)
console.log(JSON.stringify({ n: N, ...out }, null, 2));
