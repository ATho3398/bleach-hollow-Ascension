// 얻은 것 → 공용 '획득 보상' 바둑판 칸 (GDD 6-12 v6.350): 결과 창마다 얻은 것을 RewardSpec 목록으로 만들고 여기서 칸(그림·이름·종류·효과·보유 수)으로 바꾼다.
// 글·그림은 가방 상세와 같은 데이터(inventoryOf·cardDetailOf·같은 아이콘)를 쓴다. save 가 없으면 보유 수 줄만 빠진다. 종족 무관 — 이름은 종족 설정·데이터에서.
import { engraveFxLines } from './uniqueText';
import { TRADE_CURRENCY_NAME, JADE_NAME, GOLD_DESC, JADE_DESC, TICKET_DESC, refineDesc, engraveDesc, hogyokuMatDesc } from '../data/economy';
import { GEAR_GRADE_NAMES, getGearLegend, type GearGrade, type GearKind } from '../data/gear';
import { HOGYOKU_MATERIAL_NAMES, HOGYOKU_TRACK_NAMES } from '../data/hogyoku';
import { getMaterial, materialDesc } from '../data/materials';
import { getTile, tileName } from '../data/tiles';
import { isEvItem } from '../engine/evItems';
import type { TreasureLoot } from '../engine/expedition';
import type { FactionConfig, FoodId } from '../engine/faction';
import type { HogyokuTrackId } from '../engine/transcend';
import { materialHave } from '../engine/hogyokuMaterials';
import { SORTIE_IDS, sortieEffectText } from '../engine/sortie';
import { foodEffectText } from '../foodText';
import type { SaveData, SpecialOutcome, TowerOutcome } from '../game';
import { consumableName, consumableText, evItemName, evItemText, gearKindName, inventoryOf, petEffectText, petName } from '../inventory';
import { tileCss, tileIconId } from './bha/expedition';
import { iconArt, imageArt } from './bha/itemUi';
import { bagIconId, consumableArt, foodArt, itemArtOr } from './bha/lootGrid';
import { petCardArt } from './bha/pet';
import type { RewardGrade, RewardItem } from './bha/rewardGrid';
import { gearArt } from './equipView';
import { cardDetailOf } from './lcdScreens';
import { sortieArt } from './sortieView';
import { tileHint } from './labels';
import { engraveGradeName, engraveName } from '../weapon';
import { isTimeOver, summarize, type ExpeditionState } from '../engine/expedition';
import { gearLineText, gearName } from '../inventory';

/** 얻은 것 하나 (결과 창이 만든다) */
export type RewardSpec =
  | { kind: 'gold' | 'jade' | 'refine' | 'ticket'; n: number }
  | { kind: 'food'; id: FoodId; n: number }
  /** 가방 물건: 소모품·전투 소모품·출정품·노력치 책·장비 재료(getMaterial) */
  | { kind: 'item'; id: string; n: number }
  | { kind: 'hogyoku'; id: HogyokuTrackId; n: number }
  | { kind: 'tile'; id: string; n: number }
  | { kind: 'gear'; gearKind: string; grade: string; legend?: string; name?: string; line?: string; sold?: number }
  | { kind: 'pet'; id: string }
  /** 각인석 (무기 각인 칸) */
  | { kind: 'engrave'; id: string; n: number };

/** 붕옥 재료 아이콘 (붕옥 화면과 같은 표) */
const HOGYOKU_ICONS: Record<HogyokuTrackId, string> = { soul: 'i-rare', shard: 'i-special', essence: 'i-sp' };

/** 같은 종류끼리 합친다 (순수): 먹이·물건·타일·재료·재화는 개수를 더하고, 장비·펫은 하나씩 */
export function mergeRewardSpecs(specs: readonly RewardSpec[]): RewardSpec[] {
  const out: RewardSpec[] = [];
  const at = new Map<string, number>();
  for (const s of specs) {
    if (s.kind === 'gear' || s.kind === 'pet') {
      out.push(s);
      continue;
    }
    if (!(s.n > 0)) continue;
    const key = `${s.kind}:${'id' in s ? s.id : ''}`;
    const i = at.get(key);
    if (i === undefined) {
      at.set(key, out.length);
      out.push({ ...s });
    } else (out[i] as { n: number }).n += s.n;
  }
  return out;
}

