// C.976 (GDD 17-5): 패치 툴 — 빈 패치 = 지금과 같음 · 얹기 · 해보기 분리 · 합치기 · 값 검사 · 열쇠가 새지 않음 · 배포 지켜보기 (GitHub 는 가짜 응답, 실제 커밋 없음)
import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyTo, emptyPatch, mergePatch, parsePatch, patchHash, pathOf, PATCH_PATH, printPatch, readAt, splitPath, walkTree, type PatchDoc } from '../src/config/patch/core';
import { PATCH_RAW, PATCH_TREES, patchSource, patchTree } from '../src/config/patch/runtime';
import { TRY_DOC_KEY, TRY_TAB_KEY } from '../src/config/patch/tryout';
import { BALANCE } from '../src/config/balance';
import { sellPriceOf } from '../src/engine/sellPrice';
import { failReason, Repo, RepoError, repoErrorText, type Fetch } from '../src/tools/shared/repo';
import { hideKey } from '../src/tools/shared/key';
import { watchDeploy, type LiveState } from '../src/tools/shared/live';
import { buildCatalog, fieldsOf, matches, searchText, type Catalog } from '../src/tools/values/catalog';
import { autoLines } from '../src/tools/values/auto';
import { Draft, DRAFT_KEY, type Store } from '../src/tools/values/draft';
import { loadAllTrees } from '../src/tools/values/leaves';
import { checkDoc, checkValue, resale } from '../src/tools/values/rules';

const SNACK = 'balance/confirmed#shop/goldPrices/food-snack';
const doc = (values: PatchDoc['values']): PatchDoc => ({ format: 1, values });
const mem = (init: Record<string, string> = {}): Store & { all: Record<string, string> } => {
  const all = { ...init };
  return { all, getItem: (k) => all[k] ?? null, setItem: (k, v) => void (all[k] = v), removeItem: (k) => void delete all[k] };
};
let cat: Catalog;
beforeAll(async () => {
  await loadAllTrees();
  cat = buildCatalog();
});
/** 고친 뒤 값 나무를 기본값으로 */
const drafts: Draft[] = [];
const draftOf = (committed = emptyPatch(), store: Store | null = null): Draft => {
  const d = new Draft(cat.byPath, committed, store);
  drafts.push(d);
  return d;
};
afterEach(() => { for (const d of drafts.splice(0)) d.revertAll(); });

describe('패치 얹기', () => {
  it('테스트·밸런스 점검은 패치 없이 돈다 (저장소 patch.json 이 차 있어도)', () => expect(patchSource).toBe('off'));
  it('저장소의 패치 파일은 읽을 수 있는 모양이다', () => expect(() => parsePatch(readFileSync(PATCH_PATH, 'utf8'))).not.toThrow());
  it('빈 패치 = 모든 값 그대로', () => {
    for (const [id, tree] of PATCH_TREES) {
      const before = JSON.stringify(tree);
      expect(applyTo(id, tree, {})).toEqual([]);
      expect(JSON.stringify(tree)).toBe(before);
    }
  });
  it('데이터 JSON 은 파일 내용과 같은 객체로 읽힌다 (빌드 플러그인)', () => {
    expect(PATCH_RAW.size).toBeGreaterThan(40);
    for (const [id, raw] of PATCH_RAW) expect(JSON.parse(raw)).toEqual(JSON.parse(readFileSync(`src/${id}.json`, 'utf8')));
  });
  it('밸런스 파일 9개가 다 패치를 거친다', () => expect([...PATCH_TREES.keys()].filter((k) => k.startsWith('balance/'))).toHaveLength(9));
  it('고친 칸만 바뀌고, 없는 칸·다른 종류·숫자 아닌 값은 건너뛴다', () => {
    const t = { a: { x: 1 }, list: [{ id: 'p', v: 1 }, { id: 'q', v: 2 }], s: '글' };
    const skipped = applyTo('t', t, {
      't#a/x': { v: 5, base: 1 }, 't#list/@q/v': { v: 9, base: 2 }, 't#none': { v: 1, base: 1 }, 't#s': { v: 3, base: 3 }, 't#a/__proto__/x': { v: 1, base: 1 }, 'other#a/x': { v: 7, base: 1 },
    });
    expect(t).toEqual({ a: { x: 5 }, list: [{ id: 'p', v: 1 }, { id: 'q', v: 9 }], s: '글' });
    expect(skipped).toEqual(['t#none', 't#s', 't#a/__proto__/x']);
  });
  it('경로는 모든 칸에서 되짚어진다 (빗금 든 이름 포함)', () => {
    for (const [id, tree] of PATCH_TREES) walkTree(tree, (segs, v) => {
      const s = splitPath(pathOf(id, segs))!;
      if (readAt(tree, s.segs) !== v) throw new Error(pathOf(id, segs));
    });
  });
  it('쓰고 읽으면 같고, 순서와 상관없이 표지가 같다', () => {
    const a = doc({ 'b#x': { v: 1, base: 2 }, 'a#y': { v: '글\n둘', base: '글' } });
    const b = doc({ 'a#y': { v: '글\n둘', base: '글' }, 'b#x': { v: 1, base: 2 } });
    expect(parsePatch(printPatch(a))).toEqual(a);
    expect(patchHash(a)).toBe(patchHash(b));
    expect(() => parsePatch('{"format":1,"values":{"a#b":{"v":[],"base":1}}}')).toThrow();
  });
});

