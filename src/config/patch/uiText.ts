// 해보기용 게임(try.html)에서만 도는 글 바꾸기 (C.981, GDD 17-5): 빌드가 코드의 글 자리를 bt(이름표, 자리표, 값) 으로 감싼다(scripts/patch/uiText/plugin.ts).
// 여기서 이 브라우저의 편집본을 끼우고, 방금 그린 글이 어느 자리에서 왔는지 적어 둔다 — '글 고치기'가 눌린 글자로 원래 글을 찾는다. 평소 게임에는 이 파일이 없다.
import { splitPath, type PatchValues } from './core';
import { patchTryOn, readTryDoc } from './tryout';
import { cutText } from './uiTextCore';

const values: PatchValues = (patchTryOn() ? readTryDoc()?.values : null) ?? {};
type Cut = { lits: string[]; order: number[] };
const cuts = new Map<string, Cut>();
/** 그려진 글 → 이름표들. 오래된 것부터 잊는다 */
const made = new Map<string, Set<string>>();
const KEEP = 6000;

const baseOf = (path: string): string => splitPath(path)!.segs[0]!;
export const textNow = (path: string): string => {
  const v = values[path]?.v;
  return typeof v === 'string' ? v : baseOf(path);
};

export function bt(path: string, holes: readonly string[] = [], args: readonly unknown[] = []): string {
  let c = cuts.get(path);
  if (!c) cuts.set(path, (c = cutText(textNow(path), holes) ?? cutText(baseOf(path), holes)!));
  let out = c.lits[0]!;
  c.order.forEach((k, i) => (out += `${args[k] as string}${c.lits[i + 1]!}`));
  const at = made.get(out);
  if (at) at.add(path);
  else {
    made.set(out, new Set([path]));
    if (made.size > KEEP) made.delete(made.keys().next().value!);
  }
  return out;
}

/** 지금 화면 글 → 그 글을 만든 자리들. 통째로 같은 것이 먼저, 없으면 안에 든 가장 긴 글들 */
export function findText(shown: string, same: (s: string) => string = (s) => s): string[] {
  const t = shown.trim();
  if (!t) return [];
  const whole = new Set<string>();
  const part: [number, string][] = [];
  for (const [s, paths] of made) {
    const x = same(s).trim();
    if (!x) continue;
    if (x === t) for (const p of paths) whole.add(p);
    else if (x.length > 1 && t.includes(x) && /[가-힣]/.test(x)) for (const p of paths) part.push([x.length, p]);
  }
  part.sort((a, b) => b[0] - a[0]);
  return [...new Set([...whole, ...part.map(([, p]) => p)])].slice(0, 8);
}

/** 고친 글을 이 탭에 바로 (다음에 그릴 때부터) */
export function putText(path: string, v: string): void {
  const base = baseOf(path);
  if (v === base) delete values[path];
  else values[path] = { v, base };
  cuts.delete(path);
}
