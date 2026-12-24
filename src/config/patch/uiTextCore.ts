// 화면 글 패치 순수 함수 (C.979, GDD 17-5): 코드에 적힌 글의 이름표·자리표. 빌드 플러그인·해보기 게임·툴·CI 검사가 같이 쓴다.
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

/** 화면 폭 어림: 한글 2, 나머지 1 */
const wide = (s: string): number => [...s].reduce((n, c) => n + (c.charCodeAt(0) > 0x2e7f ? 2 : 1), 0);
export interface TextIssue { level: 'block' | 'warn'; text: string }
/** 고친 화면 글 검사 (툴·해보기 게임·CI 가 같이 쓴다). reserved = 게임이 구별할 때 쓰는 글 */
export function checkText(base: string, v: string, reserved: ReadonlySet<string> = new Set()): TextIssue[] {
  if (v === base) return [];
  const out: TextIssue[] = [];
  const { lost, odd, twice } = holeDiff(base, v);
  if (!v.trim()) return [{ level: 'block', text: '글을 비울 수 없습니다.' }];
  if (lost.length) out.push({ level: 'block', text: `${lost.join(' ')} 자리가 빠졌습니다. 게임이 숫자·이름을 채우는 자리라 지울 수 없습니다. 자리는 옮겨도 됩니다.` });
  if (twice.length) out.push({ level: 'block', text: `${twice.join(' ')} 자리가 두 번 나옵니다. 한 번만 넣어 주세요.` });
  if (odd.length) out.push({ level: 'block', text: `${odd.join(' ')} 은(는) 원래 없던 자리라 쓸 수 없습니다.` });
  if (reserved.has(v)) out.push({ level: 'block', text: `'${v}'은(는) 게임이 상태를 구별할 때 쓰는 글이라 똑같이는 쓸 수 없습니다. 한 글자라도 다르게 적어 주세요.` });
  if (/\([으이가를는와]\)/.test(base) && !/\([으이가를는와]\)/.test(v)) out.push({ level: 'warn', text: '이(가)·을(를)처럼 적으면 게임이 앞 이름에 맞춰 골라 씁니다. 하나만 적으면 이름에 따라 어색할 수 있습니다.' });
  if (/^\s/.test(base) !== /^\s/.test(v) || /\s$/.test(base) !== /\s$/.test(v)) out.push({ level: 'warn', text: '글 앞뒤의 빈칸이 원래와 다릅니다. 옆 글과 붙거나 벌어져 보일 수 있습니다.' });
  const over = wide(v) - wide(base);
  if (over > 4 && over > wide(base) * 0.3) out.push({ level: 'warn', text: `원래보다 ${Math.ceil(over / 2)}글자쯤 깁니다. 칸에서 넘치거나 잘릴 수 있으니 [내 게임에서 해보기]로 확인해 주세요.` });
  return out;
}
