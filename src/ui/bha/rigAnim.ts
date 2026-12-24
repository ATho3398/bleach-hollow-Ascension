// 종이인형을 게임 캐릭터 그림으로 (GDD 96장 30): 프레임 애니 재생기(animPlayer)와 같은 모양(AnimPlayer)으로 동작을 받아
// 뼈대 동작(motions.json)을 돌리고, 매 순간 캔버스에 그린다. 캔버스는 <img> 자리에 들어가 그 클래스·스타일을 받는다 — 좌우 반전·크기·윤곽 같은 기존 CSS 가 그대로 따라온다 (GDD 186장 1).
// 게임 동작 → 종이인형 동작: 대기 idle, 이동 move, 공격 attack·attack2 무작위, 특수 skill·skill2 무작위(같은 것 두 번 연속까지, GDD 117장 4), 맞음 hit,
// 홈 대기 homeIdle, 빈사 자세 dying, 온천 bath, 패배 = 쓰러짐 down(끝 자세 유지) (GDD 171장). 그 밖(승리·먹기·잠·해방)은 없음 = 기존 연출.
// 계열 블록은 계열 몸동작(PlayOptions.motion, 종족 설정 families[].motion) 묶음에서 고른다(GDD 118장 2).
// 단, 종족 설정 단계(tiers[].rigMotion)에 고정 동작이 있으면 그 동작만(GDD 181장 — 사신 참 1단계 = 공격1, 호로 탄 2단계 = 특수1·3단계 = 특수2).
// 코어(createRigPlayer)는 DOM 없이 돌아 테스트한다.
import type { AnimAction } from '../../data/art/anim';
import type { FamilyMotionKind } from '../../engine/faction';
import { boneMatrices, fxAt, layerMatrix, lookLayers, motionSpeedOf, orderLayers, resolveMotions, samplePose, type Motion, type MotionSets, type Pose, type Rig } from '../../data/art/rig/pose';
import { drawFxCanvas } from './rigFx';
import { rigFxOf, type FxLayer } from './rigEffects';
import type { AnimPlayer, PlayOptions } from './animPlayer';
import type { ArtTint } from '../../data/art/manifest';
import { tintColor, tintedCanvas } from './artTint';
import { anyWindowOpen, onceWindowChange } from './windowState';

/** 게임 동작 → 종이인형 동작(여럿이면 무작위, pickVariant) */
export const RIG_ACTIONS: Partial<Record<AnimAction, readonly string[]>> = {
  idle: ['idle'],
  move: ['move'],
  attack: ['attack', 'attack2', 'attack3'], // 공격3 = 거미·부유형(GDD 240장 5) — 없는 몸은 공격1·2만
  skill: ['skill', 'skill2'],
  hit: ['hit'],
  // GDD 171장 (사용자 2026-11-01·11-03): 방 평소 = 홈 대기, 빈사·상태 이상 = 빈사 자세, 온천 = 온천 자세, 전투 패배·사망 = 쓰러짐
  homeIdle: ['homeIdle'],
  dying: ['dying'],
  bath: ['bath'],
  lose: ['down'],
  // 해방 순간 = 해방1 동작 (C.461, 사용자 2026-11-15 "도트랑 모션들 최신화시켜서 게임에 적용" — 해방1 이 있는 몸만, 없으면 공통 연출 그대로). 외형 바꿔치기는 아직 없음
  release: ['release1'],
};

/** 끝 자세로 멈추는 동작(hold) 뒤에 이어 반복할 동작 (GDD 115-A 167, C.473 — 사용자 2026-11-17 "전투에 져서 쓰러지면 계속 쓰고 있어야지"):
 *  패배 = 쓰러짐(down) 한 번 → 그 몸에 '쓰러짐 숨'(downIdle)이 있으면 그것을 반복(결과 화면 동안). 없는 몸은 끝 자세에서 멈춤 그대로. 마을 빈사는 dying 그대로 */
export const RIG_HOLD_THEN: Readonly<Record<string, string>> = {
  down: 'downIdle',
};

/** 게임 동작에 맞는 종이인형 동작이 하나도 없는 몸이 대신 쓰는 동작 (GDD 219장 1): 공격1·2가 없는 몸(길리안)의 공격 = 박치기 */
export const RIG_ACTION_FALLBACK: Partial<Record<AnimAction, readonly string[]>> = {
  attack: ['headbutt'],
};

/** 계열 몸동작 → 종이인형 동작 (GDD 118장 2 → 171장, 사용자 2026-11-01 "권 블록=스트레이트, 귀 블록=특수1,2, 참 블록=공격1,2 모션"): 맨손 타격(권) = 스트레이트, 칼(참) = 공격1·2, 귀도(귀) = 특수1·2. 묶음에 있는 동작이 하나도 없으면 게임 동작(RIG_ACTIONS) 그대로 */
export const FAMILY_RIG_MOTIONS: Readonly<Record<FamilyMotionKind, readonly string[]>> = {
  strike: ['straight'],
  slash: ['attack', 'attack2'],
  cast: ['skill', 'skill2'],
  // GDD 226장 (사용자 2026-11-10 "앞으로 호로 조=주먹으로 때리는 공격 중 하나로 통일하고, 교는 박치기로 통일"): 주먹 묶음 = 주먹·스트레이트·오른손 치기·어퍼컷 중 하나, 박치기 = 박치기
  punch: ['punch', 'straight', 'rpunch', 'uppercut'],
  headbutt: ['headbutt'],
};

