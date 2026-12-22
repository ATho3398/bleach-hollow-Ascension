// 가방 '장비' 탭 (GDD 108장 C.179 장비 화면 → 109장 4번 C.180 가방 첫 탭으로 옮김).
// 왼쪽 = 캐릭터 외형 + 착용 칸 60×66 — 3 + 3 (GDD 9-1 v6.384, 사용자 2026-12-05 "소모품 위치 방어구 밑으로 옮겨서 장비칸에서 3 3으로"): 왼쪽 세로 방어구·소모품·펫(펫 2) / 오른쪽 세로 장신구 1·2·3 (무기는 가방 '무기' 탭, 신발 삭제) + 이름·단계 (리디자인 v2 S14 — 능력치 줄은 상세 창으로, 241-D 2·3 장신구 3·펫 칸),
// 오른쪽 = 탭(전체·방어구·장신구·펫 — 좁히지 않고 가로 드래그) + 바둑판 4열, 아래 고정 줄(보관 개수·[정렬]·[자동 착용] — 판매는 상점 [판매] 탭에만).
// 조작: ▲▼ = 차례로 고르기, 좌우 키 = 왼쪽 칸 ↔ 오른쪽 바둑판(탭 위에서는 탭 바꾸기), ✓ = 상세 창(착용·해제·강화·판매), 뒤로 = 가방 닫기 → 방. 끌어다 칸에 놓기(C.149 슬롯 화면과 같은 enableDrag).
// 종족 무관 — 칸·화면 이름은 종족 설정 gearSlotNames·gearScreen, 판정·기록은 inventory.ts·engine/gear.ts.
import { numText } from '../numText';
import { BALANCE } from '../config/balance';
import { GEAR_GRADE_NAMES, GEAR_ITEM_KINDS, GEAR_KIND_ICONS, GEAR_KINDS, gearNamedByName, GEAR_SLOT_KIND, GEAR_SLOTS, slotsForKind, type GearKind, type GearSlot } from '../data/gear';
import { STAT_IDS, type StatId } from '../data/schema';
import { statName } from '../data/elements';
import { roomOf, type FactionConfig } from '../engine/faction';
import { combatEvolutionOf, currentStats, formDisplayName } from '../engine/evolution';
import { carryWith } from '../weapon';
import { statConvertNote } from '../home';
import { getMaterial } from '../data/materials';
import { costBlock } from '../smith';
import { costBody, goldCard, materialCards } from './bha/costCards';
import { carryStatBonus, enhanceCost, enhanceMaterials, equippedSlotOf, findGear, gearLinesOf, gearScore, gearStatsOf, isIntStat, maxPlusOf, sellGold, type GearItem, type GearStat } from '../engine/gear';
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
import { openLegendGear } from './legendGearView';
import { gateHint, gateOpen } from '../unlockGate';
import { enableDragScroll, revealInRow } from './bha/dragScroll';
import { scrollArrows } from './bha/scrollArrows';
import { battleItemBrief } from '../shop';
import { pickDialog } from './pickDialog';
import { registerLayer } from './bha/overlayHost';
import { shownName } from './displayName';
import { confirmDialog } from './confirmDialog';
import { button, h, icon, iconImage } from './bha/dom';
import { categoryTabs, iconArt, imageArt, itemCard, itemDialog, fitArt, pixelFit } from './bha/itemUi';
import { lazyGrid } from './bha/lazyGrid';
import { itemArtKey } from './bha/itemArt';
import { artIcon } from './bha/artIcon';
import { showToast } from './bha/nest';
import { roomCharArt } from './bha/room';
import { enableDrag } from './bha/dragdrop';
import type { Device } from './bha/device';

type EquipTab = 'all' | GearKind | 'pet';
type SortMode = 'grade' | 'kind' | 'plus';
const SORT_NAMES: Record<SortMode, string> = { grade: '등급순', kind: '종류순', plus: '강화순' };
/** 화면 사이에 남는 UI 상태 (탭·정렬). focus = 다시 그린 뒤 하이라이트를 돌려줄 칸·카드 (GDD 109장 1번: 안 그러면 첫 칸 무기로 돌아갔다) */
const ui: { tab: EquipTab; sort: SortMode; focus: string | null; slot: string | null } = { tab: 'all', sort: 'grade', focus: null, slot: null };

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

