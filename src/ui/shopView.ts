// 상점 (GDD 25-9, S-16 C.60): 시장 안 상점 4곳(GDD 150장 1·2, C.227 — 소모품·장비·스킨·특성, 이름은 종족 설정 market.props). 각 상점은 자기 탭만. 머리 = 가진 골드·영옥 + [골드]/[영옥] 탭. 줄마다 이름·효과 한 줄·가격·[사기]
// (모자라면 잠김 + "골드 n 부족"). 영옥 품목과 배치 칸만 확인 창 1번, 나머지는 바로 산다. C.140 (GDD 86장 4번): 산 꾸밈·스킨은 보관함에서 착용(여기선 "보유").
// 우라하라(GDD 85장 5번)은 장터의 따로 된 창(mode 'wanderer', C.201 GDD 127장 2) — 같은 카드 모양, 티어는 숨김(품목 등급만).
// 판정·구매·착용은 src/shop.ts, 화면은 그 결과만 그린다 (종족 분기 없음 — 이름은 종족 설정·데이터).
import { itemFlavor } from '../itemDescs';
import { featureLockScreen } from './bha/lockScreen';
import { fixParticles } from '../engine/josa';
import { withBaseItemNames } from '../data/factions';
import { detachEffectText, getDetachTrait } from '../engine/traitShop';
import { equipInventoryItem, evItemBrief, gearKindName, petNoticeOf, unequipInventoryItem } from '../inventory';
import { engraveEffectText } from '../weapon';
import { blueprintGearKind, parseBlueprint } from '../engine/blueprint';
import { pickDialog } from './pickDialog';
import { SHOP_KIND_TABS, type ShopKind, type ShopTabId, CATEGORIES, getCosmetic, getGoldItem, cosmeticToken, itemCategoryOf, ITEM_CATEGORY_NAMES, SKIN_SUBTABS, SHOP_DECO_SUBTABS, JADE_ITEM_PREFIX, SKIN_SUB_EMPTY, skinListed, skinSubOf, type SkinSubTab, keyringShapeOf, type CosmeticCategory, type ItemCategory, type MedicineCure } from '../data/shop';
import { JADE_NAME, TRADE_CURRENCY_NAME } from '../data/economy';
import { marketOf, type FactionConfig, type FoodId, type MarketSpot } from '../engine/faction';
import type { SaveData } from '../game';
import { artTierIndexOf } from '../game';
import { buyTraitItem, wandererFixedGear, equipTrait, traitToggleLock, unequipTrait, buyShopItem, buyWandererItem, goldGate, goldRows, healDaily, consumableGroupOf, shopDailyLeft, SOLD_OUT_TODAY, jadeRows, jadeItemOf, jadeItemRows, medicineText, wandererEngraveId, wandererRows, type BuyResult, type ShopRow } from '../shop';
import { gateOpen } from '../unlockGate';
import { GACHA_KINDS, BATTLE_ITEMS_NAME, MEDICINE_NAME, foodBlurb, getWandererItem } from '../data/shop';
import { GEAR_KIND_ICONS } from '../data/gear';
import { gearIconId } from './equipView';
import blurbsJson from '../data/shop/blurbs.json';
import { button, h, icon } from './bha/dom';
import { charArt } from '../data/art/manifest';
import { categoryTabs, iconArt, imageArt, itemCard, itemDialog, itemGrid, moreHint, swatchArt } from './bha/itemUi';
import { consumableArt, foodArt } from './bha/lootGrid';
import { itemArtSrc } from './bha/itemArt';
import { deviceCards, deviceEntries } from './bha/deviceCards';
import type { Device } from './bha/device';
import { lcdHead, lcdPage } from './bha/lcdpage';
import { showToast } from './bha/nest';
import { confirmDialog } from './confirmDialog';
import { drawGacha, gachaConfirmText, gachaDrawState, GACHA_DRAW_COUNTS } from '../gachaDraw';
import { rewardGrid, type RewardItem } from './bha/rewardGrid';
import { rewardItemOf } from './rewardItems';
import { showGuide, tileDrawCard } from './guideView';
import { markGuideDone } from '../engine/tutorial';
import { BULK_SELL_GRADES, SELL_GROUPS, SELL_GROUP_NAMES, bulkGradeKeys, bulkPickable, bulkSellSummary, sellBulk, sellEntry, sellNeedsConfirm, sellRows, type SellEntry, type SellGroup } from '../sell';
import { GEAR_GRADE_NAMES } from '../data/gear';

/** 상점 탭: 아이템 분류 + 약(GDD 102-4: '음식' 옆 칸, 보관함에서는 소모품) + 특성(GDD 150장 3) + 우라하라 */
export type ShopTab = ShopTabId | 'wanderer' | 'sell'; // 'sell' = 팔기 탭 (GDD 236장 1, 모든 상점·우라하라)
/** 상점 → 시장 자리 (이름 = 종족 설정 market.props, GDD 150장 2) */
export const SHOP_SPOT: Record<ShopKind, MarketSpot> = { consumable: 'shop', gear: 'gearShop', skin: 'skinShop', trait: 'traitShop' };
/** 상점 이름 (종족 설정) */
export const shopName = (faction: Pick<FactionConfig, 'market'>, kind: ShopKind): string => marketOf(faction).props[SHOP_SPOT[kind]];
/** 색 견본이 참조하는 토큰 부분 (나머지는 토큰 하나) */
const SWATCH_PART: Partial<Record<CosmeticCategory, string>> = { bar: 'line', shell: 'body', cut: 'line', room: 'line' };
/** 상점마다 마지막으로 본 탭 (다시 열면 그 탭) */
const shopUi: { tab: ShopTab; last: Partial<Record<ShopKind, ShopTabId>>; skinSub: SkinSubTab; sellGroup: SellGroup; bulk: BulkSell | null } = { tab: 'food', last: {}, skinSub: 'character', sellGroup: 'all', bulk: null };
/** 일괄 판매 모드 (GDD 5-7, C.773): 켠 등급 · 고른 키. 처음엔 둘 다 비었다 */
interface BulkSell { grades: Set<string>; picked: Set<string> }
/** 화폐 아이콘 (PROMPT 4절: 골드 coin · 영옥 gem) */
const CUR_ICON: Record<ShopRow['currency'], string> = { gold: 'v2-coin', jade: 'v2-gem' };
/** 상점 탭 아이콘 (PROMPT 4절·S04 시안: 음식 food · 약 potion · 전투 소모품 sword · 타일 tile · 기타 box …) */
const TAB_ICON: Partial<Record<ShopTabId, string>> = { food: 'v2-food', medicine: 'v2-potion', consumable: 'v2-sword', tile: 'v2-tile', etc: 'v2-box', equipment: 'v2-equip', accessory: 'v2-ring', skin: 'v2-shirt', deco: 'v2-spark', jadeItem: 'v2-box', trait: 'v2-spark', gacha: 'v2-spark' };
/** 쌓아 사는 골드 품목 (수량 고르기): 나머지는 한 번에 하나 */
const STACKABLE = new Set(['food', 'calm', 'wake', 'medicine', 'battle', 'trainingTicket', 'sortie', 'specialTicket', 'evReset']);
/** 한 번에 살 수 있는 최대 수량 (화면 상한) */
const QTY_CAP = 99;
/** 약 아이콘 (GDD 102-4, 있는 아이콘 재사용): 구급상자 = 회복 · 링거 = 배부름 · 에너지 드링크 = 컨디션 */
const MEDICINE_ICONS: Record<MedicineCure, string> = { collapsed: 'i-heal', weak: 'i-hunger', tired: 'i-cond' };
/** 이 줄이 약 칸인가: 약 3종(GDD 102-4) + 체력 회복 물건 4종(GDD 145장 4 — 하루 판매 수) */
/** 특성 상점 품목인가 (trait-<id>, GDD 150장 3) */
const isTrait = (id: string): boolean => id.startsWith('trait-');
/** 품목이 놓이는 상점 탭 (GDD 159장 36): 소모품 분류는 약('medicine') · 전투 소모품('consumable') · 기타로 나눈다 — 가방 '소모품' 탭과 같은 구분 */
const shopTabOf = (id: string): ShopTabId => {
  if (id.startsWith(JADE_ITEM_PREFIX)) return 'jadeItem'; // 영옥 상점 [소모품] (코딩393)
  const cos = getCosmetic(id);
  if (cos) return skinSubOf(cos.category) === 'character' ? 'skin' : 'deco'; // 영옥 상점 [스킨] = 캐릭터 스킨 · [꾸밈] = 그 밖 꾸밈 (코딩393)
  const gk = getGoldItem(id)?.kind;
  if (gk && GACHA_KINDS.includes(gk)) return 'gacha'; // 뽑기 품목 = 가챠 상점 (C.662)
  const cat = itemCategoryOf(id) ?? 'etc';
  if (cat === 'equipment' && getGoldItem(id)?.gearKind === 'accessory') return 'accessory'; // 장비 상점 [장신구] 탭 (C.663)
  if (cat !== 'consumable') return cat;
  const g = consumableGroupOf(id);
  return g === 'medicine' ? 'medicine' : g === 'battle' || g === 'sortie' ? 'consumable' : 'etc'; // 출정품은 전투 소모품 탭 (241-D 5)
};

