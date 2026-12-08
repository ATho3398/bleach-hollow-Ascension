// 일반 모험 챕터 맵 (GDD 6-2 v6.4xx, C.692 — 레벨 디자인 v3 ⑤장 · 사용자 고른 B안 '지도 + 아래 띠 + 노드 누르면 가운데 창'):
//  - 위 = 챕터 지도(배경 그림 키 scene.chapter.<n> — 그림 대기, 지금은 토큰 단색 + 흐린 챕터 이름) · 노드(1-1…) · 길 선(열린 구간 실선, 잠긴 구간 점선)
//  - 왼쪽 위 [월드맵으로][챕터 선택] · 아래 띠 = 지역 · 챕터 이름 · 클리어 n/전체, 띠 양끝 작은 ◀ ▶(이전/다음 챕터, 잠긴 다음 챕터 = 흐림 + 한 줄)
//  - 노드 누름 = 가운데 창(뒤 어둡게): 제목 · 권장 · 난이도 3칸 · 첫 클리어 보상 · 나오는 적 얼굴 바둑판(누르면 적 정보) · [닫기][출발 준비]
//  - 재화 칩 없음. 문구·이름은 데이터(챕터·지역)·종족 설정(단계 이름·해방 이름) — 종족 id 분기 없음
import { button, el, icon, mountApp } from './bha/dom';
import { foeFacesGrid } from './enemyFaces';
import { rewardGrid } from './bha/rewardGrid';
import { rewardItemsOf } from './rewardItems';
import { confirmDialog } from './confirmDialog';
import { CHAPTERS, getChapter, getStage, regionOf, RUNG_NAMES, type StageDef, type StageRung } from '../data/adventure';
import { getGround } from '../data/grounds';
import { chapterClearCount, DIFF_BIT, frontierStage, isChapterOpen, isCleared, isDiffOpen, isStageOpen, STAGE_DIFFS, type AdventureState } from '../engine/adventure';
import { BALANCE } from '../config/balance';
import type { StageDiff } from '../engine/difficulty';
import type { FactionConfig } from '../engine/faction';
import type { SaveData } from '../game';

export const DIFF_NAMES: Readonly<Record<StageDiff, string>> = { easy: '쉬움', normal: '노멀', hard: '어려움' };

export interface ChapterMapHandlers {
  onWorld: () => void;
  onStart: (stageId: string, diff: StageDiff) => void;
  /** 챕터·고른 스테이지가 바뀌면 (세이브 chapterView·last 저장) */
  onChange?: () => void;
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
  const front = frontierStage(adv);
  let chapterNo = Math.min(Math.max(1, adv.chapterView || front.chapter), CHAPTERS.length);
  if (!isChapterOpen(adv, chapterNo)) chapterNo = front.chapter;
  let sel: StageDef = getStage(adv.last.stage) ?? front;
  if (sel.chapter !== chapterNo || !isStageOpen(adv, sel.id)) sel = sel.chapter === front.chapter ? front : getChapter(chapterNo)!.stages.find((s) => isStageOpen(adv, s.id)) ?? front;
  let diff: StageDiff = isDiffOpen(adv, sel.id, adv.last.diff) ? adv.last.diff : 'normal';

  const map = el('div', 'bha-chmap__map');
  const panel = el('div', 'bha-chmap__panel');
  const title = el('b', 'bha-chmap__title');
  const region = el('span', 'bha-chmap__region');
  const count = el('span', 'bha-chmap__count');
  const prev = button({ label: '이전 챕터', icon: 'i-chevron-left', iconOnly: true, size: 'small', onClick: () => go(chapterNo - 1) });
  const next = button({ label: '다음 챕터', icon: 'i-chevron-right', iconOnly: true, size: 'small', onClick: () => go(chapterNo + 1) });
  prev.classList.add('bha-chmap__arrow', 'bha-chmap__arrow--prev');
  next.classList.add('bha-chmap__arrow', 'bha-chmap__arrow--next');
  prev.dataset.chapterPrev = '';
  next.dataset.chapterNext = '';

