// 형식 변환: 옛 단계 외형·특수 바스트로데·도감 외형

import { tryGetForm } from '../data/evolution';
import { SPECIAL_ELEMENT_IDS } from '../data/elements';
import { pickFormLook, pickTierLook } from '../engine/evolution/tierLook';
import { lookCellOfSkin, lookCells, lookDexKey, lookSkinOf, lookUnitTable, recordLookDex } from '../engine/evolution/lookDex';
import { FACTIONS, getFaction } from '../data/factions';
import { TITLES, titleForFaction } from '../data/titles';
import type { SaveData, TrackKey } from './types';
import { isRec } from './util';
import { forEachTrack } from './tracks';

/** C.106 (형식 32): 옛 4단계 일반 특수 속성 진화체 id → 같은 속성 히든 특수형 id. 표에 그 특수형이 있을 때만 */
export function remapSpecialVastoId<T extends string | null | undefined>(id: T): T {
  // 옛 5단계 트리 id 끼리의 변환이라 지금 진화체 표(C.220 4단계)로 확인하지 않는다 — 옛 특수 속성 바스트로데 t4:<혈·독·허>만
  if (typeof id !== 'string' || !/^t4:[a-z]+$/.test(id) || !SPECIAL_ELEMENT_IDS.includes(id.slice(3))) return id;
  return `h4:special:${id.slice(3)}` as T;
}

/** 형식 33: 트랙마다 단계 외형을 채운다. 종족 설정 표에 없는 단계·종족은 null */
export function migrateTierLooks(save: SaveData): void {
  const tracks = [save, ...(Array.isArray(save.otherTracks) ? save.otherTracks : [])] as Partial<Pick<SaveData, TrackKey>>[];
  for (const t of tracks) {
    const e = t.evolution;
    if (!e || typeof e !== 'object' || typeof t.factionId !== 'string') continue;
    const form = typeof e.formId === 'string' ? tryGetForm(e.formId) : undefined;
    const ev = e.ev && typeof e.ev === 'object' ? e.ev : null;
    let look: string | null = null;
    if (form && ev && typeof e.tierIndex === 'number') {
      try {
        look = pickTierLook(getFaction(t.factionId), e.tierIndex + 1, ev, form);
      } catch {
        look = null;
      }
    }
    e.look = look;
  }
}

/** 형식 35: 5단계 트랙의 진화체 외형을 채운다. 이미 외형이 있는 트랙·표에 없는 진화체는 그대로 */
export function migrateFormLooks(save: SaveData): void {
  const tracks = [save, ...(Array.isArray(save.otherTracks) ? save.otherTracks : [])] as Partial<Pick<SaveData, TrackKey>>[];
  for (const t of tracks) {
    const e = t.evolution;
    if (!e || typeof e !== 'object' || typeof t.factionId !== 'string' || typeof e.formId !== 'string') continue;
    const form = tryGetForm(e.formId);
    if (!form || typeof e.stageSeed !== 'number') continue;
    try {
      const look = pickFormLook(getFaction(t.factionId), form.id, e.stageSeed);
      if (look !== null) e.look = look;
    } catch {
      // 모르는 종족은 건드리지 않는다
    }
  }
}

export function migrateSpecialVasto(save: SaveData): void {
  const m = remapSpecialVastoId;
  const tracks = [save, ...(Array.isArray(save.otherTracks) ? save.otherTracks : [])] as Partial<Pick<SaveData, TrackKey>>[];
  for (const t of tracks) {
    const e = t.evolution;
    if (e && typeof e === 'object') {
      e.formId = m(e.formId);
      if (Array.isArray(e.formHistory)) e.formHistory = e.formHistory.map(m);
    }
    const log = t.runLog;
    if (!log) continue;
    for (const r of log.tiers?.evolutions ?? []) {
      r.formId = m(r.formId);
      r.toFormId = m(r.toFormId);
      r.fromFormId = m(r.fromFormId);
    }
    for (const r of log.rebirths ?? []) r.prevFormId = m(r.prevFormId);
    for (const r of log.rankBattles ?? []) r.formId = m(r.formId);
    for (const r of log.towerBattles ?? []) r.formId = m(r.formId);
  }
  if (Array.isArray(save.formDex)) save.formDex = [...new Set(save.formDex.map(m))];
  if (Array.isArray(save.titles)) {
    for (const u of save.titles) {
      // 종족별로 나뉜 칭호: 해금한 종족이 옛 id 의 종족이 아니면, 그 id 에서 갈라진(splitFrom) 그 종족 칭호로
      const fid = u.snapshot?.factionId ?? save.factionId;
      const def = TITLES.find((d) => d.id === u.titleId);
      if (def && !titleForFaction(def, fid)) u.titleId = TITLES.find((d) => d.splitFrom?.includes(u.titleId) && titleForFaction(d, fid))?.id ?? u.titleId;
      if (u.snapshot) u.snapshot.formId = m(u.snapshot.formId);
    }
  }
}

/** 형식 90 → 91 (C.470): lookDex 복원. ① 진화체로 정한 칸(히든 — 모델이 진화체로 정해짐)은 formDex 에 있으면 발견 ② 모델 칸은 트랙마다 지금 외형(evolution.look, 예 wyrmwater)과
 *  지금 진화체로 (모델, 색) 복원. 지난 진화의 외형은 남아 있지 않아(런 로그 진화 기록에 외형이 없었다) 복원 못 하면 formDex(속성)만 남고 모델은 미발견. 종족 분기 없음 — 종족 설정 tierLooks 만 본다 */
export function migrateLookDex(save: SaveData): void {
  const dex = Array.isArray(save.lookDex) ? save.lookDex.filter((x): x is string => typeof x === 'string') : [];
  save.lookDex = dex;
  const formDex = Array.isArray(save.formDex) ? save.formDex : [];
  for (const fac of FACTIONS) {
    for (const tier of Object.keys(fac.tierLooks ?? {}).map(Number)) {
      for (const cell of lookCells(fac, tier)) if (cell.fixed && formDex.includes(cell.key)) {
        const k = lookDexKey(cell.model, cell.key);
        if (!dex.includes(k)) dex.push(k);
      }
    }
  }
  forEachTrack(save, (t) => {
    if (!isRec(t) || !isRec(t.evolution) || typeof t.evolution.formId !== 'string') return;
    const form = tryGetForm(t.evolution.formId);
    const fac = FACTIONS.find((f) => f.id === t.factionId);
    if (!form || !fac) return;
    const look = typeof t.evolution.look === 'string' ? t.evolution.look : null;
    const cell = lookCellOfSkin(fac, form.tier, look);
    if (cell && cell.forms.some((f) => f.id === form.id) && lookSkinOf(lookUnitTable(fac, form.tier)!, cell.model, form) === look) recordLookDex(save, fac, form, look);
  });
}
