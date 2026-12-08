// 속성 표시 공용 (GDD 20-2, C.47 계통 마크를 대체): 색 = 속성 데이터의 디자인 토큰, 글자 = 속성 한 글자(색에만 의존하지 않는다, HANDOFF 7장).
// .bha-lin 계열 클래스(색 변수 --bha-lin-color)를 그대로 쓰고 값만 속성 색으로 칠한다.
import { elementAbbr, elementName, getElement, NORMAL_ELEMENT } from '../../data/elements';
import { el } from './dom';

/** 속성 색 (CSS 값): `var(--bha-…)` */
export function elementColor(id: string): string {
  return `var(${getElement(id).color})`;
}

/** 노드에 속성 색 변수를 칠한다 (--bha-lin-color). 속성이 없으면 그대로 */
export function paintElement<T extends HTMLElement>(node: T, id: string | null | undefined): T {
  if (id) node.style.setProperty('--bha-lin-color', elementColor(id));
  return node;
}

/** 속성 로고 그림 (GDD 20-2 v6.446, 사용자 2026-12-07~08): 속성마다 32×32 원형 로고(속성색 원판 + 흰 붓글씨 한자 無火水土雷血毒虚) 90장 가로 띠 —
 *  3초에 한 번 광택 빛줄기가 지나간다(CSS steps). 그림 = public/art/el-<속성 id>.png (scripts/icons/element-logo.py 로 만듦) */
const LOGO_BASE = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
export const ELEMENT_LOGO_IDS: readonly string[] = ['normal', 'fire', 'water', 'earth', 'thunder', 'blood', 'poison', 'kyo'];
export const elementLogoUrl = (id: string): string => `${LOGO_BASE}art/el-${id}.png`;

/** 속성 한 글자 동그라미 (두 글자 약어 = 알약). 로고 그림이 있는 속성이면 그 로고(글자는 화면 낭독·그림 못 받을 때용으로 남김) */
export function elementDot(id: string, factionId: string): HTMLElement {
  const abbr = elementAbbr(id, factionId);
  const wide = Array.from(abbr).length > 1;
  const d = paintElement(el('i', wide ? 'bha-eldot bha-eldot--wide' : 'bha-eldot', abbr), id);
  if (!wide && ELEMENT_LOGO_IDS.includes(id)) {
    d.classList.add('bha-eldot--logo');
    d.style.setProperty('--bha-eldot-img', `url("${elementLogoUrl(id)}")`);
  }
  d.setAttribute('aria-hidden', 'true');
  return d;
}

/** 동그라미 + 속성 이름 칩 (text 를 주면 그 글자) */
export function elementMark(id: string, factionId: string, text?: string): HTMLElement {
  const m = paintElement(el('span', 'bha-lin'), id);
  m.append(elementDot(id, factionId), text ?? elementName(id, factionId));
  return m;
}

/** 여러 속성 (융합) */
export function elementsMark(ids: readonly string[], factionId: string): HTMLElement {
  const box = el('span', 'bha-elmarks');
  ids.forEach((id) => box.append(elementMark(id, factionId)));
  return box;
}

/** 속성 피해 칸 글자 (GDD 48장 4번): 속성 한 글자 — 노멀 칸도 '노' (C.262: 화면 표기 '노멀' 통일, 176장 22와 같은 종류) */
export function elementDamageAbbr(id: string, factionId: string): string {
  return elementAbbr(id, factionId);
}

/** 속성 피해 % 글자 "+50%" (음수면 −) */
export function elementDamagePct(pct: number): string {
  const v = Math.round(pct * 10) / 10;
  return v < 0 ? `−${-v}%` : `+${v}%`;
}

/** 상태 화면 속성 피해 (GDD 48장 4번, C.137 85장 8): 속성마다 능력치 행과 같은 형식으로 **한 줄에 하나** — [동그라미] 노멀 피해 · +0%. 0 이어도 보인다 */
export function elementDamageRows(values: Record<string, number>, ids: readonly string[], factionId: string): HTMLElement[] {
  return ids.map((id) => {
    const row = el('div', 'bha-statrow');
    row.dataset.elemDmg = `${id}:${values[id] ?? 0}`;
    const label = `${elementName(id, factionId)} 피해`; // 노멀 칸 = '노멀 피해' (C.262, 옛 '무속성 피해')
    const name = el('span', 'bha-statrow__name');
    name.append(elementDot(id, factionId), ' ', label);
    row.append(name, el('b', 'bha-statrow__value bha-num', elementDamagePct(values[id] ?? 0)));
    row.setAttribute('aria-label', `${label} ${elementDamagePct(values[id] ?? 0)}`);
    return row;
  });
}
