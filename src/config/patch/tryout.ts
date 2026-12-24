// 내 게임에서 해보기 (C.976, GDD 17-5): 툴에서 고친 값을 이 브라우저의 이 탭에만 얹는다.
// 켜짐 = 주소 ?patchtry=1 로 연 탭. 게임이 주소를 바꿔 다시 열어도 이어지게 탭 표시(sessionStorage)에 적는다 — 새 탭·앱을 다시 켜면 꺼져 있다.
// 켜진 탭은 늘 테스트 모드다(ui/testMode.ts) — 테스트 칸 세이브만 쓰고 클라우드가 없다. 기기의 테스트 모드 표시는 건드리지 않아 평소 게임은 그대로다.
import { parsePatch, type PatchDoc } from './core';

/** 해볼 패치 내용 (localStorage — 툴이 쓰고 해보기 탭만 읽는다) */
export const TRY_DOC_KEY = 'bha-patch-try';
/** 이 탭이 해보기인가 (sessionStorage) */
export const TRY_TAB_KEY = 'bha-patch-try-tab';
export const TRY_PARAM = 'patchtry';
/** 해보기용 게임 화면 (C.979): 화면 글까지 편집본으로 보인다. 이 화면은 언제 어떻게 열어도 해보기다 */
export const TRY_PAGE = 'try.html';
/** '글 고치기'로 고친 글 — 툴이 받아 편집본에 넣고 지운다 */
export const TRY_INBOX_KEY = 'bha-patch-inbox';
const onTryPage = (): boolean => (location.pathname ?? '').endsWith(`/${TRY_PAGE}`);

/** 해보기에 걸린 배치·그림 수 (띠 숫자) */
export const tryExtra = { n: 0 };

let on: boolean | null = null;

export function patchTryOn(): boolean {
  if (on !== null) return on;
  on = false;
  try {
    if (typeof location === 'undefined' || typeof sessionStorage === 'undefined') return on;
    if (onTryPage()) return (on = true);
    const p = new URLSearchParams(location.search).get(TRY_PARAM);
    if (p === '1') sessionStorage.setItem(TRY_TAB_KEY, '1');
    if (p === '0') sessionStorage.removeItem(TRY_TAB_KEY);
    on = p === '1' || (p !== '0' && sessionStorage.getItem(TRY_TAB_KEY) === '1');
  } catch {
    on = new URLSearchParams(location.search).get(TRY_PARAM) === '1'; // 저장소가 막혀도 테스트 모드로는 연다
  }
  return on;
}

export function readTryDoc(): PatchDoc | null {
  try {
    const raw = localStorage.getItem(TRY_DOC_KEY);
    return raw ? parsePatch(raw) : null;
  } catch {
    return null;
  }
}

/** 끄기: 이 탭 표시를 지우고 평소 게임으로 다시 연다 */
export function endPatchTry(): void {
  try {
    sessionStorage.removeItem(TRY_TAB_KEY);
  } catch {
    /* 저장소 막힘 */
  }
  const url = new URL(location.href);
  url.searchParams.delete(TRY_PARAM);
  if (onTryPage()) url.pathname = url.pathname.slice(0, -TRY_PAGE.length);
  location.replace(url.toString());
}