/** 몸에 없는 동작을 고정·묶음으로 부를 때 대신 쓰는 동작 (GDD 226장): 호로 몸(덩치·길리안, 115-A 76)은 주먹·스트레이트·오른손 치기·어퍼컷이 없다 →
 *  그 몸의 손 공격(공격1·2), 그것도 없으면(길리안) 박치기. 차례대로 그 몸에 있는 첫 묶음 */
export const RIG_MOTION_SUBSTITUTE: Readonly<Record<string, readonly (readonly string[])[]>> = {
  punch: [['attack', 'attack2'], ['headbutt']],
  straight: [['attack', 'attack2'], ['headbutt']],
  rpunch: [['attack', 'attack2'], ['headbutt']],
  uppercut: [['attack', 'attack2'], ['headbutt']],
};
/** 그 몸에서 고정 동작 id 가 실제로 틀 동작들 (없으면 RIG_MOTION_SUBSTITUTE, 그것도 없으면 빈 목록) — 순수 */
export function rigMotionIds(id: string | undefined, motions: Record<string, unknown>): string[] {
  if (!id) return [];
  if (motions[id]) return [id];
  for (const group of RIG_MOTION_SUBSTITUTE[id] ?? []) {
    const got = group.filter((g) => motions[g]);
    if (got.length) return got;
  }
  return [];
}

/** 같은 변형을 연속으로 몇 번까지 허용하나 (GDD 117장 4: 두 번까지, 세 번째는 다른 것) */
export const VARIANT_REPEAT_MAX = 2;

/**
 * 변형 고르기 (순수, GDD 117장 4): n 개 중 무작위. 최근 recent(오래된 → 최근)의 끝이 같은 것 VARIANT_REPEAT_MAX 번이면 그것은 뺀다.
 * rng = 0 이상 1 미만 난수 (테스트에서 주입)
 */
export function pickVariant(n: number, recent: readonly number[], rng: () => number): number {
  if (n <= 1) return 0;
  const tail = recent.slice(-VARIANT_REPEAT_MAX);
  const banned = tail.length === VARIANT_REPEAT_MAX && tail.every((v) => v === tail[0]) ? tail[0]! : -1;
  const pool = Array.from({ length: n }, (_, i) => i).filter((i) => i !== banned);
  return pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))]!;
}

export interface RigPlayer extends AnimPlayer {
  /** 지금 그릴 자세와 동작(뒤집기 슬롯용) */
  pose(): { pose: Pose; motion: Motion | undefined; t: number };
  /** 반복 동작(대기 등)만 도는 중 — 한 번 동작(공격·맞음 등 타격 시각이 있는 것)이 없다 (C.882: 이때만 프레임을 건너뛴다) */
  readonly looping: boolean;
}

