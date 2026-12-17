// 화면 이름 표시와 개발용 문구 (GDD 100장, C.171): 이름을 새로 짓지 않고 표시만 정리한다.
// - shownName: 내부 이름의 밑줄 '_' → 공백, '(가칭)' 은 뗀다(테스트 모드 포함). 데이터 id·이름은 그대로.
// - 옛 devText(테스트 모드 개발 문구 스위치)는 C.769 삭제 — 임시·가칭·기획 장 번호 표시는 테스트 모드에서도 없다.
// 이 파일은 아무것도 import 하지 않는다 (dom.ts·data 쪽 어디서 불러도 순환 없음).

/** 데이터 설명 앞의 옛 "[임시]" 머리는 늘 뗀다 (C.769 — 게임 화면에 임시 표시 없음, 테스트 모드 포함. 데이터에도 없음 — 안전망) */
export function plainText(text: string): string {
  return text.replace(/^\[임시\]\s*/, '');
}

/** 화면에 보이는 이름: 진화체·적·탑·스킨 등 모든 이름이 이 함수 하나를 거친다 */
export function shownName(raw: string): string {
  const s = raw.replace(/\s*\(가칭\)/g, '');
  return s.replace(/_+/g, ' ').trim();
}