/** 이 장비를 끼면 바뀌는 칸: 같은 종류 빈 칸 → 첫 칸 (equipGear 와 같은 규칙). 이미 꼈으면 null */
export function targetSlotOf(save: Pick<SaveData, 'shared'>, it: GearItem): GearSlot | null {
  const g = save.shared.gear;
  if (equippedSlotOf(g, it.uid)) return null;
  const slots = slotsForKind(it.kind);
  return slots.find((s) => g.equipped[s] === null) ?? slots[0]!;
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

/** 비교 줄 (GDD 108장 4번 '착용 중인 것과 비교 ▲▼'): 낀 장비 대비 이 장비의 능력치 차이. 차이가 없으면 빈 배열 */
export function compareLines(it: GearItem, cur: GearItem | undefined, faction: Pick<FactionConfig, 'id'>): string[] {
  const a = gearStatsOf(it);
  const b = cur ? gearStatsOf(cur) : {};
  const out: string[] = [];
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])] as GearStat[];
  for (const k of keys) {
    const d = (a[k] ?? 0) - (b[k] ?? 0);
    if (Math.abs(d) < 1e-9) continue;
    // 줄 이름은 상세 문구와 같게 ('불 피해 +7%' → '불 피해 ▲7%')
    const label = gearLineLabel(k, Math.abs(Math.round(d * 10000) / 10000), faction.id);
    out.push(label.replace(/ [+−](?=[\d.]+%?p?$)/, ` ${d > 0 ? '▲' : '▼'}`));
  }
  return out;
}

/** 장비 상세 창 [착용](장신구는 칸마다)/[해제] 버튼 — 보통 장비 창·전설 창이 같이 쓴다 */
export function wearActions(faction: FactionConfig, save: SaveData, uid: string, close: () => void, changed: () => void): Parameters<typeof itemDialog>[0]['actions'] {
  const g = save.shared.gear;
  const it = findGear(g, uid)!;
  const slot = equippedSlotOf(g, uid);
  const locked = save.activeExpedition != null ? '모험 중에는 바꿀 수 없습니다' : null;
  const actions: Parameters<typeof itemDialog>[0]['actions'] = [];
  if (slot) {
    actions.push({ key: 'unequip', label: () => '해제', variant: 'ghost', disabled: locked !== null, onClick: () => { close(); if (unequipGearItem(save, uid)) changed(); } });
  } else {
    // 칸이 여럿인 종류(장신구 1·2·3) = [착용] 하나 → 칸 고르기 상태(다른 곳 어둡게·그 칸들만 반짝) — 빈 칸이 있어도 자동으로 넣지 않고 사용자가 고른다
    // (C.772, 사용자 2026-12-09 "장신구 1에끼기 2에끼기 이거 별로야. 착용하기 누르면 그때 장신구 창 선택 가능하게 수정. 그 다른 곳 회색처리되고, 장신구창 3개만 반짝이면서 선택하는 방식으로")
    const slots = slotsForKind(it.kind);
    const accLock = it.kind === 'accessory' && !gateOpen(save, 'accessory') ? gateHint(faction, 'accessory') : null; // 241-0 수정: 장신구 = 해방 클리어 후
    const full = slots.every((s) => g.equipped[s] != null);
    actions.push({
      key: 'equip', label: () => `착용${full ? ' (교체)' : ''}`, variant: 'primary', disabled: locked !== null || accLock !== null, note: accLock ?? undefined,
      onClick: () => {
        close();
        // 착용 알림은 뺐다 (GDD 233장 5) — 칸·능력치 줄이 바뀐다
        if (slots.length === 1) { if (equipGearItem(save, uid, slots[0]!)) changed(); return; }
        pickGearSlot(faction, save, slots, (s) => { if (equipGearItem(save, uid, s)) changed(); });
      },
    });
  }
  return actions;
}

/** 칸 고르기 상태 (C.772, GDD 9-3): 가방 장비 탭이 떠 있으면 화면을 어둡게 덮고 고를 수 있는 칸(slots)만 위로 올려 반짝인다.
 *  칸을 누르면(기기 ▲▼·✓ 도) onPick, 덮개·다른 곳·뒤로(◀·Esc) = 취소. 장비 탭이 없는 화면(다른 목록에서 연 상세 창)은 칸 목록 창으로 고른다 */
