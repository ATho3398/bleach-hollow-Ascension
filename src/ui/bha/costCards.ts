// 재료 블록 카드 (C.823, GDD 9-2 v6.541 — 사용자 2026-12-10 "재료를 ㅅㅂ 뭐 어캐보라고 ㅋㅋㅋ 블록 형식으로 쭉 리스트로 보여줘야 보이지;;"):
// 재료마다 작은 카드 = 그림 + 이름 + 가진 수/필요 수, 모자라면 위험 색. 스크롤 없이 전부 — 3칸 같은 폭 격자로 줄바꿈 (C.827 마스터 '쭉 보이는 목록').
// 장비 제작·설계도 제작·소모품 제작·전설 공통 효과 변환/세공/강화·장비 강화 — 재료를 쓰는 창은 전부 이 부품 하나. 종족 무관(이름·그림은 부르는 쪽이 데이터에서).
import { numText } from '../../numText';
import { getMaterial } from '../../data/materials';
import { TRADE_CURRENCY_NAME } from '../../data/economy';
import { el } from './dom';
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

/** 수량 글자: 1만 이상은 'n.n만' (칸 폭 안에 — 가진 골드 100050 → 10.0만) */
export const short = (n: number): string => (n >= 10000 ? `${(Math.floor(n / 1000) / 10).toFixed(1)}만` : numText(n));

/** 카드 격자: 3칸 같은 폭, 넘치면 다음 줄 (스크롤 없음). 모자란 카드 = is-short(위험 색) */
export function costCards(cards: readonly CostCard[], label = '필요한 재료'): HTMLElement {
  const row = el('div', 'bha-costcards');
  row.setAttribute('role', 'list');
  row.setAttribute('aria-label', label);
  for (const c of cards) {
    const lack = c.have < c.need;
    const card = el('div', `bha-costcard${lack ? ' is-short' : ''}`);
    card.setAttribute('role', 'listitem');
    card.dataset.cost = c.key;
    card.setAttribute('aria-label', `${c.name} ${c.have}/${c.need}${lack ? ' 모자람' : ''}`);
    const art = el('span', 'bha-costcard__art');
    art.append(c.art);
    const num = el('b', 'bha-num bha-costcard__num');
    num.append(`${short(c.have)}/`, el('wbr'), short(c.need)); // 칸이 좁으면 '/' 뒤에서만 줄바꿈 (글자가 칸 밖으로 안 나간다)
    card.append(art, el('span', 'bha-costcard__name', c.name), num);
    row.append(card);
  }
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
