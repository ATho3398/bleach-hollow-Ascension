// 치장·스킨 입기, 시작 모습, 캐릭터 이름·성별

import { skinAllowedNow } from '../engine/skinLock';
import { skinUnlocksDue } from '../engine/skinUnlock';
import type { IdentityRecord } from '../engine/runLog';
import { getFaction } from '../data/factions';
import { tryGetTranscendent } from '../data/transcendents';
import { EMPTY_LOOK, lookHasOwnArt, MOSAIC_LOOK_PREFIX, withWeaponSkin } from '../data/art/manifest';
import type { FactionConfig } from '../engine/faction';
import { parseGender, type Gender } from '../engine/gender';
import { checkName } from '../engine/playerName';
import { canWear, parseTierLookId, tierLookTiers, transcendentOfAnyLook, validTierLook } from '../data/skins';
import { skinItemId } from '../data/shop';
import { tryGetForm } from '../data/evolution';
import { allTracks, maxTierReached } from './tracks';
import type { SaveData } from './types';

/** 그림 단계 (0부터, 그림 키 char.<종족>.<n+1>·성별 그림 단계와 같은 수): 아란칼화를 깨 외형이 바뀌는 종족(ascension.lookChange)은 ascension.artTier, 그 밖에는 육성 단계 (GDD 126장 3, C.220) */
export function artTierIndexOf(t: Pick<SaveData, 'evolution' | 'factionId'>): number {
  const A = getFaction(t.factionId).ascension;
  return t.evolution.ascended && A.lookChange && A.artTier !== undefined ? A.artTier - 1 : t.evolution.tierIndex;
}

/** 속성 스킨 받기 (GDD 15절 '속성 스킨', C.850): 지금 캐릭터 트랙이 숨은 조건(속성 누적 흡수)을 채운 스킨을 보유 목록에 넣고 런 로그에 남긴다.
 *  홈(방)에 올 때 부른다. 돌려주는 값 = 이번에 새로 얻은 스킨 id(없으면 빈 목록) — 한 번 얻으면 다시 안 나온다(창은 한 번만) */
export function claimSkinUnlocks(save: SaveData, nowMs: number): string[] {
  if (save.transcendentId) return [];
  const life = save.evolution.lifeElementAbsorbs;
  const due = skinUnlocksDue(save.factionId, life, save.shared.cosmetics);
  for (const s of due) {
    save.shared.cosmetics.push(skinItemId(s.id));
    (save.runLog.skinUnlocks ??= []).push({ at: nowMs, skinId: s.id, element: s.unlockElement!, absorbs: life?.[s.unlockElement!] ?? 0, tierIndex: save.evolution.tierIndex });
  }
  return due.map((s) => s.id);
}

/** 이름·성별을 정한다 (GDD 199장 6~8, C.326): 이름은 규칙(checkName)에 맞을 때만. 바뀌었으면 슬롯 기록에 남긴다. 받아들였으면 true */
export function setIdentity(save: SaveData, name: string, gender: Gender, source: IdentityRecord['source'], nowMs: number = Date.now()): boolean {
  const c = checkName(name);
  if (!c.ok) return false;
  const g = parseGender(gender);
  if (save.name === c.name && save.gender === g && source === 'settings') return true;
  save.name = c.name;
  save.gender = g;
  (save.slotLog.identities ??= []).push({ at: nowMs, name: c.name, gender: g, source, factionId: save.factionId, tierIndex: save.evolution.tierIndex });
  return true;
}

/** 이어할 때 이름·성별 창을 띄워야 하는가 (옛 세이브 — GDD 199장 8) */
export function needsIdentity(save: Pick<SaveData, 'name'>): boolean {
  return save.name === null;
}

/** 종족마다 되어 본 가장 높은 단계(1부터) — 두 트랙·합체로 사라진 캐릭터·도감에서 읽는다. 환생·합체 뒤에도 줄지 않는다. 그 종족을 키운 적이 없으면 없음 */
export function reachedTiers(save: SaveData): Map<string, number> {
  const out = new Map<string, number>();
  const add = (factionId: string, tier: number) => out.set(factionId, Math.max(out.get(factionId) ?? 0, tier));
  for (const t of allTracks(save)) {
    add(t.factionId, maxTierReached(t) + 1);
    add(t.factionId, artTierIndexOf(t) + 1); // 깬 뒤 그림 단계 (아란칼)
  }
  for (const f of save.slotLog.fusions) for (const c of f.characters) add(c.factionId, c.tierIndex + 1);
  // 진화체 도감은 종족 구분이 없다 — 한 종족만 키운 슬롯이면 그 종족 것
  if (out.size === 1) for (const id of save.formDex) add(save.factionId, tryGetForm(id)?.tier ?? 1);
  return out;
}

