// '다 키운 몸' ★ 측정 (C.640, GDD 6-8 v6.367 — 사용자 2026-12-03 "다키운거 기준으로도 이제 평소 전투만큼 걸리는 맵 구현해.")
// 4단계 진화체 × 종족 전부를 진화체 모양 측정(scripts/lib/evoProfile.ts)과 같은 기준 몸으로 만들어(고유 능력 켬, 해방 전 몸·레스렉시온/만해 몸 같은 판 수)
// 투자 칸 하나(무투자 = 갓 4단계 몸 / 둘 다 = 노력치 상한 + 블록 강화 최대)로 ★ 하나의 일반·강적·보스 처치 시간·승률을 잰다.
// 일반·강적 = 출현 풀 적에 ★ 배율(enemyAtDifficulty, 진화체 모양 측정과 같음), 보스 = 일반 모험 미로 목적지 보스(사냥터마다 장 보스 × maze.bossScale × 사냥터·★ 배율 — 원정과 같은 식).
// 타입(물리·특수·혼합)마다 몸별 값의 중앙값을 낸다. 종족·진화체 분기 없음.
import { BALANCE } from '../../src/config/balance';
import { BOSSES } from '../../src/data/bosses';
import { ENEMIES, scaleEnemy } from '../../src/data/enemies';
import { GROUNDS } from '../../src/data/grounds';
import { groundBossId } from '../../src/data/bosses';
import { createCombat, elapsedSeconds, playCombatHuman } from '../../src/engine/combat';
import { enemyAtDifficulty } from '../../src/engine/difficulty';
import { bossSetupOf, enemyScale } from '../../src/engine/expedition';
import { evCaps, refStatOf, STAT_MAX } from '../../src/engine/evolution';
import type { StatId } from '../../src/data/schema';
import { evoProfileInvest, evoProfileTargets, type InvestId, type ProfileTarget } from './evoProfile';
import { evoBodyParams, median, type EvoBodyInvest } from './evoUniqueBalance';

/** 투자 칸: 진화체 모양 측정 4칸 + 'max' = 게임에서 끝까지 키운 몸 (C.642) */
export type PeakInvest = InvestId | 'max';
export const PEAK_INVEST_NAMES: Record<PeakInvest, string> = { none: '무투자', ev: '노력치만', blk: '블록만', both: '둘 다(472)', max: '최대치' };

/** 최대치 칸 노력치 (C.642, GDD 6-8 v6.369 — 마스터AU: 분석 세션 실측으로 4단계 35몸 전부 최선인 배분): 공격·공속·지능을 능력치 상한(STAT_MAX)까지, 남은 총 상한(evCaps 3200)은 체력에.
 *  기준 몸은 진화체 모양 측정과 같은 고른 몸(4단계 기준 능력치) — 노력치 칸 하나 상한 = STAT_MAX − 기준 능력치 */
export function maxEvAllocation(tierIndex = 3): Partial<Record<StatId, number>> {
  const cap = evCaps(tierIndex);
  const room = Math.max(0, Math.floor(STAT_MAX - refStatOf(tierIndex)));
  const out: Partial<Record<StatId, number>> = {};
  let left = cap.total;
  for (const k of ['atk', 'aspd', 'int'] as const) { const v = Math.min(room, cap.perStatOf[k], left); out[k] = v; left -= v; }
  out.hp = Math.min(room, cap.perStatOf.hp, left);
  return out;
}

/** 최대치 칸 투자 = 둘 다 칸의 블록(그 속성 공격 특성 2개) + 블록 강화 최대(absorb.enhance.max) + 최대치 노력치 */
export function maxInvest(t: ProfileTarget): EvoBodyInvest {
  return { skills: 2, enhance: BALANCE.provisional.absorb.enhance.max, ev: maxEvAllocation(t.tier - 1) };
}

const investOf = (t: ProfileTarget, inv: PeakInvest | EvoBodyInvest): EvoBodyInvest => (typeof inv === 'object' ? inv : inv === 'max' ? maxInvest(t) : evoProfileInvest(t, inv));

export const PEAK_CONTENTS = ['n', 'e', 'b'] as const;
export type PeakContent = (typeof PEAK_CONTENTS)[number];
export const PEAK_CATEGORIES = ['physical', 'special', 'mixed'] as const;
export const PEAK_CATEGORY_NAMES: Record<string, string> = { physical: '물리', special: '특수', mixed: '혼합' };

