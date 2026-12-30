// C.828 (GDD 17절): 그림 바꾸기 도구 — 목록(게임 데이터) · PNG 검사 · 커밋 계획 · GitHub API 흐름(가짜 fetch, 실제 커밋 없음)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { currentFile, matchItem, STUDIO_GROUPS, studioCatalog } from '../src/studio/catalog';
import { checkPng, fromBase64, hasTransparency, toBase64 } from '../src/studio/png';
import { historyOf, planRemove, planUpload, uploadChanges, stampOf, withIconEntry, withPlace, type RepoState } from '../src/studio/plan';
import { artStemOfSrc, isDefaultPlace, placedBox, svgPlaceTransform } from '../src/ui/bha/artPlace';
import { normRot } from '../src/studio/placeEditor';
import { Repo, RepoError, repoErrorText } from '../src/tools/shared/repo';
import { fakeGitHub } from './helpers/fakeGitHub';
import { FOOD_IDS } from '../src/engine/faction';
import { MATERIAL_IDS } from '../src/data/materials';
import { GEAR_LEGENDS } from '../src/data/gear';
import { itemArtKey } from '../src/ui/bha/itemArt';
import { engraveId } from '../src/engine/weapon';

const png = (name: string) => new Uint8Array(readFileSync(`public/art/${name}`));
const ICONS = readFileSync('src/data/art/iconImages.json', 'utf8');
const PLACES = readFileSync('src/data/art/artPlace.json', 'utf8');

describe('목록 = 게임 데이터에서 자동', () => {
  const cat = studioCatalog();
  it('분류 순서: 가방 소모품 하위 탭 → 장비 → 재료 → 블록 → 탑 층, 모든 분류에 물건이 있다', () => {
    expect(STUDIO_GROUPS.map(([g]) => g)).toEqual(['food', 'medicine', 'battle', 'sortie', 'engrave', 'etc', 'ticket', 'gear', 'material', 'block', 'tower']);
    for (const [g] of STUDIO_GROUPS) expect(cat.some((x) => x.group === g), g).toBe(true);
  });
  it('먹이·재료·전설 장비가 데이터 수만큼 (손으로 적은 목록 아님)', () => {
    expect(cat.filter((x) => x.group === 'food').length).toBe(FOOD_IDS.length);
    expect(cat.filter((x) => x.group === 'material').map((x) => x.id)).toEqual([...MATERIAL_IDS]);
    for (const l of GEAR_LEGENDS) if (l.kind !== 'weapon') expect(cat.find((x) => x.id === `gear-${l.id}`)?.iconId).toBe(`gear-${l.id}`);
  });
  it('그림 키는 게임 함수와 같다 — 그림 키·id 겹침 없음, 파일 이름은 소문자·숫자·하이픈', () => {
    expect(new Set(cat.map((x) => x.artKey)).size).toBe(cat.length);
    expect(new Set(cat.map((x) => x.id)).size).toBe(cat.length);
    for (const x of cat) expect(x.stem, x.id).toMatch(/^[a-z0-9-]+$/i);
    expect(cat.find((x) => x.id === 'food-basic')?.stem).toBe('food-basic');
    expect(cat.find((x) => x.id === 'heal-patch')?.stem).toBe('item-heal-patch');
    expect(cat.find((x) => x.id === 'gear-lg-kenseikan')?.stem).toBe('gear-lg-kenseikan');
    expect(cat.find((x) => x.id === 'gear-armor-spr')).toMatchObject({ name: '퀸시 제복', group: 'gear', iconId: 'gear-armor-spr', stem: 'gear-armor-spr' }); // C.821 그림
  });
  it('각인석은 효과마다·설계도는 한 장 (게임 itemArtKey 와 같은 묶음 키)', () => {
    expect(itemArtKey(engraveId('atk', 'epic', 2))).toBe('item.engrave-atk');
    expect(itemArtKey('bp:armor:def')).toBe('item.blueprint');
    expect(cat.find((x) => x.id === 'engrave-atk')?.artKey).toBe('item.engrave-atk');
    expect(cat.find((x) => x.id === 'blueprint')?.artKey).toBe('item.blueprint');
  });
  it('검색: 이름·id, 공백·대소문자 무시', () => {
    const it0 = { id: 'heal-patch', name: '소형 회복약', stem: 'item-heal-patch' };
    expect(matchItem(it0, '회복')).toBe(true);
    expect(matchItem(it0, 'HEAL')).toBe(true);
    expect(matchItem(it0, '소형회복')).toBe(true);
    expect(matchItem(it0, '고기')).toBe(false);
    expect(currentFile('pet-kon', ['pet-kon.webp', 'pet-kon.png'])).toBe('pet-kon.webp');
    expect(currentFile('x', [])).toBeNull();
  });
});

