// 전투 화면에 돌려주는 조작 (react·멈춤·정리) (attackFx.ts 에서 나눔, C.940)

import { fxSheetName, mountPixelFx, pixelFxKeyframes, sheetDurationMs } from '../bha/pixelFx';
import { bodyStartPlan } from '../pixelAttack';
import { FX_SAFETY_MS } from '../attackFxConfig';
import { type Side, attackCueOf } from './cue';
import { AttackQueue } from './queue';
import { blockBodyMs } from './timing';
import { fxRate } from './plan';
import type { AttackCtx } from './ctx';
import { canAnimate, type AttackFxDriver } from './types';

/** 전투 화면에 돌려주는 조작 (react·멈춤·정리) */
export function makeDriver(ctx: AttackCtx): AttackFxDriver {
  const { opts, live, pendingBodies, track, after, boxIn, playChain, defersBody, showName, run } = ctx;
  const queues: Record<Side, AttackQueue> = { player: new AttackQueue(run), enemy: new AttackQueue(run) };

  return {
    react(e, extra) {
      const cue = attackCueOf(e, opts.top, opts.familyFx, opts.heavyPixel);
      if (!cue) {
        extra?.onLand?.(); // 연출이 없는 사건이면 바로 닿은 것으로
        return false;
      }
      if (extra) Object.assign(cue, extra);
      const nm = opts.nameOf?.(e);
      if (nm) {
        cue.name = nm.name;
        if (nm.sub) cue.nameSub = nm.sub;
        if (nm.ult) cue.ult = true;
      }
      // 블록 모션 길이 통일 (GDD 7절 v6.106, C.476): 내 블록이면 실제 몸동작 길이 ÷ 기준 길이 = 재생 배율. 몸 그림이 없으면 그대로(길이 0 — 엔진도 줄에 안 세움)
      if (cue.side === 'player' && cue.chain !== undefined && opts.blockLength) {
        const target = opts.blockLength(cue.chain);
        const nat = target ? blockBodyMs(cue, opts.player.anim ?? null, opts.bodySlot?.() ?? 'male') : null;
        if (target && nat && nat.totalMs > 0) cue.pace = opts.blockPace?.({ total: nat.totalMs / 1000, hit: nat.hitMs / 1000 }, cue.chain) ?? nat.totalMs / (target * 1000);
      }
      // 블록 이펙트는 대기열 없이 바로 (GDD 7-2 '모션과 이펙트는 따로 계산', C.448): 몰아 써도 이펙트는 전부 보이고 겹쳐도 된다. 몸동작은 엔진 block-motion 때
      if (defersBody(cue)) {
        run(cue, () => {});
        return true;
      }
      queues[cue.side].push(cue);
      return true;
    },
    blockMotion(id, motionRate, trimSec, hitSec, holdSec) {
      const p = pendingBodies.get(id);
      if (!p) return;
      pendingBodies.delete(id);
      for (const k of [...pendingBodies.keys()]) if (k < id) pendingBodies.delete(k); // 앞 번호는 다시 오지 않는다
      queues.player.clear(); // 블록 모션 중엔 평타 없음 — 기다리던 평타 연출이 몸동작을 덮지 않게
      if (p.kind === 'clip') {
        // 스킬 동작 하나: 앞 trim 을 건너뛰고(타격 프레임은 남김) rate 배속
        const cs = (ctx.chainNow = { id, anim: p.anim, stepRate: 1, boost: motionRate });
        const pk = p.anim.peek(p.act, { motion: p.motion, rigMotion: p.rigMotion, lengthMs: p.lengthMs });
        p.anim.setRate(ctx.rate * motionRate);
        p.anim.play(p.act, {
          // 몸 타격 = 엔진 타격 순간 (C.610): 준비 동작(타격 앞)만 늘이고 돌아오는 동작은 원래 빠르기 — 옛 C.603 은 동작 전체를 늘여 마무리가 슬로우
          ...(hitSec !== undefined ? { windupMs: Math.max(0, hitSec * 1000), ...(holdSec ? { afterHitHoldMs: holdSec * 1000 } : {}) } : pk ? { hitInMs: Math.max(0, pk.hitAtMs - trimSec * 1000) } : {}),
          motion: p.motion, rigMotion: p.rigMotion, ...(p.lengthMs ? { lengthMs: p.lengthMs } : {}),
          ...(p.onHit ? { onHit: p.onHit } : {}),
          onEnd: () => {
            if (ctx.chainNow !== cs) return;
            ctx.chainNow = null;
            p.anim.setRate(ctx.rate);
          },
        });
        return;
      }
      ctx.chainNow = { id, anim: p.anim, stepRate: 1, boost: motionRate }; // 기다리는 동안 온 빨리 감기도 받는다
      // 엔진 타격 시각이 있으면 (C.610): 지금 바로 첫 동작을 처음부터 — 준비 동작을 그 순간까지 늘여 타격(타격 프레임부터 시작하던 조 할퀴기도 휘두르기를 보인다), 돌아오는 동작은 원래 빠르기
      if (hitSec !== undefined) {
        playChain(p.anim, p.body, p.probe, true, undefined, undefined, { id, boost: motionRate, skipMs: 0, hitInMs: Math.max(0, hitSec * 1000), ...(holdSec ? { holdMs: holdSec * 1000 } : {}) });
        return;
      }
      const { waitMs, skipMs } = bodyStartPlan(p.startAt, motionRate, trimSec * 1000);
      const go = () => {
        if (ctx.chainNow?.id !== id) return;
        playChain(p.anim, p.body, p.probe, false, undefined, undefined, { id, boost: ctx.chainNow.boost, skipMs });
      };
      if (waitMs < 1) go();
      else after(p.host, waitMs, go);
    },
    hastenMotion(id, motionRate) {
      if (!ctx.chainNow || ctx.chainNow.id !== id) return;
      ctx.chainNow.boost = motionRate;
      ctx.chainNow.anim.setRate(ctx.rate * ctx.chainNow.stepRate * motionRate);
    },
    setSpeed(speed) {
      ctx.rate = fxRate(speed);
      for (const a of live) a.playbackRate = ctx.rate;
      opts.player.anim?.setRate(ctx.rate);
      opts.enemy.anim?.setRate(ctx.rate);
    },
    setPaused(on) {
      ctx.paused = on;
      opts.player.anim?.setPaused(on);
      opts.enemy.anim?.setPaused(on);
      for (const a of live) {
        if (on) a.pause();
        else a.play();
      }
    },
    setMode(m) {
      ctx.mode = m;
    },
    showName({ name, sub, stage }) {
      if (opts.layer && canAnimate(opts.layer)) showName(opts.layer, { side: 'player', name, nameSub: sub, stage });
    },
    burst(sheet, element, side, scale = 2) {
      const layer = opts.layer;
      const s = opts.pixelSheet?.(fxSheetName(sheet, element));
      if (!layer || !s || ctx.mode === 'flash') return false;
      const to = side === 'enemy' ? opts.enemy : opts.player;
      const tgt = boxIn(layer, to.body);
      const w = s.frame[0] * scale;
      const h = s.frame[1] * scale;
      const wrap = document.createElement('div');
      wrap.className = 'bha-pxfx-wrap';
      wrap.setAttribute('aria-hidden', 'true');
      wrap.dataset.side = side;
      wrap.dataset.fx = s.name;
      // 몸 아래쪽(발밑 ¼)에 — 땅에서 솟는 자리 (전용 그림이 오면 픽셀FX 담당이 시트·자리를 바꾼다)
      wrap.style.cssText = `position:absolute;left:0;top:0;width:${w}px;height:${h}px;pointer-events:none;z-index:40;transform:translate(${(tgt.x - w / 2).toFixed(1)}px, ${(tgt.y + tgt.h / 4 - h / 2).toFixed(1)}px)`;
      const el = mountPixelFx(wrap, s, { cx: w / 2, cy: h / 2, scale });
      layer.append(wrap);
      const ms = sheetDurationMs(s) / ctx.rate;
      const a = track(el.animate(pixelFxKeyframes(s, scale), { duration: sheetDurationMs(s), fill: 'forwards' }));
      const rm = () => wrap.remove();
      a.addEventListener('finish', rm);
      a.addEventListener('cancel', rm);
      window.setTimeout(rm, ms + FX_SAFETY_MS * 2);
      return true;
    },
    destroy() {
      queues.player.clear();
      queues.enemy.clear();
      for (const a of [...live]) a.cancel();
      live.clear();
    },
  };
}
