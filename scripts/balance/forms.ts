// 구간 equiv · abilities · evoUnique · evoProfile · peak — 진화체 비교

import { BALANCE, BALANCE_VERSION } from '../../src/config/balance';
import { createCombat, elapsedSeconds, playCombatHuman, type CombatParams } from '../../src/engine/combat';
import { FORM_TABLE, formName, formsOfTier } from '../../src/data/evolution';
import { NORMAL_FORM_ELEMENT_IDS as PLAYER_ELEMENT_IDS } from '../../src/data/elements';
import { abilityEffectsOf, abilityFor, applyEvolutionToParams, currentStats, formAbilitiesOf, newEvolution, worldRefStat, zeroStats } from '../../src/engine/evolution';
import { getFaction } from '../../src/data/factions';
import { compareTimes, timeBandIssues, timeCmpLine } from '../lib/elementTimes';
import { maxEvAllocation, measurePeak, PEAK_CATEGORIES, PEAK_CATEGORY_NAMES, PEAK_CONTENTS, PEAK_SEEDS } from '../lib/peakDifficulty';
import { EVO_BAL_KNOWN, EVO_BAL_NOTE, EVO_BAL_RULE, EVO_BAL_SEEDS, evoBalKey, evoBalTargets, evoContribution, judgeEvoBal, measureEvoBal, type EvoBalRow } from '../lib/evoUniqueBalance';
import { applyDifficultyToParams, enemyAtDifficulty, recommendedDifficulty, MAX_DIFFICULTY, PEAK_DIFFICULTY } from '../../src/engine/difficulty';
import { writeFileSync } from 'node:fs';
import { classifyAll, evoProfileTargets, judgeProfileGoal, measureEvoProfile, profileDistribution, profileGoalHeld, profileLine, profileMarkdown, shapeGroupOf, typeGap } from '../lib/evoProfile';
import { check, want } from './args';
import { failAt, failures, lateFail } from './guards';
import { BALANCE_FACTION, CX, POOL_ENEMIES, buildOf } from './common';

