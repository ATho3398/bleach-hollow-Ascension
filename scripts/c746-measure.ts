// C.746 스토리 맵 평균 걸음·전투 수 재기: 자동 진행(갈림길 고르게 무작위)의 기댓값 — 바퀴마다 걸음 수·전투(battle)·강적(elite)·내용 칸
import { CHAPTERS } from '../src/data/adventure';
import { stageLapMaze } from '../src/data/adventure/maps';
import { mazeTopo, mazeForkCount, type Maze } from '../src/engine/expedition/maze';

export function expectedWalk(m: Maze): { steps: number; battle: number; elite: number; event: number; rest: number; treasure: number } {
  const topo = mazeTopo(m)!;
  const keys = ['battle', 'elite', 'event', 'rest', 'treasure'] as const;
  const E = new Map<string, number[]>();
  for (const id of [...topo].reverse()) {
    const c = m.cells[id]!;
    if (id === m.goal) { E.set(id, [0, 0, 0, 0, 0, 0]); continue; }
    const acc = [0, 0, 0, 0, 0, 0];
    for (const n of c.next) {
      const v = E.get(n)!;
      const nk = m.cells[n]!.kind;
      acc[0]! += (1 + v[0]!) / c.next.length;
      keys.forEach((k, i) => { acc[i + 1]! += ((nk === k ? 1 : 0) + v[i + 1]!) / c.next.length; });
    }
    E.set(id, acc);
  }
  const v = E.get(m.start)!;
  return { steps: v[0]!, battle: v[1]!, elite: v[2]!, event: v[3]!, rest: v[4]!, treasure: v[5]! };
}

if (process.argv.includes('--print')) {
  let tot = { laps: 0, steps: 0, fights: 0, forks: 0 };
  const per: Record<string, number> = {};
  for (const c of CHAPTERS) {
    let cs = 0, cf = 0, cl = 0;
    for (const st of c.stages) {
      const lines: string[] = [];
      let ss = 0;
      for (let lap = 1; lap <= st.laps; lap++) {
        const m = stageLapMaze(st.id, lap)!;
        const e = expectedWalk(m);
        ss += e.steps;
        cs += e.steps; cf += e.battle + e.elite; cl++;
        tot.laps++; tot.steps += e.steps; tot.fights += e.battle + e.elite; tot.forks += mazeForkCount(m);
        lines.push(`${e.steps.toFixed(1)}걸음 전투${e.battle.toFixed(1)} 강적${e.elite.toFixed(1)} 갈림${mazeForkCount(m)}`);
      }
      per[st.id] = Math.round(ss / st.laps);
      console.log(`${st.id} ${st.laps}바퀴: ${lines.join(' | ')}`);
    }
    console.log(`== ${c.no}챕터 바퀴 평균 ${(cs / cl).toFixed(1)}걸음 · 전투+강적 ${(cf / cl).toFixed(2)}`);
  }
  console.log(`전체 바퀴 ${tot.laps} · 평균 ${(tot.steps / tot.laps).toFixed(1)}걸음 · 전투+강적 ${(tot.fights / tot.laps).toFixed(2)} · 갈림길 ${(tot.forks / tot.laps).toFixed(1)}`);
  console.log(JSON.stringify(per));
}

if (process.argv.includes('--fights')) {
  const per: Record<string, number> = {};
  for (const c of CHAPTERS) for (const st of c.stages) {
    let f = 0;
    for (let lap = 1; lap <= st.laps; lap++) { const e = expectedWalk(stageLapMaze(st.id, lap)!); f += e.battle + e.elite; }
    per[st.id] = Math.round(f / st.laps);
  }
  console.log(JSON.stringify(per));
}
