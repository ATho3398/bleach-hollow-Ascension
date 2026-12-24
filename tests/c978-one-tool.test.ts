// C.978 (GDD 17-5): 툴 하나로 합치기 — 배치 파일 · 옛 편집본 이어받기 · 수치+배치+그림 한 커밋 · 열쇠 없는 길 · 되돌리기 · 옛 주소 (GitHub 는 가짜 응답)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { emptyPatch, parsePatch, printPatch, PATCH_PATH, type PatchDoc } from '../src/config/patch/core';
import { clearRuntimeArt, setRuntimeArt } from '../src/data/art/manifest';
import { towerFloorArt, towerFloorKey } from '../src/data/art/towerArt';
import { FACTIONS } from '../src/data/factions';
import { roomOf, type FactionConfig } from '../src/engine/faction';
import { ART_PLACE_PATH, ICON_IMAGES_PATH } from '../src/studio/plan';
import { CLASH, jsonMark, layoutUploads, planBundle } from '../src/tools/publish/bundle';
import { LayoutStore } from '../src/tools/layout/store';
import { isLive } from '../src/tools/shared/live';
import { Repo } from '../src/tools/shared/repo';
import { Undo } from '../src/tools/shared/undo';
import type { Store } from '../src/tools/values/draft';
import { addExtra, applyDraft, bgArtKey, editItem, emptyDraft, extraArtKey, LAYOUT_STORE_KEY, type LayoutDraft } from '../src/ui/bha/layoutDraft';
import { LAYOUT_PATH, layoutErrors, mergeLayout, parseLayout, printLayout, publishForm, sameLayout } from '../src/ui/bha/layoutFile';
import { fakeGitHub } from './helpers/fakeGitHub';

const PIC = 'data:image/png;base64,AAAA';
const F = FACTIONS[0]!.id;
const ROOM = `room.${F}`;
const mem = (init: Record<string, string> = {}): Store & { all: Record<string, string> } => {
  const all = { ...init };
  return { all, getItem: (k) => all[k] ?? null, setItem: (k, v) => void (all[k] = v), removeItem: (k) => void delete all[k] };
};
const moved = (x: number): LayoutDraft => {
  const d = emptyDraft();
  editItem(d, ROOM, 'book', { x });
  return d;
};

describe('배치 파일', () => {
  it('저장소의 파일은 읽히고 막을 것이 없다', () => expect(layoutErrors(parseLayout(readFileSync(LAYOUT_PATH, 'utf8')), FACTIONS)).toEqual([]));
  it('쓰고 읽으면 그대로 · 게임에 얹으면 그 자리', () => {
    const d = moved(33);
    addExtra(d, ROOM, '우물', 'i-special');
    const back = parseLayout(printLayout(d));
    expect(sameLayout(back, d)).toBe(true);
    const fs = FACTIONS.map((f) => structuredClone(f) as FactionConfig);
    applyDraft(back, fs);
    expect(roomOf(fs[0]!).layout.book.x).toBe(33);
    expect(roomOf(fs[1]!).layout.book).toEqual(roomOf(FACTIONS[1]!).layout.book);
    clearRuntimeArt();
  });
  it('그림 글자는 파일에 안 들어가고 그림 키만 남는다 · 그림을 못 올리는 길이면 글자만', () => {
    const d = moved(33);
    d.scenes[ROOM]!.bg = PIC;
    addExtra(d, ROOM, '우물', 'i-special').art = PIC;
    d.looks['prop.book'] = { art: PIC };
    const all = publishForm(d, emptyDraft(), true);
    expect(printLayout(all)).not.toContain('data:');
    expect(all.scenes[ROOM]!.bgArt).toBe(bgArtKey(ROOM));
    expect(all.scenes[ROOM]!.extras[0]!.art).toBe(extraArtKey(ROOM, 'new-1'));
    const text = publishForm(d, emptyDraft(), false);
    expect(text.scenes[ROOM]!.bgArt).toBeUndefined();
    expect(text.scenes[ROOM]!.extras[0]!.art).toBeUndefined();
    expect(text.scenes[ROOM]!.items.book!.x).toBe(33);
  });
  it('합치기: 다른 칸은 둘 다, 같은 칸은 묻는다', () => {
    const theirs = emptyDraft();
    editItem(theirs, ROOM, 'chest', { x: 11 });
    const a = mergeLayout(emptyDraft(), moved(33), theirs);
    expect(a.conflicts).toEqual([]);
    expect(a.doc.scenes[ROOM]!.items).toMatchObject({ book: { x: 33 }, chest: { x: 11 } });
    expect(mergeLayout(emptyDraft(), moved(33), moved(44)).conflicts).toHaveLength(1);
  });
  it('없는 장면·물건, 화면 밖 숫자는 막는다', () => {
    const d = emptyDraft();
    d.scenes[ROOM] = { items: { book: { x: 300 } }, extras: [] };
    editItem(d, ROOM, '없음', { x: 1 });
    editItem(d, 'room.없음', 'book', { x: 1 });
    const bad = layoutErrors(d, FACTIONS).join('\n');
    expect(bad).toMatch(/가로 자리/);
    expect(bad).toMatch(/없는 물건/);
    expect(bad).toMatch(/없는 장면/);
  });
});

