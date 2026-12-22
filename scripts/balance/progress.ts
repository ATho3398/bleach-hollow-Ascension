// 구간 rebirth · policy · tree — 환생, 흡수 정책, 진화 트리

import { BALANCE } from '../../src/config/balance';
import { createExpedition, playExpedition, type ExpeditionState } from '../../src/engine/expedition';
import { FORM_TABLE, formName } from '../../src/data/evolution';
import { analyzeTree, MAX_TIER_INDEX } from '../../src/engine/evolution';
import { nextRunId, performRebirth, recordExpedition } from '../../src/game';
import { want } from './args';
import { failures } from './guards';
import { HUMAN_CONTINUE_HP, avg, botDeck } from './common';
import { CAMPAIGNS, MAX_RUNS, botAscend, campaign, campaignFinalDefeats, campaignFinalRuns, campaignSaves } from './campaign';

/** 환생 */
export function runRebirth(): void {
  // ── 환생 (C.56, GDD 22-7): 위 진화 봇 중 5단계에 닿은 세이브(원정 MAX_RUNS 회를 마친 몸)가 환생(장착 첫 특성 계승)하고 같은 방식으로 다시 5단계까지.
  // 계승 효과 = 노력치 10% 누적 + 특성 1개. 진화 타이밍은 걸음 수라 원정 수는 패배(걸음이 덜 쌓임)로만 달라진다 — 그 차이와 패배 수를 본다. 가드는 없음(보고용)
  if (want('rebirth')) {
    const ready = campaignSaves.filter((s) => s.evolution.tierIndex >= MAX_TIER_INDEX).map((s) => structuredClone(s));
    type LifeStat = { runs: number[]; defeats: number[]; carry: number[]; cap: number[]; reborn: number };
    const lives: LifeStat[] = [];
    // 첫 생: 위 캠페인의 5단계 도달 원정 수·패배 수 (같은 봇·같은 정책)
    ready.forEach((save, i) => {
      for (let life = 1; life <= 3; life++) {
        const st = (lives[life] ??= { runs: [], defeats: [], carry: [], cap: [], reborn: 0 });
        Object.assign(save.nest, { dead: false, collapsed: false }); // 이 봇은 돌봄(빈사·사망)을 안 본다 — 사망하면 환생이 막히므로(GDD 3-6) 치료한 몸으로
        if (!performRebirth(save, 0).ok) break;
        st.carry.push(Object.values(save.evolution.carry ?? {}).reduce((a, b) => a + b, 0));
        st.cap.push(save.evolution.evCapBonus ?? 0);
        let defeats = 0;
        for (let run = 1; run <= MAX_RUNS; run++) {
          save.nest.hunger = 20;
          save.nest.condition = 80;
          save.nest.weakened = false;
          const e = playExpedition(
            createExpedition({
              factionId: 'hollow', seed: (i + 1) * 100003 + life * 1009 + run, runId: nextRunId(save), hunger: save.nest.hunger, condition: save.nest.condition,
              deck: botDeck(save.tiles, 'hollow'), risk: save.nest.risk, build: save.build, evolution: save.evolution,
            }),
            { returnAfterLap: 4, minContinueHp: HUMAN_CONTINUE_HP, absorb: 'absorb' },
          );
          if (e.outcome === 'defeated') defeats++;
          const r = recordExpedition(save, e, 0);
          if (r?.ok && (r.form.id === 'h4:awakened' || r.form.id === 'h4:void')) st.reborn++;
          if (save.evolution.tierIndex >= MAX_TIER_INDEX) {
            botAscend(save);
            st.runs.push(run);
            st.defeats.push(defeats);
            break;
          }
        }
        if (save.evolution.tierIndex < MAX_TIER_INDEX) break;
        // 다음 환생 전 5단계에서 노력치를 채운다 (첫 생 세이브처럼 원정을 더 다닌 몸): 남은 원정만큼 더 다닌다
        for (let run = 1; run <= 6; run++) {
          const e = playExpedition(
            createExpedition({
              factionId: 'hollow', seed: (i + 1) * 7777 + life * 31 + run, runId: nextRunId(save), hunger: 20, condition: 80,
              deck: botDeck(save.tiles, 'hollow'), risk: save.nest.risk, build: save.build, evolution: save.evolution,
            }),
            { returnAfterLap: 4, minContinueHp: HUMAN_CONTINUE_HP, absorb: 'absorb' },
          );
          recordExpedition(save, e, 0);
        }
      }
    });
    const first = campaignFinalRuns;
    const firstDefeats = campaignFinalDefeats;
    console.log(`\n환생 (5단계 세이브 ${ready.length}개가 환생 → 다시 5단계까지, 같은 흡수 봇·4바퀴) — 계승: 노력치 ${BALANCE.provisional.rebirth.evCarryRate * 100}% 누적 + 흡수 블록·속성 강화 전부 · 노력치 상한 = 이번 생 노력치 비례(1회 최대 +${BALANCE.provisional.rebirth.evCapPerRebirth})`);
    console.log(`  첫 생      5단계 평균 ${avg(first).toFixed(2)}번째 원정 · 그때까지 패배 평균 ${avg(firstDefeats).toFixed(2)}회`);
    for (const life of [1, 2, 3]) {
      const st = lives[life];
      if (!st) continue;
      console.log(`  환생 ${life}회 후 5단계 ${st.runs.length}/${ready.length} · 평균 ${avg(st.runs).toFixed(2)}번째 원정 (첫 생 대비 ${(avg(st.runs) - avg(first)).toFixed(2)}) · 패배 평균 ${avg(st.defeats).toFixed(2)}회 · 계승 노력치 합 평균 ${avg(st.carry).toFixed(1)} · 오른 노력치 상한 누적 평균 +${avg(st.cap).toFixed(0)} · 환생 히든 ${st.reborn}`);
    }
  }
}

