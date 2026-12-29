// 구간 ladder · leanings — 스토리 사다리, 적 성향

import { BALANCE } from '../../src/config/balance';
import { scaleEnemy } from '../../src/data/enemies';
import { playCombatHuman, liberationStartGaugeOf } from '../../src/engine/combat';
import { applyGearToParams, carryOfItems, legendOptsLines } from '../../src/engine/gear';
import { getGearLegend } from '../../src/data/gear';
import { engraveId, weaponCarryItems } from '../../src/engine/weapon';
import { buildCombatParams } from '../../src/engine/absorb';
import type { EnemyDef, StatId } from '../../src/data/schema';
import { applyEvolutionToParams, currentStats, MAX_TIER_INDEX, zeroStats } from '../../src/engine/evolution';
import type { SaveData } from '../../src/game';
import { towerFloor } from '../../src/engine/tower';
import { bossRushDiffRA, bossRushEnemy, bossRushEntries, createSpecialCombat, raidDiffRA, raidEntries } from '../../src/engine/specialDungeon';
import { raEnemyScale } from '../../src/engine/contentLevels';
import { cellSecs, cellWin, measureFoe, measureStage, rungBodies, rungForR, rungRA, RUNGS, type Rung } from '../lib/ladder';
import { applyBossWall, applyFoeLeaning, LEANING_STAT, raidLeaning } from '../../src/engine/foeLeaning';
import { cloneEvolution, evCapsOf } from '../../src/engine/evolution';
import { MAX_DIFFICULTY } from '../../src/engine/difficulty';
import { want } from './args';
import { guardBand } from '../lib/guardExceptions';
import { failAt } from './guards';
import { guardBodies } from './campaign';

