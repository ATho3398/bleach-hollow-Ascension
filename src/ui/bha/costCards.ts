// 재료 블록 카드 (C.823, GDD 9-2 v6.541 — 사용자 2026-12-10 "재료를 ㅅㅂ 뭐 어캐보라고 ㅋㅋㅋ 블록 형식으로 쭉 리스트로 보여줘야 보이지;;"):
// 재료마다 작은 카드 = 그림 + 이름 + 가진 수/필요 수, 모자라면 위험 색. 한 줄로 늘어놓고 넘치면 가로로 밀어 본다.
// 장비 제작·설계도 제작·소모품 제작·전설 공통 효과 변환/세공/강화·장비 강화 — 재료를 쓰는 창은 전부 이 부품 하나. 종족 무관(이름·그림은 부르는 쪽이 데이터에서).
import { getMaterial } from '../../data/materials';
import { TRADE_CURRENCY_NAME } from '../../data/economy';
import { el } from './dom';
import { enableDragScrollX } from './dragScroll';
import { iconArt } from './itemUi';

export interface CostCard {
  key: string;
  name: string;
  art: Node;
  have: number;
  need: number;
}

/** 재료 한 장 (재료 표 materials.json 의 이름·아이콘). 표에 없으면 id 그대로 + 기본 아이콘 */
export function materialCard(items: Readonly<Record<string, number>>, id: string, need: number): CostCard {
  const m = getMaterial(id);
  return { key: id, name: m?.name ?? id, art: iconArt(m?.icon ?? 'i-practice'), have: items[id] ?? 0, need };
}

/** 골드 한 장 */
export function goldCard(have: number, need: number): CostCard {
  return { key: 'gold', name: TRADE_CURRENCY_NAME, art: iconArt('v2-coin'), have, need };
}

/** 재료 표 { id: 개수 } → 카드들 (0개 재료는 뺀다) */
export function materialCards(items: Readonly<Record<string, number>>, mats: Readonly<Record<string, number>>): CostCard[] {
  return Object.entries(mats).filter(([, n]) => n > 0).map(([id, n]) => materialCard(items, id, n));
}

/** 카드 줄: 한 줄로 늘어놓고 넘치면 가로 스크롤. 모자란 카드 = is-short(위험 색) */
export function costCards(cards: readonly CostCard[], label = '필요한 재료'): HTMLElement {
  const row = el('div', 'bha-costcards');
  row.setAttribute('role', 'list');
  row.setAttribute('aria-label', label);
  for (const c of cards) {
    const short = c.have < c.need;
    const card = el('div', `bha-costcard${short ? ' is-short' : ''}`);
    card.setAttribute('role', 'listitem');
    card.dataset.cost = c.key;
    card.setAttribute('aria-label', `${c.name} ${c.have}/${c.need}${short ? ' 모자람' : ''}`);
    const art = el('span', 'bha-costcard__art');
    art.append(c.art);
    card.append(art, el('span', 'bha-costcard__name', c.name), el('b', 'bha-num bha-costcard__num', `${c.have}/${c.need}`));
    row.append(card);
  }
  enableDragScrollX(row); // 넘치면 끌어서 가로로 (마우스) — 터치는 기본 스크롤
  return row;
}

/** 창 본문: 짧은 설명 줄들(있으면) + 재료 카드 줄 */
export function costBody(lines: readonly string[], cards: readonly CostCard[]): Node[] {
  const out: Node[] = [];
  if (lines.length) {
    const ul = el('ul', 'bha-costlines');
    for (const l of lines) ul.append(el('li', '', l));
    out.push(ul);
  }
  out.push(costCards(cards));
  return out;
}
