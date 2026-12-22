// C.934 큰 세이브도 올라가게 (GDD 16-4): 클라우드 슬롯 원문을 올릴 때만 더 세게 묶는다. 런 로그는 한 글자도 줄지 않는다. 가짜 서버만 쓴다
import { deflateRawSync } from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLOUD_PACK_MIN_BYTES, inflateRaw, isPacked, packCloudText, toLines, unpackCloudText } from '../src/cloudPack';
import { CLOUD_TEXT_MAX_BYTES, normalizeRead, utf8Bytes } from '../src/cloudSave';
import { loadSave, migrateSave, newSaveData, SAVE_FORMAT_VERSION, saveFormatGate, type SaveData } from '../src/game';
import { serializeSave } from '../src/saveBackup';
import { parseSaveText } from '../src/saveCodec';
import { readRescues, slotKey, slotSummary, touchSlot, writeSlotSave } from '../src/saveSlots';
import { device, deviceBackend, FakeServer, flushAsync, GOOGLE_B, memStore, type Store } from './helpers/cloudTest';

/** 가짜 시계 앞의 진짜 타이머 — CompressionStream 은 진짜 비동기라 마이크로태스크만으로는 끝나지 않는다 */
const realSetTimeout = globalThis.setTimeout;
const settle = async () => {
  for (let i = 0; i < 25; i++) {
    await flushAsync(20);
    await vi.advanceTimersByTimeAsync(400);
    await new Promise((r) => realSetTimeout(r, 12));
  }
};

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_000_000);
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  warn.mockRestore();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** 전투 기록이 n개 쌓인 세이브 (값은 들쭉날쭉, 열이 빠지는 줄·한글·따옴표·줄바꿈 포함) */
function bigSave(n: number, tier = 3): SaveData {
  const s = newSaveData('hollow', 1000);
  s.evolution.tierIndex = tier;
  let x = 7;
  const r = (m: number) => (x = (Math.imul(x, 1103515245) + 12345) >>> 0) % m;
  const rows = Array.from({ length: n }, (_, i) => ({
    runId: Math.floor(i / 9), lap: r(4), enemyId: `enemy-${r(40)}`, won: r(9) > 0, ticks: r(100_000), damage: r(1_000_000_000), taken: r(1_000_000_000), hp: r(1e9) / 1e9,
    ...(i % 7 === 0 ? { note: `호로 "${r(99)}"\n둘째 줄 \\ \u2028` } : {}), blocks: { a: r(1_000_000), b: r(1_000_000), c: [r(1e6), r(1e6)] },
  }));
  (s.runLog as unknown as { battles: unknown[] }).battles = rows;
  return s;
}
const put = (store: Store, n: number, s: SaveData) => {
  writeSlotSave(store, s, n);
  touchSlot(store, n, Date.now());
};
const battles = (s: SaveData) => (s.runLog as unknown as { battles: unknown[] }).battles;
const load = (store: Store, n: number): SaveData => {
  const s = loadSave(store, slotKey(n));
  if (!s) throw new Error('열 수 없다');
  return s;
};