/** 진화체끼리 세기 비교 */
export function runEquiv(): void {
  // ── 권장 단계 등가 점검 (C.75, GDD 32-1 2번): n단계 몸(그 단계 기본 진화체, 노력치 0, skill 1개 빌드)이 ★n 적 풀과 1:1 로 싸우면 1단계 몸 ★1 과 같은 길이·승률이어야 한다 ──
  // (내 능력치는 절대값이지만 적 기준 능력치·체력·공격이 ★ 를 따라 같이 오르므로 "권장 단계 = 일반 약 45초·강적 약 90초" 가 단계마다 유지된다.) 가드: 일반 처치 시간이 2~4단계 평균의 0.8~1.30배 (×1.30: C.134 해방 후 1단계 여유, 마스터M), 강적 승률이 평균 ±15%p 안 (★1 은 입문 보정으로 더 쉬움, C.76)
  if (want('equiv')) {
    const NM = 40;
    const forms = [null, 't2:base', 't3:normal', 't4:normal:mixed']; // C.220: 4단계
    console.log(`\n권장 단계 등가 (사람형 봇, n단계 기본 몸 + skill 1개 vs ★n 적 풀, 종류마다 ${NM}판) — 체력 배율 (k−1)×${BALANCE.provisional.difficulty.hpGrowth}, 공격 배율 (k−1)×${BALANCE.provisional.difficulty.attackGrowth}`);
    const rows: { nSecs: number; eWin: number; eSecs: number }[] = [];
    for (let tier = 0; tier < MAX_DIFFICULTY; tier++) {
      const star = tier + 1;
      const evo = { ...newEvolution(), tierIndex: tier, formId: forms[tier] ?? null, formHistory: forms.slice(1, tier + 1) as string[] };
      const stat = (cls: 'normal' | 'elite') => {
        let g = 0, w = 0, secs = 0;
        for (const base of POOL_ENEMIES.filter((e) => e.class === cls)) {
          for (let seed = 1; seed <= NM; seed++) {
            const params = { ...buildOf(['t-thunder-c']) } as Partial<CombatParams>;
            applyEvolutionToParams(params, evo, BALANCE_FACTION);
            applyDifficultyToParams(params, star);
            const end = playCombatHuman(createCombat(seed * 31 + star, { enemy: enemyAtDifficulty(base, star), params }));
            g++;
            if (end.status === 'won') { w++; secs += elapsedSeconds(end); }
          }
        }
        return { win: g ? w / g : 0, secs: w ? secs / w : 0 };
      };
      const n = stat('normal');
      const e = stat('elite');
      rows.push({ nSecs: n.secs, eWin: e.win, eSecs: e.secs });
      const st = currentStats(evo, BALANCE_FACTION);
      console.log(`  ${tier + 1}단계 몸 (체력 ${st.hp}·힘 ${st.atk}·공격속도 ${st.aspd}·블록속도 ${st.bspd}, 최대 체력 ${Math.round(CX.playerMaxHp * st.hp / worldRefStat())}) vs ★${star}: 일반 ${(n.win * 100).toFixed(0)}% ${n.secs.toFixed(1)}초 · 강적 ${(e.win * 100).toFixed(0)}% ${e.secs.toFixed(1)}초`);
    }
    // C.76: ★1 강적은 입문 보정(eliteEase)으로 쉬우므로 기준은 2~5단계의 평균. 1단계 줄은 참고(강적 승률이 2단계보다 높아야 한다)
    const rest = rows.slice(1);
    const b = { nSecs: rest.reduce((a, r) => a + r.nSecs, 0) / rest.length, eWin: rest.reduce((a, r) => a + r.eWin, 0) / rest.length };
    rows.forEach((r, i) => {
      if (r.nSecs < b.nSecs * 0.8 || r.nSecs > b.nSecs * 1.3) failAt(i, `권장 단계 등가: ${i + 1}단계 몸 ★${i + 1} 일반 ${r.nSecs.toFixed(1)}초 가 2~4단계 평균 ${b.nSecs.toFixed(1)}초 의 0.8~1.30배 밖`);
      if (i === 0) { if (r.eWin < rows[1]!.eWin) failures.push(`권장 단계 등가: 1단계 몸 ★1 강적 승률 ${(r.eWin * 100).toFixed(0)}% < 2단계 ${(rows[1]!.eWin * 100).toFixed(0)}% (입문 보정이 안 먹었다)`); }
      else if (Math.abs(r.eWin - b.eWin) > 0.15) failAt(i, `권장 단계 등가: ${i + 1}단계 몸 ★${i + 1} 강적 승률 ${(r.eWin * 100).toFixed(0)}% 가 2~4단계 평균 ${(b.eWin * 100).toFixed(0)}% 와 15%p 넘게 다르다`);
    });
  }
}

