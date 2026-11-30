// 주요 콘텐츠 적의 숨은 피해 성향 (GDD 8-1 v6.265·v6.266, C.576 — 사용자 2026-11-30 "1번 변형으로 가자. 뭐 특정 주요 컨텐츠의 적이 물리 깡딜이 높아서, 방어력 최소 n 이상은
// 되야 무난하게 깨던가. 이런식으로. 근데 이건 써놓는거 아니다. 유저가 알아서 알아보고 찍게 해야지." · "문턱은 막 너무 높게는 하지마").
// 보스전 보스·토벌전 끝 보스·탑 보스 층 적에 성향을 입힌다: 물리 깡딜(→ 방어) · 특수 깡딜(→ 정신력) · 장기전(→ 최대 체력). 받는 피해 식(적 공격 능력치 ÷ 내 방어 능력치, 7절)은
// 그대로 — 공격 분류를 하나로 고정하고 공격·체력 배율만 바꾼다. 표·수치는 balance foeLeaning(provisional). 성향·문턱은 화면 어디에도 표시하지 않는다(엔진만). 종족 무관
import { BALANCE, type FoeLeaning } from '../config/balance';
import { scaleEnemy } from '../data/enemies';
import type { EnemyDef, StatId } from '../data/schema';

const FL = BALANCE.provisional.foeLeaning;

/** 성향이 막는 내 능력치 (밸런스 봇 '문턱 위' 몸이 노력치를 넣는 곳) */
export const LEANING_STAT: Record<FoeLeaning['kind'], StatId> = { physical: 'def', special: 'spr', endurance: 'hp' };

/** 적 정의에 성향을 입힌다 (없으면 그대로): 물리·특수 = 공격 분류 고정(일반 공격·반격까지, 굴림 비율 없음) + 공격 배율, 장기전 = 체력·공격 배율 */
export function applyFoeLeaning(enemy: EnemyDef, leaning: FoeLeaning | null | undefined): EnemyDef {
  if (!leaning) return enemy;
  const out = scaleEnemy(enemy, { hp: leaning.hp ?? 1, attack: leaning.attack ?? 1 });
  if (leaning.kind === 'physical' || leaning.kind === 'special') {
    out.category = leaning.kind;
    out.attackCategory = leaning.kind;
    delete out.physicalShare;
  }
  return out;
}

/** 보스전 보스의 성향 */
export function bossRushLeaning(bossId: string): FoeLeaning | null {
  return FL.bossRush[bossId] ?? null;
}

/** 토벌전 작전 끝 보스의 성향 (끝 보스 id 마다) */
export function raidLeaning(bossId: string): FoeLeaning | null {
  return FL.raid[bossId] ?? null;
}

/** 탑 보스 층의 성향 */
export function towerLeaning(floor: number): FoeLeaning | null {
  return FL.towerBoss[floor] ?? null;
}

/** 지금 스펙으로는 못 잡는 보스 (GDD 6-16 v6.268, C.576 — balance foeLeaning.wall): 보스전·토벌전 끝 보스 id 면 체력·공격 배율을 곱한다(성향 뒤). 없으면 그대로 */
export function applyBossWall(enemy: EnemyDef, bossId: string): EnemyDef {
  const w = FL.wall[bossId];
  return w ? scaleEnemy(enemy, { hp: w.hp, attack: w.attack }) : enemy;
}
