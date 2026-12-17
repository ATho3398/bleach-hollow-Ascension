// 창(모달·패널)이 열려 있나 (C.883 — 창 열 때 끊김 ④, GDD 17절): 방 종이인형 캐릭터는 창이 떠 있는 동안 대기 동작을 멈추고 지금 장으로 선다.
// 창 = 기기에 등록된 덮개 층([data-dev-layer] — 설정·도움말·ⓘ·아이템 창 …, 입력 막기 투명 층 제외)과 방 아래 펼침 줄(더보기·식사·소모품).
// 반투명 막·일부만 가리는 창·캐릭터가 보이는 창도 모두 '열림'. 열고 닫을 때 noteWindowChange() 로 알리면 멈춘 캐릭터가 바로 다시 움직인다.

/** 열린 창을 찾는 선택자 */
export const OPEN_WINDOW_SELECTOR = '[data-dev-layer]:not([data-input-gate]), .bha-homedock__tray:not([hidden])';

/** 지금 창이 하나라도 열려 있나 */
export function anyWindowOpen(doc: Document | null = typeof document === 'undefined' ? null : document): boolean {
  return !!doc && doc.querySelector(OPEN_WINDOW_SELECTOR) !== null;
}

const listeners = new Set<() => void>();
/** 창이 열리거나 닫힐 때 한 번 듣는다(부른 뒤 저절로 풀림). 돌려주는 함수 = 그만 듣기 */
export function onceWindowChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}
/** 창을 열거나 닫았다 (덮개 층 등록·해제, 펼침 줄 열기·닫기) */
export function noteWindowChange(): void {
  if (!listeners.size) return;
  const all = [...listeners];
  listeners.clear();
  for (const f of all) {
    try {
      f();
    } catch {
      /* 한 구독자가 실패해도 나머지는 받는다 */
    }
  }
}
