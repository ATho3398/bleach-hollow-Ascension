// 체력·게이지·칩 그리기 (battleView.ts 에서 나눔, C.940)

import { canLiberate, LIBERATION_GAUGE_MAX, liberationActive, timeLeftSeconds, canGuard, canUseGear, canUseItem, kitRiskOf, kitMasteryOn, kitSecondOn, kitNextReleaseIsSecond, stanceOf, kitStanceStackOf, stanceLitCountOf, stanceCloneCountOf } from '../../engine/combat';
import { consumableName } from '../../inventory';
import { battleItemText } from '../../shop';
import { setHpBar } from '../bha/v2/battle';
import { replayOnce, secondsText, setHidden, setText, gaugeFill, gaugeSlots, trackTotal, hpNumbers } from '../bha/battle';
import { libReadyText } from '../bha/libReady';
import { cineCaptionAt } from '../bha/finisherCine';
import { bankaiAuraPhase } from '../bha/bankaiAura';
import { ITEM_URGE_HP } from './options';
import { gearActiveText } from './text';
import type { BattleCtx } from './ctx';

/** 체력·게이지·칩 그리기 */
export function setupHud(ctx: BattleCtx): void {
  const {
    s, opts, faction, labels, p, minionText, minionChip, castGauge, stanceGauge, sealGauge, guardGauge, weakenGauge, totals, foe, hero, heroSecond,
    liveFlame, shownMaxHp, playerHp, drawEnemyHp, drawExecLines, voidChip, libOn, libBtn, libTime, hintFull, hintDuring, libChipName, libChipRoot,
    stanceKit, kitLine, libReadyNotice, libReadyRose, bankaiAura, guardBtn, guardNameEl, guardFill, itemBtn, gearBtn, roles, legendRow, controls,
    timeNum, timeEl, riskRel, kitRelBtn, riskDrn, riskChipName, riskChipExtra, app,
  } = ctx;
  const meterCache = { enemy: '', player: '', sp: '' };
  /** 같은 값이면 다시 쓰지 않는다 (매 프레임 불리는 drawHud — 속성을 쓰면 스타일 다시 계산) */
  // 범례 줄은 버튼 줄 왼쪽 끝까지만 (버튼 폭이 이름·남은 개수·쿨다운 글자로 바뀌어도 겹치지 않게).
  // C.302: 매 프레임 폭을 읽지 않고(C.293 렉 수정 유지) 버튼 줄·스킬창 크기가 바뀔 때만 잰다
  const placeLegend = (): void => {
    if (!(roles.offsetWidth > 0)) return;
    const legendRight = `${Math.max(0, controls.clientWidth - roles.offsetLeft + 6)}px`;
    if (legendRow.style.right !== legendRight) legendRow.style.right = legendRight;
  };
  if (typeof ResizeObserver !== 'undefined') {
    const legendRo = new ResizeObserver(placeLegend);
    legendRo.observe(roles);
    legendRo.observe(controls);
  }
  const setAttr = (e: Element, k: string, v: string) => { if (e.getAttribute(k) !== v) e.setAttribute(k, v); };
  const setTitle = (e: HTMLElement, v: string) => { if (e.title !== v) e.title = v; };
  const drawHud = () => {
    const now = performance.now();
    // 체력·SP
    const eRatio = `${Math.round(s.enemy.hp * 10)}`;
    if (meterCache.enemy !== eRatio) {
      meterCache.enemy = eRatio;
      drawEnemyHp();
      drawExecLines();
      if (ctx.riskChipValue && !riskRel) {
        const rv = String(Math.round((opts.risk ?? 0) + s.riskGained));
        if (ctx.riskChipValue.textContent !== rv) ctx.riskChipValue.textContent = rv;
      }
    }
    const pRatio = `${Math.round(s.player.hp * 10)}/${Math.round(s.player.maxHp)}`;
    if (meterCache.player !== pRatio) {
      meterCache.player = pRatio;
      setHpBar(playerHp, s.player.hp, shownMaxHp());
      playerHp.root.classList.toggle('is-danger', s.player.hp / shownMaxHp() < 0.3);
    }

    const mn = s.boss?.minion;
    setHidden(minionChip, !mn);
    if (mn) setText(minionText, `졸개 ${hpNumbers(mn.hp, mn.maxHp).now}/${hpNumbers(mn.hp, mn.maxHp).max}`);
    setText(timeNum, String(Math.ceil(timeLeftSeconds(s))));
    timeEl.classList.toggle('is-urgent', timeLeftSeconds(s) <= (opts.timeFail?.warnSeconds ?? 10)); // 무한 모험 = 마지막 30초 경고 (C.767)

    // 머리 위 게이지: 강공격 예고(시전 바)·방어 자세 (적), 봉인·막기 (나). 엔진 상태에서 읽기만 한다
    const cast = s.enemy.cast;
    const wantBlocked = !cast && now < ctx.blockedUntil;
    const stanceSec = s.enemy.stance ? s.enemy.stance.ticks * p.tickSeconds : 0;
    const sealSec = s.sealTicks * p.tickSeconds;
    // 공허 경직 (GDD 101장 추가 결정 2번)도 막기처럼 공격·생성이 멈춰 같은 게이지에 보인다
    const stunSec = s.guard.ticks > 0 ? 0 : (s.stunTicks ?? 0) * p.tickSeconds;
    const guardSec = s.guard.ticks * p.tickSeconds + stunSec;
    totals.stance = trackTotal(totals.stance, stanceSec);
    totals.seal = trackTotal(totals.seal, sealSec);
    totals.guard = trackTotal(totals.guard, guardSec);
    // 장비 발동 방패·소모품 각성 (GDD 105장 수정 3·4): 내 머리 위 세 번째 게이지
    const buffSec = (s.gearShieldTicks > 0 ? s.gearShieldTicks : s.hasteTicks) * p.tickSeconds;
    totals.weaken = trackTotal(totals.weaken, buffSec);
    const foeSlots = gaugeSlots([true, stanceSec > 0]);
    const meSlots = gaugeSlots([sealSec > 0, guardSec > 0, buffSec > 0]);
    castGauge.set(
      cast
        ? { on: true, fill: (cast.total - cast.ticks) / cast.total, label: `강공격 예고! ${secondsText(cast.ticks * p.tickSeconds)}`, slot: foeSlots[0]! }
        : wantBlocked
          ? { on: true, fill: 1, label: `막았습니다! 피해 ${Math.round(ctx.blockedDamage)}`, slot: foeSlots[0]!, done: true }
          : { on: false, fill: 0, label: '', slot: foeSlots[0]! },
    );
    stanceGauge.set({ on: stanceSec > 0, fill: gaugeFill(stanceSec, totals.stance), label: `방어 자세 ${secondsText(stanceSec)}`, slot: foeSlots[1]! });
    sealGauge.set({ on: sealSec > 0, fill: gaugeFill(sealSec, totals.seal), label: `봉인 ${secondsText(sealSec)}`, slot: meSlots[0]! });
    // 막기 대가 (GDD 84장 2번): 막기 동안 내 자동 공격·블록 생성이 멈춘다. 막기 = 강공격 완전 막기 (105장 수정), 시간은 게이지 채움
    const guardLabel = stunSec > 0 ? `경직 ${secondsText(guardSec)} · 공격·생성 멈춤` : `${labels.role.guard} · 강공격 막기`;
    guardGauge.set({ on: guardSec > 0, fill: gaugeFill(guardSec, totals.guard), label: guardLabel, slot: meSlots[1]! });
    const buffLabel = s.gearShieldTicks > 0 && p.activeGear?.effect === 'shield' ? `받는 피해 −${Math.round(p.activeGear.reduction * 100)}% ${secondsText(buffSec)}` : `블록 생성 ↑ ${secondsText(buffSec)}`;
    weakenGauge.set({ on: buffSec > 0, fill: gaugeFill(buffSec, totals.weaken), label: buffLabel, slot: meSlots[2]! });
    foe.classList.toggle('is-casting', cast !== null);
    foe.classList.toggle('is-guard', s.enemy.stance !== null);
    app.classList.toggle('is-guarding', s.guard.ticks > 0);

    // 상태 칩
    setHidden(voidChip.root, s.voidUsed <= 0);
    if (s.voidUsed > 0) setText(voidChip.value, `${s.voidUsed}회`);
    // 막기 게이지·[소모품]·[장비] (GDD 105장 수정): 쓸 수 있으면 강조, 못 쓰면 흐리게 — 자리는 그대로
    const setAct = (btn: { root: HTMLElement }, ready: boolean, label: string) => {
      btn.root.classList.toggle('is-ready', ready);
      btn.root.classList.toggle('is-disabled', !ready);
      setAttr(btn.root, 'aria-disabled', String(!ready));
      if (btn.root.getAttribute('aria-label') !== label) {
        btn.root.setAttribute('aria-label', label);
        btn.root.title = label;
      }
    };
    // 폰 폭(루트 논리 폭 760 아래)이면 소모품·장비는 아이콘만 (GDD 105장 수정 6)
    const compact = Number(app.style.getPropertyValue('--v2-w') || 640) < 760;
    if (roles.classList.contains('is-compact') !== compact) roles.classList.toggle('is-compact', compact);
    const gPct = Math.round(Math.min(1, s.guardGauge) * 100);
    guardFill.style.width = `${gPct}%`;
    guardBtn.root.classList.toggle('is-full', s.guardGauge >= 1);
    // 패링 (GDD 12-4 천년혈전 대도, C.460): 막기 버튼 이름·설명이 패링으로
    const parry = stanceOf(s)?.parry;
    const guardName = parry?.name ?? labels.role.guard;
    if (guardNameEl.textContent !== guardName) guardNameEl.textContent = guardName;
    setAct(guardBtn, canGuard(s), s.guard.ticks > 0 ? `${guardName} 중` : s.guardGauge >= 1 ? (parry ? `${guardName} 준비됨 — 강공격이 닿기 직전 ${parry.windowSeconds}초 안에 누르면 성공` : `${labels.role.guard} 준비됨 — 눌러 ${p.guardSeconds}초 강공격 막기`) : `${guardName} 게이지 ${gPct}%`);
    const it = p.battleItem;
    const itemLeft = ctx.armedItem && it ? ctx.armedItem.count - (s.itemUsed && !opts.sharedItems ? 1 : 0) : 0;
    // 모험 전투 (GDD 212장 2): 이번 바퀴에 이미 쓴 칸 = 싣지 않고 '씀' 흐림 + 이유 한 줄(title)
    const lapSpent = opts.lapItem?.spentId ?? null;
    const lapWord = opts.lapItem?.noLaps ? '모험' : '바퀴'; // 스토리 모험은 바퀴가 없다 (C.900)
    const shared = opts.sharedItems; // 도전 전체 합계 (C.1008)
    const sharedLeft = shared?.left() ?? 0;
    const itemDone = shared ? sharedLeft <= 0 : s.itemUsed;
    const per = shared ? `이 도전에서 ${sharedLeft}번 남음` : opts.lapItem ? `${lapWord}당 1번` : '전투당 1번';
    setText(itemBtn.meta, shared ? `${sharedLeft}/${shared.max}` : it ? (s.itemUsed ? '씀' : `×${itemLeft}`) : lapSpent ? '씀' : opts.rule?.itemBlocked ? '불가' : '');
    itemBtn.root.classList.toggle('is-spent', lapSpent !== null || (shared ? itemDone : it !== null && s.itemUsed));
    setAct(itemBtn, canUseItem(s), shared && itemDone ? '이 도전에서 쓸 수 있는 소모품을 다 썼습니다' : !it ? (opts.rule?.itemBlocked ? opts.rule.itemBlocked : lapSpent ? (opts.lapItem?.noLaps ? `${consumableName(lapSpent)} — 이번 모험에 썼습니다` : `${consumableName(lapSpent)} — 이번 바퀴에 썼습니다(다음 바퀴에 다시 1번)`) : opts.lapItem ? (opts.lapItem.noLaps ? '소모품 칸이 비었습니다(장비 화면에서 넣습니다)' : '소모품 칸이 비었습니다(바퀴 끝 창에서 착용합니다)') : opts.pickBattleItem ? '소모품 칸이 비었습니다 — 눌러서 고릅니다' : '소모품 칸이 비었습니다(장비 화면에서 넣습니다)') : itemDone ? `${consumableName(it.id)} — ${opts.lapItem ? `이번 ${lapWord}에 썼습니다` : '이번 전투에 썼습니다'}` : it.effect === 'heal' && p.noHealSpawn ? `${consumableName(it.id)} — ${faction.frenzyName} 중에는 못 씁니다` : it.effect === 'heal' && s.player.hp >= s.player.maxHp ? `${consumableName(it.id)} — 체력이 가득 차 있습니다` : `${consumableName(it.id)} — ${battleItemText(it.id)} (${per}, 남은 ${itemLeft}개)`);
    // 빈 칸이면 눌러서 고를 수 있다 (GDD 193장 6) — 모양은 흐린 그대로(C.302 C.281), 누를 수 있다는 것만 알린다
    if (!it && opts.pickBattleItem && !s.script && !(shared && itemDone)) setAttr(itemBtn.root, 'aria-disabled', 'false');
    // 체력 낮을 때 소모품 알림 (GDD 222장 8): 내 체력 30% 이하 + 끼운 소모품을 지금 쓸 수 있으면 칸 깜빡임(gaugeBlink 박자, 동작 줄이기면 테두리). 자동 사용은 아님
    const urge = it !== null && canUseItem(s) && s.player.hp > 0 && s.player.hp / s.player.maxHp <= ITEM_URGE_HP;
    if (itemBtn.root.classList.contains('is-urge') !== urge) itemBtn.root.classList.toggle('is-urge', urge);
    const cdSec = s.gearCooldown * p.tickSeconds;
    setText(gearBtn.meta, p.activeGear ? (cdSec > 0 ? `${Math.ceil(cdSec)}` : '\u00a0') : ''); // 발동 장비가 있으면 쿨다운이 끝나도 글자 칸 자리 유지 (C.182)
    setAct(gearBtn, canUseGear(s), !p.activeGear ? '발동 장비가 없습니다(발동 효과가 있는 장비를 착용하면 쓸 수 있습니다)' : `${gearActiveText(p)}${cdSec > 0 ? ` · ${Math.ceil(cdSec)}초 뒤` : ' · 준비됨'}`);

    // 해방 (GDD 83장): 버튼 = 게이지(해방 중에는 남은 시간), 장면 = 오오라
    const libActive = liberationActive(s);
    const secondOn = kitSecondOn(s);
    // 마무리 평타 연출 자막 (C.473, GDD 12-4 v6.102 최후의 월아천충): 엔진 연출 시작 틱부터 데이터 captions 시각에 대사 띠(.bha-kitline)로, 다음 자막까지 보인다
    const cineData = p.kit?.mastery?.cine;
    const cap = s.kit?.cine && cineData ? cineCaptionAt(cineData.captions, cineData.seconds, (s.tick - s.kit.cine.start) * p.tickSeconds) : null;
    if (cap && cap.index !== ctx.cineCaption) {
      ctx.cineCaption = cap.index;
      setText(kitLine.firstElementChild as HTMLElement, cap.text);
      kitLine.style.setProperty('--bha-kitline-ms', `${cap.holdMs}ms`);
      window.clearTimeout(ctx.cineCapTimer);
      // 다시 틀기: 이미 켜져 있으면 CSS 애니를 처음으로(매 프레임 HUD 에서 레이아웃을 읽지 않게 — GDD 186장 1), 아니면 클래스를 붙인다
      if (kitLine.classList.contains('is-on')) for (const a of kitLine.getAnimations?.() ?? []) { a.currentTime = 0; a.play(); }
      else kitLine.classList.add('is-on');
      ctx.cineCapTimer = window.setTimeout(() => kitLine.classList.remove('is-on'), cap.holdMs);
    } else if (!s.kit?.cine) ctx.cineCaption = -1;
    // 무월 그림 (C.456). 전투가 끝나면(엔진이 해방을 푼 뒤에도) 그 몸 그대로 — 무월로 지면 무월 인형이 쓰러지고 쓰러짐 숨을 이어 간다 (C.473, 115-A 167)
    const secondShown = s.status === 'playing' ? secondOn : !!heroSecond?.on;
    heroSecond?.set(secondShown);
    if (liveFlame && liveFlame.on !== secondShown) {
      liveFlame.set(secondShown);
      hero.body.classList.toggle('has-liveflame', secondShown);
    }
    app.classList.toggle('is-liberated', libActive);
    app.classList.toggle('is-unique', libActive && labels.liberation.unique);
    setHidden(libChipRoot.root, !libActive || (s.liberation.endless === true && !!kitRelBtn));
    const tip = libActive ? hintDuring : hintFull;
    if (libBtn.title !== tip) libBtn.title = tip;
    const endless = s.liberation.endless === true;
    if (libActive) setText(libChipRoot.value, endless ? '중' : secondsText(s.liberation.ticksLeft * p.tickSeconds));
    // 리스크 소모형 해방 (GDD 12-4 v6.050): 게이지 값은 매 프레임(블록마다 깎임), 모드 중엔 모습(색조) + 게이지 칩 강조 + 버튼 '… 중'
    app.classList.toggle('is-kitmode', libActive && endless);
    if (riskRel && ctx.riskChipValue) {
      setText(ctx.riskChipValue, String(Math.round(kitRiskOf(s) ?? 0)));
      ctx.riskChipRoot?.classList.toggle('is-focus', libActive && endless);
    }
    // 게이지 소모형 (GDD 12-4 v6.069): 호로화 ↔ 무월수련, 해방 이름 각호고 ↔ 무월
    const releaseName = p.kit?.mastery && kitNextReleaseIsSecond(s) ? p.kit.mastery.releaseName : stanceOf(s)?.releaseName ?? labels.liberation.name;
    if (riskDrn && ctx.riskChipValue) {
      const mOn = kitMasteryOn(s);
      setText(riskChipName, mOn && p.kit?.mastery ? p.kit.mastery.name : labels.riskGauge);
      setText(riskChipExtra, mOn && p.kit?.mastery && p.kit.mastery.damageMult !== 1 ? `· 피해 ×${p.kit.mastery.damageMult}` : ''); // 무월수련 동안 주는 피해 (GDD 12-4 v6.074)
      setText(ctx.riskChipValue, String(Math.round(mOn ? s.kit?.mastery ?? 0 : kitRiskOf(s) ?? 0)));
      ctx.riskChipRoot?.classList.toggle('is-focus', (libActive && endless) || (mOn && canLiberate(s)));
      if (ctx.riskChipRoot) setHidden(ctx.riskChipRoot, kitSecondOn(s)); // 무월 중엔 수련 게이지가 쓰이지 않는다 — 그 자리를 최후의 월아천충 칩이 쓴다(범례 줄이 넘침, c454/04)
      setText(libChipName, releaseName);
    }
    if (stanceKit) setText(libChipName, releaseName);
    if (kitRelBtn) {
      const ok = canLiberate(s);
      kitRelBtn.disabled = !ok;
      kitRelBtn.classList.toggle('is-disabled', !ok && !libActive);
      kitRelBtn.classList.toggle('is-focus', libActive);
    }
    if (libOn) {
      const lb = s.liberation;
      const ready = canLiberate(s);
      libBtn.classList.toggle('is-ready', ready);
      bankaiAura?.set(bankaiAuraPhase(libOn, ready, libActive));
      app.classList.toggle('is-lib-ready', ready);
      if (libReadyRose(ready)) {
        setText(libReadyNotice.firstElementChild as HTMLElement, riskRel ? labels.liberation.name : libReadyText(releaseName));
        replayOnce(libReadyNotice, 'is-on', 1200);
        replayOnce(libBtn, 'is-ready-pop', 700);
      }
      libBtn.classList.toggle('is-disabled', !ready);
      libBtn.classList.toggle('is-on', libActive);
      setAttr(libBtn, 'aria-disabled', String(!ready));
      const drainText = !riskDrn || !s.kit ? null : kitSecondOn(s) && p.kit?.mastery ? `${releaseName} — ${p.kit.mastery.finisherName} ${s.kit.finalStack}/${p.kit.mastery.stacks}`
        : kitMasteryOn(s) && p.kit?.mastery ? (ready ? `${releaseName} 준비 — 캐릭터를 누르세요` : `${p.kit.mastery.name} ${Math.round(s.kit.mastery)}/${p.kit.mastery.full}`) : null;
      // 자세 모드 (C.460): 지금 자세 스택으로 그 자세의 만해 — 만해 중엔 남은 스택
      const stNow = stanceKit ? stanceOf(s) : null;
      const stanceText = !stNow ? null : libActive ? `${releaseName} — ${stNow.name} ${kitStanceStackOf(s)}${stNow.clones ? ` · 분신 ${stanceCloneCountOf(s)}` : ''}${stNow.lanterns ? ` · 불 ${stanceLitCountOf(s)}/${stNow.lanterns.max}` : ''}`
        : ready ? `${releaseName} 준비 — 캐릭터를 누르세요` : `${stNow.name} 스택 ${kitStanceStackOf(s)}/${stanceKit!.releaseAt}`;
      const libText = drainText ?? stanceText ?? (libActive ? (endless ? `${labels.liberation.name} — ${labels.riskGauge} ${Math.round(kitRiskOf(s) ?? 0)}` : `해방 중 ${secondsText(lb.ticksLeft * p.tickSeconds)}`) : ready ? (riskRel ? labels.liberation.name : `${labels.liberation.name} 준비 — 캐릭터를 누르세요`) : riskRel ? `${labels.riskGauge} ${Math.round(kitRiskOf(s) ?? 0)}/${riskRel.minRisk}` : `게이지 ${Math.floor((lb.gauge / LIBERATION_GAUGE_MAX) * 100)}%`);
      setText(libTime, libActive && !endless ? secondsText(lb.ticksLeft * p.tickSeconds) : '');
      setTitle(libBtn, libText);
      setAttr(libBtn, 'aria-label', `${releaseName}, ${libText}`);
    }
  };

  Object.assign(ctx, { drawHud } satisfies Partial<BattleCtx>);
}