/** 사다리 가드 */
export function runLadder(): void {
  // ── 사다리 가드 (레벨 디자인 v3 코딩 F, GDD 7-16 v6.445 — 옛 측정 scripts/level-ladder-1205.ts → 구간 'ladder'. 옛 '등급전'·'도전의 탑'·'특수던전' 구간(★n = n단계 캠페인 몸)을 대신한다) ──
  // 칸마다 대표 몸(scripts/lib/ladder RUNGS) × 그 칸 권장 스테이지 노멀: 일반 처치 초 · 강적 승률 · 챕터 보스 승률(목표 = balance adventure.ladder). 칸 사이 체감 = 앞 칸 스테이지에서
  // 다음 칸 몸이 강적 처치 −15% 또는 승률 +15%p. 1~3단계 칸은 실패, 4단계 이후 칸은 후반 보류(LATE_HOLD) 경고. 목표 미달로 기록한 칸(ladder.known)은 '목표 미달' 줄만.
  // 같은 몸으로 탑(층 R — 가장 가까운 칸 몸)·요일던전 8단계·보스전/토벌전 끝 보스(쉬움·노멀·어려움)·번호 쟁탈전(No.10 갓 4단계 · No.1 등급 상)을 재는 줄도 같이
  if (want('ladder')) {
    const LD = BALANCE.provisional.adventure.ladder;
    const known = new Set<string>(LD.known);
    const pct = (x: number) => `${(x * 100).toFixed(0)}%`;
    const judge = (r: Rung, key: string, ok: boolean, msg: string) => {
      if (ok) return;
      if (known.has(`${r.id}:${key}`)) { console.log(`    목표 미달(기록): ${msg}`); return; }
      failAt(r.tier, `사다리 ${msg}`);
    };
    console.log(`\n사다리 가드 (코딩 F, 사람형 봇 — 칸마다 대표 몸 × 권장 스테이지 노멀, 일반 ${LD.normalSecs[0]}~${LD.normalSecs[1]}초 · 강적 ${pct(LD.elite[0])}~${pct(LD.elite[1])} · 챕터 보스 ${pct(LD.boss[0])}~${pct(LD.boss[1])} · 칸 사이 강적 처치 −${pct(LD.step.time)} 또는 승률 +${pct(LD.step.win)}p)`);
    console.log('  칸                         스테이지(R·A)        일반 승/초      강적 승/초      챕터 보스 승/초      칸 사이(앞 칸 스테이지 강적)');
    let prev: Rung | null = null;
    for (const r of RUNGS) {
      const bodies = rungBodies(r);
      const m = measureStage(bodies, r.stage, r.boss);
      const ra = rungRA(r.stage);
      let step = '';
      if (prev) {
        const a = measureStage(rungBodies(prev), prev.stage, null);
        const b = measureStage(bodies, prev.stage, null);
        const dt = cellSecs(a.e) > 0 ? (cellSecs(b.e) - cellSecs(a.e)) / cellSecs(a.e) : 0;
        const dw = cellWin(b.e) - cellWin(a.e);
        step = `${prev.stage} 강적 ${pct(cellWin(a.e))} ${cellSecs(a.e).toFixed(1)}초 → ${pct(cellWin(b.e))} ${cellSecs(b.e).toFixed(1)}초 (${dt <= 0 ? '' : '+'}${pct(dt)} · ${dw >= 0 ? '+' : ''}${pct(dw)}p)`;
        judge(r, 'step', dt <= -LD.step.time || dw >= LD.step.win || cellWin(a.e) >= 0.99, `${prev.id} → ${r.id} 체감: ${prev.stage} 강적 처치 ${pct(dt)} · 승률 ${dw >= 0 ? '+' : ''}${pct(dw)}p (목표 −${pct(LD.step.time)} 또는 +${pct(LD.step.win)}p)`);
      }
      const bossTxt = m.b ? `${r.boss} ${pct(cellWin(m.b))} ${cellSecs(m.b).toFixed(1)}초` : '—';
      console.log(`  ${`${r.id} ${r.name}`.padEnd(26)} ${`${r.stage}(R${ra.R}${ra.A !== 1 ? `·A${ra.A}` : ''})`.padEnd(20)} ${`${pct(cellWin(m.n))} ${cellSecs(m.n).toFixed(1)}초`.padEnd(15)} ${`${pct(cellWin(m.e))} ${cellSecs(m.e).toFixed(1)}초`.padEnd(15)} ${bossTxt.padEnd(20)} ${step}`);
      const ns = cellSecs(m.n);
      const slack = r.tier >= 3 ? LD.lateSlack : 0; // 4단계 칸 표본 오차 여유 (C.961)
      judge(r, 'normal', cellWin(m.n) >= 0.95 && ns >= LD.normalSecs[0] && ns <= LD.normalSecs[1], `${r.id} ${r.stage} 일반: ${pct(cellWin(m.n))} ${ns.toFixed(1)}초 (목표 ${LD.normalSecs[0]}~${LD.normalSecs[1]}초)`);
      judge(r, 'elite', cellWin(m.e) >= LD.elite[0] && cellWin(m.e) <= LD.elite[1] + slack, `${r.id} ${r.stage} 강적 승률 ${pct(cellWin(m.e))} (목표 ${pct(LD.elite[0])}~${pct(LD.elite[1])})`);
      if (m.b) {
        const [lo, hi] = guardBand(`사다리 ${r.id} boss`, LD.boss[0], LD.boss[1] + slack); // 칸 하나만의 예외 (C.989)
        judge(r, 'boss', cellWin(m.b) >= lo && cellWin(m.b) <= hi, `${r.id} ${r.boss} 챕터 보스 승률 ${pct(cellWin(m.b))} (목표 ${pct(LD.boss[0])}~${pct(LD.boss[1])}, 판정 ${pct(lo)}~${pct(hi)})`);
      }
      prev = r;
    }

    // 탑 마지막 층만 (C.960): 다 키운 몸(가장 센 칸)의 끝 보스 — 챕터 보스 기준. 나머지 층·요일던전·보스전·토벌전·번호 쟁탈전은 장비 낀 봇 몸으로 재는 'story' 구간으로 옮겼다
    const last = towerFloor(BALANCE.provisional.tower.floors);
    const top = rungForR(last.ra.R);
    const w = cellWin(measureFoe(rungBodies(top), last.ra.R, last.enemy, 3, 61000 + last.floor * 1009, last.bossId ?? undefined));
    console.log(`  탑 ${last.floor}층 보스(R${last.ra.R}·A${last.ra.A}, ${top.id}) ${pct(w)}`);
    if (w < LD.boss[0] || w > LD.boss[1]) failAt(top.tier, `탑 ${last.floor}층 보스 승률 ${pct(w)} (목표 ${pct(LD.boss[0])}~${pct(LD.boss[1])} — 챕터 보스 기준, ${top.id})`);
  }
}

