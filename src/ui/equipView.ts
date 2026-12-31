// 가방 '장비' 탭 (GDD 108장 C.179 장비 화면 → 109장 4번 C.180 가방 첫 탭으로 옮김).
// 왼쪽 = 캐릭터 외형 + 착용 칸 60×66 — 3 + 3 (GDD 9-1 v6.384, 사용자 2026-12-05 "소모품 위치 방어구 밑으로 옮겨서 장비칸에서 3 3으로"): 왼쪽 세로 방어구·소모품·펫(펫 2) / 오른쪽 세로 장신구 1·2·3 (무기는 가방 '무기' 탭, 신발 삭제) + 이름·단계 (리디자인 v2 S14 — 능력치 줄은 상세 창으로, 241-D 2·3 장신구 3·펫 칸),
// 오른쪽 = 탭(전체·방어구·장신구·펫 — 좁히지 않고 가로 드래그) + 바둑판 4열, 아래 고정 줄(보관 개수·[정렬]·[자동 착용] — 판매는 상점 [판매] 탭에만).
// 조작: ▲▼ = 차례로 고르기, 좌우 키 = 왼쪽 칸 ↔ 오른쪽 바둑판(탭 위에서는 탭 바꾸기), ✓ = 상세 창(착용·해제·비교), 뒤로 = 가방 닫기 → 방. 끌어다 칸에 놓기(C.149 슬롯 화면과 같은 enableDrag).
// 종족 무관 — 칸·화면 이름은 종족 설정 gearSlotNames·gearScreen, 판정·기록은 inventory.ts·engine/gear.ts.
import { mainShareNote } from '../blockShares';
import { numText } from '../numText';
import { BALANCE } from '../config/balance';
import { GEAR_GRADE_NAMES, GEAR_ITEM_KINDS, GEAR_KIND_ICONS, GEAR_KINDS, gearNamedByName, GEAR_SLOT_KIND, GEAR_SLOTS, slotsForKind, type GearKind, type GearSlot } from '../data/gear';
import { STAT_IDS, type StatId } from '../data/schema';
import { statName } from '../data/elements';
import { roomOf, type FactionConfig } from '../engine/faction';
import { combatEvolutionOf, currentStats, formDisplayName } from '../engine/evolution';
import { carryWith } from '../weapon';
import { ownBlockOf, statConvertNote } from '../home';
import { getMaterial } from '../data/materials';
import { costBlock } from '../smith';
import { costBody, goldCard, materialCards } from './bha/costCards';
import { carryStatBonus, enhanceCost, enhanceMaterials, equippedSlotOf, findGear, gearLinesOf, gearStatsOf, isIntStat, maxPlusOf, sellGold, type GearItem, type GearStat } from '../engine/gear';
import { checkTitles, artSkinOf, noEvolutionLabel, petSlotsOf, statBonusOf, type SaveData, artTierIndexOf } from '../game';
import { showTitleToasts } from './titleDexView';
import { evoExtraPetPower } from '../data/evolution/uniques';
import {
  autoEquipGear, consumableName, enhanceGearItem, equipGearItem, gearGradeName, gearKindName, gearLineLabel, gearLinesText, gearName, gearSlotName, gearStatText,
  choosePet, choosePet2, petSlotOf, inventoryOf, ownedBattleItems, petAffinityText, petEffectText, petName, sellGearEntry, setBattleItem, sortedGear, unequipGearItem,
} from '../inventory';
import { affinityOf } from '../engine/pet';
import { petCardArt } from './bha/pet';
import { openPetDetail } from './petView';
import { openGearCompare, powerMark } from './gearCompare';
import { gearPowerProbe, type GearPowerProbe } from '../gearPower';
import { openLegendGear } from './legendGearView';
import { gearFxOf } from '../data/extraFx';
import { uniqueFxDetailLines } from './uniqueText';
import { gateHint, gateOpen } from '../unlockGate';
import { battleItemBrief } from '../shop';
import { pickDialog } from './pickDialog';
import { blockButton, sortButton, wearCard, wearCol, wearFigure, wearFoot, wearItemActions, wearKeys, wearLeft, wearRestore, wearRight, wearSlot, wearTarget, wearVersus, type WearSort } from './bha/wear';
import { shownName } from './displayName';
import { confirmDialog } from './confirmDialog';
import { button, h, icon, iconImage } from './bha/dom';
import { iconArt, imageArt, itemCard, itemDialog, fitArt, pixelFit } from './bha/itemUi';
import { lazyGrid } from './bha/lazyGrid';
import { itemArtKey } from './bha/itemArt';
import { artIcon } from './bha/artIcon';
import { showToast } from './bha/nest';
import { roomCharArt } from './bha/room';
import { enableDrag } from './bha/dragdrop';
import type { Device } from './bha/device';

type EquipTab = 'all' | GearKind | 'pet';
type SortMode = WearSort;
/** 화면 사이에 남는 UI 상태 (탭·정렬). slot = 착용할 칸으로 고른 칸 · last = 종류마다 마지막으로 고른 칸. focus = 다시 그린 뒤 하이라이트를 돌려줄 칸·카드 (GDD 109장 1번: 안 그러면 첫 칸 무기로 돌아갔다) */
const ui: { tab: EquipTab; sort: SortMode; focus: string | null; slot: string | null; last: Partial<Record<GearKind, GearSlot>> } = { tab: 'all', sort: 'grade', focus: null, slot: null, last: {} };

