// 패치 파일 순수 함수 (C.976, GDD 17-5): 고친 값만 '경로 → { v: 값, base: 고치기 전 기본값 }' 으로 담은 문서를 읽고·얹고·합친다.
// 경로 = <나무 id>#<칸>/<칸>… — 나무 id 는 'balance/economy'(밸런스 파일) · 'data/gear/gear'(데이터 JSON). id 있는 목록은 '@id' 로 가리켜 순서가 바뀌어도 맞는다.
// 게임·툴·CI 검사가 같은 함수를 쓴다. 다른 게임 모듈을 import 하지 않는다(가장 먼저 도는 코드).

export type PatchScalar = number | string | boolean;
/** 효과 한 줄 (C.1003): 종류(kind)와 수치 — 뜻 검사는 data/uniqueFx parseUniqueFx */
export interface PatchFx { kind: string; [key: string]: number | string | readonly string[] }
/** 효과 목록 통째 (C.1003): 정해진 목록 자리(FX_LISTS)에서만 쓴다 — 줄을 넣고 빼고 옮긴 결과 */
export type PatchFxList = readonly PatchFx[];
export type PatchValue = PatchScalar | PatchFxList;
export interface PatchEntry { v: PatchValue; base: PatchValue }
export type PatchValues = Record<string, PatchEntry>;
export interface PatchDoc { format: 1; values: PatchValues }

export const PATCH_FORMAT = 1;
/** 저장소 안 패치 파일 (툴이 이 파일만 고친다) */
export const PATCH_PATH = 'src/config/patch/patch.json';

export const emptyPatch = (): PatchDoc => ({ format: PATCH_FORMAT, values: {} });

