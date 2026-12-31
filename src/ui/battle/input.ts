// 누르기·끌기·단축키 (battleView.ts 에서 나눔, C.940)

import { canLiberate, liberationActive, type Block, type CombatInput, canGuard, canUseGear, canUseItem, halted as combatHalted, kitBlockOf, stanceOf, canSwitchStance, evoSpecialOf, evoSpecialUsable, evoSpecialOffReason, foeExecuteRingOf } from '../../engine/combat';
import { v2Toast } from '../bha/v2/components';
import { elementLocalRect, pointerLocal } from '../bha/viewport';
import { pickDialog } from '../pickDialog';
import { showToast } from '../bha/nest';
import { releaseUse, slotAt } from '../pointer';
import { trayIndexAtScreen } from '../trayFlip';
import { registerShortcutHandlers } from '../bha/shortcuts';
import { currentViewState } from '../viewScale';
import { blockName } from './text';
import type { BattleCtx } from './ctx';

/** 누르기·끌기·단축키 */
export function setupInput(ctx: BattleCtx): void {
  const { s, opts, bf, labels, p, cap, execRing, tray, libBtn, stanceBtn, guardBtn, itemBtn, gearBtn, halted, app, evoOffNote, indexOfUid, drawTray } = ctx;
  // ── 입력: 포인터 이벤트(터치·마우스 공통). 클릭 = 같은 블록 위에서 누르고 뗀 것. 시간·거리 제한은 없다 ──
  const queue: CombatInput[] = [];
  // 칸 찾기는 기기 안 좌표(가로 방향)로: 세로 폰에서는 기기를 돌려 놓았으므로 화면 좌표를 바꿔 쓴다 (GDD 16-6)
  const slotOf = (e: { clientX: number; clientY: number }) => {
    const r = elementLocalRect(tray.grid);
    return trayIndexAtScreen(slotAt(pointerLocal(e).x, r.left, r.width, cap), cap, ctx.trayFlip); // 칸 1 = 맨 오른쪽 (C.216, GDD 138장 2 — 블록 바 rtl) · 반전 설정이면 맨 왼쪽 (C.541)
  };
  // 해방 버튼: 블록과 같은 판정 (버튼 위에서 누르고 버튼 위에서 떼면 사용 — 옛 저장 필살기 버튼 판정)
  let libDown: number | null = null;
  const overLib = (e: PointerEvent) => {
    const r = libBtn.getBoundingClientRect();
    return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  };
  libBtn.addEventListener('pointerdown', (e) => {
    if (libDown !== null || s.status !== 'playing') return;
    libBtn.setPointerCapture(e.pointerId);
    libDown = e.pointerId;
    libBtn.classList.add('is-pressed');
  });
  libBtn.addEventListener('pointercancel', () => {
    libDown = null;
    libBtn.classList.remove('is-pressed');
  });
  libBtn.addEventListener('pointerup', (e) => {
    if (libDown !== e.pointerId) return;
    libDown = null;
    libBtn.classList.remove('is-pressed');
    if (overLib(e) && canLiberate(s) && !halted()) queue.push({ type: 'liberate' });
  });
  // 기기 ✓·키보드(detail 0 = 포인터가 아닌 누름): 손가락 판정은 위 pointerup 이 한다 (C.197)
  libBtn.addEventListener('click', (e) => {
    if (e.detail === 0 && app.isConnected && !ctx.stopped && canLiberate(s) && !halted()) queue.push({ type: 'liberate' });
  });
  // 막기·소모품·장비: 누르면 바로 (엔진이 게이지·쿨다운·잠김을 판정)
  const canAct = { guard: canGuard, item: canUseItem, gear: canUseGear } as const;
  const pressAct = (kind: 'guard' | 'item' | 'gear'): boolean => {
    if (!app.isConnected || ctx.stopped || s.status !== 'playing' || halted() || !canAct[kind](s)) return false;
    queue.push({ type: kind });
    return true;
  };
  for (const [kind, btn] of [['guard', guardBtn], ['item', itemBtn], ['gear', gearBtn]] as const) btn.root.addEventListener('click', () => void (pressAct(kind) || (kind === 'item' && pickItem())));
  // [자세] (GDD 12-4 천년혈전, C.460): 엔진이 대기·만해 중 잠김을 판정
  stanceBtn?.addEventListener('click', () => {
    if (app.isConnected && !ctx.stopped && s.status === 'playing' && canSwitchStance(s)) queue.push({ type: 'stance' });
  });
  /** 빈 소모품 칸 고르기 (GDD 193장 6): 칸이 비었을 때 [소모품]을 누르면 고르기 창 — 열려 있는 동안 전투가 멈춘다(도움말과 같이). 버튼 모양은 그대로(C.302 C.281) */
  function pickItem(): boolean {
    if (opts.rule?.itemBlocked) {
      if (app.isConnected && !ctx.stopped && s.status === 'playing' && !halted()) v2Toast(app, opts.rule.itemBlocked);
      return true;
    }
    const pk = opts.pickBattleItem;
    if (opts.sharedItems && opts.sharedItems.left() <= 0) return false;
    if (!pk || s.params.battleItem || s.script || !app.isConnected || ctx.stopped || s.status !== 'playing' || halted()) return false;
    const options = pk.options();
    // 0개여도 고르기 창은 연다 — 안에서 '없음' (C.823, 사용자 2026-12-10 "소모품 없다고 장비에 소모품 탭 없애지마")
    ctx.overlayOpen = true;
    pickDialog({
      title: '소모품 고르기', body: options.length === 0 ? '넣을 전투 소모품이 없습니다.' : `소모품 칸에 넣고 이 전투에서 바로 쓸 수 있습니다${opts.sharedItems ? `(이 도전에서 ${opts.sharedItems.left()}번 남음)` : '(전투당 1번)'}.`,
      options: options.map((o) => ({ key: o.id, label: o.label, onPick: () => { ctx.armedItem = pk.pick(o.id); } })),
      onClose: () => { ctx.overlayOpen = false; },
      cls: options.length > 3 ? 'bha-shoppick--two' : undefined,
    });
    return true;
  }
  const endPress = () => {
    ctx.down = null;
    drawTray();
  };
  // 처형 막기 (GDD 8-8 v6.160 ④, C.531): 누르는 순간(pointerdown) 입력 — 판정은 엔진(원이 닿는 틱 ± 판정). 기기 ✓·키보드는 click(detail 0)
  const pressExecRing = (): void => {
    if (!app.isConnected || ctx.stopped || s.status !== 'playing' || halted() || !foeExecuteRingOf(s)) return;
    if (!queue.some((q) => q.type === 'execute-guard')) queue.push({ type: 'execute-guard' });
  };
  execRing.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    pressExecRing();
  });
  execRing.addEventListener('click', (e) => {
    if (e.detail === 0) pressExecRing();
  });
  /** 처형 원 그리기: 원 테두리 배율 = 1(표식 테두리) + 남은 시간 비율 × (시작 배율 − 1). 판정 안이면 is-now(막기 색) */
  const EXEC_RING_START = 2.4;
  const drawExecRing = (): void => {
    const ring = s.status === 'playing' ? foeExecuteRingOf(s) : null;
    execRing.hidden = !ring;
    if (!ring) return;
    const total = Math.max(1, ring.hitTick - ring.startTick);
    const left = ring.hitTick - (s.tick + Math.min(1, ctx.execAcc() / (s.params.tickSeconds * 1000)));
    const k = Math.max(-0.15, Math.min(1, left / total));
    execRing.style.setProperty('--bha-execring-scale', (1 + k * (EXEC_RING_START - 1)).toFixed(3));
    execRing.classList.toggle('is-now', Math.abs(s.tick + 1 - ring.hitTick) <= ring.windowTicks);
  };
  /** 꺼진 진화체 특수 블록을 누르면 왜 꺼졌는지·켜는 법 한 줄 (C.508 점검C 8 — 공화 허무 블록, 블록 처형선 0) */
  let offToldAt = 0;
  const tellEvoOff = (uid: number) => {
    const b = s.tray.find((x) => x.uid === uid);
    if (!b || !evoSpecialOf(p, b.traitId) || evoSpecialUsable(s, b)) return;
    const note = evoOffNote(b);
    if (!note || Date.now() - offToldAt < 2500) return;
    offToldAt = Date.now();
    showToast({ eyebrow: `${blockName(b, labels, bf.id, p)} 꺼짐${evoSpecialOffReason(s, b) === 'line0' ? ' · 처형선 0%' : ''}`, title: note }, 0, 3200);
  };
  // 발도 충전 (GDD 12-4 천년혈전 대도, C.460): 지금 자세 블록을 누르는 순간 충전 시작, 떼면(어디서든) 쓰인다 — 엔진이 평타 시각을 넘겼는지 판정
  let drawPtr: number | null = null;
  const isDrawBlock = (b: Block | undefined): boolean => {
    const st = stanceOf(s);
    return !!b && !!st?.draw && !liberationActive(s) && kitBlockOf(p, b.traitId)?.id === st.block;
  };
  const endDraw = () => {
    if (drawPtr === null) return;
    drawPtr = null;
    if (s.kit?.draw) queue.push({ type: 'draw-release' });
  };
  tray.root.addEventListener('pointerdown', (e) => {
    if (ctx.down || drawPtr !== null || s.status !== 'playing' || halted() || combatHalted(s)) return;
    const cell = slotOf(e);
    const b = s.tray[cell];
    if (!b) return;
    tray.root.setPointerCapture(e.pointerId);
    if (isDrawBlock(b)) {
      drawPtr = e.pointerId;
      queue.push({ type: 'draw', cell });
      return;
    }
    ctx.down = { uid: b.uid, id: e.pointerId };
    drawTray();
  });
  tray.root.addEventListener('pointercancel', () => {
    endDraw();
    endPress();
  });
  tray.root.addEventListener('pointerup', (e) => {
    if (drawPtr !== null && e.pointerId === drawPtr) {
      endDraw();
      return;
    }
    if (!ctx.down || e.pointerId !== ctx.down.id) return;
    tellEvoOff(ctx.down.uid);
    const input = releaseUse(ctx.down.uid, slotOf(e), s.tray);
    if (input && s.status === 'playing' && !halted()) queue.push(input);
    endPress();
  });
  // 기기 ✓ (C.197, GDD 122장 3): 커서가 있는 칸의 블록을 누른 것과 같다 (클릭·숫자키와 같은 판정)
  tray.cells.forEach((c, i) => c.addEventListener('bha-press', () => {
    const blk = s.tray[i];
    if (!app.isConnected || ctx.stopped || !blk || s.status !== 'playing' || halted() || combatHalted(s)) return;
    const input = releaseUse(blk.uid, i, s.tray);
    if (input) queue.push(input);
  }));
  // PC 단축키 (GDD 18-5): 숫자 N = N번 칸 블록, R = 해방 (저장 필살기 Q 는 C.134 에 삭제). 클릭과 같은 판정(releaseUse)을 쓴다
  const offKeys = registerShortcutHandlers({
    ...Object.fromEntries(Array.from({ length: p.trayCapacity }, (_, i) => [`block.${i + 1}`, () => {
      const blk = s.tray[i];
      if (!app.isConnected || ctx.stopped || !blk || s.status !== 'playing' || halted()) return false;
      const input = releaseUse(blk.uid, i, s.tray);
      if (input) queue.push(input);
      return !!input;
    }])),
    liberate: () => {
      if (!app.isConnected || ctx.stopped || !canLiberate(s) || halted()) return false;
      queue.push({ type: 'liberate' });
      return true;
    },
    guard: () => pressAct('guard'),
    item: () => pressAct('item') || pickItem(),
    gear: () => pressAct('gear'),
  });
  void offKeys;
  // 키보드: 블록에 초점을 두고 Enter/Space = 사용 (PC 모드의 Space 는 일시정지 단축키라 Enter 만)
  tray.root.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && !(e.key === ' ' && !currentViewState().pc)) return;
    const uid = Number((e.target as HTMLElement).dataset.uid);
    const from = Number.isFinite(uid) ? indexOfUid(uid) : -1;
    if (from < 0 || s.status !== 'playing' || halted()) return;
    e.preventDefault();
    queue.push({ type: 'use', cell: from, uid });
  });

  Object.assign(ctx, { queue, endPress, drawExecRing } satisfies Partial<BattleCtx>);
}
