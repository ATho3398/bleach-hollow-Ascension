// 그림 미리 디코드 (C.883 — 창 열 때 끊김 4차, GDD 17절): 책장(도감) 카드·가방 스킨 탭 그림은 창을 처음 열 때 받고 푸느라 첫 화면이 늦었다.
// 방이 한가할 때(requestIdleCallback) 몇 장씩 Image 를 만들어 decode() 해 두고 참조를 들고 있어, 창을 열면 같은 주소의 <img> 가 바로 그려진다.
// 겉모양·순서 변화 없음. 이미 한 주소는 다시 하지 않는다.

/** 한가한 틈 한 번에 푸는 장 수 */
export const PRE_DECODE_PER_IDLE = 4;
/** 들고 있는 그림 최대 수 (메모리 한도 — 넘으면 오래된 것부터 놓는다) */
export const PRE_DECODE_KEEP = 200;

const kept = new Map<string, HTMLImageElement>();
/** 켤 때 로딩에서 푼 필수 그림 (C.902) — 한도로 놓지 않는다(GC 안 되게 끝까지 들고 있음) */
const pinned = new Map<string, HTMLImageElement>();
const queue: string[] = [];
let scheduled = false;

type IdleWin = { requestIdleCallback?: (cb: (d: { timeRemaining(): number }) => void, o?: { timeout: number }) => number };

/** 한가할 때 한 번 (requestIdleCallback, 없으면 0.2초 뒤) — 창 미리 만들기(C.885)도 쓴다 */
export const whenIdle = (fn: () => void): void => later(fn);

function later(fn: () => void): void {
  const idle = typeof window !== 'undefined' ? (window as unknown as IdleWin).requestIdleCallback : undefined;
  if (idle) idle(() => fn(), { timeout: 4000 });
  else setTimeout(fn, 200);
}

function pump(): void {
  scheduled = false;
  for (let i = 0; i < PRE_DECODE_PER_IDLE && queue.length; i++) {
    const url = queue.shift()!;
    if (kept.has(url) || pinned.has(url)) continue;
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    void img.decode?.().catch(() => kept.delete(url));
    kept.set(url, img);
    if (kept.size > PRE_DECODE_KEEP) kept.delete(kept.keys().next().value!);
  }
  if (queue.length) schedule();
}

function schedule(): void {
  if (scheduled) return;
  scheduled = true;
  later(pump);
}

/** urls 를 한가할 때 조금씩 미리 디코드한다 (빈 주소·중복은 건너뜀). 문서가 없으면(테스트) 아무 일도 안 한다 */
export function preDecodeIdle(urls: readonly (string | null | undefined)[]): void {
  if (typeof Image === 'undefined' || typeof document === 'undefined') return;
  for (const u of urls) if (u && !kept.has(u) && !pinned.has(u) && !queue.includes(u)) queue.push(u);
  if (queue.length) schedule();
}

/** 한 번에 받는·푸는 그림 수 (켤 때 로딩) */
export const PRE_DECODE_BOOT_PARALLEL = 8;

/**
 * 켤 때 로딩 (C.902 — 사용자 2026-12-17 "처음 접속 로딩 때 이미지 관련해서 다 불러오는 방식은 안됨??"): urls 를 지금 받고 디코드까지 끝내
 * 끝까지 들고 있는다(pinned — 한도로 놓지 않음). 하나 끝날 때마다 onEach. 실패한 그림도 '끝'으로 센다(게임은 그 자리에서 다시 받는다).
 * 이미 들고 있는 주소는 바로 끝. 문서가 없으면(테스트) 바로 끝난다.
 */
export function preDecodeNow(urls: readonly (string | null | undefined)[], onEach: () => void = () => undefined, parallel = PRE_DECODE_BOOT_PARALLEL): Promise<void> {
  const list = [...new Set(urls.filter((u): u is string => !!u))];
  if (typeof Image === 'undefined' || typeof document === 'undefined') {
    for (let i = 0; i < list.length; i++) onEach();
    return Promise.resolve();
  }
  let next = 0;
  const one = async (): Promise<void> => {
    while (next < list.length) {
      const url = list[next++]!;
      let img = pinned.get(url);
      if (!img) {
        img = kept.get(url) ?? new Image();
        kept.delete(url);
        if (!img.src) { img.decoding = 'async'; img.src = url; }
        pinned.set(url, img);
        try { await (img.decode ? img.decode() : Promise.resolve()); } catch { /* 못 받음 — 그 자리에서 다시 */ }
      }
      onEach();
    }
  };
  return Promise.all(Array.from({ length: Math.max(1, parallel) }, one)).then(() => undefined);
}

/** 켤 때 들고 있는 그림의 디코드 메모리 추정 (가로 × 세로 × 4바이트 합) — 측정용 */
export function preDecodeMemory(only: (url: string) => boolean = () => true): { pinned: number; pinnedBytes: number; kept: number; keptBytes: number } {
  const pick = (m: Map<string, HTMLImageElement>) => [...m].filter(([u]) => only(u)).map(([, i]) => i);
  const bytes = (l: HTMLImageElement[]) => l.reduce((a, i) => a + (i.naturalWidth || 0) * (i.naturalHeight || 0) * 4, 0);
  const p = pick(pinned), k = pick(kept);
  return { pinned: p.length, pinnedBytes: bytes(p), kept: k.length, keptBytes: bytes(k) };
}

const lazyDone = new Map<string, number>();
/** 같은 열쇠는 이 시간 안에 다시 주소를 만들지 않는다 */
export const PRE_DECODE_LAZY_AGAIN_MS = 5 * 60_000;

/**
 * 주소 목록 만들기까지 한가할 때로 미룬다 (C.885 — 창 열 때 끊김 4차): 목록 만들기(인벤토리·도감 훑기, 6배 느림 10~22ms)가 방이 뜬 1.5초 뒤 타이머에서 바로 돌아
 * 그때 누른 창 열기와 겹쳤다. 열쇠(종족·진화체·도감 수)가 같으면 PRE_DECODE_LAZY_AGAIN_MS 안에는 다시 만들지 않는다.
 * stillWanted 가 false 면(방을 떠남) 만들지 않고 다음 기회로.
 */
export function preDecodeIdleLazy(key: string, urls: () => readonly (string | null | undefined)[], stillWanted: () => boolean = () => true, now: () => number = () => Date.now(), run: (fn: () => void) => void = later): void {
  const at = lazyDone.get(key);
  if (at !== undefined && now() - at < PRE_DECODE_LAZY_AGAIN_MS) return;
  run(() => {
    if (!stillWanted()) return;
    lazyDone.set(key, now());
    preDecodeIdle(urls());
  });
}

/** 테스트용: 지금 들고 있는·기다리는 주소 */
export function preDecodeStateForTest(): { kept: string[]; queued: string[]; pinned: string[] } {
  return { kept: [...kept.keys()], queued: [...queue], pinned: [...pinned.keys()] };
}
