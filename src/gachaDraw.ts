// 뽑기 상점(옛 가챠 상점) 뽑기 (GDD 5-3 v6.649, 사용자 2026-12-22 뽑기 화면 배치): [1회]·[10회] 판정, 여러 번 뽑기, 상세 확률 표.
// 뽑는 규칙(풀·첫 뽑기·런 로그)은 buyShopItem 그대로 되풀이한다 — 여기선 횟수·값·막힌 이유·확률 표만. 확률 표는 실제 뽑기가 읽는 가중치에서 계산한다(글에 숫자를 따로 적지 않음).
import { BALANCE } from './config/balance';
import { GACHA_BALL_GRADES, GACHA_BALL_TILE_GROUPS, GACHA_LOOKS, getGoldItem, TILE_DRAW_GROUP_NAMES, type GachaBall } from './data/shop';
import { JADE_NAME, TRADE_CURRENCY_NAME } from './data/economy';
import { GEAR_GRADES, GEAR_GRADE_NAMES } from './data/gear';
import { tileName } from './data/tiles';
import type { FactionConfig } from './engine/faction';
import { sureMinTier, sureText } from './engine/gachaTier';
import { fixParticles } from './engine/josa';
import { DETACH_TIERS, DETACH_TRAITS, detachEffectText, getDetachTrait, tierGrade, traitTierOdds } from './engine/traitShop';
import { bestPetTrait, PET_TRAIT_KINDS, petTraitDrawPool, petTraitDrawsLeft } from './engine/pet';
import { ENGRAVE_EFFECTS, engraveId, parseEngraveId } from './engine/weapon';
import { petTraitName } from './inventory';
import type { SaveData } from './game';
import { buyShopItem, goldRows, shortText, tileDrawGroup, tileDrawOdds, traitDrawPool, wallet, type BuyResult, type ShopCurrency } from './shop';
import { engraveEffectText } from './weapon';

/** 뽑기 버튼 횟수: 1회 · 10연속 (10연속 = 1회 값 × 10, 할인 없음) */
export const GACHA_DRAW_COUNTS = [1, 10] as const;

export interface GachaDrawState {
  /** 버튼 횟수 (1 · 10) */
  want: number;
  /** 실제로 뽑는 횟수 — 특성 뽑기는 남은 특성 수까지만 (C.921, 사용자 2026-12-17 "남은 개수만큼") */
  n: number;
  /** 1회 값 (null = 값 없음) */
  unit: number | null;
  /** n회 값 = 1회 값 × n */
  total: number | null;
  /** 막힌 이유 (null = 뽑을 수 있음) */
  reason: string | null;
}

/** n회 뽑기를 지금 할 수 있나: 품목 자체 막힘(해금·특성 다 가짐) → 남은 특성 수 → n회 값 골드 */
export function gachaDrawState(save: SaveData, faction: FactionConfig, id: string, want: number, nowMs: number = Date.now()): GachaDrawState {
  const row = goldRows(save, faction, nowMs).find((r) => r.id === id);
  if (!row) return { want, n: want, unit: null, total: null, reason: '지금은 살 수 없는 품목입니다' };
  // 특성 뽑기: 남은 특성이 버튼 횟수보다 적으면 남은 수만큼만 뽑고 그만큼만 낸다 (C.921)
  const kind = getGoldItem(id)?.kind;
  const left = kind === 'traitDraw' ? traitDrawPool(save).length : kind === 'petTraitDraw' ? petTraitDrawsLeft(save.shared.pets) : Infinity;
  const n = Math.max(1, Math.min(want, left));
  const unit = row.price;
  const total = unit === null ? null : unit * n;
  const cur = row.currency; // 뽑기마다 balance gacha.currency (C.931)
  const have = wallet(save, cur);
  // 줄의 막힌 이유가 '1회 값 재화 부족'이면 아래에서 n회 값으로 다시 센다
  const shortOnly = unit !== null && have < unit && row.lock === shortText(cur, unit - have);
  if (!row.canBuy && !shortOnly) return { want, n, unit, total, reason: row.lock ?? '살 수 없습니다' };
  if (total !== null && have < total) return { want, n, unit, total, reason: shortText(cur, total - have) };
  return { want, n, unit, total, reason: total === null ? '살 수 없습니다' : null };
}

/** 확인 창 문구 */
export function gachaConfirmText(name: string, n: number, total: number, currency: ShopCurrency = 'gold'): { title: string; body: string } {
  return { title: n === 1 ? `${name} 1회` : `${name} ${n}연속`, body: fixParticles(`${currency === 'jade' ? JADE_NAME : TRADE_CURRENCY_NAME} ${total}(으)로 ${n}회 뽑을까요?`) };
}

