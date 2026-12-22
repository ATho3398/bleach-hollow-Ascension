// 구간 expedition · absorb — 원정 루프, 흡수·리스크

import { BALANCE } from '../../src/config/balance';
import { ENEMIES, enemyPatternKind } from '../../src/data/enemies';
import type { CombatState } from '../../src/engine/combat';
import { enemyPool } from '../../src/engine/enemyPool';
import { createExpedition, mutationMods, playExpedition } from '../../src/engine/expedition';
import { ELEMENT_IDS, SPECIAL_ELEMENT_IDS } from '../../src/data/elements';
import { sanitizeDeck, referenceTileStock } from '../../src/game';
import { want } from './args';
import { failures } from './guards';
import { mixedWanted } from './common';

// ── 원정 루프(P2): 자동 플레이(타일을 앞 슬롯에 채워 놓음, 블록 봇), 시드 고정 ──
const M = 60;
const deck = sanitizeDeck(referenceTileStock(), 'hollow');
/** 허기 가드용: 전투를 바로 이긴 것으로 친다 (허기 시스템만 따로 본다. 전투 승패는 위 전투 점검이 본다) */
const autoWin = (s: CombatState) => {
  s.enemy.hp = 0;
  s.status = 'won';
  s.finisher = { kind: 'basic-attack', traitId: null, element: null };
};
const absorbStats: Record<string, { breakthrough: number; defeated: number; absorbableRate: number; endRisk: number }> = {};
const POLICY_NAME = { absorb: '흡수', mixed: '섞음', release: '놓아줌' } as const;