describe('PNG 검사 (받은 그대로 — 다시 도트화·크기 바꾸기 없음)', () => {
  it('크기·형식', () => {
    const c = checkPng(png('item-heal-patch.png'));
    expect(c).toMatchObject({ ok: true, width: 34, height: 32 });
    expect(checkPng(new Uint8Array([1, 2, 3]), 'a.jpg').errors[0]).toContain('PNG 파일이 아니다');
    const big = png('hogyoku-flame-calm.png'); // 1536×96
    expect(checkPng(big).errors.join()).toContain('16~256px');
  });
  it('투명', () => {
    expect(hasTransparency([0, 0, 0, 255, 1, 1, 1, 0])).toBe(true);
    expect(hasTransparency([0, 0, 0, 255])).toBe(false);
  });
  it('base64 왕복', () => {
    const b = png('icon-gold.png');
    expect(fromBase64(toBase64(b))).toEqual(b);
  });
});

const BYTES = png('item-heal-patch.png');
const up = (id: string, stem: string, iconId?: string) => ({ item: { id, name: id, stem, artKey: stem.replace('-', '.'), fallbackIcon: 'i-guard', iconId }, bytes: BYTES, width: 34, height: 32 });

describe('커밋 계획 (한 커밋 = 그림 + 아이콘 항목 + 원본 보관)', () => {
  const state: RepoState = { art: { 'item-heal-patch.png': 'old1', 'pet-kon.webp': 'old2' }, archive: {}, iconImages: ICONS };
  it('새 그림: 그림·보관 2곳, 처음 바꾸는 그림이면 지금 그림을 orig 로 보관', () => {
    const p = planUpload([up('heal-patch', 'item-heal-patch')], state, '20261210-120000');
    expect(p.message).toBe('art(studio): heal-patch 그림 교체');
    expect(p.changes.map((c) => c.path)).toEqual(['public/art/item-heal-patch.png', 'docs/design/user-art/studio/item-heal-patch-orig.png', 'docs/design/user-art/studio/item-heal-patch-20261210-120000.png']);
    expect(p.changes[1]).toEqual({ path: 'docs/design/user-art/studio/item-heal-patch-orig.png', sha: 'old1' });
  });
  it('webp 가 있으면 지운다 · 여러 장 = 한 커밋', () => {
    const p = planUpload([up('a', 'pet-kon'), up('b', 'item-new')], state, '20261210-120000');
    expect(p.message).toBe('art(studio): a 외 1개 그림 교체');
    expect(p.changes).toContainEqual({ path: 'public/art/pet-kon.webp', sha: null });
    expect(p.changes.filter((c) => c.path.includes('orig')).map((c) => c.path)).toEqual(['docs/design/user-art/studio/pet-kon-orig.webp']);
  });
  it('장비 = iconImages.json 항목(크기 = 긴 변, 대신 아이콘은 있던 값) — 다른 항목·모양 그대로', () => {
    const p = planUpload([up('gear-lg-ouken', 'gear-lg-ouken', 'gear-lg-ouken')], state, '20261210-120000');
    const t = p.changes.find((c) => c.path === 'src/data/art/iconImages.json') as { text: string };
    const j = JSON.parse(t.text);
    expect(j.icons['gear-lg-ouken']).toEqual({ art: 'gear.lg-ouken', size: 34, fallback: 'i-guard' });
    expect(Object.keys(j.icons).slice(0, -1)).toEqual(Object.keys(JSON.parse(ICONS).icons));
    expect(withIconEntry(ICONS, 'v2-coin', 'icon.gold', 24, 'x')).toBe(ICONS); // 같은 값이면 글도 같다
  });
  it('기록·되돌리기·지우기', () => {
    const archive = { 'gear-armor-orig.png': 's0', 'gear-armor-20261210-120000.png': 's1', 'gear-armor-20261211-090000.png': 's2', 'gear-armor-hp-20261210-120000.png': 'x' };
    const h = historyOf('gear-armor', archive);
    expect(h.map((e) => e.sha)).toEqual(['s2', 's1', 's0']); // 최신 먼저, orig 끝, 다른 그림(gear-armor-hp) 안 섞임
    expect(h[0]!.label).toBe('2026-12-11 09:00:00');
    const st: RepoState = { art: { 'gear-armor.png': 's2' }, archive, iconImages: ICONS };
    // 되돌리기 = 보관 그림을 다시 담는 것 (C.978) — 처음 그림(orig)은 다시 보관하지 않는다
    expect(uploadChanges([up('gear-armor', 'gear-armor')], st, '20261212-000000').map((c) => c.path)).toEqual(['public/art/gear-armor.png', 'docs/design/user-art/studio/gear-armor-20261212-000000.png']);
    expect(() => planRemove(up('gear-armor', 'gear-armor').item, st)).toThrow(/처음 그림/);
    expect(planRemove(up('x', 'item-x').item, { art: { 'item-x.png': 'q' }, archive: { 'item-x-20261210-120000.png': 'q' } }).changes).toEqual([{ path: 'public/art/item-x.png', sha: null }]);
    expect(stampOf(new Date(2026, 11, 10, 9, 5, 7))).toBe('20261210-090507');
  });
});