describe('해보기는 이 탭에만', () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.unstubAllGlobals());
  const page = (search: string, session: Record<string, string>, local: Record<string, string>): void => {
    vi.stubGlobal('location', { search, href: `https://x.test/${search}` });
    vi.stubGlobal('sessionStorage', mem(session));
    vi.stubGlobal('localStorage', mem(local));
  };
  const saved = { [TRY_DOC_KEY]: printPatch(doc({ [SNACK]: { v: 1, base: 500 } })) };
  it('편집본이 저장돼 있어도 평소 주소로 열면 꺼져 있다', async () => {
    page('', {}, saved);
    expect((await import('../src/config/patch/tryout')).patchTryOn()).toBe(false);
  });
  it('?patchtry=1 이면 켜지고 그 탭 표시만 남긴다 (기기의 테스트 모드 표시·세이브는 안 건드림)', async () => {
    const local = { ...saved, 'bha-save': '진짜' };
    page('?patchtry=1', {}, local);
    const m = await import('../src/config/patch/tryout');
    expect(m.patchTryOn()).toBe(true);
    expect(sessionStorage.getItem(TRY_TAB_KEY)).toBe('1');
    expect((localStorage as unknown as { all: object }).all).toEqual(local);
    expect(m.readTryDoc()!.values[SNACK]!.v).toBe(1);
  });
  it('해보기 탭 = 테스트 모드: 저장은 테스트 칸으로만 가고 클라우드는 테스트 모드에서 꺼진다', async () => {
    const ui = readFileSync('src/ui/testMode.ts', 'utf8');
    expect(ui).toMatch(/active = patchTryOn\(\) \|\| resolveTestMode/);
    expect(readFileSync('src/ui/app/cloud.ts', 'utf8')).toMatch(/testOn \? null/);
    const { testStorage } = await import('../src/engine/testMode');
    const { SAVE_KEY } = await import('../src/game');
    const base = mem({ [SAVE_KEY]: '진짜' });
    testStorage(base).setItem(SAVE_KEY, '해보기');
    expect(base.all[SAVE_KEY]).toBe('진짜');
  });
});

