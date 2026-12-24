// 프레임 애니 재생기 (GDD 26장, C.55): 그림 한 장(<img>)의 src 를 프레임 이미지로 바꿔 가며 보여 준다.
// 동작마다 있는 것만 돈다 — 없는 동작은 play()가 null 을 돌려주니 호출하는 쪽이 기존 연출(몸통박치기·흔들림·이동 방식)을 쓴다.
// 좌우 반전·윤곽·색조는 <img> 의 CSS 가 하므로 그대로 따라온다(src 만 바꾼다). 코어(createAnimPlayer)는 DOM 없이 돌아 테스트한다.
import { clipDurationMs, clipHitMs, frameAt, hasAnims, type AnimAction, type AnimClip, type AnimSet } from '../../data/art/anim';
import type { FamilyMotionKind } from '../../engine/faction';
import type { ArtUrls } from '../../data/art/manifest';
import { rigPack } from '../../data/art/rig/pose';
import { bindRigAnim, RIG_ACTIONS } from './rigAnim';

export interface AnimHost {
  /** 보일 프레임 주소를 넘긴다 (같은 주소를 또 넘겨도 된다) */
  show(url: string): void;
}

export interface PlayOptions {
  /** 타격 프레임이 올라온 순간 (피해 숫자 타이밍) */
  onHit?: () => void;
  /** 끝났을 때 (hold 동작은 마지막 장을 보인 채로) */
  onEnd?: () => void;
  /** 타격 순간부터 재생 (GDD 117장 3, 블록 즉발): 휘두른 끝에서 시작해 되돌아온다. onHit 은 바로. 돌려주는 길이는 남은 길이, 타격 시각 0 */
  fromHit?: boolean;
  /** 타격이 이 ms(1배) 뒤에 오게 시작 위치를 맞춘다 (GDD 214장, C.357 — 엔진 피해 시각에 맞추기): 동작의 타격 시각이 더 늦으면 앞부분을 건너뛰고, 더 이르면 그만큼 기다렸다(첫 장을 보인 채) 시작한다. fromHit 보다 우선. 0 = fromHit 과 같다 */
  hitInMs?: number;
  /** 계열 몸동작 (GDD 118장 2): 종이인형은 이 묶음의 동작을 쓴다(없으면 action 그대로). 프레임 그림은 무시 */
  motion?: FamilyMotionKind;
  /** 종이인형 동작 고정 (GDD 181장, 종족 설정 tiers[].rigMotion): 그 동작이 있으면 그것만(motion 묶음·action 대신). 프레임 그림은 무시 */
  rigMotion?: string;
  /** 이 길이(ms, 1배)를 넘지 않게 줄여 재생 (GDD 7절 v6.106 '블록 모션 길이 통일', C.476): 고른 동작(변형 포함)이 이보다 길면 재생 빠르기만 올려 이 길이로 — 그림·타격 비율 그대로.
   *  **늘이지는 않는다**(배율 하한 1배, GDD 7절 v6.167, C.519): 더 짧은 동작은 원래 속도로 끝까지 재생하고 쉬는 동작(idle)으로 돌아간다.
   *  hitInMs·돌려주는 길이·타격 시각도 이 맞춘 시간 기준. 없으면 동작 길이 그대로 */
  lengthMs?: number;
  /** 준비 동작 길이 (GDD 7절 v6.320 '바라처럼 준비 → 타격 → 돌아옴', C.610): 처음부터 재생해 타격이 이 ms(1배) 뒤에 오게 — 타격 앞(준비 동작)만 늘이거나 줄이고,
   *  타격 뒤(돌아오는 동작)는 원래 빠르기(lengthMs 맞춤이 있으면 그 빠르기). 그림에 타격 앞이 없으면(타격 = 첫 장) 첫 장으로 그만큼 기다린다. hitInMs·fromHit 보다 우선 */
  windupMs?: number;
  /** 타격 뒤에 더할 시간 (ms, 1배 — 짧은 블록 동작의 남는 시간): 돌아오는 동작(타격 뒤)을 그만큼 느리게 재생해 채운다 — 멈춰 서지 않음
   *  (GDD 7-2 v6.392 사용자 2026-12-06 "멀뚱히 멈춰있잖아 … 모션 속도를 천천히 돌리면 되잖아", C.665 — 옛 C.610 '타격 자세 멈춤' 폐기). 타격 뒤 장면이 없는 동작만 타격 장으로 멈춤 */
  afterHitHoldMs?: number;
}