/** 보물 상자 결과 칸 → RewardSpec */
export function lootSpecs(loot: readonly TreasureLoot[]): RewardSpec[] {
  return loot.map((l): RewardSpec => (l.kind === 'gold' ? { kind: 'gold', n: l.n } : l.kind === 'food' ? { kind: 'food', id: l.id as FoodId, n: l.n } : { kind: 'item', id: l.id, n: l.n }));
}

/** 칸 하나 */
export function rewardItemOf(faction: FactionConfig, save: SaveData | null, s: RewardSpec): RewardItem {
  const have = (n: number | undefined): string | undefined => (save && n !== undefined ? `보유 ${n}` : undefined);
  switch (s.kind) {
    case 'gold':
      return { key: 'gold', name: TRADE_CURRENCY_NAME, art: () => iconArt('v2-coin'), count: s.n, kind: '재화', desc: GOLD_DESC, have: have(save?.shared.tradeCoins) };
    case 'jade':
      return { key: 'jade', name: JADE_NAME, art: () => iconArt('v2-gem'), count: s.n, kind: '재화', desc: JADE_DESC, have: have(save?.shared.jade) };
    case 'refine':
      return { key: 'refine', name: faction.refineStoneName, art: () => iconArt('v2-refine'), count: s.n, kind: '재료', desc: refineDesc(faction.weaponName) /* 쓰는 곳 한 줄 다시 (C.726 — C.681 삭제를 사용자 12-08 지시로 되돌림) */, have: have(save?.shared.refineStones) };
    case 'ticket':
      return { key: 'ticket', name: '수련권', art: () => itemArtOr('training-ticket', 'i-practice'), count: s.n, kind: '재화', desc: TICKET_DESC, have: have(save?.training.tickets) };
    case 'food': {
      const e = save ? inventoryOf(save, faction).find((x) => x.id === `food-${s.id}`) : undefined;
      return { key: `food:${s.id}`, name: faction.foodNames[s.id] ?? s.id, art: () => foodArt(s.id), count: s.n, kind: faction.foodGroupName, effect: e ? cardDetailOf({ ...e, brief: undefined }) : foodEffectText(s.id, faction), have: have(save?.shared.food[s.id] ?? 0) };
    }
    case 'item': {
      const mat = getMaterial(s.id);
      if (mat) return { key: `item:${s.id}`, name: mat.name, art: () => itemArtOr(mat.id, mat.icon), count: s.n, kind: '재료', desc: materialDesc(mat), have: have(save?.shared.items[s.id] ?? 0) };
      if (isEvItem(s.id)) return { key: `item:${s.id}`, name: evItemName(s.id, faction), art: () => itemArtOr(s.id, bagIconId(s.id, 'consumable')), count: s.n, kind: '소모품', effect: evItemText(s.id, faction), have: have(save?.shared.items[s.id] ?? 0) };
      const sortie = SORTIE_IDS.includes(s.id);
      const e = save ? inventoryOf(save, faction).find((x) => x.id === s.id) : undefined;
      return {
        key: `item:${s.id}`, name: consumableName(s.id), art: () => (sortie ? sortieArt(s.id) : consumableArt(s.id)), count: s.n, kind: sortie ? '출정품' : '소모품',
        effect: e ? cardDetailOf({ ...e, brief: undefined }) : sortie ? sortieEffectText(s.id) : consumableText(s.id, faction), have: have(save?.shared.items[s.id] ?? 0),
      };
    }
    case 'hogyoku':
      return { key: `hogyoku:${s.id}`, name: HOGYOKU_MATERIAL_NAMES[s.id], art: () => iconArt(HOGYOKU_ICONS[s.id]), count: s.n, kind: '붕옥 재료', desc: hogyokuMatDesc(HOGYOKU_TRACK_NAMES[s.id]), have: have(save ? materialHave(save, s.id) : undefined) };
    case 'tile': {
      const t = getTile(s.id);
      return { key: `tile:${s.id}`, name: tileName(s.id, faction.id), art: () => iconArt(tileIconId(tileCss(t.kind))), count: s.n, kind: '타일', effect: tileHint(t, faction.id), have: have(save?.tiles.collection[s.id] ?? 0) };
    }
    case 'gear': {
      const grade = (['normal', 'rare', 'epic', 'legendary'].includes(s.grade) ? s.grade : 'normal') as RewardGrade;
      const name = s.name ?? (s.legend ? getGearLegend(s.legend)?.name : undefined) ?? `${GEAR_GRADE_NAMES[grade as GearGrade]} ${gearKindName(s.gearKind as GearKind, faction)}`;
      const effect = [s.line, s.sold ? `가방이 가득 — 골드 +${s.sold}(바로 판매)` : undefined].filter(Boolean).join(' · ') || undefined;
      return { key: `gear:${s.gearKind}:${grade}`, name, art: () => gearArt(s.gearKind as GearKind, grade, s.legend, s.name), count: null, grade, kind: `장비 · ${GEAR_GRADE_NAMES[grade as GearGrade]}`, effect };
    }
    case 'engrave':
      return { key: `engrave:${s.id}`, name: engraveName(s.id, faction), art: () => itemArtOr(s.id, bagIconId(s.id, 'etc')), count: s.n, kind: '각인석', effect: engraveFxLines(s.id, faction)[0], desc: engraveDesc(faction.weaponName, engraveGradeName(s.id)), have: have(save?.shared.engraves[s.id] ?? 0) };
    case 'pet': {
      return { key: `pet:${s.id}`, name: petName(s.id, faction), art: () => petCardArt(s.id, faction) /* C.739 칸 맞춤 */, count: null, kind: '펫', effect: petEffectText(s.id, 1, faction) };
    }
  }
}

