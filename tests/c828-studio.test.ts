// C.828 (GDD 17절): 그림 바꾸기 도구 — 목록(게임 데이터) · PNG 검사 · 커밋 계획 · GitHub API 흐름(가짜 fetch, 실제 커밋 없음)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { currentFile, matchItem, STUDIO_GROUPS, studioCatalog } from '../src/studio/catalog';
import { checkPng, fromBase64, hasTransparency, toBase64 } from '../src/studio/png';
import { historyOf, planRemove, planRevert, planUpload, stampOf, withIconEntry, withPlace, type RepoState } from '../src/studio/plan';
import { artStemOfSrc, isDefaultPlace, placedBox, svgPlaceTransform } from '../src/ui/bha/artPlace';
import { normRot } from '../src/studio/placeEditor';
import { explainError, GitHubError, runLabel, StudioGitHub, type Fetch } from '../src/studio/github';
import { FOOD_IDS } from '../src/engine/faction';
import { MATERIAL_IDS } from '../src/data/materials';
import { GEAR_LEGENDS } from '../src/data/gear';
import { itemArtKey } from '../src/ui/bha/itemArt';
import { engraveId } from '../src/engine/weapon';

const png = (name: string) => new Uint8Array(readFileSync(`public/art/${name}`));
const ICONS = readFileSync('src/data/art/iconImages.json', 'utf8');
/** 기본 사신복 그림의 지금 칸 수 (C.851: 64 → 48 — 숫자를 박지 않고 설정에서 읽는다) */
const ARMOR_SIZE = (JSON.parse(ICONS) as { icons: Record<string, { size: number }> }).icons['gear-armor']!.size;
const PLACES = readFileSync('src/data/art/artPlace.json', 'utf8');

describe('목록 = 게임 데이터에서 자동', () => {
  const cat = studioCatalog();
  it('분류 순서: 가방 소모품 하위 탭 → 장비 → 재료 → 탑 층, 모든 분류에 물건이 있다', () => {
    expect(STUDIO_GROUPS.map(([g]) => g)).toEqual(['food', 'medicine', 'battle', 'sortie', 'engrave', 'etc', 'ticket', 'gear', 'material', 'tower']);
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
    const r = planRevert(up('gear-armor', 'gear-armor', 'gear-armor').item, h[2]!, st, ARMOR_SIZE);
    expect(r.message).toBe('art(studio): gear-armor 그림 되돌리기');
    expect(r.changes).toEqual([{ path: 'public/art/gear-armor.png', sha: 's0' }]); // 크기 같으면 아이콘 항목 안 바뀜
    expect(() => planRemove(up('gear-armor', 'gear-armor').item, st)).toThrow(/원래 그림/);
    expect(planRemove(up('x', 'item-x').item, { art: { 'item-x.png': 'q' }, archive: { 'item-x-20261210-120000.png': 'q' } }).changes).toEqual([{ path: 'public/art/item-x.png', sha: null }]);
    expect(stampOf(new Date(2026, 11, 10, 9, 5, 7))).toBe('20261210-090507');
  });
});

/** 가짜 GitHub (메모리 저장소) — 요청 기록, 첫 ref 갱신은 422(그 사이 다른 커밋) */
function fakeGitHub() {
  const calls: string[] = [];
  let head = 'c0';
  let n = 0;
  const art: Record<string, string> = { 'item-heal-patch.png': 'old1', 'gear-armor.png': 'g0' };
  const archive: Record<string, string> = {};
  const blobs: Record<string, string> = {};
  let rejectOnce = true;
  let runPolls = 0;
  const trees: Record<string, { path: string; sha: string | null }[]> = {};
  const commits: Record<string, { tree: string; message: string }> = {};
  const res = (status: number, body: unknown) => ({ ok: status < 300, status, json: async () => body });
  const f: Fetch = async (url, init) => {
    const m = init?.method ?? 'GET';
    const path = url.replace('https://api.github.com/repos/atho3398/bleach-hollow-Ascension', '');
    calls.push(`${m} ${path.split('?')[0]}`);
    expect(init?.headers?.Authorization).toBe('Bearer TOKEN');
    const body = init?.body ? JSON.parse(init.body) : null;
    if (m === 'GET' && path === '') return res(200, { permissions: { push: true } });
    if (m === 'GET' && path === '/git/ref/heads/main') return res(200, { object: { sha: head } });
    if (m === 'GET' && path.startsWith('/git/commits/')) return res(200, { tree: { sha: `t-${path.split('/').pop()}` } });
    if (m === 'GET' && path.startsWith('/contents/public/art?')) return res(200, Object.entries(art).map(([name, sha]) => ({ name, sha, type: 'file' })));
    if (m === 'GET' && path.startsWith('/contents/docs/design/user-art/studio?')) return Object.keys(archive).length ? res(200, Object.entries(archive).map(([name, sha]) => ({ name, sha, type: 'file' }))) : res(404, { message: 'Not Found' });
    if (m === 'GET' && path.startsWith('/contents/src/data/art/iconImages.json?')) return res(200, { content: Buffer.from(ICONS).toString('base64') });
    if (m === 'GET' && path.startsWith('/contents/src/data/art/artPlace.json?')) return res(200, { content: Buffer.from(PLACES).toString('base64') });
    if (m === 'POST' && path === '/git/blobs') { const sha = `b${++n}`; blobs[sha] = body.content; return res(201, { sha }); }
    if (m === 'GET' && path.startsWith('/git/blobs/')) return res(200, { content: blobs[path.split('/').pop()!] ?? toBase64(BYTES) });
    if (m === 'POST' && path === '/git/trees') { const sha = `tr${++n}`; trees[sha] = body.tree; expect(body.base_tree).toMatch(/^t-c/); return res(201, { sha }); }
    if (m === 'POST' && path === '/git/commits') { const sha = `c${++n}`; commits[sha] = { tree: body.tree, message: body.message }; expect(body.parents).toEqual([head]); return res(201, { sha, html_url: `https://github.com/x/commit/${sha}` }); }
    if (m === 'PATCH' && path === '/git/refs/heads/main') {
      expect(body.force).toBe(false);
      if (rejectOnce) { rejectOnce = false; head = 'c-other'; return res(422, { message: 'Update is not a fast forward' }); }
      head = body.sha;
      for (const e of trees[commits[body.sha]!.tree]!) {
        const [dir, name] = [e.path.slice(0, e.path.lastIndexOf('/')), e.path.slice(e.path.lastIndexOf('/') + 1)];
        const box = dir === 'public/art' ? art : dir === 'docs/design/user-art/studio' ? archive : null;
        if (box) { if (e.sha === null) delete box[name]; else box[name] = e.sha; }
      }
      return res(200, { object: { sha: body.sha } });
    }
    if (m === 'GET' && path.startsWith('/actions/runs?')) {
      runPolls++;
      const r = runPolls === 1 ? [] : runPolls === 2 ? [{ status: 'queued', conclusion: null, html_url: 'u', event: 'push' }] : runPolls === 3 ? [{ status: 'in_progress', conclusion: null, html_url: 'u', event: 'push' }] : [{ status: 'completed', conclusion: 'success', html_url: 'u', event: 'push' }];
      return res(200, { workflow_runs: r });
    }
    return res(404, { message: `unknown ${m} ${path}` });
  };
  return { f, calls, art, archive, commits, trees };
}

