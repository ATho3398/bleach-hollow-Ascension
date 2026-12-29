// 가방 소모품·재료·입장권 목록 (lcdScreens.ts 에서 나눔, C.940)

import { getTile } from '../../data/tiles';
import { type SaveData, artTierIndexOf } from '../../game';
import { gearSlotName, inventoryOf, type InventoryEntry } from '../../inventory';
import { slotsForKind } from '../../data/gear';
import { gearArt } from '../equipView';
import { openEngraveEnhance, openEngraveFuse } from '../engraveView';
import { parseEngraveId } from '../../engine/weapon';
import { petCardArt } from '../bha/pet';
import { cosmeticToken, getCosmetic, keyringShapeOf, SKIN_SUBTABS, SKIN_SUB_EMPTY, skinListed, skinSubOf, type SkinSubTab } from '../../data/shop';
import { gateOpen } from '../../unlockGate';
import { openSortie, sortieArt, sortieSlotsRow } from '../sortieView';
import { categoryTabs, iconArt, imageArt, itemCard, itemDialog, itemGrid, ownedEmptyText, pixelFit, swatchArt } from '../bha/itemUi';
import { bagArt, itemArtOr } from '../bha/lootGrid';
import { deviceCards, deviceEntries } from '../bha/deviceCards';
import { tileCss, tileIconId } from '../bha/expedition';
import { MATERIAL_DESC, materialDesc, MATERIALS_EMPTY, ownedMaterials } from '../../data/materials';
import { characterSkinEntries } from '../../data/skins/lookOptions';
import { characterSkinTab, skinListOptions, weaponSkinCards } from '../bha/skinPick';
import { isTestMode } from '../testMode';
import { charArt } from '../../data/art/manifest';
import { button, h } from '../bha/dom';
import { featureLockScreen } from '../bha/lockScreen';
import type { FactionConfig } from '../../engine/faction';
import { evItemOf } from '../../engine/evItems';
import { blueprintGearKind, parseBlueprint } from '../../engine/blueprint';
import { itemArtSrc } from '../bha/itemArt';
import { BAG_GROUPS, bagGroupOf, ticketEntries, itemsUi, type BagGroup, cardDetailOf, actionChipOf } from './bagGroups';
import { openItem } from './openItem';
import { petSkinIds, petSkinCards } from './traitLines';

