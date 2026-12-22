// 갈림길·바퀴 끝 창 (expeditionView.ts 에서 나눔, C.940)

import { getTile } from '../../data/tiles';
import { TRADE_CURRENCY_NAME } from '../../data/economy';
import { isStageLapEnd, branchChoices, branchMapOf, chooseDraft, hpShownOf, dirOf, mazeHint, towardGoal } from '../../engine/expedition';
import { junctionCards, mazeView } from '../bha/mazeView';
import { mazeHintText } from '../../data/maze';
import { tileHint } from '../labels';
import { tileCss, tileIconId } from '../bha/expedition';
import { button, el, fitOneLine, icon, meter, notice } from '../bha/dom';
import { fixParticles } from '../../engine/josa';
import { continueDetail, continueWords, lapGainLine } from '../bha/lapEnd';
import { lapItemSlot } from '../bha/lapItemSlot';
import { infoTip } from '../bha/infoTip';
import { MAZE_SHEET_CELL, EX } from './options';
import type { ExpeditionCtx } from './ctx';

/** 갈림길·바퀴 끝 창 */
export function setupSheets(ctx: ExpeditionCtx): void {
  const { exp, faction, h, tn, helpBtn, planner, pauseBtn, sheetBox } = ctx;
  /** 다시 그린 카드에도 같은 보호를 건다 — 안내를 닫으면 화면이 다시 그려져 카드가 새로 생긴다 */
  function applyJunctionHold(): void {
    if (performance.now() >= ctx.junctionHoldUntil) return;
    for (const b of sheetBox.querySelectorAll<HTMLElement>('.bha-mazecard')) b.dataset.devHoldUntil = String(ctx.junctionHoldUntil);
  }

  function junctionSheet(): HTMLElement[] {
    const m = branchMapOf(exp)!;
    const b = exp.branch!;
    const choices = branchChoices(exp);
    const title = el('h2', 'bha-sheet__title bha-title bha-grow');
    title.append(icon('i-target'), `갈림길 — ${choices.length}갈래`);
    const hpShown = hpShownOf(exp); // 빈사 = 지금 / 원래 최대 (GDD 3절 v6.320, C.610)
    const hpFrac = hpShown.fraction;
    const hpPct = Math.round(hpFrac * 100);
    const hpBar = meter({ kind: 'player', label: '체력', icon: 'i-heal', value: hpPct, max: 100, compact: true, inside: true, zoneLow: 0.3, danger: hpFrac < 0.3, valueText: `${hpPct}%`, cap: hpShown.cap });
    hpBar.classList.add('bha-lapend__hp');
    const winHead = el('div', 'bha-win-head bha-mazesheet__head');
    // 튜토리얼 미로 (GDD 13-2 v6.313 "튜토에선 힌트 알려주지 말고"): 기척·목적지 쪽 표시·[자동] 없음
    const tut = exp.tutorial === true;
    // 갈림길 카드 창에도 [일시정지] (C.744 — 뒤 HUD 는 창이 덮어 숨으니 창 머리에): 누르면 일시정지 창 → [귀환하기]. 튜토리얼은 귀환이 없어 안 둔다
    const sheetPause = button({ label: '일시정지', icon: 'i-pause', iconOnly: true, variant: 'ghost', size: 'small', onClick: () => pauseBtn.click() });
    sheetPause.dataset.junctionPause = '';
    winHead.append(title, hpBar, helpBtn); // 지도 [자동] 토글은 뺐다 (C.703 — 자동은 모험 준비 [자동 진행])
    if (!exp.tutorial) winHead.append(sheetPause);
    const gName = ctx.goalName();
    const cards = junctionCards(
      choices.map((to) => ({ to, dir: dirOf(m.cells[b.at]!, m.cells[to]!), hint: tut ? null : mazeHintText(mazeHint(m, b.at, to)), toward: !tut && m.goalKind !== 'exit' && towardGoal(m, b.at, to) })), // 출구(끝방) 쪽 표시 없음 — 지도에 출구가 안 보여 근거 없는 표시 (C.732, 사용자 2026-12-08 "출구가 어딨다고 출구쪽 ㅇㅈㄹ하냐")
      gName,
      ctx.pickBranch,
    );
    const mapCol = el('div', 'bha-mazesheet__map');
    mapCol.append(mazeView({ maze: m, at: b.at, visited: b.visited, known: b.known, cell: MAZE_SHEET_CELL, window: { cols: 7, rows: 7 } }), el('span', 'bha-mazesheet__steps bha-num', `탐색 ${b.visited.length - 1}`)); // 길 고르기 설명 삭제 (C.720 — 검수 1208 #9)
    const body = el('div', 'bha-win-body bha-mazesheet__body');
    body.append(mapCol, cards);
    const sheet = el('div', 'bha-sheet bha-win bha-sheet--wide bha-mazesheet');
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-label', '갈림길');
    sheet.dataset.branchSheet = 'pick';
    sheet.append(winHead, body);
    return [el('div', 'bha-sheet__scrim'), sheet];
  }

  /** 바퀴 표시 (v6.463): 무한 모험 'n바퀴' — 바퀴 개념이 있는 모험만 부른다(스토리 모험은 바퀴 없음, v6.613 — 모험 종류 데이터 laps) */
  function lapText(run: number): string {
    return `${run}바퀴`;
  }

  function nestSheet(): HTMLElement[] {
    const over = exp.lap >= EX.defaultLaps;
    const d = exp.draft;
    const title = el('h2', 'bha-sheet__title bha-title bha-grow');
    // 머리 한 줄 (C.218, GDD 140장 2): "1바퀴 끝 — 타일 1장 고르기". v2 창 머리 48(.bha-win-head) — [?] 는 머리 오른쪽 칸 (T-2: 시트가 머리 줄을 대신)
    const cpHere = exp.branch ? branchMapOf(exp)!.cells[exp.branch.at]?.kind === 'checkpoint' : false;
    const lapEnd = isStageLapEnd(exp);
    title.append(icon('i-nest'), lapEnd ? `${exp.stage?.run ?? 1}바퀴 끝` : exp.branch ? (cpHere ? '체크포인트 — 귀환하시겠습니까?' : '휴식 칸 — 귀환하시겠습니까?') : d && d.picked === null ? `${exp.lap}바퀴 끝 — 타일 1장 고르기` : `${exp.lap}바퀴 끝 — ${faction.nestName}에 도착`);
    // 지금 체력 (GDD 193장 3): 머리 줄 오른쪽 = 걷기 화면과 같은 C.281 체력 막대(숫자 막대 안) — 더 갈지 말지의 근거. 본문(뽑기·배치판)을 밀지 않는다
    const hpShown = hpShownOf(exp); // 빈사 = 지금 / 원래 최대 (GDD 3절 v6.320, C.610)
    const hpFrac = hpShown.fraction;
    const hpPct = Math.round(hpFrac * 100);
    const hpBar = meter({ kind: 'player', label: '체력', icon: 'i-heal', value: hpPct, max: 100, compact: true, inside: true, zoneLow: 0.3, danger: hpFrac < 0.3, valueText: `${hpPct}%`, cap: hpShown.cap });
    hpBar.classList.add('bha-lapend__hp');
    hpBar.dataset.lapHp = String(hpPct);
    const winHead = el('div', 'bha-win-head');
    // 다음 바퀴 준비 — 소모품 칸 (GDD 212장 3): 머리 줄 체력 왼쪽 작은 버튼(본문을 밀지 않는다, C.358), 누르면 가방의 다른 소모품으로 바꿔 끼우기·빼기
    const li = h.lapItem;
    winHead.append(title, ...(li ? [lapItemSlot({ line: li.line(), short: li.short(), filled: li.filled(), canChange: li.canChange(), onChange: () => li.change(() => ctx.render()) })] : []), hpBar, helpBtn);
    const ret = button({
      label: '귀환', icon: 'i-return', variant: 'primary', size: 'lg',
      onClick: ctx.doReturn,
    });
    const more = button({
      icon: 'i-loop', size: 'lg',
      onClick: ctx.doContinue,
    });
    const label = el('span', 'bha-btn__label');
    // 미로 (GDD 6-17, C.597 → C.609): 휴식 칸·체크포인트 창 = [귀환] / [계속](미로를 이어 간다, 걸은 칸)
    const bm = exp.branch ? branchMapOf(exp) : null;
    // 스테이지 모험 바퀴 끝 (v6.463): [계속] = 다음 바퀴 새 미로
    if (lapEnd) label.append('계속', el('span', 'bha-btn__sub', `(${lapText((exp.stage?.run ?? 1) + 1)})`));
    else if (bm) label.append('계속', el('span', 'bha-btn__sub', `(방 ${exp.branch!.visited.length - 1}개 탐색했습니다)`));
    else label.append('한 바퀴 더', el('span', 'bha-btn__sub', `(${exp.lap + 1}바퀴)`));
    more.append(label);
    // 이어하기 배율 (GDD 121장 5 · 193장 3): [한 바퀴 더] 아래에 다음 바퀴를 말로('적이 더 세지고 보상이 늘어난다'), 배율 숫자는 옆 ⓘ
    const nx = exp.lap + 1;
    // 미로: 설명 줄(계속·귀환 규칙·체크포인트 안내) 삭제 (C.720 — 검수 1208 #9)
    const multLine = el('p', 'bha-continue-mult', bm ? '' : continueWords(nx));
    multLine.hidden = !!bm;
    multLine.dataset.continueMult = '';
    const multInfo = infoTip('다음 바퀴', () => ({ lead: '한 바퀴 더 돌면 적과 보상이 이만큼 커집니다', groups: [continueDetail(nx)] }));
    multInfo.classList.add('bha-continue__info');
    if (bm) multInfo.hidden = true;
    // 창이 뜨면 기기 초점 = [귀환] (GDD 176장 2) — 창 뒤 모서리 버튼은 visibility 로 숨어 초점 순서에서 빠진다
    ret.dataset.devStart = 'nest-choice';
    const grid = el('div', 'bha-grid2');
    grid.append(ret, more);
    // 버튼 아래 작은 글 두 칸: [귀환] 아래 = 이번 바퀴 얻은 것(GDD 193장 3 — 돌아가면 지킨다는 [귀환] 설명으로), [한 바퀴 더] 아래 = 다음 바퀴(말로) + ⓘ (C.218)
    const notes = el('div', 'bha-continue__notes');
    const gain = el('p', 'bha-continue-keep bha-lapend__gain', lapGainLine(exp, faction.foodGroupName, TRADE_CURRENCY_NAME, faction.absorbActionName));
    gain.dataset.lapGain = '';
    gain.title = `${gain.textContent} — 돌아가면 얻은 것을 지킵니다`;
    multLine.title = multLine.textContent ?? '';
    ret.title = '돌아가면 얻은 것을 지킵니다';
    notes.append(gain, multLine, multInfo);
    const actions = el('div', 'bha-continue');
    actions.append(grid, notes);
    // v2 창 (GDD 183장 S12): 머리 48 · 본문(뽑기 · 손 · 배치판, 안에서 스크롤) · 아래 [귀환]/[한 바퀴 더] 같은 크기 48
    const sheet = el('div', 'bha-sheet bha-win bha-lapend');
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-label', `${faction.nestName}에 도착했습니다`);
    // 설명 영역(낮은 LCD 에서는 이 안만 스크롤)과 버튼 줄을 나눈다: 귀환/한 바퀴 더 버튼은 항상 보인다
    const info = el('div', 'bha-win-body bha-sheet__scroll');
    // 노란 알림은 맨 위 (GDD 140장 2)
    // 권장 바퀴 딱 = '다 돌았다', 넘기면 '넘겼다' (GDD 176장 18: 2바퀴 막 끝냈는데 '넘겼다'였다)
    if (over && !exp.branch) info.append(notice('warn', exp.lap === EX.defaultLaps ? '권장 바퀴를 다 돌았습니다. 더 돌수록 보상도 위험도 커집니다.' : `권장 ${EX.defaultLaps}바퀴를 넘겼습니다. 더 돌수록 보상도 위험도 커집니다.`));
    // 바퀴 끝 임시 타일 한 줄 알림 (GDD 210장 2, C.355): 이번 바퀴 끝에 받은 임시 타일(고르기 없음) — 없으면 줄 없음
    const lapTemp = (exp.tempLog ?? []).find((t) => t.from === 'lap' && t.lap === exp.lap);
    if (lapTemp) {
      const line = notice('info', `받은 타일: ${tn(lapTemp.tileId)} — 이번 모험 동안만 길에 놓을 수 있습니다`, { icon: 'i-timer' });
      line.dataset.lapTemp = lapTemp.tileId;
      info.append(line);
    }

    // 가로 화면 한 장에 다 들어가게 (C.218, GDD 140장 2): 드래프트가 있으면 왼쪽 = 카드 3장(같은 크기 세로 줄), 오른쪽 = 길·손 배치판
    const body = el('div', `bha-nestsheet__body${d ? ' has-draft' : ''}`);
    if (d) sheet.classList.add('bha-sheet--wide');
    // 드래프트 (GDD 25-5 ①): 3장 중 1장 → 이번 바퀴 길에 바로 놓는다(보관함에는 안 들어감, 안 놓고 계속하면 사라진다)
    if (d) {
      const box = el('div', 'bha-draft');
      box.dataset.draft = d.picked === null ? 'open' : 'picked';
      const head = el('p', 'bha-sheet__body bha-draft__head');
      // 임시 타일 설명은 여기 한 번만 (C.218)
      head.append(d.picked === null ? `${d.options.length}장 중 1장 — 이번 모험에만 쓰는 타일` : fixParticles(`${tn(d.options[d.picked]!)}을(를) 골랐습니다 — 아래 길에 놓거나 손에 둡니다`));
      const row = el('div', 'bha-draft__row');
      d.options.forEach((id, i) => {
        const t = getTile(id);
        const css = tileCss(t.kind);
        const card = el('button', `bha-tilechip bha-tilechip--${css} bha-draft__card${d.picked === i ? ' is-selected' : ''}`);
        card.type = 'button';
        card.disabled = d.picked !== null;
        card.setAttribute('aria-pressed', String(d.picked === i));
        // 이름 = 맨 위 한 줄(카드 폭 전부, 넘치면 글자 줄임 — C.309), 아래 = 아이콘(24) + 설명 두 줄 (C.310 아이콘 되살림 — 190장, 옆 손 카드와 같은 모양)
        const ic = el('span', 'bha-tilechip__icon');
        ic.append(icon(tileIconId(css)));
        card.append(fitOneLine(el('b', 'bha-draft__name', tn(id))), ic, el('small', 'bha-draft__hint', tileHint(t, faction.id)));
        card.title = `${tn(id)} — ${tileHint(t, faction.id)}`; // 설명은 카드에서 두 줄까지 (C.308)
        if (t.kind === 'event' || !exp.deck.includes(id)) card.append(el('span', 'bha-chip bha-chip--rare bha-draft__tag', t.kind === 'event' ? '이벤트' : '새 타일'));
        card.onclick = () => {
          const r = chooseDraft(exp, i);
          if (!r.ok) return;
          h.onSave();
          ctx.render();
        };
        row.append(card);
      });
      box.append(head, row);
      body.append(box);
    }
    if (!exp.branch && (exp.hand.length > 0 || planner.canEdit() || d)) {
      // 받은 타일(임시, GDD 121장 4 ②)은 지금 다음 바퀴 칸에 놓거나 손에 두고 다음 바퀴에 놓는다. 원정이 끝나면 사라진다. 이 팝업이 길 순서가 보이는 유일한 곳
      // 놓는 법은 배치판 안내 줄(road note)이 말한다 — 같은 설명을 두 번 쓰지 않는다 (C.218)
      body.append(planner.el);
      planner.refresh();
    }
    if (body.childElementCount > 0) info.append(body);
    // GDD 173장 2: 고르기·배치로 안 글이 바뀌는 창(뽑기·손·배치판)은 높이 고정 → [귀환]·[한 바퀴 더]가 위아래로 안 움직인다
    if (body.childElementCount > 0) sheet.classList.add('bha-sheet--fixed');
    actions.classList.add('bha-win-foot');
    sheet.append(winHead, info, actions);
    return [el('div', 'bha-sheet__scrim'), sheet];
  }

  Object.assign(ctx, { applyJunctionHold, junctionSheet, lapText, nestSheet } satisfies Partial<ExpeditionCtx>);
}
