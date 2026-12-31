// 이펙트 하나씩 띄우기 (타격 자국·날아가는 것·이름·도트) (attackFx.ts 에서 나눔, C.940)

import type { AttackFxKind } from '../../engine/faction';
import type { AnimAction } from '../../data/art/anim';
import { fxSheetName, mountPixelFx, pixelFxKeyframes, pixelFxTransform, sheetDurationMs } from '../bha/pixelFx';
import { flyPoint, hasPixelStage, type PixelInst, type PixelPlan } from '../pixelAttack';
import type { AnimPlayer } from '../bha/animPlayer';
import { ATTACK_FX, FX_SAFETY_MS, SKILL_NAME_MS, type AttackFxLevel, type AttackTier } from '../attackFxConfig';
import { type PendingBody, type AttackActor, canPlayHitAnim, canAnimate, offsetOrigin, JAW_SVG, MARK_SVG, ORB_SVG } from './types';
import { leftInCommon, hitPlan, scaled } from './plan';
import type { Side, AttackCue, NameCue } from './cue';
import { nameFit, nameRoom } from './nameFit';
import { peekStep } from './timing';
import { fxTime, type FxFit } from './contact';
import type { AttackCtx } from './ctx';

/** 이펙트 하나씩 띄우기 (타격 자국·날아가는 것·이름·도트) */
export function setupSpawn(ctx: AttackCtx): void {
  const { opts } = ctx;
  const live = new Set<Animation>();
  let naming = 0;
  ctx.rate = 1;
  ctx.paused = false;
  ctx.mode = opts.mode;
  const unit = () => opts.unit?.() ?? 1;
  const pendingBodies = new Map<number, PendingBody>();
  /** 지금 재생 중(또는 시작 대기 중)인 블록 연결 동작: 줄 번호 · 지금 동작 빠르기 · 빨리 감기 배율 */
  ctx.chainNow = null;

  const track = (a: Animation): Animation => {
    live.add(a);
    a.playbackRate = ctx.rate;
    if (ctx.paused) a.pause();
    // 시작 시각 = 이 프레임 시각 (GDD 224장 3, C.367): 그냥 두면 다음 프레임부터 흘러(대기 시작) 타격·맞음 반응이 엔진 착탄(같은 프레임 시계)보다 1~2 프레임 늦다
    else if (typeof document !== 'undefined' && document.timeline?.currentTime != null) a.startTime = document.timeline.currentTime;
    const drop = () => live.delete(a);
    a.addEventListener('finish', drop);
    a.addEventListener('cancel', drop);
    return a;
  };

  /** 서로 사이 간격(px, 레이아웃 기준 = 화면 배율의 영향을 받지 않는 좌표).
   *  나·적이 서로 다른 틀(유닛 칸) 안에 있어도 맞게, 둘의 공통 offsetParent 까지 offsetLeft 를 더해 잰다 (C.162 — v2 화면에서 간격이 0 으로 재져 돌진이 사라졌다) */
  const gapOf = (from: AttackActor, to: AttackActor): number => {
    const a = from.root;
    const b = to.root;
    const dx = Math.abs((leftInCommon(b, a) + b.offsetWidth / 2) - (leftInCommon(a, b) + a.offsetWidth / 2));
    return Math.max(0, dx - (a.offsetWidth + b.offsetWidth) / 2 + Math.min(a.offsetWidth, b.offsetWidth) * 0.5);
  };

  const hit = (target: AttackActor, level: AttackFxLevel, guardedOf: boolean | (() => boolean), delayMs: number): void => {
    // 맞는 순간의 동작을 보고 정한다(그 사이 공격을 시작했을 수 있다)
    if (delayMs > 0) return void after(target.body, delayMs, () => hit(target, level, guardedOf, 0));
    const guarded = typeof guardedOf === 'function' ? guardedOf() : guardedOf; // 막았나 = 맞는 순간의 판정 (GDD 245장 3)
    if (opts.onHitFrame) opts.onHitFrame(target === opts.player ? 'player' : 'enemy', guarded, (Object.keys(ATTACK_FX) as AttackTier[]).find((k) => ATTACK_FX[k] === level) ?? '?');
    // 맞음 애니가 있고 대기·이동 중이면 흔들림 대신 그 애니 (막았을 땐 기존 막기 표시).
    // 공격·특수 모션 중이면 끊지 않고 깜빡임·작은 흔들림만 (GDD 117장 2). 맞음 애니가 없으면 아래 기존 흔들림
    const hitAnim = target.anim;
    const midSwing = !!hitAnim && !canPlayHitAnim(hitAnim.playing);
    if (!guarded && hitAnim?.has('hit') && !midSwing) {
      hitAnim.play('hit');
      return;
    }
    const plan = hitPlan(scaled(level, unit()), (target.dir * -1) as 1 | -1, ctx.mode, guarded || midSwing);
    // composite add: 맞는 쪽 원래 filter(적 윤곽 빛 drop-shadow)를 지우지 않고 흰 깜빡임을 덧붙인다 (지우면 검은 실루엣이 배경에 묻힌다)
    const opt: KeyframeAnimationOptions = { duration: plan.durationMs, easing: 'linear', fill: 'none', composite: 'add' };
    track(target.body.animate(plan.blink, opt));
    if (plan.keyframes.some((f) => f.transform !== plan.keyframes[0]!.transform)) track(target.body.animate(plan.keyframes, opt));
  };

  /** ms(1배 기준) 뒤에 fn: 연출과 같이 배속·일시정지를 따른다 (빈 애니메이션의 끝을 기다린다) */
  const after = (host: HTMLElement, ms: number, fn: () => void): void => {
    if (!canAnimate(host)) return void window.setTimeout(fn, ms);
    const a = track(host.animate([{}, {}], { duration: Math.max(1, ms) }));
    let fired = false;
    const go = () => {
      if (fired) return;
      fired = true;
      fn();
    };
    a.addEventListener('finish', go);
    a.addEventListener('cancel', go);
  };

  /** 레이어 안 좌표의 요소 중심·크기 (화면 배율·회전과 무관한 레이아웃 좌표).
   *  C.63(GDD 28장 11번): 화면 좌표(getBoundingClientRect)는 세로 회전 출력(16-6, 기기 90° 회전)에서 "적 쪽"이 화면 아래가 되어
   *  빔·투사체가 아래로 나갔다 → offset 체인(레이아웃 좌표, 변환 없음)으로 잰다. offset 이 없는 요소(SVG 등)만 예전 방식 */
  const boxIn = (layer: HTMLElement, n: HTMLElement): { x: number; y: number; w: number; h: number } => {
    const a = offsetOrigin(n);
    const l = offsetOrigin(layer);
    if (a && l && a.root === l.root) return { x: a.x - l.x + n.offsetWidth / 2, y: a.y - l.y + n.offsetHeight / 2, w: n.offsetWidth, h: n.offsetHeight };
    const L = layer.getBoundingClientRect();
    const r = n.getBoundingClientRect();
    const k = layer.offsetWidth > 0 && L.width > 0 ? layer.offsetWidth / L.width : 1;
    return { x: (r.left - L.left + r.width / 2) * k, y: (r.top - L.top + r.height / 2) * k, w: r.width * k, h: r.height * k };
  };

  /** 지금 놓는 효과의 공격 쪽 (계열 자국·투사체를 놓기 직전에 정한다) */
  ctx.spawnSide = 'player';
  /** 지금 놓는 효과의 단계 고유 모양 (C.63) */
  ctx.spawnLook = null;

  /** 효과 하나를 레이어에 놓는다: kind 모양, (x,y) 중심, size 한 변. 끝나면 지운다 */
  const spawn = (layer: HTMLElement, cls: string, html: string, x: number, y: number, w: number, h: number, frames: Keyframe[], ms: number, delay: number, color?: string): HTMLElement => {
    const n = document.createElement('div');
    n.className = `bha-afx ${cls}${ctx.spawnLook ? ` bha-afx--look-${ctx.spawnLook}` : ''}`;
    n.setAttribute('aria-hidden', 'true');
    if (color) n.dataset.fam = color;
    n.dataset.side = ctx.spawnSide; // 공격 이펙트 색 꾸밈은 내 쪽(player)만 (GDD 25-9)
    n.innerHTML = html;
    // 시작 전(delay)에는 보이지 않게 기본 투명, 애니메이션이 시작돼야 나타난다
    n.style.cssText = `left:${(x - w / 2).toFixed(1)}px;top:${(y - h / 2).toFixed(1)}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px;opacity:0`;
    layer.append(n);
    const a = track(n.animate(frames, { duration: ms, delay, easing: 'linear', fill: 'forwards' }));
    const rm = () => n.remove();
    a.addEventListener('finish', rm);
    a.addEventListener('cancel', rm);
    window.setTimeout(rm, (ms + delay) / ctx.rate + FX_SAFETY_MS * 2);
    return n;
  };

  /** 계열 타격 자국 하나 (종류별 모양·움직임). dir = 공격 방향 */
  const mark = (layer: HTMLElement, kind: AttackFxKind, fam: string | undefined, at: { x: number; y: number; h: number }, scale: number, delay: number, dir: 1 | -1, ms: number, i: number): void => {
    const size = at.h * 0.62 * scale;
    const flip = dir < 0 ? -1 : 1;
    if (kind === 'bite') {
      // 위아래 턱이 닫힌다
      const w = size * 1.1;
      const h = size * 0.5;
      const close = (from: number): Keyframe[] => [
        { offset: 0, opacity: 0, transform: `translateY(${from}%) scaleY(${from < 0 ? 1 : -1})` },
        { offset: 0.15, opacity: 1, transform: `translateY(${from}%) scaleY(${from < 0 ? 1 : -1})`, easing: 'cubic-bezier(.6,0,1,.6)' },
        { offset: 0.45, opacity: 1, transform: `translateY(${from < 0 ? -48 : 48}%) scaleY(${from < 0 ? 1 : -1})` },
        { offset: 1, opacity: 0, transform: `translateY(${from < 0 ? -48 : 48}%) scaleY(${from < 0 ? 1 : -1})` },
      ];
      spawn(layer, 'bha-afx--jaw', JAW_SVG, at.x, at.y, w, h, close(-150), ms, delay, fam);
      spawn(layer, 'bha-afx--jaw', JAW_SVG, at.x, at.y, w, h, close(150), ms, delay, fam);
      return;
    }
    const rot = kind === 'claw' ? (i % 2 ? -14 : 8) * flip : kind === 'slash' ? (i % 2 ? 160 : 0) : 0;
    const frames: Keyframe[] =
      kind === 'claw' ? [
        { offset: 0, opacity: 0, transform: `scaleX(${flip}) rotate(${rot}deg) scale(.4)`, clipPath: 'inset(0 0 100% 0)' },
        { offset: 0.35, opacity: 1, transform: `scaleX(${flip}) rotate(${rot}deg) scale(1)`, clipPath: 'inset(0 0 0% 0)' },
        { offset: 1, opacity: 0, transform: `scaleX(${flip}) rotate(${rot}deg) scale(1.05)`, clipPath: 'inset(0 0 0% 0)' },
      ]
      : kind === 'slash' ? [
        { offset: 0, opacity: 0, transform: `scaleX(${flip}) rotate(${rot - 70}deg) scale(.8)` },
        { offset: 0.3, opacity: 1, transform: `scaleX(${flip}) rotate(${rot}deg) scale(1)` },
        { offset: 1, opacity: 0, transform: `scaleX(${flip}) rotate(${rot + 20}deg) scale(1.08)` },
      ]
      : kind === 'impact' ? [
        { offset: 0, opacity: 1, transform: 'scale(.2)' },
        { offset: 0.5, opacity: 0.9, transform: 'scale(1)' },
        { offset: 1, opacity: 0, transform: 'scale(1.45)' },
      ]
      : [ // shot·beam 착탄: 터지는 빛
        { offset: 0, opacity: 1, transform: 'scale(.3)' },
        { offset: 0.4, opacity: 1, transform: 'scale(1)' },
        { offset: 1, opacity: 0, transform: 'scale(1.35)' },
      ];
    spawn(layer, `bha-afx--${kind}`, MARK_SVG[kind], at.x, at.y, size, size, frames, ms, delay, fam);
  };

  /** 투사체(탄)·광선(귀): 쏘는 쪽에서 맞는 쪽까지 */
  const missile = (layer: HTMLElement, kind: AttackFxKind, fam: string | undefined, from: { x: number; y: number; h: number }, to: { x: number; y: number; h: number }, delay: number, travel: number, scale: number): void => {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    if (kind === 'beam') {
      // 빛 구체를 모았다가 광선이 뻗는다
      const orb = from.h * 0.32 * scale;
      spawn(layer, 'bha-afx--orb', ORB_SVG, from.x, from.y, orb, orb, [
        { offset: 0, opacity: 0, transform: 'scale(.2)' },
        { offset: 0.6, opacity: 1, transform: 'scale(1)' },
        { offset: 1, opacity: 0, transform: 'scale(.6)' },
      ], travel + 120, delay, fam);
      const len = Math.hypot(dx, dy);
      const thick = Math.max(6, from.h * 0.1 * scale);
      // 왼쪽으로 쏠 때(dx < 0)는 오른쪽 끝(쏘는 쪽)을 기준점으로, 뒤집힌 방향의 각도만큼만 돌린다 (C.216 — 180° 돌리면 광선이 반대쪽으로 뻗었다)
      const ang = (Math.atan2(dx >= 0 ? dy : -dy, dx >= 0 ? dx : -dx) * 180) / Math.PI;
      const b = spawn(layer, 'bha-afx--ray', '', from.x + dx / 2, from.y + dy / 2, len, thick, [
        { offset: 0, opacity: 0, transform: `rotate(${ang}deg) scaleX(0)` },
        { offset: 0.25, opacity: 1, transform: `rotate(${ang}deg) scaleX(1)` },
        { offset: 0.7, opacity: 1, transform: `rotate(${ang}deg) scaleX(1) scaleY(.6)` },
        { offset: 1, opacity: 0, transform: `rotate(${ang}deg) scaleX(1) scaleY(.2)` },
      ], travel + 260, delay + travel * 0.5, fam);
      b.style.transformOrigin = dx >= 0 ? '0% 50%' : '100% 50%';
      return;
    }
    // 탄: 구체가 날아간다
    const orb = from.h * 0.26 * scale;
    spawn(layer, 'bha-afx--orb', ORB_SVG, from.x, from.y, orb, orb, [
      { offset: 0, opacity: 0, transform: 'translate(0,0) scale(.4)' },
      { offset: 0.12, opacity: 1, transform: 'translate(0,0) scale(1)' },
      { offset: 1, opacity: 1, transform: `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px) scale(1.1)` },
    ], travel, delay, fam);
  };

  /** 기술 이름을 장면 위쪽 가운데에 크게 (flash 모드면 움직임 없이 나타났다 사라짐) */
  const showName = (layer: HTMLElement, cue: NameCue): void => {
    const n = document.createElement('div');
    n.className = `bha-afx-name${cue.ult ? ' is-ult' : ''}${(cue.stage ?? 1) >= 3 ? ' is-big' : ''}`;
    n.setAttribute('aria-hidden', 'true');
    n.textContent = cue.name ?? '';
    if (cue.nameSub) {
      const sub = document.createElement('span');
      sub.className = 'bha-afx-name__sub';
      const dot = document.createElement('span');
      dot.textContent = ' · ';
      sub.append(dot, cue.nameSub);
      n.append(sub);
    }
    n.dataset.side = cue.side;
    layer.append(n);
    // 두 몸 사이보다 길면 체인 수를 아래 작은 줄로, 그래도 길면 글자를 줄인다 (C.1002)
    const foe = boxIn(layer, opts.enemy.body), me = boxIn(layer, opts.player.body);
    const room = nameRoom(layer.offsetWidth / 2, foe, me);
    n.style.setProperty('--afx-name-room', `${Math.floor(room)}px`);
    const fit = nameFit(room, !!cue.nameSub, (f) => {
      n.classList.toggle('is-stacked', f.stacked);
      if (f.size) n.dataset.fit = f.size;
      return n.offsetWidth;
    });
    n.classList.toggle('is-wrapped', fit.wrapped);
    const frames: Keyframe[] = ctx.mode === 'flash'
      ? [{ offset: 0, opacity: 0 }, { offset: 0.1, opacity: 1 }, { offset: 0.8, opacity: 1 }, { offset: 1, opacity: 0 }]
      : [
        { offset: 0, opacity: 0, transform: 'translate(-50%, -50%) scale(1.6)' },
        { offset: 0.12, opacity: 1, transform: 'translate(-50%, -50%) scale(1)', easing: 'ease-out' },
        { offset: 0.8, opacity: 1, transform: 'translate(-50%, -50%) scale(1)' },
        { offset: 1, opacity: 0, transform: 'translate(-50%, calc(-50% - 8px)) scale(.96)' },
      ];
    // 이름이 뜬 동안 장면 가운데 사건 로그(같은 내용)는 감춘다
    const host = layer.parentElement;
    naming++;
    host?.classList.add('has-afx-name');
    const a = track(n.animate(frames, { duration: SKILL_NAME_MS, easing: 'linear', fill: 'both' }));
    let gone = false;
    const rm = () => {
      if (gone) return;
      gone = true;
      n.remove();
      if (--naming <= 0) host?.classList.remove('has-afx-name');
    };
    a.addEventListener('finish', rm);
    a.addEventListener('cancel', rm);
    window.setTimeout(rm, SKILL_NAME_MS / ctx.rate + FX_SAFETY_MS * 2);
  };

  /** 도트 이펙트 한 조각 (GDD 이펙트 장): 바깥 상자가 자리·뒤집기·각도(날아가면 길을 따라), 안쪽이 시트 장면. 도구와 같은 식. 끝나는 시각(ms) */
  const pixelInst = (layer: HTMLElement, element: string, inst: PixelInst, from: AttackActor, to: AttackActor, fit: FxFit): number => {
    const L = inst.L;
    const s = opts.pixelSheet?.(fxSheetName(L.fx, L.color === 'element' ? element : null));
    if (!s) return 0;
    const sc = L.scale > 0 ? L.scale : 1;
    const w = s.frame[0] * sc;
    const h = s.frame[1] * sc;
    const wrap = document.createElement('div');
    wrap.className = 'bha-pxfx-wrap';
    wrap.setAttribute('aria-hidden', 'true');
    wrap.dataset.side = ctx.spawnSide;
    wrap.dataset.fx = s.name;
    wrap.style.cssText = `position:absolute;left:0;top:0;width:${w}px;height:${h}px;pointer-events:none;z-index:${(L.z ?? 3) * 10 + inst.layer}${L.opacity !== undefined && L.opacity < 1 ? `;opacity:${L.opacity}` : ''}`;
    const el = mountPixelFx(wrap, s, { cx: w / 2, cy: h / 2, scale: sc });
    layer.append(wrap);
    const sheetMs = sheetDurationMs(s) / inst.rate;
    // 닿기 전 구간을 빨리 감을 수 있다 (C.985): 장면 시각을 하나씩 시간줄에 옮긴다. 넉넉하면(k = 1) 원래 간격 그대로
    const delay = fxTime(fit, inst.start);
    const span = (ms: number): number => fxTime(fit, inst.start + ms) - delay;
    const warp = (frames: Keyframe[], ms: number): Keyframe[] => (fit.k === 1 ? frames : frames.map((f) => ({ ...f, offset: Math.min(1, span((f.offset as number) * ms) / Math.max(1e-6, span(ms))) })));
    const flipY = L.altFlip && inst.hit % 2 === 1;
    const tgt = boxIn(layer, to.body);
    const src = boxIn(layer, from.body);
    // 자리(dx·tx·ex)는 이펙트 배치 도구 기준(치는 쪽이 오른쪽에서 왼쪽을 향함) — 오른쪽을 향해 치는 쪽(적, GDD 227장)은 좌우를 뒤집는다
    const mx = from.dir < 0 ? 1 : -1;
    let total = sheetMs;
    if (inst.flightMs === null) {
      const a = L.anchor === 'attacker' ? src : tgt;
      wrap.style.transform = `translate(${(a.x + L.dx * mx - w / 2).toFixed(1)}px, ${(a.y + L.dy - h / 2).toFixed(1)}px) ${pixelFxTransform(from.dir < 0, flipY, L.angle)}`;
      total = span(sheetMs);
      track(el.animate(warp(pixelFxKeyframes(s, sc), sheetMs), { duration: total, delay, fill: 'forwards' }));
    } else {
      // 날아감: 치는 쪽(+dx,dy) → 도착(맞는 쪽 +tx,ty, 곡선 arc) → 사라지는 곳(도착 +ex,ey), 나는 동안 시트 반복
      const A = { x: src.x + L.dx * mx, y: src.y + L.dy };
      const B = { x: tgt.x + L.tx * mx, y: tgt.y + L.ty };
      const E = { x: B.x + L.ex * mx, y: B.y + L.ey };
      const ms1 = inst.flightMs;
      const v = Math.hypot(B.x - A.x, B.y - A.y) / ms1 || 1;
      const ms2 = Math.hypot(E.x - B.x, E.y - B.y) / v;
      total = ms1 + ms2;
      const N = 16;
      const frames: Keyframe[] = [];
      for (let k = 0; k <= N; k++) {
        const q = flyPoint(A, B, E, L.arc, (total * k) / N, ms1, ms2);
        const left = q.vx < 0;
        const rot = (L.face ? (left ? 180 - q.dir : q.dir) : 0) + L.angle;
        frames.push({ offset: k / N, transform: `translate(${(q.x - w / 2).toFixed(1)}px, ${(q.y - h / 2).toFixed(1)}px) ${pixelFxTransform(left, flipY, rot)}` });
      }
      wrap.style.transform = String(frames[0]!.transform);
      const flight = total;
      total = span(flight);
      track(wrap.animate(warp(frames, flight), { duration: total, delay, fill: 'forwards', easing: 'linear' }));
      track(el.animate(pixelFxKeyframes(s, sc), { duration: sheetMs, delay, iterations: Math.max(1, Math.ceil(total / sheetMs)), fill: 'forwards' }));
    }
    const life = track(wrap.animate([{}, {}], { duration: Math.max(1, delay + total) }));
    const rm = () => wrap.remove();
    life.addEventListener('finish', rm);
    life.addEventListener('cancel', rm);
    window.setTimeout(rm, (delay + total) / ctx.rate + FX_SAFETY_MS * 2);
    return delay + total;
  };

  /** 연결 동작: 차례로, 동작마다 빠르기(× 시전 속도 × 지금 배속), 끝나면 다음 동작. 종이인형은 동작 id(rigMotion), 프레임 그림은 그 동작 이름 */
  /** onFinalHit: 마지막 동작의 타격 프레임(재생기가 실제로 그 자세를 올린 순간)에 한 번 — 마무리 체인 착탄(GDD 224장 2) */
  /** motion (GDD 7-2 절충안, C.448): 엔진 줄 번호 · 빨리 감기 배율 · 첫 동작 앞에서 건너뛸 길이(ms, 1배) — 재생 중 hastenMotion 이 배율을 바꾼다 */
  const playChain = (anim: AnimPlayer, body: NonNullable<PixelPlan['body']>, swingProbe?: { side: Side; tier: string }, fromStart = false, onFinalHit?: () => void, onFirstHit?: () => void, motion?: { id: number; boost: number; skipMs: number; /** 첫 동작 타격이 지금부터 이 ms 뒤에 오게 (C.610): 앞은 첫 장(준비 자세)으로 기다렸다 원래 빠르기로 휘두른다 — '타격 프레임부터'도 무시 */ hitInMs?: number; /** 첫 동작 타격 뒤 타격 자세 멈춤 ms (C.610) */ holdMs?: number }): void => {
    const isRig = 'pose' in anim;
    let i = 0;
    const cs = motion ? (ctx.chainNow = { id: motion.id, anim, stepRate: 1, boost: motion.boost }) : null;
    const next = (): void => {
      if (i >= body.chain.length) {
        anim.setRate(ctx.rate);
        if (cs && ctx.chainNow === cs) ctx.chainNow = null;
        return;
      }
      if (cs && ctx.chainNow !== cs) return; // 다음 블록 몸동작이 덮었다
      const st = body.chain[i]!;
      const first = i === 0;
      const last = i === body.chain.length - 1;
      i++;
      const stepRate = (st.rate > 0 ? st.rate : 1) * body.speed;
      if (cs) cs.stepRate = stepRate;
      anim.setRate(ctx.rate * stepRate * (cs?.boost ?? 1));
      const onHit = swingProbe || (last && onFinalHit) || (first && onFirstHit)
        ? () => {
          if (swingProbe) opts.onSwingFrame?.(swingProbe.side, swingProbe.tier);
          if (first) onFirstHit?.();
          if (last) onFinalHit?.();
        }
        : undefined;
      const fromHit = first && body.bodyFromHit && !fromStart;
      // 앞 자르기 (GDD 7-2): 첫 동작을 skipMs(1배 몸 시간) × 빠르기만큼 앞에서 건너뛴다 — 타격 프레임은 넘지 않는다
      const skip = first && motion && motion.skipMs > 0 ? motion.skipMs * stepRate : 0;
      const peekHit = skip > 0 ? (isRig ? anim.peek('skill', { rigMotion: st.id }) : anim.peek(st.id as AnimAction))?.hitAtMs ?? null : null;
      // 블록 모션 길이 통일 (C.476): 고른 변형을 재기 값(가장 긴 변형) 길이에 맞춘다 — 시간줄 전체 배율은 body.speed 에 이미 있다
      const fitLen = body.fit ? peekStep(anim, st.id)?.durationMs : undefined;
      // 블록 시간줄 (GDD 7절 v6.320 '바라처럼 준비 → 타격 → 돌아옴', C.610): 첫 동작은 처음부터 — 준비 동작(타격 앞)을 엔진 타격 순간까지 늘이고, 타격 뒤 돌아오는 동작은 원래 빠르기
      const aimHit = first && motion?.hitInMs !== undefined ? Math.max(0, motion.hitInMs) * stepRate : null;
      const o = { ...(aimHit !== null ? { windupMs: aimHit, onEnd: next, onHit } : peekHit !== null ? { hitInMs: Math.max(0, (fromHit ? 0 : peekHit) - skip), onEnd: next, onHit } : { fromHit, onEnd: next, onHit }), ...(fitLen ? { lengthMs: fitLen } : {}), ...(last && motion?.holdMs ? { afterHitHoldMs: motion.holdMs * stepRate } : {}) }; // 남는 시간은 마지막 동작의 돌아오는 구간에 (C.985 — 옛: 첫 동작 뒤라 둘째 타격이 이펙트보다 한참 늦었다)
      const r = isRig ? anim.play('skill', { ...o, rigMotion: st.id }) : anim.play(st.id as AnimAction, o);
      if (!r) {
        if (first) onFirstHit?.();
        if (last) onFinalHit?.();
        next();
      }
    };
    next();
  };

  /** 이 블록 신호는 몸동작을 엔진 block-motion 에 맡기나 (도트 연결 동작이 있고, 엔진 줄 번호가 있고, 각본 마무리가 아님) — run() 의 chainBody 조건과 같다 */
  const defersBody = (cue: AttackCue): boolean => {
    if (cue.side !== 'player' || cue.motionId === undefined || cue.windup || cue.bodyWindup || !cue.pixel || ctx.mode === 'flash') return false;
    if (!opts.layer || !canAnimate(opts.layer) || !opts.player.anim) return false;
    return hasPixelStage(cue.pixel.stage, opts.bodySlot?.() ?? 'male');
  };

  Object.assign(ctx, { live, unit, pendingBodies, track, gapOf, hit, after, boxIn, mark, missile, showName, pixelInst, playChain, defersBody } satisfies Partial<AttackCtx>);
}