describe('GitHub 흐름 (가짜 fetch — 실제 커밋 없음)', () => {
  it('올리기: 한 커밋(git trees) · 그 사이 main 이 움직이면 새 main 으로 다시 짠다 · Actions 대기→진행→성공', async () => {
    const fake = fakeGitHub();
    const g = new StudioGitHub('TOKEN', fake.f);
    expect(await g.check()).toEqual({ canPush: true });
    const c = await g.commit((s) => planUpload([up('gear-armor', 'gear-armor', 'gear-armor')], s, '20261210-120000'), true);
    expect(c.url).toContain('/commit/');
    expect(fake.calls.filter((x) => x === 'PATCH /git/refs/heads/main')).toHaveLength(2); // 422 한 번 뒤 다시
    const tree = fake.trees[fake.commits[c.sha]!.tree]!;
    expect(tree.map((e) => e.path)).toEqual(['public/art/gear-armor.png', 'docs/design/user-art/studio/gear-armor-orig.png', 'docs/design/user-art/studio/gear-armor-20261210-120000.png', 'src/data/art/iconImages.json']);
    expect(tree[0]!.sha).toBe(tree[2]!.sha); // 같은 그림 = blob 하나
    expect(tree[1]!.sha).toBe('g0'); // 옛 그림은 올리지 않고 가리킨다
    expect(fake.commits[c.sha]!.message).toBe('art(studio): gear-armor 그림 교체');
    expect(fake.archive).toMatchObject({ 'gear-armor-orig.png': 'g0' });
    const seen = [];
    for (let i = 0; i < 4; i++) seen.push(runLabel(await g.runOf(c.sha)).tone);
    expect(seen).toEqual(['wait', 'wait', 'run', 'ok']);
    expect(runLabel({ status: 'completed', conclusion: 'success', url: null }).text).toBe('게임에 반영됨 (새로고침하면 보임)');
    expect(runLabel({ status: 'completed', conclusion: 'failure', url: 'u' }).tone).toBe('fail');
  });
  it('되돌리기: 보관 그림을 다시 올리지 않고 그 blob 을 가리킨다', async () => {
    const fake = fakeGitHub();
    const g = new StudioGitHub('TOKEN', fake.f);
    await g.commit((s) => planUpload([up('gear-armor', 'gear-armor', 'gear-armor')], s, '20261210-120000'), true);
    const head = await g.headSha();
    const st = await g.state(head, true);
    const h = historyOf('gear-armor', st.archive);
    expect(h.map((e) => e.stamp)).toEqual(['20261210-120000', 'orig']);
    const before = fake.calls.filter((x) => x === 'POST /git/blobs').length;
    const c = await g.commit((s) => planRevert(up('gear-armor', 'gear-armor', 'gear-armor').item, h[1]!, s, ARMOR_SIZE), true);
    const tree = fake.trees[fake.commits[c.sha]!.tree]!;
    expect(tree[0]).toEqual({ path: 'public/art/gear-armor.png', mode: '100644', type: 'blob', sha: 'g0' });
    expect(fake.calls.filter((x) => x === 'POST /git/blobs').length - before).toBe(0); // 새 blob 없음 (아이콘 크기도 같음)
    expect(fake.art['gear-armor.png']).toBe('g0');
  });
  it('오류 문구', () => {
    expect(explainError(new GitHubError(401, ''))).toContain('토큰');
    expect(explainError(new GitHubError(403, ''))).toContain('Contents');
    expect(explainError(new GitHubError(422, ''))).toContain('다시');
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