/** 흡수 정책별 진화 */
export function runPolicy(): void {
  // ── 정책 봇 (C.47): 한 속성만 / 마주 보는 두 원소만 / 노멀만 흡수, 돌보지 않음, 놓아주기 위주. 히든 도달률을 본다 ──
  if (want('policy')) {
    type Policy = { name: string; wanted?: (seed: number) => (exp: ExpeditionState) => boolean; care?: 'good' | 'neglect'; stage?: number; expect?: string };
    const only = (els: string[]) => () => (exp: ExpeditionState) => els.includes(exp.absorbOffer!.element);
    const policies: Policy[] = [
      { name: '물·흙만 흡수', wanted: only(['water', 'earth']), stage: 2, expect: 'h4:fusion:water+earth' },
      { name: '불·뇌만 흡수', wanted: only(['fire', 'thunder']), stage: 2, expect: 'h4:fusion:fire+thunder' },
      // C.220 (GDD 126장): 혈은 4단계 일반(물리 하나) · 노멀 순수형 삭제 · 망한 진화체(3단계) · 절제형은 4단계
      { name: '혈+불만 흡수', wanted: only(['blood', 'fire']), stage: 2, expect: 't4:blood:physical' },
      { name: '물·흙 섞어 흡수', wanted: only(['water', 'earth']), stage: 1, expect: 'h3:passage' },
      { name: '돌보지 않음', care: 'neglect', expect: 'h3:fail' },
      { name: '대부분 놓아줌', wanted: (seed) => (exp) => (exp.absorbRecords.length * 7 + seed) % 4 === 0, stage: 2, expect: 'h4:restraint' },
    ];
    console.log(`\n정책 봇 진화 (봇 ${CAMPAIGNS}명 × 4바퀴 원정 최대 ${MAX_RUNS}회, 정책은 노리는 단계에서만) — 히든 도달 (그 정책이 노리는 히든 / 전체 히든)`);
    for (const pol of policies) {
      const st = campaign({ absorbWanted: pol.wanted, care: pol.care, stage: pol.stage });
      const all = Object.values(st.formCounts).flatMap((c) => Object.entries(c));
      const target = all.filter(([id]) => id === pol.expect).reduce((a, [, n]) => a + n, 0);
      const hiddenTop = all.filter(([id]) => FORM_TABLE.find((f) => f.id === id)?.hidden).sort((a, b) => b[1] - a[1]).map(([id, n]) => `${formName(FORM_TABLE.find((f) => f.id === id)!, 'hollow')} ${n}`).join(' · ');
      console.log(`  ${pol.name.padEnd(10)} 노림 ${pol.expect} ${target}/${CAMPAIGNS} · 히든 ${st.hidden}/${st.evolutions} · 5단계 ${st.finalRuns.length}/${CAMPAIGNS} — ${hiddenTop || '히든 없음'}`);
    }
  }
}

/** 진화 트리 검사 */
export function runTree(): void {
  // ── 진화 트리 점검 (GDD 20-5): 모든 진화체(일반 35 + 히든 12)가 무작위 상태에서 실제로 뽑히는가, 단계별 히든 비율 ──
  if (want('tree')) {
    const EVC = BALANCE.provisional.evolution;
    const t0 = Date.now();
    const rep = analyzeTree(FORM_TABLE, 'hollow', EVC.analysis.samples, EVC.analysis.seed);
    const normalCount = FORM_TABLE.filter((f) => !f.hidden && !f.retired).length; // C.516 (GDD 8-5 v6.154): 판정에서 빠진 바시오·허곡(t4:kyo:mixed)은 세지 않는다
    const hiddenCount = FORM_TABLE.filter((f) => f.hidden).length;
    console.log(`\n진화 트리 점검 (일반 ${normalCount}+1단계 + 히든 ${hiddenCount}, 단계당 무작위 상태 ${EVC.analysis.samples}개, ${((Date.now() - t0) / 1000).toFixed(1)}초)`);
    for (const [tier, r] of Object.entries(rep.hiddenRate)) console.log(`  ${tier}단계: 히든 ${((r.hidden / r.samples) * 100).toFixed(1)}%`);
    console.log(`  한 번도 안 뽑힌 진화체: ${rep.unreachable.length ? rep.unreachable.join(', ') : '없음'}`);
    if (rep.unreachable.length > 0) failures.push(`진화 트리: 뽑히지 않는 진화체 ${rep.unreachable.join(', ')}`);
    // 기획(GDD 126장, C.220 → 8-5 v6.154 C.516): 일반 = 2단계 1 + 3단계 5 + 4단계 17 = 23(+1단계), 히든 = 3단계 2 + 4단계 10 = 12 (옛 4단계 18 — 허는 적 전용이 되며 삭제)
    if (normalCount !== 23 || hiddenCount !== 12) failures.push(`진화 트리: 일반 진화체 ${normalCount}·히든 ${hiddenCount} (기획 23(+1단계) + 12)`);
  }
}