export function createRigPlayer(rig: Rig, motions: Record<string, Motion>, wake: () => void = () => {}, rng: () => number = Math.random): RigPlayer {
  const ids = (a: AnimAction) => {
    const own = (RIG_ACTIONS[a] ?? []).filter((id) => motions[id]);
    return own.length ? own : (RIG_ACTION_FALLBACK[a] ?? []).filter((id) => motions[id]);
  };
  const byMotion = (m: FamilyMotionKind | undefined) => {
    if (!m) return [];
    const own = FAMILY_RIG_MOTIONS[m].filter((id) => motions[id]);
    // 묶음 동작이 이 몸에 하나도 없으면 묶음 첫 동작의 대신 동작 (GDD 226장 — 덩치의 주먹 묶음 = 공격1·2)
    return own.length ? own : rigMotionIds(FAMILY_RIG_MOTIONS[m][0], motions);
  };
  const recent: Record<string, number[]> = {};
  let loopAction: AnimAction | null = null;
  /** loop = 끝 자세 뒤 이어 붙인 반복 동작(RIG_HOLD_THEN) — 끝나지 않고 돈다 */
  /** speed = 길이 맞춤 빠르기 (lengthMs — 동작 시각 ÷ 맞출 길이, C.476·C.603 꽉 채움). 없으면 동작 재생 속도(speedOf) */
  let once: { action: AnimAction; id: string; opts: PlayOptions; hitFired: boolean; loop?: boolean; speed?: number; /** 타격 앞 빠르기 (windupMs, C.610) */ preSpeed?: number; /** 타격 뒤 빠르기 (afterHitHoldMs → 돌아오는 동작을 느리게, C.665) */ postSpeed?: number; /** 타격 뒤 구간이 없는 동작만: 타격 자세 멈춤 ms */ holdLeft?: number } | null = null;
  /** 동작 재생 속도 (GDD 225장): t 는 동작 시각(ms), 밖으로 알려 주는 길이·타격 시각은 실제 ms = 동작 시각 ÷ speed */
  const speedOf = (id?: string | null) => motionSpeedOf(rig, id);
  let t = 0;
  /** 동작이 바뀌어도 이어지는 시계(ms) — 자락 물결이 튀지 않게 (GDD 115-A 116) */
  let clock = 0;
  let rate = 1;
  let paused = false;
  /** 승리·패배(쓰러짐)를 틀면 다음 stop 까지 다른 동작을 무시한다 — 프레임 애니 재생기와 같게. 마지막 타격의 늦은 '맞음'이 쓰러짐을 덮지 않게 (GDD 171장, C.250) */
  let locked = false;
  const curId = () => once?.id ?? (loopAction ? ids(loopAction)[0] : undefined);
  const self: RigPlayer = {
    has: (a) => ids(a).length > 0,
    clip: () => undefined,
    setLoop(a) {
      const next = a && ids(a).length ? a : null;
      if (next === loopAction) return;
      loopAction = next;
      if (!once) t = 0;
      wake();
    },
    play(a, o = {}) {
      // 단계 고정 동작(GDD 181장) → 계열 몸동작 묶음(118장 2) → 게임 동작 순
      const fixed = rigMotionIds(o.rigMotion, motions);
      const fam = fixed.length ? fixed : byMotion(o.motion);
      const list = fam.length ? fam : ids(a);
      if (!list.length) return null;
      if (locked && a !== 'win' && a !== 'lose') {
        const m0 = motions[list[0]!]!;
        const sp0 = speedOf(list[0]);
        return { durationMs: m0.duration / sp0, hitAtMs: (m0.hit ?? m0.duration / 2) / sp0 };
      }
      locked = a === 'win' || a === 'lose';
      const hist = (recent[fixed.length ? `r:${fixed[0]}` : fam.length ? `m:${o.motion}` : a] ??= []);
      const k = pickVariant(list.length, hist, rng);
      hist.push(k);
      if (hist.length > VARIANT_REPEAT_MAX) hist.shift();
      const id = list[k]!;
      const m = motions[id]!;
      const hitAt = m.hit ?? m.duration / 2;
      // 길이 맞춤 (GDD 7절 v6.106, C.476): 고른 변형을 lengthMs 에 꽉 맞춘다 — 길면 빠르게, 짧으면 느리게 (GDD 7절 v6.295 블록 시간줄, C.603 — 옛 v6.167 '늘이지 않음, 하한 1배' 폐기)
      const speed = o.lengthMs && o.lengthMs > 0 && m.duration > 0 ? m.duration / o.lengthMs : speedOf(id);
      // 시작 위치 (GDD 214장, C.357): hitInMs 가 있으면 타격이 그때 오게 — 더 늦은 타격은 앞을 건너뛰고, 더 이른 타격은 기다렸다(음수 t, 첫 자세) 시작.
      // 타격부터 (GDD 117장 3, 옛 블록 즉발 = hitInMs 0): 휘두른 끝 자세에서 시작해 되돌아온다. 타격 콜백은 바로
      // 준비 동작 길이 (GDD 7절 v6.320 '바라처럼 준비 → 타격 → 돌아옴', C.610): 처음부터 — 타격 앞만 windupMs 에 맞춘 빠르기, 타격 뒤는 speed. 타격 앞이 없으면 첫 자세로 기다림
      const wu = o.windupMs !== undefined ? Math.max(0, o.windupMs) : null;
      const preSpeed = wu !== null && hitAt > 0 && wu > 0 ? hitAt / wu : undefined;
      const start = wu !== null ? (hitAt > 0 ? 0 : -wu * speed) : o.hitInMs !== undefined ? hitAt - Math.max(0, o.hitInMs) * speed : o.fromHit && m.hit !== undefined ? hitAt : 0;
      const fired = m.hit !== undefined && start >= hitAt;
      // 남는 시간 = 돌아오는 동작을 느리게 (GDD 7-2 v6.392 사용자 2026-12-06 "멀뚱히 멈춰있잖아 … 모션 속도를 천천히 돌리면 되잖아", C.665 — 옛 C.610 타격 자세 멈춤 폐기):
      // 타격 뒤 구간(동작 ms) 재생 시간 = 원래 (dur − hit) ÷ speed + afterHitHoldMs. 타격 뒤 구간이 없는 동작만 옛 멈춤
      const postLen = Math.max(0, m.duration - Math.max(start, hitAt));
      const held = Math.max(-0.9 * postLen / speed, o.afterHitHoldMs ?? 0); // 음수 = 빨리 돌아옴(장비 '모션 시간')
      const postSpeed = held !== 0 && postLen > 0 ? postLen / (postLen / speed + held) : undefined;
      once = { action: a, id, opts: o, hitFired: m.hit === undefined || fired, ...(o.lengthMs && o.lengthMs > 0 ? { speed } : {}), ...(preSpeed !== undefined ? { preSpeed, speed } : {}), ...(postSpeed !== undefined ? { postSpeed } : held > 0 ? { holdLeft: held } : {}) };
      t = start;
      if (fired) o.onHit?.();
      wake();
      if (preSpeed !== undefined) return { durationMs: hitAt / preSpeed + held + (m.duration - hitAt) / speed, hitAtMs: hitAt / preSpeed };
      return { durationMs: (m.duration - start) / speed + held, hitAtMs: (hitAt - start) / speed };
    },
    peek(a, o = {}) {
      const fixed = rigMotionIds(o.rigMotion, motions);
      const fam = fixed.length ? fixed : byMotion(o.motion);
      const list = fam.length ? fam : ids(a);
      if (!list.length) return null;
      // 길이 맞춤이면 길이 = min(원래 길이, lengthMs), 타격 = 변형마다 같은 빠르기로 잰 것 중 가장 늦은 것 (C.476 · 하한 1배 C.519)
      const L = o.lengthMs && o.lengthMs > 0 ? o.lengthMs : 0;
      const sp = (id: string) => (L && motions[id]!.duration > 0 ? Math.max(speedOf(id), motions[id]!.duration / L) : speedOf(id));
      return {
        durationMs: Math.max(...list.map((id) => motions[id]!.duration / sp(id))),
        hitAtMs: Math.max(...list.map((id) => (motions[id]!.hit ?? motions[id]!.duration / 2) / sp(id))),
      };
    },
    stop() {
      locked = false;
      once = null;
      t = 0;
      wake();
    },
    setRate(r) {
      rate = r > 0 ? r : 1;
    },
    setPaused(on) {
      paused = on;
      if (!on) wake();
    },
    advance(dt) {
      if (paused) return;
      clock += dt;
      const hitT = once ? motions[once.id]!.hit ?? motions[once.id]!.duration / 2 : 0;
      let step = dt * rate;
      // 타격 자세 멈춤 (C.610): 타격 뒤 구간이 없는 동작만 — 그 밖은 postSpeed 로 돌아오는 동작을 느리게(C.665)
      if (once && (once.holdLeft ?? 0) > 0 && once.hitFired && t >= hitT) {
        const use = Math.min(once.holdLeft!, step);
        once.holdLeft! -= use;
        step -= use;
      }
      t += step * (once?.preSpeed !== undefined && t >= 0 && t < hitT ? once.preSpeed : once?.postSpeed !== undefined && t >= hitT ? once.postSpeed : once?.speed ?? speedOf(curId()));
      if (!once) return;
      const m = motions[once.id]!;
      if (once.loop) return; // 이어 붙인 반복 동작 (쓰러짐 숨): 자세는 samplePose 가 길이로 되감는다
      if (!once.hitFired && m.hit !== undefined && t >= m.hit) {
        once.hitFired = true;
        once.opts.onHit?.();
      }
      if (t >= m.duration) {
        const end = once.opts.onEnd;
        if (m.hold) {
          // 마지막 자세로 멈춤(쓰러짐) — 다음 play 가 올 때까지. 이어 반복할 동작(쓰러짐 숨)이 이 몸에 있으면 그것으로 (C.473)
          const next = RIG_HOLD_THEN[once.id];
          if (next && motions[next]) {
            once = { action: once.action, id: next, opts: {}, hitFired: true, loop: true };
            t = 0;
          } else {
            t = m.duration;
            once.opts = {};
          }
          end?.();
          return;
        }
        once = null;
        t = 0;
        end?.();
      }
    },
    pose() {
      const id = curId();
      const m = id ? motions[id] : undefined;
      return { pose: m ? samplePose(rig, m, t, clock) : {}, motion: m, t };
    },
    get playing() {
      return once?.action ?? loopAction;
    },
    get playbackRate() {
      const id = curId();
      const hitT = once ? motions[once.id]!.hit ?? motions[once.id]!.duration / 2 : 0;
      const sp = once?.preSpeed !== undefined && t >= 0 && t < hitT ? once.preSpeed : once?.postSpeed !== undefined && t >= hitT ? once.postSpeed : once?.speed ?? speedOf(id);
      return rate * (sp / speedOf(id)); // 준비·돌아오는 동작 빠르기 포함 (C.665)
    },
    get active() {
      return !paused && (!!once || !!loopAction);
    },
    get looping() {
      return !paused && !once && !!loopAction;
    },
  };
  return self;
}

