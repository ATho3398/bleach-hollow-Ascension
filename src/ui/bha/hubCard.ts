// 종류 카드 한 장 (특수던전 첫 화면 C.805 · 모험 첫 화면): 수련장 카드 모양(bha-thall__card) = 장면 그림 + 아이콘 + 이름 + 상태 한 줄. 잠김 = 점선·흐림 + 자물쇠와 여는 조건 띠
import { sceneBg } from '../../data/art/backgrounds';
import { el, icon } from './dom';
import { sceneBgEl } from './sceneBg';

const ART_BASE = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';

export interface HubCard {
  id: string;
  name: string;
  /** 상태 한 줄 */
  sub: string;
  icon: string;
  /** 장면 그림 키 (없으면 그림 없이 아이콘만) */
  art: string | undefined;
  /** 잠김: 여는 조건 한 줄 — 눌리기는 한다(부르는 쪽이 조건을 알려 준다) */
  lockText?: string;
}

/** 카드 줄 틀 */
export function hubCardRow(label: string, cards: readonly HubCard[], onPick: (c: HubCard) => void): HTMLElement {
  const row = el('div', 'bha-thall__cards');
  row.setAttribute('role', 'list');
  row.setAttribute('aria-label', label);
  for (const c of cards) row.append(hubCard(c, () => onPick(c)));
  return row;
}

export function hubCard(c: HubCard, onClick: () => void): HTMLButtonElement {
  const b = el('button', `bha-thall__card${c.lockText ? ' is-locked' : ''}`);
  b.type = 'button';
  b.setAttribute('role', 'listitem');
  b.dataset.hub = c.id;
  const art = el('span', 'bha-thall__art');
  art.dataset.art = c.art ?? '';
  const bg = sceneBg(c.art, ART_BASE);
  if (bg) art.append(sceneBgEl(bg, false));
  const mark = icon(c.icon);
  mark.classList.add('bha-thall__icon');
  art.append(mark);
  if (c.lockText) {
    const lock = el('span', 'bha-thall__lock');
    lock.append(icon('i-lock'), el('span', '', c.lockText));
    art.append(lock);
    b.setAttribute('aria-disabled', 'true');
  }
  b.append(art, el('b', 'bha-thall__name', c.name), el('small', 'bha-thall__sub bha-faint', c.sub));
  b.setAttribute('aria-label', [c.name, c.lockText, c.sub].filter(Boolean).join('. '));
  b.onclick = onClick;
  return b;
}