export interface AnimPlayer {
  has(action: AnimAction): boolean;
  clip(action: AnimAction): AnimClip | undefined;
  /** 쉬는 동안 돌릴 동작(보통 idle, 걷는 중엔 move). 그 동작이 없으면 정지 그림 */
  setLoop(action: AnimAction | null): void;
  /** 한 번 재생(sleep 같은 반복 동작은 stop 할 때까지). 없는 동작이면 null — 호출하는 쪽이 기존 연출을 쓴다. 1배속 기준 길이·타격 시각(ms)을 돌려준다 */
  play(action: AnimAction, o?: PlayOptions): { durationMs: number; hitAtMs: number } | null;
  /** 재생하지 않고 그 동작의 길이·타격 시각(ms, 1배)만 (GDD 214장: 엔진 타격 지연을 실제 동작 데이터로). 변형이 여럿이면 타격이 가장 늦은 것. 없는 동작이면 null */
  peek(action: AnimAction, o?: Pick<PlayOptions, 'motion' | 'rigMotion' | 'lengthMs'>): { durationMs: number; hitAtMs: number } | null;
  /** 재생 중인 동작을 끝내고 쉬는 동작으로 돌아간다 */
  stop(): void;
  setRate(rate: number): void;
  setPaused(on: boolean): void;
  /** 시간을 dtMs 만큼 흘린다 (rAF 루프가 부른다, 테스트도 직접 부른다) */
  advance(dtMs: number): void;
  /** 지금 보이는 동작 (정지 그림이면 null) */
  readonly playing: AnimAction | null;
  /** 시간을 흘려야 하는 중인가 (반복·재생 중). 멈춰 있으면 루프가 쉰다 */
  readonly active: boolean;
  /** 지금 동작의 실제 재생 배율(1 = 원래 속도, 배속·길이 맞춤 포함) — 확인용 (GDD 7절 v6.167 '몸동작은 느리게 재생하지 않는다', C.519) */
  readonly playbackRate?: number;
}

/** 길이 맞춤 빠르기 (lengthMs, C.476): 길이 ÷ 맞출 길이 — 짧은 동작은 느리게, 긴 동작은 빠르게 = 맞출 길이를 꽉 채운다
 *  (GDD 7절 v6.295 '블록 시간줄 = 선딜·타격·후딜을 모션이 꽉 채움', C.603 — 옛 v6.167 '하한 1배·남는 시간 기본 대기' 폐기) */
export function fitRate(durationMs: number, lengthMs: number | undefined): number {
  return lengthMs && lengthMs > 0 && durationMs > 0 ? durationMs / lengthMs : 1;
}

