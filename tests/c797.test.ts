// C.797 (마스터 2026-12-10 — 사용자 "아까 분명 고쳐졌는데 다시 원상복구, 손잡이 반짝·코등이 정지" · "잠깐 옛 그림이 나왔다가 다시 정상"):
// 연속 배포 재현 — 옛 워커(C.786 이전, tests/fixtures/sw-template-c785.js)가 CDN 의 옛 그림을 새 해시로 굳힌 폰 → C.786 판 → 그다음 배포.
// 망이 있으면 어떤 경로로도 지금 해시와 다른 그림이 나오지 않아야 한다(해시 주소 실패 → 매번 다른 주소로 다시, 옛 이름표는 오프라인일 때만).
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const h12 = (s: string) => createHash('sha1').update(s).digest('hex').slice(0, 12);
const SCOPE = 'https://x/app/', TSUKA = `${SCOPE}art/weapon-tsuka.png`;
const OLD = 'OLD-tsuka-glint', NEW = 'NEW-tsuka-still';

/** 가짜 폰: 캐시 저장소는 워커가 바뀌어도 남는다. net.mode = 'cdn-stale'(맨 주소는 옛 그림) | 'ok' | 'hash-broken'(해시 주소가 늘 옛 그림) | 'offline' */
function phone() {
  const stores = new Map<string, Map<string, Response>>();
  const key = (u: string | { url: string }) => (typeof u === 'string' ? u : u.url).split('?')[0]!;
  const open = async (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const m = stores.get(name)!;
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
  const net = { mode: 'ok' as 'cdn-stale' | 'ok' | 'hash-broken' | 'offline', log: [] as string[] };
  const fetchFn = async (u: string | { url: string }) => {
    const url = typeof u === 'string' ? u : u.url;
    net.log.push(url);
    if (net.mode === 'offline') throw new TypeError('offline');
    const q = url.includes('?');
    const stale = (net.mode === 'cdn-stale' && !q) || (net.mode === 'hash-broken' && url.includes('bha-h='));
    return new Response(stale ? OLD : NEW, { status: 200 });
  };
  /** 워커 한 판 설치·시작(template = 그 판의 sw-template.js) */
  const deploy = async (template: string, version: string) => {
    const handlers: Record<string, (e: unknown) => void> = {};
    const self = {
      addEventListener: (k: string, fn: (e: unknown) => void) => (handlers[k] = fn),
      registration: { scope: SCOPE }, location: { origin: 'https://x' },
      skipWaiting: async () => undefined, clients: { claim: async () => undefined, matchAll: async () => [] }, crypto: globalThis.crypto,
    };
    const src = template.replace('__VERSION__', version).replace('__PRECACHE__', '[]').replace('/*__MEDIA__*/ {}', JSON.stringify({ 'art/weapon-tsuka.png': [h12(NEW), 0] }));
    new Function('self', 'caches', 'fetch', 'setTimeout', 'Headers', 'Response', 'URL', src)(self, caches, fetchFn, setTimeout, Headers, Response, URL);
    const run = async (k: string, extra: object = {}) => {
      const life: Promise<unknown>[] = [];
      let reply: Promise<Response> | null = null;
      handlers[k]!({ waitUntil: (p: Promise<unknown>) => life.push(p), respondWith: (p: Promise<Response>) => (reply = p), ...extra });
      await Promise.all(life);
      return reply ? await (reply as Promise<Response>) : null;
    };
    await run('install');
    await run('activate');
    /** 화면이 그림을 부름 → 받은 내용 */
    const show = async () => (await (await run('fetch', { request: { method: 'GET', url: TSUKA, mode: 'no-cors', headers: new Headers() } }))!).text();
    return { show };
  };
  return { stores, net, deploy };
}

const OLD_SW = read('tests/fixtures/sw-template-c785.js');
const NEW_SW = read('scripts/sw-template.js');

describe('연속 배포 재현: 옛 워커가 굳힌 옛 그림 → C.786 이후 판 → 다음 배포', () => {
  it('옛 워커 + CDN 옛 그림 = 옛 그림이 새 해시로 굳음(원인 재현)', async () => {
    const ph = phone();
    ph.net.mode = 'cdn-stale';
    const v1 = await ph.deploy(OLD_SW, 'old');
    ph.net.mode = 'ok';
    expect(await v1.show()).toBe(OLD); // 망이 풀려도 계속 옛 그림
  });
  it('그 폰에 새 판 → 다음 배포(같은 그림) → 앱 다시 켬: 매번 새 그림', async () => {
    const ph = phone();
    ph.net.mode = 'cdn-stale';
    await ph.deploy(OLD_SW, 'old');
    const v2 = await ph.deploy(NEW_SW, 'c786');
    expect(ph.stores.has('bha-media')).toBe(false);
    expect(await v2.show()).toBe(NEW);
    const v3 = await ph.deploy(NEW_SW, 'c790'); // 연속 배포 2번째
    expect(await v3.show()).toBe(NEW);
    ph.net.mode = 'ok';
    expect(await v3.show()).toBe(NEW);
  });
  it('해시 주소가 계속 실패해도(망 있음) 옛 이름표 그림 대신 망의 새 그림', async () => {
    const ph = phone();
    ph.net.mode = 'cdn-stale';
    await ph.deploy(OLD_SW, 'old');
    ph.net.mode = 'hash-broken';
    const v2 = await ph.deploy(NEW_SW, 'c786'); // 설치는 막히지 않음(그림 strict 아님)
    expect(await v2.show()).toBe(NEW);
    expect(ph.net.log.some((u) => u.includes('?bha-n='))).toBe(true);
  });
  it('오프라인일 때만 갖고 있는 그림을 준다', async () => {
    const ph = phone();
    const v = await ph.deploy(NEW_SW, 'c786');
    ph.net.mode = 'offline';
    expect(await v.show()).toBe(NEW);
  });
  it('설치: 옛 bha-media 를 설치 때 바로 지움 · 그림은 strict 아님', () => {
    expect(NEW_SW).toContain(".then(() => caches.delete('bha-media'))");
    expect(NEW_SW).toContain('.then(() => ensureMedia(false, false))');
  });
});