/** 1도트 = 캔버스 몇 칸 (정지 그림 still/<외형>.png 와 같게) */
const K = 4;
/** 다시 그리는 최소 간격(ms) — 도트 게임은 30장/초면 충분하다 */
const MIN_FRAME_MS = 33;
/** 반복 동작만 돌 때 다음 그릴 프레임까지 타이머로 기다리는 여유(ms): 타이머는 '다음 그릴 때 − 이 값'에 깨운다 (C.882).
 *  rAF 시각은 그 프레임이 시작한 때라 실제로 도는 때보다 몇 ms 앞선다 — 너무 크면(12) 한 프레임 먼저 깨어나 결국 매 프레임 돈다 */
export const RIG_IDLE_WAIT_SLACK_MS = 8;
/** 대기 중인 종이인형들이 같이 쓰는 타이머 하나 — 캐릭터·펫처럼 여럿이 엇갈려 깨우면 결국 매 프레임 깨어나므로, 같이 깨워 같은 프레임에 그린다 (C.882) */
const idleWaiters = new Set<() => void>();
let idleTimer: ReturnType<typeof setTimeout> | 0 = 0;
/** 가림 판정을 다시 재는 간격(ms) */
export const RIG_COVER_RECHECK_MS = 250;
const coverOf = new WeakMap<Element, { at: number; covered: boolean; pending: boolean }>();
/** 색이 완전히 불투명한가 ('rgb(…)' 또는 알파 1) */
function opaqueColor(c: string): boolean {
  const m = c.match(/^rgba?\(([^)]*)\)$/);
  if (!m) return false;
  const parts = m[1]!.split(/[\s,/]+/).filter(Boolean);
  return parts.length === 3 || Number(parts[3]) >= 1;
}
/**
 * el 이 기기 창 층([data-dev-layer] — 도움말 등)의 불투명한 판에 완전히 가려졌나 (C.882 — 창 열 때 끊김: 가려진 방 캐릭터를 매번 다시 그리지 않으려고).
 * 그림 칸 안 3×3 점마다 맨 위 요소가 창 층 안이고, 그 요소부터 창 층까지 사이에 불투명한 배경색이 있고 반투명(opacity < 1)이 없어야 '가림'.
 * 한 점이라도 보이거나 판정이 애매하면 가리지 않은 것으로 본다(그리기 그대로)
 */
