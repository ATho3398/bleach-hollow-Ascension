// 출발 창 (chapterMapView.ts 에서 나눔): 스토리 스테이지 창 · 무한 모험 창이 같이 쓰는 틀 + 무한 모험 창
//  - 가운데 = 왼쪽 정보 + 가져갈 타일 칸 5개 | 오른쪽 자동 진행 설정, 아래 = [닫기][자동 진행][출발] (GDD 6-2·6-18, C.839·C.844·C.845)
//  - 무한 모험 창은 모험 카드 화면(adventureHubView.ts) 위에 뜬다 — 닫으면 카드 화면
import { button, el } from './bha/dom';
import { foeFacesGrid } from './enemyFaces';
import { rewardGrid } from './bha/rewardGrid';
import { rewardItemsOf } from './rewardItems';
import { confirmDialog } from './confirmDialog';
import { departRow } from './bha/departRow';
import { tileSlots } from './bha/tileSlots';
import { recPowerLine } from './bha/combatPower';
import { chapterName, getChapter } from '../data/adventure';
import { getGround } from '../data/grounds';
import { BALANCE } from '../config/balance';
import type { FactionConfig } from '../engine/faction';
import type { SaveData } from '../game';
import { clampEndlessLevel, endlessChapterOf, endlessRA } from '../engine/endless';

/** 모험 두 종류 이름 (GDD 6-2·6-18 — 두 종족 같음) */
export const STORY_NAME = '스토리 모험';
export const ENDLESS_NAME = '무한 모험';

/** 이벤트 칸이 없는 스테이지의 타일 칸 잠김 바 문구 (C.900, provisional) */
const NO_ROOM_TILE_TEXT = '이 스테이지에는 쓸 곳이 없습니다';

/** 출발 창 공용 설정 (GDD 6-2 v6.554, C.839): 가져갈 타일 · 자동 진행 · 출발 체력 — 스토리 스테이지 창·무한 모험 창이 같이 쓴다 */
export interface DepartOpts {
  /** 가진 타일 (장수만큼 반복된 id) */
  deck: readonly string[];
  /** 가져갈 타일 — 창을 닫았다 열어도(스테이지를 바꿔도) 같은 배열을 쓴다 */
  picked: string[];
  /** 타일 잠김 (첫 진화 전) — 칸 5개는 그 자리에 흐림 + 자물쇠 */
  tilesLocked: boolean;
  /** 타일 잠김 바 문구 (C.894 — '…후 해금') */
  tilesLockText?: string;
  /** 자동 진행 설정 칸 (C.844 — 창 오른쪽, 바꾸는 즉시 저장) */
  autoPanel: () => HTMLElement;
  autoLocked?: string;
  hpFraction?: number;
  hpNoWarn?: boolean;
}

/** 무한 모험 창 (GDD 6-18 v6.560, C.845 — 사용자 "무한모험도 맞춰"): 스테이지 창과 같은 틀 · 같은 타일 칸·자동 진행 설정(트랙 같은 저장값)·출발 줄 */
export interface EndlessDepartOpts {
  /** 처음 난이도 (모험 기억 · 없으면 추천) */
  level: number;
  /** 추천 난이도 (C.751) */
  recommended: number;
  /** 내 전투력 (권장 전투력 줄) */
  myPower: number;
  /** 그 난이도 첫 깸 영옥 · 이미 받았나 */
  jade: (level: number) => { n: number; taken: boolean };
  onGo: (level: number, picked: readonly string[], auto: boolean) => void;
}

/** 출발 창 틀 (스토리 스테이지 창 · 무한 모험 창 공용 — C.845): 가운데 = 왼쪽 정보 + 타일 칸 5개 | 오른쪽 자동 진행 설정, 아래 = [닫기][자동 진행][출발].
 *  창 크기 고정(chapterMap.css) — 무엇을 바꿔도 버튼·칸 자리·폭이 같다. 돌려주는 것 = 창 제목 칸(무한 모험 난이도를 바꾸면 글자만 바꾼다) */