describe('편집기 목록', () => {
  it('분류 11개가 다 차 있고, 이름 없는 물건·영어 이름이 없다', () => {
    const byCat = new Map<string, number>();
    for (const it of cat.items) byCat.set(it.cat, (byCat.get(it.cat) ?? 0) + 1);
    expect(byCat.size).toBe(11);
    const odd = cat.items.filter((it) => !it.name || /^[a-z0-9:_.-]+$/i.test(it.name)).map((it) => it.id);
    expect(odd).toEqual([]);
  });
  it('보통 칸(고급 아님)의 이름에 코드 이름이 없다', () => {
    const odd = new Set<string>();
    for (const it of cat.items) for (const f of fieldsOf(it)) if (/[a-z]{3,}/i.test(f.name.replace(/D-Day/g, '')) && !f.advanced) odd.add(f.name);
    expect([...odd]).toEqual([]);
  });
  it('모든 칸이 어느 카드엔가 있다', () => {
    const has = new Set(cat.items.flatMap((it) => it.leaves.map((l) => l.path)));
    expect(cat.leaves.filter((l) => !has.has(l.path)).map((l) => l.path)).toEqual([]);
  });
  it('모든 칸은 패치 파일로 진짜 고칠 수 있는 자리다 (켜질 때 덧붙은 칸은 목록에 없다)', () => {
    const files = new Map([...PATCH_RAW].map(([k, v]) => [k, JSON.parse(v) as unknown]));
    for (const l of cat.leaves) {
      if (!l.tree.startsWith('data/')) continue;
      if (readAt(files.get(l.tree), l.segs) !== l.base) throw new Error(l.path);
    }
  });
  it('이름으로 찾는다', () => {
    const it = cat.items.find((x) => x.id === 'gear:lg-ouken')!;
    expect(matches(searchText(it), '왕건')).toBe(true);
  });
});

describe('편집본', () => {
  it('바꾸면 게임 값과 계산 결과가 따라오고, 되돌리면 사라진다', () => {
    const it = cat.items.find((x) => x.id === 'shop:food-snack')!;
    const d = draftOf();
    const before = sellPriceOf('food-snack');
    d.set([SNACK], 100);
    expect(BALANCE.shop.goldPrices['food-snack']).toBe(100);
    expect(sellPriceOf('food-snack')).toBe(Math.floor(100 * BALANCE.provisional.sell.shopRate));
    expect(autoLines(it)[0]!.text).toContain(`${sellPriceOf('food-snack')} 골드`);
    expect(d.mine.values[SNACK]).toEqual({ v: 100, base: 500 });
    d.revert([SNACK]);
    expect(sellPriceOf('food-snack')).toBe(before);
    expect(d.mine.values).toEqual({});
  });
  it('원래 값을 다시 넣으면 줄이 없어지고, 이 브라우저에 남아 이어 쓴다', () => {
    const s = mem();
    const d = draftOf(emptyPatch(), s);
    d.set([SNACK], 400);
    expect(draftOf(emptyPatch(), s).mine.values[SNACK]!.v).toBe(400);
    d.set([SNACK], 500);
    expect(d.mine.values).toEqual({});
    expect(s.all[DRAFT_KEY]).toBeUndefined();
  });
  it('코드의 원래 값이 바뀐 칸을 알려 준다', () => {
    const d = draftOf(doc({ [SNACK]: { v: 100, base: 450 } }));
    expect(d.moved()).toEqual([{ path: SNACK, was: 450, base: 500 }]);
    d.acceptBase([SNACK]);
    expect(d.moved()).toEqual([]);
    expect(d.mine.values[SNACK]).toEqual({ v: 100, base: 500 });
  });
  it('합치기: 서로 다른 칸은 둘 다, 같은 칸을 다르게 고쳤으면 알린다', () => {
    const start = doc({ 'a#1': { v: 1, base: 0 } });
    const mine = doc({ 'a#1': { v: 1, base: 0 }, 'a#2': { v: 5, base: 0 }, 'a#3': { v: 7, base: 0 } });
    const theirs = doc({ 'a#3': { v: 8, base: 0 }, 'a#4': { v: 9, base: 0 } });
    const m = mergePatch(start, mine, theirs);
    expect(Object.fromEntries(Object.entries(m.doc.values).map(([k, e]) => [k, e.v]))).toEqual({ 'a#2': 5, 'a#3': 7, 'a#4': 9 });
    expect(m.conflicts).toEqual(['a#3']);
    expect(m.taken.sort()).toEqual(['a#1', 'a#4']);
  });
});

