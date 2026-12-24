// 편집본 (C.976, GDD 17-5): 시작한 파일(start)과 내 편집(mine)을 이 브라우저에 저장한다. 값을 바꾸면 값 나무(PATCH_TREES)에도 바로 얹어 계산 결과가 따라온다.
import { mergePatch, parsePatch, patchHash, splitPath, writeAt, type PatchDoc, type PatchEntry, type PatchValue } from '../../config/patch/core';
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
    for (const [p, e] of Object.entries(this.mine.values)) this.put(p, e.v);
  }

  onChange(f: () => void): void { this.subs.add(f); }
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

  get(l: Leaf): PatchValue { return this.mine.values[l.path]?.v ?? l.base; }
  changed(path: string): boolean { return path in this.mine.values; }
  set(paths: readonly string[], v: PatchValue): void {
    this.mark(`set ${paths[0]}`);
    for (const p of paths) {
      const l = this.byPath.get(p);
      if (!l || typeof l.base !== typeof v || (typeof v === 'number' && !Number.isFinite(v))) continue;
      if (v === l.base) delete this.mine.values[p];
      else this.mine.values[p] = { v, base: l.base };
      this.put(p, v);
    }
    this.save();
  }
  /** 기본값으로 */
  revert(paths: readonly string[]): void {
    this.mark('');
    for (const p of paths) {
      const l = this.byPath.get(p);
      delete this.mine.values[p];
      if (l) this.put(p, l.base);
    }
    this.save();
  }
  revertAll(): void { this.revert(Object.keys(this.mine.values)); }

  /** 문서를 통째로 바꾼다 (되돌리기·합치기) */
  load(doc: PatchDoc, start?: PatchDoc): void {
    for (const p of Object.keys(this.mine.values)) this.put(p, this.byPath.get(p)?.base ?? this.mine.values[p]!.base);
    this.mine = { format: 1, values: { ...doc.values } };
    if (start) this.start = start;
    for (const [p, e] of Object.entries(this.mine.values)) this.put(p, e.v);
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
    return [...new Set([...Object.keys(this.start.values), ...Object.keys(this.mine.values)])]
      .map((path) => ({ path, from: this.start.values[path] ?? null, to: this.mine.values[path] ?? null }))
      .filter((d) => d.from?.v !== d.to?.v || (!d.from !== !d.to) || d.from?.base !== d.to?.base);
  }
  /** 툴에서 고친 뒤 코드의 기본값이 달라진 칸 (GDD 17-5 조율 규칙) */
  moved(): { path: string; was: PatchValue; base: PatchValue }[] {
    return Object.entries(this.mine.values).flatMap(([path, e]) => {
      const l = this.byPath.get(path);
      return l && l.base !== e.base ? [{ path, was: e.base, base: l.base }] : [];
    });
  }
  /** 달라진 기본값을 확인함 — 내 값은 그대로, 기록만 새 기본값으로 */
  acceptBase(paths: readonly string[]): void {
    for (const p of paths) {
      const l = this.byPath.get(p);
      const e = this.mine.values[p];
      if (!l || !e) continue;
      if (e.v === l.base) delete this.mine.values[p];
      else this.mine.values[p] = { v: e.v, base: l.base };
    }
    this.save();
  }
}
