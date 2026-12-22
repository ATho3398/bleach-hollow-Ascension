// 블록 칸 그리기 (battleView.ts 에서 나눔, C.940)

import { formRelease, tryGetForm } from '../../data/evolution';
import { BASIC_SKILL_ID, blockEffect, blockElementOf, chainGroupsOf, liberationActive, runsOf, type Block, halted as combatHalted, kitBlockOf, kitCounterOpen, stanceOf, canSwitchStance, stanceSwitchWaitOf, statusMarksOf, evoSpecialOf, evoSpecialUsable, evoResting, evoHardenedStarts, evoChainLinkOf } from '../../engine/combat';
import { el, icon } from '../bha/dom';
import { setV2Locked, v2AttackKind, v2BlockEl, v2ChainEl, v2CutEl, type V2BlockKind } from '../bha/v2/battle';
import { blockVisual, groupCuts, playOnce, runSpecs, setText, type RunSpec } from '../bha/battle';
import { NORMAL_ELEMENT } from '../../data/elements';
import { elementLocalRect } from '../bha/viewport';
import { blockName, blockAbbr } from './text';
import type { BattleCtx } from './ctx';

/** 블록 칸 그리기 */
export function setupTray(ctx: BattleCtx): void {
  const { s, opts, bf, labels, p, capNow, hardName, hero, drawExecLines, tray, trayNote, marks, stanceKit, stanceBtn, evoOffNote } = ctx;
  // ── 블록 바 그리기 (바뀐 곳만) ──
  /** 누르고 있는 블록: uid 로 추적한다 (그 사이 앞 블록이 쓰여 칸 번호가 바뀌어도 따라간다) */
  ctx.down = null;
  const indexOfUid = (uid: number) => s.tray.findIndex((b) => b.uid === uid);
  const blockEls = new Map<number, HTMLElement>();
  const placedAt = new Map<number, number>();
  let seeded = false;
  /** 시작 블록 띵·띵·띵 (GDD 7절 v6.320, C.610 — 화면만): 엔진은 시작에 받은 블록을, 바는 startBlockGapSeconds 간격(전투 틱)으로 하나씩 평소 등장 연출(is-popin)로 보인다. uid → 보일 틱 */
  const startReveal = new Map<number, number>();
  if (!s.script && s.tick === 0) {
    const gapTicks = Math.max(1, Math.round((p.startBlockGapSeconds ?? 0) / p.tickSeconds));
    if ((p.startBlockGapSeconds ?? 0) > 0) s.tray.forEach((b, i) => startReveal.set(b.uid, (i + 1) * gapTicks));
  }
  let runSig = '';
  /** 체인 판은 블록이 자리 잡은 뒤에 (GDD 7-7 v6.392 사용자 2026-12-06 "블록 나오고 체인표시 띄워. 나오기도 전부터 체인 떠있노", C.665 — 화면만, 엔진 체인 판정 그대로):
   *  uid → 등장 연출(is-popin)이 끝나는 시각(performance.now ms). 그 전·아직 안 보인 시작 블록은 체인 판 계산에서 단독 취급 */
  const settleUntil = new Map<number, number>();
  let spawnMs = -1;
  const spawnDurMs = (): number => {
    if (spawnMs >= 0) return spawnMs;
    const v = getComputedStyle(tray.root).getPropertyValue('--bha-t-spawn').trim();
    const n = parseFloat(v);
    spawnMs = Number.isFinite(n) ? (v.endsWith('ms') ? n : v.endsWith('s') ? n * 1000 : n) : 240;
    return spawnMs;
  };
  let runEls: { spec: RunSpec; node: HTMLElement }[] = [];
  let cutEls: HTMLElement[] = [];
  let noteKey = '';

  /** 해방 블록 안 그림 (GDD 7-6 v6.385, C.658): 지금 몸의 해방 데이터 blockArt — 없으면 빈 칸 */
  const releaseArt = formRelease(opts.formId ? tryGetForm(opts.formId) : undefined, bf.id)?.blockArt;
  const makeBlock = (b: Block): HTMLElement => {
    const eff = blockEffect(s, b);
    const isBasic = b.kind === 'skill' && (b.traitId === BASIC_SKILL_ID || !b.traitId);
    const visual = blockVisual(b.kind, isBasic, eff?.skill.role ?? null);
    const label = blockName(b, labels, bf.id, s.params);
    // 그림 없는 블록 = 글자 (GDD 7-6 v6.392, C.665): 계열 약어 / 폭주 / 콤보·특수 블록 자기 이름 — 그림이 있으면 blockTileEl 이 글자를 안 쓴다
    const text = blockAbbr(b, labels, bf.id, s.params);
    const weak = eff?.matchup === 'strong';
    // 블록 칸 그림 (GDD 7-6 v6.385, C.658): 색 = 속성(공격) / 역할 고정 색(막기·회복·폭주·콤보·해방), 안 그림 = 사용자 확정 그림만 — 없으면 빈 칸
    if (visual === 'guard') return v2BlockEl({ kind: 'guard', label, text, uid: b.uid, weak });
    if (visual === 'heal') return v2BlockEl({ kind: 'heal', label, text, uid: b.uid, weak });
    if (visual === 'void') return v2BlockEl({ kind: 'void', label, text, uid: b.uid, weak });
    // 해방 블록 = 그 몸의 해방 그림(releases.json blockArt — 니에블라)
    if (b.kind === 'liberation') return v2BlockEl({ kind: 'release', art: releaseArt, label, text, uid: b.uid, weak });
    if (b.kind === 'combo') return v2BlockEl({ kind: 'combo', label, text, uid: b.uid, weak });
    // 진화체 특수 블록 (GDD 8-7 1차, C.499): 해방 색 (처형 블록 = 폭주 색), 속성이 적힌 것(C.515) = 그 속성 색
    const es = evoSpecialOf(s.params, b.traitId);
    if (es?.element) return v2BlockEl({ kind: v2AttackKind(es.element), label, text, uid: b.uid, weak: false });
    if (es) return v2BlockEl({ kind: es.usable === 'execBlock' ? 'void' : 'release', label, text, uid: b.uid, weak: false });
    // 초월자 전용 블록 (GDD 12-4 v6.048): 반격·해방 블록 = 해방 색, 붕옥 블록 = 폭주 색, 그 밖(귀도) = 콤보 색
    const kb = kitBlockOf(s.params, b.traitId);
    if (kb) return v2BlockEl({ kind: kb.voidSlot?.riskGain ? 'void' : kb.counter || kb.releaseOnly ? 'release' : 'combo', label, text, uid: b.uid, weak: false });
    // 블록 색 = 그 블록의 실제 속성 (C.131, GDD 77장 ⑦·79장): 기본 블록은 내 속성이 아니라 노말.
    // 안 그림 = 계열 그림 하나 고정 (GDD 7-6 v6.428 사용자 2026-12-08 "블록 색만 바뀌는거지 안에 그림은 그대로", C.700 — 옛 C.658 기본 블록만): 노멀·속성 상관없이 같은 계열이면 같은 그림(종족 설정 families[].blockArt), 그림 없는 계열(사신 권)은 글자
    const elId = isBasic ? NORMAL_ELEMENT : (b.element ?? blockElementOf(s.params, b));
    const art = b.family ? bf.families.find((f) => f.id === b.family)?.blockArt : undefined;
    return v2BlockEl({ kind: v2AttackKind(elId), art, label, text, uid: b.uid, weak });
  };

  /** 쓰여서 바에서 사라진 블록: 제자리에서 발동 연출(is-fire)을 하고 지운다 (엔진은 바로 뒤 블록을 당긴다 — 화면에서는 왼쪽 블록이 오른쪽으로 온다, C.216) */
  const fireAway = (node: HTMLElement) => {
    const g = elementLocalRect(tray.grid);
    const r = elementLocalRect(node);
    // 반격 창 발광(bha-kitglow)도 뗀다 — 그 무한 애니메이션이 is-fire 를 덮어 블록이 0.7초 공중에 떠 있었다 (C.445 사용자 '경화수월 렉')
    node.classList.remove('is-pressed', 'is-popin', 'is-cue', 'bha-kitglow');
    node.style.cssText = `position:absolute;left:${r.left - g.left}px;top:${r.top - g.top}px;width:${r.width}px;height:${r.height}px;z-index:5;margin:0`;
    tray.grid.append(node);
    node.classList.add('is-fire');
    const done = () => node.remove();
    node.addEventListener('animationend', done);
    window.setTimeout(done, 700);
  };

  const drawTray = () => {
    const count = s.tray.length;
    ctx.tutorial?.trayCount(count);
    // 사라진 블록
    const present = new Set(s.tray.map((b) => b.uid));
    const gone: number[] = [];
    for (const [uid, node] of blockEls) {
      if (present.has(uid)) continue;
      gone.push(placedAt.get(uid) ?? -1);
      blockEls.delete(uid);
      placedAt.delete(uid);
      fireAway(node);
    }
    // 체인 묶음 연출: 두 개 이상 한꺼번에 사라졌으면 그 묶음 표시도 발동
    if (gone.length >= 2) {
      const hit = runEls.find((r) => gone.some((i) => i + 1 >= r.spec.start && i + 1 < r.spec.start + r.spec.len));
      if (hit) {
        const ghost = hit.node.cloneNode(true) as HTMLElement;
        ghost.classList.add('is-fire');
        tray.grid.append(ghost);
        const done = () => ghost.remove();
        ghost.addEventListener('animationend', done);
        window.setTimeout(done, 900);
      }
    }
    // 묶음 (GDD 19-2): 같은 계열 덩어리를 앞에서부터 최대 체인 개씩 나눈 발동 묶음 + 덩어리 안 묶음 경계 표시
    const capTop = capNow();
    const link = evoChainLinkOf(s.params); // 섞인 체인 (C.638 벽력화륜)
    // 체인 판 = 자리 잡은 블록끼리만 (C.665): 아직 안 보인 시작 블록·등장 연출 중인 블록은 단독(solo)으로 — 연출이 끝나면 판이 뜬다
    const nowMs = performance.now();
    for (const [uid, t] of settleUntil) if (t <= nowMs || !blockEls.has(uid)) settleUntil.delete(uid);
    const shownTray = s.tray.map((b) => {
      const at = startReveal.get(b.uid);
      return (at !== undefined && s.tick < at) || settleUntil.has(b.uid) || (seeded && !blockEls.has(b.uid)) ? { ...b, solo: true } : b;
    });
    const groups = chainGroupsOf(shownTray, capTop, link);
    const specs = runSpecs(groups, (i) => s.tray[i]?.kind === 'skill', capTop);
    const cuts = groupCuts(runsOf(shownTray, link), groups).filter((i) => s.tray[i]?.kind === 'skill');
    // 굳은 묶음 (C.514 만리장): 그 묶음 체인 표시에 '굳음'
    const hardStarts = hardName ? evoHardenedStarts(s) : [];
    // 체인 판 색 = 묶음 첫 블록의 종류(속성) (GDD 7-6 v6.385, C.658)
    const runKind = (r: RunSpec) => (blockEls.get(s.tray[r.start - 1]?.uid ?? -1)?.dataset.kind ?? 'normal') as V2BlockKind;
    const sig = `${specs.map((r) => `${r.start}:${r.len}:${r.level}:${runKind(r)}`).join('|')}/${cuts.join(',')}/${hardStarts.join(',')}`;
    if (sig !== runSig) {
      runSig = sig;
      for (const r of runEls) r.node.remove();
      for (const c of cutEls) c.remove();
      runEls = specs.map((spec) => ({ spec, node: v2ChainEl({ ...spec, kind: runKind(spec) }, labels.chain, hardStarts.includes(spec.start - 1) ? hardName : undefined) }));
      cutEls = cuts.map(v2CutEl);
      for (const r of runEls) tray.grid.append(r.node);
      for (const c of cutEls) tray.grid.append(c);
    }
    // 칸마다 블록 배치 + 상태 클래스
    const casting = s.enemy.cast !== null;
    const counterOpen = kitCounterOpen(s);
    const lanternOn = !!stanceOf(s)?.lanterns && liberationActive(s);
    const drawUid = s.kit?.draw?.uid ?? null;
    tray.cells.forEach((cell, i) => {
      const at = s.tray[i] ? startReveal.get(s.tray[i]!.uid) : undefined;
      if (at !== undefined && s.tick >= at) startReveal.delete(s.tray[i]!.uid);
      const b = at !== undefined && s.tick < at ? undefined : s.tray[i]; // 아직 안 보일 시작 블록 = 빈 칸 (C.610)
      if (!b) {
        if (cell.firstChild) cell.replaceChildren();
        cell.toggleAttribute('data-dev-off', true);
        return;
      }
      let node = blockEls.get(b.uid);
      if (!node) {
        node = makeBlock(b);
        blockEls.set(b.uid, node);
        if (seeded || at !== undefined) {
          playOnce(node, 'is-popin'); // 시작 블록도 평소 등장 연출 (C.610)
          settleUntil.set(b.uid, performance.now() + spawnDurMs()); // 체인 판은 연출이 끝난 뒤 (C.665)
        }
      }
      placedAt.set(b.uid, i);
      if (node.parentElement !== cell) cell.replaceChildren(node);
      node.classList.toggle('is-cue', casting && node.dataset.kind === 'guard');
      // 보스 기믹 칸 봉인 (GDD 25-3): 글자가 '봉'으로 바뀌고 회색, 누를 수 없다
      // 막기·공허 경직 중(공격 불가)에는 블록을 쓸 수 없다 (GDD 105장 1번): 같은 잠금 표시
      // 진화체 특수 블록이 지금 꺼져 있으면(처형 블록 = 블록 처형선 위·강적·보스, GDD 8-8) 잠긴 모습 (C.499)
      const sealedNow = (b.sealTicks ?? 0) > 0 || combatHalted(s) || evoResting(s); // 진화체 '쉼'(C.643 아라포) 동안도 잠김
      const evoOff = !!evoSpecialOf(p, b.traitId) && !evoSpecialUsable(s, b);
      const locked = sealedNow || evoOff;
      setV2Locked(node, locked, !sealedNow); // 꺼진 특수 블록은 제 글자 그대로 (C.508 — '봉'은 봉인만)
      const offTip = evoOff && !sealedNow ? evoOffNote(b) : '';
      if (offTip) node.title = offTip;
      else node.removeAttribute('title');
      node.setAttribute('aria-disabled', String(locked));
      cell.toggleAttribute('data-dev-off', locked);
      node.classList.toggle('is-pressed', !!ctx.down && ctx.down.uid === b.uid);
      // 예약한 블록은 바에서 바로 빠진다 (GDD 7절 v6.320, C.610) — 옛 C.603 줄 순서 숫자·is-queued 없음
      // 반격 창 (GDD 12-4 v6.048 경화수월): 적 공격을 받은 뒤 창 동안 반격 블록 테두리 발광 · 천쇄참월 불 켠 블록도 같은 발광 (C.460)
      node.classList.toggle('bha-kitglow', (counterOpen && !!kitBlockOf(p, b.traitId)?.counter) || !!b.lit);
      // 표식 블록 (C.643 카사도르 사냥꾼 블록 — 펫이 바꾼 블록 테두리) · 강화 사냥꾼 블록
      node.classList.toggle('is-mark', !!b.mark);
      node.classList.toggle('is-mark-plus', !!b.markPlus);
      // 천쇄참월 (C.460): 블록은 회색(기존 봉인 회색 .is-sealed) — 누르면 불이 켜진다
      node.classList.toggle('is-sealed', lanternOn && !b.lit);
      if (drawUid !== null) node.classList.toggle('is-pressed', b.uid === drawUid);
    });
    seeded = true;
    hero.root.classList.toggle('is-rest', evoResting(s)); // 진화체 '쉼' (C.643)
    marks.update(statusMarksOf(s, bf.id)); // 스택 네모 (C.471) · 진화체 고유 능력 (C.499)
    drawExecLines(); // 처형선 (C.499): 스택으로 블록선이 오를 때도
    // 자세 모드 (C.460): [자세] 대기 (스택·상태는 체력 막대 위 네모, C.471)
    if (stanceKit && s.kit && stanceBtn) {
      const wait = stanceSwitchWaitOf(s);
      const key = `${s.kit.stance}|${wait > 0 ? wait.toFixed(1) : ''}|${liberationActive(s)}`;
      if (key !== ctx.stanceShown) {
        ctx.stanceShown = key;
        const ok = canSwitchStance(s);
        const next = stanceKit.stances[(s.kit.stance + 1) % stanceKit.stances.length]!.name;
        stanceBtn.disabled = !ok;
        stanceBtn.classList.toggle('is-disabled', !ok);
        setText(stanceBtn, wait > 0 ? `자세 ${wait.toFixed(1)}` : `→ ${next}`);
        stanceBtn.setAttribute('aria-label', `자세 바꾸기 — ${next}${wait > 0 ? ` (${wait.toFixed(1)}초 뒤)` : ''}`);
      }
    }
    // 안내 줄: 봉인
    const sealed = s.sealTicks > 0;
    tray.root.classList.toggle('is-sealed', sealed);
    let key = '';
    let build: (() => void) | null = null;
    if (sealed) {
      key = 'sealed';
      build = () => trayNote.replaceChildren(wrapNote('i-seal', `봉인 중: 새 ${labels.skillBlock}이(가) 생기지 않습니다. 있는 블록은 쓸 수 있습니다`));
    }
    if (key !== noteKey) {
      noteKey = key;
      if (build) build();
      else trayNote.replaceChildren();
    }
  };
  const wrapNote = (iconId: string, text: string): HTMLElement => {
    const w = el('span');
    w.append(icon(iconId, 'sm'), text);
    return w;
  };

  Object.assign(ctx, { indexOfUid, drawTray } satisfies Partial<BattleCtx>);
}
