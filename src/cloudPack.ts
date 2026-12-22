// 클라우드 슬롯 원문 압축 (GDD 16-4, C.934): 긴 런 로그가 든 세이브가 Firestore 문서 한도(슬롯 원문 900KB)를 넘지 않게 올릴 때만 더 세게 묶는다.
// 기기 저장·내보내기 꼴(saveCodec 의 `$z` 덩어리 LZ)은 그대로다. 정보는 하나도 줄이지 않는다 — 풀면 글자 하나까지 같은 원문이 되고, 받는 쪽이 목록의 원문 해시로 확인한다(cloudSave normalizeRead).
//
// 꼴 = PACK_PREFIX + base64(deflate-raw(글)). 글 = 줄 목록:
//   1줄 = 본문 JSON(덩어리 자리 `$z` 만 뺀 것), 2줄 = 덩어리 안내 [경로, 덩어리 수, 덩어리마다 { k: 열 이름, m: 빈 칸 }] 목록, 그 뒤 = 열 값.
//   열 값은 같은 경로의 같은 열끼리 덩어리를 건너 이어 놓는다(비슷한 값이 붙어 훨씬 잘 줄어든다). JSON 에는 줄바꿈이 없어 줄로 나눠도 안전하다.
// 묶기는 브라우저의 CompressionStream(비동기 — 화면을 멈추지 않는다), 없으면 원문 그대로. 풀기는 직접(어느 기기에서도 열리게).
// 옛 앱은 이 꼴을 모른다 → 세이브 형식을 올려(143) '더 새 버전' 으로 막히게 했다(모르고 빈 칸으로 보거나 덮지 않는다).
import { lzCompress, lzDecompress, PACK_KEY } from './saveCodec';

export const CLOUD_PACK_PREFIX = 'bhz1:';
/** 원문이 이보다 작으면(바이트) 묶지 않는다 */
export const CLOUD_PACK_MIN_BYTES = 200_000;

export const isPacked = (text: string): boolean => text.startsWith(CLOUD_PACK_PREFIX);
export const canPack = (): boolean => typeof CompressionStream === 'function' && typeof Response === 'function';

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);

/** 덩어리 하나: 열 이름·빈 칸(안내 줄) + 열 값 줄들. 열 모양이 아니면 cols 한 줄에 통째로 */
interface Block {
  head: { k?: string[]; m?: Record<string, number[]> };
  cols: string[];
}

const blockText = (b: Block): string => (b.head.k ? `{"k":${JSON.stringify(b.head.k)},"c":[${b.cols.join(',')}]${b.head.m ? `,"m":${JSON.stringify(b.head.m)}` : ''}}` : b.cols[0]!);

/** LZ 덩어리 → 열로 나눈 덩어리. 다시 붙였을 때 글자까지 같지 않으면 통째로 둔다 */
function splitBlock(z: string): Block | null {
  const text = lzDecompress(z);
  if (text === null || lzCompress(text) !== z) return null;
  const v: unknown = JSON.parse(text);
  if (isRec(v) && Array.isArray(v.k) && Array.isArray(v.c) && v.k.length === v.c.length) {
    const b: Block = { head: { k: v.k as string[], ...(isRec(v.m) ? { m: v.m as Record<string, number[]> } : {}) }, cols: v.c.map((c) => JSON.stringify(c)) };
    if (blockText(b) === text) return b;
  }
  return text.includes('\n') ? null : { head: {}, cols: [text] };
}

/** 다 찬 덩어리는 바뀌지 않는다 — 한 번 나눈 것은 기억해 다음 올리기 때 새 덩어리만 나눈다 */
let blockCache = new Map<string, Block>();