describe('묶기·풀기', () => {
  it('풀면 글자 하나까지 같은 원문이 된다', async () => {
    const text = serializeSave(bigSave(4000));
    expect(utf8Bytes(text)).toBeGreaterThan(CLOUD_PACK_MIN_BYTES);
    const packed = await packCloudText(text);
    expect(isPacked(packed)).toBe(true);
    expect(utf8Bytes(packed)).toBeLessThan(utf8Bytes(text) * 0.7);
    expect(unpackCloudText(packed)).toBe(text);
  });

  it('작은 세이브·덩어리 없는 글·못 묶는 브라우저는 원문 그대로', async () => {
    const small = serializeSave(newSaveData('hollow', 1000));
    expect(await packCloudText(small)).toBe(small);
    const plain = JSON.stringify({ a: 'x'.repeat(CLOUD_PACK_MIN_BYTES) });
    expect(await packCloudText(plain)).toBe(plain);
    const text = serializeSave(bigSave(4000));
    vi.stubGlobal('CompressionStream', undefined);
    expect(await packCloudText(text)).toBe(text);
    vi.stubGlobal('CompressionStream', class { constructor() { throw new TypeError('deflate-raw'); } });
    expect(await packCloudText(text)).toBe(text);
  });

  it('다시 붙여 글자까지 같지 않을 글은 묶지 않는다', () => {
    const text = serializeSave(bigSave(400));
    expect(toLines(text)).not.toBeNull();
    expect(toLines(` ${text}`)).toBeNull();
  });

  it('깨진 글은 null — 조용히 다른 세이브가 되지 않는다', async () => {
    const packed = await packCloudText(serializeSave(bigSave(4000)));
    expect(unpackCloudText(packed.slice(0, packed.length >> 1))).toBeNull();
    expect(unpackCloudText('bhz1:!!!')).toBeNull();
    expect(unpackCloudText('bhz1:')).toBeNull();
    expect(unpackCloudText('{"a":1}')).toBe('{"a":1}');
  });

  it('자체 풀기 = 표준 deflate (저장·고정·동적 블록)', () => {
    const src = new Uint8Array(150_000).map((_, i) => (i * i * 31) >> ((i % 5) + 3));
    for (const [level, n] of [[0, 150_000], [1, 20], [9, 150_000], [6, 0]] as const) {
      const part = src.slice(0, n);
      expect(Buffer.compare(Buffer.from(inflateRaw(deflateRawSync(part, { level }))), Buffer.from(part))).toBe(0);
    }
  });
});

