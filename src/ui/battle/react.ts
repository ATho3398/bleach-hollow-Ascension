// 전투 사건 → 소리·숫자·연출 (battleView.ts 에서 나눔, C.940)

import { type CombatEvent, scriptLand, stanceOf } from '../../engine/combat';
import { petUniqueName } from '../../inventory';
import { replayOnce, setText, damageTier } from '../bha/battle';
import { cueOf } from '../fx';
import { abilityProcText } from '../evolutionPanel';
import { catWord, originalBlockName } from './text';
import type { BattleCtx } from './ctx';

/** 전투 사건 → 소리·숫자·연출 */
export function setupReact(ctx: BattleCtx): void {
  const {
    s, faction, bf, labels, p, top, heroArt, hero, heroAnim, foeAnim, petEl, pet2El, libBtn, kitLine, libCut, flashVoid, flashHit, probe, note,
    spawnFloat, flash, shake, cues, attack, n0, myUnit, hurtUnit, blockFloats, kitClone, stanceClone,
  } = ctx;
  /** 이번 강공격 판정 결과 막았나 (GDD 245장 3): 빔 모션은 판정 전에 시작하고, 빔이 닿는 프레임에 이 값(아직 판정 전이면 지금 막기 중인가)을 읽는다 */
  let heavyGuarded: boolean | null = null;
  /** 강공격 빔 모션이 나가는 중 (windup 뒤 판정 전) */
  ctx.heavyInFlight = false;
  /** 튜토리얼 마무리 체인의 블록 사건 (GDD 146장): 착탄까지 숫자를 미룬다 */
  let heldBlock: Extract<CombatEvent, { kind: 'block' }> | null = null;
  /** 고유 블록을 쓴 순간 이미 크게 뜬 이름과 같은 발동 글자 (C.1001 '부동중압!') — 두 번 띄우지 않는다(기록에는 남는다). 오리지널 블록('실렌시오')도 evo-special 때 크게 뜬다 (C.1002) */
  const originalBig = originalBlockName(p.evo?.ability.originalBlock?.special ?? '', bf.id, p);
  const saidBig = (text: string): boolean => (originalBig ? text === originalBig : !!p.formBlock?.name && text === `${p.formBlock.name}!`);
  const react = (e: CombatEvent) => {
    // 휘두르기 (GDD 214장, C.357): 공격 모션은 지금 시작하고, 피해 숫자·체력 막대·맞음 반응은 엔진 피해가 들어가는 틱(atTick)에.
    // 연출에는 남은 ms 를 넘겨 타격 프레임을 그 순간에 맞춘다(이 프레임에 이미 지났으면 0 = 타격부터)
    if (probe && e.kind !== 'swing') note('event', { kind: e.kind, landed: 'landed' in e && !!e.landed, damage: 'damage' in e ? e.damage : undefined, ...(e.kind === 'block' ? { family: e.family, chain: e.chain } : {}) });
    if (e.kind === 'swing') {
      note('swing', { kind: e.hit.kind, atTick: e.atTick, damage: e.hit.damage });
      // 남은 ms = 남은 틱 × 틱 길이 − 이번 프레임에 이미 쌓인 시간(acc): 다음 틱은 acc 만큼 일찍 온다 (GDD 224장 3, C.367 — 빼지 않으면 최대 한 프레임 일찍 맞음)
      if (e.hit.kind === 'block' && e.hit.kitFx === 'clone') kitClone(); // 경화수월 분신은 휘두르는 순간
      if (e.hit.kind === 'player-attack' && e.hit.kitClone) {
        stanceClone(); // 혈쇄참월 분신 (C.460): 몸 그림 반투명 사본이 같이 한 대 — 내 몸 모션은 평타 한 번만
        return;
      }
      attack.react(e.hit, { hitInMs: Math.max(0, (e.atTick - s.tick) * p.tickSeconds * 1000 - ctx.acc), ...(s.script ? { bodyWindup: true } : {}) });
      return;
    }
    // 블록 몸동작 줄 (GDD 7-2 절충안, C.448): 엔진이 정한 순서·배율·앞 자르기로 연결 동작만 (이펙트는 블록을 쓴 순간 이미 시작)
    if (e.kind === 'block-motion') return void attack.blockMotion(e.id, e.rate, e.trim, e.hit, e.hold);
    if (e.kind === 'motion-hasten') return void attack.hastenMotion(e.id, e.rate);
    // 강공격 빔 발사 준비 (GDD 245장 3): 예고가 끝나는 틱(atTick)에 빔이 닿게 지금 모션을 시작한다. 피해 숫자·막기 표시는 그 틱의 heavy-hit(landed) 때 — 같은 프레임
    if (e.kind === 'heavy-windup') {
      heavyGuarded = null;
      ctx.heavyInFlight = true;
      note('swing', { kind: 'heavy-hit', atTick: e.atTick, damage: 0 });
      attack.react(e, { hitInMs: Math.max(0, (e.atTick - s.tick) * p.tickSeconds * 1000 - ctx.acc), guardedAt: () => heavyGuarded ?? s.guard.ticks > 0, startNow: true, ...(s.script ? { bodyWindup: true } : {}) });
      return;
    }
    // 맞은 순간(landed): 모션은 swing 때 시작했으니 숫자·번쩍임·효과음만
    const landed = 'landed' in e && !!e.landed;
    // 각본 마무리 체인 (GDD 146장): 동작 → 스킬 연출 → 닿는 순간 피해. 피해는 엔진이 맡겨 두고 연출이 닿을 때 scriptLand 로 넣는다
    const landing = e.kind === 'block' && s.script?.stage === 'chain-hit' && !!s.script.held;
    if (landing) heldBlock = e;
    const cue = landing ? null : cueOf(e, top);
    if (cue) cues.push(cue);
    if (landing) attack.react(e, { windup: true, onLand: () => void scriptLand(s) });
    else if (!landed) attack.react(e);
    if (e.kind === 'block' || e.kind === 'liberate') ctx.tutorial?.blockUsed();
    switch (e.kind) {
      case 'pet-attack':
        if (e.second ? pet2El : petEl) replayOnce((e.second ? pet2El : petEl)!, 'is-pounce', 420);
        spawnFloat('attack', `−${n0(e.damage)}`, { pet: true }); // 내 피해 숫자와 같은 도트 스킨, 작게 (C.750 — 옛 '펫 이름 −n' 글자)
        break;
      // 펫 고유 특성 (C.650): 회복은 내 머리 위 숫자, 버프는 이름 글자 + 펫 빛남(켜진 동안)
      case 'pet-buff':
        if (e.heal !== undefined) { if (e.heal > 0) spawnFloat('heal', n0(e.heal)); if (petEl) replayOnce(petEl, 'is-buff', 600); }
        else if (e.seconds > 0) {
          spawnFloat('guard', petUniqueName(e.petId, faction.id));
          petEl?.classList.add('is-buff');
        } else {
          // 한 번 종류 (C.659): 블록 생성 = 빛남 한 번 · 방어막·따라 쓰기 = 펫 위 쌓인 수 표시
          if (petEl) replayOnce(petEl, 'is-buff', 600);
          if (petEl && (e.buff === 'shield' || e.buff === 'echo')) { petEl.dataset.stacks = String(e.value); petEl.dataset.stackKind = e.buff; }
        }
        break;
      case 'pet-ward':
        spawnFloat('guard', '방어막!');
        if (petEl) { replayOnce(petEl, 'is-buff', 600); delete petEl.dataset.stacks; }
        break;
      case 'pet-echo':
        // 따라 쓰기 = 블록 연출은 따라 하지 않고 별도 이펙트 하나(펫이 한 바퀴 튀어 오름) + 피해 숫자 (사용자 2026-12-05)
        if (petEl) {
          replayOnce(petEl, 'is-echo', 520);
          const left = Number(petEl.dataset.stacks ?? 0) - 1;
          if (left > 0) petEl.dataset.stacks = String(left); else delete petEl.dataset.stacks;
        }
        spawnFloat('attack', `−${n0(e.damage)}`, { pet: true }); // 따라 쓰기도 같은 작은 도트 숫자 (C.750)
        break;
      case 'extra-hit':
        // 추가 데미지 (C.672): 그 타 숫자와 따로 숫자 하나 더 (같은 틱 두 번째 숫자 = 새 자리)
        spawnFloat('attack', `−${n0(e.damage)}`);
        break;
      case 'pet-buff-end':
        petEl?.classList.remove('is-buff');
        break;
      case 'pet-revive':
        spawnFloat('heal', n0(e.heal));
        flash('is-special', 700);
        break;
      case 'player-attack':
        // 혈쇄참월 분신 한 대 (C.460): 숫자만 (분신 그림은 휘두를 때 냈다)
        if (e.kitClone) {
          if (!e.landed) stanceClone(); // 지연 없이 바로 맞은 타격 — 지연이 있으면 휘두를 때(swing) 이미 냈다
          spawnFloat('attack', `−${n0(e.damage)}`, { critical: !!e.crit });
          break;
        }
        // 충전 평타·마무리 평타 (GDD 12-4 v6.069 월아천충): 기술 이름 + 숫자를 크게 (맞는 순간)
        if (e.kitShot) {
          if (!e.landed) break;
          if (!e.kitFinisher || e.kitMotion) spawnFloat('chain', `${e.kitShot}!`, { chain3: !!e.kitFinisher }); // 마무리 평타 이름은 대사 띠(kit-line)가 크게 — 연출(C.473)이 있으면 대사 띠는 자막이 쓰므로 이름은 여기서
          spawnFloat('attack', `−${n0(e.damage)}`, { size: damageTier(e.damage, myUnit, { chain: e.kitFinisher ? 3 : 1, ult: !!e.kitFinisher }), critical: !!e.crit });
          if (e.kitFinisher) { flash('is-special', 700); shake(); }
          break;
        }
        // 진화체 특수 평타 (C.514 석양홍 「석양」): 이름은 고유 능력 작은 글자, 맞는 순간 숫자를 그 속성으로
        if (e.evoShot) {
          spawnFloat('attack', `−${n0(e.damage)}`, { critical: !!e.crit, element: e.evoShotElement ?? null });
          break;
        }
        // 기본 공격 숫자는 평소 띄우지 않는다(화면이 붐빈다). 치명타만 크게
        if (e.crit) spawnFloat('attack', `−${n0(e.damage)}`, { critical: true });
        break;
      case 'block': {
        // 튜토리얼 마무리 체인 (GDD 146장): 피해 숫자·번쩍임은 연출이 닿을 때(script-impact)
        if (heldBlock !== e && e.kitCharge === undefined) blockFloats(e); // 충전 블록(피해 없음)은 숫자 없이 이름만
        // 충전 블록 (GDD 12-4 v6.073): 몸 모션 없이 내 캐릭터 쪽 '담김' 표시만 — 기존 해방 준비 팝(.is-ready-pop) 재사용, 새 색 없음
        if (e.kitCharge !== undefined && !e.landed) replayOnce(libBtn, 'is-ready-pop', 700);
        // 초월자 전용 블록 (GDD 12-4 v6.048): 기술 이름을 크게. 분신(clone) = 몸 그림 반투명 사본이 앞으로 나가 때린다(새 도트 이펙트 없음)
        if (e.kitName) {
          spawnFloat('chain', `${e.kitName}!`, { chain3: e.chain >= top || !!e.kitFinisher || !!e.kitCounter });
          if (e.kitFinisher) { flash('is-special', 700); shake(); }
          if (e.kitFx === 'clone' && !e.landed) kitClone(); // 지연 없는 블록 — 지연 있으면 휘두를 때(swing) 이미 냈다
        }
        break;
      }
      case 'kit-line':
        setText(kitLine.firstElementChild as HTMLElement, e.text);
        kitLine.style.removeProperty('--bha-kitline-ms'); // 연출 자막(C.473)이 바꾼 길이 되돌리기
        replayOnce(kitLine, 'is-on', 2200);
        if (e.tone === 'revive') flash('is-special', 700);
        break;
      // 자세 모드 (GDD 12-4 천년혈전, C.460): 자세 이름·패링·자세 무너짐 — 기존 떠오르는 글자·번쩍임만
      case 'kit-stance':
        spawnFloat('chain', e.name);
        break;
      case 'kit-parry':
        if (e.ok) {
          spawnFloat('chain', `${stanceOf(s)?.parry?.name ?? labels.role.guard}!`, { chain3: true });
          flash('is-guard', 600);
        } else spawnFloat('guard', '빗나감');
        break;
      case 'kit-break':
        spawnFloat('void', '자세 무너짐');
        flash('is-cast', 500);
        break;
      case 'script-impact':
        if (heldBlock) {
          blockFloats({ ...heldBlock, damage: e.damage });
          const c = cueOf(heldBlock, top);
          if (c) cues.push(c);
        }
        heldBlock = null;
        break;
      case 'ability':
        // 진화체 특성 발동 글자 (GDD 39장 5번): 연타! / 되갚기! / 다시 일어남! / 연쇄!
        if (!saidBig(abilityProcText(e.effect, bf.id))) spawnFloat('chain', abilityProcText(e.effect, bf.id), { chain3: e.effect !== 'chainHaste' });
        if (e.effect === 'thorns') spawnFloat('attack', `−${n0(e.damage)}`, { size: 'big' });
        break;
      case 'evo-proc':
        // 진화체 고유 능력 발동 작은 글자 (GDD 8-7 1차, C.499): 백련! / 노도! / 처형! — 추가 피해가 있으면 숫자도
        if (!saidBig(e.text)) spawnFloat('chain', e.text);
        if (e.damage > 0) spawnFloat('attack', `−${n0(e.damage)}`);
        break;
      case 'evo-special': {
        // 허무형 오리지널 블록 이름을 크게 (C.1002) — 뒤따르는 '처형!'은 그 아래 작은 글자로
        const name = originalBlockName(e.special, bf.id, p);
        if (name) attack.showName({ name });
        break;
      }
      case 'evo-rest':
        // 진화체 '쉼' (C.643 아라포 지침): 빈사 모션 + 헉헉 글자 — 쉬는 동안 몸이 주저앉는다(drawTray 가 is-rest 를 끈다)
        hero.root.classList.add('is-rest');
        spawnFloat('chain', '헉헉…');
        break;
      case 'evo-fx':
        // 진화체 고유 능력 발동 연출 (C.584 흙 '지각 파열' — 이미 있는 도트 이펙트 임시, 전용 그림은 픽셀FX 담당): 적 발밑에 한 번 + 흔들림
        attack.burst(e.sheet, e.element, 'enemy', 3);
        if (e.shake) {
          shake();
          flash('is-chain3', 400);
        }
        break;
      case 'liberate':
        setText(libCut.firstElementChild as HTMLElement, e.name ?? labels.liberation.cutin); // 두 번째 해방(무월, GDD 12-4 v6.069)은 그 이름
        // 해방 변신 애니(release)가 있으면 그것이 변신 연출이다 — 공통 컷인은 없을 때만 (GDD 26-3).
        // 종이인형 몸의 해방1 동작(C.461)은 몸동작일 뿐이라 해방 이름 컷인은 그대로 띄운다
        if (!heroAnim?.play('release', { onEnd: () => heroAnim.stop() }) || heroArt.rig) replayOnce(libCut, 'is-on', 1400);
        flash('is-special', 700);
        shake();
        break;
      case 'liberation-end':
        replayOnce(flashVoid, 'is-on', 900);
        if (e.endless) flash('is-special', 600); // 모드 끝 = 원래 모습으로 (번쩍임)
        break;
      case 'kit-risk':
        spawnFloat('void', `${labels.riskGauge} ${e.spent < 0 ? '+' : '−'}${Math.round(Math.abs(e.spent))}`, { iconId: 'i-risk' });
        break;
      case 'enemy-attack':
        if (e.guarded) {
          spawnFloat('guard', labels.role.guard, { iconId: 'i-guard' });
          flash('is-guard');
        } else if (e.damage > 0) {
          replayOnce(flashHit, 'is-on', 600);
          spawnFloat('hurt', `${catWord(e.cat, bf.id)}−${n0(e.damage)}`, { size: damageTier(e.damage, hurtUnit), critical: !!e.crit }); // 물리/특수 (GDD 245장 11)
        }
        break;
      case 'heavy-hit':
        heavyGuarded = e.guarded;
        ctx.heavyInFlight = false;
        if (e.guarded) {
          ctx.blockedUntil = performance.now() + 1200;
          ctx.blockedDamage = e.damage;
          spawnFloat('guard', labels.role.guard, { iconId: 'i-guard' });
          flash('is-guard', 600);
        } else {
          replayOnce(flashHit, 'is-on', 600);
          spawnFloat('hurt', `${catWord(e.cat, bf.id)}−${n0(e.damage)}`, { size: 'big', critical: !!e.crit }); // 물리/특수 (GDD 245장 11)
          shake();
        }
        break;
      case 'heavy-cast':
        flash('is-cast', 600);
        break;
      // 허무 적의 처형 (GDD 8-8 v6.160 ④, C.531): 기존 번쩍임·떠오르는 글자만
      case 'foe-execute':
        flash('is-cast', 600);
        break;
      case 'foe-execute-end':
        if (e.ok) {
          spawnFloat('guard', '처형 막기!', { iconId: 'i-guard' });
          if (e.damage > 0) spawnFloat('hurt', `−${n0(e.damage)}`);
          flash('is-guard', 600);
        } else {
          spawnFloat('void', '처형');
          shake();
        }
        break;
      case 'evade':
        spawnFloat('guard', '회피');
        break;
      case 'counter':
        if (e.guarded) {
          flash('is-guard');
        } else {
          replayOnce(flashHit, 'is-on', 600);
          spawnFloat('hurt', `${catWord(e.cat, bf.id)}−${n0(e.damage)}`, { size: damageTier(e.damage, hurtUnit), critical: !!e.crit }); // 물리/특수 (GDD 245장 11)
        }
        break;
      case 'end':
        flash(e.status === 'won' ? 'is-win' : 'is-lose', 900);
        // 승리: 나는 기뻐하고 적은 쓰러진다 / 패배: 나는 쓰러지고 적이 기뻐한다. 마지막 장을 유지. 동작이 없으면 위 번쩍임만 (GDD 26-3)
        heroAnim?.play(e.status === 'won' ? 'win' : 'lose');
        foeAnim?.play(e.status === 'won' ? 'lose' : 'win');
        break;
      default:
        break;
    }
  };

  Object.assign(ctx, { react } satisfies Partial<BattleCtx>);
}
