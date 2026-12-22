// 타일 합성·덱 보정

import { BALANCE } from '../config/balance';
import { baseTilesFor, deckTilesFor, getTile, upgradeIdOf } from '../data/tiles';
import type { SaveData, TileStock } from './types';

export type SynthResult = { ok: true; upgradedId: string; /** 서로 다른 재료 → 무작위 '+' (GDD 6-6 v6.375) */ random?: true } | { ok: false; reason: string };

/** 같은 타일 synthCost(3)장 합성 (옛 호출 — synthesizeTiles 의 같은 타일 경우) */
export function synthesizeTile(save: SaveData, tileId: string): SynthResult {
  return synthesizeTiles(save, Array.from({ length: BALANCE.provisional.tileVariants.synthCost }, () => tileId));
}

/** 이 종족의 합성 재료가 되는 바탕 타일인가 (상위·이벤트·메아리·다른 종족 타일 아님) */
function synthMaterialOk(factionId: string, tileId: string): boolean {
  try {
    return upgradeIdOf(tileId) !== null && deckTilesFor(factionId).some((t) => t.id === tileId);
  } catch {
    return false;
  }
}

/** 무작위 합성 결과 후보 (GDD 6-6 v6.375): 이 종족의 합성 가능한 바탕 타일의 '+' 타일 전부 — 균등 */
export function synthRandomPool(factionId: string): string[] {
  return baseTilesFor(factionId).filter((t) => synthMaterialOk(factionId, t.id)).map((t) => upgradeIdOf(t.id)!);
}

/** 합성 창 결과 칸 (GDD 6-6 v6.375): 재료 칸이 덜 찼으면 none · 같은 타일 3장 = 그 타일 '+' · 하나라도 다르면 random('?') */
export type SynthPreview = { kind: 'none' } | { kind: 'same'; upgradedId: string } | { kind: 'random' };
export function synthPreview(factionId: string, ids: readonly (string | null)[]): SynthPreview {
  const cost = BALANCE.provisional.tileVariants.synthCost;
  const got = ids.filter((x): x is string => typeof x === 'string');
  if (got.length < cost || !got.every((id) => synthMaterialOk(factionId, id))) return { kind: 'none' };
  return got.every((id) => id === got[0]) ? { kind: 'same', upgradedId: upgradeIdOf(got[0]!)! } : { kind: 'random' };
}

/** 타일 합성 (GDD 6-6 v6.375, 사용자 2026-12-05 "같은 블록 3개 넣으면 그 블록 +로 바뀌고, 서로 다른 블록 3개 넣으면, ?로 띄우고 랜덤 +블록 나오게 해"):
 *  재료 칸 synthCost(3)장 — 모두 같은 타일이면 그 타일의 '+', 하나라도 다르면 이 종족 '+' 타일 중 균등 무작위 1장(rand 주입 — 시험은 시드 난수로 재현).
 *  재료는 장수만큼 가방에서 빠진다(같은 타일을 두 칸에 넣으면 2장) */
export function synthesizeTiles(save: SaveData, ids: readonly string[], rand: () => number = Math.random): SynthResult {
  const cost = BALANCE.provisional.tileVariants.synthCost;
  if (ids.length !== cost) return { ok: false, reason: `타일 ${cost}장이 필요합니다` };
  for (const id of ids) {
    try {
      getTile(id);
    } catch {
      return { ok: false, reason: '모르는 타일입니다' };
    }
    if (!synthMaterialOk(save.factionId, id)) return { ok: false, reason: '합성할 수 없는 타일입니다' };
  }
  const need = new Map<string, number>();
  for (const id of ids) need.set(id, (need.get(id) ?? 0) + 1);
  for (const [id, n] of need) if ((save.tiles.collection[id] ?? 0) < n) return { ok: false, reason: ids.every((x) => x === ids[0]) ? `같은 타일 ${cost}장이 필요합니다` : '가진 장수가 모자랍니다' };
  const pv = synthPreview(save.factionId, ids);
  let up: string;
  if (pv.kind === 'same') up = pv.upgradedId;
  else {
    const pool = synthRandomPool(save.factionId);
    if (pool.length === 0) return { ok: false, reason: '합성할 수 없는 타일입니다' };
    up = pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))]!;
  }
  for (const [id, n] of need) save.tiles.collection[id] = (save.tiles.collection[id] ?? 0) - n;
  save.tiles.collection[up] = (save.tiles.collection[up] ?? 0) + 1;
  return { ok: true, upgradedId: up, ...(pv.kind === 'random' ? { random: true } : {}) };
}

/**
 * 타일 안내 합성 따라 하기 재료 (GDD 13-6 v6.568, C.854): 이 종족의 합성 가능한 바탕 타일 중 synthCost 장 이상 가진 것이 있으면 그 타일(지급 없음),
 * 없으면 시작 타일 중 첫 합성 가능 타일을 guideSynthGrant 장 1번만 준다(안내 상태 'tile-synth-grant' = done 으로 한 번). 돌려주는 값 = 재료로 쓸 타일 id (없으면 null)
 */
export function tileGuideSynthTile(save: Pick<SaveData, 'tiles' | 'help' | 'factionId'>): string | null {
  const cost = BALANCE.provisional.tileVariants.synthCost;
  const bases = baseTilesFor(save.factionId).filter((t) => synthMaterialOk(save.factionId, t.id)).map((t) => t.id);
  const have = bases.find((id) => (save.tiles.collection[id] ?? 0) >= cost);
  if (have) return have;
  const pick = BALANCE.provisional.expedition.starterTiles.find((id) => bases.includes(id)) ?? bases[0] ?? null;
  if (!pick || save.help.guides['tile-synth-grant'] === 'done') return pick;
  save.help.guides['tile-synth-grant'] = 'done';
  save.tiles.collection[pick] = (save.tiles.collection[pick] ?? 0) + BALANCE.provisional.tileVariants.guideSynthGrant;
  return pick;
}

/** 합성할 수 있는 타일인가 (보유 수량 무관) */
export function canSynthesize(tileId: string): boolean {
  const t = getTile(tileId);
  return !t.upgradeOf && upgradeIdOf(tileId) !== null;
}

/** 점검 도구·봇·시험이 쓰는 고정 '보상 타일 목록' (C.140 전 덱 규칙 그대로): 이 종족이 쓰는 타일만, 보유 수량 이내로, size 장. 고른 목록(deck)이 비면 보유량 순으로 채운다.
 *  게임은 덱이 없다(GDD 85장 11번) — 출발 때 가진 타일 전부(ownedTileList)를 손에 쥐고 놓은 타일이 보상 목록이 된다 */
export function sanitizeDeck(stock: Pick<TileStock, 'collection'> & { deck?: readonly string[] }, factionId: string, size: number = BALANCE.provisional.expedition.deckSize): string[] {
  const options = deckTilesFor(factionId).map((t) => t.id);
  const used: Record<string, number> = {};
  const deck: string[] = [];
  for (const id of stock.deck ?? []) {
    if (deck.length >= size || !options.includes(id)) continue;
    if ((used[id] ?? 0) >= (stock.collection[id] ?? 0)) continue;
    used[id] = (used[id] ?? 0) + 1;
    deck.push(id);
  }
  if (deck.length === 0) {
    for (let round = 0; deck.length < size; round++) {
      let added = false;
      for (const id of options) {
        if (deck.length < size && (stock.collection[id] ?? 0) > round) {
          deck.push(id);
          added = true;
        }
      }
      if (!added) break;
    }
  }
  return deck;
}
