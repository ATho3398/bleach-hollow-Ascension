// 그림 편집본 (C.978, GDD 17-5): 담은 그림·배치를 이 브라우저(IndexedDB)에 저장한다. 수치·배치 편집본과 같은 되돌리기·반영을 쓴다.
import { applyPics, dropPic, picUrl, readPics, writePic, type PicEdit } from '../../config/patch/tryArt';
import type { Undo } from '../shared/undo';

export class ArtStore {
  readonly pics = new Map<string, PicEdit>();
  /** 방금 올린 그림 — 배포본이 새로 열릴 때까지 목록에 보인다 (stem → 주소) */
  readonly sent = new Map<string, string>();
  blocked = false;
  private urls = new Map<Uint8Array, string>();
  private subs = new Set<() => void>();

  constructor(private undo?: Undo) {}
  async load(): Promise<void> {
    try {
      for (const p of await readPics()) this.pics.set(p.stem, p);
    } catch {
      this.blocked = true;
    }
  }
  onChange(f: () => void): void { this.subs.add(f); }
  private put(stem: string, p: PicEdit | undefined): void {
    if (p) this.pics.set(stem, p);
    else this.pics.delete(stem);
    this.saving = this.saving
      .then(() => (p ? writePic(p) : dropPic(stem)))
      .then(() => { this.blocked = false; }, () => { this.blocked = true; for (const f of this.subs) f(); });
    for (const f of this.subs) f();
  }
  /** 저장이 끝났나 (해보기를 열기 전에 기다린다) */
  saving: Promise<unknown> = Promise.resolve();

  set(p: PicEdit, key = ''): void {
    const was = this.pics.get(p.stem);
    this.undo?.push(key, `${p.name} 그림`, () => this.put(p.stem, was));
    this.put(p.stem, p);
  }
  drop(stem: string): void {
    const was = this.pics.get(stem);
    if (!was) return;
    this.undo?.push('', `${was.name} 그림`, () => this.put(stem, was));
    this.put(stem, undefined);
  }
  /** 화면에 보일 주소 */
  url(p: PicEdit): string | null {
    if (!p.bytes) return null;
    return this.urls.get(p.bytes) ?? this.urls.set(p.bytes, picUrl(p)).get(p.bytes)!;
  }
  get list(): PicEdit[] { return [...this.pics.values()]; }
  /** 올리고 난 뒤. withPics=false 면 배치만 올라간 것 — 그림은 남는다 */
  published(done: readonly PicEdit[], withPics: boolean): void {
    applyPics(done.map((p) => (withPics ? p : { ...p, bytes: undefined, remove: false }))); // 배치값 표도 새 값으로
    for (const p of done) {
      if (withPics && p.bytes) this.sent.set(p.stem, this.url(p)!);
      if (withPics || (!p.bytes && !p.remove)) this.put(p.stem, undefined);
      else {
        const { place: _done, ...rest } = p;
        this.put(p.stem, rest);
      }
    }
  }
}
