// 패치 파일 순수 함수 (C.976, GDD 17-5): 고친 값만 '경로 → { v: 값, base: 고치기 전 기본값 }' 으로 담은 문서를 읽고·얹고·합친다.
// 경로 = <나무 id>#<칸>/<칸>… — 나무 id 는 'balance/economy'(밸런스 파일) · 'data/gear/gear'(데이터 JSON). id 있는 목록은 '@id' 로 가리켜 순서가 바뀌어도 맞는다.
// 게임·툴·CI 검사가 같은 함수를 쓴다. 다른 게임 모듈을 import 하지 않는다(가장 먼저 도는 코드).

export type PatchValue = number | string | boolean;
export interface PatchEntry { v: PatchValue; base: PatchValue }
export type PatchValues = Record<string, PatchEntry>;
export interface PatchDoc { format: 1; values: PatchValues }

export const PATCH_FORMAT = 1;
/** 저장소 안 패치 파일 (툴이 이 파일만 고친다) */
export const PATCH_PATH = 'src/config/patch/patch.json';

export const emptyPatch = (): PatchDoc => ({ format: PATCH_FORMAT, values: {} });

const isLeaf = (v: unknown): v is PatchValue => typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean';
const esc = (s: string): string => s.replace(/~/g, '~0').replace(/\//g, '~1');
const unesc = (s: string): string => s.replace(/~1/g, '/').replace(/~0/g, '~');

/** 목록 칸 이름: 목록의 모든 칸이 서로 다른 글자 id 를 가지면 '@id', 아니면 순서 */
function arrayKeys(a: readonly unknown[]): string[] {
  const ids = a.map((x) => (x && typeof x === 'object' ? (x as { id?: unknown }).id : undefined));
  const byId = a.length > 0 && ids.every((x) => typeof x === 'string') && new Set(ids).size === a.length;
  return a.map((_, i) => (byId ? `@${ids[i] as string}` : String(i)));
}

/** 나무의 끝 값 전부 (칸 이름 배열과 값) */
export function walkTree(root: unknown, visit: (segs: string[], value: PatchValue) => void): void {
  const go = (node: unknown, segs: string[]): void => {
    if (isLeaf(node)) return visit(segs, node);
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      const keys = arrayKeys(node);
      node.forEach((x, i) => go(x, [...segs, keys[i]!]));
    } else for (const [k, x] of Object.entries(node)) go(x, [...segs, k]);
  };
  go(root, []);
}

export const pathOf = (tree: string, segs: readonly string[]): string => `${tree}#${segs.map(esc).join('/')}`;
export function splitPath(path: string): { tree: string; segs: string[] } | null {
  const i = path.indexOf('#');
  return i <= 0 || i === path.length - 1 ? null : { tree: path.slice(0, i), segs: path.slice(i + 1).split('/').map(unesc) };
}

/** 그 칸이 든 상자와 실제 키. 없으면 null (프로토타입 키는 못 가리킨다) */
function locate(root: unknown, segs: readonly string[]): { box: Record<string, unknown>; key: string } | null {
  let node: unknown = root;
  for (let i = 0; i < segs.length; i++) {
    if (!node || typeof node !== 'object') return null;
    let key = segs[i]!;
    if (Array.isArray(node)) {
      const at = arrayKeys(node).indexOf(key);
      if (at < 0) return null;
      key = String(at);
    }
    if (!Object.prototype.hasOwnProperty.call(node, key)) return null;
    if (i === segs.length - 1) return { box: node as Record<string, unknown>, key };
    node = (node as Record<string, unknown>)[key];
  }
  return null;
}
export function readAt(root: unknown, segs: readonly string[]): PatchValue | undefined {
  const at = locate(root, segs);
  const v = at?.box[at.key];
  return isLeaf(v) ? v : undefined;
}
export function writeAt(root: unknown, segs: readonly string[], v: PatchValue): boolean {
  const at = locate(root, segs);
  if (!at || typeof at.box[at.key] !== typeof v) return false;
  at.box[at.key] = v;
  return true;
}

