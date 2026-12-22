// 번호 쟁탈전·진급 시험 상대 규칙 표시 (GDD 11-2): 이름 = 종족 설정 duelRuleNames, 효과 한 줄 = 규칙 데이터 수치에서 만든다(수치를 바꾸면 문구도 따라온다)
import { elementName } from '../data/elements';
import { duelAllows, type DuelRule } from '../engine/combat/duelRule';
import type { FactionConfig } from '../engine/faction';

const pct = (x: number): number => Math.round(x * 100);

export function duelRuleLine(rule: DuelRule, faction: Pick<FactionConfig, 'id' | 'roleNames'>): string {
  switch (rule.kind) {
    case 'enrage': return `상대 체력이 ${pct(rule.belowHp)}% 이하가 되면 공격이 ${pct(rule.faster)}% 빨라집니다.`;
    case 'summon': return `${rule.everySeconds}초마다 졸개를 1마리 부릅니다.`;
    case 'cell-seal': return `${rule.everySeconds}초마다 블록 ${rule.cells}칸이 ${rule.seconds}초 동안 봉인됩니다.`;
    case 'slow-guard': return `${faction.roleNames.guard} 게이지가 차는 데 ${rule.gaugeSeconds}초가 걸립니다.`;
    case 'time-limit': return `${rule.seconds}초 안에 이기지 못하면 패배합니다.`;
    case 'no-item': return '소모품을 쓸 수 없습니다.';
    case 'element-shift': return `상대 체력이 ${rule.belowHp.map(pct).join('·')}%가 될 때마다 속성이 바뀝니다(${rule.elements.map((e) => elementName(e, faction.id)).join(' → ')}).`;
    case 'handicap': return `내 체력 ${pct(rule.startHp)}%로 시작하고, 주는 피해가 ${pct(rule.powerUp)}% 늘어납니다.`;
    case 'spawn-slow': return `${rule.everySeconds}초마다 블록 생성이 ${pct(rule.step)}%씩 느려집니다(최대 ${pct(rule.max)}%).`;
    case 'solo': return '펫과 소모품 없이 싸웁니다.';
  }
}

export interface DuelRuleView {
  name: string;
  line: string;
  /** 있으면 전투 [소모품]이 막힌 이유 한 줄 */
  itemBlocked?: string;
}

export function duelRuleView(rule: DuelRule | null, faction: Pick<FactionConfig, 'id' | 'roleNames' | 'duelRuleNames'>): DuelRuleView | null {
  if (!rule) return null;
  const name = faction.duelRuleNames[rule.id] ?? rule.id;
  return { name, line: duelRuleLine(rule, faction), ...(duelAllows(rule).item ? {} : { itemBlocked: `'${name}' 규칙 — 소모품을 쓸 수 없습니다.` }) };
}
