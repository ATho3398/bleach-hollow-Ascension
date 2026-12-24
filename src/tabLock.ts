// 한 번에 한 창만 플레이 (C.139, GDD 88장 1): 같은 세이브를 두 창에서 열면 한쪽의 압축 덩어리 수거가 다른 쪽의 저장을 깨뜨릴 수 있다.
// 먼저 연 창이 잠금을 쥐고, 뒤에 연 창은 "다른 창에서 실행 중" 안내만 띄우고 저장소를 건드리지 않는다.
// navigator.locks 가 있으면 그것(창이 닫히면 브라우저가 풀어 준다), 없으면 BroadcastChannel 로 먼저 연 창에 물어본다.

import { patchTryOn } from './config/patch/tryout';
import { TEST_FLAG_KEY } from './engine/testMode';

export const PLAY_LOCK_NAME = 'bha-play';
/** 패치 툴 해보기 탭 (C.976): 테스트 세이브 칸만 쓰므로 평소 게임과 따로 잠근다 — 게임을 켜 둔 채 해볼 수 있다. 기기가 테스트 모드면 같은 칸이라 같은 잠금 */
export function playLockName(): string {
  try {
    return patchTryOn() && localStorage.getItem(TEST_FLAG_KEY) !== '1' ? `${PLAY_LOCK_NAME}-try` : PLAY_LOCK_NAME;
  } catch {
    return PLAY_LOCK_NAME;
  }
}
/** BroadcastChannel 방식에서 먼저 연 창의 답을 기다리는 시간 */
export const PLAY_LOCK_ASK_MS = 300;

interface LockManagerLike {
  request(name: string, opts: { ifAvailable: boolean }, cb: (lock: unknown) => Promise<unknown> | unknown): Promise<unknown>;
}
interface ChannelLike {
  postMessage(m: unknown): void;
  onmessage: ((e: { data: unknown }) => void) | null;
  close(): void;
}
export interface PlayLockDeps {
  locks?: LockManagerLike | null;
  channel?: (() => ChannelLike) | null;
  wait?: (ms: number) => Promise<void>;
  now?: () => number;
}

function defaultDeps(): PlayLockDeps {
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { locks?: LockManagerLike }) : undefined;
  return {
    locks: nav?.locks ?? null,
    channel: typeof BroadcastChannel !== 'undefined' ? () => new BroadcastChannel(playLockName()) as unknown as ChannelLike : null,
    wait: (ms) => new Promise((r) => setTimeout(r, ms)),
  };
}

/** 플레이 잠금을 쥐면 true(이 창이 플레이), 다른 창이 쥐고 있으면 false. 둘 다 없는 환경이면 true(막지 않는다) */
export function acquirePlayLock(deps: PlayLockDeps = defaultDeps()): Promise<boolean> {
  const { locks, channel, wait = (ms) => new Promise((r) => setTimeout(r, ms)), now = Date.now } = deps;
  if (locks) {
    return new Promise<boolean>((resolve) => {
      locks
        .request(playLockName(), { ifAvailable: true }, (lock) => {
          if (!lock) {
            resolve(false);
            return undefined;
          }
          resolve(true);
          return new Promise(() => undefined); // 창이 닫힐 때까지 쥐고 있는다
        })
        .catch(() => resolve(true));
    });
  }
  if (!channel) return Promise.resolve(true);
  let ch: ChannelLike;
  try {
    ch = channel();
  } catch {
    return Promise.resolve(true);
  }
  let busy = false;
  let mine = false;
  // 같이 여는 창끼리: 물을 때 번호를 싣고 작은 쪽이 이긴다 (S14, C.936). 'who' 만 보내는 옛 창과도 섞여 돈다
  const id = `${now()}`.padStart(16, '0') + Math.random().toString(36).slice(2, 10);
  ch.onmessage = (e) => {
    const other = typeof e.data === 'string' && e.data.startsWith('who:') ? e.data.slice(4) : null;
    if ((e.data === 'who' || other !== null) && mine) ch.postMessage('busy');
    else if (other !== null && id < other) ch.postMessage('busy'); // 아직 기다리는 중이지만 내가 먼저다
    else if (other !== null && other < id) busy = true;
    else if (e.data === 'busy' && !mine) busy = true;
  };
  ch.postMessage(`who:${id}`);
  return wait(PLAY_LOCK_ASK_MS).then(() => {
    if (busy) {
      ch.close();
      return false;
    }
    mine = true; // 채널은 닫지 않는다 — 뒤에 여는 창의 물음에 답한다
    return true;
  });
}