export function itemsTab(faction: FactionConfig, save: SaveData, changed: () => void, mode: 'items' | 'skin' | 'pet'): [HTMLElement, HTMLElement] {
  // 펫·스킨은 위쪽 탭이 따로 (C.149 · GDD 159장 24). 타일·장비도 위쪽 탭 (GDD 100장 #56 · 109장 4번)
  const all = inventoryOf(save, faction);
  // 스킨: 옛 기기 껍데기 색·견본·시험 기기는 빼고(GDD 99장 3, C.163), '기기' 하위 탭은 기본 + 가진 정식 기기 카드(누르면 장착)
  const listed = (e: InventoryEntry) => e.category !== 'skin' || skinListed(getCosmetic(e.id));
  const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  // 탭 숫자 = 그 탭의 카드(종류) 수 (C.146, 사용자 "i5": 이전에는 음식은 개수 합·스킨은 종류 수라 기준이 달랐다). 개수는 카드의 ×n
  const tabs = categoryTabs(BAG_GROUPS.map(([g, label]) => ({
    id: g, label, count: g === 'etc' ? ownedMaterials(save.shared.items).length + all.filter((e) => bagGroupOf(e) === 'etc').length : g === 'ticket' ? ticketEntries(save, faction).length : all.filter((e) => bagGroupOf(e) === g).length,
  })), itemsUi.group, (id) => {
    itemsUi.group = id as BagGroup;
    changed();
  }, '소모품 칸');
  const artOf = (e: InventoryEntry): HTMLElement => {
    // 장비 (GDD 91장 8번): 그림이 없으니 종류 아이콘 + 등급 색
    if (e.gear) return gearArt(e.gear.kind, e.gear.grade, e.gear.legend, e.gear.name, e.gear.opt);
    if (e.sortie) return sortieArt(e.id);
    if (e.category === 'tile') return iconArt(tileIconId(tileCss(getTile(e.id).kind)));
    if (e.category === 'pet') {
      return petCardArt(e.id, faction); // C.739: 칸에 맞춰 크게
    }
    if (e.category === 'skin') {
      const c = getCosmetic(e.id);
      if (c?.category === 'skin') {
        const src = charArt(faction.id, artTierIndexOf(save), '', base, undefined, undefined, c.look).src;
        return src ? imageArt(src) : iconArt('i-rare');
      }
      if (c && c.category !== 'device') return swatchArt(c.category, c.category === 'keyring' ? `var(--bha-cos-keyring-${keyringShapeOf(c, faction)}-body)` : `var(${cosmeticToken(c, ({ bar: 'line', shell: 'body', cut: 'line', room: 'line' } as Record<string, string>)[c.category] ?? '')})`, c.category === 'tint' ? `var(${cosmeticToken(c)})` : undefined);
      return iconArt('i-rare');
    }
    return bagArt(e.id, e.category); // 먹이 = 그림(있으면, C.741)·소모품·약 아이콘 = 보물 상자 바둑판과 같은 함수 (lootGrid.ts, C.629)
  };
  const rows = mode === 'pet' ? all.filter((e) => e.category === 'pet')
    : mode === 'skin' ? all.filter((e) => e.category === 'skin' && listed(e) && skinSubOf(e.cosmeticCategory) === itemsUi.skinSub)
    : all.filter((e) => bagGroupOf(e) === itemsUi.group);
  const devices = mode === 'skin' && itemsUi.skinSub === 'device' ? deviceCards(save, faction, changed) : null;
  // 카드는 쓰는 갈래에서만 만든다 (C.885 — 스킨 '캐릭터'·'펫' 하위 탭, 소모품 '기타'·'입장권'은 제 카드를 따로 그려 여기 카드를 버렸다: 스킨 탭 누름 약 −22ms@6배)
  const makeCards = (): HTMLElement[] => devices ?? rows.map((e) => itemCard({
    // 펫 카드 = 이름만, 그림 크게 (GDD 9-3 v6.297 · C.793 펫 탭 — 효과·강화는 눌러서 여는 펫 창)
    id: e.id, name: e.name, detail: e.category === 'pet' ? undefined : cardDetailOf(e), art: artOf(e),
    grade: e.gear?.grade ?? parseEngraveId(e.id)?.grade,
    badge: e.sortie?.slots.length ? `넣음 ×${e.count}` : e.gear ? (e.gear.slot ? (slotsForKind(e.gear.kind).length > 1 ? `장착 · ${gearSlotName(e.gear.slot, faction)}` : '장착') : undefined) : e.action === 'unequip' ? '착용 중' : e.action === 'leave' ? '동행 중' : e.category === 'pet' ? undefined : e.battleSlot?.inSlot ? `넣음 ×${e.count}` : e.category === 'consumable' ? `보유 ${e.count}` /* C.651: 소모품 = '보유 n' (상한 없음) */ : e.count > 1 || e.category !== 'skin' ? `×${e.count}` : undefined,
    // 전투 소모품 칸에 든 것 = 장비 칸에 낀 것과 같은 표시 (GDD 193장 9 — 장비 탭에 있던 '넣음' 카드가 이리로)
    state: e.action === 'unequip' || e.action === 'leave' || e.battleSlot?.inSlot || e.sortie?.slots.length ? 'worn' : e.lock ? 'locked' : undefined,
    foot: e.category === 'pet' ? undefined : actionChipOf(e), // 누르면 무엇을 하는지 (GDD 100장 #59)
    onClick: () => (e.sortie ? openSortie(save, e.id, changed) : openItem(faction, save, e, artOf(e), changed)),
  }));
  // 잠긴 칸 (GDD 243장 2): 전투 소모품 = 2단계(C.518) · 출정품 = 첫 환생 — 빈 칸이면 '상점에서 사면…' 대신 잠김 한 줄(자물쇠)만
  const gate = mode !== 'items' ? null : itemsUi.group === 'battle' ? 'battleItem' as const : itemsUi.group === 'sortie' ? 'sortie' as const : null;
  const lockedEmpty = gate !== null && !gateOpen(save, gate) && rows.length === 0; // 잠긴 분류는 소모품 탭뿐 — 카드 수 = 줄 수
  const empty = lockedEmpty ? '' : mode === 'skin' ? SKIN_SUB_EMPTY : mode === 'pet' ? '아직 펫이 없습니다. 첫 환생 선물·모험 바퀴 끝 보상·우라하라에게서 얻습니다.' : itemsUi.group === 'engrave' && mode === 'items' ? '가진 각인석이 없습니다. 강적·보스 드롭·우라하라에게서 얻습니다.' : ownedEmptyText(BAG_GROUPS.find(([g]) => g === itemsUi.group)![1]);
  const box = h('div', 'bha-stack bha-itembox');
  if (mode === 'items') box.append(tabs);
  if (mode === 'items' && itemsUi.group === 'sortie' && !lockedEmpty) box.append(sortieSlotsRow(faction, save, changed)); // 출정품 칸 2개 (GDD 241-D 5)
  if (mode === 'items' && itemsUi.group === 'engrave') box.append(engraveToolsRow(faction, save, changed)); // [각인 강화] [각인 합성] (C.796)
  if (mode === 'skin') {
    box.classList.add('bha-skinbox'); // C.677: 스킨 카드 = 3:4 세로, 그림이 카드 폭만큼 (shop.css .bha-skinbox)
    pixelFit(box); // 그림 = 정수 배율, 안 잘림
    // 스킨 하위 탭 (C.153, GDD 95장 A3): 상점과 같은 구분. 캐릭터 = 분류된 스킨 목록(C.440, GDD 5절 v6.044 — 가진 것·얻은 초월자, 테스트 모드 전부)
    const skins = all.filter((e) => e.category === 'skin' && listed(e));
    const test = isTestMode();
    const charCount = characterSkinEntries(faction.id, skinListOptions(save, test)).length;
    const petSkins = petSkinIds(save, faction);
    const weaponCards = weaponSkinCards(save, test, changed);
    box.append(categoryTabs(SKIN_SUBTABS.map(([id, label]) => ({ id, label, count: id === 'device' ? deviceEntries(save, faction).length : id === 'character' ? charCount : id === 'weapon' ? Math.max(0, weaponCards.length - 1) : id === 'pet' ? petSkins.length : skins.filter((e) => skinSubOf(e.cosmeticCategory) === id).length })), itemsUi.skinSub, (id) => { itemsUi.skinSub = id as SkinSubTab; changed(); }, '스킨 종류', true));
    if (itemsUi.skinSub === 'character') {
      box.classList.add('bha-skinpick');
      box.append(...characterSkinTab(faction, save, test, changed));
      return [box, h('div')];
    }
    // 무기 스킨 (GDD 5-2): 기본 + 되어 본 진화체·단계의 무기
    if (itemsUi.skinSub === 'weapon') {
      box.dataset.weaponSkins = '';
      box.append(itemGrid(weaponCards, SKIN_SUB_EMPTY));
      return [box, h('div')];
    }
    // 펫 스킨 (GDD 5절 v6.377, C.650 — 사용자 2026-12-05 "스킨에 펫도 만들어. 일단 내가 가진 펫들은 스킨으로 다 쓸 수 있게"): 기본 + 가진 펫 그림 카드, 누르면 데리고 가는 펫 겉모습
    if (itemsUi.skinSub === 'pet') {
      box.dataset.petSkins = '';
      box.append(itemGrid(petSkinCards(save, faction, petSkins, changed), '아직 펫이 없습니다. 첫 환생 선물·모험 바퀴 끝 보상·우라하라에게서 얻습니다.'));
      return [box, h('div')];
    }
  }
  if (mode === 'items' && itemsUi.group === 'etc') { box.append(materialsGrid(faction, save, changed)); return [box, h('div')]; }
  if (mode === 'items' && itemsUi.group === 'ticket') { box.append(ticketsGrid(faction, save, changed)); return [box, h('div')]; }
  if (mode === 'pet') {
    const grid = itemGrid(makeCards(), empty);
    grid.classList.add('bha-itemgrid--equip'); // 장비 탭 카드와 같은 큰 그림 칸 (C.793)
    grid.dataset.petTab = '';
    box.append(grid);
    return [box, h('div')];
  }
  // 잠긴 분류(전투 소모품·출정품)는 카드 격자 자리 전체를 잠김 화면 공용으로 (C.675)
  box.append(lockedEmpty ? featureLockScreen(faction, gate!) : itemGrid(makeCards(), empty));
  return [box, h('div')];
}