describe('편집본', () => {
  it('옛 배치 도구 저장본을 이어받는다 (그림 포함, 지금 게임과 같은 칸은 뺀다)', () => {
    const old = moved(33);
    old.scenes[ROOM]!.items.chest = { x: roomOf(FACTIONS[0]!).layout.chest.x };
    old.looks['prop.book'] = { art: PIC };
    const store = mem({ [LAYOUT_STORE_KEY]: JSON.stringify({ ...old, preview: true }) });
    const s = new LayoutStore(FACTIONS, emptyDraft(), store);
    expect(s.legacy).toBe(true);
    expect(s.mine.scenes[ROOM]!.items).toMatchObject({ book: { x: 33 } });
    expect(s.mine.scenes[ROOM]!.items.chest?.x).toBeUndefined();
    expect(s.pics.get('prop.book')).toBe(PIC);
    expect(s.changes().length).toBeGreaterThan(0);
    // 다시 열어도 그대로
    s.set(s.mine);
    const again = new LayoutStore(FACTIONS, emptyDraft(), store);
    expect(sameLayout(again.mine, s.mine)).toBe(true);
    expect(again.legacy).toBe(true);
  });
  it('저장이 막히면 알린다 · 고친 것은 화면에 남는다', () => {
    const s = new LayoutStore(FACTIONS, emptyDraft(), { getItem: () => null, removeItem: () => undefined, setItem: () => { throw new Error('quota'); } });
    expect(s.set(moved(33))).toBe(false);
    expect(s.blocked).toBe(true);
    expect(s.dirty).toBe(true);
  });
  it('이름은 수치·문구 쪽 칸으로 옮긴다', () => {
    const d = emptyDraft();
    editItem(d, ROOM, 'book', { x: 33, name: '새 책장' });
    const s = new LayoutStore(FACTIONS, emptyDraft(), mem({ [LAYOUT_STORE_KEY]: JSON.stringify(d) }));
    expect(s.takeNames(() => true)).toEqual([{ path: `data/factions/${F}#room/props/book`, name: '새 책장' }]);
    expect(s.mine.scenes[ROOM]!.items.book).toEqual({ x: 33 });
    expect(s.takeNames(() => true)).toEqual([]);
  });
  it('되돌리기는 맨 뒤 것부터, 같은 칸을 이어 고치면 한 번', () => {
    const u = new Undo();
    const s = new LayoutStore(FACTIONS, emptyDraft(), mem(), u);
    s.set(moved(33));
    s.set(moved(44));
    u.undo();
    expect(s.mine.scenes[ROOM]!.items.book!.x).toBe(33);
    u.undo();
    expect(s.dirty).toBe(false);
    expect(u.undo()).toBeNull();
    const log: string[] = [];
    u.push('a', 'a', () => log.push('첫'));
    u.push('a', 'a', () => log.push('둘'));
    u.undo();
    expect(log).toEqual(['첫']);
  });
  it('그림을 못 올리는 길로 반영하면 그림 편집만 남는다', () => {
    const s = new LayoutStore(FACTIONS, emptyDraft(), mem());
    const d = moved(33);
    d.looks['prop.book'] = { art: PIC };
    s.set(d);
    s.published(s.form(false), false);
    expect(s.dirty).toBe(true);
    expect(s.pics.size).toBe(1);
    expect(sameLayout(s.form(false), s.start)).toBe(true);
    s.published(s.form(true), true);
    expect(s.dirty).toBe(false);
  });
});