export function pickGearSlot(faction: FactionConfig, save: SaveData, slots: readonly GearSlot[], onPick: (s: GearSlot) => void): void {
  const g = save.shared.gear;
  const label = (s: GearSlot) => {
    const cur = g.equipped[s] ? findGear(g, g.equipped[s]!) : undefined;
    return `${gearSlotName(s, faction)} · ${cur ? gearName(cur, faction) : '비어 있음'}`;
  };
  const doll = document.querySelector<HTMLElement>('.bha-equip-page .bha-eqdoll');
  const page = doll?.closest<HTMLElement>('.bha-equip-page') ?? null;
  const targets = doll ? slots.map((s) => doll.querySelector<HTMLButtonElement>(`.bha-eqslot[data-slot="${s}"]`)) : [];
  if (!doll || !page || targets.some((t) => !t)) {
    pickDialog({ title: '착용할 칸 고르기', body: '', options: slots.map((s) => ({ key: s, label: label(s), onPick: () => onPick(s) })) });
    return;
  }
  const veil = h('div', 'bha-slotpick');
  veil.dataset.slotPick = '';
  veil.append(h('b', 'bha-slotpick__hint', '착용할 칸을 고르세요'));
  let done = false;
  const end = () => {
    if (done) return;
    done = true;
    unreg();
    veil.remove();
    page.classList.remove('is-slotpick');
    for (const t of targets) { t!.classList.remove('is-pickable'); t!.removeAttribute('data-pick'); }
    page.removeEventListener('click', onClick, true);
    page.removeEventListener('pointerdown', onDown, true);
    window.removeEventListener('keydown', onKey, true);
  };
  const onDown = (e: Event) => { if (!(e.target as Element).closest('.bha-eqslot.is-pickable')) e.stopPropagation(); }; // 끌기 시작 막기
  const onClick = (e: Event) => {
    e.stopPropagation();
    e.preventDefault();
    const t = (e.target as Element).closest<HTMLElement>('.bha-eqslot.is-pickable');
    end();
    if (t?.dataset.slot) onPick(t.dataset.slot as GearSlot);
  };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); end(); } };
  page.classList.add('is-slotpick');
  for (const t of targets) { t!.classList.add('is-pickable'); t!.dataset.pick = ''; }
  page.append(veil);
  page.addEventListener('click', onClick, true);
  page.addEventListener('pointerdown', onDown, true);
  window.addEventListener('keydown', onKey, true);
  // 기기 선택 버튼: 고를 칸들의 세로줄을 레이어로 등록(▲▼ = 칸 사이, ✓ = 누름, ◀ = 취소)
  const col = targets[0]!.parentElement!;
  const unreg = registerLayer(col, end);
  targets[0]!.focus({ preventScroll: true });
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
    `능력치: ${gearStatText(it, faction, undefined, currentStats(save.evolution, save.factionId, statBonusOf(save).total))}`,
    ...(!canPlus ? [] : cost === null ? ['최대 강화'] : [`강화 +${it.plus + 1}: ${gearStatText(it, faction, it.plus + 1)} (실패 없음, 모든 옵션 +${Math.round(GX.plusStep * 100)}%p)`]),
  ];
  if (!slot) {
    for (const s of slotsForKind(it.kind)) {
      const cur = g.equipped[s] ? findGear(g, g.equipped[s]!) : undefined;
      const cmp = compareLines(it, cur, faction);
      lines.push(`비교 (${gearSlotName(s, faction)}${cur ? ` · ${gearName(cur, faction)}` : ' · 비어 있음'}): ${cmp.length ? cmp.join(' · ') : '같음'}`);
    }
  }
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
    have: `골드 ${numText(save.shared.tradeCoins)} · 장비 ${numText(g.items.length)}/${numText(GX.cap)}`, lock: locked, actions, instant,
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
  const battleBtn = h('button', `bha-eqslot bha-eqslot--battle${bid ? '' : ' is-empty'}${bid && bn === 0 ? ' is-dim' : ''}`);
  battleBtn.type = 'button';
  battleBtn.dataset.slot = 'battle';
  battleBtn.dataset.drag = 'slot';
  // 칸 글자는 짧게 '소모품'(GDD 189장 엑셀 15 — 60 폭 칸에서 '전투 소…' 말줄임). 창 머리·aria·안내는 종족 설정 이름 그대로
  battleBtn.append(bid ? artIcon(itemArtKey(bid), 'i-heal') : icon('i-heal'), h('span', 'bha-eqslot__name', bid ? shownName(consumableName(bid)) : '소모품'));
  if (bid) battleBtn.append(h('b', 'bha-eqslot__plus', `×${bn}`));
  battleBtn.setAttribute('aria-label', `${slotName}: ${bid ? `${consumableName(bid)} ${bn}개` : '비어 있음'}`);
  // 빈 칸을 누르면 고르기 창 (GDD 193장 6). 전투 소모품 카드는 가방 '소모품' 탭 한 곳에만 있다 (193장 9 — 이 탭의 '전투 소모품' 분류는 뺐다)
  // 전투 소모품 칸은 2단계부터 (GDD 10-2, C.518 — 옛 3단계) — 잠기면 자물쇠, 누르면 언제 열리는지
  const battleOpen = gateOpen(save, 'battleItem');
  if (!battleOpen) {
    battleBtn.classList.add('is-locked');
    battleBtn.replaceChildren(icon('i-lock'), h('span', 'bha-eqslot__name', '소모품'));
    battleBtn.setAttribute('aria-label', `${slotName}: 잠김`);
    battleBtn.dataset.drag = '';
  }
  battleBtn.onclick = () => {
    if (!battleOpen) return showToast({ eyebrow: slotName, title: '잠겨 있습니다', meta: gateHint(faction, 'battleItem') }, 0, 2400);
    // 넣었든 비었든 고르기 창 (C.772, 사용자 2026-12-09 장비 칸 누르면 상세 창 대신 그 칸 고르기) — 상세는 가방 '소모품' 탭 카드에서
    pickBattleItem(faction, save, changedAt('slot:battle'));
  };
  return battleBtn;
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

  // ── 왼쪽: 착용 칸 · 외형 · 이름 · 능력치 ──
  // 장신구 3칸은 해방 클리어 후 (GDD 241-0 수정) — 잠긴 칸은 자물쇠, 누르면 언제 열리는지
  const accOpen = gateOpen(save, 'accessory');
  const slotBtn = (s: GearSlot): HTMLButtonElement => {
    const it = g.equipped[s] ? findGear(g, g.equipped[s]!) : undefined;
    if (!accOpen && GEAR_SLOT_KIND[s] === 'accessory' && !it) {
      const lb = h('button', 'bha-eqslot is-empty is-locked');
      lb.type = 'button';
      lb.dataset.slot = s;
      lb.append(icon('i-lock'), h('span', 'bha-eqslot__name', gearSlotName(s, faction)));
      lb.setAttribute('aria-label', `${gearSlotName(s, faction)}: 잠김`);
      lb.onclick = () => showToast({ eyebrow: equipTitle(faction), title: '잠겨 있습니다', meta: gateHint(faction, 'accessory') }, 0, 2400);
      return lb;
    }
    const b = h('button', `bha-eqslot${it ? ` is-grade-${it.grade}` : ' is-empty'}`);
    b.type = 'button';
    b.dataset.slot = s;
    b.dataset.drag = 'slot';
    // 낀 장비 = 그 장비 그림 + 이름 (C.741, 사용자 2026-12-09 "착용해도 왼쪽 착용장비창 안바뀜"), 빈 칸 = 종류 아이콘 + 칸 이름
    b.append(it ? gearArt(it.kind, it.grade, it.legend, it.name, it.opt) : icon(GEAR_KIND_ICONS[GEAR_SLOT_KIND[s]]), h('span', 'bha-eqslot__name', it ? shownName(gearName(it, faction)) : gearSlotName(s, faction)));
    if (it?.plus) b.append(h('b', 'bha-eqslot__plus', `+${it.plus}`));
    b.setAttribute('aria-label', `${gearSlotName(s, faction)}: ${it ? gearName(it, faction) : '비어 있음'}`);
    b.title = it ? gearName(it, faction) : '비어 있음 — 오른쪽에서 골라 착용';
    // 끼고 있든 비었든 그 장비 분류 탭으로 (C.648, 사용자 2026-12-05 "옵션띄우지 말고, 내가 끼고있던 말던 그냥 그 장비탭으로 이동하게 해") — 옵션은 오른쪽 카드를 눌러 본다
    if (ui.slot === s && ui.tab === GEAR_SLOT_KIND[s]) b.classList.add('is-on'); // 누른 칸 = 선택 표시 (C.772)
    b.onclick = () => {
      ui.tab = GEAR_SLOT_KIND[s];
      ui.slot = s;
      redraw(`slot:${s}`);
    };
    return b;
  };
  const battleBtn = battleSlotButton(faction, save, changedAt);
  // 펫 칸 (GDD 241-D 3): 데리고 다니는 펫. 첫 환생 전에는 잠김 — 누르면 언제 열리는지 (241-0)
  const petOpen = gateOpen(save, 'pet');
  const pid = save.shared.pets.active;
  const petBtn = h('button', `bha-eqslot bha-eqslot--pet${pid ? '' : ' is-empty'}${petOpen ? '' : ' is-locked'}`);
  petBtn.type = 'button';
  petBtn.dataset.slot = 'pet';
  petBtn.dataset.drag = 'slot';
  petBtn.append(petOpen ? (pid ? petCardArt(pid, faction) : icon('i-care-pet')) : icon('i-lock'), h('span', 'bha-eqslot__name', pid ? shownName(petName(pid, faction)) : '펫'));
  petBtn.setAttribute('aria-label', `펫: ${!petOpen ? '잠김' : pid ? petName(pid, faction) : '비어 있음'}`);
  if (ui.slot === 'pet' && ui.tab === 'pet') petBtn.classList.add('is-on');
  petBtn.onclick = () => {
    if (!petOpen) return showToast({ eyebrow: '펫', title: '잠겨 있습니다', meta: gateHint(faction, 'pet') }, 0, 2400);
    ui.tab = 'pet'; // 장비 칸과 같이 늘 장비 탭 안 펫 분류로 (C.648 · C.799 복원 — 사용자 2026-12-10 "장비창에서 펫을 누르면 펫탭으로 가면 안되지. 장비창에서 펫 자체는 기존으로 유지해야지.")
    ui.slot = 'pet';
    redraw('slot:pet');
  };
  // 2번째 펫 칸 (GDD 8-7 1차 추성 펫 칸 +1, C.506): 진화체에 칸이 있을 때만 보인다
  const pet2Btn = petOpen && petSlotsOf(save) >= 2 ? (() => {
    const pid2 = save.shared.pets.active2;
    const b = h('button', `bha-eqslot bha-eqslot--pet${pid2 ? '' : ' is-empty'}`);
    b.type = 'button';
    b.dataset.slot = 'pet2';
    b.dataset.drag = 'slot';
    b.append(pid2 ? petCardArt(pid2, faction) : icon('i-care-pet'), h('span', 'bha-eqslot__name', pid2 ? shownName(petName(pid2, faction)) : '펫 2'));
    b.setAttribute('aria-label', `펫 2: ${pid2 ? petName(pid2, faction) : '비어 있음'}`);
    if (ui.slot === 'pet2' && ui.tab === 'pet') b.classList.add('is-on');
    b.onclick = () => {
      ui.tab = 'pet';
      ui.slot = 'pet2';
      redraw('slot:pet2');
    };
    return b;
  })() : null;
  const colL = h('div', 'bha-eqcol');
  // 3 + 3 (GDD 9-1 v6.384): 왼쪽 세로 = 방어구·소모품·펫(펫 2) / 오른쪽 세로 = 장신구 1·2·3 — 무기 칸 없음(가방 '무기' 탭), 신발 삭제
  colL.append(...(['armor'] as GearSlot[]).map(slotBtn), battleBtn, petBtn, ...(pet2Btn ? [pet2Btn] : []));
  const colR = h('div', 'bha-eqcol');
  colR.append(...(['acc1', 'acc2', 'acc3'] as GearSlot[]).map(slotBtn));
  const figure = h('div', 'bha-eqfigure');
  const art = roomCharArt(roomOf(faction), faction.id, artTierIndexOf(save), artSkinOf(save));
  if (art.src) {
    const img = h('img', 'bha-eqfigure__img');
    img.src = art.src;
    img.alt = '';
    img.draggable = false;
    const frame = h('span', 'bha-eqfigure__art'); // C.677: 남는 높이만큼 칸 — 그림은 투명 여백 빼고 칸을 채운다 (pixelFit)
    frame.append(img);
    figure.append(frame);
    pixelFit(frame);
  } else figure.append(icon('i-nest'));
  const who = h('div', 'bha-eqfigure__who');
  const own = noEvolutionLabel(save); // 초월자 = 초월자 이름 · '초월자' (진화 단계·진화체 없음 — 사용자 2026-11-15, GDD 12-4)
  if (own) who.append(h('b', '', own.name), h('small', '', own.kind));
  else who.append(h('b', '', shownName(formDisplayName(save.evolution, faction.id))), tierLine(save.evolution.tierIndex, faction));
  figure.append(who);
  const doll = h('div', 'bha-eqdoll');
  doll.append(colL, figure, colR);

  // 능력치 줄은 리디자인 v2(PROMPT 6절 S14)에서 뺐다 — 캐릭터 아래는 이름·단계만, 수치·비교 ▲▼ 는 칸·카드를 누른 상세 창(openGear 비교 줄)에서 본다

  // ── 오른쪽: 탭 · 바둑판 · 아래 줄 ──
  const kindTabs: EquipTab[] = ['all', ...GEAR_ITEM_KINDS, 'pet']; // 무기 탭 없음 — 무기는 아이템이 아님 (C.583)
  if (!kindTabs.includes(ui.tab)) ui.tab = 'all';
  const tabName = (t: EquipTab) => (t === 'all' ? '전체' : t === 'pet' ? '펫' : gearKindName(t, faction));
  const petIds = Object.keys(save.shared.pets.owned).filter((id) => faction.pets.includes(id)); // 이 종족 펫 목록 안에서만 (C.569)
  const countOf = (t: EquipTab) => (t === 'all' ? g.items.length : t === 'pet' ? petIds.length : g.items.filter((i) => i.kind === t).length);
  const tabs = categoryTabs(kindTabs.map((t) => ({ id: t, label: tabName(t), count: countOf(t) })), ui.tab, (id) => {
    ui.tab = id as EquipTab;
    ui.slot = null;
    redraw(null);
  }, '장비 분류');
  enableDragScroll(tabs, hd.signal); // 탭은 좁히지 않고 가로로 끌어 본다 (GDD 241-D 3)
  requestAnimationFrame(() => { // 넘친 쪽 화살표 + 고른 탭이 보이게 (GDD 243장 4)
    if (!tabs.isConnected || !tabs.parentElement) return;
    scrollArrows(tabs, tabs.parentElement, 'x');
    const on = tabs.querySelector<HTMLElement>('.is-on');
    if (on) revealInRow(tabs, on);
  });
  // 펫 탭 (GDD 241-D 3 — 가방 위 '펫' 탭을 이리로): 가진 펫 카드, 누르면 데리고 가기/두고 가기. 첫 환생 전에는 잠김 한 줄
  const petCards = ui.tab !== 'pet' || !petOpen ? [] : inventoryOf(save, faction).filter((e) => e.category === 'pet').map((e) => ({ key: e.id, make: () => {
    const on = petSlotOf(save, e.id) !== 0;
    const card = itemCard({
      // 카드에는 이름만 — 효과·친밀도는 눌러서 여는 상세 창에서 (GDD 9-3 v6.297, 사용자 2026-12-01 "이름 밑에 효과 띄우지 말고, 눌러야 세부 스텟 나오게")
      id: e.id, name: e.name, art: petCardArt(e.id, faction),
      badge: on ? '동행 중' : undefined, state: on ? 'worn' : undefined,
      onClick: () => openPet(faction, save, e.id, changedAt(`item:${e.id}`)),
    });
    card.dataset.drag = 'pet';
    return card;
  } }));
  const gearCards = ui.tab === 'pet' ? petCards : sortGear(ui.tab === 'all' ? g.items : g.items.filter((i) => i.kind === ui.tab), ui.sort, isWorn).map((it) => ({ key: it.uid, make: () => {
    const worn = equippedSlotOf(g, it.uid);
    const card = itemCard({
      id: it.uid, name: gearName(it, faction), art: gearArt(it.kind, it.grade, it.legend, it.name, it.opt), grade: it.grade,
      badge: worn ? (slotsForKind(it.kind).length > 1 ? `${slotsForKind(it.kind).indexOf(worn) + 1}번 착용` : '착용') : undefined, // C.741: 장신구 = 'n번 착용'
      state: worn ? 'worn' : undefined,
      onClick: () => openGear(faction, save, it.uid, changedAt(`item:${it.uid}`)),
    });
    card.dataset.drag = 'gear';
    return card;
  } }));
  const empty = ui.tab === 'pet'
    ? (petOpen ? '아직 펫이 없습니다. 모험 바퀴 끝 보상·우라하라에게서 얻습니다.' : gateHint(faction, 'pet'))
    : '비어 있음'; // 얻는 곳 안내 문구는 뺐다 (C.648, 사용자 2026-12-05 "이런 설명 없애")
  const cardsOf = lazyGrid(gearCards, empty); // 장비 1,000칸 = 보이는 카드만 그린다 (GDD 9-1)
  const grid = cardsOf.grid;
  grid.classList.add('bha-itemgrid--equip');

  const locked = save.activeExpedition != null;
  const sortBtn = button({ label: SORT_NAMES[ui.sort], icon: 'i-swap', size: 'small', onClick: () => {
    const order: SortMode[] = ['grade', 'kind', 'plus'];
    ui.sort = order[(order.indexOf(ui.sort) + 1) % order.length]!;
    redraw('act:sort');
  } });
  sortBtn.dataset.act = 'sort';
  const LOCKED = '모험 중에는 장비를 바꿀 수 없습니다';
  /** 못 쓰는 아래 줄 버튼 = 흐리게 자리 유지, 누르면 이유 한 줄 (C.291, PROMPT 5절 4) */
  const why = (b: HTMLButtonElement, reason: string | null): void => {
    if (!reason) return;
    b.classList.add('is-disabled');
    b.setAttribute('aria-disabled', 'true');
    b.onclick = () => showToast({ eyebrow: equipTitle(faction), title: b.textContent ?? '', meta: reason }, 0, 2000);
  };
  const autoBtn = button({ label: '자동 착용', icon: 'i-check', size: 'small', variant: 'primary', onClick: () => {
    confirmDialog({
      title: '자동 착용', body: `빈 칸에는 가장 센 장비를, 장착한 칸은 더 센 것이 있을 때만 바꿉니다. ${slotName} 칸이 비었으면 가진 회복 물건을 넣습니다.`, yes: '자동 착용', no: '아니요',
      onYes: () => {
        const n = autoEquipGear(save);
        // 바꾼 칸 알림은 뺐다 (GDD 233장 5) — 능력치 줄에 반영된다. 바꿀 게 없을 때 이유만 남긴다 (233장 6)
        if (n > 0) changedAt('act:auto')();
        else showToast({ eyebrow: equipTitle(faction), title: '바꿀 것이 없습니다', meta: '빈 칸이 없고 더 센 장비도 없습니다' }, 0, 2400);
      },
    });
  } });
  autoBtn.dataset.act = 'auto';
  why(autoBtn, locked ? LOCKED : null);
  // [일괄 판매] 버튼 삭제 (C.773, 사용자 2026-12-09 "판매는 상점에서만") — 일괄 판매는 상점 [판매] 탭에만 (GDD 5-7 · sell.ts)
  // 아래 고정 줄 (v2 .bha-dock, PROMPT 6절 S14): 가방 화면 맨 아래 두 열에 걸쳐 놓는다 (chestView)
  const foot = h('div', 'bha-eqfoot');
  const count = h('span', 'bha-chip bha-eqfoot__count');
  const countNum = h('span', 'bha-num');
  countNum.append(h('span', 'bha-num', numText(g.items.length)), `/${numText(GX.cap)}`);
  count.append(countNum);
  count.setAttribute('aria-label', `장비 ${numText(g.items.length)}/${numText(GX.cap)}`);
  foot.append(count, sortBtn, autoBtn);

  const right = h('div', 'bha-eqright');
  right.append(tabs, grid);
  const left = h('div', 'bha-eqleft');
  left.append(doll);
  if (locked) left.append(h('p', 'bha-eqnote', '모험 중에는 장비를 바꿀 수 없습니다.'));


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
      } else if (src.kind === 'battle' && to === 'battle' && gateOpen(save, 'battleItem')) ok = setBattleItem(save, src.id);
      else if (src.kind === 'slot' && target?.classList.contains('bha-eqright')) {
        if (src.id === 'battle') ok = setBattleItem(save, null);
        else if (src.id === 'pet') ok = choosePet(save, null);
        else if (src.id === 'pet2') ok = choosePet2(save, null);
        else {
          const uid = g.equipped[src.id as GearSlot];
          ok = !!uid && unequipGearItem(save, uid);
        }
      }
      if (ok) changedAt(to ? `slot:${to}` : src.kind === 'slot' ? `slot:${src.id}` : `item:${src.id}`)();
    },
  });
  wire(left);
  wire(right);

  // 좌우 키 (GDD 108장 5번): 왼쪽 칸 ↔ 오른쪽 바둑판, 장비 분류 탭 위에서는 옆 탭(가방 탭 줄은 가방 화면이 맡는다). 기기 선택(▲▼)을 그 항목까지 옮긴다
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    if (document.querySelector('.bha-itemdialog, .bha-confirm')) return;
    const cur = hd.scope().querySelector<HTMLElement>('.bha-sel');
    if (!cur || !(left.contains(cur) || right.contains(cur))) return;
    const dir = e.key === 'ArrowRight' ? 1 : -1;
    let target: HTMLElement | null = null;
    if (cur.matches('[role="tab"]')) {
      const all = [...tabs.querySelectorAll<HTMLElement>('[role="tab"]')];
      const next = all[(all.indexOf(cur) + dir + all.length) % all.length];
      next?.click();
      e.preventDefault();
      return;
    }
    const slots = [...doll.querySelectorAll<HTMLElement>('.bha-eqslot')];
    const nL = colL.querySelectorAll('.bha-eqslot').length; // 왼쪽 세로줄 칸 수 (방어구·소모품·펫(·펫 2))
    const cards = [...grid.querySelectorAll<HTMLElement>('.bha-itemcard')];
    if (slots.includes(cur)) {
      // 왼쪽 세로줄 → 오른쪽 세로줄 → 바둑판
      const i = slots.indexOf(cur);
      if (dir > 0) target = i < nL ? slots[Math.min(slots.length - 1, i + nL)]! : cards[0] ?? tabs.querySelector<HTMLElement>('[aria-selected="true"]');
      else target = i >= nL ? slots[Math.min(nL - 1, i - nL)]! : null;
    } else if (cards.includes(cur) || right.contains(cur)) {
      if (dir < 0) {
        const cols = Math.max(1, Math.round(grid.clientWidth / Math.max(1, cards[0]?.offsetWidth ?? 1)));
        const i = cards.indexOf(cur);
        target = i >= 0 && i % cols !== 0 ? cards[i - 1]! : slots[nL] ?? null;
      } else {
        const i = cards.indexOf(cur);
        target = i >= 0 && i + 1 < cards.length ? cards[i + 1]! : null;
      }
    }
    if (!target) return;
    e.preventDefault();
    const fwd = !!(cur.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING);
    for (let n = 0; n < 300 && !target.classList.contains('bha-sel'); n++) dev.move(fwd ? 1 : -1);
  };
  window.addEventListener('keydown', onKey, { signal: hd.signal });

  const restore = () => {
    const key = ui.focus;
    ui.focus = null;
    if (!key) return;
    const [kind, id] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
    const at = kind === 'slot' ? doll.querySelector<HTMLElement>(`.bha-eqslot[data-slot="${id}"]`)
      : kind === 'act' ? foot.querySelector<HTMLElement>(`[data-act="${id}"]`)
      : cardsOf.reveal(id);
    // 기기 선택은 새 화면에서 키보드 초점이 있는 항목을 고른다 (device.ts refresh)
    at?.focus({ preventScroll: true });
  };
  return { left, right, foot, restore };
}
