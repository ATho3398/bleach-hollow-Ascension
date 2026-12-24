// 위 상태 줄·걷는 그림·앞의 것 (expeditionView.ts 에서 나눔, C.940)

import { blockCells } from '../blockCells';
import { chapterName, chapterOfStage } from '../../data/adventure';
import { petBuddy } from '../bha/pet';
import { petName } from '../../inventory';
import { charArt } from '../../data/art/manifest';
import { synergyName } from '../../data/tiles';
import { getTrait, traitName } from '../../data/traits';
import { ENDLESS_NAME } from '../chapterMapView';
import { groundName, roomOf } from '../../engine/faction';
import { GROUNDS } from '../../data/grounds';
import { button, chip, el, icon } from '../bha/dom';
import { elementDot, paintElement } from '../bha/element';
import { roadPlanner } from '../bha/road';
import { playCosmeticFx, takeEnterFx } from '../bha/cosmeticFx';
import { walkScene } from '../bha/walk';
import { groundSceneBg } from '../bha/sceneBg';
import { nextCellIsElite } from '../warningLogic';
import { walkAhead } from '../bha/walkAhead';
import { keepOldIcons } from '../bha/iconMap';
import { statChip } from './statChip';
import { WALK_ART_BASE } from './options';
import type { ExpeditionCtx } from './ctx';