/** 소모품 '각인' 칸 머리 줄 (C.796): [각인 강화] [각인 합성] — 각각 별도 창 */
function engraveToolsRow(faction: FactionConfig, save: SaveData, changed: () => void): HTMLElement {
  const row = h('div', 'bha-wpacts');
  row.dataset.engraveTools = '';
  const up = button({ label: '각인 강화', icon: 'i-plus', variant: 'primary', block: true, onClick: () => openEngraveEnhance(faction, save, changed) });
  up.dataset.act = 'engrave-enhance';
  const fuse = button({ label: '각인 합성', block: true, onClick: () => openEngraveFuse(faction, save, changed) });
  fuse.dataset.act = 'engrave-fuse-open';
  row.append(up, fuse);
  return row;
}

/** 노력치 물건·권 카드 그림 */
function etcArt(id: string): HTMLElement {
  // 설계도 = 대장간과 같은 그 장비 그림 (C.992 — 가방만 빈 아이콘이었다). 설계도 그림 파일이 생기면 그것이 먼저
  const bp = parseBlueprint(id);
  if (bp && !itemArtSrc(id)) return gearArt(blueprintGearKind(id), 'epic', undefined, undefined, bp.opt);
  const k = evItemOf(id)?.kind;
  return itemArtOr(id, k === 'traitReset' ? 'i-slot' : k === 'reset' || k === 'resetAll' ? 'i-return' : k === 'book' ? 'i-dex' : id.startsWith('ticket-') ? 'i-timer' : 'i-practice');
}

