// C.786 (사용자 2026-12-10 "손잡이 아직도 반짝거리잖아 … 이거 뭐 어려운것도 아니고 아직도 안고쳐진게 말이 됨?" · "심지어 코등이도 반짝이는거로 아직 패치 안됐어"):
// 서비스 워커 그림 캐시 재현 — 배포 직후 HTTP·CDN 캐시가 옛 그림을 주면 옛 워커는 그것을 새 해시 이름표로 저장해 영영 옛 그림을 보였다.
// 새 워커: 그림 캐시 이름 bha-media-2(옛 bha-media 지움) · 해시 붙은 주소 + no-store 로 받기 · 받은 내용 SHA-1 확인 · 화면 요청도 해시 이름표가 맞을 때만 캐시
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const h12 = (s: string) => createHash('sha1').update(s).digest('hex').slice(0, 12);
const SCOPE = 'https://x/app/';
const OLD = 'OLD-tsuka-glint', NEW = 'NEW-tsuka-still';

/** 가짜 브라우저: caches(이름별) · fetch(주소 그대로 = HTTP 캐시가 옛 그림, ?bha-h= + no-store = 서버의 새 그림) */
function world() {
  const stores = new Map<string, Map<string, Response>>();
  const open = async (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const m = stores.get(name)!;
    const key = (u: string | { url: string }) => (typeof u === 'string' ? u : u.url).split('?')[0]!;
    return {
      match: async (u: string | { url: string }) => m.get(key(u))?.clone(),
      put: async (u: string | { url: string }, r: Response) => void m.set(key(u), r),
      keys: async () => [...m.keys()].map((url) => ({ url })),
      delete: async (r: { url: string }) => m.delete(r.url),
      addAll: async () => undefined,
    };
  };
  const caches = {
    open,
    keys: async () => [...stores.keys()],
    delete: async (k: string) => stores.delete(k),
    match: async (u: string | { url: string }) => {
      for (const n of stores.keys()) { const r = await (await open(n)).match(u); if (r) return r; }
      return undefined;
    },
  };
  const fetched: string[] = [];
  const fetchFn = async (u: string | { url: string }, init?: { cache?: string }) => {
    const url = typeof u === 'string' ? u : u.url;
    fetched.push(url);
    const fresh = url.includes('?bha-h=') && init?.cache === 'no-store';
    return new Response(fresh ? NEW : OLD, { status: 200 });
  };
  return { stores, caches, fetchFn, fetched };
}

function loadSw(w: ReturnType<typeof world>) {
  const handlers: Record<string, (e: unknown) => void> = {};
  const self = {
    addEventListener: (k: string, fn: (e: unknown) => void) => (handlers[k] = fn),
    registration: { scope: SCOPE },
    location: { origin: 'https://x' },
    skipWaiting: async () => undefined,
    clients: { claim: async () => undefined, matchAll: async () => [] },
    crypto: globalThis.crypto,
  };
  const src = read('scripts/sw-template.js').replace('__VERSION__', 'v2').replace('__PRECACHE__', '[]')
    .replace('/*__MEDIA__*/ {}', JSON.stringify({ 'art/weapon-tsuka.png': [h12(NEW), 0] }));
  new Function('self', 'caches', 'fetch', 'setTimeout', 'Headers', 'Response', 'URL', src)(self, w.caches, w.fetchFn, setTimeout, Headers, Response, URL);
  const run = async (k: string, extra: object = {}) => {
    const life: Promise<unknown>[] = [];
    let reply: Promise<Response> | null = null;
    handlers[k]!({ waitUntil: (p: Promise<unknown>) => life.push(p), respondWith: (p: Promise<Response>) => (reply = p), ...extra });
    await Promise.all(life);
    return reply ? await (reply as Promise<Response>) : null;
  };
  return { run };
}

