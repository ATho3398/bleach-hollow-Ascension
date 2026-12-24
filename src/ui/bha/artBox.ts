// 그림의 보이는 부분(투명 여백 뺀 상자)·발 중심 기억 (C.886 — 사용자 2026-12-15 "아직도 이미지 있는 창 열땐 렉걸려. 스킨이라던가.", GDD 17절):
// 옛 = 카드 그림이 처음 보일 때마다 화면 스레드에서 원본 전체를 캔버스에 풀어 모든 픽셀을 훑었다(기기 스킨 그림 670만 화소 2장 = 6배 느림 1.8초, 캐릭터 그림 한 장 약 14ms).
// ① 한 번 잰 값은 기기에 저장(localStorage) — 다음부터는 0. ② 방이 한가할 때 Worker 가 미리 잰다(디코드·훑기 모두 화면 스레드 밖).
// ③ 그래도 없으면 옛 방식 그대로 화면 스레드에서 잰다(값·겉모양 같음). Worker 가 빈 그림을 돌려주는 기기(C.847)에 대비해 '없음' 결과는 저장하지 않는다.
// C.981 (사용자 2026-12-25 "이런 버그가 왜나오는거임?" — 전투식량 그림만 두 배로 커져 글자를 덮음): 새 빌드를 옛 서비스 워커 밑에서 처음 열면 같은 이름의 옛 그림이
// 화면에 오고, 그것으로 잰 상자가 새 빌드 것으로 저장돼 다음 배포까지 남았다. 이제 값마다 잰 그림의 크기를 같이 두고 화면 그림과 다르면 쓰지 않으며,
// 저장은 Worker 가 받은 파일의 내용 표지(artMark)를 확인한 그림만 한다 — 화면 스레드가 잰 값은 이번에 켠 동안만 쓰고 뒤에서 확인을 부탁한다.
import { artMark } from '../../data/art/files';
import { BUILD_COMMIT } from '../../version';
import { artBoxKey, parseArtBoxStore, volatileArtUrl, type ArtBoxStore, type ArtMeasure, type MarkedMeasure } from './artBoxCore';
import type { ArtBoxAsk, ArtBoxReply } from './artBox.worker';

export const ART_BOX_STORAGE_KEY = 'bha-artbox-v2';
/** C.980 까지의 저장분 — 틀린 상자가 섞여 있을 수 있어 읽지 않고 지운다 */
export const ART_BOX_OLD_KEY = 'bha-artbox-v1';
/** 저장하는 주소 수 한도 */
export const ART_BOX_STORE_MAX = 1500;

/** 저장하는 값. mark = 내용을 확인한 그림은 내용 표지(파일이 바뀔 때만 버림), 확인 못 한 그림은 빌드 표지(배포가 바뀌면 버림) */
const sure = new Map<string, MarkedMeasure>();
const BUILD_MARK = `b:${BUILD_COMMIT}`;
/** 화면 스레드가 지금 화면의 그림으로 잰 값 (켠 동안만) */
const seen = new Map<string, ArtMeasure>();
/** Worker 가 이 빌드의 그림이라고 확인한 주소 — 화면이 잰 값을 저장해도 된다 */
const sameBytes = new Set<string>();
let loaded = false;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

/** 내용 표지 (public/art 그림만) */
function sha1Of(key: string): string | null {
  const m = key.match(/(?:^|\/)art\/(.+)$/);
  if (!m) return null;
  try { return artMark(decodeURIComponent(m[1]!)); } catch { return null; }
}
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
  try {
    const st = storage();
    raw = st?.getItem(ART_BOX_STORAGE_KEY) ?? null;
    st?.removeItem(ART_BOX_OLD_KEY);
  } catch { /* 못 읽으면 빈 것 */ }
  for (const [k, m] of parseArtBoxStore(raw, (key, mark) => mark === BUILD_MARK || mark === sha1Of(key))) sure.set(k, m);
}

function saveSoon(): void {
  if (saveTimer !== null || typeof setTimeout !== 'function') return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    const st: ArtBoxStore = {};
    let n = 0;
    for (const [k, m] of sure) {
      if (!m.box || n >= ART_BOX_STORE_MAX) continue;
      st[k] = [m.mark, m.w, m.h, m.box.x, m.box.y, m.box.w, m.box.h, m.foot];
      n++;
    }
    try { storage()?.setItem(ART_BOX_STORAGE_KEY, JSON.stringify(st)); } catch { /* 저장 공간 부족 — 기억만 */ }
  }, 2000);
}
function keep(key: string, m: ArtMeasure, checked: boolean): void {
  if (!m.box) return;
  sure.set(key, { ...m, mark: (checked && sha1Of(key)) || BUILD_MARK });
  saveSoon();
}

/** 기억한 값 — 화면 그림의 원본 크기(w·h)와 같은 그림에서 잰 것만. 없으면 undefined, 잰 결과가 '보이는 픽셀 없음'이면 box = null */
export function knownArt(src: string, w: number, h: number): ArtMeasure | undefined {
  load();
  const k = artBoxKey(src);
  return [seen.get(k), sure.get(k)].find((m) => m && m.w === w && m.h === h);
}
/** 화면 스레드가 잰 값을 기억한다. 저장은 Worker 가 내용을 확인한 뒤 (Worker 를 못 쓰는 기기는 바로) */
export function rememberArt(src: string, m: ArtMeasure): void {
  if (volatileArtUrl(src)) return; // data:·blob: 은 기억·저장 안 함 (C.887)
  load();
  const k = artBoxKey(src);
  seen.set(k, m);
  if (sameBytes.has(k) || !boxWorker()) keep(k, m, sameBytes.has(k));
  else precomputeArtBoxes([src]);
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
        const { url, same, m } = e.data;
        const k = artBoxKey(url);
        // 보이는 픽셀이 없다는 답은 믿지 않는다(빈 그림을 돌려주는 기기) — 화면이 잰 값이 있으면 그것을, 없으면 화면에서 필요할 때 옛 방식으로 잰다
        if (same !== false) {
          if (same) sameBytes.add(k);
          const got = m?.box ? m : seen.get(k);
          if (got) keep(k, got, same === true);
        }
        busy = false;
        pump();
      };
      w.onerror = () => {
        worker = null;
        for (const [k, m] of seen) if (!sure.has(k)) keep(k, m, false);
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
  w.postMessage({ url, sha1: sha1Of(artBoxKey(url)) } satisfies ArtBoxAsk);
}

/** urls 의 상자를 화면 스레드 밖에서 미리 잰다 (이미 알거나 부탁한 주소는 건너뜀). Worker 를 못 쓰면 아무 일도 안 한다 — 필요할 때 화면에서 잰다 */
export function precomputeArtBoxes(urls: readonly (string | null | undefined)[]): number {
  if (typeof Worker === 'undefined') return 0;
  load();
  let n = 0;
  for (const u of urls) {
    if (!u) continue;
    const k = artBoxKey(u);
    if (asked.has(k) || sure.has(k) || volatileArtUrl(u)) continue;
    asked.add(k);
    queue.push(new URL(u, typeof location === 'undefined' ? 'http://x/' : location.href).href);
    n++;
  }
  pump();
  return n;
}

/** 시험용: 기억 비우기 */
export function resetArtBoxesForTest(): void {
  sure.clear();
  seen.clear();
  sameBytes.clear();
  asked.clear();
  queue.length = 0;
  loaded = false;
  flushSettled();
}
