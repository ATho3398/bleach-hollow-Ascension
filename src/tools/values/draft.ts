// 편집본 (C.976, GDD 17-5): 시작한 파일(start)과 내 편집(mine)을 이 브라우저에 저장한다. 값을 바꾸면 값 나무(PATCH_TREES)에도 바로 얹어 계산 결과가 따라온다.
import { fxKids, fxListNow, fxListOf, fxShadowed, isFxList, isFxListPath, mergePatch, parsePatch, patchHash, sameValue, splitPath, writeAt, type PatchDoc, type PatchEntry, type PatchValue } from '../../config/patch/core';
import { PATCH_TREES } from '../../config/patch/runtime';
import type { Undo } from '../shared/undo';
import type { Leaf } from './leaves';

export const DRAFT_KEY = 'bha-patch-draft';
export interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

export class Draft {
  start: PatchDoc;
  mine: PatchDoc;
  /** 저장 못 함 (저장소 막힘·꽉 참) */
  blocked = false;
  /** 문서가 통째로 바뀐 횟수 (되돌리기·합치기) — 열려 있는 카드가 다시 그릴 때를 안다 */
  loads = 0;
  private subs = new Set<() => void>();

  constructor(private byPath: ReadonlyMap<string, Leaf>, committed: PatchDoc, private store: Store | null, private undo?: Undo) {
    this.start = committed;
    this.mine = { format: 1, values: { ...committed.values } };
    try {
      const raw = store?.getItem(DRAFT_KEY);
      if (raw) {
        const d = JSON.parse(raw) as { start: unknown; mine: unknown };
        this.start = parsePatch(d.start);
        this.mine = parsePatch(d.mine);
        // 저장본을 만든 뒤 게임이 새로 배포됐다 — 내가 안 건드린 줄은 새 파일을 따른다
        if (patchHash(this.start) !== patchHash(committed)) this.rebase(committed, false);
      }
    } catch {
      /* 깨진 저장본은 버리고 지금 파일로 */
    }
    this.putAll();
  }

  /** 돌려준 함수 = 그만 듣기 */
  onChange(f: () => void): () => void { this.subs.add(f); return () => void this.subs.delete(f); }
  /** 지금 상태로 돌아올 수 있게 적어 둔다 (key 가 같은 일이 이어지면 한 번으로) */
  private mark(key: string, label = '값'): void {
    const was = { format: 1 as const, values: { ...this.mine.values } };
    this.undo?.push(key, label, () => this.load(was));
  }
  private put(path: string, v: PatchValue): void {
    const s = splitPath(path);
    const root = s && PATCH_TREES.get(s.tree);
    if (s && root) writeAt(root, s.segs, v);
  }
  /** 내 줄을 모두 값 나무에. 옵션 목록을 통째로 바꾼 줄이 있으면 그 안의 옛 칸 줄은 쓰지 않는다 */
  private putAll(): void {
    for (const [p, e] of Object.entries(this.mine.values)) if (!fxShadowed(p, this.mine.values)) this.put(p, e.v);
  }
  /** 그 칸의 줄들 (옵션 목록이면 그 안의 옛 칸 줄까지) */
  private linesOf(path: string, d: PatchDoc): string[] {
    return [...(path in d.values ? [path] : []), ...(isFxListPath(path) ? fxKids(path, d.values) : [])];
  }
  private save(): void {
    try {
      if (patchHash(this.start) === patchHash(this.mine)) this.store?.removeItem(DRAFT_KEY);
      else this.store?.setItem(DRAFT_KEY, JSON.stringify({ start: this.start, mine: this.mine }));
      this.blocked = !this.store;
    } catch {
      this.blocked = true;
    }
    for (const f of this.subs) f();
  }