  const toWorld = button({ label: '월드맵으로', icon: 'v2-map', size: 'small', onClick: h.onWorld });
  toWorld.dataset.chapterWorld = '';
  const pickCh = button({ label: '챕터 선택', icon: 'v2-list', size: 'small', onClick: () => openChapterList() });
  pickCh.dataset.chapterList = '';
  const tl = el('div', 'bha-chmap__tl');
  tl.append(toWorld, pickCh);

  function save_(): void {
    adv.chapterView = chapterNo;
    adv.last = { stage: sel.id, diff };
    h.onChange?.();
  }

  function go(no: number): void {
    const c = getChapter(no);
    if (!c) return;
    if (!isChapterOpen(adv, no)) {
      next.animate?.([{ transform: 'translateX(-2px)' }, { transform: 'translateX(2px)' }, { transform: 'none' }], { duration: 160 });
      lockNote.textContent = `${chapterNo}챕터 보스를 깨면 열린다`;
      lockNote.hidden = false;
      return;
    }
    chapterNo = no;
    sel = c.stages.find((s) => s.id === front.id) ?? [...c.stages].reverse().find((s) => isStageOpen(adv, s.id)) ?? c.stages[0]!;
    diff = 'normal';
    save_();
    paint();
  }

  function openChapterList(): void {
    const list = el('div', 'bha-chmap__chlist');
    CHAPTERS.forEach((c) => {
      const open = isChapterOpen(adv, c.no);
      const b = el('button', `bha-chmap__chrow${open ? '' : ' is-locked'}${c.no === chapterNo ? ' is-on' : ''}`);
      b.type = 'button';
      b.dataset.chapter = String(c.no);
      b.disabled = !open;
      b.append(el('b', '', `${c.no} · ${c.name}`), el('small', 'bha-faint', regionOf(c).name), el('span', 'bha-chmap__chcount', `${chapterClearCount(adv, c.no)}/${c.stages.length}`));
      if (!open) b.append(icon('i-lock', 'sm'));
      b.onclick = () => { close(); go(c.no); };
      list.append(b);
    });
    const close = confirmDialog({ title: '챕터 선택', body: '', content: list, yes: '닫기', single: true, onYes: () => {} });
  }

  const lockNote = el('p', 'bha-chmap__locknote');
  lockNote.hidden = true;