/** 진화체 패시브 */
export function runAbilities(): void {
  // ── 진화체 특성 (C.89, GDD 39장 7번): 4·5단계 진화체마다(노력치 0, 성향 = 종족값 최고, skill 1개) 권장 ★ 적 풀과 1:1 — 특성(속성·전용) 켬/끔 ──
  // 가드: 특성이 올려 주는 강적 승률(켬 − 끔)이 같은 단계 평균 ±10%p 안, 특성 끔 대비 일반 처치 시간 −15% 이내(너무 쉬워지지 않게). 5단계 히든(속성 잇기)은 4단계 노멀을 이어받은 몸.
  // 기획서(39장 7번)는 "강적 승률 차 ±10%p" — 특성 끔 상태에서 이미 진화체 종족값·속성 상성 차로 37~88%(실패형 0%) 벌어져 있어 특성 몫(켬 − 끔)만 가드하고 절대 승률은 참고 출력 (C.89 판단)
  if (want('abilities')) {
    const NA = 32;
    // C.220 (4단계 개편): 옛 4단계(속성) → 3단계, 옛 5단계(속성 혼합 + 행동 히든) → 4단계 (혈·독·허는 그 속성 하나뿐인 타입)
    // C.516 (GDD 8-5 v6.154): 허무(적 전용)는 4단계 일반 진화체가 없다 — 플레이어 속성만
    const t4 = [...PLAYER_ELEMENT_IDS.map((el) => FORM_TABLE.find((f) => f.id === `t4:${el}:mixed`) ?? FORM_TABLE.find((f) => f.tier === 4 && !f.hidden && f.label.elements[0] === el)!).map((f) => f.id), 'h4:frenzy', 'h4:restraint', 'h4:hunter', 'h4:awakened'];
    const groups: [number, string[]][] = [[2, formsOfTier(3).filter((f) => !f.hidden).map((f) => f.id)], [3, t4]];
    console.log(`\n진화체 특성 (GDD 39장 7번, 사람형 봇, 진화체 몸 + skill 1개 vs 권장 ★ 적 풀, 종류마다 ${NA}판) — 특성 몫(켬 − 끔) 강적 승률 단계 평균 ±10%p · 일반 처치 시간 −15% 이내`);
    for (const [tier, ids] of groups) {
      const star = recommendedDifficulty(tier);
      const rows = ids.map((id) => {
        const form = FORM_TABLE.find((f) => f.id === id)!;
        const prev = form.tier === 4 && FORM_TABLE.some((f) => f.id === `t3:${form.label.elements[0]}`) ? `t3:${form.label.elements[0]}` : 't3:normal';
        const evo = { ...newEvolution(), tierIndex: tier, formId: id, formHistory: ['t2:base', ...(tier === 3 ? [prev] : []), id], ability: abilityFor(zeroStats(), form) };
        const stat = (cls: 'normal' | 'elite', on: boolean) => {
          let g = 0, w = 0, secs = 0;
          const times: (number | null)[] = []; // C.590 판별 처치 초(진 판 null) — 원소별 같은 판 쌍·p90
          const durations: number[] = []; // C.590 판마다 걸린 초(진 판 포함) — 시간당 클리어(GDD 8-7 v6.285)
          for (const base of POOL_ENEMIES.filter((e) => e.class === cls)) {
            for (let seed = 1; seed <= NA; seed++) {
              const params = { ...buildOf(['t-thunder-c']) } as Partial<CombatParams>;
              applyEvolutionToParams(params, evo, BALANCE_FACTION);
              if (!on) {
                params.critChance = (params.critChance ?? CX.critChance) - abilityEffectsOf(formAbilitiesOf(form, evo.ev, evo.ability)).critChance;
                params.abilityEffects = {};
              }
              applyDifficultyToParams(params, star);
              const end = playCombatHuman(createCombat(seed * 37 + star, { enemy: enemyAtDifficulty(base, star), params }));
              g++;
              if (end.status === 'won') { w++; secs += elapsedSeconds(end); times.push(elapsedSeconds(end)); } else times.push(null);
              durations.push(elapsedSeconds(end));
            }
          }
          return { win: g ? w / g : 0, secs: w ? secs / w : 0, times, durations };
        };
        return { id, on: { n: stat('normal', true), e: stat('elite', true) }, off: { n: stat('normal', false), e: stat('elite', false) } };
      });
      // 원소별 비교 (C.584 흙 속성 강화): 흙 vs 물·불·뇌 (켬) · C.590 처치 시간 범위(평균·p90 +0~15%, 같은 판 쌍 참고) 가드
      {
        const rOf = (el: string) => rows.filter((r) => r.id === `t${tier + 1}:${el}` || r.id === `t${tier + 1}:${el}:mixed`);
        const tOf = (el: string, k: 'e' | 'n') => rOf(el).map((r) => r.on[k].times);
        const dOf = (el: string, k: 'e' | 'n') => rOf(el).map((r) => r.on[k].durations);
        if (tier === 2) for (const [k, name] of [['e', '강적'], ['n', '일반']] as const) {
          const c = compareTimes(tOf('earth', k), ['water', 'fire', 'thunder'].flatMap((el) => tOf(el, k)), { target: dOf('earth', k), others: ['water', 'fire', 'thunder'].flatMap((el) => dOf(el, k)) });
          console.log(`  3단계 ${name} 처치 시간(흙 ÷ 물·불·뇌, C.590): ${timeCmpLine(c)}`);
          const iss = timeBandIssues(`원소별 처치 시간 3단계 ${name}`, c);
          for (const f of iss.failures) failures.push(f);
          for (const w of iss.warnings) console.log(`  △ 경고: ${w}`);
        }
        const of = (el: string) => rows.find((r) => r.id === `t${tier + 1}:${el}` || r.id === `t${tier + 1}:${el}:mixed`);
        const e = of('earth');
        const os = ['water', 'fire', 'thunder'].map(of).filter((r): r is (typeof rows)[number] => !!r);
        if (e && os.length) {
          const m = (f: (r: (typeof rows)[number]) => number) => os.reduce((a, r) => a + f(r), 0) / os.length;
          console.log(`  ${tier + 1}단계 원소별 비교 (C.584): 흙 강적 ${(e.on.e.win * 100).toFixed(0)}% · 일반 ${e.on.n.secs.toFixed(1)}초 / 물·불·뇌 평균 강적 ${(m((r) => r.on.e.win) * 100).toFixed(0)}% · 일반 ${m((r) => r.on.n.secs).toFixed(1)}초 → 흙 강적 승률 ${((e.on.e.win - m((r) => r.on.e.win)) * 100).toFixed(1)}%p · 일반 초 ${((e.on.n.secs / m((r) => r.on.n.secs) - 1) * 100).toFixed(1)}%`);
        }
      }
      const mean = rows.reduce((a, r) => a + r.on.e.win, 0) / rows.length;
      const meanOff = rows.reduce((a, r) => a + r.off.e.win, 0) / rows.length;
      const gain = mean - meanOff;
      console.log(`  ${tier + 1}단계 ★${star}: 강적 승률 평균 켬 ${(mean * 100).toFixed(0)}% / 끔 ${(meanOff * 100).toFixed(0)}% (특성 몫 평균 +${(gain * 100).toFixed(1)}%p)`);
      for (const r of rows) {
        const ratio = r.off.n.secs ? r.on.n.secs / r.off.n.secs : 1;
        console.log(`    ${r.id.padEnd(22)} 일반 ${r.on.n.secs.toFixed(1).padStart(5)}초 (끔 ${r.off.n.secs.toFixed(1).padStart(5)}, ×${ratio.toFixed(2)}) · 강적 ${(r.on.e.win * 100).toFixed(0).padStart(3)}% (끔 ${(r.off.e.win * 100).toFixed(0).padStart(3)}%, 특성 몫 ${((r.on.e.win - r.off.e.win) * 100).toFixed(0).padStart(3)}%p)`);
        const g = r.on.e.win - r.off.e.win;
        if (Math.abs(g - gain) > 0.1) lateFail(`진화체 특성: ${r.id} 특성 몫(강적 승률 켬 − 끔) ${(g * 100).toFixed(0)}%p 가 ${tier + 1}단계 평균 ${(gain * 100).toFixed(1)}%p 와 10%p 넘게 다르다 (GDD 39장 7번)`);
        if (ratio < 0.85) lateFail(`진화체 특성: ${r.id} 일반 처치 시간 ×${ratio.toFixed(2)} (특성 끔 대비 −15% 넘게 빨라짐, GDD 39장 7번)`);
      }
    }
  }
}

