// 해보기용 게임(try.html)에서만 도는 글 바꾸기 (C.979, GDD 17-5): 빌드가 코드의 글 자리를 bt(이름표, 자리표, 값) 으로 감싼다(scripts/patch/uiText/plugin.ts).
// 여기서 이 브라우저의 편집본을 끼우고, 방금 만든 글이 어느 자리에서 왔는지 적어 둔다 — '글 고치기'가 눌린 글자로 원래 글을 찾는다. 평소 게임에는 이 파일이 없다.
import { splitPath, type PatchValues } from './core';
import { patchTryOn, readTryDoc } from './tryout';
import { cutText } from './uiTextCore';

const values: PatchValues = (patchTryOn() ? readTryDoc()?.values : null) ?? {};
const cuts = new Map<string, { lits: string[]; order: number[] }>();
interface Made { path: string; holes: readonly string[]; args: readonly unknown[] }
/** 만든 글 → 그 글을 만든 자리들. 오래된 것부터 잊는다 */
const made = new Map<string, Map<string, Made>>();
const KEEP = 6000;

export const textBase = (path: string): string => splitPath(path)!.segs[0]!;
export const textNow = (path: string): string => {
  const v = values[path]?.v;
  return typeof v === 'string' ? v : textBase(path);
};

function render(m: Made): string {
  let c = cuts.get(m.path);
  if (!c) cuts.set(m.path, (c = cutText(textNow(m.path), m.holes) ?? cutText(textBase(m.path), m.holes)!));
  let out = c.lits[0]!;
  c.order.forEach((k, i) => (out += `${m.args[k] as string}${c.lits[i + 1]!}`));
  return out;
}
function keep(out: string, m: Made): void {
  const at = made.get(out);
  if (at) {
    at.set(m.path, m);
    return;
  }
  made.set(out, new Map([[m.path, m]]));
  if (made.size > KEEP) made.delete(made.keys().next().value!);
}

export function bt(path: string, holes: readonly string[] = [], args: readonly unknown[] = []): string {
  const m = { path, holes, args };
  const out = render(m);
  keep(out, m);
  return out;
}

export interface Hit extends Made { /** 화면에 나온 글 */ shown: string; whole: boolean }
/** 화면 글 → 그 글을 만든 자리들. 통째로 같은 것이 먼저, 다음은 안에 든 긴 글부터. dress = 화면이 글을 그리기 전에 다듬는 함수(조사) */
export function findText(shown: string, dress: (s: string) => string = (s) => s): Hit[] {
  const t = shown.trim();
  const out: Hit[] = [];
  if (!t) return out;
  for (const [raw, by] of made) {
    const s = dress(raw).trim();
    const whole = s === t;
    if (whole || (s.length > 1 && /[가-힣]/.test(s) && t.includes(s))) for (const m of by.values()) out.push({ ...m, shown: s, whole });
  }
  return out.sort((a, b) => Number(b.whole) - Number(a.whole) || b.shown.length - a.shown.length);
}

/** 고친 글을 이 탭에 바로 — 다음에 그릴 때부터 쓰이고, 지금 보이는 글은 돌려준 새 글로 부른 쪽이 바꾼다 */
export function putText(hit: Made, v: string): string {
  const base = textBase(hit.path);
  if (v === base) delete values[hit.path];
  else values[hit.path] = { v, base };
  cuts.delete(hit.path);
  const out = render(hit);
  keep(out, hit);
  return out;
}
