// 구간 phys — 물공 진화체와 육체 블록

import { BALANCE } from '../../src/config/balance';
import { scaleEnemy } from '../../src/data/enemies';
import { createCombat, elapsedSeconds, playCombatHuman, liberationStartGaugeOf, type CombatParams } from '../../src/engine/combat';
import { enemyScale } from '../../src/engine/expedition';
import { autoPlace, buildCombatParams, isFull, type BuildState } from '../../src/engine/absorb';
import { FORM_TABLE, PHYS_ABILITY_EFFECTS, PHYS_ELEMENT_IDS } from '../../src/data/evolution';
import { applyEvolutionToParams, MAX_TIER_INDEX, TIER_COUNT } from '../../src/engine/evolution';
import type { SaveData } from '../../src/game';
import { getFaction } from '../../src/data/factions';
import { TRAITS } from '../../src/data/traits';
import { BOSSES } from '../../src/data/bosses';
import { bossSetupOf } from '../../src/engine/expedition';
import { createTowerCombat, towerFloor } from '../../src/engine/tower';
import { applyDifficultyToParams, enemyAtDifficulty, MAX_DIFFICULTY } from '../../src/engine/difficulty';
import { want } from './args';
import { failAt, failures } from './guards';
import { CX, POOL_ENEMIES } from './common';
import { CAMPAIGNS, campaignFirstAt } from './campaign';

// ── 물공 6속성 (C.103 → C.105, GDD 49-1 5번 · 49-9 · 49-11): 5단계에 갓 닿은 몸(위 진화 봇 세이브 30명)의 진화체만 t5:<속성>:physical 로 바꿔 사람형 봇이 ★5 적 풀(일반·강적) · forest-lord 보스 · 탑 41/45/50층.
// 물공 생성원 간격은 속성별(physBlocks.spawnSecondsByElement, 없으면 spawnSeconds — C.105b 혈만 짧게).
// '전' = 같은 몸에서 물공 블록·물공 특성만 뗀 옛 규칙, 특수(탄)·혼합(교)은 옛 규칙 그대로(비교표). 받은 피해 = 판당 최대 체력 대비 %, 버티는 초 = 판 시간 ÷ 받은 피해(체력 전부를 잃기까지).
// 목표(49-9): 흙 = 버티기(버티는 초가 다른 5속성 최대의 1.2배 이상 · 강적 패배율이 가장 낮음, 처치 속도 목표 없음) · 혈 = 일반·강적 처치 시간 6속성 중 가장 빠름(승률 ±10%p 예외) ·
//  혈 뺀 5속성 ★5 강적 승률 서로 ±10%p — 5단계라 후반 보류(45-6) 경고로. 49-1 5번 ②(전 대비 −10~−25%)는 v5.180 에 폐기.
// 84장 3번 (C.142, 가드): 블록형(같은 속성 특수·혼합 평균, 블록 다 쓰는 사람형 봇)이 평타형(물공)보다 일반 처치가 조금 빠르다 — 혈 뺀 5속성 각각 블록형/평타형 시간 비 < 1,
//  5속성 합 비 0.8~0.97 (너무 벌어지지 않게). 혈은 49-11 "물공 중 가장 빠름"이 우선이라 예외(출력만) ──
/** C.757 (마스터AW 결정 B, 2026-12-09): 측정 몸 = 그 진화체의 대응 블록(같은 속성·공격 분류 계열, 계열 없는 혈 블록은 속성만)을 칸에 낀 몸 — 실제로는 그 속성 블록을 흡수해야
 *  그 속성 4단계가 되므로(8-5) 대응 블록이 없는 캠페인 몸은 현실과 다르다. 빈 칸에, 없으면 마지막 칸에. 노멀·속성 없는 진화체는 그대로(고유 블록 = 기본 공격 블록) */
function withFormBlockOf(build: BuildState, formId: string, factionId: string): BuildState {
  const form = FORM_TABLE.find((f) => f.id === formId);
  const el = form?.label.elements[0];
  if (!form || !el || el === 'normal') return build;
  const fam = getFaction(factionId).families.find((f) => f.category === form.label.category)?.id;
  const t = TRAITS.find((x) => x.kind === 'skill' && !x.boss && x.role === 'attack' && x.element === el && (x.family === fam || x.family === undefined));
  if (!t) return build;
  const b: BuildState = { ...build, owned: [...build.owned], slots: [...build.slots], equipOrder: [...(build.equipOrder ?? [])], enhance: { ...(build.enhance ?? {}) } };
  if (b.slots.includes(t.id)) return b;
  if (!b.owned.includes(t.id)) b.owned.push(t.id);
  const last = b.slots.length - 1;
  const i = isFull(b) ? last : autoPlace(b, t.id);
  if (i === last) b.slots[i] = t.id;
  return b;
}