/** 진화체 고유 능력 */
export function runEvoUnique(): void {
  // ── 진화체 고유 능력 (C.520, GDD 8-7 · 19-4 사용자 2026-11-23 "진화체는 지금 구현한 애들 밸런스 맞춰놓고, 다음 짤 애들은 이 밸런스에 맞춰서 진행하자") ──
  // 구현된 4단계 진화체 × 종족(uniques.json 에 고유 능력이 있는 칸 전부 — 새 진화체가 들어오면 저절로 같은 기준)을 같은 기준 몸(scripts/lib/evoUniqueBalance.ts)에 고유 능력 켬/끔으로 권장 ★ 일반·강적·보스.
  // 기준(마스터AR provisional): 고유 능력 기여 = 강적 처치 시간 단축률(1 − 켬 ÷ 끔, 해방 전 몸·레스렉시온/만해 몸 평균 = 해방 구간 포함 전체 전투). 같은 단계 중앙값 ±10%p, 강적 승률(켬) 중앙값 ±15%p.
  // 진화체 고유 능력은 4단계지만 사용자 지시로 지금 맞추므로 후반 보류(LATE_HOLD) 밖 — 바로 가드. 목표 미달로 남긴 칸(EVO_BAL_KNOWN)만 경고
  if (want('evoUnique')) {
    const targets = evoBalTargets();
    console.log(`\n진화체 고유 능력 (C.520, 사람형 봇, ${targets.length}칸 × 권장 ★ 일반 종류마다 ${EVO_BAL_SEEDS.n}·강적 ${EVO_BAL_SEEDS.e}·보스 ${EVO_BAL_SEEDS.b}판 × 해방 전/레스렉시온·만해 몸 × 켬/끔) — 기여(강적 처치 시간 단축) 단계 중앙값 ±${EVO_BAL_RULE.contribBand * 100}%p · 강적 승률 중앙값 ±${EVO_BAL_RULE.winBand * 100}%p`);
    console.log(`  ${EVO_BAL_NOTE}`);
    const rows: EvoBalRow[] = targets.map((t) => measureEvoBal(t));
    const p0 = (x: number) => `${(x * 100).toFixed(0).padStart(3)}%`;
    console.log('  진화체(종족)            id                   타입      기여   (해방 전 · 해방)   강적 승률 켬/끔   강적 초 켬/끔   일반 초 켬/끔   보스 승률 켬/끔   받은 피해(강적) 켬/끔');
    for (const r of rows) {
      const t = r.target;
      const nm = `${formName(FORM_TABLE.find((f) => f.id === t.formId)!, t.factionId)}(${getFaction(t.factionId).name ?? t.factionId})`;
      console.log(`  ${nm.padEnd(18)} ${t.formId.padEnd(20)} ${t.category.padEnd(8)} ${(evoContribution(r) * 100).toFixed(1).padStart(6)}% (${(evoContribution(r.pre) * 100).toFixed(1).padStart(5)} · ${(evoContribution(r.rel) * 100).toFixed(1).padStart(5)})   ${p0(r.on.e.win)}/${p0(r.off.e.win)}      ${r.on.e.secs.toFixed(1).padStart(5)}/${r.off.e.secs.toFixed(1).padStart(5)}    ${r.on.n.secs.toFixed(1).padStart(5)}/${r.off.n.secs.toFixed(1).padStart(5)}    ${p0(r.on.b.win)}/${p0(r.off.b.win)}      ${p0(r.on.e.taken)}/${p0(r.off.e.taken)}${t.exempt ? `  [측정 제외: ${t.exempt}]` : ''}`);
    }
    for (const v of judgeEvoBal(rows)) {
      const ok = rows.filter((r) => r.target.tier === v.tier && !r.target.exempt);
      const contribs = ok.map(evoContribution).sort((a, b) => a - b);
      console.log(`  → ${v.tier}단계 ${ok.length}칸: 기여 중앙값 ${(v.medContrib * 100).toFixed(1)}% (허용 ${((v.medContrib - EVO_BAL_RULE.contribBand) * 100).toFixed(1)}~${((v.medContrib + EVO_BAL_RULE.contribBand) * 100).toFixed(1)}%, 사분위 ${(contribs[Math.floor(contribs.length / 4)]! * 100).toFixed(1)}~${(contribs[Math.floor((contribs.length * 3) / 4)]! * 100).toFixed(1)}%) · 강적 승률 중앙값 ${(v.medWin * 100).toFixed(1)}% (허용 ${((v.medWin - EVO_BAL_RULE.winBand) * 100).toFixed(1)}~${Math.min(100, (v.medWin + EVO_BAL_RULE.winBand) * 100).toFixed(1)}%)`);
      for (const f of v.failures) failures.push(f);
      for (const f of v.known) console.log(`  △ 목표 미달(경고): ${f}`);
    }
    // 원소별 비교 (C.584, GDD 8-7 v6.273 흙 속성 강화 — 출력만): 같은 타입(물리·혼합·특수)에서 흙 vs 물·불·뇌 고유 능력 켬 평균.
    // 강적 초는 이긴 판 평균이라 승률이 높을수록(다른 원소가 지는 긴 판까지 이김) 불리하게 보인다 — 일반 초(모두 거의 다 이김)를 같이 본다
    console.log('  원소별 비교 (C.584 흙 속성 강화, 고유 능력 켬 평균 · 목표 흙이 다른 원소보다 조금 위) — 타입 · 속성(칸 수): 강적 승률 · 강적 초 · 일반 초 · 보스 승률');
    const EL_CMP = ['earth', 'water', 'fire', 'thunder'] as const;
    for (const cat of ['physical', 'mixed', 'special']) {
      const avg = (el: string) => {
        const rs = rows.filter((r) => r.target.category === cat && r.target.formId.startsWith(`t4:${el}:`));
        const m = (f: (r: EvoBalRow) => number) => (rs.length ? rs.reduce((a, r) => a + f(r), 0) / rs.length : NaN);
        return { n: rs.length, ew: m((r) => r.on.e.win), es: m((r) => r.on.e.secs), ns: m((r) => r.on.n.secs), bw: m((r) => r.on.b.win) };
      };
      const ea = avg('earth');
      const others = EL_CMP.slice(1).map((el) => ({ el, ...avg(el) })).filter((x) => x.n > 0);
      const om = (k: 'ew' | 'es' | 'ns' | 'bw') => others.reduce((a, x) => a + x[k], 0) / Math.max(1, others.length);
      const cell = (x: { n: number; ew: number; es: number; ns: number; bw: number }) => `${(x.ew * 100).toFixed(0).padStart(3)}% · ${x.es.toFixed(1).padStart(4)}초 · ${x.ns.toFixed(1).padStart(4)}초 · ${(x.bw * 100).toFixed(0).padStart(3)}%`;
      console.log(`    ${cat.padEnd(8)} 흙(${ea.n}) ${cell(ea)}  |  ${others.map((x) => `${x.el}(${x.n}) ${cell(x)}`).join('  |  ')}`);
      console.log(`    ${''.padEnd(8)} → 흙 − 물·불·뇌 평균: 강적 승률 ${((ea.ew - om('ew')) * 100).toFixed(1)}%p · 강적 초 ${(((ea.es / om('es')) - 1) * 100).toFixed(1)}% · 일반 초 ${(((ea.ns / om('ns')) - 1) * 100).toFixed(1)}% · 보스 승률 ${((ea.bw - om('bw')) * 100).toFixed(1)}%p`);
      // 처치 시간 범위 (C.590, GDD 8-7 v6.284 사용자 "평균 1분이면 1분 10초 … 2분, 3분걸려서 깨고 그러면 안돼"): 판별 시간을 모아 평균 비 · p90 비 · 같은 판 쌍 비.
      // 가드 = 강적·일반 평균·p90 모두 +0~15%, 흙 승률 ≥ 다른 원소. 보스는 판 수가 적고 다른 원소 승률이 반쯤이라 출력만
      const rowsOf = (el: string) => rows.filter((r) => r.target.category === cat && r.target.formId.startsWith(`t4:${el}:`));
      const timesOf = (el: string, k: 'e' | 'n' | 'b') => rowsOf(el).map((r) => r.on[k].times ?? []);
      const durOf = (el: string, k: 'e' | 'n' | 'b') => rowsOf(el).map((r) => r.on[k].durations ?? []);
      for (const [k, name] of [['e', '강적'], ['n', '일반'], ['b', '보스']] as const) {
        const c = compareTimes(timesOf('earth', k), EL_CMP.slice(1).flatMap((el) => timesOf(el, k)), { target: durOf('earth', k), others: EL_CMP.slice(1).flatMap((el) => durOf(el, k)) });
        console.log(`    ${''.padEnd(8)}   ${name} 처치 시간(흙 ÷ 물·불·뇌): ${timeCmpLine(c)}`);
        // 보스: 처치 시간 범위는 출력만(다른 원소가 지는 긴 판을 흙만 이겨 '이긴 판 평균'이 부푼다 — 같은 판 쌍을 본다), 시간당 클리어 ±10% 만 가드
        const iss = k === 'b' ? timeBandIssues(`원소별 시간당 클리어 4단계 ${cat} ${name}`, { ...c, meanRatio: NaN, p90Ratio: NaN }) : timeBandIssues(`원소별 처치 시간 4단계 ${cat} ${name}`, c);
        for (const f of iss.failures) failures.push(f);
        for (const w of iss.warnings) console.log(`  △ 경고: ${w}`);
      }
    }
    for (const v of judgeEvoBal(rows)) if (v.profiled.length) console.log(`  · ${v.tier}단계 목표 모양이 있어 '진화체 모양' 가드로 넘긴 칸: ${v.profiled.join(', ')}`);
    for (const [k, why] of Object.entries(EVO_BAL_KNOWN)) console.log(`  · 목표 미달 사유 ${k}: ${why}`);
    for (const r of rows.filter((x) => x.target.exempt)) console.log(`  · 측정 제외 ${evoBalKey(r.target)}: ${r.target.exempt}`);
  }
}