/** 칸 목록 (같은 종류는 합친다) */
export function rewardItemsOf(faction: FactionConfig, save: SaveData | null, specs: readonly RewardSpec[]): RewardItem[] {
  return mergeRewardSpecs(specs).map((s) => rewardItemOf(faction, save, s));
}

/** 모험 결산에서 실제로 가방·보유에 들어온 것 (GDD 6-12 v6.350 — 결과 창 '얻은 것' 바둑판): 지킨 골드·먹이(막힘 방지 간식 포함)·지킨 타일·영구 타일 ·
 *  지고 와도 받는 장비·펫·수련권·출정품·각인석. 잃은 것은 바둑판에 넣지 않는다(결과 창의 잃은 것 줄) */
export function expeditionRewardSpecs(exp: ExpeditionState, faction: Pick<FactionConfig, 'id' | 'families' | 'gearSlotNames'>): RewardSpec[] {
  const s = summarize(exp);
  const out: RewardSpec[] = [];
  // 시간 초과 실패 (C.767, GDD 6-18): 이번 모험 보상 없음 — 막힘 방지 간식(가방 먹이가 0 이면 주는 것)만
  if (isTimeOver(exp)) return (exp.foodSettled?.fallback ?? 0) > 0 ? [{ kind: 'food', id: 'snack', n: exp.foodSettled!.fallback }] : [];
  if (s.keptGold > 0) out.push({ kind: 'gold', n: s.keptGold });
  for (const f of exp.foodSettled?.gained ?? s.keptFood) out.push({ kind: 'food', id: f, n: 1 });
  if ((exp.foodSettled?.fallback ?? 0) > 0) out.push({ kind: 'food', id: 'snack', n: exp.foodSettled!.fallback });
  for (const id of s.kept) out.push({ kind: 'tile', id, n: 1 });
  if (exp.permTile) out.push({ kind: 'tile', id: exp.permTile, n: 1 });
  for (const f of exp.gearFinds ?? []) out.push({ kind: 'gear', gearKind: f.roll.kind, grade: f.roll.grade, legend: f.roll.legend, name: gearName(f.roll, faction), line: gearLineText({ ...f.roll, plus: 0 }, faction) });
  for (const f of exp.petFinds ?? []) out.push({ kind: 'pet', id: f.petId });
  if ((exp.ticketFinds?.length ?? 0) > 0) out.push({ kind: 'ticket', n: exp.ticketFinds!.length });
  for (const f of exp.sortieFinds ?? []) out.push({ kind: 'item', id: f.id, n: 1 });
  for (const f of exp.engraveFinds ?? []) out.push({ kind: 'engrave', id: f.stone, n: 1 });
  // 보스 첫 처치 영옥 (C.734 — 옛 스토리 보스 첫 처치 영옥을 옮김, game.ts settleFreeBoss 가 이미 지갑에)
  if (exp.freeBoss?.result?.won && exp.bossFirstJade) out.push({ kind: 'jade', n: exp.bossFirstJade });
  // 스테이지 클리어 영옥 (C.840 — 클리어마다 1, 옛 C.680 첫 클리어만)
  if ((exp.stageSettled?.jade ?? 0) > 0) out.push({ kind: 'jade', n: exp.stageSettled!.jade });
  // 무한 모험 난이도 첫 '깸' 영옥 (C.738)
  if ((exp.endlessSettled?.jade ?? 0) > 0) out.push({ kind: 'jade', n: exp.endlessSettled!.jade });
  // 챕터 보스 어려움 첫 클리어 장신구 (C.712) — 가득이면 판 골드는 상세 한 줄
  const sg = exp.stageSettled?.gear;
  if (sg) out.push({ kind: 'gear', gearKind: sg.kind, grade: sg.grade, ...(sg.sold > 0 ? { sold: sg.sold } : {}) });
  return out;
}