/** 원문(serializeSave) → 줄 목록 글. 덩어리가 없거나 아는 꼴이 아니면 null */
export function toLines(text: string): string | null {
  const raw: unknown = JSON.parse(text);
  if (!isRec(raw) || !isRec(raw[PACK_KEY])) return null;
  const packs = raw[PACK_KEY];
  const paths: [string, number, Block['head'][]][] = [];
  const lines: string[] = [];
  const next = new Map<string, Block>();
  for (const [path, zs] of Object.entries(packs)) {
    if (!Array.isArray(zs)) return null;
    const blocks: Block[] = [];
    for (const z of zs as unknown[]) {
      if (typeof z !== 'string') return null;
      const b = blockCache.get(z) ?? splitBlock(z);
      if (!b) return null;
      next.set(z, b);
      blocks.push(b);
    }
    paths.push([path, blocks.length, blocks.map((b) => b.head)]);
    for (const name of columnOrder(blocks.map((b) => b.head))) {
      for (const b of blocks) {
        const i = b.head.k ? b.head.k.indexOf(name) : name === '' ? 0 : -1;
        if (i >= 0) lines.push(b.cols[i]!);
      }
    }
  }
  blockCache = next;
  // 본문도 다시 붙였을 때 글자까지 같아야 한다. `$z` 는 원문의 맨 끝 키다(encodeSave)
  delete raw[PACK_KEY];
  if (JSON.stringify({ ...raw, [PACK_KEY]: packs }) !== text) return null;
  return [JSON.stringify(raw), JSON.stringify(paths), ...lines].join('\n');
}

/** 같은 경로의 덩어리들에 나오는 열 이름 순서 (처음 나온 순서). 열 모양이 아닌 덩어리는 '' 한 열 */
function columnOrder(heads: readonly Block['head'][]): string[] {
  const out = new Set<string>();
  for (const h of heads) {
    if (!h.k) out.add('');
    else for (const k of h.k) out.add(k);
  }
  return [...out];
}

/** 줄 목록 글 → 원문 */
export function fromLines(flat: string): string {
  const lines = flat.split('\n');
  const raw = JSON.parse(lines[0]!) as Rec;
  const paths = JSON.parse(lines[1]!) as [string, number, Block['head'][]][];
  const packs: Record<string, string[]> = {};
  let at = 2;
  for (const [path, n, heads] of paths) {
    if (heads.length !== n) throw new Error('클라우드 원문 안내가 깨졌다');
    const blocks: Block[] = heads.map((head) => ({ head, cols: [] }));
    for (const name of columnOrder(heads)) {
      for (const b of blocks) {
        const i = b.head.k ? b.head.k.indexOf(name) : name === '' ? 0 : -1;
        if (i < 0) continue;
        const line = lines[at++];
        if (line === undefined) throw new Error('클라우드 원문이 짧다');
        b.cols[i] = line;
      }
    }
    packs[path] = blocks.map((b) => lzCompress(blockText(b)));
  }
  raw[PACK_KEY] = packs;
  return JSON.stringify(raw);
}

/** 올릴 글로 묶는다. 작거나, 이 브라우저가 못 묶거나, 묶어도 안 줄면 원문 그대로 */
export async function packCloudText(text: string): Promise<string> {
  if (text.length * 3 < CLOUD_PACK_MIN_BYTES || !canPack() || new TextEncoder().encode(text).length < CLOUD_PACK_MIN_BYTES) return text;
  try {
    const flat = toLines(text);
    if (flat === null) return text;
    const stream = new Response(flat).body!.pipeThrough(new CompressionStream('deflate-raw' as CompressionFormat));
    const packed = CLOUD_PACK_PREFIX + toBase64(new Uint8Array(await new Response(stream).arrayBuffer()));
    return packed.length < text.length * 3 ? packed : text;
  } catch {
    return text; // 'deflate-raw' 를 모르는 브라우저 등
  }
}

/** 받은 글 → 원문. 묶은 꼴이 아니면 그대로, 깨졌으면 null */
export function unpackCloudText(text: string): string | null {
  if (!isPacked(text)) return text;
  try {
    return fromLines(new TextDecoder('utf-8', { fatal: true }).decode(inflateRaw(fromBase64(text.slice(CLOUD_PACK_PREFIX.length)))));
  } catch {
    return null;
  }
}