/** 진화체 성향 목표 */
export function runEvoProfile(): void {
  // ── 진화체 모양 = 성장 곡선 × 전투 성향 (C.523, GDD 8-7 v6.171, 사용자 2026-11-23 "노력치 작, 블록 작 안해도 강하지만, 작 해도 리턴이 낮은 경우(저점 높고 고점 낮음) / … / 일반 모험은 잘 못하는데, 보스전, 강적 등에는 강함") ──
  // 4단계 진화체 × 종족 전부(고유 능력 없는 몸 포함)를 C.520 기준 몸 + 투자 4칸(무투자·노력치만·블록만·둘 다) × 권장 ★ 일반·강적·보스로 재고(scripts/lib/evoProfile.ts),
  // 같은 단계 중앙값 대비 모양을 자동 분류(가장 가까운 곡선 · 점수가 가장 큰 성향, 규칙 = BALANCE.provisional.evoProfile). 목표 모양(src/data/evolution/balanceProfiles.json)이 있는 몸만 가드
  // (곡선 조건 · 목표 성향 점수 · 가치 총량 ±band). --check 에선 목표가 있는 몸이 든 단계만 잰다(C.524 1차 배정 38칸 → 4단계 54칸 전부 잼, 목표 미달 EVO_PROFILE_KNOWN·측정 제외·능력 없는 몸은 경고). --profile-md=경로 = 문서로 쓰기
  if (want('evoProfile')) {
    const all = evoProfileTargets();
    const goalTiers = new Set(all.filter((t) => t.goal).map((t) => t.tier));
    const targets = check ? all.filter((t) => goalTiers.has(t.tier)) : all;
    const S = BALANCE.provisional.evoProfile.seeds;
    console.log(`\n진화체 모양 (C.523, 성장 곡선 × 전투 성향, 사람형 봇, ${targets.length}/${all.length}칸 × 투자 4칸 × 권장 ★ 일반 종류마다 ${S.n}·강적 ${S.e}·보스 ${S.b}판 × 해방 전/레스렉시온·만해 몸) — 목표 모양 ${all.filter((t) => t.goal).length}칸`);
    if (targets.length === 0) console.log('  목표 모양(balanceProfiles.json)이 정해진 몸이 없어 --check 측정 생략 — 표는 npm run balance -- --only=evoProfile');
    else {
      const rows = targets.map((t) => measureEvoProfile(t));
      const cls = classifyAll(rows);
      console.log('  진화체(종족)      id                     타입 능  무투자 일/강/보   노력치만      블록만        둘 다   (100 = 단계·타입 중앙값)   추정 곡선 · 성향   가치 총량');
      for (const r of rows) console.log(profileLine(r, cls.verdicts.find((v) => v.key === evoBalKey(r.target))!, cls.shapeMedians.get(shapeGroupOf(r.target))!));
      for (const g of typeGap(cls)) console.log(`  · 타입 차 ${g.group}: 타입 중앙값 ÷ 단계 중앙값 = 무투자 ${(g.invest.none * 100).toFixed(0)} · 노력치만 ${(g.invest.ev * 100).toFixed(0)} · 블록만 ${(g.invest.blk * 100).toFixed(0)} · 둘 다 ${(g.invest.both * 100).toFixed(0)} (넓이 ${(g.value * 100).toFixed(0)}) — 후반 보류(19-3), 넓이·모양은 같은 타입 기준`);
      const dist = profileDistribution(cls.verdicts);
      console.log(`  → 곡선: ${dist.curves.map((c) => `${c.name} ${c.n}(총량 ${(c.value * 100).toFixed(0)}%)`).join(' · ')}`);
      console.log(`  → 성향: ${dist.leans.map((l) => `${l.name} ${l.n}`).join(' · ')}`);
      for (const r of rows) {
        if (!r.target.goal) continue;
        const held = profileGoalHeld(r.target);
        for (const f of judgeProfileGoal(r.target.goal, cls.verdicts.find((v) => v.key === evoBalKey(r.target))!)) {
          if (held) console.log(`  △ 목표 미달(경고): ${f} — ${held}`);
          else failures.push(f);
        }
      }
      const mdArg = process.argv.find((a) => a.startsWith('--profile-md='));
      if (mdArg && !check) {
        const out = mdArg.slice('--profile-md='.length);
        writeFileSync(out, profileMarkdown(rows, cls, new Date().toISOString().slice(0, 10), BALANCE_VERSION));
        console.log(`  문서 → ${out}`);
      }
    }
  }
}

