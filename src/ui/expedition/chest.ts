// 보물 상자·사건 창 (expeditionView.ts 에서 나눔, C.940)

import { numText } from '../../numText';
import { BALANCE } from '../../config/balance';
import { TRADE_CURRENCY_NAME } from '../../data/economy';
import { getTrait } from '../../data/traits';
import { blockPlainName } from '../../engine/evolution/formBlock';
import { blockFormOf } from '../buildPanel';
import { crossroadsGold, goldAvailable, resolveEvent, treasureLootOf } from '../../engine/expedition';
import { eventHint } from '../labels';
import { getTile } from '../../data/tiles';
import { isFeatureEvent } from '../../engine/expedition/featureRoom';
import { featureChoices } from './featureChoices';
import { button, el, icon } from '../bha/dom';
import { elementDot } from '../bha/element';
import { rewardGrid } from '../bha/rewardGrid';
import { lootSpecs, rewardItemsOf } from '../rewardItems';
import { animOf } from '../bha/animPlayer';
import { playPixelFx } from '../bha/pixelFx';
import { v2Icon } from '../bha/iconMap';
import { CHEST_AFTER_PICK_STEPS, speed } from './options';
import type { ExpeditionCtx } from './ctx';

/** 보물 상자·사건 창 */
export function setupChest(ctx: ExpeditionCtx): void {
  const { exp, h, faction, tn, clock, stepMs, helpBtn, walk, ahead } = ctx;
  /** 이벤트 타일 창 (GDD 25-5 ③): 상인(골드로 1개)·제단(특성 하나 위력↑ 대신 리스크↑)·보물·함정·갈림길(둘 중 하나) */
  function isChestEvent(): boolean {
    return exp.phase === 'event' && exp.eventPending?.event === 'treasure';
  }

  /** 보물 상자 ① 조우 (GDD 6-17 v6.347): 적 조우처럼 앞에서 상자가 다가와 서고 캐릭터가 멈춘다(이벤트 단계 — 원정 시간 멈춤).
   *  자동 모드는 같은 연출을 짧게 (결과 창은 잠깐 뒤 저절로 닫힘) */
  function startChest(): void {
    if (ctx.chest) return;
    ctx.chest = 'come';
    ctx.chestSteady = false;
    ctx.eventBack = null;
    ctx.approaching = true;
    // 갈림길을 고른 바로 다음 칸이 상자면 그 길로 몇 걸음 걸은 뒤 상자가 나온다 (C.694, 사용자 2026-12-08 "상자도, 선택하고 바로나와버려서 정신없음. 좀 걷다가 상자 나와야지") — 화면 연출만, 수치·칸 그대로
    const lead = ctx.justPicked ? CHEST_AFTER_PICK_STEPS * stepMs : 0;
    const come = (): void => {
      if (ctx.dead || ctx.chest !== 'come') return;
      ctx.msg = '보물 상자!';
      ctx.render();
      ahead.chest(speed, () => {
        ctx.approaching = false;
        if (ctx.dead || ctx.chest !== 'come') return;
        ctx.render();
        clock.set('phase', exp.branch?.auto ? 120 : 420, strikeChest);
      });
    };
    if (lead > 0) clock.set('phase', lead, come);
    else come();
    h.onSave();
    ctx.render();
  }

  /** ② 때리기: 평타 동작(그림에 attack 이 있으면 그 동작, 없으면 앞으로 한 번 들어가기) → 타격 순간 상자 흔들림 + 타격 이펙트 */
  function strikeChest(): void {
    if (ctx.dead || ctx.chest !== 'come') return;
    ctx.chest = 'strike';
    const anim = animOf(walk.walker);
    const r = anim?.has('attack') ? anim.play('attack') : null;
    if (!r) {
      walk.walker.classList.remove('is-strike');
      void walk.walker.offsetWidth;
      walk.walker.classList.add('is-strike');
      window.setTimeout(() => walk.walker.classList.remove('is-strike'), 600);
    }
    clock.set('phase', r ? Math.max(60, r.hitAtMs) : 150, () => {
      if (ctx.dead) return;
      ahead.chestState('hit');
      const box = ahead.el.querySelector<HTMLElement>('.bha-ahead--chest .bha-ahead__img');
      if (ctx.sparkSheet && box) {
        const a = box.getBoundingClientRect();
        const w = walk.el.getBoundingClientRect();
        const k = w.width > 0 ? walk.el.offsetWidth / w.width : 1; // 화면 배율(LCD 맞춤)을 걷어 낸 좌표
        playPixelFx(walk.el, ctx.sparkSheet, { x: (a.left + a.width * 0.55 - w.left) * k, y: (a.top + a.height * 0.55 - w.top) * k, scale: 2 });
      }
      clock.set('phase', exp.branch?.auto ? 200 : 300, openChest);
    });
  }

  /** ③ 열림: 상자가 튀어 오르고 빛 고리·빛 점 → 결과 바둑판 */
  function openChest(): void {
    if (ctx.dead || ctx.chest !== 'strike') return;
    ctx.chest = 'open';
    ahead.chestState('open');
    ctx.msg = '상자가 열렸습니다';
    ctx.render();
    clock.set('phase', exp.branch?.auto ? 450 : 950, () => {
      if (ctx.dead || ctx.chest !== 'open') return;
      ctx.chest = 'result';
      ctx.eventBack = takeChest;
      ctx.render();
      if (exp.branch?.auto) clock.set('phase', 1500, takeChest); // 자동 모드: 결과 창 잠깐 → 저절로 닫힘
    });
  }

  /** ⑤ [확인]: 챙기고(지급 규칙 그대로 — 정산 때 가방) 다시 걷는다 */
  function takeChest(): void {
    if (ctx.dead || ctx.chest !== 'result' || !isChestEvent()) return;
    ctx.chest = null;
    ctx.chestSteady = false;
    ctx.eventBack = null;
    const r = resolveEvent(exp, null);
    ctx.msg = r.ok ? r.text : r.reason;
    ahead.leave();
    h.onSave();
    ctx.render();
    ctx.nextStep();
  }

  /** ④ 결과 창: 얻은 것 바둑판(칸 = 그림 + 개수, 누르면 상세) + [확인] */
  function lootSheet(): HTMLElement[] {
    const loot = treasureLootOf(exp.eventPending?.treasure);
    const title = el('h2', 'bha-sheet__title bha-title bha-grow');
    title.append(v2Icon('box'), '보물 상자');
    const winHead = el('div', 'bha-win-head');
    winHead.append(title);
    const body = el('div', 'bha-win-body bha-stack');
    const specs = lootSpecs(loot);
    body.append(rewardGrid(h.rewardItems ? h.rewardItems(specs) : rewardItemsOf(faction, null, specs), { label: '보물 상자에서 얻은 것' })); // 공용 획득 보상 바둑판 (GDD 6-12 v6.350) — 칸 누르면 옆 말풍선
    const ok = button({ label: '확인', icon: 'i-check', variant: 'primary', onClick: takeChest });
    ok.dataset.devStart = 'loot';
    const foot = el('div', 'bha-event__foot bha-win-foot');
    foot.append(ok);
    const sheet = el('div', 'bha-sheet bha-win bha-lootsheet');
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-label', '보물 상자');
    sheet.dataset.loot = '';
    sheet.append(winHead, body, foot);
    return [el('div', 'bha-sheet__scrim'), sheet];
  }

  function eventSheet(): HTMLElement[] {
    const ev = exp.eventPending!;
    const E = BALANCE.provisional.tileVariants.events;
    const title = el('h2', 'bha-sheet__title bha-title bha-grow');
    title.append(icon('i-tile-combo'), tn(ev.tileId));
    const winHead = el('div', 'bha-win-head');
    winHead.append(title, helpBtn);
    const info = el('div', 'bha-win-body bha-sheet__scroll');
    info.append(el('p', 'bha-sheet__body', eventHint(ev.event, exp.factionId, getTile(ev.tileId).upgradeOf !== undefined)));
    const choices = el('div', 'bha-event__choices');
    const act = ctx.pickEvent;
    const gold = goldAvailable(exp);
    let leave: HTMLElement | null = null;
    ctx.eventBack = null;
    if (ev.event === 'merchant') {
      info.append(el('p', 'bha-sheet__body', `가진 ${TRADE_CURRENCY_NAME} ${numText(gold)}`));
      (ev.offers ?? []).forEach((o, i) => {
        const name = o.kind === 'food' ? faction.foodNames[o.id as keyof typeof faction.foodNames] : `타일 ${tn(o.id)}`;
        const b = button({ label: `${name} — ${numText(o.price)} ${TRADE_CURRENCY_NAME}`, icon: o.kind === 'food' ? 'i-care-feed' : 'i-deck', disabled: gold < o.price, onClick: () => act(i) });
        b.dataset.offer = String(i);
        choices.append(b);
      });
      leave = button({ label: '그냥 지나가기', icon: 'i-chevron-right', variant: 'ghost', onClick: () => act(null) });
    } else if (ev.event === 'altar') {
      info.append(el('p', 'bha-sheet__body', `${faction.riskGaugeName} ${Math.round(exp.risk)} → ${Math.min(BALANCE.provisional.risk.limit, Math.round(exp.risk + E.altar.risk))}`));
      const traits = ev.traits ?? [];
      if (traits.length === 0) info.append(el('p', 'bha-faint', '장착한 블록이 없습니다'));
      traits.forEach((id, i) => {
        const b = button({ label: `${blockPlainName(faction.id, id, blockFormOf(exp.evolution))} 위력 +${Math.round(E.altar.traitPower * 100)}%`, icon: 'i-slot', onClick: () => act(i) });
        b.prepend(elementDot(getTrait(id).element, faction.id));
        choices.append(b);
      });
      leave = button({ label: '바치지 않기', icon: 'i-close', variant: 'ghost', onClick: () => act(null) });
    } else if (isFeatureEvent(ev.event)) {
      const f = featureChoices(exp, { ...ev, event: ev.event }, act);
      info.append(...f.lines.map((t) => el('p', 'bha-sheet__body', t)));
      choices.append(...f.choices);
      leave = f.leave;
    } else if (ev.event === 'trap') {
      choices.append(button({ label: '각오하고 지나가기', icon: 'i-warn', variant: 'danger', onClick: () => act(null) }));
    } else {
      choices.append(
        button({ label: `보호막 ${Math.round(E.crossroads.shield * 100)}% (다음 전투)`, icon: 'i-guard', onClick: () => act(0) }),
        button({ label: `${TRADE_CURRENCY_NAME} +${numText(crossroadsGold(exp))}`, icon: 'i-rare', onClick: () => act(1) }),
      );
    }
    // 실패 이유 줄은 늘 자리를 둔다(한 줄, 비면 안 보임) — 생겼다 없어지며 아래 선택 버튼이 내려가지 않게 (GDD 173장 2)
    const note = el('p', 'bha-small bha-danger-text bha-event__note', ctx.eventNote || '\u00a0');
    note.style.visibility = ctx.eventNote ? 'visible' : 'hidden';
    note.dataset.eventNote = '';
    info.append(note);
    // 뒤로 (GDD 128장 4): 그냥 지나가기가 있는 창은 그것, 하나뿐인 선택(함정)은 그 선택, 갈림길은 고르라는 안내 — 보물은 상자 연출(startChest, v6.347)
    ctx.eventBack = leave || ev.event === 'trap' ? () => act(null) : null;
    const sheet = el('div', 'bha-sheet bha-win bha-event');
    sheet.dataset.event = ev.event;
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-label', tn(ev.tileId));
    const grid = el('div', 'bha-event__foot bha-win-foot');
    grid.append(choices);
    if (leave) grid.append(leave);
    // 창이 뜨면 기기 초점 = 첫 고를 수 있는 선택 (GDD 176장 2와 같은 규칙)
    [...grid.querySelectorAll<HTMLButtonElement>('button')].find((b) => !b.disabled)?.setAttribute('data-dev-start', 'event');
    sheet.append(winHead, info, grid);
    return [el('div', 'bha-sheet__scrim'), sheet];
  }

  Object.assign(ctx, { isChestEvent, startChest, lootSheet, eventSheet } satisfies Partial<ExpeditionCtx>);
}