const isLeaf = (v: unknown): v is PatchScalar => typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean';
const esc = (s: string): string => s.replace(/~/g, '~0').replace(/\//g, '~1');
const unesc = (s: string): string => s.replace(/~1/g, '/').replace(/~0/g, '~');

// ── 효과 목록 (C.1003): 줄을 넣고 뺄 수 있는 자리 ──
/** 통째로 바꿀 수 있는 효과 목록 자리: 전설 장비 고유 효과 · 칭호 효과 · 추가 효과(이름 있는 장비·펫·진화체) */
const FX_LISTS: readonly [tree: string, segs: readonly RegExp[]][] = [
  ['data/gear/gear', [/^legends$/, /^@/, /^unique$/]],
  ['data/titles/titles', [/^@/, /^effects$/]],
  ['data/extraFx', [/^(gear|pets|forms)$/, /./]],
];
/** 이 경로가 효과 목록 자리이거나 그 안의 칸이면 목록 자리의 경로, 아니면 null */
export function fxListOf(path: string): string | null {
  const at = splitPath(path);
  const hit = at && FX_LISTS.find(([tree, segs]) => tree === at.tree && at.segs.length >= segs.length && segs.every((re, i) => re.test(at.segs[i]!)));
  return hit ? pathOf(at.tree, at.segs.slice(0, hit[1].length)) : null;
}
export const isFxListPath = (path: string): boolean => fxListOf(path) === path;
export const isFxList = (v: PatchValue | undefined): v is PatchFxList => Array.isArray(v);
const FX_MAX = 40;
/** 효과 목록 모양인가 (종류 글자 + 숫자·글자·글자 목록) */
const fxShape = (v: unknown): v is PatchFxList => Array.isArray(v) && v.length <= FX_MAX && v.every((f: unknown) => !!f && typeof f === 'object' && !Array.isArray(f) && typeof (f as PatchFx).kind === 'string'
  && Object.values(f).every((x: unknown) => typeof x === 'string' || (typeof x === 'number' && Number.isFinite(x)) || (Array.isArray(x) && x.every((y) => typeof y === 'string'))));
/** 이 자리에 넣을 수 있는 값인가: 목록 자리 = 효과 목록, 나머지 = 숫자·글자·켜짐 */
const fits = (path: string, v: unknown): v is PatchValue => (isFxListPath(path) ? fxShape(v) : isLeaf(v));
const copyFx = (v: PatchFxList): PatchFx[] => JSON.parse(JSON.stringify(v)) as PatchFx[];
const fxKey = (v: PatchFxList): string => JSON.stringify(v.map((f) => Object.keys(f).sort().map((k) => [k, f[k]])));
/** 값이 같은가 (효과 목록은 내용으로 견준다) */
export const sameValue = (a: PatchValue | undefined, b: PatchValue | undefined): boolean => (isFxList(a) && isFxList(b) ? fxKey(a) === fxKey(b) : a === b);

/** 목록 하나의 지금 값: 목록 줄이 있으면 그것, 없으면 원래 목록에 옛 칸 줄(…/0/pct)을 얹은 것 */
export function fxListNow(path: string, base: PatchFxList, values: PatchValues): PatchFxList {
  const e = values[path];
  if (e && isFxList(e.v)) return e.v;
  const kids = fxKids(path, values);
  if (!kids.length) return base;
  const out = copyFx(base);
  const deep = splitPath(path)!.segs.length;
  for (const k of kids) writeScalar(out, splitPath(k)!.segs.slice(deep), values[k]!.v);
  return out;
}
/** 목록 안의 칸을 하나씩 고친 옛 줄들 */
export const fxKids = (path: string, values: PatchValues): string[] => Object.keys(values).filter((p) => p.startsWith(`${path}/`));
/** 같은 목록을 통째로 바꾼 줄이 있어 쓰이지 않는 옛 칸 줄인가 (목록 줄이 이긴다) */
export function fxShadowed(path: string, values: PatchValues): boolean {
  const list = fxListOf(path);
  return list !== null && list !== path && list in values;
}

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
function writeScalar(root: unknown, segs: readonly string[], v: PatchValue): boolean {
  const at = locate(root, segs);
  if (!at || typeof v === 'object' || typeof at.box[at.key] !== typeof v) return false;
  at.box[at.key] = v;
  return true;
}
/** 효과 목록을 통째로 (그 배열 안을 갈아 끼운다 — 이미 읽어 간 코드도 새 목록을 본다). 목록이 아직 없는 물건(효과 없는 칭호)이면 만든다 */
function writeFx(root: unknown, segs: readonly string[], v: PatchFxList): boolean {
  const box = segs.length > 1 ? locate(root, segs.slice(0, -1)) : null;
  const host = box?.box[box.key];
  const key = segs[segs.length - 1]!;
  if (!host || typeof host !== 'object' || Array.isArray(host) || key === '__proto__') return false;
  const now = Object.prototype.hasOwnProperty.call(host, key) ? (host as Record<string, unknown>)[key] : undefined;
  if (Array.isArray(now)) now.splice(0, now.length, ...copyFx(v));
  else if (now === undefined && key === 'effects') (host as Record<string, unknown>)[key] = copyFx(v);
  else return false;
  return true;
}
export const writeAt = (root: unknown, segs: readonly string[], v: PatchValue): boolean => (isFxList(v) ? writeFx(root, segs, v) : writeScalar(root, segs, v));
/** 그 자리의 배열 그대로 (없으면 undefined) */
export function listAt(root: unknown, segs: readonly string[]): PatchFx[] | undefined {
  const at = locate(root, segs);
  const v = at?.box[at.key];
  return Array.isArray(v) ? (v as PatchFx[]) : undefined;
}

/** 나무 하나에 패치를 얹는다(그 자리에서 고침). 없는 칸·종류가 다른 값은 건너뛰고 그 경로를 돌려준다.
 *  효과 목록: 목록 줄이 있으면 그 안의 옛 칸 줄은 쓰지 않는다. onFx = 고친 효과 목록과 고치기 전 내용(뜻이 틀린 목록을 되돌릴 때 쓴다) */
export function applyTo(tree: string, root: unknown, values: PatchValues, onFx?: (path: string, list: PatchFx[], was: PatchFx[]) => void): string[] {
  const skipped: string[] = [];
  const head = `${tree}#`;
  for (const [path, e] of Object.entries(values)) {
    if (!path.startsWith(head) || fxShadowed(path, values)) continue;
    const fx = onFx ? fxListOf(path) : null;
    const was = fx ? copyFx(listAt(root, splitPath(fx)!.segs) ?? []) : [];
    const ok = fits(path, e.v) && (typeof e.v !== 'number' || Number.isFinite(e.v)) && writeAt(root, splitPath(path)!.segs, e.v);
    if (!ok) skipped.push(path);
    else if (fx) onFx!(fx, listAt(root, splitPath(fx)!.segs)!, was);
  }
  return skipped;
}

/** 글 → 패치 문서. 모양이 틀리면 이유를 담아 던진다. onBad 를 주면 모양이 틀린 줄만 빼고 읽는다 (게임 — 한 줄 때문에 나머지까지 버리지 않는다) */
export function parsePatch(raw: unknown, onBad?: (path: string) => void): PatchDoc {
  const d = (typeof raw === 'string' ? JSON.parse(raw) : raw) as Partial<PatchDoc> | null;
  if (!d || typeof d !== 'object' || d.format !== PATCH_FORMAT || !d.values || typeof d.values !== 'object' || Array.isArray(d.values)) throw new Error('패치 파일 모양이 다릅니다');
  const values: PatchValues = {};
  for (const [path, e] of Object.entries(d.values)) {
    if (!splitPath(path) || !e || !fits(path, e.v) || !fits(path, e.base) || typeof e.v !== typeof e.base) {
      if (!onBad) throw new Error(`패치 줄 모양이 다릅니다: ${path}`);
      onBad(path);
      continue;
    }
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

const same = (a: PatchEntry | undefined, b: PatchEntry | undefined): boolean => sameValue(a?.v, b?.v);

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
  // 한쪽은 효과 목록을 통째로, 다른 쪽은 그 안의 칸 하나를 고쳤다: 같은 것을 고친 셈이다 — 내 쪽 결과를 목록 한 줄로 남긴다
  const edited = (d: PatchDoc, paths: readonly string[]): boolean => paths.some((p) => !same(d.values[p], start.values[p]));
  for (const list of Object.keys(values).filter(isFxListPath)) {
    const kids = fxKids(list, values);
    if (!kids.length) continue;
    const mineOnKids = edited(mine, kids);
    if (edited(mine, [list]) ? edited(theirs, kids) : mineOnKids && edited(theirs, [list])) conflicts.push(list);
    const base = values[list]!.base as PatchFxList;
    if (mineOnKids && !edited(mine, [list])) values[list] = { v: fxListNow(list, base, Object.fromEntries(kids.map((k) => [k, values[k]!]))), base };
    for (const k of kids) delete values[k];
  }
  return { doc: { format: PATCH_FORMAT, values }, conflicts: [...new Set(conflicts.map((p) => (fxShadowed(p, values) ? fxListOf(p)! : p)))], taken };
}