/** '4단계 수석 대원' — 숫자와 단계 이름을 따로 묶어, 자리가 없을 때 그 사이에서만 줄이 바뀐다 */
function tierLine(i: number, faction: Pick<FactionConfig, 'tierNames'>): HTMLElement {
  const el = h('small');
  el.append(h('span', '', `${i + 1}단계`), ' ', h('span', '', faction.tierNames[i] ?? ''));
  return el;
}

export function equipTitle(faction: Pick<FactionConfig, 'gearScreen'>): string {
  return faction.gearScreen?.title ?? '장비';
}
export function battleSlotName(faction: Pick<FactionConfig, 'gearScreen'>): string {
  return faction.gearScreen?.battleSlot ?? '소모품';
}

/** 장비 그림: 종류 아이콘 + 등급 색 (그림 파일은 나중 — GDD 91장 8번) */
/** 장비 아이콘 id (GDD 14-4 v6.459, C.729): 전설(이름 장비) 제 그림 `gear-<전설 id>` → 노말~영웅 종류 그림 `gear-<종류>` → 종류 아이콘. 그림 파일이 없으면 다음 것 */
/** opt = 옵션 종류(방어구 5종·장신구 옵션): 노말~영웅에 옵션별 그림 `gear-<종류>-<옵션>` 이 있으면 종류 그림보다 먼저 (GDD 9-1 v6.512, C.788 — 체력 방어구 = 흰 옷) */
export function gearIconId(kind: GearKind, grade: string, legend?: string, name?: string, opt?: string): string {
  const named = legend ? undefined : gearNamedByName(name, kind); // 이름 있는 영웅 장비(부대장 완장)도 제 그림
  const own = legend ? `gear-${legend}` : named ? `gear-${named.id}` : '';
  if (own && iconImage(own)?.src) return own;
  if (grade === 'legendary') return GEAR_KIND_ICONS[kind];
  const byOpt = opt ? `gear-${kind}-${opt}` : '';
  if (byOpt && iconImage(byOpt)?.src) return byOpt;
  const byKind = `gear-${kind}`;
  return iconImage(byKind)?.src ? byKind : GEAR_KIND_ICONS[kind];
}
/** 장비 그림 (C.741, GDD 9-1 v6.471 — 사용자 2026-12-09 "장비도 좆만해서 하나도 안보이고"): 그림 파일이 있으면 칸 맞춤 그림(fitArt — 여백 뺀 그림이 칸의 약 80%, 정수 배율),
 *  그림 없는 기본 아이콘(방패·토끼 등)은 같은 칸 비율로 키운 아이콘(bha-itemart--fiticon). 칸 = 부모 그림 자리 */
export function gearArt(kind: GearKind, grade: string, legend?: string, name?: string, opt?: string): HTMLElement {
  const id = gearIconId(kind, grade, legend, name, opt);
  const src = iconImage(id)?.src;
  const a = src ? fitArt(src) : iconArt(id);
  if (!src) a.classList.add('bha-itemart--fiticon');
  a.classList.add('bha-itemart--gear', `is-grade-${grade}`);
  return a;
}

const GRADE_RANK: Record<string, number> = { legendary: 0, epic: 1, rare: 2, normal: 3 };

/** 정렬 (GDD 108장 4번 [정렬]: 등급·종류·강화순 토글). 낀 것은 늘 앞 */
export function sortGear(items: readonly GearItem[], mode: SortMode, isWorn: (uid: string) => boolean): GearItem[] {
  const kindRank = (k: GearKind) => GEAR_KINDS.indexOf(k);
  const by: Record<SortMode, (a: GearItem, b: GearItem) => number> = {
    grade: (a, b) => GRADE_RANK[a.grade]! - GRADE_RANK[b.grade]! || b.plus - a.plus || kindRank(a.kind) - kindRank(b.kind),
    kind: (a, b) => kindRank(a.kind) - kindRank(b.kind) || GRADE_RANK[a.grade]! - GRADE_RANK[b.grade]! || b.plus - a.plus,
    plus: (a, b) => b.plus - a.plus || GRADE_RANK[a.grade]! - GRADE_RANK[b.grade]! || kindRank(a.kind) - kindRank(b.kind),
  };
  return [...items].sort((a, b) => Number(isWorn(b.uid)) - Number(isWorn(a.uid)) || by[mode](a, b) || b.gotAt - a.gotAt);
}

