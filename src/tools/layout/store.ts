// UI 배치 편집본 (C.978, GDD 17-5): 시작한 배치 파일(start)과 내 편집(mine)을 이 브라우저에 저장한다. 옛 배치 도구(?layout)와 같은 칸이라 거기서 하던 편집을 그대로 이어받는다.
import type { FactionConfig } from '../../engine/faction';
import { draftHasEdits, emptyDraft, LAYOUT_STORE_KEY, layoutScenes, normalizeDraft, pruneLooks, resolveScene, type LayoutDraft } from '../../ui/bha/layoutDraft';
import { diffLayout, layoutPics, mergeLayout, parseLayout, printLayout, publishForm, revertLayout, sameLayout } from '../../ui/bha/layoutFile';
import type { Undo } from '../shared/undo';
import type { Store } from '../values/draft';

export interface LayoutChange { paths: string[]; scene: string; name: string; what: string }
const FIELD: Record<string, string> = { x: '자리', y: '자리', scale: '크기', name: '이름', hidden: '숨김', icon: '아이콘', art: '그림', bg: '배경 그림', bgArt: '배경 그림', bgView: '배경 맞춤' };
/** 그림 글자는 큰 문자열이라 복사하지 않고 같은 것을 가리킨다 */
const copy = <T>(v: T): T => (Array.isArray(v) ? (v.map(copy) as T) : v && typeof v === 'object' ? (Object.fromEntries(Object.entries(v).map(([k, x]) => [k, copy(x)])) as T) : v);

export class LayoutStore {
  start: LayoutDraft;
  mine: LayoutDraft;
  /** 옛 배치 도구에서 이어받은 편집 (한 번 반영하거나 버리면 꺼진다) */
  legacy = false;
  blocked = false;
  /** 방금 올린 그림 — 배포본이 새로 열릴 때까지 화면에 보인다 (그림 키 → data URL) */
  readonly sent = new Map<string, string>();
  private subs = new Set<() => void>();

  constructor(private factions: readonly FactionConfig[], committed: LayoutDraft, private store: Store | null, private undo?: Undo) {
    this.start = committed;
    this.mine = copy(committed);
    try {
      const raw = store?.getItem(LAYOUT_STORE_KEY);
      if (raw) {
        const r = JSON.parse(raw) as { start?: unknown; legacy?: boolean };
        const mine = normalizeDraft(r);
        if (!r.start) {
          pruneLooks(mine, factions);
          this.dropSame(mine);
          this.legacy = draftHasEdits(mine);
        } else this.legacy = r.legacy === true;
        this.mine = mergeLayout(r.start ? parseLayout(r.start) : emptyDraft(), mine, committed).doc;
      }
    } catch {
      /* 깨진 저장본 — 옛 도구와 같이 지금 파일로 */
    }
  }

  onChange(f: () => void): void { this.subs.add(f); }
  private save(): void {
    try {
      if (sameLayout(this.start, this.mine)) this.store?.removeItem(LAYOUT_STORE_KEY);
      else this.store?.setItem(LAYOUT_STORE_KEY, JSON.stringify({ ...this.mine, start: JSON.parse(printLayout(this.start)) as unknown, ...(this.legacy ? { legacy: true } : {}) }));
      this.blocked = !this.store;
    } catch {
      this.blocked = true;
    }
    for (const f of this.subs) f();
  }
  /** 옛 편집본에서 지금 게임 값과 같은 칸은 뺀다 (이미 게임에 들어간 것) */
  private dropSame(d: LayoutDraft): void {
    for (const def of layoutScenes(this.factions)) {
      const ed = d.scenes[def.id];
      if (!ed) continue;
      const now = resolveScene(def, this.factions.find((f) => f.id === def.factionId)!, emptyDraft());
      for (const [k, e] of Object.entries(ed.items)) {
        const at = now.items.find((i) => i.key === k);
        if (!at) delete ed.items[k];
        else {
          for (const f of ['x', 'y', 'scale', 'hidden'] as const) if (e[f] === at.spot[f]) delete e[f];
          if (e.name === at.name) delete e.name;
        }
      }
      const v = ed.bgView;
      const w = { zoom: 1, x: 50, y: 50, ...now.floor.view };
      if (v && v.zoom === w.zoom && v.x === w.x && v.y === w.y) delete ed.bgView;
    }
  }

