// 주의 (C.960): 여기 몸은 장비 없는 사다리 몸이라 승률이 실제보다 낮다 — 번호별 세기를 맞출 때는 scripts/content-sweep.ts --only=rank, 이 파일은 규칙 켬/끔·몸별 비교용
// 번호 쟁탈전·진급 시험 규칙 승률 측정 (GDD 11-2, U-08). 번호마다 권장 칸 몸(balance.ts 가드와 같은 몸)으로 사람형 봇 승률·시간·몸별 승수를 잰다.
// 쓰기: npx vite-node scripts/rank-rules-check.ts -- [번호,번호…] [시드 수] [모드]
//  모드: check(기본) 규칙 켬·끔·소모품 든 몸 비교 / rungs 다음 칸 몸까지(특정 빌드에 불가능한지) / tune 체력 배율 후보마다 목표 승률에 맞는 공격 배율 찾기
// 번호를 나눠 여러 개를 같이 돌리면 빠르다
import { RANK_HOLDERS } from '../src/data/ranks';
import { holderRA } from '../src/engine/rank';
import { cellSecs, cellWin, measureHolder, rungForHolder, type HolderCell } from './lib/ladder';

const args = process.argv.slice(2).filter((a) => a !== '--');
const ranks = (args[0] ?? '10,9,8,7,6,5,4,3,2,1').split(',').map(Number);
const seeds = Number(args[1] ?? 20);
const mode = args[2] ?? 'check';
/** 번호별 목표 승률 (10번 60%↑ · 1번 20~30% · 올라갈수록 내려감) */
const TARGET: Record<number, number> = { 10: 0.8, 9: 0.73, 8: 0.67, 7: 0.61, 6: 0.55, 5: 0.49, 4: 0.43, 3: 0.37, 2: 0.31, 1: 0.25 };
const show = (c: HolderCell): string => `${(cellWin(c) * 100).toFixed(1)}% ${cellSecs(c).toFixed(1)}초`;
const by = (c: HolderCell): string => c.byBody.map((b) => b.w).join('·');

for (const n of ranks) {
  const h = RANK_HOLDERS.find((x) => x.rank === n)!;
  const base = 9000 + n * 100;
  const head = `No.${n} ${rungForHolder(h).id} R${holderRA(h).R.toFixed(0)}`;
  if (mode === 'tune') {
    for (const hp of (args[3] ?? '1,1.3,1.6,2').split(',').map(Number)) {
      let lo = 0.3, hi = 2.2;
      for (let i = 0; i < 6; i++) {
        const mid = (lo + hi) / 2;
        if (cellWin(measureHolder(h, seeds, base, { scale: { hp, attack: mid } })) > TARGET[n]!) lo = mid; else hi = mid;
      }
      const attack = Math.round(((lo + hi) / 2) * 100) / 100;
      const c = measureHolder(h, seeds, base, { scale: { hp, attack } });
      const off = measureHolder(h, seeds, base, { scale: { hp, attack }, noRule: true });
      console.log(`${head} 체력 ×${hp} 공격 ×${attack}: ${show(c)} · 규칙 없으면 ${show(off)} · 몸별 ${by(c)}`);
    }
  } else if (mode === 'rungs') {
    for (const rung of ['L4', 'L5', 'L6', 'L7', 'L8', 'L9', 'L10']) { const c = measureHolder(h, seeds, base, { rung }); console.log(`${head} · 몸 ${rung}: ${show(c)} · 몸별 ${by(c)}`); }
  } else {
    const c = measureHolder(h, seeds, base);
    console.log(`${head} 규칙 ${show(c)} · 규칙 없음 ${show(measureHolder(h, seeds, base, { noRule: true }))} · 소모품 든 몸 ${show(measureHolder(h, seeds, base, { item: true }))} · 몸별(${seeds}판) ${by(c)}`);
  }
}