/** 버튼 횟수(want)로 뽑는다: 실제 횟수 n(특성은 남은 수까지)이 전부 되는지 먼저 보고(안 되면 아무것도 안 바뀜), buyShopItem 을 n번 */
export function drawGacha(save: SaveData, faction: FactionConfig, id: string, want: number, nowMs: number = Date.now(), rand: () => number = Math.random): { ok: true; results: (BuyResult & { ok: true })[] } | { ok: false; reason: string } {
  const st = gachaDrawState(save, faction, id, want, nowMs);
  if (st.reason) return { ok: false, reason: st.reason };
  const results: (BuyResult & { ok: true })[] = [];
  const tiers: (GachaBall | null)[] = [];
  for (let i = 0; i < st.n; i++) {
    const r = buyShopItem(save, faction, id, nowMs, rand, undefined, sureMinTier(st.n, i, tiers)); // 10회 = 레어 이상 1개 확정
    if (!r.ok) break; // 판정을 먼저 했으니 오지 않는다
    results.push(r);
    tiers.push(gachaBallOf(r, save.factionId));
  }
  return { ok: true, results };
}

/** 상세 확률 표 한 줄: p = 확률(0~1). grade = 장비 등급 색 */
export interface GachaOddsRow { name: string; p: number; grade?: string }
export interface GachaOddsPart { title: string; rows: GachaOddsRow[]; note?: string; /** 제목 색 (특성 티어) */ grade?: string }

/** 확률 글: 소수 둘째 자리까지 ("14.67%", "70%") */
export const oddsText = (p: number): string => `${Math.round(p * 10000) / 100}%`;

const noted = (parts: GachaOddsPart[], note: string): GachaOddsPart[] => parts.map((x, i) => (i === 0 ? { ...x, note } : x));
/** 등급 뽑기의 확정 한 줄: '10회 뽑기는 레어 이상 1개 확정' */
export const sureRare = (): string => sureText(GEAR_GRADE_NAMES[GEAR_GRADES[BALANCE.provisional.gacha.sure.tier - 1]!]);

/** 뽑기 품목의 실제 확률 표. 타일 = 타일마다(묶음 확률 ÷ 묶음 장수) · 특성 = 티어마다(남은 티어 확률 ÷ 그 티어에 남은 수) · 각인석 = 등급 / 효과(따로 굴림) */
export function gachaOdds(save: Pick<SaveData, 'shared' | 'factionId' | 'tiles'>, id: string): GachaOddsPart[] {
  const fid = save.factionId;
  switch (getGoldItem(id)?.kind) {
    case 'tileDraw': {
      const parts = Object.entries(tileDrawOdds(fid, false)).map(([g, p]) => {
        const pool = tileDrawGroup(g, fid);
        return { title: `${TILE_DRAW_GROUP_NAMES[g] ?? g} ${oddsText(p)}`, rows: pool.map((t) => ({ name: tileName(t, fid), p: p / pool.length })) };
      });
      const first = save.tiles.draws === 0 ? Object.entries(tileDrawOdds(fid, true)) : [];
      const sureTile = sureText(TILE_DRAW_GROUP_NAMES[Object.keys(GACHA_BALL_TILE_GROUPS).find((g) => GACHA_BALL_TILE_GROUPS[g] === BALANCE.provisional.gacha.sure.tier)!]!);
      const sure = first.length === 1 ? first[0]![0] : null; // 첫 뽑기 확정 묶음
      return sure ? noted(parts, `첫 뽑기 1회는 ${TILE_DRAW_GROUP_NAMES[sure] ?? sure} 타일 확정 · ${sureTile}`) : noted(parts, sureTile);
    }
    case 'traitDraw': {
      const pool = traitDrawPool(save);
      const odds = traitTierOdds(pool);
      return DETACH_TIERS.map((tier, i) => {
        const p = odds[tier] ?? 0;
        const left = pool.filter((id) => getDetachTrait(id)!.tier === tier).length;
        const grade = tierGrade(tier);
        return {
          title: `${GEAR_GRADE_NAMES[grade]} ${oddsText(p)}`,
          grade,
          rows: DETACH_TRAITS.filter((t) => t.tier === tier).map((t) => ({ name: `${t.name} · ${detachEffectText(t)}${pool.includes(t.id) ? '' : ' (보유)'}`, p: pool.includes(t.id) ? p / left : 0, grade })),
          ...(i === 0 ? { note: '가진 특성은 나오지 않습니다. 다 모은 등급의 확률은 남은 등급이 비율대로 나눠 가집니다 · ' + sureRare() } : {}),
        };
      });
    }
    case 'engraveDraw': {
      const w = BALANCE.provisional.gacha.engraveDraw.grades;
      const sum = GEAR_GRADES.reduce((a, g) => a + (w[g] ?? 0), 0);
      const grades = GEAR_GRADES.filter((g) => (w[g] ?? 0) > 0);
      return [
        { title: '등급', note: sureRare(), rows: grades.map((g) => ({ name: GEAR_GRADE_NAMES[g], p: w[g]! / sum, grade: g })) },
        // 효과 이름 = 효과 글에서 수치만 뺀 것
        { title: '효과', rows: ENGRAVE_EFFECTS.map((e) => ({ name: engraveEffectText(engraveId(e, grades[0]!), fid).replace(/ \+.*$/, ''), p: 1 / ENGRAVE_EFFECTS.length })) },
      ];
    }
    case 'petTraitDraw': {
      const pool = petTraitDrawPool(save.shared.pets);
      return [{ title: '펫 공통 특성', rows: PET_TRAIT_KINDS.map((k) => {
        const best = bestPetTrait(save.shared.pets, k);
        return { name: `${petTraitName(k, fid)}${best ? ` +${best.plus}` : ''}`, p: pool.includes(k) ? 1 / pool.length : 0 };
      }), note: `가진 특성이 나오면 강화 +1 · +${BALANCE.provisional.pets.common.maxPlus} 특성은 나오지 않습니다` }];
    }
    default: return [];
  }
}