  /** 패치로 고칠 수 있는 이름은 여기서 빼서 돌려준다 (수치·문구 쪽에 적는다) */
  takeNames(has: (path: string) => boolean): { path: string; name: string }[] {
    const out: { path: string; name: string }[] = [];
    for (const def of layoutScenes(this.factions)) {
      const ed = this.mine.scenes[def.id];
      if (!ed) continue;
      for (const b of def.kind.read(this.factions.find((f) => f.id === def.factionId)!).items) {
        const e = ed.items[b.key];
        const path = b.namePath && `data/factions/${def.factionId}#${b.namePath}`;
        if (!e?.name || !path || !has(path)) continue;
        out.push({ path, name: e.name });
        delete e.name;
      }
    }
    if (out.length) this.save();
    return out;
  }

  /** 고친 편집본으로 바꾼다 */
  set(next: LayoutDraft, label = '배치'): boolean {
    const was = this.mine;
    this.undo?.push('', label, () => { this.mine = was; this.save(); });
    this.mine = copy(next);
    this.save();
    return !this.blocked;
  }
  revert(paths: readonly string[]): void { this.set(revertLayout(this.mine, this.start, paths), '배치 버리기'); }
  /** 이번 변경 버리기 */
  discard(): void {
    this.legacy = false;
    this.set(this.start, '배치 버리기');
  }
  load(doc: LayoutDraft, start: LayoutDraft = this.start): void {
    this.mine = copy(doc);
    this.start = start;
    if (sameLayout(this.mine, this.start)) this.legacy = false;
    this.save();
  }
  rebase(theirs: LayoutDraft): { conflicts: string[]; taken: string[] } {
    const m = mergeLayout(this.start, this.mine, theirs);
    this.load(m.doc, theirs);
    return m;
  }
  /** 올리고 난 뒤: 올라간 모양에서 다시 시작한다. 그림을 못 올렸으면(withPics=false) 그림 편집은 남는다 */
  published(doc: LayoutDraft, withPics: boolean): void {
    if (withPics) for (const [k, v] of layoutPics(this.mine)) this.sent.set(k, v);
    this.legacy = false;
    this.load(withPics ? doc : this.mine, doc);
  }

  get dirty(): boolean { return !sameLayout(this.start, this.mine); }
  get pics(): Map<string, string> { return layoutPics(this.mine); }
  form(withPics: boolean): LayoutDraft { return publishForm(this.mine, this.start, withPics); }

  /** 화면에 보일 바뀐 것: 물건마다 한 줄 */
  changes(): LayoutChange[] {
    const defs = [...layoutScenes(this.factions, this.mine), ...layoutScenes(this.factions, this.start)];
    const label = (id: string): string => defs.find((s) => s.id === id)?.label ?? '없는 장면';
    const itemName = (id: string, k: string): string => {
      const def = defs.find((s) => s.id === id);
      if (!def) return k;
      const f = this.factions.find((x) => x.id === def.factionId)!;
      for (const d of [this.mine, this.start]) {
        const hit = resolveScene(def, f, d).items.find((i) => i.key === k);
        if (hit) return hit.name;
      }
      return k;
    };
    const lookAt = (k: string): { id: string; name: string } => {
      for (const def of defs) {
        const hit = resolveScene(def, this.factions.find((x) => x.id === def.factionId)!, this.mine).items.find((i) => i.artKey === k);
        if (hit) return { id: def.id, name: hit.name };
      }
      return { id: '', name: k };
    };
    const rows = new Map<string, LayoutChange & { set: Set<string> }>();
    for (const d of diffLayout(this.start, this.mine)) {
      const [top, id, a, b, f] = d.path.split('/').map((s) => s.replace(/~1/g, '/').replace(/~0/g, '~'));
      let at: { scene: string; name: string; what: string };
      if (top === 'rooms') at = { scene: `newroom.${id}`, name: `새 방 · ${(this.mine.rooms[id!] ?? this.start.rooms[id!])?.name ?? id}`, what: d.to === undefined ? '지움' : d.from === undefined ? '만듦' : '방 설정' };
      else if (top === 'looks') {
        const l = lookAt(id!);
        at = { scene: l.id, name: l.name, what: FIELD[a!] ?? a! };
      } else if (a === 'items') at = { scene: id!, name: `${label(id!)} — ${itemName(id!, b!)}`, what: FIELD[f!] ?? f! };
      else if (a === 'extras') at = { scene: id!, name: `${label(id!)} — ${itemName(id!, b!)}`, what: d.to === undefined ? '지움' : d.from === undefined ? '새 물건' : '고침' };
      else at = { scene: id!, name: `${label(id!)} — 배경`, what: FIELD[a!] ?? a! };
      const row = rows.get(at.name) ?? rows.set(at.name, { ...at, paths: [], set: new Set() }).get(at.name)!;
      row.paths.push(d.path);
      row.set.add(at.what);
    }
    return [...rows.values()].map(({ set, ...r }) => ({ ...r, what: [...set].join('·') }));
  }
}