describe('GitHub 흐름 (가짜 fetch — 실제 커밋 없음)', () => {
  const start = { 'public/art/gear-armor.png': 'g0', 'src/data/art/iconImages.json': ICONS };
  const stateOf = async (g: Repo, head: string): Promise<RepoState> => ({ art: await g.dir('public/art', head), archive: await g.dir('docs/design/user-art/studio', head), iconImages: (await g.file('src/data/art/iconImages.json', head)).text });
  it('올리기: 한 커밋(git trees) · 그 사이 main 이 움직이면 새 main 으로 다시 짠다 · 배포 대기→진행→성공', async () => {
    const fake = fakeGitHub(start, { onPush: () => ({ 'other.txt': '남의 것' }), runs: [{ status: 'queued', conclusion: null }, { status: 'in_progress', conclusion: null }, { status: 'completed', conclusion: 'success' }] });
    const g = new Repo('TOKEN', fake.f);
    const c = (await g.commit(async (head) => planUpload([up('gear-armor', 'gear-armor', 'gear-armor')], await stateOf(g, head), '20261210-120000')))!;
    expect(c.url).toContain('/commit/');
    expect(fake.calls.filter((x) => x.method === 'PATCH')).toHaveLength(2); // 422 한 번 뒤 다시
    expect(fake.text('other.txt')).toBe('남의 것'); // 먼저 올라온 것을 덮지 않는다
    const tree = fake.commits[c.sha]!.entries;
    expect(tree.map((e) => e.path)).toEqual(['public/art/gear-armor.png', 'docs/design/user-art/studio/gear-armor-orig.png', 'docs/design/user-art/studio/gear-armor-20261210-120000.png', 'src/data/art/iconImages.json']);
    expect(tree[0]!.sha).toBe(tree[2]!.sha); // 같은 그림 = blob 하나
    expect(fake.text('docs/design/user-art/studio/gear-armor-orig.png')).toBe('g0');
    expect(fake.messages[c.sha]).toBe('art(studio): gear-armor 그림 교체');
    const seen = [];
    for (let i = 0; i < 3; i++) seen.push((await g.run(c.sha)).state);
    expect(seen).toEqual(['wait', 'run', 'ok']);
  });
  it('예전 그림으로: 보관한 그림을 읽어 다시 올리면 처음 바이트 그대로', async () => {
    const fake = fakeGitHub(start);
    const g = new Repo('TOKEN', fake.f);
    await g.commit(async (head) => planUpload([up('gear-armor', 'gear-armor', 'gear-armor')], await stateOf(g, head), '20261210-120000'));
    const h = historyOf('gear-armor', await g.dir('docs/design/user-art/studio'));
    expect(h.map((e) => e.stamp)).toEqual(['20261210-120000', 'orig']);
    const bytes = await g.blob(h[1]!.sha);
    await g.commit(async (head) => planUpload([{ ...up('gear-armor', 'gear-armor', 'gear-armor'), bytes }], await stateOf(g, head), '20261211-120000'));
    expect(fake.text('public/art/gear-armor.png')).toBe('g0');
    expect(fake.sha('public/art/gear-armor.png')).toBe(h[1]!.sha);
  });
  it('오류 문구', () => {
    expect(repoErrorText(new RepoError(401, ''), 'k')).toContain('열쇠');
    expect(repoErrorText(new RepoError(403, ''), 'k')).toContain('Contents');
    expect(repoErrorText(new RepoError(422, ''), 'k')).toContain('다시');
  });
});