/** 나무 하나에 패치를 얹는다(그 자리에서 고침). 없는 칸·종류가 다른 값은 건너뛰고 그 경로를 돌려준다 */
export function applyTo(tree: string, root: unknown, values: PatchValues): string[] {
  const skipped: string[] = [];
  const head = `${tree}#`;
  for (const [path, e] of Object.entries(values)) {
    if (!path.startsWith(head)) continue;
    const ok = (typeof e.v !== 'number' || Number.isFinite(e.v)) && writeAt(root, splitPath(path)!.segs, e.v);
    if (!ok) skipped.push(path);
  }
  return skipped;
}

/** 글 → 패치 문서. 모양이 틀리면 이유를 담아 던진다 */
export function parsePatch(raw: unknown): PatchDoc {
  const d = (typeof raw === 'string' ? JSON.parse(raw) : raw) as Partial<PatchDoc> | null;
  if (!d || typeof d !== 'object' || d.format !== PATCH_FORMAT || !d.values || typeof d.values !== 'object' || Array.isArray(d.values)) throw new Error('패치 파일 모양이 다릅니다');
  const values: PatchValues = {};
  for (const [path, e] of Object.entries(d.values)) {
    if (!splitPath(path) || !e || !isLeaf(e.v) || !isLeaf(e.base) || typeof e.v !== typeof e.base) throw new Error(`패치 줄 모양이 다릅니다: ${path}`);
    values[path] = { v: e.v, base: e.base };
  }
  return { format: PATCH_FORMAT, values };
}

/** 파일로 쓸 글: 경로 순서, 한 줄에 하나 — GitHub 에서 바뀐 줄만 보이고 합치기 쉽다 */
export function printPatch(doc: PatchDoc): string {
  const lines = Object.keys(doc.values).sort().map((p) => `    ${JSON.stringify(p)}: { "v": ${JSON.stringify(doc.values[p]!.v)}, "base": ${JSON.stringify(doc.values[p]!.base)} }`);
  return `{\n  "format": ${PATCH_FORMAT},\n  "values": {${lines.length ? `\n${lines.join(',\n')}\n  ` : ''}}\n}\n`;
}

/** 패치 내용 표지: 배포된 게임이 어떤 패치를 담았는지 견준다 (비밀 아님, 내용이 같으면 같다) */
export const patchHash = (doc: PatchDoc): string => textHash(printPatch(doc));

/** 글의 표지 */
export function textHash(s: string): string {
  let a = 0x811c9dc5;
  let b = 0x1000193;
  for (let i = 0; i < s.length; i++) {
    a = Math.imul(a ^ s.charCodeAt(i), 0x01000193);
    b = Math.imul(b ^ s.charCodeAt(i), 0x5bd1e995);
  }
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
}

const same = (a: PatchEntry | undefined, b: PatchEntry | undefined): boolean => a?.v === b?.v;

/** 셋 합치기: start = 내가 편집을 시작한 파일, mine = 내 편집, theirs = 지금 저장소. 같은 칸을 서로 다르게 고쳤으면 conflicts(내 값을 넣어 둔다) */
export function mergePatch(start: PatchDoc, mine: PatchDoc, theirs: PatchDoc): { doc: PatchDoc; conflicts: string[]; taken: string[] } {
  const values: PatchValues = {};
  const conflicts: string[] = [];
  const taken: string[] = [];
  for (const p of new Set([...Object.keys(start.values), ...Object.keys(mine.values), ...Object.keys(theirs.values)])) {
    const s = start.values[p];
    const m = mine.values[p];
    const t = theirs.values[p];
    let pick = m;
    if (same(m, s) && !same(t, s)) {
      pick = t;
      taken.push(p);
    } else if (!same(m, s) && !same(t, s) && !same(m, t)) conflicts.push(p);
    if (pick) values[p] = pick;
  }
  return { doc: { format: PATCH_FORMAT, values }, conflicts, taken };
}