export function coveredByLayer(el: Element, doc: Document = el.ownerDocument): boolean {
  if (!doc.querySelector('[data-dev-layer]')) return false;
  const r = el.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return false;
  const view = doc.defaultView;
  if (!view) return false;
  for (const fx of [1 / 6, 1 / 2, 5 / 6]) {
    for (const fy of [1 / 6, 1 / 2, 5 / 6]) {
      const top = doc.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy);
      if (!top || top === el || el.contains(top)) return false;
      const layer = top.closest('[data-dev-layer]');
      if (!layer) return false;
      let opaque = false;
      for (let n: Element | null = top; n; n = n === layer ? null : n.parentElement) {
        const cs = view.getComputedStyle(n);
        if (Number(cs.opacity) < 1) return false;
        if (opaqueColor(cs.backgroundColor)) opaque = true;
      }
      if (!opaque) return false;
    }
  }
  return true;
}
/** 지금 아는 가림 상태 — 창 층이 없으면 바로 '안 가림', 있으면 마지막으로 잰 값(재는 것은 다음 작업으로 미뤄 창 여는 프레임에 레이아웃을 끼워 넣지 않는다) */
function coveredNow(el: Element, now: number): boolean {
  if (typeof document === 'undefined' || !document.querySelector('[data-dev-layer]')) {
    coverOf.delete(el);
    return false;
  }
  let c = coverOf.get(el);
  if (!c) coverOf.set(el, (c = { at: -Infinity, covered: false, pending: false }));
  if (!c.pending && now - c.at >= RIG_COVER_RECHECK_MS) {
    c.pending = true;
    const cc = c;
    setTimeout(() => {
      cc.pending = false;
      cc.at = typeof performance !== 'undefined' ? performance.now() : Date.now();
      cc.covered = el.isConnected && coveredByLayer(el);
    }, 0);
  }
  return c.covered;
}
/** 창이 열린 동안 대기 동작을 멈추는 화면 = 방(홈) — 전투·월드맵 등 다른 화면의 종이인형은 그대로 (C.883) */
export const RIG_FREEZE_SCOPE = '.bha-room--home';
/** 멈춰 있는 동안 창 열림을 다시 보는 간격(ms) — 닫기 알림(noteWindowChange)을 못 받았을 때(층을 등록 해제 없이 뗌 등)의 대비 */
export const RIG_WINDOW_RECHECK_MS = 500;
/**
 * 창(모달·패널)이 열려 있어 이 종이인형의 대기 동작을 멈출까 (C.883 — 창 열 때 끊김 ④, 사용자 승인 '겉모양 조금 바뀜'):
 * 방 안의 그림이고 창이 하나라도 열려 있으면(반투명 막·일부 가림·캐릭터가 보이는 창 포함) 멈춘다
 */