export interface PeakCell { win: number; secs: number; games: number }
export interface PeakSeeds { n: number; e: number; b: number }
/** 기본 판 수: 일반 적 종류마다 n · 강적 종류마다 e · 미로 보스마다 b (× 해방 전/해방 몸 2) */
export const PEAK_SEEDS: PeakSeeds = { n: 1, e: 3, b: 6 };

const POOL = ENEMIES.filter((e) => !e.testOnly);

/** 그 종족 일반 모험 미로 보스 (사냥터마다 장 보스, 같은 보스는 한 번) */
export function mazeBossesOf(factionId: string): { bossId: string; groundId: string }[] {
  const out: { bossId: string; groundId: string }[] = [];
  for (const g of GROUNDS) {
    const id = groundBossId(factionId, g.id);
    if (id && BOSSES.some((b) => b.id === id) && !out.some((x) => x.bossId === id)) out.push({ bossId: id, groundId: g.id });
  }
  return out;
}

/** 몸 하나 × ★ 하나 × 투자 칸 하나: 일반·강적·보스 승률·이긴 판 평균 처치 초 */
export function measurePeakBody(t: ProfileTarget, star: number, inv: PeakInvest | EvoBodyInvest, seeds: PeakSeeds = PEAK_SEEDS): Record<PeakContent, PeakCell> {
  const acc: Record<PeakContent, { g: number; w: number; secs: number }> = { n: { g: 0, w: 0, secs: 0 }, e: { g: 0, w: 0, secs: 0 }, b: { g: 0, w: 0, secs: 0 } };
  const add = (c: PeakContent, s: ReturnType<typeof playCombatHuman>) => {
    acc[c].g++;
    if (s.status === 'won') { acc[c].w++; acc[c].secs += elapsedSeconds(s); }
  };
  const bosses = mazeBossesOf(t.factionId);
  const bs = BALANCE.provisional.maze.bossScale;
  for (const ascended of [false, true]) {
    const params = evoBodyParams(t, true, ascended, star, investOf(t, inv));
    for (const [cls, c, n] of [['normal', 'n', seeds.n], ['elite', 'e', seeds.e]] as const) {
      POOL.filter((e) => e.class === cls).forEach((base, ei) => {
        for (let k = 1; k <= n; k++) add(c, playCombatHuman(createCombat(90000 + ei * 211 + k * 37 + star, { enemy: enemyAtDifficulty(base, star), params: { ...params } })));
      });
    }
    bosses.forEach(({ bossId, groundId }, bi) => {
      const boss = BOSSES.find((b) => b.id === bossId)!;
      const enemy = scaleEnemy(scaleEnemy(boss.enemy, enemyScale(1, groundId, star, 0, 'normal')), { hp: bs, attack: bs });
      for (let k = 1; k <= seeds.b; k++) add('b', playCombatHuman(createCombat(91000 + bi * 307 + k * 41 + star, { enemy, params: { ...params }, boss: bossSetupOf(bossId) })));
    });
  }
  const cell = (a: { g: number; w: number; secs: number }): PeakCell => ({ win: a.g ? a.w / a.g : 0, secs: a.w ? a.secs / a.w : 0, games: a.g });
  return { n: cell(acc.n), e: cell(acc.e), b: cell(acc.b) };
}

export interface PeakRow { category: string; bodies: number; cells: Record<PeakContent, PeakCell> }

/** 4단계 몸 전부를 재고 타입마다 중앙값 (승률·처치 초 각각 몸별 값의 중앙값, 판 수는 합) */
export function measurePeak(star: number, inv: PeakInvest, seeds: PeakSeeds = PEAK_SEEDS, targets: readonly ProfileTarget[] = evoProfileTargets()): PeakRow[] {
  const rows = targets.map((t) => ({ t, cells: measurePeakBody(t, star, inv, seeds) }));
  return PEAK_CATEGORIES.map((category) => {
    const mine = rows.filter((r) => r.t.category === category);
    const cells = {} as Record<PeakContent, PeakCell>;
    for (const c of PEAK_CONTENTS) {
      cells[c] = {
        win: median(mine.map((r) => r.cells[c].win)),
        secs: median(mine.filter((r) => r.cells[c].secs > 0).map((r) => r.cells[c].secs)),
        games: mine.reduce((a, r) => a + r.cells[c].games, 0),
      };
    }
    return { category, bodies: mine.length, cells };
  });
}