describe('한 커밋으로 반영 (가짜 응답 — 실제 커밋 없음)', () => {
  const KEY = 'github_pat_TESTONLY1234567890';
  const files = () => ({
    [PATCH_PATH]: printPatch(emptyPatch()), [LAYOUT_PATH]: printLayout(emptyDraft()), 'public/art/item-calm.png': '옛 그림',
    [ICON_IMAGES_PATH]: readFileSync(ICON_IMAGES_PATH, 'utf8'), [ART_PLACE_PATH]: readFileSync(ART_PLACE_PATH, 'utf8'),
  });
  const patch: PatchDoc = { format: 1, values: { 'balance/x#a': { v: 2, base: 1 } } };
  const bundle = async () => {
    const d = moved(33);
    d.scenes[ROOM]!.bg = PIC;
    return {
      patch, layout: publishForm(d, emptyDraft(), true), stamp: '20261224-090000', message: 'patch(툴): 시험 3개 조정',
      uploads: [...(await layoutUploads(new Map([[bgArtKey(ROOM), PIC]]))), { item: { id: 'calm', name: '진정제', stem: 'item-calm', artKey: 'item.calm', fallbackIcon: 'i' }, bytes: new Uint8Array([1, 2, 3]), width: 64, height: 64, place: { scale: 2, rot: 0, x: 0, y: 0 } }],
    };
  };
  const from = { patch: emptyPatch(), layout: emptyDraft() };
  it('수치·배치·그림·그림 배치가 커밋 하나에, 보관 그림까지', async () => {
    const g = fakeGitHub(files());
    const repo = new Repo(KEY, g.f);
    const b = await bundle();
    const r = (await repo.commit(async (head) => { const p = await planBundle(repo, head, b, from); return p === CLASH ? null : p; }))!;
    expect(Object.keys(g.commits)).toHaveLength(1);
    expect(parsePatch(g.text(PATCH_PATH)!)).toEqual(patch);
    expect(parseLayout(g.text(LAYOUT_PATH)!).scenes[ROOM]!.items.book!.x).toBe(33);
    const bg = `public/art/${bgArtKey(ROOM).replace(/\./g, '-')}.png`;
    expect(g.commits[r.sha]!.entries.map((e) => e.path)).toEqual(expect.arrayContaining([PATCH_PATH, LAYOUT_PATH, bg, 'public/art/item-calm.png', 'docs/design/user-art/studio/item-calm-orig.png', ART_PLACE_PATH]));
    expect((JSON.parse(g.text(ART_PLACE_PATH)!) as { place: Record<string, { scale: number }> }).place['item-calm']!.scale).toBe(2);
    expect(g.calls.every((c) => c.url.startsWith('https://api.github.com/') && !c.url.includes(KEY) && !(c.body ?? '').includes(KEY))).toBe(true);
  });
  it('점검한 뒤 누가 먼저 올렸으면 덮지 않고 멈춘다', async () => {
    const g = fakeGitHub(files(), { onPush: () => ({ [LAYOUT_PATH]: printLayout(moved(77)) }) });
    const repo = new Repo(KEY, g.f);
    const b = await bundle();
    let clash = false;
    const r = await repo.commit(async (head) => { const p = await planBundle(repo, head, b, from); clash = p === CLASH; return p === CLASH ? null : p; });
    expect([r, clash]).toEqual([null, true]);
    expect(parseLayout(g.text(LAYOUT_PATH)!).scenes[ROOM]!.items.book!.x).toBe(77);
  });
  it('완료 판정: 표지와 그림이 모두 배포본에 있어야', async () => {
    const mark = jsonMark(printLayout(moved(33)));
    const pic = new Uint8Array([1, 2, 3]);
    const site = (layout: string, art: Uint8Array | null) => async (u: string) => (u.includes('version.json') ? new Response(JSON.stringify({ layout })) : art ? new Response(art as BodyInit) : new Response('', { status: 404 }));
    const want = { marks: { layout: mark }, pics: [{ file: 'a.png', bytes: pic }] };
    const at = 'https://x.test/';
    expect(await isLive(want, at, site(mark, pic))).toBe(true);
    expect(await isLive(want, at, site('옛', pic))).toBe(false);
    expect(await isLive(want, at, site(mark, new Uint8Array([1, 2, 4])))).toBe(false);
    expect(await isLive(want, at, site(mark, null))).toBe(false);
    expect(await isLive({ marks: {}, pics: [{ file: 'a.png', bytes: null }] }, at, site('', null))).toBe(true);
  });
});

describe('게임 쪽', () => {
  it('해보기 그림은 탑 층에도 보인다', () => {
    setRuntimeArt(towerFloorKey(3), 'blob:x#/art/tower-floor-03.png');
    expect(towerFloorArt(3)).toContain('blob:x');
    clearRuntimeArt();
    expect(towerFloorArt(3)).toMatch(/art\/tower-floor-03/);
  });
  it('평소 게임은 툴 저장본을 읽지 않는다 (해보기 탭만) · 옛 주소는 새 툴로', () => {
    const boot = readFileSync('src/ui/bha/layoutBoot.ts', 'utf8');
    expect(boot).toContain('trying && localStorage.getItem(LAYOUT_STORE_KEY)');
    expect(boot.indexOf('if (!trying) return;')).toBeLessThan(boot.indexOf('m.readPics()'));
    expect(readFileSync('public/art-studio/index.html', 'utf8')).toContain('url=../tools/#art');
    expect(readFileSync('public/tools/patch/index.html', 'utf8')).toContain('url=../"');
  });
});
