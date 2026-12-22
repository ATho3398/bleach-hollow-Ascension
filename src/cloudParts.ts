// 클라우드 조각 문서 (GDD 16-4, C.936): 묶어도(cloudPack) 문서 한도를 넘는 슬롯 원문을 여러 문서(users/{uid}/parts/{id})로 나눠 올린다.
// 순서 = 조각을 새 이름으로 전부 올리고(서버 확인) → 슬롯 문서가 그 조각들을 가리키게 목록과 한 묶음으로 바꾸고 → 그 뒤에 옛 조각을 치운다.
// 중간에 끊기면 슬롯 문서는 앞 판을 그대로 가리킨다. 조각 이름은 올릴 때마다 새로 지어 앞 판의 조각을 덮는 일이 없다.
// 가리키는 글 = PART_PREFIX + JSON { id, n(조각 수), len(글자 수), hash(이어 붙인 글의 검사값) } — 하나라도 안 맞으면 읽지 못한 것으로 본다.
import type { StorageLike } from './game';

export const CLOUD_PART_PREFIX = 'bhp1:';
/** 조각 하나의 최대 바이트 (문서 한도 900KB 아래) */
export const CLOUD_PART_MAX_BYTES = 800_000;
export const CLOUD_PARTS_MAX = 40;
/** 올리기 시작했지만 아직 치우지 않은 조각 이름 (기기 기록) */
export const CLOUD_PARTS_KEY = 'bha-cloud-parts';

export interface CloudPart { slot: number; n: number; savedAt: number; text: string }
export interface PartPointer { id: string; n: number; len: number; hash: string }

export const partIds = (p: PartPointer): string[] => Array.from({ length: p.n }, (_, i) => `${p.id}-${i}`);
export const pointerText = (p: PartPointer): string => CLOUD_PART_PREFIX + JSON.stringify(p);

export function parsePointer(text: string): PartPointer | null {
  if (!text.startsWith(CLOUD_PART_PREFIX)) return null;
  try {
    const p = JSON.parse(text.slice(CLOUD_PART_PREFIX.length)) as Partial<PartPointer> | null;
    if (!p || typeof p.id !== 'string' || !/^[\w-]{1,80}$/.test(p.id) || typeof p.hash !== 'string') return null;
    if (!Number.isInteger(p.n) || p.n! < 1 || p.n! > CLOUD_PARTS_MAX || !Number.isInteger(p.len) || p.len! < 1) return null;
    return { id: p.id, n: p.n!, len: p.len!, hash: p.hash };
  } catch {
    return null;
  }
}

const charBytes = (c: number): number => (c < 0x80 ? 1 : c < 0x800 ? 2 : 3); // 서로게이트 한쪽도 3으로 넉넉히 센다

export function splitText(text: string, max: number = CLOUD_PART_MAX_BYTES): string[] {
  const out: string[] = [];
  let from = 0, bytes = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    const b = charBytes(c);
    if (bytes + b > max) {
      const cut = c >= 0xdc00 && c <= 0xdfff && i - 1 > from ? i - 1 : i; // 서로게이트 짝을 가르지 않는다
      out.push(text.slice(from, cut));
      from = cut;
      bytes = cut < i ? 3 : 0;
    }
    bytes += b;
  }
  out.push(text.slice(from));
  return out;
}

/** 조각을 이어 붙인 글. 빠진 조각·글자 수·검사값이 하나라도 안 맞으면 null */
export function joinParts(p: PartPointer, parts: readonly (CloudPart | null)[], hashOf: (t: string) => string): string | null {
  if (parts.length !== p.n || parts.some((x, i) => !x || x.n !== i)) return null;
  const text = parts.map((x) => x!.text).join('');
  return text.length === p.len && hashOf(text) === p.hash ? text : null;
}

export function readPendingParts(st: StorageLike, uid: string): string[] {
  try {
    const v = JSON.parse(st.getItem(CLOUD_PARTS_KEY) ?? 'null') as { uid?: unknown; ids?: unknown } | null;
    return v?.uid === uid && Array.isArray(v.ids) ? v.ids.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}
export function writePendingParts(st: StorageLike & { removeItem?(k: string): void }, uid: string, ids: readonly string[]): void {
  try {
    if (ids.length === 0) st.removeItem?.(CLOUD_PARTS_KEY);
    else st.setItem(CLOUD_PARTS_KEY, JSON.stringify({ uid, ids: ids.slice(-400) }));
  } catch {
    /* 치울 조각 기록을 못 남긴다 — 서버에 안 쓰는 조각이 남을 뿐 진행에는 영향 없다 */
  }
}
