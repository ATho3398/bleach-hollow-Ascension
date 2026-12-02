// 보물 상자 결과 바둑판 (GDD 6-17 v6.347): 얻은 것을 칸마다 그림 + 개수로 보인다(골드도 칸 하나). 칸 = 버튼 → 누르면 그 물건 상세(가방 상세와 같은 창 — 여는 쪽이 정한다).
// 그림은 가방 카드와 같은 아이콘(bagIconId — 가방 artOf 도 이걸 쓴다). 종족 무관 — 먹이 이름은 종족 설정에서 받는다.
import { getGoldItem } from '../../data/shop';
import { TRADE_CURRENCY_NAME } from '../../data/economy';
import type { TreasureLoot } from '../../engine/expedition';
import type { FactionConfig } from '../../engine/faction';
import { consumableName } from '../../inventory';
import { el } from './dom';
import { iconArt } from './itemUi';

/** 가방 카드 아이콘 (순수, 가방 보관함 artOf 의 먹이·소모품 몫 그대로): 약 = 고치는 상태 아이콘, 먹이 = 배고픔, 소모품 = 리스크·바꾸기·컨디션 */
export function bagIconId(id: string, category: string): string {
  const med = getGoldItem(id)?.cures; // 약 (GDD 102-4): 상점과 같은 아이콘
  if (med) return med === 'collapsed' ? 'i-heal' : med === 'weak' ? 'i-hunger' : 'i-cond';
  return category === 'food' ? 'i-hunger' : category === 'consumable' ? (id.includes('calm') || id === 'elixir' ? 'i-risk' : id === 'reroll' ? 'i-swap' : 'i-cond') : 'i-practice';
}

/** 결과 칸 그림: 골드 = 재화 칩과 같은 동전, 나머지 = 가방 카드 아이콘 */
export function lootArt(l: TreasureLoot): HTMLElement {
  return iconArt(l.kind === 'gold' ? 'v2-coin' : bagIconId(l.id, l.kind === 'food' ? 'food' : 'consumable'));
}

/** 결과 칸 이름 */
export function lootName(l: TreasureLoot, faction: Pick<FactionConfig, 'foodNames'>): string {
  if (l.kind === 'gold') return TRADE_CURRENCY_NAME;
  if (l.kind === 'food') return faction.foodNames[l.id as keyof typeof faction.foodNames] ?? l.id;
  return consumableName(l.id);
}

/** 바둑판: 칸마다 그림 + ×개수 + 이름. 칸을 누르면 onOpen(그 칸) */
export function lootGrid(loot: readonly TreasureLoot[], faction: Pick<FactionConfig, 'foodNames'>, onOpen: (l: TreasureLoot) => void): HTMLElement {
  const grid = el('div', 'bha-lootgrid');
  grid.setAttribute('role', 'list');
  loot.forEach((l, i) => {
    const name = lootName(l, faction);
    const b = el('button', 'bha-lootcell');
    b.type = 'button';
    b.setAttribute('role', 'listitem');
    b.setAttribute('aria-label', `${name} ${l.n}개`);
    b.dataset.loot = `${l.kind}:${l.id}`;
    b.style.setProperty('--loot-i', String(i));
    b.append(lootArt(l), el('b', 'bha-lootcell__n bha-num', `×${l.n}`), el('span', 'bha-lootcell__name', name));
    b.onclick = () => onOpen(l);
    grid.append(b);
  });
  return grid;
}
