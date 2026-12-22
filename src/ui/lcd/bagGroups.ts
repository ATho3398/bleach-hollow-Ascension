// 가방 소모품 갈래·카드 설명 줄·동작 칩 (lcdScreens.ts 에서 나눔, C.935)

import { type SaveData, artTierIndexOf } from '../../game';
import { HEAL_ROOM_LOCK, inventoryOf, type InventoryEntry } from '../../inventory';
import { specialDungeonLabels, type FactionConfig } from '../../engine/faction';
import { TICKET_KINDS, ticketsLeft } from '../../engine/specialDungeon';
import { isEngraveId } from '../../engine/weapon';
import { categoryName, getCosmetic, BATTLE_ITEMS_NAME, ITEM_CATEGORY_NAMES, MEDICINE_NAME, skinListed, type SkinSubTab, type CosmeticCategory } from '../../data/shop';
import { SORTIE_NAME } from '../sortieView';
import { consumableGroupOf } from '../../shop';
import { charArt } from '../../data/art/manifest';

/** 가방 소모품 탭 (GDD 86장 4·5번 · 159장 24): 칸 탭(음식 · 약 · 전투 소모품) + 카드 격자. 카드를 누르면 상세 창([사용]).
 *  스킨·펫은 위쪽 탭이 따로, 수련권 등은 위쪽 '기타' 탭 */
export type BagGroup = 'food' | 'medicine' | 'battle' | 'sortie' | 'engrave' | 'etc' | 'ticket';
/** 소모품 '각인' 칸 이름 (C.796, GDD 9-1 — 사용자 2026-12-10 "소모품에 각인탭 만들어놓고, 각인 강화는 거기서 하는거로") */
const ENGRAVE_GROUP_NAME = '각인';
// 기타·입장권 (C.793 GDD 5-2 v6.517 — 사용자 2026-12-10 "기타를 그냥 소모품에 기타창 만들어서 거따 넣고, 소모품에 입장권 탭 만들어서 입장권 거따 몰아넣고"): 옛 위 '기타' 탭
export const BAG_GROUPS: readonly [BagGroup, string][] = [['food', ITEM_CATEGORY_NAMES.food], ['medicine', MEDICINE_NAME], ['battle', BATTLE_ITEMS_NAME], ['sortie', SORTIE_NAME], ['engrave', ENGRAVE_GROUP_NAME], ['etc', '기타'], ['ticket', '입장권']]; // 출정품 칸 (GDD 241-D 5)
export const itemsUi: { group: BagGroup; skinSub: SkinSubTab } = { group: 'food', skinSub: 'character' };
/** 가방 칸 하나가 드는 소모품 하위 탭 (나머지 null). 노력치 물건·설계도·제련석·각인석 = 'etc', 수련권 = 'ticket' (C.793) */
export function bagGroupOf(e: Pick<InventoryEntry, 'id' | 'category'>): BagGroup | null {
  if (e.category === 'food') return 'food';
  if (isEngraveId(e.id)) return 'engrave'; // 각인석 = 소모품 '각인' 칸 (C.796 — 옛 '기타' 탭)
  if (e.category === 'consumable') return consumableGroupOf(e.id);
  if (e.category === 'etc') return e.id === 'training-ticket' ? 'ticket' : 'etc';
  return null;
}
/** 소모품 '입장권' 하위 탭 카드 (C.793): 수련권 + 특수던전 입장권 3종(지금 트랙 장수 — 보기만, 쓰는 곳은 수련·특수던전) */
export function ticketEntries(save: SaveData, faction: FactionConfig): InventoryEntry[] {
  const L = specialDungeonLabels(faction);
  const now = Date.now();
  const special = TICKET_KINDS.map((k) => ({ k, n: ticketsLeft(save.tower.tickets, k, now) })).filter((x) => x.n > 0)
    .map(({ k, n }): InventoryEntry => ({ id: `ticket-${k}`, category: 'etc', name: L.tickets[k], count: n, detail: `${L.name} ${L.tabs[k]} 입장 1번에 1장`, action: null, lock: null }));
  return [...inventoryOf(save, faction).filter((e) => bagGroupOf(e) === 'ticket'), ...special];
}

/** 카드 설명 한 줄 (C.146, 사용자 "i6"): 배지가 이미 말하는 "착용 중"·"보유"·"데리고 다니는 중"은 빼고, 스킨 카드는 꾸밈 분류 이름을 보인다 */
export function cardDetailOf(e: Pick<InventoryEntry, 'detail' | 'category' | 'cosmeticCategory' | 'brief'>): string {
  if (e.brief) return e.brief; // 음식·소모품은 짧은 효과 한 줄 (GDD 159장 25)
  // 캐릭터 스킨은 하위 탭이 이미 '캐릭터'라 카드마다 '스킨' 반복 줄을 뺀다 (GDD 100장 #61)
  if (e.category === 'skin' && (e.detail === '착용 중' || e.detail === '보유')) return e.cosmeticCategory && e.cosmeticCategory !== 'skin' ? categoryName(e.cosmeticCategory as CosmeticCategory) : '';
  return e.detail.replace(/^데리고 다니는 중 · /, '');
}
/** 카드 아래 동작 칩: 사용 · 착용/해제 · 데리고 가기/두고 가기 · 장착/강화 (없으면 undefined) */
export function actionChipOf(e: Pick<InventoryEntry, 'action' | 'gear'> & { lock?: string | null; battleSlot?: InventoryEntry['battleSlot']; sortie?: InventoryEntry['sortie'] }): string | undefined {
  if (e.gear) return e.gear.slot ? '해제·강화' : '장착·강화';
  if (e.sortie) return e.sortie.slots.length ? '칸에 넣음' : '칸에 넣기'; // 출정품 (GDD 241-D 5)
  // 전투에만 쓰는 소모품 (GDD 193장 9): 가방에서 [사용]은 없고 전투 소모품 칸에 넣는다
  if (e.action === null && e.battleSlot) return e.battleSlot.inSlot ? '칸에 넣음' : '칸에 넣기';
  switch (e.action) {
    // 지금 못 쓰면 '사용' 대신 쓰는 곳·이유 (GDD 176장 16: 방에서 회복 물건 카드가 '사용'인데 열면 꺼져 있었다)
    // 쓸 수 있으면 칩 없음 (C.648, 사용자 2026-12-05 "사용 왜 써놓은거임? 없어도 되지 않음?" — 카드를 누르면 상세 창 [사용])
    case 'use': return !e.lock ? undefined : e.lock === HEAL_ROOM_LOCK ? '모험 중' : '못 씀';
    case 'equip': return '착용';
    case 'unequip': return '해제';
    case 'take': return '데리고 가기';
    case 'leave': return '두고 가기';
    default: return undefined;
  }
}

/** 가방 스킨 탭 캐릭터 스킨 카드 그림 주소 (C.883 — 방에서 한가할 때 미리 디코드). 카드 그림과 같은 규칙 */
export function skinArtUrls(faction: FactionConfig, save: SaveData): string[] {
  const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  const out: string[] = [];
  for (const e of inventoryOf(save, faction)) {
    if (e.category !== 'skin') continue;
    const c = getCosmetic(e.id);
    if (c?.category !== 'skin' || !skinListed(c)) continue;
    const src = charArt(faction.id, artTierIndexOf(save), '', base, undefined, undefined, c.look).src;
    if (src) out.push(src);
  }
  return out;
}
