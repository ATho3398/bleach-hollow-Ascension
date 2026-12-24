// 화면 글 패치 순수 함수 (C.981, GDD 17-5): 코드에 적힌 글의 이름표·자리표. 빌드 플러그인·해보기 게임·툴·CI 검사가 같이 쓴다.
// 이름표 = text/<파일>#<원래 글>(/<순번>) — 줄 번호가 없어 다른 줄이 바뀌어도 안 풀린다. 섞인 글의 끼운 값은 {숫자}·{이름} 같은 자리표로 적는다.
import { pathOf } from './core';

export const TEXT_TREE = 'text/';
export interface Hole { kind: '숫자' | '이름' | '글' | '조사'; name: string }

/** nth = 그 파일에서 똑같은 글의 몇 번째인가 (1부터) */
export const textPath = (file: string, base: string, nth: number): string => pathOf(TEXT_TREE + file, nth > 1 ? [base, String(nth)] : [base]);
export const isTextPath = (path: string): boolean => path.startsWith(TEXT_TREE);

/** 고친 글을 자리표에서 자른다: [글, 끼울 번호, 글, …]. 자리표가 빠졌거나 두 번 나오거나 없던 {…} 가 생겼으면 null */
export function cutText(v: string, holes: readonly string[]): { lits: string[]; order: number[] } | null {
  const lits: string[] = [];
  const order: number[] = [];
  let at = 0;
  let from = 0;
  while (at < v.length) {
    const i = v[at] === '{' ? holes.findIndex((h) => v.startsWith(h, at)) : -1;
    if (i < 0) {
      at++;
      continue;
    }
    if (order.includes(i)) return null;
    lits.push(v.slice(from, at));
    order.push(i);
    from = at += holes[i]!.length;
  }
  lits.push(v.slice(from));
  return order.length === holes.length ? { lits, order } : null;
}

const braces = (s: string): string[] => s.match(/\{[^{}]*\}/g) ?? [];
/** 자리표가 맞나: 빠진 것 · 없던 것 · 두 번 나온 것 */
export function holeDiff(base: string, v: string): { lost: string[]; odd: string[]; twice: string[] } {
  const want = braces(base);
  const now = braces(v);
  const n = (a: string[], x: string): number => a.filter((y) => y === x).length;
  return {
    lost: [...new Set(want)].filter((x) => n(now, x) < n(want, x)),
    odd: [...new Set(now)].filter((x) => !want.includes(x)),
    twice: [...new Set(now)].filter((x) => want.includes(x) && n(now, x) > n(want, x)),
  };
}