export interface ShopHandlers {
  /** 구매·착용을 저장한다 */
  persist: () => void;
  /** 착용이 바뀌었을 때 (옛 호출 호환 — C.140 부터 착용은 보관함) */
  onWear?: () => void;
  /** 'wanderer' = 장터의 우라하라 창 (GDD 127장 2, C.201): 우라하라 품목만, 탭 없음. 없으면 보통 상점(우라하라 탭은 장터로 옮겨 없음) */
  mode?: 'wanderer';
  /** 어느 상점 (GDD 150장 1). 없으면 소모품 상점 */
  kind?: ShopKind;
}

/** 확인 창 문구 (영옥 품목·덱 칸) */
export function shopConfirmText(row: Pick<ShopRow, 'name' | 'price' | 'currency' | 'effect' | 'category'>): { title: string; body: string } {
  const cur = row.currency === 'gold' ? TRADE_CURRENCY_NAME : JADE_NAME;
  const where = row.category ? CATEGORIES.find((c) => c.id === row.category) : undefined;
  return {
    title: `${row.name} — ${cur} ${row.price}`,
    body: where ? `${where.name} · 보이는 곳: ${where.where}. 산 꾸밈은 두 트랙이 같이 가지고, 입는 것은 트랙마다 따로입니다.` : `${row.effect}. 되돌릴 수 없습니다.`,
  };
}

/** 산 뒤 토스트 한 줄 */
export function boughtText(row: Pick<ShopRow, 'name'>, r: BuyResult & { ok: true }): { eyebrow: string; title: string; meta: string } {
  const cur = r.currency === 'gold' ? TRADE_CURRENCY_NAME : JADE_NAME;
  return { eyebrow: `상점 — ${cur} −${r.price}`, title: row.name, meta: r.detail };
}

type ByFaction = Record<string, string>;
const BLURBS = blurbsJson as { gearGrade: Record<string, string>; gearNoun: Record<string, ByFaction>; wandererGear: ByFaction; kind: Record<string, ByFaction> };
const pickByRaw = (m: ByFaction | undefined, factionId: string): string => m?.[factionId] ?? m?.['*'] ?? '';

/** 상점 목록 칸 한 줄 (GDD 158장 8, provisional 데이터 blurbs.json): 장비 = "평범한 칼자루"(등급 말 + 종류 이름), 그 밖 = 품목 종류별 짧은 글.
 *  수치(효과·능력치)는 목록에 쓰지 않고 칸을 눌러 뜨는 상세 창에서 본다. 꾸밈은 분류 이름 */
export function shopBlurb(row: Pick<ShopRow, 'id'> & { grade?: string }, kitFaction: Pick<FactionConfig, 'id' | 'fullnessName'> & Partial<Pick<FactionConfig, 'riskGaugeName'>>): string {
  const faction = withBaseItemNames(kitFaction); // 품목 설명 = 종족 기본 이름 (C.651 — 초월체가 덮어쓴 게이지 이름 안 씀)
  const factionId = faction.id;
  // 종류 한 줄의 {fullness}·{risk} = 종족 설정 이름 (C.620 — 감성 문구 대신 하는 일, GDD 14-6)
  const pickBy = (m: ByFaction | undefined, id: string): string => fixParticles(pickByRaw(m, id).replaceAll('{fullness}', faction.fullnessName).replaceAll('{risk}', faction.riskGaugeName ?? '리스크'));
  // 특성 상점 = 효과 요약 한 줄 (GDD 176장 19: 4장이 다 '끼우는 특성'이라 구분이 안 됐다 — 158장 8 '목록엔 수치 없음'의 예외)
  if (isTrait(row.id)) {
    const dt = getDetachTrait(row.id.slice('trait-'.length));
    return dt ? detachEffectText(dt) : pickBy(BLURBS.kind.trait, factionId);
  }
  const jade = jadeItemOf(row.id); // 영옥 [소모품] (코딩393): 초기화권 = 짧은 효과, 그 밖 = 그 물건 한 줄
  if (jade) return jade.item.kind === 'evReset' ? evItemBrief(jade.item.id, faction) : ''; // 입장권·수련권 = 이름만(설명 줄 없음 — 마스터AV 검수 C.685)
  const gold = getGoldItem(row.id);
  if (gold?.kind === 'gear') return `${gold.gearKind === 'accessory' ? '일반' : BLURBS.gearGrade.normal} ${pickBy(BLURBS.gearNoun[gold.gearKind!], factionId)}`; // 장신구 = 일반·영웅·전설 (C.657)
  // 음식은 종류마다 하는 일, 체력 회복 물건은 약 (GDD 159장 36·37)
  if (gold?.kind === 'food' && gold.food) return foodBlurb(gold.food, faction);
  if (gold?.kind === 'medicine' && gold.cures) return medicineText(gold.cures); // 무슨 상태를 푸는지 (C.651 "상태이상(빈사)를 해제한다")
  if (gold) return pickBy(BLURBS.kind[healDaily(row.id) !== null ? 'heal' : gold.kind], factionId);
  const wi = getWandererItem(row.id);
  if (wi?.kind === 'medicine' && wi.item) return shopBlurb({ id: wi.item }, kitFaction); // 옛 상점 '약' 물건 = 그 물건의 한 줄 (C.664)
  if ((wi?.kind === 'evBook' || wi?.kind === 'evReset') && wi.item) return evItemBrief(wi.item, faction); // 정해진 책 = '힘 노력치 +10' (C.676) · 초기화권 = 짧은 효과 (코딩393)
  if (wi?.kind === 'engrave' && wi.effect) return engraveEffectText(wandererEngraveId(wi)!, factionId); // 정해진 각인석 = 효과 (C.676)
  if (wi?.kind === 'food' && wi.food) return foodBlurb(wi.food, faction);
  if (wi?.kind === 'gear') return `${BLURBS.gearGrade[wi.grade] ?? ''} ${pickBy(BLURBS.wandererGear, factionId)}`.trim();
  if (wi) return pickBy(BLURBS.kind[wi.kind], factionId);
  const cos = getCosmetic(row.id);
  return cos ? CATEGORIES.find((c) => c.id === cos.category)?.name ?? '' : '';
}