/** 소모품 '기타' 하위 탭 (C.793 — 옛 위 '기타' 탭, GDD 154장 1~4 · C.229): 노력치 물건·설계도·제련석·각인석 + 가진 재료 카드 격자. 누르면 상세 창 */
function materialsGrid(faction: FactionConfig, save: SaveData, changed: () => void): HTMLElement {
  const etc = inventoryOf(save, faction).filter((e) => bagGroupOf(e) === 'etc').map((e) =>
    itemCard({ id: e.id, name: e.name, detail: e.brief ?? e.detail, art: etcArt(e.id), badge: `×${e.count}`, state: e.lock ? 'locked' : undefined, onClick: () => openItem(faction, save, e, etcArt(e.id), changed) }));
  const cards = ownedMaterials(save.shared.items).map(({ def, count }) => {
    const art = () => itemArtOr(def.id, def.icon); // 재료 그림 파일이 있으면 그림 (C.828)
    return itemCard({
      id: def.id, name: def.name, detail: MATERIAL_DESC, art: art(), badge: `×${count}`,
      onClick: () => itemDialog({ id: def.id, heading: '재료', name: def.name, desc: materialDesc(def), art: art(), have: `보유 ${count}`, actions: [] }),
    });
  });
  const grid = itemGrid([...etc, ...cards], MATERIALS_EMPTY);
  grid.dataset.materials = '';
  return grid;
}

/** 소모품 '입장권' 하위 탭 (C.793): 수련권 + 특수던전 입장권 — 보기만(상세 창 행동 없음) */
function ticketsGrid(faction: FactionConfig, save: SaveData, changed: () => void): HTMLElement {
  const grid = itemGrid(ticketEntries(save, faction).map((e) =>
    itemCard({ id: e.id, name: e.name, detail: e.brief ?? '', art: etcArt(e.id), badge: `×${e.count}`, onClick: () => openItem(faction, save, e, etcArt(e.id), changed) })), '가진 입장권이 없습니다.');
  grid.dataset.tickets = '';
  return grid;
}