export function createAnimPlayer(anims: AnimSet, still: string | null, host: AnimHost, wake: () => void = () => {}): AnimPlayer {
  let loopAction: AnimAction | null = null;
  let cur: AnimClip | null = null;
  /** rest = 쉬는 동작(반복 또는 정지) / once = play() 로 재생 중 / held = hold 동작이 마지막 장에 머무는 중 */
  let phase: 'rest' | 'once' | 'held' = 'rest';
  let curOpts: PlayOptions = {};
  let elapsed = 0;
  let hitFired = true;
  /** 이긴/진 뒤에는 늦게 도착한 맞음·공격 애니가 마지막 장면을 덮지 않는다 (stop() 으로 풀린다) */
  let locked = false;
  let rate = 1;
  /** 길이 맞춤 빠르기 (lengthMs — 동작 길이 ÷ 맞출 길이), 쉬는 동작은 1 */
  let fit = 1;
  /** 타격 앞 빠르기 (windupMs, C.610) — 없으면 fit · 타격 시각(동작 ms) */
  let preFit = 1;
  let curHit = 0;
  /** 타격 뒤 빠르기 (afterHitHoldMs → 돌아오는 동작을 느리게, C.665) — 없으면 fit */
  let postFit = 1;
  /** 타격 뒤 남은 멈춤 (ms) — 타격 뒤 장면이 없는 동작만 (C.610 → C.665) */
  let holdLeft = 0;
  let paused = false;
  let shown = '';

  const show = (url: string | null | undefined) => {
    if (url && url !== shown) {
      shown = url;
      host.show(url);
    }
  };
  /** 쉬는 동작으로: 반복 동작이 있으면 그걸, 없으면 정지 그림 */
  const settle = () => {
    cur = loopAction ? anims[loopAction] ?? null : null;
    phase = 'rest';
    curOpts = {};
    fit = 1;
    preFit = 1;
    postFit = 1;
    holdLeft = 0;
    elapsed = 0;
    hitFired = true;
    show(cur ? cur.frames[0] : still);
  };

  const self: AnimPlayer = {
    has: (a) => !!anims[a],
    clip: (a) => anims[a],
    setLoop(action) {
      loopAction = action && anims[action] ? action : null;
      if (phase === 'rest') {
        settle();
        wake();
      }
    },
    play(action, o = {}) {
      const c = anims[action];
      if (!c) return null;
      if (locked && action !== 'win' && action !== 'lose') return { durationMs: clipDurationMs(c), hitAtMs: clipHitMs(c) };
      locked = action === 'win' || action === 'lose';
      cur = c;
      phase = 'once';
      curOpts = o;
      const hitAt = clipHitMs(c);
      const dur = clipDurationMs(c);
      fit = fitRate(dur, o.lengthMs);
      preFit = fit;
      curHit = hitAt;
      holdLeft = 0;
      postFit = fit;
      // 준비 동작 길이 (C.610): 처음부터 — 타격 앞만 windupMs 에 맞춘 빠르기, 타격 뒤는 fit. 타격 앞이 없으면 첫 장으로 기다림
      const wu = o.windupMs !== undefined ? Math.max(0, o.windupMs) : null;
      if (wu !== null && hitAt > 0) preFit = wu > 0 ? hitAt / wu : fit;
      // 시작 위치 (GDD 214장): hitInMs 가 있으면 타격이 그때 오게(음수 = 기다림), fromHit 은 타격부터
      const start = wu !== null ? (hitAt > 0 ? 0 : -wu * fit) : o.hitInMs !== undefined ? hitAt - Math.max(0, o.hitInMs) * fit : o.fromHit ? hitAt : 0;
      elapsed = start;
      // 남는 시간 = 돌아오는 동작을 느리게 (C.665): 타격 뒤 구간 재생 시간 = 원래 ÷ fit + held. 타격 뒤 장면이 없으면 옛 멈춤
      const postLen = Math.max(0, dur - Math.max(start, hitAt));
      const held = Math.max((-0.9 * postLen) / fit, o.afterHitHoldMs ?? 0); // 음수 = 빨리 돌아옴(장비 '모션 시간')
      if (held !== 0) {
        if (postLen > 0) postFit = postLen / (postLen / fit + held);
        else holdLeft = held;
      }
      hitFired = start >= hitAt && !(wu !== null && hitAt <= 0 && wu > 0);
      show(c.frames[frameAt(c, Math.max(0, elapsed)).index]);
      if (hitFired) o.onHit?.();
      wake();
      if (wu !== null && hitAt > 0) return { durationMs: hitAt / preFit + held + (dur - hitAt) / fit, hitAtMs: hitAt / preFit };
      return { durationMs: (dur - start) / fit + held, hitAtMs: (hitAt - start) / fit };
    },
    peek(action, o = {}) {
      const c = anims[action];
      if (!c) return null;
      const dur = clipDurationMs(c);
      const f = fitRate(dur, o.lengthMs);
      return { durationMs: dur / f, hitAtMs: clipHitMs(c) / f };
    },
    stop() {
      locked = false;
      settle();
      wake();
    },
    setRate(r) {
      rate = r > 0 ? r : 1;
    },
    setPaused(on) {
      paused = on;
      if (!on) wake();
    },
    advance(dtMs) {
      if (paused || !cur || phase === 'held') return;
      let dt = dtMs * rate;
      // 타격 자세 멈춤 (C.610): 타격 뒤 장면이 없는 동작만 — 그 밖은 postFit 로 돌아오는 동작을 느리게(C.665)
      if (phase === 'once' && holdLeft > 0 && hitFired && elapsed >= curHit) {
        const use = Math.min(holdLeft, dt);
        holdLeft -= use;
        dt -= use;
        if (dt <= 0) return;
      }
      elapsed += dt * (phase === 'once' ? (elapsed >= 0 && elapsed < curHit ? preFit : elapsed >= curHit ? postFit : fit) : 1);
      const f = frameAt(cur, elapsed);
      show(cur.frames[f.index]);
      if (!hitFired && elapsed >= 0 && f.index >= cur.hitFrame) {
        hitFired = true;
        curOpts.onHit?.();
      }
      if (f.done) {
        const end = curOpts.onEnd;
        if (cur.mode === 'hold') {
          phase = 'held'; // 마지막 장 유지 (승리·패배) — stop() 으로 풀린다
          curOpts = {};
        } else settle();
        end?.();
      }
    },
    get playing() {
      return cur ? cur.action : null;
    },
    get playbackRate() {
      return rate * (phase === 'once' ? (elapsed >= 0 && elapsed < curHit ? preFit : elapsed >= curHit ? postFit : fit) : 1);
    },
    get active() {
      return !paused && !!cur && phase !== 'held';
    },
  };
  settle();
  return self;
}

// ───────────────────────── DOM 연결 ─────────────────────────

const registry = new WeakMap<Element, AnimPlayer>();