describe('값 검사', () => {
  const leaf = (p: string) => cat.byPath.get(p)!;
  const levels = (p: string, v: number | string): string[] => checkValue(leaf(p), v).map((i) => i.level);
  it('기본값은 아무 알림도 없다', () => {
    for (const l of cat.leaves) if (checkValue(l, l.base).length) throw new Error(l.path);
    expect(resale()).toEqual([]);
    expect(checkDoc(emptyPatch(), cat)).toEqual([]);
  });
  it('음수·글자·소수 가격은 막고, 자릿수 실수는 알린다', () => {
    expect(levels(SNACK, -1)).toEqual(['block']);
    expect(levels(SNACK, 'ㅁ')).toEqual(['block']);
    expect(levels(SNACK, 10.5)).toEqual(['block']);
    expect(levels(SNACK, NaN)).toEqual(['block']);
    expect(levels(SNACK, 500000)).toEqual(['warn']);
  });
  it('확률 합 100 · 등급 순서 · 되팔아 이득 · 빠진 자리표를 알린다 (막지는 않는다)', () => {
    const run = (vals: Record<string, number | string>): string => {
      const d = draftOf();
      for (const [p, v] of Object.entries(vals)) d.set([p], v);
      const r = checkDoc(d.mine, cat);
      expect(r.every((i) => i.level === 'warn')).toBe(true);
      d.revertAll();
      return r.map((i) => i.text).join('\n');
    };
    expect(run({ 'balance/items#gear/dropGrades/elite/epic': 50 })).toMatch(/합이 .*%입니다/);
    expect(run({ 'balance/items#weapon/engrave/aspd/1': 20 })).toMatch(/등급 순서가 뒤집혔습니다: 레어 20 · 영웅 9/);
    expect(run({ 'balance/economy#sell/shopRate': 2 })).toMatch(/되팔면 이득/);
    expect(run({ 'data/shop/blurbs#food/snack': '조금 찬다' })).toMatch(/\{fullness\}/);
  });
  it('없어진 칸은 막는다', () => expect(checkDoc(doc({ 'balance/items#없는/칸': { v: 1, base: 1 } }), cat)[0]!.level).toBe('block'));
});

// ── GitHub (가짜 응답) ──
const KEY = 'github_pat_TESTONLY1234567890';
type Call = { method: string; url: string; auth?: string; body?: string };
function fake(files: { text: string; sha: string }, opt: { clash?: () => void; status?: number } = {}): { f: Fetch; calls: Call[] } {
  const calls: Call[] = [];
  const b64 = (s: string): string => Buffer.from(s, 'utf8').toString('base64');
  let clash = opt.clash;
  const f: Fetch = async (url, init = {}) => {
    calls.push({ method: init.method ?? 'GET', url, auth: init.headers?.Authorization, body: init.body });
    const ok = (j: unknown) => ({ ok: true, status: 200, json: async () => j });
    if (opt.status) return { ok: false, status: opt.status, json: async () => ({ message: `bad ${KEY}` }) };
    if (init.method === 'PUT') {
      if (clash) { clash(); clash = undefined; return { ok: false, status: 409, json: async () => ({}) }; }
      const b = JSON.parse(init.body!) as { content: string; sha: string };
      if (b.sha !== files.sha) return { ok: false, status: 409, json: async () => ({}) };
      files.text = Buffer.from(b.content, 'base64').toString('utf8');
      return ok({ commit: { sha: 'c1', html_url: 'https://github.com/x' } });
    }
    return ok({ content: b64(files.text), sha: files.sha });
  };
  return { f, calls };
}