export function rigFrozenByWindow(el: Element): boolean {
  return el.closest(RIG_FREEZE_SCOPE) !== null && anyWindowOpen(el.ownerDocument);
}
/** 창이 열고 닫힐 때(또는 RIG_WINDOW_RECHECK_MS 뒤) fire 를 한 번 부른다. 돌려주는 함수 = 취소 */
function sleepWhileWindowOpen(fire: () => void): () => void {
  let done = false;
  const stop = (): void => {
    done = true;
    off();
    clearTimeout(timer);
  };
  const go = (): void => {
    if (done) return;
    stop();
    fire();
  };
  const off = onceWindowChange(go);
  const timer = setTimeout(go, RIG_WINDOW_RECHECK_MS);
  return stop;
}
/** fire 를 wait ms 뒤(이미 도는 같이 쓰는 타이머가 있으면 그때) 부른다. 돌려주는 함수 = 취소 */
function waitIdle(wait: number, fire: () => void): () => void {
  idleWaiters.add(fire);
  if (!idleTimer) {
    idleTimer = setTimeout(() => {
      idleTimer = 0;
      const all = [...idleWaiters];
      idleWaiters.clear();
      for (const f of all) f();
    }, wait);
  }
  return () => void idleWaiters.delete(fire);
}

/**
 * <img> 를 종이인형으로 움직인다. partBase = 부위 그림 폴더 주소(…/art/rig/<rig id>/). 등록(animOf·has-anim 클래스)은 bindAnim 이 한다.
 */
/** sets = 동작 묶음(몸이 묶음을 쓰면 그 몸 동작으로 덮는다, GDD 96장 40) */
/** tint = 적 속성 색 바꾸기(C.546, GDD 15-5 — 길리안 몸 눈동자): 부위 그림을 다 불러온 뒤 한 번, 그 색 픽셀만 바꾼 캔버스로 그린다 */
/**
 * 기본 정지 모습(대기 idle 동작의 첫 자세, 이펙트 없음) 스냅숏 (C.563, GDD 9-4 '펫 자리 = 기본 정지 모습 기준 고정'):
 * 종이인형 원본 img 와 바꿔 낀 캔버스 둘 다 같은 스냅숏을 가리킨다. 부위 그림이 다 오기 전이면 null.
 * 펫 옆 거리(pet.ts fitPetToBody)는 지금 그려진 동작 프레임이 아니라 이것으로 재서, 대기·걷기 동작 중에 펫이 따라 움직이지 않는다
 */
const restOf = new WeakMap<object, () => HTMLCanvasElement | null>();
/** 종이인형 몸 그림이면 그 기본 정지 모습 스냅숏 함수, 종이인형이 아니면 undefined */
export function rigRestSnapshot(art: object): (() => HTMLCanvasElement | null) | undefined {
  return restOf.get(art);
}
/** 몸 그림(원본 img·바꿔 낀 캔버스)에 기본 정지 모습 스냅숏 함수를 단다 (bindRigAnim, 시험) */
export function setRigRestSnapshot(art: object, fn: () => HTMLCanvasElement | null): void {
  restOf.set(art, fn);
}

