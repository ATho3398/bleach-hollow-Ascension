// '왼쪽 블록 목록 + 오른쪽 상세창' 공용 부품 (GDD 6-16·11-2): 요일던전·보스전·토벌전·진급 시험(번호 쟁탈전)·탑 상세 칸이 같이 쓴다.
// 모양 = story.css 의 .bha-sdg__* 하나. 종족 무관 — 이름·그림은 부르는 화면이 넘긴다.
import type { ArtUrls } from '../../data/art/manifest';
import type { SceneBg } from '../../data/art/backgrounds';
import { foeEl } from './battle';
import { el, icon } from './dom';
import { enableDragScrollY } from './dragScroll';
import { moreHint } from './itemUi';
import { sceneBgEl } from './sceneBg';

/** 왼쪽 블록 목록 칸 (위아래로 끌어 넘긴다) */
export function stageList(label: string): HTMLElement {
  const list = el('div', 'bha-sdg__list');
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', label);
  enableDragScrollY(list);
  return list;
}

export interface StageItemSpec {
  key: string;
  /** 왼쪽 작은 그림 (아이콘 · 상대 얼굴) */
  lead: Node;
  name: string;
  sub: string | Node;
  /** 오른쪽 상태 (이긴 단계 · 나 · 잠김) */
  mark: Node;
  locked?: boolean;
  /** 모양 변형 클래스 */
  cls?: string;
  onPick: () => void;
}

/** 블록 하나: 그림 + 이름·작은 줄 + 상태 */
export function stageItem(s: StageItemSpec): HTMLButtonElement {
  const b = el('button', ['bha-sdg__item', s.cls ?? '', s.locked ? 'is-locked' : ''].filter(Boolean).join(' '));
  b.type = 'button';
  b.setAttribute('role', 'option');
  b.dataset.key = s.key;
  const name = el('span', 'bha-sdg__itemname');
  const sub = el('small', 'bha-faint');
  sub.append(s.sub);
  name.append(el('b', '', s.name), sub);
  b.append(s.lead, name, s.mark);
  b.onclick = s.onPick;
  return b;
}

/** 고른 블록 강조 */
export function pickStageItem(items: readonly HTMLElement[], at: number): void {
  items.forEach((b, j) => {
    b.classList.toggle('is-selected', j === at);
    b.setAttribute('aria-selected', String(j === at));
  });
}

/** 화면에 붙은 뒤: 고른 블록이 목록 가운데 보이게(스크롤 칸만) + 스크롤 화살표 */
export function revealStageItem(list: HTMLElement, item: HTMLElement | undefined): void {
  requestAnimationFrame(() => {
    if (!list.isConnected) return;
    if (item && list.scrollHeight > list.clientHeight) list.scrollTop = Math.max(0, item.offsetTop - list.offsetTop + item.offsetHeight / 2 - list.clientHeight / 2);
    moreHint(list);
  });
}

export interface StageArtSpec {
  bg: SceneBg | null;
  /** 장면 키 (검사용 data-art) */
  art?: string;
  /** 상대: 그림(art, 없으면 실루엣) + 윤곽 색 */
  foe?: { art: ArtUrls | null; aura: string | null };
  eyebrow: string;
  name: string;
  /** 있으면 그림 위에 자물쇠 + 이 글 */
  lock?: string;
}

/** 상세창 위 큰 그림 칸: 장면 + 상대 + 이름 */
export function stageArt(s: StageArtSpec): HTMLElement {
  const art = el('div', 'bha-sdg__art');
  art.dataset.art = s.art ?? '';
  if (s.bg) art.append(sceneBgEl(s.bg, false));
  if (s.foe) {
    const foe = el('div', 'bha-sdg__foe');
    foe.append(foeEl('foe-b', s.foe.aura, s.foe.art));
    art.append(foe);
  }
  const cap = el('div', 'bha-sdg__cap');
  cap.append(el('span', 'bha-label', s.eyebrow), el('b', 'bha-sdg__title', s.name));
  art.append(cap);
  if (s.lock !== undefined) {
    const lock = el('div', 'bha-sdg__lock');
    lock.append(icon('i-lock'), el('span', '', s.lock));
    art.append(lock);
  }
  return art;
}

/** 상세창 글 한 줄: 아이콘 + 글 */
export function stageLine(iconId: string, content: string | Node, cls = 'bha-sdg__left bha-faint'): HTMLElement {
  const p = el('p', cls);
  p.append(icon(iconId), content);
  return p;
}