/** 특수던전·보스전·토벌전 결과 (SpecialOutcome) → 칸: 붕옥 재료 · 장비(가득이면 판 골드는 상세 한 줄) · 재료·노력치 책 · 제련석 · 골드 */
export function specialRewardSpecs(res: Pick<SpecialOutcome, 'gold' | 'materials' | 'gear' | 'items' | 'refine'>): RewardSpec[] {
  const out: RewardSpec[] = [];
  for (const [t, n] of Object.entries(res.materials)) if ((n ?? 0) > 0) out.push({ kind: 'hogyoku', id: t as HogyokuTrackId, n: n! });
  for (const g of res.gear) out.push({ kind: 'gear', gearKind: g.kind, grade: g.grade, legend: g.legend, sold: g.sold });
  for (const [id, n] of Object.entries(res.items)) if (n > 0) out.push({ kind: 'item', id, n });
  if (res.refine > 0) out.push({ kind: 'refine', n: res.refine });
  if (res.gold > 0) out.push({ kind: 'gold', n: res.gold });
  return out;
}

/** 탑 결과 (TowerOutcome — 실제로 받은 것) → 칸: 첫 클리어 골드·먹이·영옥 + 수련권 */
export function towerRewardSpecs(res: Pick<TowerOutcome, 'gold' | 'food' | 'jade' | 'ticket'> & Partial<Pick<TowerOutcome, 'gear'>>): RewardSpec[] {
  const out: RewardSpec[] = [];
  if (res.gold > 0) out.push({ kind: 'gold', n: res.gold });
  if (res.food && res.food[1] > 0) out.push({ kind: 'food', id: res.food[0], n: res.food[1] });
  if (res.jade > 0) out.push({ kind: 'jade', n: res.jade });
  if (res.gear) out.push({ kind: 'gear', gearKind: res.gear.kind, grade: res.gear.grade, sold: res.gear.sold }); // 영웅 장신구 (10층마다, 코딩 F)
  if (res.ticket) out.push({ kind: 'ticket', n: 1 });
  return out;
}

/** 튜토리얼 목표 보상 (TutorialReward: 먹이·골드) + 목표마다 영옥 → 칸 (받기 전이면 미리보기) */
export function goalRewardSpecs(reward: { food?: Partial<Record<string, number>> | [FoodId, number][]; gold?: number }, jade: number): RewardSpec[] {
  const out: RewardSpec[] = [];
  const food = Array.isArray(reward.food) ? reward.food : (Object.entries(reward.food ?? {}) as [FoodId, number][]);
  for (const [id, n] of food) if ((n ?? 0) > 0) out.push({ kind: 'food', id: id as FoodId, n: n! });
  if ((reward.gold ?? 0) > 0) out.push({ kind: 'gold', n: reward.gold! });
  if (jade > 0) out.push({ kind: 'jade', n: jade });
  return out;
}