/** 적 성향 */
export function runLeanings(): void {
  // ── 숨은 피해 성향 (C.576, GDD 8-1 v6.265·v6.266 — 참고 지표, 가드 없음): 보스전 보스·토벌전 끝 보스를 권장 ★ 몸(★1 = 2단계)으로 두 번 싸운다 —
  //    '문턱 아래' = 봇 몸 그대로, '문턱 위' = 같은 몸에 성향이 막는 능력치(방어·정신력·체력) 노력치 + 능력치 하나 상한 × investShare(맥스의 절반 안쪽). 같은 화력(힘·지능·블록 그대로).
  //    목표 = 아래 약 30% · 위 70% 이상. 성향·문턱은 화면에 없다(엔진만) ──
  if (want('leanings')) {
    const FL = BALANCE.provisional.foeLeaning;
    const LR = 4;
    const pct = (x: number) => `${(x * 100).toFixed(0)}%`;
    const paramsOf = (body: SaveData, stat: StatId | null) => {
      const params = buildCombatParams(body.build, 'hollow');
      const e = cloneEvolution(body.evolution);
      if (stat) e.ev[stat] = Math.min(evCapsOf(e).perStatOf[stat], e.ev[stat] + Math.floor(evCapsOf(e).perStatOf[stat] * FL.investShare));
      applyEvolutionToParams(params, e, 'hollow');
      params.liberationStartGauge = liberationStartGaugeOf();
      return params;
    };
    const statOf = (body: SaveData, stat: StatId, up: boolean) => {
      const e = cloneEvolution(body.evolution);
      if (up) e.ev[stat] = Math.min(evCapsOf(e).perStatOf[stat], e.ev[stat] + Math.floor(evCapsOf(e).perStatOf[stat] * FL.investShare));
      return currentStats(e, 'hollow')[stat];
    };
    const play = (label: string, kind: keyof typeof LEANING_STAT, star: number, enemyOf: () => EnemyDef, bossId: string, seed: number, R: number) => {
      const bodies = star === 1 ? guardBodies(1) : guardBodies(star - 1);
      const stat = LEANING_STAT[kind];
      const rate = (up: boolean) => {
        let wins = 0;
        let games = 0;
        bodies.forEach((body, bi) => {
          for (let k = 0; k < LR; k++) {
            const end = playCombatHuman(createSpecialCombat(enemyOf(), R, paramsOf(body, up ? stat : null), seed + bi * 131 + k * 17, 1, bossId));
            games++;
            if (end.status === 'won') wins++;
          }
        });
        return games ? wins / games : 0;
      };
      const avg = (up: boolean) => bodies.reduce((a, b) => a + statOf(b, stat, up), 0) / Math.max(1, bodies.length);
      console.log(`  ${label} ★${star} [${kind} → ${stat}] (${star === 1 ? 2 : star}단계 몸 ${bodies.length}명 × ${LR}판): 아래 ${pct(rate(false))} (${stat} 평균 ${avg(false).toFixed(0)}) · 위 ${pct(rate(true))} (${stat} 평균 ${avg(true).toFixed(0)})`);
    };
    console.log(`\n숨은 피해 성향 (C.576 참고 — 목표 아래 약 30% · 위 70% 이상, 위 = 그 능력치 노력치 + 능력치 하나 상한 × ${FL.investShare})`);
    for (const e of bossRushEntries()) {
      const L = FL.bossRush[e.id];
      if (!L) {
        // 성향 없는 보스 (C.582 후속 — 입문 보스 그랜드 피셔, GDD 8-1 v6.272): 같은 몸 그대로의 승률만
        const star = e.def.star;
        const bodies = star === 1 ? guardBodies(1) : guardBodies(star - 1);
        let wins = 0;
        let games = 0;
        bodies.forEach((body, bi) => {
          for (let k = 0; k < LR; k++) {
            const end = playCombatHuman(createSpecialCombat(bossRushEnemy(e, 2), bossRushDiffRA(e, 2).R, paramsOf(body, null), 91000 + e.index * 7919 + bi * 131 + k * 17, 1, e.id));
            games++;
            if (end.status === 'won') wins++;
          }
        });
        console.log(`  보스전 ${e.def.name['*'] ?? e.id} ★${star} [성향 없음] (${star === 1 ? 2 : star}단계 몸 ${bodies.length}명 × ${LR}판): 승률 ${pct(games ? wins / games : 0)}`);
        continue;
      }
      play(`보스전 ${e.def.name['*'] ?? e.id}`, L.kind, e.def.star, () => bossRushEnemy(e, 2), e.id, 91000 + e.index * 7919, bossRushDiffRA(e, 2).R); // 노멀 (코딩 F)
    }
    for (const r of raidEntries()) {
      const RL = raidLeaning(r.boss.id);
      if (!RL) continue;
      const star = r.boss.star;
      const ra = raidDiffRA(r, 2);
      const k = raEnemyScale(ra, 'normal');
      const base = r.boss.scale !== 1 ? scaleEnemy(r.boss.enemy, { hp: r.boss.scale, attack: r.boss.scale }) : r.boss.enemy;
      play(`토벌전 ${r.id} 끝 보스 ${r.boss.name['*'] ?? r.boss.id}`, RL.kind, star, () => scaleEnemy(applyBossWall(applyFoeLeaning(base, RL), r.boss.id), { hp: k.hp, attack: k.attack }), r.boss.id, 93000 + r.index * 7919, ra.R);
    }
    // 지금 스펙으로는 못 잡는 보스 (GDD 6-16 v6.268, C.576 — 목표 승률 0%): 4단계 몸마다 '최고 스펙' — 노력치 3200 을 여러 배분으로(가장 잘 이긴 배분),
    // 전설 ★4 +5 장비 4칸 + 고유 무기 최대 강화·전설 각인(강적) 3칸(방어구 왕건 기본 + 랜덤 체력 · 장신구 3 = 사신대행증 기본 힘 + 랜덤 치명 — C.657 GDD 9-1 v6.384, 전설 특화 옵션 미구현), 해방 게이지 가득으로 시작. 계승분은 3200 안이라 따로 없다
    const LG = 'legendary' as const;
    const mkGear = (legend: string, keys: string[]) => ({ legend, stats: legendOptsLines(getGearLegend(legend)!.kind, keys.map((key) => ({ key, q: 1, up: BALANCE.provisional.gear.legendOpts.maxUp }))), plus: 0 }); // 전설 = 고유 효과 + 공통 3줄 최고 굴림·최대 강화
    // 무기 = 고유 무기 네 부위 최대 강화(손잡이 속도·코등이 장착 블록 몫·칼날 피해) + 전설 각인석 칸 가득(힘 — C.661 각인석 6종, 옛 강적·보스 피해 각인 삭제)
    const WP = BALANCE.provisional.weapon;
    const bestWeapon = weaponCarryItems({ parts: { handle: WP.maxLevel, guard: WP.maxLevel, blade: WP.maxLevel,  }, engraves: Array.from({ length: WP.engraveSlots }, () => engraveId('atk', LG)) }, { tierIndex: MAX_TIER_INDEX, formId: null }, 'hollow');
    const bestGear = carryOfItems([...bestWeapon, mkGear('lg-ouken', ['hp', 'def', 'spr']), mkGear('lg-soul-king-body', ['atk', 'crit', 'aspd']), mkGear('lg-hair-bells', ['atk', 'crit', 'aspd']), mkGear('lg-medallion', ['atk', 'crit', 'aspd'])]);
    const ALLOC: StatId[][] = [['atk', 'aspd', 'hp', 'def', 'spr', 'int', 'bspd'], ['atk', 'aspd', 'def', 'hp', 'spr', 'int', 'bspd'], ['atk', 'hp', 'aspd', 'spr', 'def', 'int', 'bspd'], ['int', 'bspd', 'hp', 'spr', 'def', 'atk', 'aspd'], ['atk', 'int', 'aspd', 'hp', 'def', 'spr', 'bspd']];
    const maxBody = (body: SaveData, order: StatId[]) => {
      const e = cloneEvolution(body.evolution);
      e.ev = zeroStats();
      delete e.carry;
      const cap = evCapsOf(e);
      let left = cap.total;
      for (const st of order) { const v = Math.min(left, cap.perStatOf[st]); e.ev[st] = v; left -= v; }
      const params = buildCombatParams(body.build, 'hollow');
      applyEvolutionToParams(params, e, 'hollow');
      applyGearToParams(params, bestGear, true);
      params.liberationStartGauge = BALANCE.provisional.liberation.gaugeMax;
      return params;
    };
    // 못 잡는 보스 = 가장 쉬운 난이도(쉬움)로 재도 0% (코딩 F: 보스전·토벌전 쉬움·노멀·어려움)
    const wallTargets: { label: string; star: number; R: number; enemyOf: () => EnemyDef; bossId: string }[] = [];
    for (const e of bossRushEntries()) if (FL.wall[e.id]) wallTargets.push({ label: `보스전 ${e.def.name['*'] ?? e.id} 쉬움`, star: e.def.star, R: bossRushDiffRA(e, 1).R, enemyOf: () => bossRushEnemy(e, 1), bossId: e.id });
    for (const r of raidEntries()) if (FL.wall[r.boss.id]) {
      const ra = raidDiffRA(r, 1);
      const k = raEnemyScale(ra, 'normal');
      const base = r.boss.scale !== 1 ? scaleEnemy(r.boss.enemy, { hp: r.boss.scale, attack: r.boss.scale }) : r.boss.enemy;
      wallTargets.push({ label: `토벌전 ${r.id} 끝 보스 ${r.boss.name['*'] ?? r.boss.id} 쉬움`, star: r.boss.star, R: ra.R, enemyOf: () => scaleEnemy(applyBossWall(applyFoeLeaning(base, raidLeaning(r.boss.id)), r.boss.id), { hp: k.hp, attack: k.attack }), bossId: r.boss.id });
    }
    for (const t of wallTargets) {
      const bodies = guardBodies(MAX_TIER_INDEX);
      const rows = ALLOC.map((order, ai) => {
        let wins = 0;
        let games = 0;
        let left = 0;
        bodies.forEach((body, bi) => {
          for (let k = 0; k < LR; k++) {
            const end = playCombatHuman(createSpecialCombat(t.enemyOf(), t.R, maxBody(body, order), 97000 + ai * 7919 + bi * 131 + k * 17, 1, t.bossId));
            games++;
            if (end.status === 'won') wins++;
            else left += end.enemy.maxHp > 0 ? end.enemy.hp / end.enemy.maxHp : 0;
          }
        });
        return { order: order.slice(0, 3).join('·'), rate: games ? wins / games : 0, left: games - wins > 0 ? left / (games - wins) : 0 };
      });
      console.log(`  [못 잡는 보스] ${t.label} ★${t.star} — 최고 스펙 4단계 몸 ${bodies.length}명 × ${LR}판 × 배분 ${ALLOC.length}: ${rows.map((r) => `${r.order} ${pct(r.rate)}(진 판 적 체력 ${pct(r.left)} 남음)`).join(' · ')} → 가장 높은 승률 ${pct(Math.max(...rows.map((r) => r.rate)))} (목표 0%)`);
    }
    for (const [floorKey, TL] of Object.entries(FL.towerBoss)) {
      const f = towerFloor(Number(floorKey));
      if (!f.bossId || f.star > MAX_DIFFICULTY - 1) continue; // ★5 층(5단계 몸)은 탑 구간이 본다
      play(`탑 ${f.floor}층 ${f.bossId}`, TL.kind, f.star, () => f.enemy, f.bossId, 95000 + f.floor * 131, f.ra.R);
    }
  }
}