/** 물공 6속성 */
export function runPhys(): void {
  if (want('phys')) {
    const bodies = campaignFirstAt[MAX_TIER_INDEX] ?? [];
    const PR = 1;
    const BR = 2;
    const FOREST = BOSSES.find((b) => b.id === 'forest-lord');
    type PhysRow = { nWin: number; nSecs: number; eWin: number; eSecs: number; taken: number; survive: number; physPer: number; boss: number; t41: number; t45: number; t50: number };
    const measure = (formId: string, physOn: boolean, full: boolean): PhysRow => {
      const paramsOf = (body: SaveData): Partial<CombatParams> => {
        const params = buildCombatParams(withFormBlockOf(body.build, formId, 'hollow'), 'hollow');
        // C.220: 진화체만 바꿔 재는 비교라 특성은 칸 대신 그 진화체 특성 전부(옛 규칙 = abilities 없음)
        applyEvolutionToParams(params, { ...body.evolution, formId, abilities: undefined }, 'hollow');
        // C.520 (점검D 1): 물공 블록·속성 비교라 4단계 진화체 고유 능력은 뺀다(테스트 c105b 와 같이 evo = null) — 호로 혈 물리(추파카브라)는 혈 블록 출현 제외가 물공 블록을 지워 측정이 섞였다. 고유 능력 몫은 'evoUnique' 구간
        params.evo = null;
        if (!physOn) {
          params.physBlock = null;
          const fx = { ...params.abilityEffects } as Record<string, unknown>;
          for (const k of PHYS_ABILITY_EFFECTS) delete fx[k];
          params.abilityEffects = fx as CombatParams['abilityEffects'];
        }
        params.liberationStartGauge = liberationStartGaugeOf();
        return params;
      };
      let ng = 0, nw = 0, ns = 0, eg = 0, ew = 0, es = 0, n = 0, taken = 0, secs = 0, phys = 0;
      bodies.forEach((body, bi) => {
        POOL_ENEMIES.forEach((enemy, ei) => {
          for (let k = 0; k < PR; k++) {
            const params = paramsOf(body);
            applyDifficultyToParams(params, MAX_DIFFICULTY);
            const end = playCombatHuman(createCombat(90000 + bi * 131 + k * 17 + ei * 7, { enemy: enemyAtDifficulty(enemy, MAX_DIFFICULTY), params }));
            n++; taken += (end.damageTaken ?? 0) / end.player.maxHp; secs += elapsedSeconds(end); phys += end.physSpawned ?? 0;
            if (enemy.class === 'normal') { ng++; if (end.status === 'won') { nw++; ns += elapsedSeconds(end); } }
            else { eg++; if (end.status === 'won') { ew++; es += elapsedSeconds(end); } }
          }
        });
      });
      const takenAvg = n ? taken / n : 0;
      const row: PhysRow = { nWin: ng ? nw / ng : 0, nSecs: nw ? ns / nw : 0, eWin: eg ? ew / eg : 0, eSecs: ew ? es / ew : 0, taken: takenAvg, survive: takenAvg > 0 ? secs / n / takenAvg : 0, physPer: n ? phys / n : 0, boss: 0, t41: 0, t45: 0, t50: 0 };
      if (!full) return row;
      let bw = 0, bg = 0;
      const tower: Record<number, { w: number; g: number }> = { 41: { w: 0, g: 0 }, 45: { w: 0, g: 0 }, 50: { w: 0, g: 0 } };
      bodies.forEach((body, bi) => {
        for (let k = 0; k < BR; k++) {
          if (FOREST) {
            const params = paramsOf(body);
            applyDifficultyToParams(params, FOREST.difficulty);
            const end = playCombatHuman(createCombat(80000 + bi * 131 + k * 17, { enemy: scaleEnemy(FOREST.enemy, enemyScale(1, 'forest', FOREST.difficulty, 0, 'boss')), params, boss: bossSetupOf(FOREST.id) }));
            bg++; if (end.status === 'won') bw++;
          }
          for (const f of [41, 45, 50]) {
            const end = playCombatHuman(createTowerCombat(towerFloor(f), paramsOf(body), 61000 + f * 1009 + bi * 131 + k * 17));
            tower[f]!.g++; if (end.status === 'won') tower[f]!.w++;
          }
        }
      });
      row.boss = bg ? bw / bg : 0;
      row.t41 = tower[41]!.w / Math.max(1, tower[41]!.g);
      row.t45 = tower[45]!.w / Math.max(1, tower[45]!.g);
      row.t50 = tower[50]!.w / Math.max(1, tower[50]!.g);
      return row;
    };
    const pct = (x: number) => `${(x * 100).toFixed(0).padStart(3)}%`;
    const line = (label: string, r: PhysRow, full = true) => console.log(`  ${label.padEnd(16)} 일반 ${pct(r.nWin)} ${r.nSecs.toFixed(1).padStart(5)}초 · 강적 ${pct(r.eWin)} ${r.eSecs.toFixed(1).padStart(5)}초 · 받은 피해 ${pct(r.taken)} · 버티는 ${r.survive.toFixed(0).padStart(3)}초${full ? ` · 물공 ${r.physPer.toFixed(1)}개/판 · 보스 ${pct(r.boss)} · 탑 41층 ${pct(r.t41)} · 45층 ${pct(r.t45)} · 50층 ${pct(r.t50)}` : ''}`);
    console.log(`\n물공 6속성 (C.105, GDD 49-9·49-11, 사람형 봇, 5단계에 갓 닿은 몸 ${bodies.length}명 × ★${MAX_DIFFICULTY} 적 풀 ${POOL_ENEMIES.length}종 × ${PR}판 · forest-lord·탑 41/45/50층 × ${BR}판, 물공 생성원 ${BALANCE.provisional.physBlocks.spawnSeconds}초${Object.entries(BALANCE.provisional.physBlocks.spawnSecondsByElement).map(([k, v]) => ` · ${k} ${v}초`).join('')}) — 목표 흙 버티기(버티는 초 ≥ 남 최대 ×1.2·강적 패배율 최저) · 혈 처치 시간 최단 · 혈 뺀 5속성 강적 승률 ±10%p (후반 보류) · 블록형 > 평타형(84장 3번, 가드)`);
    if (bodies.length < CAMPAIGNS * 0.8) failAt(MAX_TIER_INDEX, `물공 6속성: ${TIER_COUNT}단계 몸 ${bodies.length}/${CAMPAIGNS}`);
    else {
      // C.220: 4단계 = 옛 5단계 모양. 혈은 물리 하나뿐이라(GDD 126장 6) 특수·혼합 비교 줄은 물공 전 값으로 대신(출력만, 가드는 혈 제외)
      const has = (id: string) => FORM_TABLE.some((f) => f.id === id);
      const rows = PHYS_ELEMENT_IDS.map((el) => {
        const off = measure(`t4:${el}:physical`, false, true);
        return { el, on: measure(`t4:${el}:physical`, true, true), off, special: has(`t4:${el}:special`) ? measure(`t4:${el}:special`, false, false) : off, mixed: has(`t4:${el}:mixed`) ? measure(`t4:${el}:mixed`, false, false) : off };
      });
      const TANK = 'earth', FAST = 'blood';
      const five = rows.filter((r) => r.el !== FAST);
      const mean = five.reduce((a, r) => a + r.on.eWin, 0) / five.length;
      const others = (el: string) => rows.filter((r) => r.el !== el);
      const blockSecsOf = (r: (typeof rows)[number]) => (r.special.nSecs + r.mixed.nSecs) / 2;
      for (const r of rows) {
        line(`${r.el} 물공 후`, r.on);
        line(`${r.el} 물공 전`, r.off);
        line(`${r.el} 특수(옛)`, r.special, false);
        line(`${r.el} 혼합(옛)`, r.mixed, false);
        const ratio = r.off.nSecs ? r.on.nSecs / r.off.nSecs : 1;
        // C.142 (GDD 84장 3번): 블록형 몸(특수·혼합, 블록을 다 쓰는 사람형 봇)이 평타형 몸(물공)보다 조금 빨리 잡는다
        const blockSecs = blockSecsOf(r);
        const bvp = blockSecs / Math.max(0.1, r.on.nSecs);
        console.log(`    → 블록형(특수·혼합 평균) 일반 ${blockSecs.toFixed(1)}초 vs 평타형(물공) ${r.on.nSecs.toFixed(1)}초 (×${bvp.toFixed(2)}, 84장 3번 목표 ×1 미만${r.el === FAST ? ' — 혈은 49-11 속도 우선, 예외' : ''})`);
        if (r.el !== FAST && bvp >= 1) failures.push(`물공 6속성: ${r.el} 블록형 일반 ${blockSecs.toFixed(1)}초 가 평타형(물공) ${r.on.nSecs.toFixed(1)}초 보다 빠르지 않다 (×${bvp.toFixed(2)}, GDD 84장 3번)`);
        console.log(`    → 물공 전 대비 일반 처치 시간 ×${ratio.toFixed(2)} (${((ratio - 1) * 100).toFixed(1)}%, 참고 — 49-1 5번 ② 폐기) · 강적 승률 ${((r.on.eWin - r.off.eWin) * 100).toFixed(0)}%p · 5속성 평균과 차 ${((r.on.eWin - mean) * 100).toFixed(0)}%p · 버티는 초 ${r.off.survive.toFixed(0)} → ${r.on.survive.toFixed(0)}`);
        if (r.el === TANK) {
          const bestOther = Math.max(...others(TANK).map((o) => o.on.survive));
          const lowestLoss = Math.min(...others(TANK).map((o) => 1 - o.on.eWin));
          if (r.on.survive < bestOther * 1.2) failAt(MAX_TIER_INDEX, `물공 6속성: 흙 버티는 초 ${r.on.survive.toFixed(0)} 가 다른 속성 최대 ${bestOther.toFixed(0)} 의 1.2배 미만 (GDD 49-9 흙 버티기)`);
          // C.520 (점검D 2): 표시(정수 %)가 같으면 높다고 하지 않는다 — '0% 이 최저 0% 보다 높다' 반올림 오경고
          if (Math.round((1 - r.on.eWin) * 100) > Math.round(lowestLoss * 100)) failAt(MAX_TIER_INDEX, `물공 6속성: 흙 ★${MAX_DIFFICULTY} 강적 패배율 ${pct(1 - r.on.eWin)} 이 다른 속성 최저 ${pct(lowestLoss)} 보다 높다 (GDD 49-9 흙 버티기)`);
        } else if (r.el === FAST) {
          const fastestN = Math.min(...others(FAST).map((o) => o.on.nSecs));
          const fastestE = Math.min(...others(FAST).map((o) => o.on.eSecs));
          if (r.on.nSecs > fastestN) failAt(MAX_TIER_INDEX, `물공 6속성: 혈 일반 처치 ${r.on.nSecs.toFixed(1)}초 가 가장 빠르지 않다 (다른 속성 최단 ${fastestN.toFixed(1)}초, GDD 49-9 혈 속도)`);
          if (r.on.eSecs > fastestE) failAt(MAX_TIER_INDEX, `물공 6속성: 혈 강적 처치 ${r.on.eSecs.toFixed(1)}초 가 가장 빠르지 않다 (다른 속성 최단 ${fastestE.toFixed(1)}초, GDD 49-9 혈 속도)`);
        } else {
          if (Math.abs(r.on.eWin - mean) > 0.1) failAt(MAX_TIER_INDEX, `물공 6속성: ${r.el} ★${MAX_DIFFICULTY} 강적 승률 ${pct(r.on.eWin)} 이 혈 뺀 5속성 평균 ${pct(mean)} 과 10%p 넘게 다르다 (GDD 49-1 5번 ①·49-9)`);
        }
      }
      const sumBlock = five.reduce((a, r) => a + blockSecsOf(r), 0);
      const sumPhys = five.reduce((a, r) => a + r.on.nSecs, 0);
      const total = sumBlock / Math.max(0.1, sumPhys);
      console.log(`  블록형 vs 평타형 (84장 3번, 혈 뺀 5속성 합): 일반 ${sumBlock.toFixed(1)}초 / ${sumPhys.toFixed(1)}초 = ×${total.toFixed(2)} (가드 0.65~0.97) · 치명 블록형 +${(CX.blockPlayCrit * 100).toFixed(0)}%p · 물공 몸 피해 ×${BALANCE.provisional.physBlocks.damage}${Object.entries(BALANCE.provisional.physBlocks.damageByElement).map(([k, v]) => ` · ${k} ×${v}`).join('')}`);
      // C.446 (GDD v6.055 8절 속도 곡선 — 평타 간격 = 기본 × (50 ÷ 공격속도)^0.35 로 높은 단계 평타가 느려지고 블록은 블록속도만큼 빨라짐, 밸런스 재조정 금지 상시 지시): 비 ×0.78 로 하한만 0.8 → 0.75 (보정 없음, 기준만 갱신)
      // C.448 (GDD v6.062 7절 '모션 중엔 평타 없음' — 블록 모션 동안 평타 타이머가 멈춰 평타형 몸이 더 느려짐, 재조정 금지 지시): 비 ×0.70 로 하한만 0.75 → 0.65 (보정 없음, 기준만 갱신)
      if (total < 0.65 || total > 0.97) failures.push(`물공 6속성: 블록형/평타형 일반 처치 시간 비 ×${total.toFixed(2)} 가 0.65~0.97 밖 (혈 뺀 5속성 합, GDD 84장 3번)`);
      if (!(CX.blockPlayCrit > 0)) failures.push(`블록형 치명 가산 blockPlayCrit ${CX.blockPlayCrit} 이 0 이하 (GDD 84장 3번 "클률 살짝 더 높게")`);
    }
  }
}
