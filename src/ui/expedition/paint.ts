// 숫자·막대·화면 다시 그리기·미로 지도 (expeditionView.ts 에서 나눔, C.940)

import { anyBossName } from '../../data/bossRush';
import { fullnessOf } from '../bha/fullness';
import { mutationName } from '../../data/tiles';
import { hasLaps, branchChoices, branchMapOf, hpFractionOf, hpShownOf, inFrenzy, mutationMods, pendingFreeBoss, stageBossFoeOf } from '../../engine/expedition';
import { mazeView } from '../bha/mazeView';
import { variantModsText } from '../labels';
import { chip, el, icon, meter } from '../bha/dom';
import { bossOmenSub, bubbleText, MSG_ICON, msgKind } from '../bha/expedition';
import { isWalking } from '../bha/walk';
import { findEnemyDef, groundBossId } from '../../data/bosses';
import { pickFaction } from '../../data/schema';
import { shownName } from '../displayName';
import { applyBlink, tagGauge } from '../bha/gaugeBlink';
import { showGuide } from '../guideView';
import { PX, EX, RX, speed, JUNCTION_GUIDE_HOLD_MS, MAZE_HUD_CELL } from './options';
import type { ExpeditionCtx } from './ctx';

/** 숫자·막대·화면 다시 그리기·미로 지도 */
export function setupPaint(ctx: ExpeditionCtx): void {
  const {
    exp, faction, tn, frenzyChip, aheadChip, nextElite, meters, condChip, fullChip, riskChip, hpBox, walk, msgEl, healFx, banner, pauseBtn,
    syncAbortBtn, bagBtn, mazeHud, sheetBox, veil, autoFade, main,
  } = ctx;
  /** 휴식 회복 차오름 중 보여 줄 값 (GDD 201장 3: 배부름·컨디션·체력이 이전 값 → 새 값으로 0.8초) — null = 지금 값 */
  ctx.fillOver = null;
  /** 왼쪽 위 판 막대 줄 + 발밑 체력 막대 (render 와 휴식 차오름이 같이 부른다) */
  function paintMeters(): void {
    const spike = exp.lap >= PX.hungerSpikeLap;
    const hungerDanger = spike || exp.hunger >= PX.hungerMax * 0.8;
    const fullNow = Math.round(ctx.fillOver?.full ?? fullnessOf(exp.hunger, PX.hungerMax));
    const condNow = Math.round(ctx.fillOver?.cond ?? exp.condition);
    const hpShown = hpShownOf(exp); // 빈사 = 지금 / 원래 최대 (GDD 3절 v6.320, C.610)
    const hpFrac = (ctx.fillOver?.hp ?? hpFractionOf(exp)) * hpShown.cap;
    // 바퀴 진행 (pos/12) · 이어 오는 체력(GDD 107장 4번, 30% 아래 위험 색) · 배부름 · 컨디션 · 광기/호로화(+ 폭주 블록 가산, C.513)
    // 왼쪽 위 판 (GDD 197장 3 = C.281 막대 줄 그대로, 체력만 발밑)
    meters.replaceChildren(
      // 미로 (C.609): 바퀴 대신 걸음 수 — 막대 = 목적지까지 가까워진 정도(출발 → 목적지 거리 비율)
      exp.branch ? mazeProgressMeter() : meter({ kind: 'sp', label: '바퀴', icon: 'i-loop', value: exp.pos, max: EX.loopTiles, compact: true, valueText: `${exp.lap}바퀴` }),
      tagGauge(meter({ kind: 'hunger', label: faction.fullnessName, icon: 'i-hunger', value: fullNow, max: PX.hungerMax, compact: true, zoneLow: 0.2, danger: hungerDanger }), 'hunger'),
      tagGauge(meter({ kind: 'cond', label: '컨디션', icon: 'i-cond', value: condNow, max: PX.conditionMax, compact: true, valueText: `${condNow}` }), 'cond'),
      tagGauge(meter({
        kind: 'risk', label: faction.riskGaugeName, icon: 'i-risk', value: Math.round(exp.risk), max: RX.limit, compact: true, zone: 0.6, danger: Boolean(exp.breakthrough) || exp.risk >= 60,
        // 광기 수치만 (C.853 사용자 2026-12-14 "폭주블록 확률 알려줄 필요 없잖아. 걍 지워" — 옛 C.513 '· 폭주 블록 +n%' 꼬리 삭제, 엔진 riskBonus 계산은 그대로)
        valueText: exp.breakthrough ? `${faction.frenzyName}! (${Math.round(exp.risk)})` : `${Math.round(exp.risk)} / ${RX.limit}`,
      }), 'risk'),
    );
    const hpPct = Math.round(hpFrac * 100);
    hpBox.replaceChildren(tagGauge(meter({ kind: 'player', label: '체력', icon: 'i-heal', value: hpPct, max: 100, compact: true, inside: true, zoneLow: 0.3, danger: hpFrac < 0.3, valueText: `${hpPct}%`, cap: hpShown.cap }), 'hp'));
    applyBlink(meters); // 깜빡이는 중이면 다시 그린 줄에도 (GDD 208장 3)
    applyBlink(hpBox);
    hpBox.title = `체력 ${hpPct}%`;
  }

  // ── 상태에 맞춰 제자리 갱신 ──
  function render(): void {
    // 휴식 칸 회복 모션 (C.176, GDD 106장 2): 머무는 동안 캐릭터 위로 초록 빛이 오른다
    healFx.hidden = exp.phase !== 'rest' || !ctx.restArrived;
    const spike = exp.lap >= PX.hungerSpikeLap;
    const hungerDanger = spike || exp.hunger >= PX.hungerMax * 0.8;

    paintMeters();
    const full = Math.round(fullnessOf(exp.hunger, PX.hungerMax));
    fullChip.set(full / PX.hungerMax, String(full), hungerDanger);
    condChip.set(exp.condition / PX.conditionMax, String(Math.round(exp.condition)), false);
    riskChip.set(exp.risk / RX.limit, exp.breakthrough ? `${Math.round(exp.risk)}` : String(Math.round(exp.risk)), Boolean(exp.breakthrough) || exp.risk >= 60,
      exp.breakthrough ? `${faction.frenzyName}!` : '',
      exp.breakthrough ? `${faction.frenzyName}! (${Math.round(exp.risk)})` : `${Math.round(exp.risk)} / ${RX.limit}`); // 폭주 블록 확률 문구 없음 (C.853)
    // 폭주·다음 칸 강적 칩 (C.281 그대로 — 배부름·컨디션·광기 위험은 판 막대 위험 색으로 보인다)
    frenzyChip.hidden = !inFrenzy(exp);
    aheadChip.hidden = !nextElite();
    // 보스 기척 (GDD 37장 2번): 자유 원정에 보스가 나온 바퀴, 보스 칸을 지나기 전까지. 걷기 화면에는 길이 안 보이므로 칸 번호·남은 칸으로 표시
    const omen = pendingFreeBoss(exp);
    banner.hidden = !exp.mutation && !omen;
    banner.classList.toggle('bha-exp__banner--boss', omen !== null);
    const bannerKids: HTMLElement[] = [];
    if (omen) {
      const c = chip(`보스 기척 · ${anyBossName(omen.bossId, faction.id)}`, 'danger');
      c.prepend(icon('i-warn', 'sm'));
      const den = exp.slots[omen.cell];
      bannerKids.push(c, el('span', 'bha-exp__bannersub', bossOmenSub(omen.cell, exp.pos, den ? tn(den) : null)));
    }
    if (exp.mutation) {
      const c = chip(`${exp.lap}바퀴 변이 · ${mutationName(exp.mutation, faction.id)}`, 'rare');
      c.prepend(icon('i-warn', 'sm'));
      bannerKids.push(c, el('span', 'bha-exp__bannersub', variantModsText(mutationMods(exp.mutation), faction.id).join(' · ')));
    }
    banner.replaceChildren(...bannerKids);
    main.classList.toggle('is-frenzy', inFrenzy(exp));

    walk.update({ walking: isWalking(exp.phase, ctx.paused) || (ctx.approaching && !ctx.paused) || (exp.phase === 'rest' && !ctx.restArrived && !ctx.paused), speed });

    // 머리 위 말풍선: 조우·획득·휴식·경고·일시정지·도착 때만 뜬다 (그냥 걷는 중에는 감춘다)
    const kind = msgKind(exp.phase, ctx.msg, spike);
    const text = bubbleText({ phase: exp.phase, paused: ctx.paused, msg: ctx.msg, kind, nestName: faction.nestName });
    msgEl.hidden = text === '';
    msgEl.className = `bha-exp__msg${kind ? ` bha-exp__msg--${kind}` : ''}`;
    msgEl.replaceChildren(icon(ctx.paused && exp.phase === 'moving' && !ctx.msg ? 'i-pause' : MSG_ICON[kind]), el('span', '', text));

    // 일시정지
    pauseBtn.replaceChildren(icon(ctx.paused ? 'i-play' : 'i-pause'));
    pauseBtn.classList.toggle('is-on', ctx.paused);
    pauseBtn.setAttribute('aria-label', ctx.paused ? '재개' : '일시정지');
    syncAbortBtn();
    bagBtn.disabled = !(exp.phase === 'moving' || exp.phase === 'rest'); // 걷기·휴식 중만 (전투는 [소모품], 이벤트·바퀴 끝 창은 그 창부터)
    // '손에 든 타일 n장' 표시 삭제 (C.750, 사용자 2026-12-09 "뭔 손에 든 타일 1장 이딴거뜨던데 없애라") — 손 타일 기능은 그대로
    main.classList.toggle('is-paused', ctx.paused);

    // 둥지 칸 도착: 귀환 / 한 바퀴 더. 이벤트 타일: 고르기 창. 미로 갈림길(수동): 카드 창 (GDD 6-17 ⑭)
    const junction = !!exp.branch && exp.phase === 'moving' && !exp.branch.auto && branchChoices(exp).length >= 2;
    const chestEv = ctx.isChestEvent();
    // 자동 진행이면 귀환/계속·이벤트 창을 띄우지 않는다 — autoChoose 가 잠깐 뒤 고른다 (C.732)
    const autoPick = !!exp.branch?.auto && (exp.phase === 'nest-choice' || (exp.phase === 'event' && !chestEv));
    main.classList.toggle('has-sheet', !autoPick && (exp.phase === 'nest-choice' || (exp.phase === 'event' && (!chestEv || ctx.chest === 'result')) || junction));
    main.classList.toggle('has-map', junction);
    // 걷는 동안 미로 칸 지도(오른쪽 위, 안개) + [자동] — 갈림길 카드 창이 떠 있으면 창 안 지도를 본다
    // 조우 연출(전투 단계, 전투 화면 열리기 전)에도 지도를 그대로 둔다 (C.750, 사용자 "조우하면 맵 왜 없어지는데")
    mazeHud.hidden = !(exp.branch && ((exp.phase === 'moving' && !junction) || exp.phase === 'battle'));
    autoFade.hidden = !(exp.branch?.auto && exp.phase !== 'ended');
    if (!autoFade.hidden) veil.sync();
    main.classList.toggle('is-auto', !autoFade.hidden); // 자동 진행 덮개 위로 [일시정지]를 올린다 (C.744)
    if (!mazeHud.hidden) paintMazeHud();
    if (autoPick) sheetBox.replaceChildren();
    else if (exp.phase === 'nest-choice') sheetBox.replaceChildren(...ctx.nestSheet());
    else if (exp.phase === 'event' && chestEv) {
      const parts = ctx.chest === 'result' ? ctx.lootSheet() : [];
      if (parts[1] && ctx.chestSteady) parts[1].classList.add('is-steady');
      ctx.chestSteady = parts.length > 0;
      sheetBox.replaceChildren(...parts);
    }
    else if (exp.phase === 'event') sheetBox.replaceChildren(...ctx.eventSheet());
    else if (junction) {
      // 이미 카드 창이 떠 있으면(다시 그리기) 튀어나오는 애니를 다시 하지 않는다 — 반쯤 투명한 틈에 뒤 화면이 비치지 않게 (C.601)
      const steady = !!sheetBox.querySelector('.bha-mazesheet');
      const parts = ctx.junctionSheet();
      if (steady) parts[1]!.classList.add('is-steady');
      sheetBox.replaceChildren(...parts);
      ctx.applyJunctionHold();
      // 튜토리얼 갈림길 안내 (GDD 13-2 v6.333, C.617): 갈림길 카드가 처음 뜰 때 안내 카드 1장(다른 튜토리얼 카드와 같은 틀 · 갈림길이라 시계는 이미 멈춤) — 닫으면 카드를 고른다
      if (exp.tutorial && !ctx.junctionGuided) {
        ctx.junctionGuided = true;
        // 안내를 닫은 바로 뒤에는 갈림길 카드가 ✓ 를 받지 않는다 (C.694, 사용자 2026-12-08 "튜토창 ㅇㅋ만 눌렀는데 선택지 지맘대로 선택함"):
        // 안내 [알겠어요]는 ✓ 진입 보호(C.522) 때문에 여러 번 누르게 되는데, 닫히자마자 기기 초점이 첫 카드로 가서 남은 ✓ 가 그 카드를 골랐다
        showGuide(faction, 'first-junction', { pauseLabel: '안내 중', onDone: () => holdJunctionCards(JUNCTION_GUIDE_HOLD_MS) });
      }
    }
    else {
      sheetBox.replaceChildren();
    }
  }

  function mazeProgressMeter(): HTMLElement {
    const m = branchMapOf(exp)!;
    const b = exp.branch!;
    const d = (id: string) => Math.abs(m.cells[id]!.x - m.cells[m.goal]!.x) + Math.abs(m.cells[id]!.y - m.cells[m.goal]!.y);
    const total = Math.max(1, d(m.start));
    const walked = b.visited.length - 1;
    // 외길(갈림길 없는 맵 — 스토리 모험 고정 맵): 진행 = 걸은 걸음 ÷ 전체 걸음, 글 = 'm/N걸음' (GDD 6-17 v6.613 — 바퀴 표기 없음)
    const cells = Object.values(m.cells);
    const lineSteps = cells.every((c) => c.next.length <= 1) ? cells.length - 1 : 0;
    const done = Math.round(Math.max(0, Math.min(1, lineSteps > 0 ? walked / lineSteps : 1 - d(b.at) / total)) * 100);
    // 바퀴 개념이 있는 모험(무한 — 모험 종류 데이터 laps)만 지금 바퀴를 같은 칸에 짧게 — 'n바퀴 · m걸음'
    const steps = lineSteps > 0 && !hasLaps(exp) ? `방 ${walked}/${lineSteps}` : `방 ${walked}개`;
    return meter({ kind: 'sp', label: '미로', icon: 'i-loop', value: done, max: 100, compact: true, valueText: exp.stage && hasLaps(exp) ? `${ctx.lapText(exp.stage.run ?? 1)} · ${steps}` : steps });
  }

  /** 목적지 이름 (카드 '○○ 쪽'): 보스 칸 = 보스 이름. 출구(끝방)는 카드에 방향을 안 보이므로 쓰지 않는다 (C.732) */
  function goalName(): string {
    const foe = stageBossFoeOf(exp); // 보스방 강적 (C.909 — 스토리 맵 데이터 boss)
    if (foe) return shownName(pickFaction(findEnemyDef(foe).name, faction.id));
    const bossId = groundBossId(exp.factionId, exp.groundId);
    return bossId ? anyBossName(bossId, faction.id) : '보스';
  }

  function paintMazeHud(): void {
    const m = branchMapOf(exp)!;
    const b = exp.branch!;
    mazeHud.replaceChildren(
      mazeView({ maze: m, at: b.at, visited: b.visited, known: b.known, cell: MAZE_HUD_CELL, window: { cols: 7, rows: 5 } }),
      el('span', 'bha-mazehud__steps bha-num', `탐색 ${b.visited.length - 1}`),
    );
  }

  /** 갈림길 카드 창 (GDD 6-17 ⑭ 초안 D, C.609): 왼쪽 = 안개 지도(지금 칸 둘레), 오른쪽 = 갈래마다 카드(방향 + 기척 힌트 + 보스 쪽). 기기 ▲▼ 카드 · ✓ 이동 */
  /** 갈림길 카드에 기기 ✓ 진입 보호를 건다 (device.ts confirm 이 data-dev-hold-until 을 본다 — 보호 중 ✓ 는 버리고 보호를 늘린다) */
  function holdJunctionCards(ms: number): void {
    ctx.junctionHoldUntil = performance.now() + ms;
    ctx.applyJunctionHold();
  }

  Object.assign(ctx, { paintMeters, render, goalName } satisfies Partial<ExpeditionCtx>);
}