/** 뽑은 것 하나의 구슬 티어 (GDD 5-3, 사용자 2026-12-22): 특성 = 티어 · 각인석 = 등급 · 타일 = 묶음 · 그 밖 = 뽑기 종류의 ball. 못 정하면 null(빨강 구슬) */
export function gachaBallOf(r: Pick<BuyResult & { ok: true }, 'id' | 'trait' | 'engrave' | 'tile'>, factionId: string): GachaBall | null {
  if (r.trait) return getDetachTrait(r.trait)?.tier ?? null;
  if (r.engrave) return GACHA_BALL_GRADES[parseEngraveId(r.engrave)?.grade ?? ''] ?? null;
  if (r.tile) {
    const g = Object.keys(GACHA_BALL_TILE_GROUPS).find((x) => tileDrawGroup(x, factionId).includes(r.tile!));
    return g ? GACHA_BALL_TILE_GROUPS[g]! : null;
  }
  return GACHA_LOOKS[getGoldItem(r.id)?.kind ?? '']?.ball ?? null;
}

/** 뽑은 결과 전체의 구슬 = 가장 높은 티어 (10회도 구슬 하나 — "10개 중 가장 좋은 티어 기준으로") */
export function gachaBall(results: readonly Pick<BuyResult & { ok: true }, 'id' | 'trait' | 'engrave' | 'tile'>[], factionId: string): GachaBall | null {
  return results.reduce<GachaBall | null>((best, r) => {
    const b = gachaBallOf(r, factionId);
    return b !== null && (best === null || b > best) ? b : best;
  }, null);
}

/** 장면 제목 아래 한 줄: 나오는 종류·등급 */
export function gachaLine(save: Pick<SaveData, 'shared' | 'factionId' | 'tiles'>, id: string): string {
  switch (getGoldItem(id)?.kind) {
    case 'tileDraw': return `모험 타일 · ${Object.keys(tileDrawOdds(save.factionId, false)).map((g) => TILE_DRAW_GROUP_NAMES[g] ?? g).join('·')}`;
    case 'traitDraw': return `탈착 특성 ${DETACH_TRAITS.length}종 · ${DETACH_TIERS.map((t) => GEAR_GRADE_NAMES[tierGrade(t)]).join('·')} · 중복 없음`;
    case 'engraveDraw': return `${GEAR_GRADES.filter((g) => (BALANCE.provisional.gacha.engraveDraw.grades[g] ?? 0) > 0).map((g) => GEAR_GRADE_NAMES[g]).join('·')} · 효과 ${ENGRAVE_EFFECTS.length}종`;
    case 'petTraitDraw': return `펫 공통 특성 ${PET_TRAIT_KINDS.length}종 · 가진 특성은 강화 +1`;
    default: return '';
  }
}