/** 이 장비를 착용할 칸 (GDD 9-3): 고른 칸 → 이 종류에서 마지막으로 고른 칸 → 빈 칸 → 첫 칸. 이미 착용했으면 null */
export function targetSlotOf(save: Pick<SaveData, 'shared'>, it: GearItem): GearSlot | null {
  return equippedSlotOf(save.shared.gear, it.uid) ? null : slotForKind(save, it.kind);
}
const slotForKind = (save: Pick<SaveData, 'shared'>, kind: GearKind): GearSlot => wearTarget([ui.slot, ui.last[kind]], slotsForKind(kind), (s) => save.shared.gear.equipped[s] === null);
/** 착용할 칸을 고른다 */
function pickSlot(s: GearSlot): void {
  ui.slot = s;
  ui.last[GEAR_SLOT_KIND[s]] = s;
}
/** 상세 창 비교 줄: 고른 칸에 착용 중인 장비 대비 전투력 변화. 착용 중인 장비면 없음 */
export function gearVersus(faction: FactionConfig, save: SaveData, uid: string): HTMLElement | undefined {
  const g = save.shared.gear, it = findGear(g, uid)!, slot = targetSlotOf(save, it);
  if (!slot) return undefined;
  const cur = g.equipped[slot] ? findGear(g, g.equipped[slot]!) : undefined, probe = gearPowerProbe(save);
  return wearVersus(gearSlotName(slot, faction), cur ? gearName(cur, faction) : null, [{ label: '전투력', mark: powerMark(probe.at(it, slot) - probe.now) }]);
}

/** 지금 낀 장비 목록 (칸 하나를 다른 장비로 바꾼 경우도) */
function wornItems(save: Pick<SaveData, 'shared'>, swap?: { slot: GearSlot; uid: string | null }): GearItem[] {
  const g = save.shared.gear;
  return GEAR_SLOTS.map((s) => (swap && swap.slot === s ? swap.uid : g.equipped[s])).filter((u): u is string => u !== null).map((u) => findGear(g, u)).filter((i): i is GearItem => !!i);
}

/** 능력치 줄 값: 진화 능력치 + 장비 합계 (치명은 장비 몫만 %) */
export function equipStats(save: SaveData, swap?: { slot: GearSlot; uid: string | null }): Record<StatId | 'crit', number> {
  const base = currentStats(save.evolution, save.factionId, statBonusOf(save).total);
  const c = carryWith(save, wornItems(save, swap)); // 고유 무기·단 칭호 몫 포함
  const add = c ? carryStatBonus(c, base) : {};
  const out = { crit: c?.crit ?? 0 } as Record<StatId | 'crit', number>;
  for (const k of STAT_IDS) out[k] = base[k] + (add[k] ?? 0);
  return out;
}

/** 장비 상세 창 [착용]/[해제]·[착용 장비와 비교] 버튼 — 보통 장비 창·전설 창이 같이 쓴다. [착용] = 고른 칸에 바로 (칸 고르기 단계 없음, GDD 9-3) */
export function wearActions(faction: FactionConfig, save: SaveData, uid: string, close: () => void, changed: () => void): Parameters<typeof itemDialog>[0]['actions'] {
  const g = save.shared.gear;
  const it = findGear(g, uid)!;
  const worn = equippedSlotOf(g, uid);
  const slot = worn ?? targetSlotOf(save, it)!;
  // 착용·해제 알림은 뺐다 (GDD 233장 5) — 칸·카드가 바뀐다
  const done = (s: GearSlot): void => { pickSlot(s); changed(); };
  return wearItemActions({
    worn: worn !== null, full: g.equipped[slot] != null, compareLabel: '착용 장비와 비교',
    why: save.activeExpedition != null ? '모험 중에는 바꿀 수 없습니다' : !worn && it.kind === 'accessory' && !gateOpen(save, 'accessory') ? gateHint(faction, 'accessory') : null, // 241-0 수정: 장신구 = 해방 클리어 후
    close,
    onWear: () => { if (equipGearItem(save, uid, slot)) done(slot); },
    onTakeOff: () => { if (unequipGearItem(save, uid)) done(slot); },
    // 창은 상세 창 위에 뜨고, 거기서 [착용]하면 둘 다 닫힌다
    onCompare: () => openGearCompare(faction, save, uid, slot, (s) => { close(); done(s); }),
  });
}