describe('GitHub 반영 (가짜 응답 — 실제 커밋 없음)', () => {
  it('패치 파일 하나만, api.github.com 으로만 보내고, 열쇠는 머리글에만 있다', async () => {
    const files = { text: printPatch(emptyPatch()), sha: 's1' };
    const { f, calls } = fake(files);
    const mine = doc({ [SNACK]: { v: 100, base: 500 } });
    await new Repo(KEY, f).put(PATCH_PATH, `patch(툴): 건빵 1개 조정 ${KEY}`, () => printPatch(mine));
    expect(parsePatch(files.text)).toEqual(mine);
    for (const c of calls) {
      expect(new URL(c.url).host).toBe('api.github.com');
      expect(c.url).toContain(`/contents/${PATCH_PATH}`);
      expect(c.auth).toBe(`Bearer ${KEY}`);
      expect(c.url + (c.body ?? '') + Buffer.from((c.body && (JSON.parse(c.body) as { content: string }).content) || '', 'base64').toString()).not.toContain('github_pat_');
    }
  });
  it('열쇠가 없으면 인증 머리글을 안 보낸다', async () => {
    const { f, calls } = fake({ text: '{}', sha: 's' });
    await new Repo('', f).file(PATCH_PATH);
    expect(calls[0]!.auth).toBeUndefined();
  });
  it('그 사이 바뀌었으면 덮어쓰지 않고 새 내용으로 다시 만든다 · 만들지 않겠다면 멈춘다', async () => {
    const files = { text: 'A', sha: 's1' };
    const { f } = fake(files, { clash: () => { files.text = 'B'; files.sha = 's2'; } });
    const seen: string[] = [];
    await new Repo(KEY, f).put('x', 'm', (now) => { seen.push(now); return `${now}+내것`; });
    expect(seen).toEqual(['A', 'B']);
    expect(files.text).toBe('B+내것');
    expect(await new Repo(KEY, f).put('x', 'm', () => null)).toBeNull();
  });
  it('오류 글에 열쇠가 안 나온다', async () => {
    for (const status of [401, 403, 404, 409, 500]) {
      const e = await new Repo(KEY, fake({ text: '', sha: '' }, { status }).f).file('x').catch((x: unknown) => x);
      expect(e).toBeInstanceOf(RepoError);
      expect(`${repoErrorText(e, KEY)}${(e as Error).message}${(e as Error).stack}`).not.toContain(KEY);
    }
    expect(repoErrorText(new Error(`이상 ${KEY}`), KEY)).not.toContain(KEY);
    expect(hideKey('ghp_abcDEF123 뒤')).toBe('••• 뒤');
  });
  it('툴 화면은 자기 자리와 GitHub API 만 부르고, 바깥 스크립트가 없다', () => {
    const html = readFileSync('tools/patch/index.html', 'utf8');
    expect(html).toContain("script-src 'self'");
    expect(html).toContain("connect-src 'self' https://api.github.com;");
    expect(html).not.toMatch(/<script[^>]+src="https?:/);
  });
  it('배포 지켜보기: 게임의 패치 표지가 같아질 때만 완료, 실패는 까닭까지', async () => {
    const run = async (o: { live: (string | null)[]; conclusion: string | null }): Promise<LiveState[]> => {
      const out: LiveState[] = [];
      const f: Fetch = async (url) => ({ ok: true, status: 200, json: async () => (url.includes('/jobs') ? { jobs: [{ conclusion: 'failure', steps: [{ name: 'Run npm run patch:check', conclusion: 'failure' }] }] } : { workflow_runs: [{ id: 1, status: o.conclusion ? 'completed' : 'in_progress', conclusion: o.conclusion, html_url: 'u', event: 'push' }] }) });
      await new Promise<void>((done) => watchDeploy({ sha: 's', hash: 'H', repo: new Repo('', f), live: async () => o.live.shift() ?? null, everyMs: 1, runEvery: 1, max: 5, onState: (s) => { out.push(s); if (s.tone !== 'wait') done(); } }));
      return out;
    };
    const ok = await run({ live: ['옛것', '옛것', 'H'], conclusion: null });
    expect(ok.at(-1)!.tone).toBe('ok');
    expect(ok.some((s) => s.text.startsWith('배포 중'))).toBe(true);
    const bad = await run({ live: ['옛것'], conclusion: 'failure' });
    expect(bad.at(-1)!).toMatchObject({ tone: 'fail' });
    expect(bad.at(-1)!.text).toContain(failReason('patch:check'));
  });
});

it('patchTree 는 받은 객체를 그대로 돌려준다', () => {
  const o = { a: 1 };
  expect(patchTree('시험', o)).toBe(o);
  PATCH_TREES.delete('시험');
});