/** 원정 루프·적 속성 비율 */
export function runExpedition(): void {
  console.log(`\n원정 (자동 플레이 ${M}회, 타일 배치 포함, 시작 허기 20·컨디션 80)`);
  if (want('expedition')) for (const [label, playBattle] of [['블록 봇 전투', undefined], ['허기 점검: 전투는 승리 처리', autoWin]] as const) {
    for (const stopLap of [4, 6]) {
      let exhausted = 0;
      let defeated = 0;
      let battles = 0;
      let tiles = 0;
      let hunger = 0;
      const byLap = Array.from({ length: 6 }, () => 0);
      for (let seed = 1; seed <= M; seed++) {
        const e = playExpedition(createExpedition({ factionId: 'hollow', seed, hunger: 20, condition: 80, deck }), { returnAfterLap: stopLap, playBattle });
        if (e.endReason === 'exhausted') exhausted++;
        if (e.outcome === 'defeated') defeated++;
        battles += e.battles.length;
        tiles += e.acquired.length;
        hunger += e.hunger;
        e.battlesByLap.forEach((n, i) => (byLap[i] = (byLap[i] ?? 0) + n));
      }
      console.log(`  [${label}] ${stopLap}바퀴 귀환 계획: 패배 ${defeated}/${M} (탈진 ${exhausted}) · 평균 전투 ${(battles / M).toFixed(1)}회 · 타일 ${(tiles / M).toFixed(1)}장 · 끝 허기 ${(hunger / M).toFixed(0)} · 바퀴별 전투 ${byLap.map((n) => (n / M).toFixed(1)).join('/')}`);
      // 회귀 가드: 기본 4바퀴 런은 허기로 쓰러지지 않아야 하고, 6바퀴 런은 허기 급상승으로 쓰러질 만해야 한다.
      // C.6: 강적 승률 목표가 60~85% 라 전투 패배로 6바퀴 전에 끝나는 런이 많아, 6바퀴 탈진 가드는 전투를 승리 처리한 런으로 본다
      if (stopLap === 4 && exhausted > 0) failures.push(`[${label}] 4바퀴 런에서 탈진 ${exhausted}회`);
      if (playBattle && stopLap === 6 && exhausted < M * 0.5) failures.push(`[${label}] 6바퀴 런 탈진 ${exhausted}/${M} < 50% (허기 급상승이 약하다)`);
    }
  }

  // ── 적 출현 풀 분포 (C.15, GDD 14-5): 바퀴·출처별 풀 구성과 속성 분포 (C.47: 약점 계통 → 적 속성) ──
  if (want('expedition')) {
    const LIDS = [...ELEMENT_IDS];
    const WEAK_MIN = 0.06; // 가드: 속성 하나의 적 비율 하한 (균등이면 1/속성 수 = 12.5%)
    console.log('\n적 출현 풀 (가중치 기준 구성, 속성 분포는 풀 가중치 합산)');
    console.log('  등급   출처         바퀴  풀(종)  패턴 종류 비율                       속성 비율');
    for (const cls of ['normal', 'elite'] as const) {
      for (const source of ['wild', 'environment', 'combo'] as const) {
        if (cls === 'normal' && source === 'combo') continue;
        if (cls === 'elite' && source === 'environment') continue;
        for (const lap of [1, 2, 3, 4, 6]) {
          const pool = enemyPool(cls, lap, source);
          const total = pool.reduce((a, e) => a + e.weight, 0);
          const byKind: Record<string, number> = {};
          const byWeak: Record<string, number> = {};
          for (const e of pool) {
            const k = enemyPatternKind(e.enemy);
            byKind[k] = (byKind[k] ?? 0) + e.weight / total;
            byWeak[e.enemy.element] = (byWeak[e.enemy.element] ?? 0) + e.weight / total;
          }
          const kinds = Object.entries(byKind).map(([k, v]) => `${k} ${(v * 100).toFixed(0)}%`).join(' · ');
          const weak = LIDS.map((l) => `${(((byWeak[l] ?? 0)) * 100).toFixed(0)}%`).join('/');
          console.log(`  ${cls.padEnd(6)} ${source.padEnd(11)} ${String(lap).padStart(3)}  ${String(pool.length).padStart(4)}   ${kinds.padEnd(44)} ${weak}`);
          for (const l of LIDS) {
            if ((byWeak[l] ?? 0) < WEAK_MIN) failures.push(`적 풀(${cls} ${source} ${lap}바퀴): ${l} 속성 적 비율 ${(((byWeak[l] ?? 0)) * 100).toFixed(0)}% < ${WEAK_MIN * 100}%`);
          }
        }
      }
    }
    // 실제 원정에서 만난 적 (전투 승리 처리, 6바퀴까지): 속성·패턴 종류 분포
    // C.129 (GDD 75장): 혈·독·허(특수 속성) 적은 강적·보스·공허의 밤·★3 이상에서만 나온다 → 특수 속성은 '전체 비율 하한' 대신 그 규칙을 검사한다.
    //  ① ★1 원정(바퀴 변이 없음·있음 각 200회): 규칙 밖(★1~2 일반 적, 그 바퀴 변이가 부르지 않음) 혈·독·허 등장 = 0  ② ★1 강적 · ★1 공허의 밤 일반 · ★3 일반 에서는 나온다(하한 SPECIAL_MIN)
    //  일반 속성(특수 제외)은 예전처럼 각 WEAK_MIN 이상 (분포는 변이 없는 ★1 원정 기준)
    const SPECIAL_MIN = { elite: 0.12, voidNight: 0.1, difficulty3: 0.08 }; // 측정(C.129, 혈·독·허 합): ★1 강적 19% · ★1 공허의 밤 일반 19%(247마리) · ★3 일반 14%
    const isSpecial = (el: string) => SPECIAL_ELEMENT_IDS.includes(el);
    const seenWeak: Record<string, number> = {};
    const seenKind: Record<string, number> = {};
    let seen = 0;
    const kindOf = new Map(ENEMIES.map((e) => [e.id, enemyPatternKind(e)]));
    const weakOf = new Map(ENEMIES.map((e) => [e.id, e.element]));
    // 특수 속성 등장 집계: [만난 수, 그중 혈·독·허]
    type Tally = [number, number];
    const sp = { offRule: 0, offRuleIds: new Set<string>(), elite: [0, 0] as Tally, voidNight: [0, 0] as Tally, normal: [0, 0] as Tally, d3normal: [0, 0] as Tally, d3elite: [0, 0] as Tally };
    for (const [difficulty, tileVariants] of [[1, false], [1, true], [3, false]] as const) {
      for (let seed = 1; seed <= 200; seed++) {
        const e = playExpedition(createExpedition({ factionId: 'hollow', seed, hunger: 0, condition: 100, difficulty, tileVariants, deck: sanitizeDeck(referenceTileStock(), 'hollow') }), { returnAfterLap: 6, playBattle: autoWin });
        for (const b of e.battles) {
          const w = weakOf.get(b.enemyId)!;
          const special = isSpecial(w) ? 1 : 0;
          if (difficulty === 3) {
            if (b.enemyClass === 'normal') { sp.d3normal[0]++; sp.d3normal[1] += special; }
            if (b.enemyClass === 'elite') { sp.d3elite[0]++; sp.d3elite[1] += special; }
            continue;
          }
          if (!tileVariants) {
            seen++;
            seenWeak[w] = (seenWeak[w] ?? 0) + 1;
            const k = kindOf.get(b.enemyId)!;
            seenKind[k] = (seenKind[k] ?? 0) + 1;
          }
          if (b.enemyClass === 'elite') { sp.elite[0]++; sp.elite[1] += special; continue; }
          if (b.enemyClass !== 'normal') continue; // 보스는 보스 데이터 고정 적
          const mut = mutationMods(e.variantLog.mutations.find((m) => m.lap === b.lap)?.id);
          if ((mut.specialEnemyChance ?? 0) > 0) { sp.voidNight[0]++; sp.voidNight[1] += special; continue; }
          sp.normal[0]++; sp.normal[1] += special;
          if (special && mut.elementBias !== w) { sp.offRule++; sp.offRuleIds.add(b.enemyId); } // 피의 달은 혈 적을 일부러 부른다 (75장 판단)
        }
      }
    }
    const pct = (a: Tally) => (a[0] ? (a[1] / a[0]) * 100 : 0).toFixed(0);
    console.log(`  실제 원정 200회(★1, 6바퀴까지, 전투 승리 처리)에서 만난 적 ${seen}마리: 속성 ${LIDS.map((l) => `${(((seenWeak[l] ?? 0) / seen) * 100).toFixed(0)}%`).join('/')} · 종류 ${Object.entries(seenKind).map(([k, n]) => `${k} ${((n / seen) * 100).toFixed(0)}%`).join(' · ')}`);
    console.log(`  혈·독·허 적(GDD 75장): ★1 일반(공허의 밤 밖) ${pct(sp.normal)}%(규칙 밖 ${sp.offRule}마리) · ★1 강적 ${pct(sp.elite)}%(${sp.elite[0]}마리) · ★1 공허의 밤 일반 ${pct(sp.voidNight)}%(${sp.voidNight[0]}마리) · ★3 일반 ${pct(sp.d3normal)}%(${sp.d3normal[0]}마리) · ★3 강적 ${pct(sp.d3elite)}%`);
    for (const l of LIDS) {
      if (isSpecial(l)) continue;
      if ((seenWeak[l] ?? 0) / seen < WEAK_MIN) failures.push(`원정에서 만난 적: ${l} 속성 적 비율 ${(((seenWeak[l] ?? 0) / seen) * 100).toFixed(0)}% < ${WEAK_MIN * 100}%`);
    }
    // C.531 (GDD 6-7 v6.161, 사용자 2026-11-23 등장 제한 완화 — ★1~2 일반 칸 0 → 기본 0.1): 옛 가드 '규칙 밖 0마리' → '드물게'(0 초과 10% 이하). 전 0마리(1% = 피의 달 혈) → 후 289마리(5%)
    const offRate = sp.normal[0] ? sp.offRule / sp.normal[0] : 0;
    if (offRate <= 0 || offRate > 0.1) failures.push(`원정에서 만난 적: ★1 일반 칸의 혈·독·허무 적 ${sp.offRule}마리 = ${(offRate * 100).toFixed(1)}% (${[...sp.offRuleIds].join(', ')}) — 가드 0 초과 10% 이하 밖 (GDD 6-7 기본 0.1)`);
    const spMin = (label: string, a: Tally, min: number) => {
      if (!a[0] || a[1] / a[0] < min) failures.push(`원정에서 만난 적: ${label} 혈·독·허 비율 ${pct(a)}%(${a[0]}마리 중) < ${min * 100}% — GDD 75장 강적·★3·공허의 밤에서는 나와야 한다`);
    };
    spMin('★1 강적', sp.elite, SPECIAL_MIN.elite);
    spMin('★1 공허의 밤 일반', sp.voidNight, SPECIAL_MIN.voidNight);
    spMin('★3 일반', sp.d3normal, SPECIAL_MIN.difficulty3);
  }
}