function toBase64(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; i += 0x6000) s += btoa(String.fromCharCode(...b.subarray(i, i + 0x6000))); // 0x6000 은 3의 배수 — 이어 붙여도 된다
  return s;
}
function fromBase64(t: string): Uint8Array {
  const s = atob(t);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

// ── deflate 풀기 (RFC 1951) ──
const LEN_BASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const LEN_EXTRA = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DIST_BASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
const DIST_EXTRA = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
const CODE_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

interface Huff { count: Uint16Array; symbol: Uint16Array }
function huff(lengths: ArrayLike<number>): Huff {
  const count = new Uint16Array(16), offs = new Uint16Array(16), symbol = new Uint16Array(lengths.length);
  for (let i = 0; i < lengths.length; i++) count[lengths[i]!]!++;
  count[0] = 0;
  for (let i = 1; i < 16; i++) offs[i] = offs[i - 1]! + count[i - 1]!;
  for (let i = 0; i < lengths.length; i++) if (lengths[i]) symbol[offs[lengths[i]!]!++] = i;
  return { count, symbol };
}

export function inflateRaw(src: Uint8Array): Uint8Array {
  let out = new Uint8Array(Math.max(1024, src.length * 8));
  let n = 0, pos = 0, buf = 0, have = 0;
  const bad = (): never => { throw new Error('압축이 깨졌다'); };
  const bits = (need: number): number => {
    while (have < need) {
      if (pos >= src.length) bad();
      buf |= src[pos++]! << have;
      have += 8;
    }
    const v = buf & ((1 << need) - 1);
    buf >>>= need;
    have -= need;
    return v;
  };
  const room = (more: number) => {
    if (n + more <= out.length) return;
    const bigger = new Uint8Array(Math.max(out.length * 2, n + more));
    bigger.set(out);
    out = bigger;
  };
  const decode = (h: Huff): number => {
    let code = 0, first = 0, index = 0;
    for (let len = 1; len < 16; len++) {
      code |= bits(1);
      const c = h.count[len]!;
      if (code - c < first) return h.symbol[index + (code - first)]!;
      index += c;
      first = (first + c) << 1;
      code <<= 1;
    }
    return bad();
  };
  let last = 0;
  while (!last) {
    last = bits(1);
    const type = bits(2);
    if (type === 0) {
      buf = 0;
      have = 0;
      const len = src[pos]! | (src[pos + 1]! << 8);
      if (pos + 4 + len > src.length || (len ^ 0xffff) !== (src[pos + 2]! | (src[pos + 3]! << 8))) bad();
      pos += 4;
      room(len);
      out.set(src.subarray(pos, pos + len), n);
      n += len;
      pos += len;
      continue;
    }
    if (type === 3) bad();
    let lit: Huff, dist: Huff;
    if (type === 1) {
      lit = huff(Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8)));
      dist = huff(new Array<number>(30).fill(5));
    } else {
      const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4;
      const cl = new Uint8Array(19);
      for (let i = 0; i < nc; i++) cl[CODE_ORDER[i]!] = bits(3);
      const ch = huff(cl);
      const lens = new Uint8Array(nl + nd);
      for (let i = 0; i < nl + nd;) {
        const s = decode(ch);
        if (s < 16) {
          lens[i++] = s;
          continue;
        }
        const prev = s === 16 ? (i > 0 ? lens[i - 1]! : bad()) : 0;
        const rep = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7);
        if (i + rep > nl + nd) bad();
        lens.fill(prev, i, i + rep);
        i += rep;
      }
      lit = huff(lens.subarray(0, nl));
      dist = huff(lens.subarray(nl));
    }
    for (;;) {
      const s = decode(lit);
      if (s === 256) break;
      if (s < 256) {
        room(1);
        out[n++] = s;
        continue;
      }
      if (s > 285) bad();
      const len = LEN_BASE[s - 257]! + bits(LEN_EXTRA[s - 257]!);
      const ds = decode(dist);
      if (ds > 29) bad();
      const d = DIST_BASE[ds]! + bits(DIST_EXTRA[ds]!);
      if (d > n) bad();
      room(len);
      for (let i = 0; i < len; i++, n++) out[n] = out[n - d]!;
    }
  }
  return out.subarray(0, n);
}