/** 위 상태 줄·걷는 그림·앞의 것 */
export function setupHud(ctx: ExpeditionCtx): void {
  const { exp, faction, h, tn } = ctx;
  // ── 고정 DOM (한 번만 만든다) ──
  // 걷는 화면 (GDD 18-7): 캐릭터가 장면 가득 걷고, 정보는 배경 위에 떠 있는 작은 칩(왼쪽 위), 캐릭터 머리 위 말풍선(조우·획득·안내),
  // 모서리 작은 버튼(오른쪽 위), 귀환·선택 말풍선(장면 위 오버레이)으로 띄운다. 별도 상태 줄·패널은 없다.
  const helpBtn = button({ label: '도움말', icon: 'i-help', iconOnly: true, variant: 'ghost', size: 'small' });
  const where = el('div', 'bha-exp__where');
  // 지금 고른 사냥터 이름 (GDD 24-2). 종족 전체 지역 이름(huntingGroundName)이 아니라 사냥터별 이름
  const groundLabel = exp.stage?.mode === 'endless' ? `${ENDLESS_NAME} ${exp.stage.level ?? 1}` : exp.raid && h.title ? h.title : exp.stage ? `${exp.stage.id} ${chapterOfStage(exp.stage.id) ? chapterName(chapterOfStage(exp.stage.id)!, faction.storyNames) : ''}` : groundName(faction, exp.groundId, Math.max(0, GROUNDS.findIndex((g) => g.id === exp.groundId))); // 스테이지 모험 = '4-1 카라쿠라 마을' (C.712)
  where.append(el('b', '', groundLabel));
  // GDD 197장 3 (C.319): 왼쪽 위 = C.281 능력치 상태창 그대로 — 사냥터 이름 · (폭주 칩 · 다음 칸 강적 칩) · 바퀴 진행 · 배부름 · 컨디션(+공허) · 광기/호로화 · 슬롯 줄.
  // 체력만 판에서 빼고 캐릭터 발밑 막대(GDD 189장 ② 확정 자리)에 둔다. 이름은 전부 종족 설정(fullnessName·riskGaugeName·frenzyName·slotName).
  // 폭주 상태 칩 (GDD 23-2): 폭주(호로화)한 원정의 남은 동안 보인다
  const frenzyChip = chip(faction.frenzyName, 'danger');
  frenzyChip.classList.add('bha-frenzychip');
  frenzyChip.prepend(icon('i-risk', 'sm'));
  frenzyChip.hidden = true;
  // 다음 칸이 강적 칸이면 작은 ⚠ (GDD 76장 3번)
  const aheadChip = chip('다음 칸 강적', 'danger');
  aheadChip.classList.add('bha-exp__ahead');
  aheadChip.prepend(icon('i-warn', 'sm'));
  aheadChip.hidden = true;
  where.append(frenzyChip, aheadChip);
  const nextElite = (): boolean => exp.phase === 'moving' && nextCellIsElite(exp);
  const meters = el('div', 'bha-stack bha-stack--tight');
  const condChip = statChip('i-cond', '--bha-cond', '컨디션', 3);
  const fullChip = statChip('i-hunger', '--bha-hunger', faction.fullnessName, 3);
  const riskChip = statChip('i-risk', '--bha-risk', faction.riskGaugeName, 3);
  // 발밑 체력 (방 .bha-room__hp 와 같은 C.281 막대, GDD 192장 2): meter player 하나, 숫자 'n%' 는 막대 안 가운데
  const hpBox = el('div', 'bha-exp__hp');

  // 특성 슬롯 한 줄: 왼쪽 위 판(C.281)과 일시정지 창에 하나씩
  const makeSlotsLine = (): HTMLElement => {
    const line = el('div', 'bha-exp__slots');
    line.append(icon('i-slot', 'sm'), el('span', '', faction.slotName));
    const cells = blockCells(exp.build);
    const empty = cells.filter((c) => c.kind === 'empty').length;
    for (const c of cells) {
      if (c.id) {
        const m = paintElement(el('span', `bha-lin${c.kind === 'basic' ? ' bha-exp__slot--basic' : ''}`), getTrait(c.id).element);
        m.append(elementDot(getTrait(c.id).element, faction.id), traitName(c.id, faction.id));
        line.append(m);
      } else if (c.kind !== 'empty') line.append(el('span', 'bha-faint', c.text));
    }
    if (empty > 0) line.append(el('span', 'bha-faint', `빈칸 ${empty}`));
    return line;
  };
  const slotsLine = makeSlotsLine();
  // 왼쪽 위 판 슬롯 칸 (C.853 사용자 2026-12-14 "왼쪽 위 텍스트 튀어나옴"): 판 폭 고정 — 이름 줄 대신 '본체 슬롯 · 빈칸 n' 한 줄 + 칸마다 속성 표시 한 줄(빈 칸 = 빈 동그라미).
  // 슬롯 수·이름 길이와 상관없이 두 줄 그대로. 이름은 낭독·마우스 글(aria-label·title), 일시정지 창은 이름 줄 그대로
  const makeSlotsPane = (): HTMLElement => {
    const box = el('div', 'bha-exp__slots bha-exp__slots--pane');
    const cells = blockCells(exp.build);
    const empty = cells.filter((c) => c.kind === 'empty').length;
    const head = el('div', 'bha-exp__slotshead');
    head.append(icon('i-slot', 'sm'), el('span', '', faction.slotName));
    if (empty > 0) head.append(el('span', 'bha-faint', `빈칸 ${empty}`));
    const dots = el('div', 'bha-exp__slotdots');
    for (const c of cells) {
      if (c.id) {
        const d = elementDot(getTrait(c.id).element, faction.id);
        if (c.kind === 'basic') d.classList.add('bha-exp__slot--basic');
        d.title = traitName(c.id, faction.id);
        dots.append(d);
      } else {
        const d = c.kind === 'locked' ? icon('i-lock', 'sm') : el('i', 'bha-eldot bha-exp__slotdot--empty');
        d.setAttribute('aria-label', c.text);
        dots.append(d);
      }
    }
    box.append(head, dots);
    const say = [...cells.filter((c) => c.kind !== 'empty').map((c) => (c.id ? `${traitName(c.id, faction.id)}${c.kind === 'basic' ? '(기본)' : ''}` : c.text)), ...(empty > 0 ? [`빈칸 ${empty}`] : [])].join(', ');
    box.setAttribute('aria-label', `${faction.slotName}: ${say}`);
    box.title = say;
    return box;
  };

  const chips = el('section', 'bha-exp__chips');
  chips.append(where, meters, makeSlotsPane());
  keepOldIcons(chips); // 판 안 아이콘 = C.281 그림 (전투 C.302 와 같은 방식, 이 판 안에서만)

  const walkArt = charArt(faction.id, h.tierIndex ?? 0, roomOf(faction).characterArt, WALK_ART_BASE, undefined, undefined, h.skinId);
  const walk = walkScene(faction.walkAnim, groundLabel, walkArt, groundSceneBg(faction, exp.groundId));
  const msgEl = el('p', 'bha-exp__msg');
  msgEl.setAttribute('aria-live', 'polite');
  walk.walker.append(msgEl); // 머리 위 말풍선
  // 휴식 회복 빛 (C.176, GDD 106장 2): 꾸밈 오라(.bha-walker::before)와 겹치지 않게 따로 둔 칸
  const healFx = el('span', 'bha-walker__heal');
  healFx.setAttribute('aria-hidden', 'true');
  healFx.hidden = true;
  walk.walker.append(healFx);
  // 데리고 간 펫 (GDD 90장): 걷는 캐릭터 뒤에 작게
  const buddy = petBuddy(exp.pet?.id ?? null, petName(exp.pet?.id ?? '', faction), faction, exp.pet?.skin); // 펫 스킨 (C.650)
  if (buddy) walk.walker.append(buddy);
  if (takeEnterFx()) window.setTimeout(() => playCosmeticFx('enter', walk.walker), 0); // 등장 연출 (GDD 25-11): 출발 직후 한 번
  // 걷는 앞쪽 (GDD 128장 2·3): 조우한 적·휴식 장소가 서는 길. 캐릭터보다 아래 층
  const ahead = walkAhead();
  walk.el.insertBefore(ahead.el, walk.walker);
  /** 적·장소가 다가오는 동안은 캐릭터가 계속 걷는다 */
  ctx.approaching = false;
  /** 지금 처리 중인 걸음이 갈림길 카드를 고른 걸음인가 (C.694) */
  ctx.justPicked = false;
  /** 갈림길 카드 ✓ 보호 마감 (performance.now 기준, C.694) */
  ctx.junctionHoldUntil = 0;
  ctx.restArrived = exp.phase === 'rest'; // 휴식 중에 다시 열면(이어하기) 이미 도착한 것으로
  const sceneWrap = el('section', 'bha-exp__scene');
  sceneWrap.append(walk.el);

  // 타일 배치판: 바퀴 끝 팝업에서만 쓴다 (원정 시작 전 배치는 placementView)
  const planner = roadPlanner({ exp, tileName: tn, onPlaced: () => h.onSave(), synergyName: (id) => synergyName(id, faction.id) });
  // 바퀴 변이 배너 (GDD 25-5 ④): 걷는 장면 위 가운데. C.170 의 위 가운데 길 칸 줄은 C.176 에 삭제(GDD 104장 3: 왼쪽 위 진행 막대와 겹침)
  const banner = el('div', 'bha-exp__banner');
  banner.setAttribute('role', 'status');
  /** 이벤트 창 안내 한 줄 (골드 부족 등) */
  ctx.eventNote = '';
  /** 이벤트 창에서 뒤로 = 이 선택 (없으면 안내만) */
  ctx.eventBack = null;

  Object.assign(ctx, {
    helpBtn, frenzyChip, aheadChip, nextElite, meters, condChip, fullChip, riskChip, hpBox, slotsLine, chips, walk, msgEl, healFx, ahead, sceneWrap,
    planner, banner,
  } satisfies Partial<ExpeditionCtx>);
}
