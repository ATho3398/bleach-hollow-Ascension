// 구간 story · content — 스토리 이어 깨기 승률·권장 전투력, 탑·요일던전·보스전·토벌전·번호 쟁탈전 (GDD 6-8·7-16, C.960)

import { guardBand } from '../lib/guardExceptions';
import { BALANCE } from '../../src/config/balance';
import { CHAPTERS, STAGES } from '../../src/data/adventure';
import { stageRecommendedPower } from '../../src/engine/expedition';
import { contentCells } from '../lib/contentChain';
import { bodyFor, type PlayerFile } from '../lib/storyBodies';
import { storyTargetOf } from '../lib/storyTarget';
import { chainPlayerOf, cleared, playChain, runStage } from '../lib/storyChain';
import { playTrial, trialBody } from '../lib/ascensionBot';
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
        const [sLo, sHi] = guardBand(`스토리 ${diff} ${st.id}`, -G.stageTol[diff], G.stageTol[diff]); // 칸 하나만의 예외 (C.989)
        if (win - t < sLo || win - t > sHi) failures.push(`스토리 ${diff} ${st.id} 첫 시도 승률 ${pct(win)} (목표 ${pct(t)} ${pct(sLo)} ~ +${pct(sHi)})`);
        if (win === 0 && prev === 0) failures.push(`스토리 ${diff} ${st.id} 까지 0% 가 이어짐`);
        prev = win;
      }
      const m = c.stages.length;
      console.log(`  ${c.no}챕터 평균 ${pct(sum / m)}(${pct(goal / m)}): ${cells.join(' · ')}`);
      const [cLo, cHi] = guardBand(`스토리 ${diff} ${c.no}챕터`, -G.chapterTol, G.chapterTol), gap = (sum - goal) / m;
      if (gap < cLo || gap > cHi) failures.push(`스토리 ${diff} ${c.no}챕터 평균 승률 ${pct(sum / m)} (목표 ${pct(goal / m)} ${pct(cLo)} ~ +${pct(cHi)})`);
    }
    console.log(`  권장 전투력 초록 몸의 승률 ${greenN ? pct(greenW / greenN) : '-'} (${greenN}판, 가드 ${pct(G.greenMin)} 이상)`);
    if (greenN >= 50 && greenW / greenN < G.greenMin) failures.push(`스토리 ${diff} 권장 전투력 초록 몸 승률 ${pct(greenW / greenN)} < ${pct(G.greenMin)}`);
  }
  // 아란칼화 / 만해 구상화 도전 (GDD 8-5, C.1008): 4단계에 처음 닿은 몸 · 소모품 없음 — 목표 '가짜 5 + 진짜 1' 완주 50~65%, 첫 판에 진짜 85% 이상
  const T = BALANCE.provisional.ascension.trial, K = 2, all = { first: 0, full: 0, n: 0 };
  for (const [name, odd] of [['호로', 0], ['사신', 1]] as const) {
    let first = 0, full = 0, n = 0;
    const secs: [number[], number[]] = [[], []];
    for (const f of files.filter((x) => x.player % 2 === odd)) {
      const body = trialBody(f);
      for (let k = 0; k < K; k++) {
        const seed = 700000 + f.player * 1009 + k * 7919;
        const a = playTrial(body, seed, 0), b = playTrial(body, seed + 5, T.hintAfter);
        n++; if (a.win) first++; if (b.win) full++;
        secs[0].push(...b.secs.slice(0, T.hintAfter)); secs[1].push(...a.secs);
      }
    }
    const mid = (a: number[]): string => `${(a.sort((x, y) => x - y)[a.length >> 1] ?? 0).toFixed(0)}초`;
    console.log(`  해방 도전 ${name}: 첫 판에 진짜 ${pct(first / n)} · 가짜 ${T.hintAfter} + 진짜 1 완주 ${pct(full / n)} · 전투 시간(가운데 값) 가짜 ${mid(secs[0])} 진짜 ${mid(secs[1])} (${n}판)`);
    all.first += first; all.full += full; all.n += n;
  }
  if (all.first / all.n < 0.8) failures.push(`해방 도전 첫 판에 진짜 승률 ${pct(all.first / all.n)} < 80%`);
  if (all.full / all.n < 0.4 || all.full / all.n > 0.75) failures.push(`해방 도전 완주 승률 ${pct(all.full / all.n)} (가드 40~75%)`);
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
    const [lo0, hi0] = G.content[c.group === 'tower' ? (c.label.includes('보스') ? 'towerBoss' : c.label.includes('강적') ? 'towerElite' : 'towerNormal') : c.group === 'rank' ? (c.id === '10' ? 'rank10' : c.id === '1' ? 'rank1' : 'rank') : c.group] ?? [0, 1];
    const [lo, hi] = c.diff === undefined ? guardBand(`콘텐츠 ${c.group} ${c.id}`, lo0, hi0) : [lo0, hi0]; // 칸 하나만의 예외 (C.989)
    const wall = G.walls.includes(c.id) && (c.group === 'boss' || c.group === 'raid' || c.group === 'tower');
    lines.set(c.group, [...(lines.get(c.group) ?? []), `${c.label.replace(/^\S+ /, '')} ${pct(win)}`]);
    if (!wall && (c.diff === undefined || c.diff === 2) && (win < lo || win > hi)) failures.push(`${c.label} 승률 ${pct(win)} (가드 ${pct(lo)}~${pct(hi)})`);
  }
  console.log('\n다른 콘텐츠 승률 (같은 봇, 그 콘텐츠 기준 스테이지를 막 깬 몸)');
  for (const [k, v] of lines) console.log(`  ${k}: ${v.join(' · ')}`);
}
