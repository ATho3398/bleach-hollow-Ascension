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
import { RANK_HOLDERS } from '../../src/data/ranks';
import { towerFloor } from '../../src/engine/tower';
import { bossRushDiffRA, bossRushEnemy, bossRushEntries, createSpecialCombat, DAILY_DUNGEONS, dailyEnemies, dailyRA, dayStartOf, hpFractionAfter, raidDiffRA, raidEntries } from '../../src/engine/specialDungeon';
import { DAILY_LEVELS, raEnemyScale, stageEquivOf } from '../../src/engine/contentLevels';
import { holderRA } from '../../src/engine/rank';
import { cellSecs, cellWin, measureFoe, measureStage, rungBodies, rungForR, RUNGS, type Rung, measureHolder, rungForHolder } from '../lib/ladder';
import { stageRA } from '../../src/engine/difficulty';
import { applyBossWall, applyFoeLeaning, LEANING_STAT, raidLeaning } from '../../src/engine/foeLeaning';
import { cloneEvolution, evCapsOf } from '../../src/engine/evolution';
import { MAX_DIFFICULTY } from '../../src/engine/difficulty';
import { want } from './args';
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
      const ra = stageRA(r.stage, 'normal');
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
      judge(r, 'normal', cellWin(m.n) >= 0.95 && ns >= LD.normalSecs[0] && ns <= LD.normalSecs[1], `${r.id} ${r.stage} 일반: ${pct(cellWin(m.n))} ${ns.toFixed(1)}초 (목표 ${LD.normalSecs[0]}~${LD.normalSecs[1]}초)`);
      judge(r, 'elite', cellWin(m.e) >= LD.elite[0] && cellWin(m.e) <= LD.elite[1], `${r.id} ${r.stage} 강적 승률 ${pct(cellWin(m.e))} (목표 ${pct(LD.elite[0])}~${pct(LD.elite[1])})`);
      if (m.b) judge(r, 'boss', cellWin(m.b) >= LD.boss[0] && cellWin(m.b) <= LD.boss[1], `${r.id} ${r.boss} 챕터 보스 승률 ${pct(cellWin(m.b))} (목표 ${pct(LD.boss[0])}~${pct(LD.boss[1])})`);
      prev = r;
    }

    // 탑 (층 R · A, 가장 가까운 칸 몸 — 강적 층 40~97% · 보스 층 20~85% · 구간 첫 층 일반 ≥ 85% 가드, 옛 탑 가드 범위 그대로)
    const TT = BALANCE.provisional.tower;
    console.log(`  탑 (층 = 곡선 ${BALANCE.provisional.adventure.content.tower.R1} × ${BALANCE.provisional.adventure.content.tower.growth}^((층−1)/${TT.floors - 1}) 에 가장 가까운 스테이지 R·A · 강적 층 ×${TT.eliteScale} · 보스 층 ×${TT.bossScale}, 층 R 에 가장 가까운 칸 몸)`);
    const towerLine: string[] = [];
    for (let n = 1; n <= TT.floors; n++) {
      if (n % 10 !== 1 && n % TT.eliteEvery !== 0) continue;
      const f = towerFloor(n);
      const r = rungForR(f.ra.R, n <= 10 ? 1 : 0); // 탑은 스토리 1장 보스(2단계 권장)를 이겨야 열려 1~10층도 2단계 몸
      const c = measureFoe(rungBodies(r), f.ra.R, f.enemy, f.kind === 'normal' ? 1 : 3, 61000 + n * 1009, f.bossId ?? undefined);
      towerLine.push(`${n}층 ${f.kind === 'boss' ? '보스' : f.kind === 'elite' ? '강적' : '일반'}(≈${stageEquivOf(f.ra.R)}${f.ra.A > 1 ? `·A${f.ra.A.toFixed(2)}` : ''}, ${r.id}) ${pct(cellWin(c))} ${cellSecs(c).toFixed(1)}초`);
      const w = cellWin(c);
      if (f.kind === 'normal' && w < 0.85) failAt(r.tier, `탑 ${n}층 일반 승률 ${pct(w)} < 85% (${r.id})`);
      if (n <= 10 && f.kind !== 'normal') continue; // 1~10층 강적·보스 = 한 칸 위 몸이라 참고만 (옛 탑 가드와 같다)
      if (f.kind === 'elite' && (w < 0.4 || w > 0.97)) failAt(r.tier, `탑 ${n}층 강적 승률 ${pct(w)} (가드 40~97% 밖, ${r.id})`);
      if (n === TT.floors && (w < LD.boss[0] || w > LD.boss[1])) failAt(r.tier, `탑 ${n}층 보스 승률 ${pct(w)} (목표 ${pct(LD.boss[0])}~${pct(LD.boss[1])} — 챕터 보스 기준, ${r.id})`);
      else if (f.kind === 'boss' && (w < 0.2 || w > 0.85)) failAt(r.tier, `탑 ${n}층 보스 승률 ${pct(w)} (가드 20~85% 밖, ${r.id})`);
    }
    for (let i = 0; i < towerLine.length; i += 4) console.log(`    ${towerLine.slice(i, i + 4).join(' · ')}`);

    // 요일던전 8단계 (그 단계 기준 스테이지 칸 몸 — 한 입장 = 일반·일반·강적 체력 이어감, 목표 85% · 가드 ≥ 70%)
    const dayStart = dayStartOf(Date.UTC(2026, 10, 30, 3));
    const dline: string[] = [];
    for (let lv = 1; lv <= DAILY_LEVELS; lv++) {
      const R = dailyRA(lv).R;
      const r = rungForR(R);
      let wins = 0, games = 0;
      for (const id of DAILY_DUNGEONS) {
        const enemies = dailyEnemies(id, lv, dayStart);
        rungBodies(r).forEach((body, bi) => {
          let hp = 1, ok = true;
          enemies.forEach((e, ei) => {
            if (!ok) return;
            const end = playCombatHuman(createSpecialCombat(e, R, body.params(R), 71000 + lv * 7919 + DAILY_DUNGEONS.indexOf(id) * 1009 + bi * 131 + ei * 3, hp));
            if (end.status !== 'won') ok = false; else hp = hpFractionAfter(end);
          });
          games++;
          if (ok) wins++;
        });
      }
      const w = games ? wins / games : 0;
      dline.push(`${lv}단계(≈${stageEquivOf(R)}, ${r.id}) ${pct(w)}`);
      if (w < 0.7) failAt(r.tier, `요일던전 ${lv}단계 한 입장 승률 ${pct(w)} < 70% (${r.id}, 목표 85%)`);
    }
    console.log(`  요일던전 8단계 (한 입장 = 3판, 목표 85%): ${dline.join(' · ')}`);

    // 보스전·토벌전 끝 보스 (노멀 권장 스테이지 칸 몸 — 쉬움·노멀·어려움, 참고. 벽(유하바하) = 0% 목표)
    const bline: string[] = [];
    for (const e of bossRushEntries()) {
      const rn = rungForR(bossRushDiffRA(e, 2).R);
      const cells = [1, 2, 3].map((d) => { const ra = bossRushDiffRA(e, d); return measureFoe(rungBodies(rn), ra.R, bossRushEnemy(e, d), 3, 73000 + e.index * 7919 + d * 31, e.id); });
      bline.push(`${e.def.name['*'] ?? e.id}(노멀 ≈${stageEquivOf(bossRushDiffRA(e, 2).R)}, ${rn.id}) ${cells.map((c) => pct(cellWin(c))).join('/')}`);
    }
    console.log(`  보스전 (쉬움/노멀/어려움, 참고): ${bline.join(' · ')}`);
    const rline: string[] = [];
    for (const re of raidEntries()) {
      const rn = rungForR(raidDiffRA(re, 2).R);
      const cells = [1, 2, 3].map((d) => {
        const ra = raidDiffRA(re, d);
        const k = raEnemyScale(ra, 'normal');
        const base = re.boss.scale !== 1 ? scaleEnemy(re.boss.enemy, { hp: re.boss.scale, attack: re.boss.scale }) : re.boss.enemy;
        return measureFoe(rungBodies(rn), ra.R, scaleEnemy(applyBossWall(applyFoeLeaning(base, raidLeaning(re.boss.id)), re.boss.id), k), 3, 75000 + re.index * 7919 + d * 31, re.boss.id);
      });
      rline.push(`${re.id}(노멀 ≈${stageEquivOf(raidDiffRA(re, 2).R)}, ${rn.id}) ${cells.map((c) => pct(cellWin(c))).join('/')}`);
    }
    console.log(`  토벌전 끝 보스 한 판 (쉬움/노멀/어려움, 참고 — 작전 길 전투 빼고): ${rline.join(' · ')}`);

    // 번호 쟁탈전 (No.10 R ${..} → No.1, 그 번호 권장 칸 몸 — No.10 = 갓 4단계 ≥ 60% · No.1 = 등급 상 20~30%, 4단계라 후반 보류 경고)
    const K = BALANCE.provisional.adventure.content.rank;
    const kline: string[] = [];
    let above = 1; // 바로 아래 번호 승률 (번호가 올라갈수록 어려워야 한다)
    for (const h of [...RANK_HOLDERS].reverse()) {
      const ra = holderRA(h);
      const r = rungForHolder(h);
      const c = measureHolder(h, 8, 9000 + h.rank * 100); // 상대 규칙을 켜고 (GDD 11-2) — 자세히는 scripts/rank-rules-check.ts
      if (cellWin(c) > above + 0.02) failAt(3, `번호 쟁탈전 No.${h.rank} 승률 ${pct(cellWin(c))} — 바로 아래 번호(${pct(above)})보다 쉬움`);
      above = cellWin(c);
      kline.push(`No.${h.rank}(R${ra.R.toFixed(0)}·A${ra.A.toFixed(2)}, ${r.id}) ${pct(cellWin(c))}`);
      if (h.rank === 10 && cellWin(c) < 0.6) failAt(3, `번호 쟁탈전 No.10 승률 ${pct(cellWin(c))} < 60% (${r.id})`);
      if (h.rank === 1 && (cellWin(c) < 0.2 || cellWin(c) > 0.3)) failAt(3, `번호 쟁탈전 No.1 승률 ${pct(cellWin(c))} (목표 20~30%, ${r.id})`);
    }
    console.log(`  번호 쟁탈전 (No.10 R${K.bottomR} → No.1 R${K.topR}·A${K.topA}): ${kline.join(' · ')}`);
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