  get(l: Leaf): PatchValue { return isFxList(l.base) ? fxListNow(l.path, l.base, this.mine.values) : this.mine.values[l.path]?.v ?? l.base; }
  changed(path: string): boolean { return this.linesOf(path, this.mine).length > 0; }
  /** undoKey 가 같은 일이 이어지면 되돌리기 한 번으로 ('' = 늘 따로) */
  set(paths: readonly string[], v: PatchValue, undoKey = `set ${paths[0]}`): void {
    this.mark(undoKey);
    for (const p of paths) {
      const l = this.byPath.get(p);
      if (!l || typeof l.base !== typeof v || isFxList(l.base) !== isFxList(v) || (typeof v === 'number' && !Number.isFinite(v))) continue;
      for (const k of this.linesOf(p, this.mine)) delete this.mine.values[k]; // 옵션 목록을 고치면 옛 칸 줄은 목록 한 줄로
      if (!sameValue(v, l.base)) this.mine.values[p] = { v, base: l.base };
      this.put(p, v);
    }
    this.save();
  }
  /** 기본값으로 */
  revert(paths: readonly string[]): void {
    this.mark('');
    for (const p of paths) {
      const l = this.byPath.get(p);
      for (const k of this.linesOf(p, this.mine)) delete this.mine.values[k];
      if (l) this.put(p, l.base);
    }
    this.save();
  }
  /** 이번에 고친 것만 버린다: 게임에 지금 들어가 있는 줄로 (예전에 툴로 고친 값이면 그 값) */
  discard(paths: readonly string[]): void {
    this.mark('');
    for (const p of paths) {
      for (const k of this.linesOf(p, this.mine)) delete this.mine.values[k];
      const l = this.byPath.get(p);
      if (l) this.put(p, l.base);
      const lines = this.linesOf(p, this.start);
      for (const k of lines) this.mine.values[k] = this.start.values[k]!;
      for (const k of lines) if (!fxShadowed(k, this.mine.values)) this.put(k, this.mine.values[k]!.v);
    }
    this.save();
  }
  revertAll(): void { this.revert(Object.keys(this.mine.values)); }

  /** 문서를 통째로 바꾼다 (되돌리기·합치기) */
  load(doc: PatchDoc, start?: PatchDoc): void {
    // 옵션 목록 안의 칸부터 되돌리고 목록은 나중에 (목록이 그 안을 통째로 덮는다)
    for (const p of Object.keys(this.mine.values).sort((a, b) => Number(isFxListPath(a)) - Number(isFxListPath(b)))) this.put(p, this.byPath.get(p)?.base ?? this.mine.values[p]!.base);
    this.mine = { format: 1, values: { ...doc.values } };
    if (start) this.start = start;
    this.putAll();
    this.loads++;
    this.save();
  }
  /** 저장소의 지금 파일과 합친다: 내가 안 건드린 줄은 그쪽 것. 같은 칸을 서로 다르게 고쳤으면 conflicts (내 값 유지) */
  rebase(theirs: PatchDoc, save = true): { conflicts: string[]; taken: string[] } {
    const m = mergePatch(this.start, this.mine, theirs);
    if (save) this.load(m.doc, theirs);
    else {
      this.mine = m.doc;
      this.start = theirs;
    }
    return m;
  }

  /** 아직 게임에 안 올린 것 */
  diff(): { path: string; from: PatchEntry | null; to: PatchEntry | null }[] {
    // 옵션은 목록 하나가 한 줄 (예전에 칸마다 고친 줄도 목록으로 읽어 견준다)
    const at = (d: PatchDoc, path: string): PatchEntry | null => {
      const l = this.byPath.get(path);
      return l && isFxList(l.base) ? (this.linesOf(path, d).length ? { v: fxListNow(path, l.base, d.values), base: d.values[path]?.base ?? l.base } : null) : d.values[path] ?? null;
    };
    const home = (p: string): string => { const list = fxListOf(p); return list && this.byPath.has(list) ? list : p; };
    return [...new Set([...Object.keys(this.start.values), ...Object.keys(this.mine.values)].map(home))]
      .map((path) => ({ path, from: at(this.start, path), to: at(this.mine, path) }))
      .filter((d) => !sameValue(d.from?.v, d.to?.v) || (!d.from !== !d.to) || !sameValue(d.from?.base, d.to?.base));
  }
  /** 툴에서 고친 뒤 코드의 기본값이 달라진 칸 (GDD 17-5 조율 규칙) */
  moved(): { path: string; was: PatchValue; base: PatchValue }[] {
    return Object.entries(this.mine.values).flatMap(([path, e]) => {
      const l = this.byPath.get(path);
      return l && !sameValue(l.base, e.base) ? [{ path, was: e.base, base: l.base }] : [];
    });
  }
  /** 달라진 기본값을 확인함 — 내 값은 그대로, 기록만 새 기본값으로 */
  acceptBase(paths: readonly string[]): void {
    for (const p of paths) {
      const l = this.byPath.get(p);
      const e = this.mine.values[p];
      if (!l || !e) continue;
      if (sameValue(e.v, l.base)) delete this.mine.values[p];
      else this.mine.values[p] = { v: e.v, base: l.base };
    }
    this.save();
  }
}
