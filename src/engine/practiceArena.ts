// 수련장 훈련 인형 = 전투 안 설정 창 (GDD 8-9, C.471 — 사용자 2026-11-17 "전투 들어간 뒤에 훈련장 설정 있고 그 창에서 설정해서 나오는 식"):
// 테스트 전투 적 설정 창(17-4, C.457)과 같은 흐름. 창 칸: 적 종류 = 기본 훈련 인형 + 적 도감에서 본 적 / ★ = 연 난이도까지 /
// 체력·공격력(내 기본 공격 n회 분량)·공격 간격 / 공격함·안 함 / 죽음·무적. 테스트 전용(연속·탑 층·보스)은 없다. 종족 분기 없음.
// C.605 (GDD 8-9 v6.316): 기본 훈련 인형 = 방 수련장 짚 인형 그림 · 무적 · 공격 안 함(창 기본값도).
import { ENEMIES, PRACTICE_DUMMY, PRACTICE_DUMMY_DEFAULTS } from '../data/enemies';
import type { EnemyDef } from '../data/schema';
import type { CombatParams } from './combat/combat';
import { clampDifficulty, enemyAtDifficulty } from './difficulty';
import type { EnemyDex } from './enemyDex';
import { arenaStatsOf, withArenaStats, type TestArenaChoice } from './testMode';

export const PRACTICE_DUMMY_ID = PRACTICE_DUMMY.id;

/** 적마다 창의 공격·무적 기본값 (GDD 8-9 v6.316, C.605): 기본 훈련 인형 = 공격 안 함 · 무적(데이터 practice.json dummyDefaults), 도감 적 = 공격함 · 죽음(옛 창 기본) */
export function practiceFlagsOf(foeId: string): { attacks: boolean; immortal: boolean } {
  return foeId === PRACTICE_DUMMY_ID ? { ...PRACTICE_DUMMY_DEFAULTS } : { attacks: true, immortal: false };
}

/** 창의 적 목록: 기본 훈련 인형 → 적 도감에서 만난(seen ≥ 1) 일반·강적 (적 테이블 순서). includeTest = 테스트 모드면 테스트 적도 */
export function practiceFoes(dex: Readonly<EnemyDex> | null | undefined, includeTest = false): EnemyDef[] {
  return [PRACTICE_DUMMY, ...ENEMIES.filter((e) => (e.testOnly ? includeTest : (dex?.[e.id]?.seen ?? 0) > 0))];
}

/** 연습 전투의 감응도 (GDD 12-4): 게이지로 해방하는 초월자(kit.riskRelease)는 방의 지금 리스크로 시작한다 — 둥지 값은 바꾸지 않는다 */
export function applyPracticeRisk(params: Pick<Partial<CombatParams>, 'kit' | 'riskStart'>, nestRisk: number): void {
  if (params.kit?.riskRelease) params.riskStart = nestRisk;
}

/** ★ 를 1 ~ 연 ★ 안으로 */
export function practiceStar(star: number, maxStar: number): number {
  return Math.min(clampDifficulty(maxStar), clampDifficulty(star));
}

/** 그 적·★ 의 창 기본 수치 (없는 적이면 null) */
export function practiceArenaDefaults(foes: readonly EnemyDef[], foeId: string, star: number, maxStar: number): { hpAttacks: number; attackAttacks: number; attackSeconds: number } | null {
  const foe = foes.find((f) => f.id === foeId);
  return foe ? arenaStatsOf(enemyAtDifficulty(foe, practiceStar(star, maxStar))) : null;
}

/** 창 값 → 싸울 적 (★ 배율 다음, 넣은 체력·공격력으로). 목록에 없는 적이면 null */
export function practiceArenaEnemy(foes: readonly EnemyDef[], c: TestArenaChoice, maxStar: number): { enemy: EnemyDef; star: number; bossId: null } | null {
  const foe = foes.find((f) => f.id === c.foeId);
  if (!foe) return null;
  const star = practiceStar(c.star, maxStar);
  return { enemy: withArenaStats(enemyAtDifficulty(foe, star), c), star, bossId: null };
}
