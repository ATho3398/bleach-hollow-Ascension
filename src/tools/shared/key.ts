// GitHub 열쇠 (C.976, GDD 17-5): 이 브라우저 localStorage 에만 둔다. 그림 바꾸기 도구와 같은 칸이라 한 번 넣으면 둘 다 쓴다.
// 열쇠 글자는 화면·오류·주소·커밋 어디에도 내지 않는다 — 밖으로 나가는 글은 hideKey 를 거친다.
export const KEY_STORE = 'bha-studio-gh-token';

export const readKey = (): string => {
  try {
    return localStorage.getItem(KEY_STORE) ?? '';
  } catch {
    return '';
  }
};
export const writeKey = (k: string | null): boolean => {
  try {
    if (k) localStorage.setItem(KEY_STORE, k);
    else localStorage.removeItem(KEY_STORE);
    return true;
  } catch {
    return false;
  }
};
/** 글에 열쇠가 섞였으면 가린다 (GitHub 열쇠 모양 전부 + 지금 열쇠) */
export function hideKey(text: string, key: string = ''): string {
  const t = key ? text.split(key).join('•••') : text;
  return t.replace(/\b(github_pat_|gh[pousr]_)[A-Za-z0-9_]+/g, '•••');
}
