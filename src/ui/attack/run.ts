// 공격 한 번 재생 (attackFx.ts 에서 나눔, C.940)

import { hasPixelStage, pixelPlan } from '../pixelAttack';
import { ATTACK_FX, FX_SAFETY_MS, GHOST_LAG_MS, HIT_FLASH_MIN_MS } from '../attackFxConfig';
import { type AttackCue, familyMotion, familyShakes, familyHits, landAtMs } from './cue';
import { canAnimate, animActionOf } from './types';
import { bodyPace, paced, scaled, type LungePlan, alignPlan, castPlan, lungePlan, reachOf, ghostOpacity, FINAL_HIT_SAFETY_MS } from './plan';
import { bodySwingMs, chainBodyHitMs, blockReactTimes, bodyLastHitMs } from './timing';
import { fitFxToHit, planContactMs } from './contact';
import type { AttackCtx } from './ctx';

/** 공격 한 번 재생 */
export function setupRun(ctx: AttackCtx): void {
  const { opts, unit, pendingBodies, track, gapOf, hit, after, boxIn, mark, missile, showName, pixelInst, playChain, defersBody } = ctx;
  const run = (cue: AttackCue, done: () => void): void => {
    const from = cue.side === 'player' ? opts.player : opts.enemy;
    const to = cue.side === 'player' ? opts.enemy : opts.player;
    const level = ATTACK_FX[cue.tier];
    // 닿는 순간 알림 (GDD 146장): 한 번만, 연출과 같이 배속·일시정지를 따른다 (안전장치 setTimeout 도 같이)
    let landed = !cue.onLand;
    const land = () => {
      if (landed) return;
      landed = true;
      cue.onLand!();
    };
    const landAt = (ms: number) => {
      if (landed) return;
      after(from.root, ms, land);
      window.setTimeout(land, ms / ctx.rate + FX_SAFETY_MS);
    };
    if (!canAnimate(from.root) || !canAnimate(to.body)) {
      done();
      land();
      return;
    }
    const layer = opts.layer && canAnimate(opts.layer) ? opts.layer : null;
    if (layer && cue.name) showName(layer, cue);
    // 프레임 애니(GDD 26장): 공격/특수 공격 동작이 있으면 그 애니를 재생하고 몸통박치기 돌진은 하지 않는다(위치 연출은 애니 안에 있다).
    // 타격 순간은 애니의 hit 프레임. 동작이 없으면 아래 기존 연출 그대로
    // 즉발(블록 공격, GDD 117장 3): 애니는 타격 순간부터(휘두른 끝 → 되돌아옴), 맞음 반응은 0ms
    const act = from.anim ? animActionOf(cue, (a) => from.anim!.has(a)) : null;
    // 블록 도트 연출 (이펙트 배치 도구 확정 값): 있으면 이펙트·맞음 반응·연결 동작을 그 계획대로 (모션 줄이기 = 번쩍임만이면 옛 방식)
    // 몸동작 칸: 내 공격 = 내 칸(남·여·프레임), 적 공격 = 적 칸(종이인형이면 남, 아니면 프레임 — 강적 강공격 연결 동작, GDD 227장 보충 4)
    const slot = cue.side === 'player' ? opts.bodySlot?.() ?? 'male' : from.anim && 'pose' in from.anim ? 'male' : 'frames';
    const px = cue.pixel && layer && ctx.mode !== 'flash' && hasPixelStage(cue.pixel.stage, slot) ? cue.pixel : null;
    // 블록 모션 길이 통일 (GDD 7절 v6.106, C.476): 몸동작에만 배율(pace). 이펙트·맞음 반응 시간줄은 늘 1배 (GDD 7절 v6.150, 사용자 2026-11-20, C.512) — 엔진 타격 지연 = 몸 몫 ÷ 배율 + 이펙트 몫
    // 몸동작은 느리게 재생하지 않는다 (배율 하한 1배, GDD 7절 v6.167, 사용자 2026-11-22·23, C.519): 기준보다 짧은 동작은 1배로 끝까지 → 남는 시간은 재생기가 기본 대기(idle)로 돌아가 채운다
    const pace = bodyPace(cue.pace);
    const pplan = px ? pixelPlan(px.stage, slot, pace) : null;
    const chainBody = pplan?.body && from.anim ? (cue.pace ? { ...pplan.body, fit: true } : pplan.body) : null;
    // 연결 동작을 처음부터 (GDD 224장 2): 첫 동작 휘두르기 길이만큼 이펙트·맞음 반응을 뒤로 — 몸의 타격 프레임 = 첫 맞음 반응
    const bodySwing = chainBody && (cue.bodyWindup || cue.windup) ? bodySwingMs(chainBody, from.anim ?? null) : 0;
    const bodyLead = chainBody ? Math.max(0, bodySwing - chainBody.at) : 0;
    // 엔진 착탄에 맞추기 (GDD 214장, C.357): 첫 맞음 반응이 cue.hitInMs 에 오게. 도트 연출은 그 계획의 첫 반응(reactAt[0])만큼 앞에서 시작한다.
    // 큐에서 기다리다 늦게 시작해 착탄이 이미 지났으면(0) 옛 즉발처럼 타격부터 보인다(피해 숫자는 엔진 사건이 이미 띄웠다)
    const want = cue.hitInMs;
    const quick = want === undefined && !!cue.instant && !cue.windup; // 옛 즉발(엔진 지연 정보가 없을 때만): 타격 순간부터 / 각본 마무리 체인: 동작 처음부터
    const firstReact = pplan ? pplan.reactAt[0] ?? 0 : 0;
    // 블록 피해 = 몸동작 타격 순간 (GDD 7절 v6.225, C.551): 내 공격의 엔진 착탄(want)은 몸동작 타격 프레임 — 이펙트 시간줄 시작(clipHitIn)은 그 몸 타격이 want 에 오게,
    // 맞음 반응은 want 부터(여러 타격이면 이펙트 반응 간격 그대로). 이펙트 조각은 1배 시간줄대로 보이기만. 적 공격(강적 강공격 빔 등)·각본 마무리 체인(windup)은 옛 식(첫 이펙트 반응 = 착탄)
    const bodyTimed = cue.side === 'player' && !cue.windup;
    const bodyHitIn = bodyTimed && chainBody ? chainBodyHitMs(chainBody, from.anim!, act ? (from.anim!.peek(act, { motion: cue.motion, rigMotion: cue.rigMotion })?.hitAtMs ?? 0) / pace : chainBody.at) : 0;
    const clipHitIn = want !== undefined ? Math.max(bodyLead, want - (bodyTimed ? bodyHitIn : firstReact)) : quick ? 0 : chainBody ? bodyLead : undefined;
    // 빠른 간격의 모션 (GDD 7-2, C.448): 엔진이 빨리 감은 배율(motionRate)로 재생 — 타격까지 남은 실제 시간(clipHitIn) = 1배 시간 ÷ 배율, 넘친 앞부분은 hitInMs 가 건너뛴다
    const mr = cue.motionRate && cue.motionRate > 0 ? cue.motionRate : 1;
    // 모션과 이펙트는 따로 (GDD 7-2, C.448): 엔진 줄 번호가 있는 블록은 동작(연결 동작·스킬 동작)을 엔진 block-motion 때 — 이펙트는 지금
    const deferred = defersBody(cue);
    // 스킬·공격 동작 하나 (블록 모션 길이 통일, C.476): 재기 값(가장 긴 변형) ÷ pace 길이로 — 고른 변형도 이 길이에 맞춘다
    const clipLen = cue.pace && act && !chainBody ? (from.anim!.peek(act, { motion: cue.motion, rigMotion: cue.rigMotion })?.durationMs ?? 0) / pace : 0;
    if (deferred && act && !chainBody && cue.motionId !== undefined)
      pendingBodies.set(cue.motionId, { kind: 'clip', anim: from.anim!, act, motion: cue.motion, rigMotion: cue.rigMotion, ...(clipLen > 0 ? { lengthMs: clipLen } : {}), ...(opts.onSwingFrame ? { onHit: () => opts.onSwingFrame?.(cue.side, cue.tier) } : {}) });
    if (act && !chainBody && !deferred) from.anim!.setRate(ctx.rate * mr);
    // 내 블록(블록 시간줄, cue.pace)은 준비 동작을 타격 순간까지 늘인다 (GDD 7절 v6.320, C.610) — 첫 장으로 서서 기다리지 않게
    const windup = cue.pace !== undefined && cue.side === 'player' && clipHitIn !== undefined && mr === 1;
    const clipRaw = act && !chainBody && !deferred ? from.anim!.play(act, { ...(windup ? { windupMs: clipHitIn } : { hitInMs: clipHitIn === undefined ? undefined : clipHitIn * mr }), motion: cue.motion, rigMotion: cue.rigMotion, ...(clipLen > 0 ? { lengthMs: clipLen } : {}), ...(mr !== 1 ? { onEnd: () => from.anim?.setRate(ctx.rate) } : {}), ...(opts.onSwingFrame ? { onHit: () => opts.onSwingFrame?.(cue.side, cue.tier) } : {}) }) : null;
    const clipPlay = clipRaw ? { durationMs: clipRaw.durationMs / mr, hitAtMs: clipRaw.hitAtMs / mr } : null;
    if (ctx.mode === 'flash') {
      // 돌진 없이 맞는 쪽만 번쩍인다 (애니가 있으면 타격 프레임에 맞춰, 아니면 엔진 착탄에)
      const at = clipPlay?.hitAtMs ?? clipHitIn ?? 0;
      hit(to, level, cue.guardedAt ?? cue.guarded, at);
      landAt(at);
      const ms = Math.max(at + Math.max(level.hitMs, HIT_FLASH_MIN_MS), clipPlay?.durationMs ?? 0);
      after(from.root, ms, done);
      window.setTimeout(done, ms / ctx.rate + FX_SAFETY_MS); // 안전장치
      return;
    }
    const lv = paced(scaled(level, unit()), pace);
    const motion = cue.fx ? familyMotion(cue.fx) : null;
    const travel = motion ? motion.travelMs : 0; // 발사 비행(투사체) = 이펙트 → 늘 1배 (GDD 7절 v6.150, C.512 — 옛 C.476 은 ÷ pace). 휘두르기(lv)만 배율
    const plan: LungePlan = chainBody || deferred
      ? { keyframes: [], durationMs: 1, hitAtMs: clipHitIn ?? 0, ghosts: 0 }
      : clipPlay
      ? { keyframes: [], durationMs: clipPlay.durationMs, hitAtMs: clipPlay.hitAtMs, ghosts: 0 }
      : alignPlan(
        motion?.move === 'cast'
          ? castPlan(lv, from.dir, travel)
          : lungePlan(lv, from.dir, Math.min(reachOf(gapOf(from, to)), opts.maxReach?.() ?? Infinity) * (motion?.reach ?? 1)),
        clipHitIn,
      );
    const lead = plan.leadMs ?? 0;
    const timing: KeyframeAnimationOptions = { duration: Math.max(1, plan.durationMs - lead), delay: lead, easing: 'linear', fill: 'none' };
    from.root.style.zIndex = '4';
    const main = track(from.root.animate(clipPlay || chainBody || deferred ? [{}, {}] : plan.keyframes, timing)); // 애니는 길이만 재는 빈 애니메이션(배속·일시정지를 따른다)
    // 잔상: 몸을 복제해 투명도를 낮추고 조금씩 늦게 같은 길을 따라가게 한다
    for (let i = 0; i < plan.ghosts; i++) {
      const g = from.body.cloneNode(true) as HTMLElement;
      g.removeAttribute('id');
      g.setAttribute('aria-hidden', 'true');
      g.classList.add('bha-ghost');
      g.style.cssText = `position:absolute;left:${from.body.offsetLeft}px;top:${from.body.offsetTop}px;width:${from.body.offsetWidth}px;height:${from.body.offsetHeight}px;margin:0;opacity:0;pointer-events:none`;
      (from.body.parentElement ?? from.root).insertBefore(g, from.body);
      const ga = track(g.animate(
        plan.keyframes.map((k) => ({ ...k, opacity: ghostOpacity(i) })),
        { ...timing, delay: lead + GHOST_LAG_MS * (i + 1), fill: 'backwards' },
      ));
      const rm = () => g.remove();
      ga.addEventListener('finish', rm);
      ga.addEventListener('cancel', rm);
    }
    let endAt = plan.durationMs;
    const hitAt = quick && !clipPlay ? 0 : plan.hitAtMs; // 옛 즉발 + 동작 없음: 타격을 먼저 보이고 몸통박치기는 뒤따른다
    if (pplan && px && layer) {
      // 블록 도트 연출: 이펙트 조각들, 맞는 쪽 반응(투사체면 도착 순간), 마지막 반응에 3단계 흔들림, 연결 동작
      const stage = cue.stage ?? 1;
      ctx.spawnSide = cue.side;
      let fxEnd = 0;
      // 이펙트는 몸 타격 순간에 닿는다 (GDD 7절 v6.699, C.985 — 옛: 타격 순간에 시작해 탄은 피해보다 늦게 닿았다). 적 공격·각본 마무리는 옛 식
      const fit = bodyTimed && want !== undefined ? fitFxToHit(planContactMs(pplan), want) : { base: hitAt, lead: 0, k: 1 };
      for (const inst of pplan.insts) fxEnd = Math.max(fxEnd, pixelInst(layer, px.element, inst, from, to, fit));
      // 연결 동작을 처음부터 보이면(GDD 224장 2) 첫 맞음 반응은 몸의 첫 타격 자세가 실제로 올라온 순간(재생기 onHit) — 타이머와 재생기 시계가 1~2 프레임 어긋난다(C.367 실측)
      const firstFromBody = !!chainBody && bodySwing > 0;
      // 맞음 반응 시각 (C.551): 몸 타격 기준이면 첫 반응 = 몸 타격(hitAt + bodyHitIn), 나머지는 이펙트 반응 간격 그대로 / 옛 식이면 이펙트 반응(투사체 도착) 시각
      const reacts = blockReactTimes(pplan.reactAt, bodyTimed ? bodyHitIn : null);
      for (const [i, ms] of reacts.entries()) if (!(firstFromBody && i === 0)) hit(to, level, cue.guardedAt ?? cue.guarded, hitAt + ms);
      const lastReact = hitAt + Math.max(...reacts);
      let landAtFinal = lastReact;
      if (chainBody && from.anim) {
        const anim = from.anim;
        const probe = opts.onSwingFrame ? { side: cue.side, tier: cue.tier } : undefined;
        const startAt = Math.max(0, hitAt + chainBody.at - bodySwing);
        // 마무리 체인 (GDD 146장·224장 2): 피해는 마지막 타격 — 몸의 마지막 동작 타격이 이펙트 마지막 반응보다 늦으면 그때 (맞음 반응도 그때 한 번 더)
        // 착탄은 마지막 동작이 실제로 타격 자세를 올린 순간(재생기 onHit) — 예상 시각 + 여유는 안전장치
        let onFinal: (() => void) | undefined;
        let finalIsFirst = false; // 한 동작·한 반응: 첫 반응 = 착탄 (onFinal 이 맞음 반응까지 — 두 번 맞지 않게)
        if (cue.windup) {
          const last = bodyLastHitMs(chainBody, anim, bodySwing > 0);
          const bodyLast = last === null ? null : (startAt < 1 ? 0 : startAt) + last;
          // 반응이 한 번뿐이고 그게 몸의 첫(= 마지막) 타격이면 착탄도 그 자세에 (C.385 — 조 3블록이 한 동작이 된 뒤 타이머 착탄이 몸 타격보다 한 프레임 먼저 왔다)
          const onlyBody = firstFromBody && chainBody.chain.length === 1 && pplan.reactAt.every((r) => r === pplan.reactAt[0]);
          if (bodyLast !== null && (bodyLast > lastReact + 1 || onlyBody)) {
            landAtFinal = -1;
            finalIsFirst = onlyBody && !(bodyLast > lastReact + 1);
            onFinal = () => {
              hit(to, level, cue.guardedAt ?? cue.guarded, 0);
              land();
              if (familyShakes(stage) && opts.shake) opts.shake();
            };
            window.setTimeout(land, (bodyLast + FINAL_HIT_SAFETY_MS) / ctx.rate + FX_SAFETY_MS);
            endAt = Math.max(endAt, bodyLast + level.hitMs);
          }
        }
        const go = () => playChain(anim, chainBody, probe, bodySwing > 0, onFinal, firstFromBody && !finalIsFirst ? () => hit(to, level, cue.guardedAt ?? cue.guarded, 0) : undefined);
        // 모션과 이펙트는 따로 (GDD 7-2, C.448): 엔진 줄 번호가 있으면 몸은 엔진 block-motion 때(줄 세우기·빨리 감기·앞 자르기), 이펙트·맞음 반응은 지금 시간줄 그대로
        if (deferred && cue.motionId !== undefined && !onFinal && bodySwing === 0) pendingBodies.set(cue.motionId, { kind: 'chain', anim, body: chainBody, startAt, probe, host: from.root });
        // 지금 시작이면 바로 (빈 애니메이션 끝을 기다리면 1~2 프레임 늦어 타격 프레임이 맞음 반응보다 뒤로 밀린다, GDD 224장 3)
        else if (startAt < 1) go(); // 1ms 미만(부동소수 찌꺼기 포함)은 지금
        else after(from.root, startAt, go);
      }
      if (landAtFinal >= 0) {
        landAt(landAtFinal);
        if (familyShakes(stage) && opts.shake) after(from.root, landAtFinal, opts.shake);
      }
      endAt = Math.max(endAt, fxEnd, lastReact + level.hitMs);
    } else if (cue.fx && motion) {
      // 계열 공격 (GDD 19-2): 단계만큼 타격 + 종류별 자국, 3단계는 크게 + 흔들림
      const stage = cue.stage ?? 1;
      const hits = familyHits(stage, hitAt);
      const famId = cue.fam;
      ctx.spawnSide = cue.side;
      ctx.spawnLook = cue.look ?? null;
      if (layer) {
        const tgt = boxIn(layer, to.body);
        const src = boxIn(layer, from.body);
        if (motion.move === 'cast') {
          const castScale = hits[hits.length - 1]!.scale;
          for (const [i, h] of hits.entries()) missile(layer, cue.fx, famId, src, tgt, Math.max(0, h.atMs - travel), travel, i === hits.length - 1 ? castScale : 1);
        }
        for (const [i, h] of hits.entries()) mark(layer, cue.fx, famId, tgt, h.scale, h.atMs, from.dir, motion.markMs, i);
      }
      ctx.spawnLook = null;
      for (const h of hits) hit(to, level, cue.guardedAt ?? cue.guarded, h.atMs);
      landAt(landAtMs(hitAt, stage));
      if (familyShakes(stage) && opts.shake) after(from.root, hits[hits.length - 1]!.atMs, opts.shake);
      endAt = Math.max(endAt, hits[hits.length - 1]!.atMs + motion.markMs * 0.6);
    } else {
      hit(to, level, cue.guardedAt ?? cue.guarded, hitAt);
      landAt(landAtMs(hitAt, null));
    }
    let ended = false;
    const end = () => {
      if (ended) return;
      ended = true;
      from.root.style.zIndex = '';
      done();
    };
    if (endAt > plan.durationMs) after(from.root, endAt, end);
    else {
      main.addEventListener('finish', end);
      main.addEventListener('cancel', end);
    }
    // 안전장치: 어떤 이유로든 finish 가 안 오면 큐가 멈추지 않게 한다
    window.setTimeout(end, (endAt + GHOST_LAG_MS * 3) / ctx.rate + FX_SAFETY_MS);
  };

  Object.assign(ctx, { run } satisfies Partial<AttackCtx>);
}