/** 장비 상세 창 (기존 보관함·상태 화면 상세 창을 옮겨 옴, GDD 91장 5·6번 + 108장 4번 비교 ▲▼): [착용](장신구는 칸 둘)/[해제] · [강화 골드 n] · [판매] */
export function openGear(faction: FactionConfig, save: SaveData, uid: string, changed: () => void, instant = false): void {
  const g = save.shared.gear;
  const it = findGear(g, uid);
  if (!it) return;
  if (it.legend && it.opts) return openLegendGear(faction, save, uid, changed, 0, instant); // 전설 = 고유 효과 + 공통 효과 3줄 창 (GDD 9-1 v6.425 ③안)
  const slot = equippedSlotOf(g, uid);
  const locked = save.activeExpedition != null ? '모험 중에는 바꿀 수 없습니다' : null;
  const cost = enhanceCost(it);
  const GX = BALANCE.provisional.gear;
  const canPlus = maxPlusOf(it.grade) > 0; // 강화 = 전설만 (GDD 9-1 v6.384)
  const plusMats = enhanceMaterials(it); // 전설 강화 재료 (C.663 — 그 장비 재료 + 골드)
  const plusBlock = cost === null ? '더 강화할 수 없습니다' : costBlock(save, plusMats ?? {}, cost);
  const lines = [
    `${gearGradeName(it)} · ★${it.star}${canPlus ? ` · 강화 +${it.plus}/${GX.maxPlus}` : ''}${slot ? ` · ${gearSlotName(slot, faction)}에 착용 중` : ''}`,
    ...((gearStatsOf(it).aspd ?? 0) > 0 && statConvertNote(save) ? [statConvertNote(save)!] : []), // 능력치 환산 (C.655)
    ...((gearStatsOf(it).block ?? 0) > 0 ? [mainShareNote(save)] : []),
    `능력치: ${gearStatText(it, faction, undefined, currentStats(save.evolution, save.factionId, statBonusOf(save).total))}`,
    ...uniqueFxDetailLines(gearFxOf(it).fx, faction, ownBlockOf(save)).map((t) => `고유 효과: ${t}`), // 이름 있는 영웅 장비에 붙인 효과 (C.1003)
    ...(!canPlus ? [] : cost === null ? ['최대 강화'] : [`강화 +${it.plus + 1}: ${gearStatText(it, faction, it.plus + 1)} (실패 없음, 모든 옵션 +${Math.round(GX.plusStep * 100)}%p)`]),
  ];
  let close: () => void = () => {};
  const actions = wearActions(faction, save, uid, () => close(), changed);
  if (canPlus) actions.push({
    key: 'enhance', label: () => (cost === null ? '최대 강화' : `강화 +${it.plus + 1} · 골드 ${numText(cost)}`), variant: 'primary', disabled: plusBlock !== null,
    note: plusBlock ?? undefined,
    onClick: () => {
      const r = enhanceGearItem(save, uid);
      close();
      if (!r.ok) showToast({ eyebrow: '장비 강화', title: '강화할 수 없습니다', meta: r.reason }, 0, 2400); // 강화 성공 알림은 뺐다 (GDD 233장 5·6) — 실패 이유만
      if (r.ok) {
        changed();
        openGear(faction, save, uid, changed, true); // 같은 창 새 값 — 애니메이션 없이 (C.823)
      }
    },
  });
  // [판매] 없음 — 판매는 상점 [판매] 탭에서만 (C.697 GDD 9-3, 사용자 2026-12-08 "판매창 왜넣어놓지? 상점에 판매창이 버젓이 있는데")
  close = itemDialog({
    heading: equipTitle(faction), name: gearName(it, faction), desc: lines.join('\n'), ...(canPlus && cost !== null && plusMats ? { content: costBody(lines, [...materialCards(save.shared.items, plusMats), goldCard(save.shared.tradeCoins, cost)]) } : {}), art: gearArt(it.kind, it.grade, it.legend, it.name, it.opt),
    have: `골드 ${numText(save.shared.tradeCoins)} · 장비 ${numText(g.items.length)}/${numText(GX.cap)}`, lock: locked, actions, instant, extra: gearVersus(faction, save, uid),
  });
}

// 무기 능력 창·무기 강화·각인 칸은 가방 '무기' 탭으로 옮겼다 (GDD 9-1 v6.297, C.595 — src/ui/weaponView.ts)

// 소모품 칸 상세 창(openBattleItem)은 뺐다 — 칸을 누르면 고르기 창(빼기 포함), 상세는 가방 '소모품' 탭 (C.772)

/** 소모품 칸 고르기 창 (GDD 193장 6): 가진 전투 소모품(회복 물건·전투 각성제) 목록 — 고르면 칸에 넣는다. 없으면 어디서 얻는지 한 줄 */
export function pickBattleItem(faction: Pick<FactionConfig, 'gearScreen'>, save: SaveData, changed: () => void): void {
  const slotName = battleSlotName(faction);
  if (save.activeExpedition != null) {
    showToast({ eyebrow: slotName, title: '모험 중에는 바꿀 수 없습니다', meta: '빈 칸은 전투 화면 [소모품]을 눌러 고릅니다' }, 0, 2400);
    return;
  }
  const cur = save.shared.battleItem;
  const owned = ownedBattleItems(save).filter((id) => id !== cur);
  // 소모품이 0개여도 고르기 창은 연다 — 안에서 '없음' (C.823, 사용자 2026-12-10 "소모품 없다고 장비에 소모품 탭 없애지마")
  pickDialog({
    title: `${slotName} 고르기`,
    body: owned.length === 0 && !cur ? '넣을 전투 소모품이 없습니다.' : '',
    options: [
      ...owned.map((id) => ({ key: id, label: `${consumableName(id)} ×${save.shared.items[id] ?? 0} · ${battleItemBrief(id)}`, onPick: () => { if (setBattleItem(save, id)) changed(); } })),
      // 넣은 것이 있으면 맨 끝에 '빼기' (C.772 — 칸을 누르면 상세 창 대신 고르기 흐름)
      ...(cur ? [{ key: 'out', label: `빼기 · ${consumableName(cur)}`, onPick: () => { if (setBattleItem(save, null)) changed(); } }] : []),
    ],
    cls: owned.length + (cur ? 1 : 0) > 3 ? 'bha-shoppick--two' : undefined,
  });
}

/** 펫 그림: bha/pet.ts petCardArt (C.739 칸 맞춤) */
export { petCardArt };