/** 스킨 입기/벗기 (GDD 26-5·25-9). 이 종족이 입을 수 없거나 보유(상점에서 산 것)하지 않은 스킨이면 false(바뀌지 않는다). null = 기본(진화체)으로 되돌리기 */
/** 그림에 쓰는 스킨 id: 입은 스킨이 먼저, 없으면 진화 때 정해진 단계 외형 (GDD 53) */
export function artSkinOf(s: Pick<SaveData, 'skin' | 'evolution'> & Partial<Pick<SaveData, 'transcendentId' | 'weaponSkin'>>): string | null {
  // 초월자 트랙 (GDD 12-4, C.430·C.505): 진화체 그림을 빌리지 않는다 — 지금 입은 초월자 외형·인간형 스킨(v6.052 현현·디버깅, C.443)이 실제 그림으로 풀리면 그것,
  // 아니면 초월자 데이터 그림 키(art)·조각 모델(C.431), 그것도 그림이 없으면 빈 자리(EMPTY_LOOK = 카드 창과 같은 자리 표시)
  const def = s.transcendentId ? tryGetTranscendent(s.transcendentId) : undefined;
  if (def) {
    const own = [transcendentOfAnyLook(s.skin) ? s.skin! : null, def.art ?? null, def.model ? `${MOSAIC_LOOK_PREFIX}${def.id}` : null];
    return own.find((k): k is string => !!k && lookHasOwnArt(k)) ?? EMPTY_LOOK;
  }
  return withWeaponSkin(s.skin ?? s.evolution.look ?? null, s.weaponSkin); // 무기 스킨 (GDD 5-2)
}

/** 지금 트랙의 방 키 (GDD 12-4 v6.032, C.432): 초월자 데이터 room — 없으면 null(종족 방) */
export function roomKeyOf(s: Partial<Pick<SaveData, 'transcendentId'>>): string | null {
  return (s.transcendentId ? tryGetTranscendent(s.transcendentId)?.room : undefined) ?? null;
}

/** 스킨 입기. 모델 고르기 전용 외형 (C.434, GDD 17절 v6.036): 단계 모델(tier:)은 테스트 모드에서만, 초월자 외형(transcendent:)은 이 슬롯이 그 초월자를 얻었거나 테스트 모드 */
export function equipSkin(save: SaveData, skinId: string | null, opts: { test?: boolean } = {}): boolean {
  // 초월자 전투 방식 = 스킨 잠금 (GDD 12-4 v6.093, C.465): 전투 기반이 초월자면 그 초월자·그 전투 모드 모델끼리만 (테스트 모드 가방도 같음 — 테스트 패널은 따로 자유)
  if (!skinAllowedNow(save, skinId)) return false;
  const tr = transcendentOfAnyLook(skinId); // 초월자 외형·인간형 스킨 (GDD 12-4 v6.052) — 그 초월자를 얻었거나 테스트 모드
  if (skinId !== null && validTierLook(save.factionId, skinId)) {
    // 합친 단계 스킨(종족 설정 tierSkinMerge)은 묶음의 한 단계라도 되어 봤으면, 그 밖의 단계 모델은 테스트 모드에서만
    const merged = tierLookTiers(save.factionId).find((t) => t.tier === parseTierLookId(skinId)!.tier)?.merged;
    if (!opts.test && !merged?.some((n) => n <= (reachedTiers(save).get(save.factionId) ?? 0))) return false;
  } else if (skinId !== null && tr) {
    if (!opts.test && !save.transcendentDex.some((x) => x.id === tr.id)) return false;
  } else if (skinId !== null && (!canWear(save.factionId, skinId) || !save.shared.cosmetics.includes(skinItemId(skinId)))) return false;
  save.skin = skinId;
  return true;
}

/** 새 세이브 시작 외형 추첨 (GDD 51): 기본(null) + 종족 설정 startLooks 중 입을 수 있는 스킨을 균등하게 하나. rnd = 0 이상 1 미만 난수 */
export function pickStartLook(faction: Pick<FactionConfig, 'id' | 'startLooks'>, rnd: number): string | null {
  const looks = (faction.startLooks ?? []).filter((id) => canWear(faction.id, id));
  const i = Math.min(looks.length, Math.max(0, Math.floor(rnd * (looks.length + 1))));
  return i === 0 ? null : looks[i - 1]!;
}

/** 뽑은 외형을 새 세이브에 입힌다: 스킨을 보유 목록에 넣고 장착(기본 외형 null 이면 스킨은 그대로). 외형은 그림만 — 능력치 편향 없음 (GDD 78, C.132).
 *  환생·트랙 만들기는 부르지 않는다(외형 유지). 돌려주는 값 = 뽑힌 스킨 id(기본이면 null) */
export function applyStartLook(save: SaveData, faction: Pick<FactionConfig, 'id' | 'startLooks' | 'startSkin'>, rnd: number): string | null {
  // 시작 스킨 (GDD 15절 '시작 모습', C.850): 종족 설정 startSkin 이 있으면 추첨 없이 그 스킨
  const look = faction.startSkin && canWear(faction.id, faction.startSkin) ? faction.startSkin : pickStartLook(faction, rnd);
  if (look === null) return null;
  if (!save.shared.cosmetics.includes(skinItemId(look))) save.shared.cosmetics.push(skinItemId(look));
  return equipSkin(save, look) ? look : null;
}