describe('배치값 (배율·각도·위치 — 그림 파일은 그대로, artPlace.json)', () => {
  const o = { x: 2, y: 4, w: 30, h: 26 };
  it('기본값(1·0·0·0) = 자동 맞춤과 같은 자리 (pixelFit 아래 맞춤 · fitArt 가운데)', () => {
    // pixelFit 자동: z=3, left = (132 - 30*3)/2 - 2*3 = 15, top = 96 - 26*3 - 4*3 = 6
    expect(placedBox(132, 96, o, 34, 32, 3, { scale: 1, rot: 0, x: 0, y: 0 }, 'bottom')).toMatchObject({ z: 3, w: 102, h: 96, left: 15, top: 6 });
    expect(placedBox(100, 100, o, 34, 32, 2, { scale: 1, rot: 0, x: 0, y: 0 })).toMatchObject({ left: Math.round((100 - 60) / 2 - 4), top: Math.round((100 - 52) / 2 - 8) });
  });
  it('배율 = 자동 배율 × scale (정수 맞춤 켜면 반올림) · 위치 = 칸 비율 · 회전 중심 = 보이는 상자 가운데', () => {
    expect(placedBox(132, 96, o, 34, 32, 3, { scale: 1.4, rot: 0, x: 0, y: 0, snap: true }, 'bottom').z).toBe(4);
    expect(placedBox(132, 96, o, 34, 32, 3, { scale: 1.4, rot: 0, x: 0, y: 0, snap: false }, 'bottom').z).toBeCloseTo(4.2);
    const a = placedBox(132, 96, o, 34, 32, 3, { scale: 1, rot: 90, x: 0.1, y: -0.1 }, 'bottom');
    const b = placedBox(132, 96, o, 34, 32, 3, { scale: 1, rot: 90, x: 0, y: 0 }, 'bottom');
    expect([a.left - b.left, a.top - b.top]).toEqual([13, -10]); // 132×0.1 · 96×-0.1
    expect([a.originX, a.originY, a.rot]).toEqual([(2 + 15) * 3, (4 + 13) * 3, 90]);
    expect(svgPlaceTransform(24, { scale: 2, rot: 90, x: 0.5, y: 0 })).toBe('translate(12 0) rotate(90 12 12) translate(12 12) scale(2) translate(-12 -12)');
  });
  it('주소 → 파일 이름 · 기본값 판단 · 각도 접기', () => {
    expect(artStemOfSrc('./art/item-heal-patch.png?v=3')).toBe('item-heal-patch');
    expect(artStemOfSrc('https://x/bleach/art/gear-armor.webp')).toBe('gear-armor');
    expect(artStemOfSrc('blob:https://x/123')).toBeNull();
    expect(isDefaultPlace({ scale: 1, rot: 0, x: 0, y: 0 })).toBe(true);
    expect(isDefaultPlace({ scale: 1, rot: 0, x: 0, y: 0, snap: false })).toBe(false);
    expect([normRot(270), normRot(-190), normRot(180), normRot(90)]).toEqual([-90, 170, -180, 90]);
  });
  it('저장: 값이면 넣고 기본값이면 지운다 — 그림 없이 배치만 = 한 커밋 artPlace.json 만', () => {
    const t = withPlace(PLACES, 'item-heal-patch', { scale: 1.25, rot: 90, x: 0.1234, y: 0, snap: true });
    expect(JSON.parse(t).place['item-heal-patch']).toEqual({ scale: 1.25, rot: 90, x: 0.123, y: 0 });
    expect(withPlace(t, 'item-heal-patch', null)).toBe(PLACES);
    const st: RepoState = { art: {}, archive: {}, artPlace: PLACES };
    const p = planUpload([{ item: { id: 'heal-patch', name: '소형 회복약', stem: 'item-heal-patch', artKey: 'item.heal-patch', fallbackIcon: 'i-heal' }, width: 0, height: 0, place: { scale: 2, rot: 0, x: 0, y: 0 } }], st, '20261211-100000');
    expect(p.message).toBe('art(studio): 소형 회복약 그림 배치 조정');
    expect(p.changes.map((c) => c.path)).toEqual(['src/data/art/artPlace.json']);
    expect(() => planUpload([{ item: { id: 'a', name: 'a', stem: 'item-a', artKey: 'item.a', fallbackIcon: 'i' }, width: 0, height: 0, place: null }], st, 'x')).toThrow('바뀐 것이 없다');
  });
  it('게임: 그림 칸 함수가 배치값을 단다 (가방·보상·상점·방 줄·장비 칸·SVG 아이콘)', () => {
    const src = (f: string) => readFileSync(`src/ui/${f}`, 'utf8');
    expect(src('bha/lootGrid.ts').match(/return tagPlace\(img\)/g)?.length).toBe(3); // 먹이·소모품·기타 물건
    expect(src('bha/itemUi.ts')).toContain('tagPlace(img); // 그림 배치값');
    expect(src('bha/itemUi.ts').match(/readPlace\(img\)/g)?.length).toBe(2); // pixelFit · fitArt
    expect(src('bha/dock.ts').match(/tagPlace\(art\)/g)?.length).toBe(2);
    expect(src('bha/dom.ts')).toContain('svgPlaceTransform(pic.size, pl)');
  });
});