describe('클라우드 왕복', () => {
  it('900KB 를 넘던 세이브가 올라가고, 로그아웃 뒤 다시 로그인하면·다른 기기에서도 런 로그까지 그대로다', async () => {
    const server = new FakeServer();
    const store = memStore();
    const s = bigSave(11_000);
    put(store, 1, s);
    expect(utf8Bytes(serializeSave(s))).toBeGreaterThan(CLOUD_TEXT_MAX_BYTES);
    const fb = deviceBackend(server);
    const d = device(store, fb);
    await d.sync.signIn({ quiet: true });
    await settle();
    expect(d.sync.state().status).toBe('synced');
    const doc = server.accounts.get('acct-a')!.slots.get(1)!;
    expect(isPacked(doc.text)).toBe(true);
    expect(utf8Bytes(doc.text)).toBeLessThan(CLOUD_TEXT_MAX_BYTES);

    expect(await d.sync.signOut()).toBeNull();
    expect(slotSummary(store, 1).state).toBe('empty');
    await d.sync.signIn({ quiet: true });
    await settle();
    expect(battles(load(store, 1))).toEqual(battles(s));

    const other = memStore();
    const d2 = device(other, deviceBackend(server), { name: 'other' });
    await d2.sync.signIn({ quiet: true });
    await settle();
    expect(battles(load(other, 1))).toEqual(battles(s));
    // 받은 판은 서버와 같다 — 다시 올리지 않는다
    const n = server.writes.length;
    d2.sync.schedule();
    await settle();
    expect(server.writes.slice(n).flatMap((w) => w.put)).toEqual([]);
  });

  it('묶는 사이 새로 저장한 진행도 이어서 올라간다', async () => {
    const server = new FakeServer();
    const store = memStore();
    put(store, 1, bigSave(4000, 1));
    const d = device(store, deviceBackend(server));
    await d.sync.signIn({ quiet: true });
    await settle();
    put(store, 1, bigSave(4000, 2));
    d.sync.schedule();
    const p = d.sync.flush();
    put(store, 1, bigSave(4000, 3));
    d.sync.schedule();
    await settle();
    await p;
    expect(server.accounts.get('acct-a')!.meta.slots[0]!.summary.tierIndex).toBe(3);
    expect(battles(JSON.parse(JSON.stringify(load(store, 1))))).toHaveLength(4000);
  });

  it('묶는 사이 다른 계정으로 바뀌면 그 계정에 쓰지 않는다', async () => {
    const server = new FakeServer();
    const store = memStore();
    put(store, 1, bigSave(4000, 1));
    const fb = deviceBackend(server);
    const d = device(store, fb);
    await d.sync.signIn({ quiet: true });
    await settle();
    put(store, 1, bigSave(4000, 2));
    d.sync.schedule();
    const p = d.sync.flush();
    d.answer.discard = new Promise<boolean>(() => {});
    fb.setUser(GOOGLE_B);
    await settle();
    await p;
    expect(server.accounts.has('acct-b')).toBe(false);
    expect(slotSummary(store, 1)).toMatchObject({ state: 'ok', tierIndex: 2 }); // 기기 진행 그대로
  });

  it('옛 앱이 올린 묶지 않은 원문도 그대로 받는다', async () => {
    const server = new FakeServer();
    const store = memStore();
    vi.stubGlobal('CompressionStream', undefined);
    const s = bigSave(4000);
    put(store, 1, s);
    await device(store, deviceBackend(server)).sync.signIn({ quiet: true });
    await settle();
    vi.unstubAllGlobals();
    expect(isPacked(server.accounts.get('acct-a')!.slots.get(1)!.text)).toBe(false);
    const other = memStore();
    await device(other, deviceBackend(server)).sync.signIn({ quiet: true });
    await settle();
    expect(battles(load(other, 1))).toEqual(battles(s));
  });

  it('서버의 묶은 글이 깨졌으면 풀린 척하지 않고, 바꾼 기기의 진행은 백업에 남는다', async () => {
    const server = new FakeServer();
    const store = memStore();
    put(store, 1, bigSave(4000));
    await device(store, deviceBackend(server)).sync.signIn({ quiet: true });
    await settle();
    const doc = server.accounts.get('acct-a')!.slots.get(1)!;
    doc.text = doc.text.slice(0, 5000);
    const read = normalizeRead(server.read('acct-a'))!;
    expect(isPacked(read.slots[0]!.text)).toBe(true); // 풀린 척하지 않는다
    const other = memStore();
    put(other, 2, bigSave(50, 1));
    await device(other, deviceBackend(server)).sync.signIn({ quiet: true });
    await settle();
    expect(slotSummary(other, 1).state).toBe('empty');
    expect(readRescues(other).flatMap((r) => r.slots.map((x) => x.slot))).toContain(2);
  });
});

describe('형식 142 → 143', () => {
  it('옛 142 세이브는 그대로 이어지고, 다시 저장해도 런 로그가 같다', () => {
    const s = bigSave(400);
    const clone = (format: number) => {
      const c = JSON.parse(JSON.stringify(s)) as SaveData;
      c.meta.format = format;
      return c;
    };
    const r = migrateSave(clone(142));
    expect(r!.meta.format).toBe(SAVE_FORMAT_VERSION);
    expect(r).toEqual(migrateSave(clone(143))); // 필드 모양이 그대로다
    const store = memStore();
    writeSlotSave(store, r!, 1);
    expect(battles(load(store, 1))).toEqual(battles(s));
    expect(battles(parseSaveText(serializeSave(r!)) as SaveData)).toEqual(battles(s));
  });

  it('형식 142 만 아는 옛 앱은 묶은 판을 받지도 덮지도 않는다 (더 새 버전)', async () => {
    const server = new FakeServer();
    const store = memStore();
    put(store, 1, bigSave(4000));
    await device(store, deviceBackend(server)).sync.signIn({ quiet: true });
    await settle();
    expect(server.accounts.get('acct-a')!.meta.format).toBe(143);
    expect(server.accounts.get('acct-a')!.meta.slots[0]!.format).toBe(143);
    expect(saveFormatGate.min).toBeLessThanOrEqual(142);
  });
});
