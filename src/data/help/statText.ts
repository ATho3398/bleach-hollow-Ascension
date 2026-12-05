// 능력치가 무엇에 쓰이는지 (GDD 141장 2 · 165장 2): 상태 화면 능력치 ⓘ 창 문구 — 능력치마다 한 줄, 사용자 말투 그대로 짧게.
// 이름은 종족 설정 표기(statName). 수치 공식은 도움말 '능력치'(glossary.json). 블록 타입(물리/특수/혼합)은 말하지 않는다(137장 1)
import { STAT_IDS, type StatId } from '../schema';
import { statName } from '../elements';

/** 능력치 7종 '이름 = 하는 일' (GDD 165장 2, C.446 v6.055) */
export const STAT_USE: Readonly<Record<StatId, string>> = {
  // GDD 245장 4: 화면 값 = 최대 체력 · 'n.n초에 1번' · 받는 피해 배율 (엔진 수치는 그대로)
  hp: '최대 체력',
  atk: '일반 공격 피해 관련',
  int: '블록 공격 피해 관련',
  def: '받는 물리 피해 배율 — 적 힘 ÷ 내 방어. ×1.00 = 지금 단계 권장 적 기준, 두 배면 ×0.50',
  spr: '받는 특수 피해 배율 — 적 지능 ÷ 내 정신력. ×1.00 = 지금 단계 권장 적 기준, 두 배면 ×0.50',
  aspd: '일반 공격 간격 — \'n초에 1번\' = 장비·특성까지 넣은 지금 간격(n초마다 한 대), 능력치만으론 0.5초에 1번까지 · 장비·특성까지 다 써도 0.3초에 1번이 끝', // C.576: 옛 예시 숫자(0.78초)가 지금 값과 달라 헷갈려 뺐다
  bspd: '블록 생성 간격 — \'n초에 1개\' = 장비·특성까지 넣은 지금 간격(n초마다 블록 하나), 능력치만으론 1.7초에 1개까지(흡수 0칸 몸) · 다 써도 1초에 1개가 끝',
};

/** 능력치 7줄 '이름 = 하는 일' */
export function statUseLines(f: { id: string }): string[] {
  return STAT_IDS.map((id) => `${statName(id, f.id)} = ${STAT_USE[id]}`);
}

/** 능력치 ⓘ 창 전체 (GDD 165장 2): 7종 + 치명 둘(최대만) + 치명타 피해 + 속성 피해 + 노력치. 머리 줄·'기본 n%'·괄호 부연 없음 */
export function statInfoLines(f: { id: string }, critMax: { basic: string; block: string }): string[] {
  return [
    ...statUseLines(f),
    `일반 공격 치명 = 일반 공격이 치명타로 터질 확률 (최대 ${critMax.basic})`,
    `블록 치명 = 블록 공격이 치명타로 터질 확률 (최대 ${critMax.block})`,
    '치명타 피해 = 치명타가 터지면 들어가는 피해 배율',
    '속성 피해 = 그 속성 공격 피해 관련',
    '값 옆 굵은 +숫자 = 노력치, 괄호 (+숫자) = 환생 계승',
  ];
}