export function openDepart(faction: FactionConfig, d: DepartOpts, titleText: string, info: HTMLElement, hard: boolean, go: (auto: boolean) => void, tilesOff = false): HTMLElement | null {
  const body = el('div', 'bha-chmap__pbody');
  const left = el('div', 'bha-chmap__pleft');
  // 잠김 바 문구: 타일 해금 전 = 해금 조건(C.896) · 이벤트 칸이 없는 스테이지(1챕터 — C.900) = '이 스테이지에는 쓸 곳이 없다'
  const lockText = d.tilesLocked ? d.tilesLockText : tilesOff ? NO_ROOM_TILE_TEXT : undefined;
  left.append(info, tileSlots({ factionId: faction.id, deck: d.deck, picked: tilesOff ? [] : d.picked, locked: d.tilesLocked || tilesOff, ...(lockText ? { lockText } : {}) }));
  body.append(left, d.autoPanel());
  confirmDialog({
    title: titleText, content: body, cls: `bha-chmap__dialog${hard ? ' is-hard' : ''}`, onYes: () => {},
    actions: (close) => {
      const shut = button({ label: '닫기', icon: 'i-close', size: 'lg', onClick: close }); // 다른 칸과 같은 버튼 틀(픽셀 스킨 도트 모양) — C.844
      shut.dataset.stageClose = '';
      const { row, start } = departRow({
        factionId: faction.id, deck: d.deck, picked: d.picked, tiles: false,
        onAutoStart: (goNow) => goNow(), // [자동 진행] = 바로 자동 출발 (설정은 창 안 칸, C.844)
        ...(d.autoLocked ? { autoLocked: d.autoLocked } : {}),
        ...(d.hpFraction !== undefined ? { hpFraction: d.hpFraction } : {}),
        ...(d.hpNoWarn ? { hpNoWarn: true } : {}),
        lead: shut,
        onGo: (auto) => { close(); go(auto); },
      });
      start.dataset.focus = '';
      return row;
    },
  });
  return body.closest('.bha-modal')?.querySelector<HTMLElement>('.bha-modal__title') ?? null;
}

/** 무한 모험 창 (GDD 6-18 v6.560, C.845): 제목 줄 = '무한 모험 · 챕터 이름' + 오른쪽 [◀] 난이도 n (추천) [▶] / 왼쪽 = 권장 전투력 · 첫 깸 보상 · 나오는 적 · 타일 칸 / 오른쪽 = 자동 진행 설정.
 *  난이도를 바꾸면 정보만 다시 그린다(창·버튼·칸 그대로, 단계 버튼 칸 폭 고정 — C.816). 제목 = '무한 모험 · 챕터 이름' */
export function openEndless(faction: FactionConfig, save: SaveData, d: DepartOpts, E: EndlessDepartOpts): void {
  const SN = faction.storyNames; // 종족 스토리 이름 덮어쓰기 (C.930)
  let level = clampEndlessLevel(E.level);
  const info = el('div', 'bha-chmap__panel bha-chmap__einfo');
  info.dataset.endlessPanel = '';
  const power = el('span', 'bha-chmap__epower');
  const down = button({ label: '난이도 내리기', icon: 'i-chevron-left', iconOnly: true, size: 'small', onClick: () => setLevel(level - 1) });
  down.dataset.levelDown = '';
  const up = button({ label: '난이도 올리기', icon: 'i-chevron-right', iconOnly: true, size: 'small', onClick: () => setLevel(level + 1) });
  up.dataset.levelUp = '';
  const lv = el('b', 'bha-num bha-plan__levelnum');
  const recB = el('span', 'bha-badge bha-plan__levelrec', '추천');
  const pick = el('div', 'bha-stepper bha-chmap__level');
  pick.append(down, lv, recB, up);
  const top = el('div', 'bha-chmap__etop');
  top.append(power);
  const titleText = el('span', 'bha-chmap__etitle');
  const rew = el('div', 'bha-chmap__reward');
  const foes = el('div', 'bha-chmap__foes');
  const mid = el('div', 'bha-chmap__prow');
  mid.append(rew, foes);
  info.append(top, mid);
  const titleOf = (): string => `${ENDLESS_NAME} · ${chapterName(getChapter(endlessChapterOf(level))!, SN)}`;
  function paintE(): void {
    const ch = getChapter(endlessChapterOf(level))!;
    power.replaceChildren(recPowerLine(E.myPower, endlessRA(level).R));
    lv.textContent = `난이도 ${level}`;
    pick.dataset.endlessLevel = String(level);
    const isRec = level === E.recommended;
    recB.classList.toggle('is-off', !isRec);
    if (isRec) { recB.removeAttribute('aria-hidden'); pick.dataset.endlessRec = ''; } else { recB.setAttribute('aria-hidden', 'true'); delete pick.dataset.endlessRec; }
    down.disabled = level <= 1;
    up.disabled = level >= BALANCE.provisional.endless.levels;
    const j = E.jade(level);
    const grid = rewardGrid(rewardItemsOf(faction, save, j.n > 0 ? [{ kind: 'jade' as const, n: j.n }] : []), { label: '첫 깸 보상', empty: '없음', ...(j.taken ? { taken: '수령' } : {}) });
    if (j.taken) grid.classList.add('is-taken');
    rew.replaceChildren(el('span', 'bha-label', '첫 깸 보상'), grid);
    foes.replaceChildren(el('span', 'bha-label', '나오는 적'), foeFacesGrid(faction, ch.elements ?? getGround(ch.groundId).elements));
    titleText.textContent = titleOf();
  }
  function setLevel(n: number): void {
    const v = clampEndlessLevel(n);
    if (v === level) return;
    level = v;
    paintE();
  }
  paintE();
  const titleEl = openDepart(faction, d, titleOf(), info, false, (auto) => E.onGo(level, d.picked, auto));
  // 난이도 단계 버튼 = 창 제목 줄 오른쪽 고정 자리 (제목 글자가 바뀌어도 단계 버튼 자리 그대로 — C.816)
  titleEl?.replaceChildren(titleText, pick);
}