describe('서비스 워커 그림 캐시: 옛 그림이 새 해시 이름표로 남은 폰을 고친다', () => {
  it('옛 워커가 남긴 bha-media(옛 그림 + 새 해시) → 새 워커 설치·시작 뒤 새 그림, 옛 캐시 삭제', async () => {
    const w = world();
    const bad = new Headers({ 'x-bha-hash': h12(NEW) });
    w.stores.set('bha-media', new Map([[`${SCOPE}art/weapon-tsuka.png`, new Response(OLD, { headers: bad })]]));
    const sw = loadSw(w);
    await sw.run('install');
    await sw.run('activate');
    expect(w.stores.has('bha-media')).toBe(false);
    const got = await sw.run('fetch', { request: { method: 'GET', url: `${SCOPE}art/weapon-tsuka.png`, mode: 'no-cors', headers: new Headers() } });
    expect(await got!.text()).toBe(NEW);
    expect(w.fetched.some((u) => u === `${SCOPE}art/weapon-tsuka.png?bha-h=${h12(NEW)}`)).toBe(true);
    expect(w.fetched.includes(`${SCOPE}art/weapon-tsuka.png`)).toBe(false); // HTTP 캐시 거치는 맨 주소로는 안 받음
  });
  it('받은 내용 해시가 다르면(CDN 이 옛 그림) 해시 이름표로 저장하지 않는다', async () => {
    const w = world();
    w.fetchFn = async (u: string | { url: string }) => (w.fetched.push(String(u)), new Response(OLD, { status: 200 }));
    const sw = loadSw(w);
    await sw.run('install').catch(() => undefined);
    const m = w.stores.get('bha-media-2');
    expect(m?.get(`${SCOPE}art/weapon-tsuka.png`)).toBeUndefined();
  });
  it('화면 요청: 캐시 그림의 해시 이름표가 옛것이면 새로 받아 준다(버전 캐시의 옛 그림도 안 씀)', async () => {
    const w = world();
    w.stores.set('bha-media-2', new Map([[`${SCOPE}art/weapon-tsuka.png`, new Response(OLD, { headers: new Headers({ 'x-bha-hash': 'aaaaaaaaaaaa' }) })]]));
    w.stores.set('bha-v1', new Map([[`${SCOPE}art/weapon-tsuka.png`, new Response(OLD)]]));
    const sw = loadSw(w);
    const got = await sw.run('fetch', { request: { method: 'GET', url: `${SCOPE}art/weapon-tsuka.png`, mode: 'no-cors', headers: new Headers() } });
    expect(await got!.text()).toBe(NEW);
  });
});

describe('부위 그림 반짝 있음/없음 = PART_GLINT 한 곳', async () => {
  const { PART_GLINT, partArtKey } = await import('../src/ui/weaponView');
  const { getFaction } = await import('../src/data/factions');
  const { findArtFile } = await import('../src/data/art/files');
  const { readdirSync } = await import('node:fs');
  const files = readdirSync(new URL('../public/art/', import.meta.url));
  const frames = (rel: string) => {
    const b = readFileSync(new URL(`../public/${rel}`, import.meta.url));
    const i = b.indexOf(Buffer.from('acTL'));
    return i >= 0 ? b.readUInt32BE(i + 4) : 1;
  };
  it('손잡이 = 없음 · 코등이·칼날 = 있음 (각인은 그림 없음)', () => {
    expect(PART_GLINT).toEqual({ handle: false, guard: true, blade: true, engrave: false });
  });
  it('두 종족 부위 그림 파일이 PART_GLINT 와 맞다(움직이는 PNG ⇔ 반짝)', () => {
    for (const id of ['shinigami', 'hollow']) {
      for (const p of ['handle', 'guard', 'blade'] as const) {
        const rel = findArtFile(partArtKey(getFaction(id), p), files);
        expect(rel, `${id} ${p}`).toBeTruthy();
        expect(frames(rel!) > 1, `${id} ${p} ${rel}`).toBe(PART_GLINT[p]);
      }
    }
  });
  it('무기 화면 CSS 에 부위 그림 위로 얹는 광택(::after·animation) 없음', () => {
    const css = read('src/ui/bha/screens-lcd.css').split('\n').filter((l) => /bha-wp(zoom|sword|card|art|win)/.test(l));
    expect(css.some((l) => /::after|::before|animation|@keyframes/.test(l))).toBe(false);
  });
});