/** 흡수·리스크 */
export function runAbsorb(): void {
  // ── 흡수·리스크(P3, C.6 조건): 흡수 가능 비율, 흡수 자동 플레이(계통 모으기) ──
  console.log(`\n흡수 원정 (자동 플레이 ${M}회: 흡수 가능하면 흡수하고 같은 속성을 모음 / 비교: 항상 놓아줌) — 흡수 조건 없음(C.125 GDD 71장: 이기면 언제나)`);
  if (want('absorb')) for (const stopLap of [4, 6]) {
    for (const policy of ['absorb', 'mixed', 'release'] as const) {
      let absorbs = 0;
      let releases = 0;
      let bt = 0;
      let defeated = 0;
      let traits = 0;
      let risk = 0;
      let riskRuns = 0;
      let secs = 0;
      let battles = 0;
      let wins = 0;
      let absorbable = 0;
      let voids = 0;
      let food = 0;
      for (let seed = 1; seed <= M; seed++) {
        const e = playExpedition(createExpedition({ factionId: 'hollow', seed, hunger: 20, condition: 80, deck }), { returnAfterLap: stopLap, fullHp: true, absorb: policy === 'release' ? 'release' : 'absorb', ...(policy === 'mixed' ? { absorbWanted: mixedWanted } : {}) });
        absorbs += e.absorbRecords.filter((a) => a.absorbed).length;
        releases += e.absorbRecords.filter((a) => !a.absorbed).length;
        if (e.breakthrough) bt++;
        if (e.outcome === 'defeated') defeated++;
        traits += e.build.owned.length;
        // C.212 (GDD 134장 5): 1단계 몸은 체력 가득 봇도 3~4바퀴 전투에서 지기 시작해(바퀴당 적 공격 +30%) 끝 리스크는 그 바퀴까지 간 원정만 센다 (진 원정은 '4바퀴 끝'이 아님)
        if (e.outcome !== 'defeated') { risk += e.risk; riskRuns++; }
        food += e.foodLoot.length;
        for (const b of e.battles) {
          secs += b.durationSeconds;
          battles++;
          voids += b.voidUsed;
          if (b.won) wins++;
          if (b.absorbable) absorbable++;
        }
      }
      absorbStats[`${stopLap}-${policy}`] = { breakthrough: bt, defeated, absorbableRate: wins ? absorbable / wins : 0, endRisk: risk / Math.max(1, riskRuns) };
      console.log(
        `  ${stopLap}바퀴 ${POLICY_NAME[policy]}: 흡수 ${(absorbs / M).toFixed(1)}회 · 놓아줌 ${(releases / M).toFixed(1)}회 · 승리 중 흡수 가능 ${wins ? ((absorbable / wins) * 100).toFixed(0) : 0}% · 한계 돌파 ${bt}/${M} · 패배 ${defeated}/${M} · 끝 특성 ${(traits / M).toFixed(1)}개 · 끝 리스크 ${(risk / Math.max(1, riskRuns)).toFixed(0)} · 전투당 ${(secs / battles).toFixed(1)}초 · 공허 사용 ${(voids / battles).toFixed(2)}/전투 · 먹이 전리품 ${(food / M).toFixed(1)}개`,
      );
    }
  }
  // 회귀 가드(흡수 봇은 쉬지도 놓아주지도 않는 극단이다): 기본 4바퀴 흡수 플레이는 절반 이하만 돌파하고, 항상 놓아주면 돌파하지 않으며, 6바퀴 흡수 플레이는 돌파가 의미 있게 생겨야 한다
  if (want('absorb')) {
  // C.603 (마스터AT 12-01 '4바퀴 흡수 돌파는 새 전투 모델로 기준 갱신'): 50% → 60% — 전투 시작 블록 3개에 폭주 몫이 들어가 흡수 플레이 리스크가 빨리 참(38/60 → perVoidBlock 4.0 뒤 34/60)
  if ((absorbStats['4-absorb']?.breakthrough ?? 0) > M * 0.6) failures.push(`4바퀴 흡수 플레이 돌파 ${absorbStats['4-absorb']?.breakthrough}/${M} > 60%`);
  if ((absorbStats['6-absorb']?.breakthrough ?? 0) < M * 0.5) failures.push(`6바퀴 흡수 플레이 돌파 ${absorbStats['6-absorb']?.breakthrough}/${M} < 50% (리스크가 약하다)`);
  if ((absorbStats['4-release']?.breakthrough ?? 0) > 0) failures.push('4바퀴에서 항상 놓아줘도 한계 돌파가 생긴다');
  }
  // GDD 23-2 리스크 목표 (C.52): 평범한 4바퀴(흡수·놓아주기 섞음)는 끝 40~60·돌파 10% 이하, 둥지 재우기·쓰다듬기는 한 번에 −20 안팎(−15~−25)
  if (want('absorb')) {
    const m4 = absorbStats['4-mixed']!;
    // C.63 (마스터 결정): 끝 리스크 판정은 60판이면 잡음이 ±3 쯤이라 경계(40)에서 흔들린다 → 같은 봇을 시드 1~RISK_M 으로 더 돌린 평균으로 판정한다 (위 60판 줄은 참고)
    const RISK_M = 300;
    let riskSum = 0;
    let riskN = 0;
    for (let seed = 1; seed <= RISK_M; seed++) {
      const e = playExpedition(createExpedition({ factionId: 'hollow', seed, hunger: 20, condition: 80, deck }), { returnAfterLap: 4, fullHp: true, absorb: 'absorb', absorbWanted: mixedWanted });
      if (e.outcome === 'defeated') continue; // C.212: 진 원정은 '4바퀴 끝'이 아니다 (위 60판 줄과 같은 기준)
      riskSum += e.risk;
      riskN++;
    }
    m4.endRisk = riskSum / Math.max(1, riskN);
    console.log(`  리스크 판정 표본: 4바퀴 섞음 ${RISK_M}판(시드 1~${RISK_M}) 중 4바퀴를 마친 ${riskN}판 평균 끝 리스크 ${m4.endRisk.toFixed(1)}`);
    // C.63 (마스터 승인, GDD 28-1): 300판 판정에서 치명타 전(39.40)·후(39.4) 모두 40 바로 아래 — 목표 40~60(23-2, provisional)은 그대로 두고 회귀 가드 하한만 39
    // C.69 (B-1): 놓아주기 −6 → −5 로 41.3 이 되어 가드 하한을 목표대로 40 으로 되돌림
    const RISK_GUARD_MIN = 40;
    console.log(`  리스크 목표(23-2): 4바퀴 섞음 끝 ${m4.endRisk.toFixed(1)} (목표 40~60, 가드 하한 ${RISK_GUARD_MIN} — C.69) · 돌파 ${m4.breakthrough}/${M} (10% 이하) · 6바퀴 흡수 돌파 ${absorbStats['6-absorb']!.breakthrough}/${M} (50% 이상) · 둥지 재우기 ${BALANCE.provisional.risk.nestActions.sleep.risk} · 쓰다듬기 ${BALANCE.provisional.risk.nestActions.pet.risk}`);
    if (m4.endRisk < RISK_GUARD_MIN || m4.endRisk > 60) failures.push(`4바퀴 섞음 원정 끝 리스크 ${m4.endRisk.toFixed(1)} — 가드 ${RISK_GUARD_MIN}~60 (목표 40~60, GDD 23-2·28-1)`);
    if (m4.breakthrough > M * 0.1) failures.push(`4바퀴 섞음 원정 돌파 ${m4.breakthrough}/${M} > 10% (GDD 23-2 "무리해야 돌파")`);
    for (const a of ['sleep', 'pet'] as const) {
      const r = BALANCE.provisional.risk.nestActions[a].risk;
      // C.136 (GDD 84장 10번 "광기 수치 너무 잘 줄어드는듯"): 23-2 의 "한 번에 크게(−20)" → −10 안팎으로 기획 변경 (가드 목표값을 새 기획에 맞춤)
      if (r > -8 || r < -12) failures.push(`둥지 ${a} 리스크 ${r} — 목표 −10 안팎 (GDD 23-2 → 84장 10번)`);
    }
  }
}

/** 흡수 가능 비율 가드 (보스 1 구간 뒤에 찍는다) */
export function runAbsorbableGuard(): void {
  // 흡수 가능 비율: C.125 (GDD 71장) 흡수 조건 삭제 — 이긴 전투는 늘 흡수 가능이어야 한다 (옛 가드 25~85% 대신)
  if (want('absorb')) for (const lap of [4, 6]) {
    const ar = absorbStats[`${lap}-absorb`]?.absorbableRate ?? 0;
    if (ar < 1) failures.push(`${lap}바퀴 흡수 플레이: 승리 중 흡수 가능 비율 ${(ar * 100).toFixed(0)}% < 100% (GDD 71장: 이기면 언제나 흡수)`);
  }
}