export function bindRigAnim(img: HTMLImageElement, rig: Rig, baseMotions: Record<string, Motion>, lookId: string, partBase: string, sets?: MotionSets, tint?: ArtTint): RigPlayer {
  const [vx, vy, vw, vh] = rig.view?.rect ?? [0, 0, rig.canvas[0], rig.canvas[1]];
  const clipH = rig.view?.clipY !== undefined ? Math.min(vh, rig.view.clipY - vy) : vh; // 바닥 밑(clipY 아래)은 땅에 가려진 것처럼 안 그린다
  const canvas = document.createElement('canvas');
  canvas.width = vw * K;
  canvas.height = vh * K;
  const ctx = canvas.getContext('2d');
  const body = rig.looks[lookId]?.body;
  const motions = resolveMotions(rig, baseMotions, sets, body);
  const layers = lookLayers(rig, lookId).map((l) => {
    const im = new Image();
    im.src = `${partBase}${l.art}.png`;
    return { layer: l, im, src: im as CanvasImageSource };
  });
  let tinted = !tint;
  /** 속성 색 바꾸기: 모든 부위를 불러온 뒤 한 번 (토큰 색을 못 읽으면 다음 그리기에서 다시) */
  const applyTint = (): void => {
    if (tinted || !tint) return;
    const to = tintColor(tint, img.isConnected ? img : canvas);
    if (!to) return;
    for (const l of layers) l.src = tintedCanvas(l.im, tint, to) ?? l.im;
    tinted = true;
  };
  let raf = 0;
  let last = 0;
  let lastDraw = -Infinity;
  // 이펙트 층 (C.465 — 무월 불꽃·혈쇄 사슬, 데이터 spec.look 이 이 외형일 때만): 조각 자리를 받아 다시 그리고 같은 캔버스에 겹친다
  const fxMake = typeof document !== 'undefined' ? rigFxOf(lookId) : undefined;
  const fx = fxMake ? fxMake(rig.canvas) : null;
  /** 동작 줄이기: 이펙트 층은 첫 장만 (흘리지 않음) */
  const fxStill = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let fxLast = 0;
  const drawFxLayer = (c: HTMLCanvasElement) => {
    if (!ctx || !fx) return;
    ctx.setTransform(K, 0, 0, K, (-fx.pad[0] - vx) * K, (-fx.pad[1] - vy) * K);
    ctx.drawImage(c, 0, 0);
  };
  const draw = () => {
    if (!ctx || layers.some((l) => !l.im.complete || !l.im.naturalWidth)) return false;
    applyTint();
    const { pose, motion, t } = player.pose();
    const mats = boneMatrices(rig, pose, body);
    const shown = orderLayers(layers.map((l) => ({ ...l, slot: l.layer.slot })), motion).map((l) => ({ ...l, m: layerMatrix(rig, mats, l.layer, motion) }));
    if (fx) {
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const dt = fxLast ? Math.min(250, Math.max(0, now - fxLast)) : 60;
      if (!fxStill || !fxLast) fx.step(dt, shown.map((l): FxLayer => ({ slot: l.slot, m: l.m, img: l.im })));
      fxLast = now;
    }
    const mids = fx?.mids() ?? [];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, canvas.width, clipH * K);
    ctx.clip();
    ctx.imageSmoothingEnabled = false;
    if (fx) drawFxLayer(fx.back);
    for (const { src, m, slot } of shown) {
      ctx.setTransform(m[0] * K, m[1] * K, m[2] * K, m[3] * K, (m[4] - vx) * K, (m[5] - vy) * K);
      ctx.drawImage(src, 0, 0);
      for (const [at, c] of mids) if (at === slot) drawFxLayer(c);
    }
    if (fx) {
      // 그 조각이 이 동작에서 안 보이면 사이 층은 맨 앞 (작업본 chain.ts 와 같다)
      for (const [at, c] of mids) if (!shown.some((l) => l.slot === at)) drawFxLayer(c);
      drawFxLayer(fx.front);
    }
    // 이펙트(GDD 115-A 48): 그림 층 위(바닥 밑은 같이 잘림)
    drawFxCanvas(ctx, fxAt(motion, t, mats), (p) => [(p[0] - vx) * K, (p[1] - vy) * K], K);
    ctx.restore();
    showCanvas();
    return true;
  };
  // 렉 (GDD 186장 1, C.288): 예전엔 매 프레임(초당 30번) 캔버스를 PNG 글자(data URL)로 PNG 를 만들어 img.src 에 넣었다 — 인코딩·디코딩이 메인 스레드를
  // 크게 먹어(사신 방 가만히 4초에 약 2.7초) 사신 쪽 모든 화면이 버벅였다. 이제 처음 그릴 때 img 자리를 캔버스로 바꿔 끼우고 캔버스에 바로 그린다.
  // 캔버스는 img 의 클래스·인라인 스타일(--art-scale 등)을 그대로 받아 좌우 반전·크기·윤곽 CSS 가 같게 걸린다(이후 바뀌어도 따라감)
  canvas.className = `${img.className} bha-rigcanvas`;
  canvas.setAttribute('aria-hidden', 'true');
  // 몸 형태 판정용 '<뼈대 id>/<몸 id>' (C.877 — 펫 자리 형태별 값, place.json bodyForms)
  canvas.dataset.rigBody = img.dataset.rigBody = `${rig.id}/${body ?? ''}`;
  const mirror = () => {
    const cls = `${img.className} bha-rigcanvas`;
    if (canvas.className !== cls) canvas.className = cls;
    const st = img.getAttribute('style');
    if (st === null) canvas.removeAttribute('style');
    else if (canvas.getAttribute('style') !== st) canvas.setAttribute('style', st);
  };
  if (typeof MutationObserver !== 'undefined') new MutationObserver(mirror).observe(img, { attributes: true, attributeFilter: ['class', 'style'] });
  const showCanvas = () => {
    if (canvas.isConnected || !img.parentNode) return;
    mirror();
    img.replaceWith(canvas);
  };
  const live = () => img.isConnected || canvas.isConnected;
  /** 반복 동작만 돌 때 그리지 않는 프레임을 건너뛰는 타이머 (C.882 — 창 열 때 끊김: 방 대기 중 캔버스가 매 프레임 메인 프레임·커밋을 일으켰다) */
  let idleCancel: (() => void) | null = null;
  const fireIdle = (): void => {
    idleCancel = null;
    if (!raf) raf = requestAnimationFrame(tick);
  };
  const tick = (now: number) => {
    raf = 0;
    if (!live()) return; // 화면에서 빠졌으면 멈춘다
    // 창이 열려 있으면 대기 동작은 지금 장으로 멈춘다 — 시계도 세우고(닫으면 그 자세부터 이어서) 창이 닫히는 즉시 다시 깨어난다 (C.883).
    // 한 번 동작(먹기·맞음 등)은 끝까지 그대로 돈다
    if (player.looping && typeof setTimeout !== 'undefined' && rigFrozenByWindow(canvas.isConnected ? canvas : img)) {
      last = 0;
      idleCancel = sleepWhileWindowOpen(fireIdle);
      return;
    }
    const dt = last ? Math.min(100, Math.max(0, now - last)) : 0;
    last = now;
    player.advance(dt);
    if (now - lastDraw >= MIN_FRAME_MS) {
      // 불투명한 창에 완전히 가려졌으면 그리지 않고 그린 셈 친다 — 시계·동작은 그대로 흐르고, 창이 닫히면 다음 장부터 지금 자세로 (C.882)
      if (coveredNow(canvas.isConnected ? canvas : img, now)) lastDraw = now;
      else if (draw()) lastDraw = now;
    }
    if (!(player.active || (fx && !fxStill))) return; // 이펙트 층은 가만히 있어도 탄다
    // 반복 동작(대기)만 돌면 어차피 33ms 마다 한 장만 그린다 — 그 사이 프레임은 깨우지 않고 기다렸다 그릴 프레임에 rAF (모양·속도 같음, 메인 프레임 절반).
    // 한 번 동작(공격·맞음 — 타격 시각)은 지금처럼 매 프레임
    const wait = MIN_FRAME_MS - (now - lastDraw) - RIG_IDLE_WAIT_SLACK_MS;
    if (player.looping && wait > 0 && typeof setTimeout !== 'undefined') {
      idleCancel = waitIdle(wait, fireIdle);
      return;
    }
    raf = requestAnimationFrame(tick);
  };
  const wake = () => {
    if (idleCancel) {
      // 대기 중 새 동작: 기다리지 않고 다음 프레임부터 (시계는 이어서 — 기다린 시간도 dt 로 들어간다)
      idleCancel();
      fireIdle();
      return;
    }
    if (raf || typeof requestAnimationFrame === 'undefined') return;
    last = 0;
    lastDraw = -Infinity;
    raf = requestAnimationFrame(tick);
  };
  const player = createRigPlayer(rig, motions, wake);
  // 새 동작은 시작한 순간부터 센다 (GDD 224장 보충, C.385): 돌던 재생(대기 등) 중 프레임 사이(타이머 등)에서 play 하면 다음 프레임 dt 가
  // play 전 시간까지 넣어 타격 프레임이 최대 한 프레임 일찍 왔다(덩치 공격2 213ms → 200ms 실측). play 순간을 기준으로 다시 잡는다
  const play0 = player.play.bind(player);
  player.play = (a, o) => {
    const r = play0(a, o);
    if (r && last && typeof performance !== 'undefined') last = performance.now();
    return r;
  };
  // 기본 정지 모습 스냅숏 (C.563): 대기 동작 첫 자세(t = 0)를 따로 한 번만 그린다. 부위 그림이 다 와야 그린다
  let rest: HTMLCanvasElement | null = null;
  const restSnap = (): HTMLCanvasElement | null => {
    if (rest) return rest;
    if (typeof document === 'undefined' || layers.some((l) => !l.im.complete || !l.im.naturalWidth)) return null;
    const c = document.createElement('canvas');
    c.width = canvas.width;
    c.height = canvas.height;
    const rc = c.getContext('2d');
    if (!rc) return null;
    applyTint();
    const idleId = rigMotionIds('idle', motions)[0] ?? RIG_ACTION_FALLBACK.idle?.find((id) => motions[id]);
    const motion = idleId ? motions[idleId] : undefined;
    const mats = boneMatrices(rig, motion ? samplePose(rig, motion, 0, 0) : {}, body);
    rc.save();
    rc.beginPath();
    rc.rect(0, 0, c.width, clipH * K);
    rc.clip();
    rc.imageSmoothingEnabled = false;
    for (const l of orderLayers(layers.map((x) => ({ ...x, slot: x.layer.slot })), motion)) {
      const m = layerMatrix(rig, mats, l.layer, motion);
      rc.setTransform(m[0] * K, m[1] * K, m[2] * K, m[3] * K, (m[4] - vx) * K, (m[5] - vy) * K);
      rc.drawImage(l.src, 0, 0);
    }
    rc.restore();
    rest = c;
    return rest;
  };
  setRigRestSnapshot(img, restSnap);
  setRigRestSnapshot(canvas, restSnap);
  // 부위 그림이 다 오면 한 번 그린다(그 전엔 정지 그림 src 그대로). 캐시에 다 있으면 load 가 부위 수만큼 이어 오므로 이미 그려 끼웠으면 건너뛴다 — 다음 장은 tick 이 그린다
  for (const { im } of layers) im.addEventListener('load', () => { if (!raf && !canvas.isConnected) draw(); if (fx && !fxStill) wake(); }, { once: true });
  return player;
}