/** 최고 투자 몸 */
export function runPeak(): void {
  // ── '다 키운 몸' ★ (C.640 → C.642, GDD 6-8 v6.369 — 사용자 2026-12-03 "다키운거 기준으로도 이제 평소 전투만큼 걸리는 맵 구현해."): 일반 모험 맨 위 ★ ──
  // 4단계 진화체 × 종족 전부(진화체 모양 측정과 같은 기준 몸)로 ★4 무투자(갓 4단계 몸 = 권장 ★ 평소 값) · ★4 최대치(지금 맨 위 ★ 의 다 키운 몸) · ★5 최대치(새 ★)를 재고 타입별 중앙값을 비교.
  // 최대치 칸(C.642) = 노력치 실제 총 상한 3200(공격·공속·지능 능력치 상한까지 + 남은 몫 체력) + 블록 강화 최대 — 옛 '둘 다'(472) 칸은 진화체 밸런스용, 여기선 참고 줄만
  // 가드: ★5 최대치 처치 초 ÷ ★4 무투자 처치 초가 timeRatio 안 · 승률 ≥ winMin — 4단계라 후반 보류(LATE_HOLD) 규칙으로 failAt(3)
  if (want('peak')) {
    const PK = BALANCE.provisional.difficulty.peak;
    const pct = (x: number) => `${(x * 100).toFixed(0)}%`;
    const ref = measurePeak(MAX_DIFFICULTY, 'none');
    const top = measurePeak(MAX_DIFFICULTY, 'max');
    const peak = measurePeak(PEAK_DIFFICULTY, 'max');
    const both = measurePeak(PEAK_DIFFICULTY, 'both');
    const ev = maxEvAllocation();
    console.log(`\n'다 키운 몸' ★${PEAK_DIFFICULTY} (C.642, GDD 6-8, 사람형 봇, 4단계 몸 ${evoProfileTargets().length}칸 · 일반 종류마다 ${PEAK_SEEDS.n}·강적 ${PEAK_SEEDS.e}·미로 보스 ${PEAK_SEEDS.b}판 × 해방 전/해방 몸, 타입별 중앙값) — 최대치 칸 노력치 ${Object.entries(ev).map(([k, v]) => `${k} ${v}`).join('·')} · 블록 강화 ${BALANCE.provisional.absorb.enhance.max} · 보정 일반 체력 ×${PK.normal.hp}·공격 ×${PK.normal.attack} · 강적 ×${PK.elite.hp}·×${PK.elite.attack}`);
    console.log('  타입   내용   ★4 무투자(권장 평소)   ★4 최대치(지금 맨 위)  ★5 최대치(다 키운 몸)  ★5 ÷ 권장 평소   (참고) ★5 둘 다(472)');
    const cell = (c: { win: number; secs: number }) => `${pct(c.win).padStart(4)} ${c.secs.toFixed(1).padStart(5)}초`;
    for (let i = 0; i < PEAK_CATEGORIES.length; i++) {
      for (const c of PEAK_CONTENTS) {
        const r = ref[i]!.cells[c], t = top[i]!.cells[c], p = peak[i]!.cells[c], o = both[i]!.cells[c];
        const ratio = r.secs > 0 ? p.secs / r.secs : NaN;
        const name = PEAK_CATEGORY_NAMES[PEAK_CATEGORIES[i]!]!;
        const cname = c === 'n' ? '일반' : c === 'e' ? '강적' : '보스';
        console.log(`  ${name.padEnd(4)} ${cname}   ${cell(r).padEnd(20)} ${cell(t).padEnd(20)} ${cell(p).padEnd(20)} ×${ratio.toFixed(2).padEnd(8)} ${cell(o)}`);
        const [lo, hi] = PK.guard.timeRatio;
        if (!(ratio >= lo && ratio <= hi)) failAt(3, `'다 키운 몸' ★${PEAK_DIFFICULTY} ${name} ${cname}: 최대치 몸 처치 ${p.secs.toFixed(1)}초 = 권장 평소(★${MAX_DIFFICULTY} 무투자 ${r.secs.toFixed(1)}초) ×${ratio.toFixed(2)} — 목표 ×${lo}~×${hi}`);
        if (p.win < (PK.guard.winMin[c] ?? 0)) failAt(3, `'다 키운 몸' ★${PEAK_DIFFICULTY} ${name} ${cname}: 최대치 몸 승률 ${pct(p.win)} < ${pct(PK.guard.winMin[c] ?? 0)}`);
      }
    }
  }
}