/** 펫 상세 창 (GDD 90장 → 241-D 3 장비 탭 → 9-4 v6.377 펫 강화·고유·공통 특성, C.650): petView.ts */
export function openPet(faction: FactionConfig, save: SaveData, id: string, changed: () => void): void {
  openPetDetail(faction, save, id, () => petCardArt(id, faction), changed);
}

/** 전투 소모품 칸 버튼 (장비 탭 오른쪽 아래 · 장비가 잠긴 2단계 장비 탭 — C.518): 잠기면 자물쇠, 누르면 넣은 것 상세 / 빈 칸 고르기 창.
 *  changedAt(focus) = 바꾼 뒤 저장·다시 그리기(하이라이트를 그 칸에) */
export function battleSlotButton(faction: FactionConfig, save: SaveData, changedAt: (focus: string) => () => void): HTMLButtonElement {
  const slotName = battleSlotName(faction);
  const bid = save.shared.battleItem;
  const bn = bid ? save.shared.items[bid] ?? 0 : 0;
  // 칸 글자는 짧게 '소모품'(GDD 189장 엑셀 15 — 60 폭 칸에서 '전투 소…' 말줄임). 창 머리·aria·안내는 종족 설정 이름 그대로
  // 전투 소모품 칸은 2단계부터 (GDD 10-2, C.518) — 잠기면 자물쇠, 누르면 언제 열리는지
  const battleOpen = gateOpen(save, 'battleItem');
  return wearSlot({
    slot: 'battle', label: '소모품', icon: 'i-heal', cls: `bha-eqslot--battle${bid && bn === 0 ? ' is-dim' : ''}`, locked: !battleOpen,
    ...(bid ? { name: consumableName(bid), art: artIcon(itemArtKey(bid), 'i-heal'), plus: `×${bn}` } : {}),
    aria: `${slotName}: ${!battleOpen ? '잠김' : bid ? `${consumableName(bid)} ${bn}개` : '비어 있음'}`,
    onClick: () => {
      if (!battleOpen) return showToast({ eyebrow: slotName, title: '잠겨 있습니다', meta: gateHint(faction, 'battleItem') }, 0, 2400);
      // 넣었든 비었든 고르기 창 (C.772, 사용자 2026-12-09 장비 칸 누르면 상세 창 대신 그 칸 고르기) — 상세는 가방 '소모품' 탭 카드에서
      pickBattleItem(faction, save, changedAt('slot:battle'));
    },
  });
}

export interface EquipTabHost {
  persist: () => void;
  /** 가방 화면을 다시 그린다 (장비 탭 그대로) */
  rerender: () => void;
  /** 끌어다 놓기 범위 (가방 화면 전체) */
  scope: () => HTMLElement;
  /** 이 그림이 바뀌거나 화면이 끝나면 끊기는 신호 (좌우 키 리스너) */
  signal: AbortSignal;
}

