// 번호 쟁탈전·진급 시험 규칙 데이터 (GDD 11-2, U-08 안 C — 사용자 2026-12-22). 번호 보유자(상대)마다 규칙 하나, 수치는 모두 임시(provisional).
// 규칙 종류의 처리 = engine/combat/duelRule.ts, 표시 이름 = 종족 설정 duelRuleNames[규칙 id].
import { parseDuelRule, type DuelRule } from '../../engine/combat/duelRule';
import { RANK_HOLDERS } from './index';
import raw from './rules.json';

export const DUEL_RULES: readonly DuelRule[] = (raw.rules as unknown[]).map(parseDuelRule);

const BY_HOLDER = new Map<string, DuelRule>();
for (const [holderId, ruleId] of Object.entries(raw.holders)) {
  const rule = DUEL_RULES.find((r) => r.id === ruleId);
  if (!rule || !RANK_HOLDERS.some((h) => h.id === holderId)) throw new Error(`번호 쟁탈전 규칙 연결 오류: ${holderId} → ${ruleId}`);
  BY_HOLDER.set(holderId, rule);
}

/** 그 번호 보유자와 싸울 때 켜지는 규칙. 자리가 바뀌어도 상대를 따라간다 */
export function duelRuleOfHolder(holderId: string): DuelRule | null {
  return BY_HOLDER.get(holderId) ?? null;
}
