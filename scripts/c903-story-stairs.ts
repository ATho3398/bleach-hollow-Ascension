// C.900·C.903 측정 (GDD 6-8·6-17 v6.613 스토리 모험 난이도 계단 — 사용자 2026-12-17 "모험 초반이 너무 쉬워. 좀 더 잘게 쪼개야할거같음. 이 스테이지에서 막혀서 흡수 2~3개를 해도 1스테이지씩 밀 수 있을정도로?").
// ① 이어 깨기: 갓 1단계 새 몸 N명이 1-1 부터 차례로(전투마다 흡수, 지면 같은 스테이지 다시 — 진 판에서 흡수한 것은 남는다).
//    스테이지마다 첫 시도 클리어율 · 클리어까지 평균 모험 수 · 클리어한 때 누적 흡수 수 · 출발 단계.
// ② 흡수 k개 계단(--stairs): 새 몸이 흡수 k개(1챕터 스테이지를 처음부터 차례로 돌며 k개까지만 흡수, 그 뒤 놓아주기)만 가지고 1챕터 각 스테이지를 깨는 비율.
// 실행: npx vite-node scripts/c903-story-stairs.ts [-- --n=20 --upto=21 --stairs --kmax=14]
import { BALANCE } from '../src/config/balance';
import { createExpedition, playExpedition } from '../src/engine/expedition';
import { newSaveData, recordExpedition, nextRunId, type SaveData } from '../src/game';
import { STAGES } from '../src/data/adventure';
const args = process.argv.slice(2).join(' ');
const N = Number(/--n=(\d+)/.exec(args)?.[1] ?? 20);
const UPTO = Number(/--upto=(\d+)/.exec(args)?.[1] ?? 21);
const KMAX = Number(/--kmax=(\d+)/.exec(args)?.[1] ?? 14);
// 조정용 덮어쓰기(측정만 — 파일 값은 그대로): --R=1-1:44,1-2:48 · --ev=3-4:2(스테이지:흡수 노력치 배율) · --boss=1:0.7(챕터 보스 배율) · --elite=3:1.5(챕터 강적 공격 배율)
const ADV = BALANCE.provisional.adventure;
for (const [, id, v] of (/--R=(\S+)/.exec(args)?.[1] ?? '').matchAll(/(\d+-\d+):([\d.]+)/g)) { const row = ADV.stages.find((x) => x.id === id); if (row) row.R = Number(v); }
for (const [, id, v] of (/--ev=(\S+)/.exec(args)?.[1] ?? '').matchAll(/(\d+-\d+):([\d.]+)/g)) (ADV.stageMap.evScale as Record<string, number>)[id!] = Number(v);
for (const [, ch, v] of (/--boss=(\S+)/.exec(args)?.[1] ?? '').matchAll(/(\d+):([\d.]+)/g)) ADV.chapterBossScaleBy[Number(ch)] = Number(v);
for (const [, ch, v] of (/--elite=(\S+)/.exec(args)?.[1] ?? '').matchAll(/(\d+):([\d.]+)/g)) ADV.eliteAttackByChapter[Number(ch)] = Number(v);
const avg = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN);
const pct = (x: number) => `${Math.round(x * 100)}%`;

function run(s: SaveData, id: string, seed: number, absorbWanted: () => boolean) {
  s.nest.hunger = 0; s.nest.condition = 100;
  const exp = createExpedition({ factionId: 'hollow', seed, runId: nextRunId(s), hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id, diff: 'normal' }, branch: { auto: true } });
  let absorbed = 0;
  playExpedition(exp, { returnAfterLap: 1, absorb: 'absorb', absorbWanted: () => { const ok = absorbWanted(); if (ok) absorbed++; return ok; } });
  return { exp, absorbed };
}

if (!/--stairs/.test(args)) {
  const res: Record<string, { first: number; tries: number[]; absorbs: number[]; tier: number[]; mins: number[]; ev: number[] }> = {};
  for (let c = 0; c < N; c++) {
    const s = newSaveData('hollow', 0);
    let seed = 1000 + c * 7777;
    let total = 0;
    for (const st of STAGES.slice(0, UPTO)) {
      const r = (res[st.id] ??= { first: 0, tries: [], absorbs: [], tier: [], mins: [], ev: [] });
      r.tier.push(s.evolution.tierIndex + 1);
      let t = 0;
      for (; t < 15; t++) {
        const { exp, absorbed } = run(s, st.id, seed++, () => true);
        total += absorbed;
        r.mins.push((exp.elapsedSeconds + exp.battles.reduce((a, b) => a + (b.durationSeconds ?? 0), 0)) / 60);
        recordExpedition(s, exp, Date.now());
        if (exp.endReason === 'map-clear') { if (t === 0) r.first++; break; }
      }
      r.tries.push(t + 1);
      r.absorbs.push(total);
      r.ev.push(Object.values(s.evolution.ev).reduce((a, b) => a + b, 0));
    }
  }
  console.log(`① 이어 깨기 n=${N}\n| 스테이지 | 걸음 | 적(보스 포함) | R | 첫 시도 클리어 | 평균 모험 수 | 클리어 때 누적 흡수 | 클리어 때 노력치 | 출발 단계 | 모험 1번 분 |\n|---|---|---|---|---|---|---|---|---|---|`);
  for (const st of STAGES.slice(0, UPTO)) {
    const v = res[st.id]!;
    console.log(`| ${st.id} | ${st.steps} | ${st.foes.length + 1} | ${ADV.stages.find((x) => x.id === st.id)!.R} | ${pct(v.first / N)} | ${avg(v.tries).toFixed(2)} | ${avg(v.absorbs).toFixed(1)} | ${Math.round(avg(v.ev))} | ${avg(v.tier).toFixed(1)} | ${avg(v.mins).toFixed(1)} |`);
  }
} else {
  const ch1 = STAGES.filter((s) => s.chapter === 1);
  const KSTEP = Number(/--kstep=(\d+)/.exec(args)?.[1] ?? 2);
  const ks = Array.from({ length: Math.floor(KMAX / KSTEP) + 1 }, (_, i) => i * KSTEP);
  console.log(`② 흡수 k개 계단 n=${N} (새 1단계 몸 · 흡수 k개만 · 각 스테이지 클리어율)\n| 흡수 수 | ${ch1.map((s) => s.id).join(' | ')} |\n|---|${ch1.map(() => '---').join('|')}|`);
  for (const k of ks) {
    const win = ch1.map(() => 0);
    for (let c = 0; c < N; c++) {
      const s = newSaveData('hollow', 0);
      let seed = 5000 + c * 7777;
      let have = 0;
      // 흡수 k개 모으기: 1챕터 스테이지를 돌아가며(깨지 못해도 이긴 전투 흡수는 남는다) k개까지만 흡수
      for (let g = 0; have < k && g < 40; g++) {
        const { exp, absorbed } = run(s, ch1[g % ch1.length]!.id, seed++, () => have + 0 < k && (have++, true));
        void absorbed;
        recordExpedition(s, exp, Date.now());
      }
      ch1.forEach((st, i) => {
        const copy = JSON.parse(JSON.stringify(s)) as SaveData;
        const { exp } = run(copy, st.id, 900000 + c * 31 + i, () => false);
        if (exp.endReason === 'map-clear') win[i]!++;
      });
    }
    console.log(`| ${k} | ${win.map((w) => pct(w / N)).join(' | ')} |`);
  }
}