export function shopView(dev: Device, faction: FactionConfig, save: SaveData, hd: ShopHandlers): void {
  const root = dev.view;
  const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  let lastScroll = 0;
  const cur = (c: ShopRow['currency']): string => (c === 'gold' ? TRADE_CURRENCY_NAME : JADE_NAME);
  const only = hd.mode === 'wanderer';
  const kind: ShopKind = hd.kind ?? 'consumable';
  const kindTabs = SHOP_KIND_TABS[kind];
  shopUi.bulk = null; // 상점을 새로 열면 일괄 판매 모드 아님
  if (only) shopUi.tab = 'wanderer';
  else {
    const last = shopUi.last[kind];
    shopUi.tab = last && kindTabs.includes(last) ? last : kindTabs[0]!;
  }

  /** 한 번 산다 (구매 창 [가격] 버튼). 쌓는 품목은 n 번 되풀이해 막히면 거기까지 */
  const buy = (row: ShopRow, qty: number) => {
    const wanderer = shopUi.tab === 'wanderer';
    const one = () => (wanderer ? buyWandererItem(save, faction, row.id) : isTrait(row.id) ? buyTraitItem(save, row.id) : buyShopItem(save, faction, row.id));
    const go = () => {
      let bought = 0;
      let last: (BuyResult & { ok: true }) | null = null;
      let fail = '';
      const petLog0 = save.runLog.pets.length;
      for (let i = 0; i < qty; i++) {
        const r = one();
        if (!r.ok) { fail = r.reason; break; }
        bought++;
        last = r;
      }
      if (!last) {
        showToast({ eyebrow: '상점', title: '살 수 없습니다', meta: fail }, 0, 2600);
        return render();
      }
      hd.persist();
      render();
      // 타일 뽑기 (GDD 64장 2번): 카드 한 장 뒤집기 → 첫 뽑기면 안내 (한 번)
      if (last.id === 'tile-draw' && last.tile) {
        tileDrawCard(faction, last.tile, save.tiles.collection[last.tile] ?? 1, () => {
          if (save.help.guides['tile-draw'] === 'done') return;
          markGuideDone(save.help, 'tile-draw');
          hd.persist();
          showGuide(faction, 'tile-draw');
        });
      } else if (fail) showToast({ eyebrow: '상점', title: `${bought}개만 샀습니다`, meta: fail }, 0, 2600); // 구매 확인 알림은 뺐다 (GDD 233장 5) — 돈·보유 수는 화면에 바로 보이고, 다 못 산 이유만 남긴다
      // 펫 (GDD 90장): 상인 품목으로 얻은 펫은 이름이 보이게 한 줄 (펫 얻음 알림은 남긴다, 233장 7)
      save.runLog.pets.slice(petLog0).map((r) => petNoticeOf(r, faction)).forEach((n, i) => n && showToast(n, i + (fail ? 1 : 0), 4200));
    };
    if (row.confirm) {
      const t = shopConfirmText(row);
      confirmDialog({ title: t.title, body: t.body, yes: '사기', no: '아니요', onYes: go });
    } else go();
  };

  /** 이 품목을 최대 몇 개 살 수 있나: 세이브를 복사해 같은 구매 함수를 되풀이해 본다 (상한·돈·보관 가득이 모두 같은 규칙) */
  const maxQty = (row: ShopRow): number => {
    const gold = getGoldItem(row.id) ?? jadeItemOf(row.id)?.item; // 영옥 소모품도 여러 개 (코딩393)
    if (!gold || !STACKABLE.has(gold.kind) || shopUi.tab === 'wanderer') return 1;
    const sim = structuredClone(save);
    let n = 0;
    while (n < QTY_CAP && buyShopItem(sim, faction, row.id).ok) n++;
    return Math.max(1, n);
  };

  const artOf = (row: ShopRow, big = false): HTMLElement => {
    if (isTrait(row.id)) return iconArt('i-slot'); // 탈착 특성 (GDD 150장 3)
    const jade = jadeItemOf(row.id);
    if (jade) return artOf({ ...row, id: jade.item.id }, big); // 영옥 소모품 = 그 물건 그림 (코딩393)
    const cos = getCosmetic(row.id);
    if (cos?.category === 'skin') {
      const src = charArt(faction.id, artTierIndexOf(save), '', base, undefined, undefined, cos.look).src;
      return src ? imageArt(src) : iconArt('i-rare');
    }
    if (cos && cos.category !== 'device') {
      const color = cos.category === 'keyring' ? `var(--bha-cos-keyring-${keyringShapeOf(cos, faction)}-body)` : `var(${cosmeticToken(cos, SWATCH_PART[cos.category] ?? '')})`;
      return swatchArt(cos.category, color, cos.category === 'tint' ? `var(${cosmeticToken(cos)})` : undefined);
    }
    const gold = getGoldItem(row.id);
    // 장비 (GDD 91장): 기본 상점 = 그 종류 아이콘(노말), 우라하라 = 종류 무작위라 물음표 + 등급 색
    if (gold?.kind === 'gear') return gradeArt(iconArt(gearIconId(gold.gearKind!, 'normal')), 'normal');
    const wi = getWandererItem(row.id);
    if (wi?.kind === 'gear') { const fg = wandererFixedGear(wi); return gradeArt(iconArt(fg ? gearIconId(fg.kind, wi.grade, undefined, undefined, fg.opt) : 'i-unknown'), wi.grade); } // 정해진 장비 = 그 종류 아이콘 (C.687)
    if (wi?.kind === 'blueprint' && wi.item && parseBlueprint(wi.item)) return gradeArt(iconArt(GEAR_KIND_ICONS[blueprintGearKind(wi.item)]), wi.grade); // 설계도 = 그 장비 종류 아이콘 (C.681)
    if (wi?.kind === 'refine') return iconArt('v2-refine'); // 제련석 (C.681) — 그림 아이콘 (C.723)
    if (wi?.item && getGoldItem(wi.item)) return artOf({ ...row, id: wi.item }, big); // 옛 상점 물건(약·초기화권) = 그 물건 그림 (C.664)
    if (wi?.kind === 'evBook') return iconArt('i-dex'); // 노력치 책 (C.582)
    if (gold?.kind === 'food' && gold.food) return foodArt(gold.food); // 먹이 그림 (C.741)
    if (gold && itemArtSrc(row.id)) return consumableArt(row.id); // 소모품 그림 (C.762 — 회복 물건 등, public/art/item-<id>.png)
    const ic = !gold ? 'i-rare' : gold.kind === 'food' ? 'i-hunger' : gold.kind === 'calm' ? 'i-risk' : gold.kind === 'wake' ? 'i-cond' : gold.kind === 'medicine' ? MEDICINE_ICONS[gold.cures!] : healDaily(gold.id) !== null ? 'i-heal' : gold.kind === 'tileDraw' || gold.kind === 'rareTile' ? 'i-tile-combo' : gold.kind === 'deckSlot' ? 'i-deck' : gold.kind === 'specialTicket' ? 'i-title' : gold.id === 'trait-reset' ? 'i-slot' : gold.kind === 'evReset' ? 'i-return' : 'i-practice';
    void big;
    return iconArt(ic);
  };

  const openDetail = (row: ShopRow) => {
    const cos = getCosmetic(row.id);
    const price = row.price ?? 0;
    const max = row.canBuy ? maxQty(row) : 1;
    const close = itemDialog({
      heading: '상품 구매',
      name: row.name,
      // 상세 = 한 줄 설명 + 수치(효과·능력치) (GDD 158장 8)
      // 효과 줄이 있으면 그 줄 하나만 — 한 줄 설명과 같은 말 두 번 없음 (C.651 소모품 → C.676 모든 품목, 사용자 2026-12-07 "상세 창에 같은 말 두 번" 금지)
      desc: shopUi.tab === 'wanderer' ? row.effect : [...new Set([row.effect && !cos ? '' : shopBlurb(row, faction), [row.effect, cos && cos.category !== 'skin' ? `${CATEGORIES.find((c) => c.id === cos.category)?.where ?? ''}`.trim() : ''].filter(Boolean).join(' · ') || (cos?.category === 'skin' ? '입히면 모습이 바뀝니다. 사면 카드를 눌러 바로 착용합니다.' : '')])].filter(Boolean).join('\n'), // 한 줄 설명 = 효과 줄이면 한 번만 (약)
      // 그림 있는 상세 창 = 설명 문구 + 효과 줄마다 하나 (C.815 — '·' 로 잇지 않음). 꾸밈·스킨은 옛 글 그대로
      ...(!cos && row.effect ? { desc: '', flavor: itemFlavor(row.id), effects: row.effect.split(' · ').map((t) => t.trim()).filter(Boolean) } : {}),
      art: artOf(row, true),
      tag: cos?.category === 'skin' ? '미리보기' : undefined,
      have: shopUi.tab === 'wanderer' ? undefined : row.have ?? (row.owned ? '보유' : undefined), // 우라하라 상세 아래 등급 한 줄 뺌 (C.687 — 등급은 카드 색·배지)
      qty: { max },
      lock: row.owned ? '이미 가지고 있습니다' : row.lock,
      actions: [{
        // GDD 159장 34: 빈 '—' 대신 이유. 살 수 없거나 이미 가진 것 = 흐리게 자리 유지, 누르면 이유 한 줄 (C.291 — 이 조건이 주석 안에 들어가 꺼지지 않던 것)
        key: 'buy', label: (q) => (row.price === null ? row.lock ?? '살 수 없습니다' : `${cur(row.currency)} ${price * q}`),
        disabled: !row.canBuy || Boolean(row.owned), note: row.owned ? '이미 가지고 있습니다' : row.lock ?? '살 수 없습니다',
        onClick: (q) => { close(); buy(row, q); },
      }],
    });
  };

  /** 장비 그림에 등급 색 클래스 */
  const gradeArt = (a: HTMLElement, grade: string): HTMLElement => {
    a.classList.add(`is-grade-${grade}`);
    return a;
  };

  /** 가진 꾸밈은 상점에서도 바로 착용·해제 (GDD 100장 #64: 기기 탭과 같게 — 보관함까지 갈 필요 없음) */
  const toggleWear = (row: ShopRow) => {
    const on = !row.worn;
    // 탈착 특성 (GDD 150장 3·5): 보유한 것은 상점에서도 바로 끼우기·빼기 — 원정 중·빈 칸 없음이면 이유 한 줄
    if (isTrait(row.id)) {
      const id = row.id.slice(6);
      const lock = traitToggleLock(save, id);
      if (lock) return showToast({ eyebrow: shopName(faction, 'trait'), title: row.name, meta: lock }, 0, 2400);
      if (!(on ? equipTrait(save, id) : unequipTrait(save, id))) return;
      hd.persist(); // 끼움·뺌 알림은 뺐다 (GDD 233장 5) — 카드 표시가 바뀐다
      return render();
    }
    if (!(on ? equipInventoryItem(save, row.id) : unequipInventoryItem(save, row.id))) return;
    hd.persist();
    hd.onWear?.(); // 착용·해제 알림은 뺐다 (GDD 233장 5) — 카드 표시가 바뀐다
    render();
  };

  const cardOf = (row: ShopRow & { grade?: string }): HTMLElement => {
    const owned = Boolean(row.owned);
    // 보관 가득이면 가격 대신 '가득' (GDD 100장 #63: 가격이 살아 있어 살 수 있는 것처럼 보였다)
    const full = !owned && !row.canBuy && /가득/.test(row.lock ?? '');
    const soldOut = !owned && row.lock === SOLD_OUT_TODAY; // 회복 물건 하루 판매 수 (GDD 145장 4)
    // 목록 = 그림·이름·한 줄(+가격), 수치는 상세 창 (GDD 158장 8)
    // 남은 구매 수가 정해진 품목 (GDD 159장 3·33: 우라하라 칸마다 1개 · 회복 물건 하루 판매 수): 설명 줄은 효과, 남은 수는 왼쪽 위 따로 'n/m' (C.651 사용자 2026-12-05)
    const daily = shopDailyLeft(save, row.id);
    const left = shopUi.tab === 'wanderer' ? `${(row as { sold?: boolean }).sold ? 0 : 1}/1` : daily !== null ? `${daily}/${healDaily(row.id)}` : null;
    // 해금 전 품목 (GDD 243장 2): 배지 '잠김' + 한 줄 = 열리는 때 (unlockHintText)
    const gi = shopUi.tab === 'wanderer' ? undefined : getGoldItem(row.id);
    const gate = gi ? goldGate(gi) : null;
    const gated = !owned && gate !== null && !gateOpen(save, gate);
    const c = itemCard({
      // 우라하라 카드 한 줄 = 효과가 있는 품목만 효과 한 줄 (C.687 — '… 장비'·'… 타일 한 장' 같은 설명 줄 없음)
      id: row.id, name: row.name, detail: gated ? (row.lock ?? undefined) : shopUi.tab === 'wanderer' ? (getWandererItem(row.id)?.kind === 'blueprint' ? undefined : row.effect.replace(/\([^)]*\)$/, '') || undefined /* 카드는 괄호 제한 뺀 효과, 상세에 괄호까지 */) : shopBlurb(row, faction) || undefined,
      art: artOf(row), badge: gated ? '잠김' : owned ? (row.worn ? (isTrait(row.id) ? '끼움' : '착용 중') : '보유') : row.have ?? undefined,
      foot: owned ? (isTrait(row.id) ? (row.worn ? '빼기' : '끼우기') : row.worn ? '해제' : '착용') : soldOut ? SOLD_OUT_TODAY : full ? '가득' : row.price === null ? row.lock ?? '살 수 없습니다' : `${cur(row.currency)} ${row.price}`,
      price: !owned && !soldOut && !full && row.price !== null ? { icon: CUR_ICON[row.currency], value: row.price, ...(row.fullPrice ? { was: row.fullPrice } : {}) } : undefined,
      state: owned ? (row.worn ? 'worn' : 'owned') : row.canBuy ? undefined : 'locked',
      onClick: () => (owned ? toggleWear(row) : openDetail(row)),
    });
    if (row.grade) c.dataset.grade = row.grade;
    if (left && !gated && !owned) {
      const lim = h('span', 'bha-itemcard__limit', left);
      lim.title = shopUi.tab === 'wanderer' ? '남은 구매 수' : '오늘 남은 구매 수';
      c.append(lim);
    }
    if (getGoldItem(row.id)?.kind === 'gear') c.classList.add('is-grade-normal');
    else if (getWandererItem(row.id)?.kind === 'gear') c.classList.add(`is-grade-${row.grade}`);
    return c;
  };


  // ── 가챠 상점 (GDD 5-3, 사용자 2026-12-17 "카드식으로 2개만 놔두고, 누르면 상세 뽑기창 나오고, 1개 뽑기, 10연속 뽑기 오른쪽 밑에 띄우고, 누르면 뽑겠냐 묻고, 뽑게 시켜"):
  // 카드 2장(수련장·특수던전 종류 카드 모양) → 뽑기 창(큰 그림·효과·보유) 오른쪽 아래 [1회 뽑기][10연속 뽑기] → 확인 창 → 결과. 판정·뽑기는 src/gachaDraw.ts(= buyShopItem 되풀이)
  const gachaIcon = (row: ShopRow): string => (getGoldItem(row.id)?.kind === 'traitDraw' ? 'i-slot' : 'i-tile-combo');
  const gachaCards = (rows: readonly ShopRow[]): HTMLElement => {
    const list = h('div', 'bha-thall__cards bha-gacha__cards');
    list.setAttribute('role', 'list');
    list.setAttribute('aria-label', shopName(faction, kind));
    for (const row of rows) {
      const b = h('button', 'bha-thall__card bha-gacha__card');
      b.type = 'button';
      b.setAttribute('role', 'listitem');
      b.dataset.gacha = row.id;
      const gi = getGoldItem(row.id);
      const gate = gi ? goldGate(gi) : null;
      const gated = gate !== null && !gateOpen(save, gate);
      if (gated) b.classList.add('is-locked');
      const art = h('span', 'bha-thall__art');
      const mark = icon(gachaIcon(row));
      mark.classList.add('bha-thall__icon');
      art.append(mark);
      if (gated && row.lock) { const lk = h('span', 'bha-thall__lock'); lk.append(icon('i-lock'), row.lock); art.append(lk); }
      const sub = h('small', 'bha-thall__sub bha-gacha__price');
      if (row.price !== null) sub.append(icon(CUR_ICON.gold), h('span', 'bha-num', String(row.price)), h('span', '', '/ 1회'));
      if (row.have) sub.append(h('span', 'bha-faint', `· ${row.have}`));
      b.append(art, h('b', 'bha-thall__name', row.name), h('span', 'bha-thall__line', shopBlurb(row, faction) || row.effect.split(' · ')[0]!), sub);
      b.setAttribute('aria-label', `${row.name}. ${row.price !== null ? `${cur('gold')} ${row.price}` : row.lock ?? ''}`);
      b.onclick = () => openGacha(row.id);
      list.append(b);
    }
    return list;
  };
  /** 뽑기 창: 늘 지금 세이브로 줄을 다시 만든다 (뽑은 뒤 다시 열면 보유·값·막힘이 새로) */
  const openGacha = (id: string, instant = false): void => {
    const row = goldRows(save, faction).find((r) => r.id === id);
    if (!row) return;
    const states = GACHA_DRAW_COUNTS.map((n) => gachaDrawState(save, faction, id, n));
    const close = itemDialog({
      heading: '뽑기', id: `gacha:${id}`, name: row.name, desc: '', hero: true, instant,
      art: (() => { const a = iconArt(gachaIcon(row)); a.classList.add('bha-itemart--fiticon'); return a; })(),
      flavor: itemFlavor(row.id), effects: row.effect.split(' · ').map((t) => t.trim()).filter(Boolean),
      have: row.have ?? undefined,
      lock: states.every((s) => s.reason) ? states[0]!.reason : null,
      actions: states.map((st) => ({
        key: `draw-${st.want}`,
        label: () => `${st.want === 1 ? '1회 뽑기' : `${st.want}연속 뽑기`}${st.n < st.want ? ` · 남은 ${st.n}회` : ''} · ${cur('gold')} ${st.total ?? '—'}`, // C.921 특성 = 남은 수만큼
        disabled: st.reason !== null, note: st.reason ?? undefined,
        onClick: () => { close(); askDraw(row, st.want, st.n, st.total ?? 0); },
      })),
    });
  };
  const askDraw = (row: ShopRow, want: number, n: number, total: number): void => {
    const t = gachaConfirmText(row.name, n, total);
    const back = () => openGacha(row.id, true);
    confirmDialog({ title: t.title, body: t.body, yes: '뽑기', no: '아니요', onYes: () => runDraw(row, want), onNo: back, onCancel: back });
  };
  const runDraw = (row: ShopRow, want: number): void => {
    const r = drawGacha(save, faction, row.id, want);
    const n = r.ok ? r.results.length : want;
    if (!r.ok) {
      showToast({ eyebrow: shopName(faction, kind), title: '뽑을 수 없습니다', meta: r.reason }, 0, 2600);
      return openGacha(row.id, true);
    }
    hd.persist();
    render();
    const again = () => {
      // 첫 타일 뽑기면 타일 안내 (한 번, 옛 [사기] 흐름과 같다 — GDD 64장 2번)
      if (r.results.some((x) => x.tile) && save.help.guides['tile-draw'] !== 'done') {
        markGuideDone(save.help, 'tile-draw');
        hd.persist();
        showGuide(faction, 'tile-draw');
        return;
      }
      openGacha(row.id);
    };
    const one = r.results[0];
    if (n === 1 && one?.tile) { tileDrawCard(faction, one.tile, save.tiles.collection[one.tile] ?? 1, again); return; } // 타일 1회 = 카드 한 장 뒤집기 (옛 그대로)
    const items: RewardItem[] = r.results.map((x, i) => {
      if (x.tile) { const it = rewardItemOf(faction, save, { kind: 'tile', id: x.tile, n: 1 }); return { ...it, key: `${it.key}#${i}`, count: null }; }
      const t = x.trait ? getDetachTrait(x.trait) : undefined;
      return { key: `trait:${x.trait ?? i}#${i}`, name: t?.name ?? x.detail, art: () => iconArt('i-slot'), count: null, kind: '특성', effect: t ? detachEffectText(t) : x.detail, have: '보유' };
    });
    const content = rewardGrid(items, { label: '뽑은 것' });
    content.dataset.gachaResult = String(items.length);
    confirmDialog({ title: `${row.name} 결과`, body: `${items.length}회 뽑았습니다.`, content, single: true, yes: '확인', onYes: again, onNo: again, onCancel: again });
  };

  // ── 팔기 (GDD 236장): 어느 상점에서든 같은 목록, 받는 돈 = 골드. 판 뒤 알림 없음(233장) — 골드·목록이 바로 바뀐다 ──
  const where = only ? 'wanderer' : kind;
  const sellArt = (e: SellEntry): HTMLElement => {
    if (e.group === 'equipment') {
      const it = save.shared.gear.items.find((g) => `gear:${g.uid}` === e.key);
      return gradeArt(iconArt(it ? gearIconId(it.kind, it.grade, it.legend, it.name, it.opt) : 'i-unknown'), e.grade ?? 'normal');
    }
    if (e.group === 'food') return foodArt(e.key.slice('food-'.length) as FoodId); // 먹이 그림 (C.741) — 팔기 키 = food-<id>
    if (itemArtSrc(e.key)) return consumableArt(e.key); // 소모품 그림 (C.762) — 팔기 키 = 소모품 id
    return iconArt(e.group === 'trait' ? 'i-slot' : e.group === 'medicine' ? 'i-heal' : e.group === 'battle' ? 'i-practice' : 'i-rare');
  };
  const doSell = (e: SellEntry, q: number) => {
    const go = () => {
      const r = sellEntry(save, faction, e.key, q, where);
      if (!r.ok) showToast({ eyebrow: '판매', title: '판매할 수 없습니다', meta: r.reason }, 0, 2400);
      else hd.persist();
      render();
    };
    if (sellNeedsConfirm(e, q)) confirmDialog({ title: `${e.name} ${q}개 판매`, body: `${TRADE_CURRENCY_NAME} +${e.unit * q}. 되돌릴 수 없습니다.`, yes: '판매', no: '아니요', onYes: go });
    else go();
  };
  const openSell = (e: SellEntry) => {
    const close = itemDialog({
      heading: '판매', name: e.name, flavor: itemFlavor(e.key), // 설명 문구 (C.815)
      desc: `한 개 ${TRADE_CURRENCY_NAME} ${e.unit}. 판 물건은 되돌릴 수 없습니다.`,
      art: sellArt(e), have: `보유 ${e.count}`,
      qty: { max: e.count, ten: true, maxLabel: '전부' },
      lock: e.lock,
      actions: [{ key: 'sell', variant: 'primary', label: (q) => `${TRADE_CURRENCY_NAME} +${e.unit * q}`, disabled: e.lock !== null, note: e.lock ?? undefined, onClick: (q) => { close(); doSell(e, q); } }],
    });
  };
  /** 팔기 탭 본문: 카테고리 칩(+ [일괄 판매]) + 카드 (장착 중 장비·끼운 특성·영구 해금은 목록에 없음).
   *  일괄 판매 모드 (GDD 5-7, C.773 — 사용자 2026-12-09 "다른 게임 일괄판매 방식 따와"): 등급 체크칸 줄(오른쪽 '선택 n개 · 골드 +n · [취소][판매]') + 카드 눌러 고르기 */
  const sellBody = (): { top: HTMLElement[]; grid: HTMLElement; foot: HTMLElement | null } => {
    const all = sellRows(save, faction);
    const groups = SELL_GROUPS; // 가진 것이 없어도 분류 칩은 늘 보인다(0) — 안은 '판매할 수 있는 물건이 없다' (C.823, 사용자 2026-12-10 "소모품 없다고 … 탭 없애지마")
    const bulk = shopUi.bulk;
    const chips = categoryTabs(groups.map((g) => ({ id: g, label: SELL_GROUP_NAMES[g], count: String(g === 'all' ? all.length : all.filter((e) => e.group === g).length) })), shopUi.sellGroup, (id) => {
      shopUi.sellGroup = id as SellGroup;
      if (shopUi.bulk) { // 분류를 바꾸면 그 분류 안에서 켠 등급으로 다시 고른다
        const rows = id === 'all' ? sellRows(save, faction) : sellRows(save, faction).filter((e) => e.group === id);
        shopUi.bulk.picked = new Set(bulkGradeKeys(rows, shopUi.bulk.grades));
      }
      lastScroll = 0;
      render();
    }, '판매할 물건 종류', true);
    const shown = shopUi.sellGroup === 'all' ? all : all.filter((e) => e.group === shopUi.sellGroup);
    const head = h('div', 'bha-row bha-shop__sellhead');
    head.append(chips);
    if (!bulk && shown.some(bulkPickable)) {
      const b = button({ label: '일괄 판매', icon: CUR_ICON.gold, size: 'small', onClick: () => {
        shopUi.bulk = { grades: new Set(), picked: new Set() };
        render();
      } });
      b.dataset.act = 'bulk-sell';
      head.append(h('span', 'bha-grow'), b);
    }
    const top: HTMLElement[] = [head];
    if (bulk) {
      // 등급 체크칸 (게임 등급 전부, 처음엔 아무것도 안 켬): 켜면 그 등급 물건이 선택, 끄면 빠진다
      const gr = h('div', 'bha-row bha-skinpick__chips bha-shop__bulkgrades');
      gr.setAttribute('role', 'group');
      gr.setAttribute('aria-label', '일괄 판매 등급');
      for (const g of BULK_SELL_GRADES) {
        const on = bulk.grades.has(g);
        const c = h('button', `bha-chip bha-skinpick__chip is-grade-${g}${on ? ' is-on' : ''}`) as HTMLButtonElement;
        c.type = 'button';
        c.setAttribute('role', 'checkbox');
        c.setAttribute('aria-checked', String(on));
        c.dataset.bulkGrade = g;
        c.append(icon(on ? 'i-check' : 'i-slot'), GEAR_GRADE_NAMES[g]);
        c.onclick = () => {
          const keys = bulkGradeKeys(shown, new Set([g]));
          if (bulk.grades.has(g)) { bulk.grades.delete(g); for (const k of keys) bulk.picked.delete(k); }
          else { bulk.grades.add(g); for (const k of keys) bulk.picked.add(k); }
          render();
        };
        gr.append(c);
      }
      top.push(gr);
    } else top.push(h('p', 'bha-shop__note')); // 쓰는 법·규칙 덧붙임 줄 삭제 (C.671, 사용자 2026-12-07 "지워; 저게 왜필요해 대체")
    const grid = itemGrid(shown.map((e) => {
      const picked = bulk?.picked.has(e.key) ?? false;
      const c = itemCard({
        id: e.key, name: e.name, badge: `보유 ${e.count}`, art: sellArt(e), // C.814: '보유 n' = 오른쪽 위 배지(격자 카드엔 설명 줄 없음) // 값은 아래 가격 칸(한 개) — 상세 창에서 개수 고르면 '골드 +n'
        foot: e.lock ?? `${TRADE_CURRENCY_NAME} +${e.unit}`, price: e.lock ? undefined : { icon: CUR_ICON.gold, value: e.unit },
        state: e.lock ? 'locked' : undefined,
        onClick: () => {
          if (!bulk) return openSell(e);
          if (!bulkPickable(e)) return; // 판매 불가 = 선택 불가
          if (bulk.picked.has(e.key)) bulk.picked.delete(e.key);
          else bulk.picked.add(e.key);
          render();
        },
      });
      c.dataset.sell = e.group;
      if (e.grade) c.classList.add(`is-grade-${e.grade}`);
      if (bulk) {
        c.setAttribute('aria-pressed', String(picked));
        if (picked) { const mark = h('span', 'bha-itemcard__pick'); mark.append(icon('i-check')); c.classList.add('is-picked'); c.append(mark); }
      }
      return c;
    }), '판매할 수 있는 물건이 없습니다.');
    if (!bulk) return { top, grid, foot: null };
    // 등급 줄 오른쪽: 선택 n개 · 받을 골드 · [취소] [판매](확인 창 기본 = 아니요, 영웅 이상이 섞였으면 경고 한 줄) — 격자 아래 줄은 '더 있음' 띠에 가려져 등급 줄에 붙였다
    const sum = bulkSellSummary(shown, bulk.picked);
    const foot = top[top.length - 1]!;
    foot.classList.add('bha-shop__bulkbar');
    const info = h('span', 'bha-shop__bulkinfo');
    info.append(`선택 ${sum.lines}개 · `, icon(CUR_ICON.gold), h('span', 'bha-num', `+${sum.gold}`));
    info.dataset.bulkSum = `${sum.lines}:${sum.gold}`;
    const cancel = button({ label: '취소', size: 'small', onClick: () => { shopUi.bulk = null; render(); } });
    cancel.dataset.act = 'bulk-cancel';
    const sell = button({ label: '판매', size: 'small', variant: 'danger', onClick: () => {
      if (sum.lines === 0) return;
      const keys = shown.filter((e) => bulk.picked.has(e.key)).map((e) => e.key);
      const warn = sum.high ? h('p', 'bha-shop__bulkwarn', `${GEAR_GRADE_NAMES.epic} 이상 등급이 섞여 있습니다.`) : undefined;
      confirmDialog({
        title: '일괄 판매', body: `${sum.lines}개 판매 · ${TRADE_CURRENCY_NAME} +${sum.gold}. 되돌릴 수 없습니다.`, ...(warn ? { content: warn } : {}),
        yes: '판매', no: '아니요', danger: true, focusNo: true,
        onYes: () => {
          const r = sellBulk(save, faction, keys, where); // 판 뒤 알림 없음(233장) — 골드·목록이 바로 바뀐다
          if (r.lines > 0) hd.persist();
          shopUi.bulk = null;
          render();
        },
      });
    } });
    sell.dataset.act = 'bulk-sell-go';
    if (sum.lines === 0) { sell.classList.add('is-disabled'); sell.setAttribute('aria-disabled', 'true'); }
    foot.append(h('span', 'bha-grow'), info, cancel, sell);
    return { top, grid, foot: null };
  };

  function render(): void {
    const prev = root.querySelector<HTMLElement>('.bha-shop .bha-itemgrid');
    if (prev) lastScroll = prev.scrollTop;
    // 머리 오른쪽 = 빈 자리('임시 가격' 표시 삭제 C.765). 골드·영옥 칩은 화면 공용 오른쪽 위 재화 칩(bha/corner.ts, GDD 14-4 v6.242 C.561 — 옛 상점 전용 coinChip, PROMPT 6절 S04)
    const wallet = h('div', 'bha-shop__wallet');
    const rows: (ShopRow & { grade?: string })[] = shopUi.tab === 'sell' ? [] : shopUi.tab === 'wanderer'
      ? wandererRows(save, faction)
      : [...goldRows(save, faction), ...jadeRows(save, faction), ...(kind === 'skin' ? jadeItemRows(save, faction) : [])].filter((r) => shopTabOf(r.id) === shopUi.tab);
    // 이 상점의 탭만 (GDD 150장 1): 탭이 하나뿐인 상점(장비·스킨·특성)은 탭 줄 없음
    const tabLabel = (id: ShopTab): string => (id === 'sell' ? '판매' : id === 'wanderer' ? '사기' : id === 'medicine' ? MEDICINE_NAME : id === 'trait' ? '특성' : id === 'gacha' ? '뽑기' : id === 'accessory' ? gearKindName('accessory', faction) : id === 'consumable' ? BATTLE_ITEMS_NAME : id === 'deco' ? '꾸밈' : id === 'jadeItem' ? ITEM_CATEGORY_NAMES.consumable : ITEM_CATEGORY_NAMES[id]);
    // [팔기] 탭은 모든 상점 끝에 (GDD 236장 1) — 탭이 하나뿐이던 상점(장비·스킨·특성)·우라하라도 이제 탭 줄이 생긴다
    const tabIds: ShopTab[] = only ? ['wanderer', 'sell'] : [...kindTabs, 'sell'];
    const cats = tabIds.map((id) => ({ id, icon: id === 'sell' ? CUR_ICON.gold : id === 'wanderer' ? undefined : TAB_ICON[id], label: tabLabel(id) }));
    const tabs = categoryTabs(cats, shopUi.tab, (id) => {
      shopUi.tab = id as ShopTab;
      shopUi.bulk = null; // 다른 탭으로 가면 일괄 판매 모드는 끝
      if (id !== 'sell' && id !== 'wanderer') shopUi.last[kind] = id as ShopTabId;
      lastScroll = 0;
      render();
    }, '상품 분류');
    // 스킨 탭 하위 탭 (C.153, GDD 95장 A3): 캐릭터 · 공격 이펙트 · 이동 이펙트 · 키링 · 기기 · 연출·꾸밈
    // 옛 기기 껍데기 색·견본·시험 기기는 빼고(GDD 99장 3), '기기' 하위 탭은 기본 + 가진 정식 기기 카드(누르면 장착)
    // 영옥 상점 (코딩393, GDD 5-3 v6.413): [스킨] = 캐릭터 스킨(하위 탭 없음) · [꾸밈] = 하위 탭 공격 이펙트·이동 이펙트·키링·기기·연출·꾸밈 · [소모품] = 영옥 소모품
    const cosTab = shopUi.tab === 'skin' || shopUi.tab === 'deco';
    const skinRows = cosTab ? rows.filter((r) => { const c = getCosmetic(r.id); return !c || skinListed(c); }) : [];
    if (shopUi.tab === 'deco' && !SHOP_DECO_SUBTABS.some(([id]) => id === shopUi.skinSub)) shopUi.skinSub = SHOP_DECO_SUBTABS[0]![0];
    const devices = shopUi.tab === 'deco' && shopUi.skinSub === 'device' ? deviceCards(save, faction, () => { hd.persist(); hd.onWear?.(); render(); }) : null;
    const subTabs = shopUi.tab === 'deco'
      // 숫자 = 지금 살 수 있는 수 '판매 n' (기기 탭은 가진 기기 '보유 n') — 보관함은 '보유 n' (GDD 100장 #65)
      ? categoryTabs(SHOP_DECO_SUBTABS.map(([id, label]) => ({ id, label, count: id === 'device' ? `보유 ${deviceEntries(save, faction).length}` : `판매 ${skinRows.filter((r) => skinSubOf(r.category) === id && !r.owned).length}` })), shopUi.skinSub, (id) => {
        shopUi.skinSub = id as SkinSubTab;
        lastScroll = 0;
        render();
      }, '꾸밈 종류', true)
      : null;
    const shown = shopUi.tab === 'deco' ? skinRows.filter((r) => skinSubOf(r.category) === shopUi.skinSub) : shopUi.tab === 'skin' ? skinRows : rows;
    const empty = shopUi.tab === 'equipment' || shopUi.tab === 'accessory' ? '지금 파는 장비가 없습니다.' : shopUi.tab === 'wanderer' ? (save.shared.wanderer.visit ? '오늘은 더 살 것이 없습니다.' : '우라하라가 떠났습니다.') : cosTab ? SKIN_SUB_EMPTY : shopUi.tab === 'gacha' ? '지금 뽑을 수 있는 것이 없습니다.' : '지금 파는 물건이 없습니다.';
    const sellParts = shopUi.tab === 'sell' ? sellBody() : null;
    // 탭 전체가 한 해금 기능에 잠겼으면(예 장신구 탭 = 해방 클리어 전) 카드 대신 잠김 화면 공용 (C.675, GDD 14 v6.402)
    const gates = !sellParts && !devices && shopUi.tab !== 'wanderer' && shown.length > 0 ? [...new Set(shown.map((r) => { const g = getGoldItem(r.id); return g ? goldGate(g) : null; }))] : [];
    const tabLock = gates.length === 1 && gates[0] && !gateOpen(save, gates[0]) && shown.every((r) => !r.owned) ? gates[0] : null;
    const grid = sellParts ? sellParts.grid : tabLock ? featureLockScreen(faction, tabLock) : shopUi.tab === 'gacha' && shown.length > 0 ? gachaCards(shown) : itemGrid(devices ?? shown.map(cardOf), empty); // 가챠 상점 = 카드 2장 (2026-12-17)
    // 우라하라 안내 줄('특별한 물건은 우라하라만 판다. 마주친 뒤 15분이 지나면 떠난다.')은 삭제 (C.671) — 첫 방문 할인·임시 표시만 남으면 그 줄
    const wandererNote = (): HTMLElement[] => {
        const p = h('p', 'bha-shop__note');
        // 첫 방문 (GDD 5-5 v6.333, C.618): 같은 줄 끝에 한 마디 — 줄을 늘리면 카드 값 줄이 아래로 밀려 가려진다
        if (save.shared.wanderer.visit?.first) p.append(h('b', 'bha-shop__first', '첫 방문 할인: 모든 품목 반값'));
        // '임시 품목' 칩은 화면에서 뺐다 — provisional 표시는 데이터(wanderer.json)에만 (C.687, 마스터 검수)
        return p.childNodes.length ? [p] : [];
    };
    const note = shopUi.tab === 'wanderer'
      ? wandererNote()
      : sellParts ? sellParts.top : [];
    const page = lcdPage(root, { cls: `bha-shop bha-shop--cards${shopUi.tab === 'gacha' ? ' bha-shop--gacha' : ''}`, cols: 'minmax(0, 1fr)' }, lcdHead({ title: only ? '우라하라' : shopName(faction, kind), aside: [wallet] }), [tabs, ...(subTabs ? [subTabs] : []), ...note, grid, ...(sellParts?.foot ? [sellParts.foot] : [])], []);
    page.app.dataset.tab = shopUi.tab;
    page.app.dataset.shop = only ? 'wanderer' : kind;
    grid.scrollTop = lastScroll;
    // 우라하라 [사기] = 가로 스크롤 한 줄 (C.681) — 옆에 더 있으면 같은 '더 있음' 띠(▶) (C.720, 검수 1208 #3)
    if (shopUi.tab === 'wanderer') requestAnimationFrame(() => { if (grid.isConnected && grid.parentElement) moreHint(grid, grid.parentElement, 'x'); });
  }
  render();
}

/** 상점 고르기 창 (GDD 150장 2, C.227): 방 [상점] → 상점 4곳 중 하나. 기기 ▲▼ = 고르기, ✓ = 들어감, 뒤로·[닫기] = 닫힘 */
export function shopPicker(faction: FactionConfig, onPick: (kind: ShopKind) => void): () => void {
  return pickDialog({
    title: marketOf(faction).shopsLabel,
    body: '들어갈 곳을 고르세요.',
    options: (Object.keys(SHOP_SPOT) as ShopKind[]).map((k) => ({ key: k, label: shopName(faction, k), onPick: () => onPick(k) })),
  });
}