  function paint(): void {
    const c = getChapter(chapterNo)!;
    title.textContent = `${c.no} · ${c.name}`;
    region.textContent = regionOf(c).name;
    count.textContent = `클리어 ${chapterClearCount(adv, c.no)}/${c.stages.length}`;
    prev.style.visibility = c.no === 1 ? 'hidden' : '';
    const nextOpen = c.no < CHAPTERS.length && isChapterOpen(adv, c.no + 1);
    next.style.visibility = c.no === CHAPTERS.length ? 'hidden' : '';
    next.classList.toggle('is-dim', !nextOpen);
    next.dataset.locked = String(!nextOpen);
    lockNote.hidden = true;

    // 지도: 배경(그림 대기 — 흐린 챕터 이름) + 길 선(SVG) + 노드
    map.replaceChildren();
    map.dataset.art = c.bg;
    map.append(el('div', 'bha-chmap__ghost', c.name));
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
      ln.setAttribute('class', isStageOpen(adv, b.id) ? 'is-open' : 'is-locked');
      svg.append(ln);
    }
    map.append(svg);
    for (const s of c.stages) {
      const open = isStageOpen(adv, s.id);
      const done = isCleared(adv, s.id, 'normal');
      const cur = s.id === front.id && !done;
      const n = el('button', `bha-chmap__node is-${s.kind}${done ? ' is-clear' : open ? ' is-open' : ' is-locked'}${cur ? ' is-cur' : ''}${s.id === sel.id ? ' is-sel' : ''}`);
      n.type = 'button';
      n.dataset.stage = s.id;
      n.style.left = `${s.x}%`;
      n.style.top = `${s.y}%`;
      n.setAttribute('aria-label', `${s.id}${open ? '' : ' 잠김'}`);
      if (s.kind === 'boss') n.append(icon('v2-star', 'sm'));
      if (!open) { const lk = el('span', 'bha-chmap__lock'); lk.append(icon('i-lock', 'sm')); n.append(lk); }
      const lab = el('span', 'bha-chmap__label', s.id);
      n.append(lab);
      if (done) {
        const dots = el('span', 'bha-chmap__dots');
        for (const d of STAGE_DIFFS) dots.append(el('i', isCleared(adv, s.id, d) ? 'is-on' : ''));
        n.append(dots);
      }
      n.disabled = !open;
      n.onclick = () => { sel = s; if (!isDiffOpen(adv, s.id, diff)) diff = 'normal'; save_(); paint(); openStage(); };
      map.append(n);
    }
  }

  /** 스테이지 창 (B안: 화면 가운데, 뒤 어둡게 — 공용 확인 창 틀, ◀·Esc = 닫기) */
  function openStage(): void {
    paintPanel();
    confirmDialog({ title: `${sel.id} · ${getChapter(sel.chapter)!.name}`, content: panel, yes: '출발 준비', no: '닫기', cls: 'bha-chmap__dialog', onYes: () => { save_(); h.onStart(sel.id, diff); } });
  }

  function paintPanel(): void {
    const c = getChapter(sel.chapter)!;
    const rec = el('p', 'bha-chmap__rec');
    if (sel.kind === 'boss') rec.append(icon('v2-star', 'sm'), ' ');
    if (sel.kind === 'elite') rec.append(icon('v2-skull', 'sm'), ' ');
    const recName = el('b', rungReached(save, sel.rec) ? '' : 'bha-chmap__warn', rungName(faction, sel.rec));
    rec.append('권장: ', recName);
    const seg = el('div', 'bha-chmap__diffs');
    seg.setAttribute('role', 'group');
    seg.setAttribute('aria-label', '난이도');
    for (const d of STAGE_DIFFS) {
      const open = isDiffOpen(adv, sel.id, d);
      const b = button({ label: DIFF_NAMES[d], size: 'small', on: d === diff, disabled: !open, icon: open ? undefined : 'i-lock', onClick: () => { diff = d; save_(); paintPanel(); } });
      b.dataset.diff = d;
      b.setAttribute('aria-pressed', String(d === diff));
      seg.append(b);
    }
    // 첫 클리어 보상: 영옥 (노멀 · 어려움 첫 클리어 각 1) — 받았으면 '받음'
    const J = BALANCE.provisional.adventure.jade;
    const n = diff === 'hard' ? J.hardFirst : diff === 'normal' ? J.normalFirst : 0;
    const taken = diff !== 'easy' && ((adv.jadeTaken[sel.id] ?? 0) & DIFF_BIT[diff]) !== 0;
    const rew = el('div', 'bha-chmap__reward');
    rew.append(el('span', 'bha-label', '첫 클리어 보상'));
    const grid = rewardGrid(n > 0 ? rewardItemsOf(faction, save, [{ kind: 'jade', n }]) : [], { label: '첫 클리어 보상', empty: '없음' });
    if (taken) { grid.classList.add('is-taken'); rew.append(grid, el('span', 'bha-badge bha-chmap__taken', '받음')); } else rew.append(grid);
    const foes = el('div', 'bha-chmap__foes');
    foes.append(el('span', 'bha-label', '나오는 적'), foeFacesGrid(faction, c.elements ?? getGround(c.groundId).elements));
    const mid = el('div', 'bha-chmap__prow');
    mid.append(rew, foes);
    panel.replaceChildren(rec, seg, mid);
    panel.dataset.stage = sel.id;
    panel.dataset.diff = diff;
  }

  const strip = el('footer', 'bha-chmap__strip');
  const mid = el('div', 'bha-chmap__stripmid');
  mid.append(region, title, count);
  strip.append(prev, mid, next);
  const left = el('section', 'bha-chmap__left');
  left.append(map, tl, lockNote);
  const app = mountApp(root, { fixed: true, cls: 'bha-chmap bha-v2' }, left, strip);
  app.dataset.screen = 'chapter-map';
  paint();
}
