// 무기 스킨 (GDD 5-2): 되어 본 진화체의 무기 목록·지금 몸의 무기·끼우기

import { FACTIONS, getFaction } from '../data/factions';
import { charArt } from '../data/art/manifest';
import { WEAPON_KINDS, weaponKindOf } from '../data/art/rig/pose';
import { roomOf } from '../engine/faction';
import type { Gender } from '../engine/gender';
import { artSkinOf, artTierIndexOf, reachedTiers } from './skins';
import type { SaveData } from './types';

/** 이 종족이 1~tier 단계에서 손에 든 무기 */
function weaponsUpTo(factionId: string, tier: number, gender: Gender): string[] {
  const f = getFaction(factionId);
  return Array.from({ length: tier }, (_, i) => weaponKindOf(charArt(f.id, i, roomOf(f).characterArt, '/', undefined, undefined, null, undefined, gender).rig?.look)).filter((k): k is string => k !== null);
}

/** 가진 무기 스킨 (GDD 5-2 '무기 스킨'): 되어 본 진화체·단계의 무기, 같은 무기는 하나. 두 트랙 공용. 테스트 모드 = 모든 종족·단계의 무기 */
export function ownedWeaponSkins(save: SaveData, test = false): string[] {
  const reached = test ? new Map(FACTIONS.map((f) => [f.id, Math.max(f.tierNames.length, f.ascension.artTier ?? 0)])) : reachedTiers(save);
  const have = new Set([...reached].flatMap(([id, tier]) => weaponsUpTo(id, tier, save.gender)));
  return WEAPON_KINDS.map((w) => w.id).filter((id) => have.has(id));
}

/** 지금 몸이 원래 든 무기 (무기 스킨 빼고). null = 무기가 없거나 따로 못 바꾸는 몸 */
export function bodyWeaponOf(save: SaveData): string | null {
  return weaponKindOf(charArt(save.factionId, artTierIndexOf(save), roomOf(getFaction(save.factionId)).characterArt, '/', undefined, undefined, artSkinOf({ ...save, weaponSkin: null }), undefined, save.gender).rig?.look);
}

/** 무기 스킨 끼우기 (null = 지금 몸의 무기). 가진 무기만. 겉모습만 바뀐다 */
export function equipWeaponSkin(save: SaveData, id: string | null, opts: { test?: boolean } = {}): boolean {
  if (id !== null && !ownedWeaponSkins(save, opts.test).includes(id)) return false;
  save.weaponSkin = id;
  return true;
}
