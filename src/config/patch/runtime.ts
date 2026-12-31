// 패치를 게임 값에 얹는 곳 (C.976, GDD 17-5). 밸런스 파일(balance/*.ts 맨 끝)과 데이터 JSON(scripts/patch/vitePlugin.ts 가 자동으로 감쌈)이
// 만들어지자마자 patchTree 를 거친다 — 그 값을 읽는 다른 모듈은 모두 그 뒤에 돌므로, 켜질 때 미리 계산하는 상수도 고친 값을 본다.
//
// 어떤 패치를 얹나 (patchSource):
//   file  배포된 게임·개발 서버 = 저장소의 patch.json
//   try   [내 게임에서 해보기] 탭 = 이 브라우저에 저장한 편집본 (tryout.ts)
//   off   편집기 화면(<html data-bha-patch="off">)과 node(테스트·밸런스 점검) = 기본값 그대로. node 에서 얹으려면 BHA_PATCH=on
import committed from './patch.json';
import { applyTo, emptyPatch, parsePatch, type PatchDoc, type PatchFx } from './core';
import { patchTryOn, readTryDoc } from './tryout';

export type PatchSource = 'file' | 'try' | 'draft' | 'off';

const proc = (globalThis as { process?: { versions?: { node?: string }; env?: Record<string, string | undefined> } }).process;

function resolveSource(): PatchSource {
  if (proc?.versions?.node) return proc.env?.BHA_PATCH === 'on' ? 'file' : 'off';
  if (typeof document === 'undefined') return 'file';
  const mark = document.documentElement.dataset.bhaPatch;
  if (mark === 'off') return 'off';
  if (mark === 'draft') return 'draft'; // 반영 전 점검 화면 (tools/patch/check.html): 편집본으로 게임이 켜지는지만 본다
  return patchTryOn() ? 'try' : 'file';
}

/** 못 얹은 경로 (없어진 칸 · 틀린 효과 등) — 게임은 그 칸만 기본값으로 돈다 */
export const patchSkipped: string[] = [];
function badLine(path: string): void {
  patchSkipped.push(path);
  console.warn(`[패치] 쓸 수 없는 줄이라 기본값으로 둔다: ${path}`);
}

function docOf(source: PatchSource): PatchDoc {
  try {
    if (source === 'file') return parsePatch(committed, badLine);
    if (source === 'try' || source === 'draft') return readTryDoc() ?? emptyPatch();
  } catch (e) {
    console.warn('[패치] 패치 파일을 못 읽어 기본값으로 켠다', e);
  }
  return emptyPatch();
}

export const patchSource: PatchSource = resolveSource();
const doc = docOf(patchSource);
export const patchCount = Object.keys(doc.values).length;
/** 패치가 고친 효과 목록 → 고치기 전 내용 (C.1003) */
const patchedFx = new WeakMap<object, { path: string; was: PatchFx[] }>();
export const isPatchedFx = (list: unknown): boolean => typeof list === 'object' && list !== null && patchedFx.has(list);
/** 뜻이 틀린 효과 목록(없는 종류·종족 등)을 고치기 전으로. 패치가 고친 목록이 아니면 false (데이터 자체의 오류) */
export function undoPatchedFx(list: unknown): boolean {
  const p = typeof list === 'object' && list !== null ? patchedFx.get(list) : undefined;
  if (!p) return false;
  (list as PatchFx[]).splice(0, Infinity, ...p.was);
  patchedFx.delete(list as object);
  badLine(p.path);
  return true;
}
/** 값 나무 전부 (id → 실제로 게임이 읽는 객체). 편집기가 목록을 여기서 만든다 */
export const PATCH_TREES = new Map<string, unknown>();

/** 데이터 JSON 원문 (편집기·점검만): 켜질 때 다른 코드가 나무에 덧붙인 칸(종족 설정의 먹이 이름 등)은 파일에 없어 패치로 못 고친다 — 목록은 원문으로 만든다 */
export const PATCH_RAW = new Map<string, string>();

export function patchTree<T>(id: string, tree: T, raw?: string): T {
  PATCH_TREES.set(id, tree);
  if (raw !== undefined && patchSource === 'off') PATCH_RAW.set(id, raw);
  if (patchCount) {
    for (const p of applyTo(id, tree, doc.values, (path, list, was) => { if (!patchedFx.has(list)) patchedFx.set(list, { path, was }); })) badLine(p);
  }
  return tree;
}
