// 일반 모험 챕터 맵 (GDD 6-2 v6.4xx, C.692 — 레벨 디자인 v3 ⑤장 · 사용자 고른 B안 '지도 + 아래 띠 + 노드 누르면 가운데 창'):
//  - 위 = 챕터 지도(배경 그림 키 scene.chapter.<n> — 그림 대기, 지금은 토큰 단색 + 흐린 챕터 이름) · 노드(1-1…) · 길 선(열린 구간 실선, 잠긴 구간 점선)
//  - 왼쪽 위 [월드맵으로][챕터 선택] · 아래 띠 = 지역 · 챕터 이름 · 클리어 n/전체, 띠 양끝 작은 ◀ ▶(이전/다음 챕터, 잠긴 다음 챕터 = 흐림 + 한 줄)
//  - 노드 누름 = 가운데 창(뒤 어둡게, 크기 고정): 제목 · 권장 · 첫 클리어 보상 · 나오는 적 얼굴 바둑판(누르면 적 정보) ·
//    아래 출발 줄 [닫기][타일 배치 n/5][자동 진행][출발] (C.839 — 옛 [출발 준비] → 모험 준비 화면 단계 삭제, 공용 departRow)
//  - 갈래 = 일반 모험 · 어려움 모험(v6.423): [챕터 선택] 창 위 [일반][어려움] 전환(잠기면 흐림 + 자물쇠), 어려움이면 지도·띠에 어려움 표지(is-hard)
//  - 재화 칩 없음. 문구·이름은 데이터(챕터·지역)·종족 설정(단계 이름·해방 이름) — 종족 id 분기 없음
import { button, el, icon, mountApp } from './bha/dom';
import { foeFacesGrid, stageFoesGrid } from './enemyFaces';
import { rewardGrid } from './bha/rewardGrid';
import { rewardItemsOf } from './rewardItems';
import { confirmDialog } from './confirmDialog';
import { departRow } from './bha/departRow';
import { tileSlots } from './bha/tileSlots';
import { showToast } from './bha/nest';
import { moreHint } from './bha/itemUi';
import { CHAPTERS, chapterName, gearHintText, getChapter, getStage, regionOf, RUNG_NAMES, type StageDef, type StageRung } from '../data/adventure';
import { stageCellCount } from '../data/adventure/maps';
import { getGround } from '../data/grounds';
import { chapterClearCount, DIFF_BIT, frontierStage, hardModeOpen, isChapterOpen, isCleared, isStageDiff, isStageOpen, STAGE_DIFFS, type AdventureState } from '../engine/adventure';
import { BALANCE } from '../config/balance';
import type { StageDiff } from '../engine/difficulty';
import type { FactionConfig } from '../engine/faction';
import type { SaveData } from '../game';
import { featureUnlocked } from '../engine/unlocks';
import { combatPowerOfSave } from '../home';
import { recPowerLine } from './bha/combatPower';
import { stageRecommendedR } from '../engine/expedition';
import { clampEndlessLevel, endlessChapterOf, endlessRA } from '../engine/endless';

/** 잠긴 챕터 알림 한 줄 (C.720): 일반 = 앞 챕터 보스, 어려움 = 같은 번호 일반 챕터 */
export function chapterLockText(no: number, mode: StageDiff): string {
  return mode === 'hard' ? `${DIFF_NAMES.normal} ${no}챕터를 깨면 열립니다` : `${no - 1}챕터 보스를 깨면 열립니다`;
}

export const DIFF_NAMES: Readonly<Record<StageDiff, string>> = { normal: '일반', hard: '어려움' };
/** 무한 모험 이름 (GDD 6-18 — 두 종족 같음) */
export const ENDLESS_NAME = '무한 모험';

/** 스테이지 창 아래 출발 줄 (GDD 6-2 v6.554, C.839) */
/** 이벤트 칸이 없는 스테이지의 타일 칸 잠김 바 문구 (C.900, provisional) */
const NO_ROOM_TILE_TEXT = '이 스테이지에는 쓸 곳이 없습니다';

