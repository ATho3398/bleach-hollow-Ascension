// 그림의 보이는 부분(투명 여백 뺀 상자)·발 중심 기억 (C.886 — 사용자 2026-12-15 "아직도 이미지 있는 창 열땐 렉걸려. 스킨이라던가.", GDD 17절):
// 옛 = 카드 그림이 처음 보일 때마다 화면 스레드에서 원본 전체를 캔버스에 풀어 모든 픽셀을 훑었다(기기 스킨 그림 670만 화소 2장 = 6배 느림 1.8초, 캐릭터 그림 한 장 약 14ms).
// ① 한 번 잰 값은 기기에 저장(localStorage, 빌드가 바뀌면 버림) — 다음부터는 0. ② 방이 한가할 때 Worker 가 미리 잰다(디코드·훑기 모두 화면 스레드 밖).
// ③ 그래도 없으면 옛 방식 그대로 화면 스레드에서 잰다(값·겉모양 같음). Worker 가 빈 그림을 돌려주는 기기(C.847)에 대비해 '없음' 결과는 저장하지 않는다.
import { BUILD_COMMIT } from '../../version';
import { artBoxKey, parseArtBoxStore, volatileArtUrl, type ArtBox, type ArtBoxStore } from './artBoxCore';
import type { ArtBoxReply } from './artBox.worker';

export const ART_BOX_STORAGE_KEY = 'bha-artbox-v1';
/** 저장하는 주소 수 한도 */
export const ART_BOX_STORE_MAX = 1500;

const opaque = new Map<string, ArtBox | null>();
const foot = new Map<string, number | null>();
/** Worker 가 잰 것(사람 눈에 보이기 전) — 화면 스레드가 잰 것과 구분 없이 쓴다 */
let loaded = false;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function load(): void {
  if (loaded) return;
  loaded = true;
  let raw: string | null = null;
  try { raw = storage()?.getItem(ART_BOX_STORAGE_KEY) ?? null; } catch { raw = null; }
  const st = parseArtBoxStore(raw, BUILD_COMMIT);
  for (const [k, b] of Object.entries(st.o)) if (!opaque.has(k)) opaque.set(k, { x: b[0], y: b[1], w: b[2], h: b[3] });
  for (const [k, n] of Object.entries(st.f)) if (!foot.has(k)) foot.set(k, n);
}

function saveSoon(): void {
  if (saveTimer !== null || typeof setTimeout !== 'function') return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    const st: ArtBoxStore = { build: BUILD_COMMIT, o: {}, f: {} };
    let n = 0;
    for (const [k, b] of opaque) { if (!b || n >= ART_BOX_STORE_MAX) continue; st.o[k] = [b.x, b.y, b.w, b.h]; n++; }
    for (const [k, v] of foot) if (k in st.o) st.f[k] = v;
    try { storage()?.setItem(ART_BOX_STORAGE_KEY, JSON.stringify(st)); } catch { /* 저장 공간 부족 — 기억만 */ }
  }, 2000);
}

/** 기억한 상자 (없으면 undefined, 잰 결과가 '보이는 픽셀 없음'이면 null) */
export function knownArtBox(src: string): ArtBox | null | undefined {
  load();
  return opaque.get(artBoxKey(src));
}
export function rememberArtBox(src: string, box: ArtBox | null): void {
  if (volatileArtUrl(src)) return; // data:·blob: 은 기억·저장 안 함 (C.887)
  load();
  opaque.set(artBoxKey(src), box);
  if (box) saveSoon();
}
export function knownFoot(src: string): number | null | undefined {
  load();
  return foot.get(artBoxKey(src));
}
export function rememberFoot(src: string, fx: number | null): void {
  if (volatileArtUrl(src)) return;
  load();
  foot.set(artBoxKey(src), fx);
  saveSoon();
}

let worker: Worker | null | undefined;
const queue: string[] = [];
const asked = new Set<string>();
let busy = false;
const settledWaiters: (() => void)[] = [];
function flushSettled(): void {
  if (busy || queue.length) return;
  for (const r of settledWaiters.splice(0)) r();
}
/** 부탁한 상자 재기가 다 끝나면 (켤 때 로딩이 기다린다 — C.902). Worker 가 없거나 할 일이 없으면 바로 */
export function artBoxesSettled(): Promise<void> {
  if (!busy && !queue.length) return Promise.resolve();
  return new Promise((r) => settledWaiters.push(r));
}

function boxWorker(): Worker | null {
  if (worker !== undefined) return worker;
  worker = null;
  try {
    if (typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && typeof createImageBitmap === 'function') {
      const w = new Worker(new URL('./artBox.worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e: MessageEvent<ArtBoxReply>) => {
        const r = e.data;
        // 보이는 픽셀이 없다는 답은 믿지 않는다(빈 그림을 돌려주는 기기) — 화면에서 필요할 때 옛 방식으로 잰다
        if (r.ok && r.box && knownArtBox(r.url) === undefined) {
          rememberArtBox(r.url, r.box);
          if (knownFoot(r.url) === undefined) rememberFoot(r.url, r.foot);
        }
        busy = false;
        pump();
      };
      w.onerror = () => {
        worker = null;
        queue.length = 0;
        busy = false;
        flushSettled();
      };
      worker = w;
    }
  } catch {
    worker = null;
  }
  return worker;
}

function pump(): void {
  if (busy) return;
  const w = boxWorker();
  if (!w) { queue.length = 0; return flushSettled(); }
  const url = queue.shift();
  if (url === undefined) return flushSettled();
  busy = true;
  w.postMessage({ url });
}

/** urls 의 상자를 화면 스레드 밖에서 미리 잰다 (이미 알거나 부탁한 주소는 건너뜀). Worker 를 못 쓰면 아무 일도 안 한다 — 필요할 때 화면에서 잰다 */
export function precomputeArtBoxes(urls: readonly (string | null | undefined)[]): number {
  if (typeof Worker === 'undefined') return 0;
  let n = 0;
  for (const u of urls) {
    if (!u) continue;
    const k = artBoxKey(u);
    if (asked.has(k) || knownArtBox(u) !== undefined) continue;
    asked.add(k);
    queue.push(new URL(u, typeof location === 'undefined' ? 'http://x/' : location.href).href);
    n++;
  }
  pump();
  return n;
}

/** 시험용: 기억 비우기 */
export function resetArtBoxesForTest(): void {
  opaque.clear();
  foot.clear();
  asked.clear();
  queue.length = 0;
  loaded = false;
  flushSettled();
}
