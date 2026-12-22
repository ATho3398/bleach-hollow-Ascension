// 구간 story · content — 스토리 이어 깨기 승률·권장 전투력, 탑·요일던전·보스전·토벌전·번호 쟁탈전 (GDD 6-8·7-16, C.960)

import { BALANCE } from '../../src/config/balance';
import { CHAPTERS, STAGES } from '../../src/data/adventure';
import { stageRecommendedPower } from '../../src/engine/expedition';
import { contentCells } from '../lib/contentChain';
import { bodyFor, type PlayerFile } from '../lib/storyBodies';
import { storyTargetOf } from '../lib/storyTarget';
import { chainPlayerOf, cleared, playChain, runStage } from '../lib/storyChain';
import { want } from './args';
import { failures } from './guards';

/** 이어 깨기 봇 48명 = 종족 2 × 타입 3 × 진화체 고르기 순서 8(속성 8종) 한 바퀴. 봇마다 실력 차(진화체·장비 운)가 커서 24명이면 챕터 평균이 ±10%p 넘게 흔들리고,
 *  번호 0~11 만 쓰면 무속성·물 진화체뿐이라 전체보다 10%p 낮게 나온다 (C.960 측정) */
const PLAYERS: readonly number[] = Array.from({ length: 48 }, (_, i) => i);
const growAll = (): PlayerFile[] => PLAYERS.map((p) => {
  const f: PlayerFile = { player: p, entries: [], final: null as unknown as PlayerFile['final'] };
  f.final = playChain({ ...chainPlayerOf(p), onEntry: (b) => f.entries.push(b) }).save;
  return f;
});
const pct = (x: number): string => `${Math.round(x * 100)}%`;

export function runStory(): void {
  // ── 스토리 회귀 가드 (C.960): 봇이 스테이지마다 '처음 닿은 몸'으로 스테이지 전체(출발 → 보스방, 체력 이어짐, 소모품·펫 없음)를 깨는 승률이 목표(balance adventure.storyTarget)에서
  // 벗어나지 않나. 표본이 작아(스테이지당 48판) 스테이지 하나는 넓게, 챕터 평균은 좁게 본다. 4단계 뒤도 보류 없이 실패로 친다. 자세한 표 = scripts/story-sweep.ts ──
  if (!want('story')) return;
  const G = BALANCE.provisional.adventure.storyGuard;
  const files = growAll();
  for (const diff of ['normal', 'hard'] as const) {
    const K = 1;
    console.log(`\n스토리 ${diff === 'normal' ? '일반' : '어려움'} 첫 시도 승률 (이어 깨기 봇 ${PLAYERS.length}명 × ${K}판, 소모품·펫 없음 — 괄호 = 목표)`);
    let greenW = 0, greenN = 0;
    for (const c of CHAPTERS) {
      const cells: string[] = [];
      let sum = 0, goal = 0, prev = 1;
      for (const st of c.stages) {
        let w = 0, n = 0;
        for (const f of files) {
          const b = bodyFor(f, st.id, diff);
          for (let k = 0; k < K; k++) {
            const ok = cleared(runStage(b.save, st.id, 500000 + b.player * 1009 + k * 7919, diff));
            n++; if (ok) w++;
            if (b.power >= stageRecommendedPower(st.id, diff)) { greenN++; if (ok) greenW++; }
          }
        }
        const win = w / n, t = storyTargetOf(st.id);
        sum += win; goal += t;
        cells.push(`${st.id} ${pct(win)}(${pct(t)})`);
        if (Math.abs(win - t) > G.stageTol[diff]) failures.push(`스토리 ${diff} ${st.id} 첫 시도 승률 ${pct(win)} (목표 ${pct(t)} ± ${pct(G.stageTol[diff])})`);
        if (win === 0 && prev === 0) failures.push(`스토리 ${diff} ${st.id} 까지 0% 가 이어짐`);
        prev = win;
      }
      const m = c.stages.length;
      console.log(`  ${c.no}챕터 평균 ${pct(sum / m)}(${pct(goal / m)}): ${cells.join(' · ')}`);
      if (Math.abs(sum - goal) / m > G.chapterTol) failures.push(`스토리 ${diff} ${c.no}챕터 평균 승률 ${pct(sum / m)} (목표 ${pct(goal / m)} ± ${pct(G.chapterTol)})`);
    }
    console.log(`  권장 전투력 초록 몸의 승률 ${greenN ? pct(greenW / greenN) : '-'} (${greenN}판, 가드 ${pct(G.greenMin)} 이상)`);
    if (greenN >= 50 && greenW / greenN < G.greenMin) failures.push(`스토리 ${diff} 권장 전투력 초록 몸 승률 ${pct(greenW / greenN)} < ${pct(G.greenMin)}`);
  }
  for (let i = 1; i < STAGES.length; i++) for (const d of ['normal', 'hard'] as const) if (stageRecommendedPower(STAGES[i]!.id, d) < stageRecommendedPower(STAGES[i - 1]!.id, d)) failures.push(`권장 전투력 ${d} ${STAGES[i]!.id} 가 앞 스테이지보다 낮음`);
}

export function runContent(): void {
  // ── 다른 콘텐츠: 장비까지 낀 같은 봇 몸 (맨몸 대표 몸으로 재던 탑·요일던전·번호 쟁탈전 가드를 옮김) ──
  if (!want('content')) return;
  const G = BALANCE.provisional.adventure.storyGuard, files = growAll();
  const lines = new Map<string, string[]>();
  for (const c of contentCells()) {
    const K = c.group === 'rank' ? 3 : 1;
    let w = 0;
    for (const f of files) { const s = c.body(f); for (let k = 0; k < K; k++) if (c.play(s, 300000 + f.player * 1009 + k * 7919 + c.order * 31).win) w++; }
    const win = w / (files.length * K);
    const [lo, hi] = G.content[c.group === 'tower' ? (c.label.includes('보스') ? 'towerBoss' : c.label.includes('강적') ? 'towerElite' : 'towerNormal') : c.group === 'rank' ? (c.id === '10' ? 'rank10' : c.id === '1' ? 'rank1' : 'rank') : c.group] ?? [0, 1];
    const wall = G.walls.includes(c.id) && (c.group === 'boss' || c.group === 'raid' || c.group === 'tower');
    lines.set(c.group, [...(lines.get(c.group) ?? []), `${c.label.replace(/^\S+ /, '')} ${pct(win)}`]);
    if (!wall && (c.diff === undefined || c.diff === 2) && (win < lo || win > hi)) failures.push(`${c.label} 승률 ${pct(win)} (가드 ${pct(lo)}~${pct(hi)})`);
  }
  console.log('\n다른 콘텐츠 승률 (같은 봇, 그 콘텐츠 기준 스테이지를 막 깬 몸)');
  for (const [k, v] of lines) console.log(`  ${k}: ${v.join(' · ')}`);
}
