// 떠돌이 상인(우라하라) 만남·만료

import { featureUnlocked } from '../engine/unlocks';
import type { ExpeditionState } from '../engine/expedition';
import { getFaction } from '../data/factions';
import { queueGuide } from '../engine/tutorial';
import { getWandererItem } from '../data/shop';
import { firstVisitStock, rollWandererStock, rollWandererTier, wandererCellRng, wandererHereAt, wandererLeaveAt, type WandererVisit } from '../engine/wanderer';
import { tileDrawGroup } from '../shop';
import type { SaveData } from './types';
import { gearUnlocked, petsUnlocked, weaponUnlocked } from './unlocks';

/** 우라하라 (GDD 5-5, C.549): 원정 귀환 때는 머무는 시간이 끝났으면 떠나보내기만 한다 (등장은 모험 중 마주침 — meetWanderer) */
export function settleWanderer(save: SaveData, nowMs: number): void {
  expireWanderer(save, nowMs);
}

/** 우라하라가 지금 와 있나 (GDD 5-5): 방문이 있고 마주친 뒤 15분 전 */
export function wandererHere(save: Pick<SaveData, 'shared'>, nowMs: number = Date.now()): boolean {
  return wandererHereAt(save.shared.wanderer, nowMs);
}

/** 머무는 시간이 끝났으면 떠나보낸다 (GDD 5-5): 런 로그 leave(at = 떠난 시각). 떠났으면 true — 부른 쪽이 저장·화면 갱신 */
export function expireWanderer(save: SaveData, nowMs: number = Date.now()): boolean {
  const v = save.shared.wanderer.visit;
  if (!v || wandererHereAt(save.shared.wanderer, nowMs)) return false;
  save.runLog.wanderer.push({ at: Math.min(nowMs, wandererLeaveAt(v)), factionId: save.factionId, kind: 'leave', tier: v.tier, unsold: v.stock.filter((x) => !x.sold).length });
  save.shared.wanderer.visit = null;
  return true;
}

/** 우라하라 첫 안내가 떠 있는 동안은 남은 시간이 줄지 않는다 (GDD 5-5): 지난번 부른 뒤 흐른 만큼 마주친 시각을 뒤로 민다. 이미 떠난 방문은 되살리지 않는다 */
export function holdWanderer(save: Pick<SaveData, 'shared'>, fromMs: number, nowMs: number): void {
  const v = save.shared.wanderer.visit;
  if (v && nowMs > fromMs && wandererHereAt(save.shared.wanderer, fromMs)) v.at += nowMs - fromMs;
}

/** 모험 중 우라하라와 마주쳤다 (GDD 5-5, C.549 — 엔진 이벤트 wanderer-meet 를 받은 화면이 부른다): 이 순간부터 15분 시장에 와 있다.
 *  품목은 기존 규칙 그대로 오는 순간 뽑는다(원정 시드·바퀴·칸으로 재현 가능, 펫 해금 전 펫 알 빼기). 런 로그 wanderer arrive(lap·cell).
 *  이미 와 있으면 아무것도 안 하고 null (엔진이 이미 막지만 한 번 더) */
export function meetWanderer(save: SaveData, exp: Pick<ExpeditionState, 'seed' | 'runId'> & { difficulty?: number }, m: { lap: number; cell: number; at: number }): WandererVisit | null {
  expireWanderer(save, m.at);
  if (save.shared.wanderer.visit) return null;
  const rand = wandererCellRng(exp.seed, m.lap, m.cell, 1);
  const tier = rollWandererTier(rand, exp.difficulty); // 높은 ★ 일수록 높은 티어 (C.681, 사용자 2026-12-07)
  // 펫이 열리기 전(첫 환생 전)에는 펫 품목이 목록에 안 나온다 (GDD 241-0, C.408)
  // 정해진 펫·타일 품목(C.684): 이미 가진 펫·이 종족이 못 쓰는 타일은 그 칸에 안 뜬다
  const petsOpen = petsUnlocked(save);
  const gearOpen = gearUnlocked(save);
  const weaponOpen = weaponUnlocked(save);
  const accOpen = featureUnlocked(save, 'accessory');
  const smithOpened = featureUnlocked(save, 'smith');
  const rarePool = tileDrawGroup('rare', save.factionId);
  const skip = (id: string): boolean => {
    const w = getWandererItem(id);
    if (w?.kind === 'pet') return !petsOpen || (w.item !== undefined && (save.shared.pets.owned[w.item] !== undefined || !getFaction(save.factionId).pets.includes(w.item)));
    if (w?.kind === 'rareTile') return !save.tiles.unlocked || (w.item !== undefined && !rarePool.includes(w.item)); // 타일 해금 전에는 안 나온다 (GDD 5-5)
    // 장비·무기 해금 전에는 그 품목이 목록에 안 나온다 (C.840, GDD 10-2 — 장비 = 장비 품목 · 무기 = 각인석·제련석, 따로 판정)
    if (w?.kind === 'gear') return !gearOpen || (!accOpen && w.item?.startsWith('accessory') === true); // 장신구 = 해방 클리어 뒤
    if (w?.kind === 'blueprint') return !smithOpened || (!accOpen && w.item?.startsWith('bp:accessory') === true); // 설계도 = 대장장이가 열린 뒤
    if (w?.kind === 'engrave' || w?.kind === 'refine') return !weaponOpen;
    return false;
  };
  // 처음 마주친 방문 (GDD 5-5 v6.333, C.618): 품목 고정(provisional)·모두 반값 + 방(홈)에 돌아오면 우라하라 안내. 한 번만(shared.wanderer.met)
  const first = !save.shared.wanderer.met;
  const stock = first ? firstVisitStock(skip) : rollWandererStock(tier, rand, skip);
  const visit: WandererVisit = { at: m.at, runId: exp.runId, tier, stock, ...(first ? { first: true as const } : {}) };
  save.shared.wanderer.visit = visit;
  save.shared.wanderer.met = true;
  if (first) queueGuide(save.help, 'wanderer-intro');
  save.runLog.wanderer.push({ at: m.at, factionId: save.factionId, kind: 'arrive', tier, runId: exp.runId, lap: m.lap, cell: m.cell, ...(first ? { first: true as const } : {}) });
  return visit;
}