/** 가방 장비 탭 (GDD 109장 4번 → 183장 v2): 왼쪽(착용 칸 6개·외형·이름·단계) · 오른쪽(탭·바둑판) · 아래 고정 줄(foot — 화면이 맨 아래에 붙인다). restore = 붙인 뒤 부르면 하이라이트를 방금 누른 칸·카드로 돌려준다 */
export function equipTab(dev: Device, faction: FactionConfig, save: SaveData, hd: EquipTabHost): { left: HTMLElement; right: HTMLElement; foot: HTMLElement; restore: () => void } {
  const g = save.shared.gear;
  const GX = BALANCE.provisional.gear;
  const slotName = battleSlotName(faction);
  const redraw = (focus: string | null) => {
    ui.focus = focus;
    hd.rerender();
  };
  const changed = () => {
    checkTitles(save, 'gear'); // 장비 착용 조건 칭호 (GDD 11-3)
    hd.persist();
    showTitleToasts(save, faction, hd.persist);
    hd.rerender();
  };
  /** 상세 창에서 바꾼 뒤 다시 그릴 때 하이라이트를 그 칸·카드에 둔다 */
  const changedAt = (focus: string) => () => {
    ui.focus = focus;
    changed();
  };
  const isWorn = (uid: string) => equippedSlotOf(g, uid) !== null;
  // 착용할 칸은 늘 하나 골라져 있다 (사용자 2026-12-29 "내가 지금 어느칸 장착할건지 눌러도 안보이니까 헷갈림"): 분류 탭을 바꾸면 그 종류의 칸으로 옮긴다
  const PET_SLOTS = ['pet', 'pet2'];
  if (ui.tab === 'pet') { if (!PET_SLOTS.includes(ui.slot ?? '')) ui.slot = 'pet'; }
  else if (ui.tab !== 'all') pickSlot(slotForKind(save, ui.tab));
  else if (!GEAR_ITEM_KINDS.some((k) => (slotsForKind(k) as string[]).includes(ui.slot ?? ''))) pickSlot(slotForKind(save, GEAR_ITEM_KINDS[0]!));

  // ── 왼쪽: 착용 칸 · 외형 · 이름 · 능력치 ──
  // 장신구 3칸은 해방 클리어 후 (GDD 241-0 수정) — 잠긴 칸은 자물쇠, 누르면 언제 열리는지
  const accOpen = gateOpen(save, 'accessory');
  const slotBtn = (s: GearSlot): HTMLButtonElement => {
    const it = g.equipped[s] ? findGear(g, g.equipped[s]!) : undefined;
    const locked = !accOpen && GEAR_SLOT_KIND[s] === 'accessory' && !it;
    return wearSlot({
      slot: s, label: gearSlotName(s, faction), icon: GEAR_KIND_ICONS[GEAR_SLOT_KIND[s]], locked,
      // 착용한 장비 = 그 장비 그림 + 이름 (C.741, 사용자 2026-12-09 "착용해도 왼쪽 착용장비창 안바뀜")
      ...(it ? { name: gearName(it, faction), art: gearArt(it.kind, it.grade, it.legend, it.name, it.opt), grade: it.grade, plus: it.plus ? `+${it.plus}` : undefined } : {}),
      title: it ? gearName(it, faction) : locked ? undefined : '비어 있음 — 오른쪽에서 골라 착용',
      on: ui.slot === s && !locked, // 착용할 칸 = 선택 표시
      onClick: () => {
        if (locked) return showToast({ eyebrow: equipTitle(faction), title: '잠겨 있습니다', meta: gateHint(faction, 'accessory') }, 0, 2400);
        // 착용했든 비었든 그 장비 분류 탭으로 (C.648, 사용자 2026-12-05 "옵션띄우지 말고, 내가 끼고있던 말던 그냥 그 장비탭으로 이동하게 해") — 옵션은 오른쪽 카드를 눌러 본다
        ui.tab = GEAR_SLOT_KIND[s];
        pickSlot(s);
        redraw(`slot:${s}`);
      },
    });
  };
  const battleBtn = battleSlotButton(faction, save, changedAt);
  // 펫 칸 (GDD 241-D 3): 데리고 다니는 펫. 첫 환생 전에는 잠김 — 누르면 언제 열리는지 (241-0)
  const petOpen = gateOpen(save, 'pet');
  const pid = save.shared.pets.active;
  const petSlotBtn = (slot: 'pet' | 'pet2', label: string, id: string | null): HTMLButtonElement => wearSlot({
    slot, label, icon: 'i-care-pet', cls: 'bha-eqslot--pet', locked: !petOpen,
    ...(id ? { name: petName(id, faction), art: petCardArt(id, faction) } : {}),
    on: ui.slot === slot,
    onClick: () => {
      if (!petOpen) return showToast({ eyebrow: '펫', title: '잠겨 있습니다', meta: gateHint(faction, 'pet') }, 0, 2400);
      ui.tab = 'pet'; // 장비 칸과 같이 늘 장비 탭 안 펫 분류로 (C.648 · C.799 복원 — 사용자 2026-12-10 "장비창에서 펫을 누르면 펫탭으로 가면 안되지. 장비창에서 펫 자체는 기존으로 유지해야지.")
      ui.slot = slot;
      redraw(`slot:${slot}`);
    },
  });
  const petBtn = petSlotBtn('pet', '펫', pid);
  // 2번째 펫 칸 (GDD 8-7 1차 추성 펫 칸 +1, C.506): 진화체에 칸이 있을 때만 보인다
  const pet2Btn = petOpen && petSlotsOf(save) >= 2 ? petSlotBtn('pet2', '펫 2', save.shared.pets.active2) : null;
  // 3 + 3 (GDD 9-1 v6.384): 왼쪽 세로 = 방어구·소모품·펫(펫 2) / 오른쪽 세로 = 장신구 1·2·3 — 무기 칸 없음(가방 '무기' 탭), 신발 삭제
  const colL = wearCol([...(['armor'] as GearSlot[]).map(slotBtn), battleBtn, petBtn, ...(pet2Btn ? [pet2Btn] : [])]);
  const colR = wearCol((['acc1', 'acc2', 'acc3'] as GearSlot[]).map(slotBtn));
  const art = roomCharArt(roomOf(faction), faction.id, artTierIndexOf(save), artSkinOf(save));
  let figureArt: Element = icon('i-nest');
  if (art.src) {
    const img = h('img', 'bha-eqfigure__img');
    img.src = art.src;
    img.alt = '';
    img.draggable = false;
    figureArt = h('span', 'bha-eqfigure__art'); // C.677: 남는 높이만큼 칸 — 그림은 투명 여백 빼고 칸을 채운다 (pixelFit)
    figureArt.append(img);
    pixelFit(figureArt as HTMLElement);
  }
  const own = noEvolutionLabel(save); // 초월자 = 초월자 이름 · '초월자' (진화 단계·진화체 없음 — 사용자 2026-11-15, GDD 12-4)
  const figure = wearFigure(figureArt, own ? [h('b', '', own.name), h('small', '', own.kind)] : [h('b', '', shownName(formDisplayName(save.evolution, faction.id))), tierLine(save.evolution.tierIndex, faction)]);
  const locked = save.activeExpedition != null;
  const { left, doll } = wearLeft(colL, figure, colR, locked ? '모험 중에는 장비를 바꿀 수 없습니다.' : null);

  // 능력치 줄은 리디자인 v2(PROMPT 6절 S14)에서 뺐다 — 캐릭터 아래는 이름·단계만, 수치·비교 ▲▼ 는 칸·카드를 누른 상세 창(openGear 비교 줄)에서 본다

  // ── 오른쪽: 탭 · 바둑판 · 아래 줄 ──
  const kindTabs: EquipTab[] = ['all', ...GEAR_ITEM_KINDS, 'pet']; // 무기 탭 없음 — 무기는 아이템이 아님 (C.583)
  if (!kindTabs.includes(ui.tab)) ui.tab = 'all';
  const tabName = (t: EquipTab) => (t === 'all' ? '전체' : t === 'pet' ? '펫' : gearKindName(t, faction));
  const petIds = Object.keys(save.shared.pets.owned).filter((id) => faction.pets.includes(id)); // 이 종족 펫 목록 안에서만 (C.569)
  const countOf = (t: EquipTab) => (t === 'all' ? g.items.length : t === 'pet' ? petIds.length : g.items.filter((i) => i.kind === t).length);
  // 펫 탭 (GDD 241-D 3 — 가방 위 '펫' 탭을 이리로): 가진 펫 카드, 누르면 데리고 가기/두고 가기. 첫 환생 전에는 잠김 한 줄
  const petCards = ui.tab !== 'pet' || !petOpen ? [] : inventoryOf(save, faction).filter((e) => e.category === 'pet').map((e) => ({ key: e.id, make: () => {
    const on = petSlotOf(save, e.id) !== 0;
    return wearCard({
      // 카드에는 이름만 — 효과·친밀도는 눌러서 여는 펫 화면에서 (GDD 9-3 v6.297, 사용자 2026-12-01 "이름 밑에 효과 띄우지 말고, 눌러야 세부 스텟 나오게")
      id: e.id, name: e.name, art: petCardArt(e.id, faction),
      badge: on ? '동행 중' : undefined, state: on ? 'worn' : undefined, drag: 'pet',
      onClick: () => openPet(faction, save, e.id, changedAt(`item:${e.id}`)),
    });
  } }));
  // 고른 칸에 착용했을 때 전투력 변화 (사용자 2026-12-29): 그려지는 카드만 셈하고(lazyGrid) 이 그림 동안 저장 — 착용·능력치가 바뀌면 탭을 다시 그리며 새로
  let probe: GearPowerProbe | null = null;
  const powerChange = (it: GearItem): number => {
    const slot = targetSlotOf(save, it);
    if (!slot || (it.kind === 'accessory' && !accOpen)) return 0;
    probe ??= gearPowerProbe(save);
    return probe.at(it, slot) - probe.now;
  };
  const gearCards = ui.tab === 'pet' ? petCards : sortGear(ui.tab === 'all' ? g.items : g.items.filter((i) => i.kind === ui.tab), ui.sort, isWorn).map((it) => ({ key: it.uid, make: () => {
    const worn = equippedSlotOf(g, it.uid);
    return wearCard({
      id: it.uid, name: gearName(it, faction), art: gearArt(it.kind, it.grade, it.legend, it.name, it.opt), grade: it.grade,
      badge: worn ? (slotsForKind(it.kind).length > 1 ? `${slotsForKind(it.kind).indexOf(worn) + 1}번 착용` : '착용') : undefined, // C.741: 장신구 = 'n번 착용'
      state: worn ? 'worn' : undefined, drag: 'gear', power: worn ? 0 : powerChange(it),
      onClick: () => {
        // 고른 칸이 이 종류를 못 받으면 그 종류의 칸으로 옮긴다
        const to = targetSlotOf(save, it);
        if (to && to !== ui.slot) { pickSlot(to); redraw(`item:${it.uid}`); }
        openGear(faction, save, it.uid, changedAt(`item:${it.uid}`));
      },
    });
  } }));
  const empty = ui.tab === 'pet'
    ? (petOpen ? '아직 펫이 없습니다. 모험 바퀴 끝 보상·우라하라에게서 얻습니다.' : gateHint(faction, 'pet'))
    : '비어 있음'; // 얻는 곳 안내 문구는 뺐다 (C.648, 사용자 2026-12-05 "이런 설명 없애")
  const cardsOf = lazyGrid(gearCards, empty); // 장비 1,000칸 = 보이는 카드만 그린다 (GDD 9-1)
  const grid = cardsOf.grid;
  const { right, tabs } = wearRight(kindTabs.map((t) => ({ id: t, label: tabName(t), count: countOf(t) })), ui.tab, (id) => {
    ui.tab = id as EquipTab;
    redraw(null);
  }, '장비 분류', ui.tab === 'pet' || (!accOpen && GEAR_SLOT_KIND[ui.slot as GearSlot] === 'accessory') ? null : gearSlotName(ui.slot as GearSlot, faction), grid, hd.signal);

  const sortBtn = sortButton(ui.sort, (next) => {
    ui.sort = next;
    redraw('act:sort');
  });
  const LOCKED = '모험 중에는 장비를 바꿀 수 없습니다';
  const autoBtn = button({ label: '자동 착용', icon: 'i-check', size: 'small', variant: 'primary', onClick: () => {
    confirmDialog({
      title: '자동 착용', body: `전투력이 가장 높아지는 장비로 바꿉니다. ${slotName} 칸이 비었으면 가진 회복 물건을 넣습니다.`, yes: '자동 착용', no: '아니요',
      onYes: () => {
        const n = autoEquipGear(save);
        // 바꾼 칸 알림은 뺐다 (GDD 233장 5) — 능력치 줄에 반영된다. 바꿀 게 없을 때 이유만 남긴다 (233장 6)
        if (n > 0) changedAt('act:auto')();
        else showToast({ eyebrow: equipTitle(faction), title: '바꿀 것이 없습니다', meta: '지금 전투력이 가장 높습니다' }, 0, 2400);
      },
    });
  } });
  autoBtn.dataset.act = 'auto';
  blockButton(autoBtn, locked ? LOCKED : null, (reason) => showToast({ eyebrow: equipTitle(faction), title: '자동 착용', meta: reason }, 0, 2000));
  // [일괄 판매] 버튼 삭제 (C.773, 사용자 2026-12-09 "판매는 상점에서만") — 일괄 판매는 상점 [판매] 탭에만 (GDD 5-7 · sell.ts)
  // 아래 고정 줄 (v2 .bha-dock, PROMPT 6절 S14): 가방 화면 맨 아래 두 열에 걸쳐 놓는다 (chestView)
  const countNum = h('span', 'bha-num');
  countNum.append(h('span', 'bha-num', numText(g.items.length)), `/${numText(GX.cap)}`);
  const foot = wearFoot({ text: countNum, aria: `장비 ${numText(g.items.length)}/${numText(GX.cap)}` }, [sortBtn, autoBtn]);

  // 끌어다 놓기 (C.149 슬롯 화면과 같은 방식): 카드 → 같은 종류 칸(착용) · 소모품 카드 → 소모품 칸, 칸 → 오른쪽 바둑판(해제)
  type Src = { kind: 'gear' | 'battle' | 'slot' | 'pet'; id: string };
  const wire = (root: HTMLElement) => enableDrag<Src>({
    root,
    scope: hd.scope,
    sourceOf: (n) => {
      if (locked) return null;
      if (n.dataset.drag === 'gear' && n.dataset.item) return { kind: 'gear', id: n.dataset.item };
      if (n.dataset.drag === 'battle' && n.dataset.item) return { kind: 'battle', id: n.dataset.item };
      if (n.dataset.drag === 'pet' && n.dataset.item) return { kind: 'pet', id: n.dataset.item };
      if (n.dataset.drag === 'slot' && n.dataset.slot) {
        const s = n.dataset.slot;
        if (s === 'battle') return save.shared.battleItem ? { kind: 'slot', id: s } : null;
        if (s === 'pet') return save.shared.pets.active ? { kind: 'slot', id: s } : null;
        if (s === 'pet2') return save.shared.pets.active2 ? { kind: 'slot', id: s } : null;
        return g.equipped[s as GearSlot] ? { kind: 'slot', id: s } : null;
      }
      return null;
    },
    targetSelector: '.bha-eqslot[data-slot], .bha-eqright',
    onDrop: (src, target) => {
      const to = target?.dataset.slot;
      let ok = false;
      if (src.kind === 'pet' && to === 'pet') ok = choosePet(save, src.id);
      else if (src.kind === 'pet' && to === 'pet2') ok = choosePet2(save, src.id);
      else if (src.kind === 'gear' && to && to !== 'battle' && to !== 'pet' && to !== 'pet2') {
        const it = findGear(g, src.id);
        if (it && GEAR_SLOT_KIND[to as GearSlot] === it.kind) ok = equipGearItem(save, src.id, to as GearSlot) !== null;
        if (ok) pickSlot(to as GearSlot);
      } else if (src.kind === 'battle' && to === 'battle' && gateOpen(save, 'battleItem')) ok = setBattleItem(save, src.id);
      else if (src.kind === 'slot' && target?.classList.contains('bha-eqright')) {
        if (src.id === 'battle') ok = setBattleItem(save, null);
        else if (src.id === 'pet') ok = choosePet(save, null);
        else if (src.id === 'pet2') ok = choosePet2(save, null);
        else {
          const uid = g.equipped[src.id as GearSlot];
          ok = !!uid && unequipGearItem(save, uid);
          if (ok) pickSlot(src.id as GearSlot);
        }
      }
      if (ok) changedAt(to ? `slot:${to}` : src.kind === 'slot' ? `slot:${src.id}` : `item:${src.id}`)();
    },
  });
  wire(left);
  wire(right);

  // 좌우 키 (GDD 108장 5번): 가방 탭 줄은 가방 화면이 맡는다. 기기 선택(▲▼)을 그 항목까지 옮긴다
  wearKeys({ scope: hd.scope, doll, leftCount: colL.querySelectorAll('.bha-eqslot').length, tabs, grid, signal: hd.signal, go: (cur, target) => {
    const fwd = !!(cur.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING);
    for (let n = 0; n < 300 && !target.classList.contains('bha-sel'); n++) dev.move(fwd ? 1 : -1);
  } });

  const restore = () => {
    const key = ui.focus;
    ui.focus = null;
    wearRestore(key, { doll, foot, reveal: (id) => cardsOf.reveal(id) });
  };
  return { left, right, foot, restore };
}