export interface StageDepartOpts {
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
  /** [출발]·[자동 진행] 출발 (auto = 자동 진행) */
  onGo: (stageId: string, diff: StageDiff, picked: readonly string[], auto: boolean) => void;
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

export interface ChapterMapHandlers {
  onWorld: () => void;
  depart: StageDepartOpts;
  /** 챕터·고른 스테이지가 바뀌면 (세이브 chapterView·last 저장) */
  onChange?: () => void;
  /** [무한 모험] (GDD 6-18, C.738): 있으면 왼쪽 위 버튼 — 누르면 무한 모험 창 (C.845: 스테이지 창과 같은 틀) */
  endless?: EndlessDepartOpts;
  /** 챕터 맵을 열자마자 무한 모험 창 (모험 기억 — 마지막 출발이 무한 모험, C.792) */
  endlessOpen?: boolean;
  /** 무한 모험 잠김: 있으면 자물쇠 + 짧은 표시(예 '환생 1회'), 눌러도 안 열림 */
  endlessLocked?: string;
}

/** 권장 칸 이름: 1~4단계 = 종족 단계 이름, 해방 = 종족 해방 이름, 나머지 = 데이터 이름 */
export function rungName(faction: Pick<FactionConfig, 'tierNames'> & { ascension?: { name: string } }, rung: StageRung): string {
  const t = /^t(\d)$/.exec(rung);
  if (t) return `${t[1]}단계(${faction.tierNames[Number(t[1]) - 1] ?? ''})`;
  if (rung === 'ascended') return faction.ascension?.name ?? RUNG_NAMES.ascended;
  return RUNG_NAMES[rung];
}

/** 내 몸이 권장 칸에 닿았나 (단계·해방만 판정 — 그 위 칸은 판정 없이 보통 글자) */
function rungReached(save: Pick<SaveData, 'evolution'>, rung: StageRung): boolean {
  const t = /^t(\d)$/.exec(rung);
  if (t) return save.evolution.tierIndex >= Number(t[1]) - 1;
  if (rung === 'ascended') return !!save.evolution.ascended;
  return true;
}

export function chapterMapView(root: HTMLElement, faction: FactionConfig, save: SaveData, h: ChapterMapHandlers): void {
  const adv: AdventureState = save.adventure;
  const SN = faction.storyNames; // 종족 스토리 이름 덮어쓰기 (C.930)
  let mode: StageDiff = isStageDiff(adv.last.diff) && (adv.last.diff === 'normal' || hardModeOpen(adv)) ? adv.last.diff : 'normal';
  let front = frontierStage(adv, mode);
  let chapterNo = Math.min(Math.max(1, adv.chapterView || front.chapter), CHAPTERS.length);
  if (!isChapterOpen(adv, chapterNo, mode)) chapterNo = front.chapter;
  let sel: StageDef = getStage(adv.last.stage) ?? front;
  if (sel.chapter !== chapterNo || !isStageOpen(adv, sel.id, mode)) sel = pickIn(chapterNo);

  /** 그 챕터에서 고를 스테이지: 지금 도전할 곳 · 아니면 열린 마지막 · 첫 스테이지 */
  function pickIn(no: number): StageDef {
    const c = getChapter(no)!;
    return c.stages.find((s) => s.id === front.id) ?? [...c.stages].reverse().find((s) => isStageOpen(adv, s.id, mode)) ?? c.stages[0]!;
  }

  const map = el('div', 'bha-chmap__map');
  const panel = el('div', 'bha-chmap__panel');
  const title = el('b', 'bha-chmap__title');
  const region = el('span', 'bha-chmap__region');
  const count = el('span', 'bha-chmap__count');
  const modeTag = el('span', 'bha-badge bha-chmap__modetag', DIFF_NAMES.hard);
  const prev = button({ label: '이전 챕터', icon: 'i-chevron-left', iconOnly: true, size: 'small', onClick: () => go(chapterNo - 1) });
  const next = button({ label: '다음 챕터', icon: 'i-chevron-right', iconOnly: true, size: 'small', onClick: () => go(chapterNo + 1) });
  prev.dataset.chapterPrev = '';
  next.dataset.chapterNext = '';

  const toWorld = button({ label: '월드맵으로', icon: 'v2-map', size: 'small', onClick: h.onWorld });
  toWorld.dataset.chapterWorld = '';
  const pickCh = button({ label: '챕터 선택', icon: 'v2-list', size: 'small', onClick: () => openChapterList() });
  pickCh.dataset.chapterList = '';
  const tl = el('div', 'bha-chmap__tl');
  tl.append(toWorld, pickCh);
  if (h.endless) {
    const lockT = h.endlessLocked;
    const endless = button({ label: ENDLESS_NAME, icon: lockT ? 'i-lock' : 'i-loop', size: 'small', onClick: () => { if (!lockT) openEndless(); } });
    endless.dataset.chapterEndless = lockT ? 'locked' : '';
    if (lockT) {
      // 잠김 (C.732 자동 진행 잠금과 같은 방식): 자물쇠 + '환생 1회' 짧은 표시만 — 흐림·aria-disabled
      endless.classList.add('is-locked', 'is-disabled');
      endless.setAttribute('aria-disabled', 'true');
      endless.append(el('span', 'bha-btn__sub bha-chmap__endlock', lockT));
    }
    tl.append(endless);
  }

  function save_(): void {
    adv.chapterView = chapterNo;
    adv.last = { stage: sel.id, diff: mode };
    h.onChange?.();
  }

  function go(no: number): void {
    const c = getChapter(no);
    if (!c) return;
    if (!isChapterOpen(adv, no, mode)) {
      lockNote.textContent = chapterLockText(no, mode);
      lockNote.hidden = false;
      return;
    }
    chapterNo = no;
    sel = pickIn(no);
    save_();
    paint();
  }

  function setMode(m: StageDiff): void {
    if (m === mode || (m === 'hard' && !hardModeOpen(adv))) return;
    mode = m;
    front = frontierStage(adv, mode);
    if (!isChapterOpen(adv, chapterNo, mode)) chapterNo = front.chapter;
    sel = pickIn(chapterNo);
    save_();
    paint();
  }

  function openChapterList(): void {
    const box = el('div', 'bha-chmap__chbox');
    const tabs = el('div', 'bha-chmap__modes');
    tabs.setAttribute('role', 'group');
    tabs.setAttribute('aria-label', '모험 갈래');
    const list = el('div', 'bha-chmap__chlist');
    const paintList = () => {
      tabs.replaceChildren(...STAGE_DIFFS.map((m) => {
        const open = m === 'normal' || hardModeOpen(adv);
        // 잠긴 [어려움] = 흐림 + 누르면 알림 한 줄 (C.720 — 검수 1208 #5, C.716 보스전 어려움과 같은 방식)
        const b = button({ label: DIFF_NAMES[m], size: 'small', on: m === mode, icon: open ? undefined : 'i-lock', onClick: () => {
          if (!open) return void showToast({ eyebrow: DIFF_NAMES[m], title: chapterLockText(1, m) }, 0, 1800);
          setMode(m); paintList();
        } });
        if (!open) { b.classList.add('is-locked'); b.setAttribute('aria-disabled', 'true'); }
        b.dataset.mode = m;
        b.setAttribute('aria-pressed', String(m === mode));
        return b;
      }));
      list.replaceChildren(...CHAPTERS.map((c) => {
        const open = isChapterOpen(adv, c.no, mode);
        const b = el('button', `bha-chmap__chrow${open ? '' : ' is-locked'}${c.no === chapterNo ? ' is-on' : ''}`);
        b.type = 'button';
        b.dataset.chapter = String(c.no);
        if (!open) b.setAttribute('aria-disabled', 'true');
        b.append(el('b', '', `${c.no} · ${chapterName(c, SN)}`), el('small', 'bha-faint', regionOf(c, SN).name), el('span', 'bha-chmap__chcount', `${chapterClearCount(adv, c.no, mode)}/${c.stages.length}`));
        if (!open) b.append(icon('i-lock', 'sm'));
        b.onclick = () => {
          if (!open) return void showToast({ eyebrow: `${c.no} · ${chapterName(c, SN)}`, title: chapterLockText(c.no, mode) }, 0, 1800);
          close(); go(c.no);
        };
        return b;
      }));
      box.classList.toggle('is-hard', mode === 'hard');
    };
    box.append(tabs, list);
    paintList();
    const close = confirmDialog({ title: '챕터 선택', content: box, yes: '닫기', single: true, onYes: () => {} });
    // C.873 ui:audit: 챕터가 창 높이보다 많으면 칸 바닥 '▼ 더 있음'(공용 띠, 칸 안 맨 아래 붙음) — 마지막 줄이 반쯤 잘린 채 끝나 보이지 않게
    moreHint(box, box);
    box.lastElementChild?.classList.add('bha-more--sticky');
  }

  const lockNote = el('p', 'bha-chmap__locknote');
  lockNote.hidden = true;

  function paint(): void {
    const c = getChapter(chapterNo)!;
    app.classList.toggle('is-hard', mode === 'hard');
    app.dataset.mode = mode;
    modeTag.hidden = mode !== 'hard';
    title.textContent = `${c.no} · ${chapterName(c, SN)}`;
    region.textContent = regionOf(c, SN).name;
    count.textContent = `클리어 ${chapterClearCount(adv, c.no, mode)}/${c.stages.length}`;
    prev.style.visibility = c.no === 1 ? 'hidden' : '';
    const nextOpen = c.no < CHAPTERS.length && isChapterOpen(adv, c.no + 1, mode);
    next.style.visibility = c.no === CHAPTERS.length ? 'hidden' : '';
    next.classList.toggle('is-dim', !nextOpen);
    next.dataset.locked = String(!nextOpen);
    lockNote.hidden = true;

    // 지도: 배경(그림 대기 — 흐린 챕터 이름) + 길 선(SVG) + 노드
    map.replaceChildren();
    map.dataset.art = c.bg;
    map.append(el('div', 'bha-chmap__ghost', chapterName(c, SN)));
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('class', 'bha-chmap__paths');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    for (let i = 0; i + 1 < c.stages.length; i++) {
      const a = c.stages[i]!, b = c.stages[i + 1]!;
      const ln = document.createElementNS(svgNS, 'line');
      ln.setAttribute('x1', String(a.x)); ln.setAttribute('y1', String(a.y));
      ln.setAttribute('x2', String(b.x)); ln.setAttribute('y2', String(b.y));
      ln.setAttribute('vector-effect', 'non-scaling-stroke');
      ln.setAttribute('class', isStageOpen(adv, b.id, mode) ? 'is-open' : 'is-locked');
      svg.append(ln);
    }
    map.append(svg);
    for (const s of c.stages) {
      const open = isStageOpen(adv, s.id, mode);
      const done = isCleared(adv, s.id, mode);
      const cur = s.id === front.id && !done && open;
      const n = el('button', `bha-chmap__node is-${s.kind}${done ? ' is-clear' : open ? ' is-open' : ' is-locked'}${cur ? ' is-cur' : ''}${s.id === sel.id ? ' is-sel' : ''}`);
      n.type = 'button';
      n.dataset.stage = s.id;
      n.style.left = `${s.x}%`;
      n.style.top = `${s.y}%`;
      n.setAttribute('aria-label', `${s.id}${open ? '' : ' 잠김'}`);
      if (s.kind === 'boss') n.append(icon('v2-star', 'sm'));
      if (!open) { const lk = el('span', 'bha-chmap__lock'); lk.append(icon('i-lock', 'sm')); n.append(lk); }
      n.append(el('span', 'bha-chmap__label', s.id));
      n.disabled = !open;
      n.onclick = () => { sel = s; save_(); paint(); openStage(); };
      map.append(n);
    }
  }

  /** 스테이지 창 (B안: 화면 가운데, 뒤 어둡게 — 공용 확인 창 틀, ◀·Esc = 닫기).
   *  C.837: 아래 줄 = 같은 폭 칸 출발 줄 — 창 크기 고정(chapterMap.css)이라 스테이지를 바꿔 열어도 버튼 자리·폭이 같다.
   *  C.844 (마스터AW): 가운데 = 왼쪽 정보 + 가져갈 타일 칸 5개(누르면 고르기 창) · 오른쪽 자동 진행 설정 칸. 아래 줄 = [닫기][자동 진행][출발] — [자동 진행] = 바로 출발 */
  function openStage(): void {
    paintPanel();
    // 이벤트 칸이 없는 스테이지(1챕터 — 데이터 맵)는 타일을 가져가도 쓸 곳이 없다 → 타일 칸 잠금·가져가지 않음 (C.900 — 타일은 출발하면 사라지는 소모품)
    const noRooms = stageCellCount(sel.id, 'event') === 0;
    openDepart(`${mode === 'hard' ? `${DIFF_NAMES.hard} · ` : ''}${sel.id} · ${chapterName(getChapter(sel.chapter)!, SN)}`, panel, mode === 'hard', (auto) => { save_(); h.depart.onGo(sel.id, mode, noRooms ? [] : h.depart.picked, auto); }, noRooms);
  }

  /** 출발 창 틀 (스토리 스테이지 창 · 무한 모험 창 공용 — C.845): 가운데 = 왼쪽 정보 + 타일 칸 5개 | 오른쪽 자동 진행 설정, 아래 = [닫기][자동 진행][출발].
   *  창 크기 고정(chapterMap.css) — 무엇을 바꿔도 버튼·칸 자리·폭이 같다. 돌려주는 것 = 창 제목 칸(무한 모험 난이도를 바꾸면 글자만 바꾼다) */
  function openDepart(titleText: string, info: HTMLElement, hard: boolean, go: (auto: boolean) => void, tilesOff = false): HTMLElement | null {
    const d = h.depart;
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
  function openEndless(): void {
    const E = h.endless;
    if (!E) return;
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
      power.replaceChildren(recPowerLine(E!.myPower, endlessRA(level).R));
      lv.textContent = `난이도 ${level}`;
      pick.dataset.endlessLevel = String(level);
      const isRec = level === E!.recommended;
      recB.classList.toggle('is-off', !isRec);
      if (isRec) { recB.removeAttribute('aria-hidden'); pick.dataset.endlessRec = ''; } else { recB.setAttribute('aria-hidden', 'true'); delete pick.dataset.endlessRec; }
      down.disabled = level <= 1;
      up.disabled = level >= BALANCE.provisional.endless.levels;
      const j = E!.jade(level);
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
    const titleEl = openDepart(titleOf(), info, false, (auto) => E.onGo(level, h.depart.picked, auto));
    // 난이도 단계 버튼 = 창 제목 줄 오른쪽 고정 자리 (제목 글자가 바뀌어도 단계 버튼 자리 그대로 — C.816)
    titleEl?.replaceChildren(titleText, pick);
  }

  function paintPanel(): void {
    const c = getChapter(sel.chapter)!;
    const rec = el('p', 'bha-chmap__rec');
    if (sel.kind === 'boss') rec.append(icon('v2-star', 'sm'), ' ');
    if (sel.kind === 'elite') rec.append(icon('v2-skull', 'sm'), ' ');
    // 권장 칸: 일반 = 데이터 칸 · 어려움 = R 이 높아 칸 이름 대신 '어려움' 표지만 (권장 줄 없음)
    if (mode === 'normal') rec.append('권장: ', el('b', rungReached(save, sel.rec) ? '' : 'bha-chmap__warn', rungName(faction, sel.rec)), ' ');
    rec.append(recPowerLine(combatPowerOfSave(save), stageRecommendedR(sel.id, mode))); // 권장 전투력 (GDD 6-8 v6.495, C.764) — 일반·어려움 모두, 챕터 보스는 보스 세기 포함(C.929)
    const gh = gearHintText(sel.chapter, rungName(faction, 'ascended')); // 해방·장비 권장 (C.930 검수504 결정 C, provisional) — 권장 칸 안 바로 아래 한 줄(새 영역 없음)
    if (gh) rec.append(el('span', 'bha-chmap__warn bha-chmap__rechint', gh));
    // 클리어 보상 (C.840, GDD 6-1 v6.555): 영옥 = 클리어마다 perClear 개(다시 깨도 — 수령 덮개 없음) · 챕터 보스 어려움 첫 클리어 = 영웅 장신구 1개 더(C.712, 장비 해금 뒤·아직 안 깼을 때만)
    const n = BALANCE.provisional.adventure.jade.perClear;
    const rew = el('div', 'bha-chmap__reward');
    rew.append(el('span', 'bha-label', '클리어 보상'));
    const HG = BALANCE.provisional.adventure.hardBossFirstGear;
    const hardFirst = ((adv.cleared[sel.id] ?? 0) & DIFF_BIT.hard) === 0;
    const gearSpec = mode === 'hard' && sel.kind === 'boss' && hardFirst && featureUnlocked(save, 'gear') ? [{ kind: 'gear' as const, gearKind: HG.kind, grade: HG.grade }] : [];
    const grid = rewardGrid(rewardItemsOf(faction, save, [...(n > 0 ? [{ kind: 'jade' as const, n }] : []), ...gearSpec]), { label: '클리어 보상', empty: '없음' });
    rew.append(grid);
    const foes = el('div', 'bha-chmap__foes');
    // 나오는 적 = 이 스테이지의 고정 적(순서대로) + 속성 로고 (C.900, GDD 6-2 v6.613) — 무한 모험 창은 옛 '자주 나오는 적' 그대로
    foes.append(el('span', 'bha-label', '나오는 적'), stageFoesGrid(faction, sel.foes));
    foes.dataset.stageFoes = sel.foes.join(',');
    const mid = el('div', 'bha-chmap__prow');
    mid.append(rew, foes);
    panel.replaceChildren(...(rec.childNodes.length ? [rec] : []), mid);
    panel.dataset.stage = sel.id;
    panel.dataset.mode = mode;
  }

  const strip = el('footer', 'bha-chmap__strip');
  const mid = el('div', 'bha-chmap__stripmid');
  // 화면 이름 = '스토리 모험' (C.734 — 옛 스토리 삭제, 챕터 스테이지 모험 이름. 갈래 '일반'/'어려움'은 그대로)
  const kind = el('span', 'bha-label bha-chmap__kind', '스토리 모험');
  mid.append(kind, modeTag, region, title, count);
  strip.append(prev, mid, next);
  const left = el('section', 'bha-chmap__left');
  left.append(map, tl, lockNote);
  const app = mountApp(root, { fixed: true, cls: 'bha-chmap bha-v2' }, left, strip);
  app.dataset.screen = 'chapter-map';
  paint();
  if (h.endlessOpen && h.endless && !h.endlessLocked) openEndless(); // 모험 기억: 마지막 출발이 무한 모험이면 그 창을 바로 (C.792 → C.845)
}
