// 올릴 묶음 만들기 (C.978, GDD 17-5): 수치·문구(patch.json) + 배치(layout.json) + 그림(public/art·보관·그림 배치)을 한 커밋 계획으로. 저장소 읽기만 하고 쓰지는 않는다.
import { printPatch, patchHash, PATCH_PATH, textHash, type PatchDoc } from '../../config/patch/core';
import type { PicEdit } from '../../config/patch/tryArt';
import { artStem } from '../../data/art/files';
import { ARCHIVE_DIR, ART_DIR, ART_PLACE_PATH, ICON_IMAGES_PATH, uploadChanges, withPlace, type CommitPlan, type RepoState, type TreeChange, type Upload } from '../../studio/plan';
import type { LayoutDraft } from '../../ui/bha/layoutDraft';
import { LAYOUT_PATH, parseLayout, printLayout, sameLayout } from '../../ui/bha/layoutFile';
import { parsePatch } from '../../config/patch/core';
import type { ToolCtx } from '../ctx';
import { RepoError, type Repo } from '../shared/repo';

/** 배치 파일 (아직 없으면 빈 것 — 이 툴이 처음 배포되기 전) */
export async function layoutAt(repo: Repo, ref?: string): Promise<LayoutDraft> {
  try {
    return parseLayout((await repo.file(LAYOUT_PATH, ref)).text);
  } catch (e) {
    if (e instanceof RepoError && e.status === 404) return parseLayout({ format: 1, values: {} });
    throw e;
  }
}

export const toUpload = (p: PicEdit): Upload => ({
  item: { id: p.id, name: p.name, stem: p.stem, artKey: p.artKey, fallbackIcon: p.fallbackIcon, ...(p.iconId ? { iconId: p.iconId } : {}) },
  width: p.width, height: p.height, ext: p.ext, ...(p.bytes ? { bytes: p.bytes } : {}), ...(p.remove ? { remove: true } : {}), ...(p.place !== undefined ? { place: p.place } : {}),
});

/** 배치 화면에 올린 그림(data URL) → 올릴 파일. png·webp 가 아니면 webp 로 바꾼다 */
export async function layoutUploads(pics: ReadonlyMap<string, string>): Promise<Upload[]> {
  const out: Upload[] = [];
  for (const [key, url] of pics) {
    const ok = /^data:image\/(png|webp);base64,/.exec(url);
    const [ext, src] = ok ? [ok[1] as 'png' | 'webp', url] : ['webp' as const, await toWebp(url)];
    const raw = atob(src.slice(src.indexOf(',') + 1));
    const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
    out.push({ item: { id: key, name: key, stem: artStem(key), artKey: key, fallbackIcon: '' }, bytes, ext, width: 0, height: 0 });
  }
  return out;
}
async function toWebp(url: string): Promise<string> {
  const img = new Image();
  img.src = url;
  await img.decode();
  const cv = document.createElement('canvas');
  cv.width = img.naturalWidth;
  cv.height = img.naturalHeight;
  cv.getContext('2d')!.drawImage(img, 0, 0);
  const out = cv.toDataURL('image/webp', 0.92);
  if (!out.startsWith('data:image/webp')) throw new Error('이 브라우저에서는 이 그림을 바꿔 올릴 수 없습니다. PNG 로 다시 올려 주세요.');
  return out;
}

export interface Bundle { patch: PatchDoc; layout: LayoutDraft; uploads: Upload[]; message: string; stamp: string }
export const CLASH = Symbol('clash');

/** head 위에 얹을 커밋 계획. 점검한 뒤 누가 먼저 올렸으면 CLASH */
export async function planBundle(repo: Repo, head: string, b: Bundle, from: { patch: PatchDoc; layout: LayoutDraft }): Promise<CommitPlan | typeof CLASH | null> {
  const patch = parsePatch((await repo.file(PATCH_PATH, head)).text);
  const layout = await layoutAt(repo, head);
  if (patchHash(patch) !== patchHash(from.patch) || !sameLayout(layout, from.layout)) return CLASH;
  const changes: TreeChange[] = [];
  if (patchHash(patch) !== patchHash(b.patch)) changes.push({ path: PATCH_PATH, text: printPatch(b.patch) });
  if (!sameLayout(layout, b.layout)) changes.push({ path: LAYOUT_PATH, text: printLayout(b.layout) });
  if (b.uploads.length) {
    const files = b.uploads.some((u) => u.bytes || u.remove);
    const state: RepoState = {
      art: files ? await repo.dir(ART_DIR, head) : {},
      archive: files ? await repo.dir(ARCHIVE_DIR, head) : {},
      ...(b.uploads.some((u) => u.bytes && u.item.iconId) ? { iconImages: (await repo.file(ICON_IMAGES_PATH, head)).text } : {}),
      ...(b.uploads.some((u) => u.place !== undefined) ? { artPlace: (await repo.file(ART_PLACE_PATH, head)).text } : {}),
    };
    changes.push(...uploadChanges(b.uploads, state, b.stamp));
  }
  return changes.length ? { message: b.message, changes } : null;
}

/** 열쇠 없이 붙여 넣을 글자 파일 */
export interface TextFile { path: string; name: string; text: string; mark: string }
/** JSON 내용 표지 (vite.config.ts jsonHash 와 같은 셈) */
export const jsonMark = (text: string): string => textHash(JSON.stringify(JSON.parse(text)));

export async function textFiles(ctx: ToolCtx, repo: Repo): Promise<TextFile[]> {
  const out: TextFile[] = [];
  const add = (path: string, name: string, text: string): void => void out.push({ path, name, text, mark: jsonMark(text) });
  if (ctx.draft.diff().length) add(PATCH_PATH, '수치·문구', printPatch(ctx.draft.mine));
  const form = ctx.layout.form(false);
  if (!sameLayout(form, ctx.layout.start)) add(LAYOUT_PATH, 'UI 배치', printLayout(form));
  const spots = placeOnly(ctx.art.list);
  if (spots.length) {
    const now = (await repo.file(ART_PLACE_PATH)).text;
    const next = spots.reduce((t, p) => withPlace(t, p.stem, p.place!), now);
    if (jsonMark(now) !== jsonMark(next)) add(ART_PLACE_PATH, '그림 크기·위치', next);
  }
  return out;
}
/** 그림 파일은 그대로 두고 크기·위치만 바꾼 것 — 글자라서 열쇠 없이도 된다 */
export const placeOnly = (pics: readonly PicEdit[]): PicEdit[] => pics.filter((p) => !p.bytes && !p.remove && p.place !== undefined);
/** 열쇠가 있어야 올라가는 그림 수 */
export const picsNeedKey = (ctx: Pick<ToolCtx, 'art' | 'layout'>): number => ctx.art.list.filter((p) => p.bytes || p.remove).length + ctx.layout.pics.size;