/** 요소에 붙은 재생기 (없으면 null) */
export function animOf(node: Element | null | undefined): AnimPlayer | null {
  return (node && registry.get(node)) ?? null;
}

/** 참조를 쥐어 둬 브라우저 캐시에서 빠지지 않게 한다. C.139 (GDD 88장 5): 주소마다 한 장만 — 같은 애니를 여러 번 바인딩해도 늘지 않는다 */
const preloaded = new Map<string, HTMLImageElement>();
/** 미리 불러 둔 프레임 그림 수 (테스트용) */
export const preloadedCount = (): number => preloaded.size;

/** 프레임 그림을 미리 불러와 처음 재생할 때 깜빡이지 않게 한다 */
export function preloadFrames(anims: AnimSet): void {
  if (typeof Image === 'undefined') return;
  for (const c of Object.values(anims)) {
    for (const url of c.frames) {
      if (preloaded.has(url)) continue;
      const img = new Image();
      img.src = url;
      void img.decode?.().catch(() => {});
      preloaded.set(url, img);
    }
  }
}

/**
 * <img> 에 재생기를 붙이고 owner 요소(캐릭터 버튼·내 그림·적 상자…)에 등록한다. 프레임 애니가 하나도 없으면 아무것도 하지 않고 null.
 * owner 에는 `has-anim` 과 동작별 `has-anim-<동작>` 클래스가 붙어 CSS 가 겹치는 가짜 움직임(걸음 흔들림)을 끈다.
 */
export function bindAnim(owner: HTMLElement, img: HTMLImageElement, art: ArtUrls | null): AnimPlayer | null {
  // 종이인형 그림(GDD 96장 30): 뼈대 동작으로 움직인다
  if (art?.rig && typeof document !== 'undefined') {
    const pack = rigPack(art.rig.rigId); // 뼈대(사람형·뱀형, GDD 115-A 100)
    const player = bindRigAnim(img, pack.rig, pack.motions, art.rig.look, art.rig.partBase, pack.sets, art.tint); // tint = 적 속성 색(C.546)
    registry.set(owner, player);
    owner.classList.add('has-anim');
    for (const a of Object.keys(RIG_ACTIONS)) owner.classList.add(`has-anim-${a}`);
    return player;
  }
  if (!art?.anims || !hasAnims(art.anims) || !art.src) return null;
  preloadFrames(art.anims);
  let raf = 0;
  let last = 0;
  const tick = (now: number) => {
    raf = 0;
    if (!img.isConnected) return; // 화면에서 빠졌으면 멈춘다
    const dt = last ? Math.min(100, now - last) : 0;
    last = now;
    player.advance(dt);
    if (player.active) raf = requestAnimationFrame(tick);
  };
  const wake = () => {
    if (raf || typeof requestAnimationFrame === 'undefined') return;
    last = 0;
    raf = requestAnimationFrame(tick);
  };
  const player = createAnimPlayer(art.anims, art.src, { show: (u) => { img.src = u; } }, wake);
  registry.set(owner, player);
  owner.classList.add('has-anim');
  for (const a of Object.keys(art.anims)) owner.classList.add(`has-anim-${a}`);
  return player;
}

/**
 * 두 몸 재생기를 하나로 (C.465 — 해방 중 바꿔 입는 종이인형 몸, 무월): useAlt() 가 참이면 alt 가 동작을 받고 아니면 base.
 * 쉬는 동작·멈춤·속도는 둘 다에 걸어 바꿔 입는 순간 같은 쉬는 동작으로 이어진다. base 가 없으면(그림 없는 몸) 꺼져 있는 동안 '동작 없음'
 */
export function switchAnim(base: AnimPlayer | null, alt: AnimPlayer, useAlt: () => boolean): AnimPlayer {
  const cur = (): AnimPlayer | null => (useAlt() ? alt : base);
  const both = (f: (p: AnimPlayer) => void): void => {
    if (base) f(base);
    f(alt);
  };
  return {
    has: (a) => cur()?.has(a) ?? false,
    clip: (a) => cur()?.clip(a),
    setLoop: (a) => both((p) => p.setLoop(a)),
    play: (a, o) => cur()?.play(a, o) ?? null,
    peek: (a, o) => cur()?.peek(a, o) ?? null,
    stop: () => both((p) => p.stop()),
    setRate: (r) => both((p) => p.setRate(r)),
    setPaused: (on) => both((p) => p.setPaused(on)),
    advance: (dt) => cur()?.advance(dt),
    get playing() { return cur()?.playing ?? null; },
    get active() { return (base?.active ?? false) || alt.active; },
    get playbackRate() { return cur()?.playbackRate ?? 1; },
  };
}
