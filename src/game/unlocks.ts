// 기능 해금(타일·펫·장비·무기)과 해금 선물·펫 칸

import { BALANCE } from '../config/balance';
import { evoExtraPetPower, evoExtraPetSlots } from '../data/evolution/uniques';
import { getFaction } from '../data/factions';
import { deckTilesFor } from '../data/tiles';
import { queueGuide } from '../engine/tutorial';
import { createRng, nextFloat } from '../engine/rng';
import { grantGear, rollGear } from '../engine/gear';
import { STARTER_GEAR } from '../data/gear';
import { applyUnlocks, featureUnlocked, UNLOCK_GUIDES, type FeatureId, type UnlockProgress } from '../engine/unlocks';
import { carriedPet, carriedPet2, grantPet, pickNewPet, petAllowed, type PetCarry } from '../engine/pet';
import type { SaveData, TrackKey } from './types';
import { maxTierReached } from './tracks';
import { settleRetroRewards } from './retroRewards';

/** 타일이 열렸나 (GDD 64장): 첫 진화 전이면 false */
export function tilesUnlocked(save: Pick<SaveData, 'tiles'>): boolean {
  return save.tiles.unlocked === true;
}

/** 타일 해금 시작 타일 (GDD 64장 1번·241-0: 2단계에 닿을 때 = 첫 진화): 아직 안 받았으면 먹잇감 둥지 A·강적 소굴 A·휴식 1장씩 보관함에 넣고 타일 안내를 띄울 차례로. 준 타일 id (이미 받았으면 []) */
export function grantStarterTiles(save: Pick<SaveData, 'tiles' | 'help' | 'factionId'>): string[] {
  if (save.tiles.unlocked) return [];
  save.tiles.unlocked = true;
  const ids = BALANCE.provisional.expedition.starterTiles.filter((id) => deckTilesFor(save.factionId).some((t) => t.id === id));
  for (const id of ids) {
    save.tiles.collection[id] = (save.tiles.collection[id] ?? 0) + 1;
  }
  queueGuide(save.help, 'tile-intro'); // 옛 'tile-plan'(길 배치판 안내) 삭제 (C.790 — 미로 모험엔 길 배치판이 없다, GDD 6-17)
  return ids;
}

/** 새 캐릭터 트랙 (1단계 완전 초기 상태). seedSalt 로 같은 시각에 만든 두 트랙의 단계 시드를 다르게 한다 */
/** 해금 판정용 슬롯 진행 (GDD 241-0): 모든 트랙 중 닿아 본 최고 단계 · 해방 클리어 여부 · 가장 많은 환생 수 */
export function unlockProgressOf(save: Pick<SaveData, TrackKey | 'otherTracks'>): UnlockProgress {
  let maxTierIndex = 0;
  let rebirths = 0;
  let ascended = false;
  for (const t of [save, ...(save.otherTracks ?? [])]) {
    maxTierIndex = Math.max(maxTierIndex, maxTierReached(t));
    rebirths = Math.max(rebirths, t.rebirth?.count ?? 0);
    // 해방 클리어 = 아란칼화/만해 구상화를 이긴 적이 있다 (이번 생 표시 evolution.ascended 는 환생하면 지워지므로 런 로그 기록도 본다)
    if (t.evolution?.ascended === true || (t.runLog?.ascensions ?? []).some((a) => a.won)) ascended = true;
  }
  return { maxTierIndex, ascended, rebirths };
}

/** 해금 확인 (GDD 241-0, C.394): 진화·환생·불러오기 때. 조건을 채운 기능을 열고(영구) 안내 카드를 띄울 차례로, 런 로그에 남긴다.
 *  타일 = 시작 타일 3장 + 타일 안내 · 펫 = 안 가진 펫 1마리 선물(옛 첫 진화 선물을 첫 환생으로 옮김). 새로 열린 기능 id */
export function checkUnlocks(save: SaveData, nowMs: number = Date.now()): FeatureId[] {
  const p = unlockProgressOf(save);
  const fresh = applyUnlocks(save.shared.unlocks, p, nowMs);
  for (const id of fresh) {
    if (id === 'tiles') grantStarterTiles(save);
    else queueGuide(save.help, UNLOCK_GUIDES[id]);
    if (id === 'pet') giftFirstPet(save, nowMs);
    if (id === 'gear') giftStarterGear(save, nowMs);
    (save.runLog.unlocks ??= []).push({ at: nowMs, factionId: save.factionId, featureId: id, tierIndex: save.evolution.tierIndex, rebirths: p.rebirths });
  }
  settleRetroRewards(save, nowMs); // 잠겨 못 받은 첫 보상 (한 번만)
  return fresh;
}

/** 장비 해금 선물 (GDD 243장 3 → 9-1 v6.384 신발 삭제): 낡은 방어구 노멀 1개(★1, 종족 공통 이름 — data/gear starter). 해금 순간 한 번(checkUnlocks).
 *  착용은 장비 안내 카드에서 직접 끼워 본다. 보관함이 가득이면 그 장비는 주지 않는다 */
function giftStarterGear(save: SaveData, nowMs: number): void {
  const rng = createRng((nowMs ^ 0x1b873593) >>> 0);
  for (const s of STARTER_GEAR) {
    const roll = rollGear({ kind: s.kind, grade: 'normal', star: 1 }, () => nextFloat(rng));
    const it = grantGear(save.shared.gear, roll, nowMs);
    if (!it) continue;
    it.name = s.name;
    save.runLog.gear.push({ at: nowMs, factionId: save.factionId, kind: 'get', uid: it.uid, gearKind: it.kind, grade: it.grade, star: it.star, source: 'unlock' });
  }
}

/** 펫 해금 선물 (GDD 90장 4번 ③ → 241-0): 슬롯에서 한 번, 안 가진 펫 무작위 1마리. 열린 시각으로 굴린다 */
function giftFirstPet(save: SaveData, nowMs: number): void {
  const ps = save.shared.pets;
  if (ps.gifted) return;
  ps.gifted = true;
  const rng = createRng((nowMs ^ 0x3c6ef372) >>> 0);
  const id = pickNewPet(ps, () => nextFloat(rng), getFaction(save.factionId).pets); // 이 종족 펫 목록 안에서 (C.569)
  if (id && grantPet(ps, id, nowMs)) save.runLog.pets.push({ at: nowMs, factionId: save.factionId, kind: 'get', petId: id, source: 'rebirth' });
}

/** 펫을 데려갈 수 있나 · 장비가 열렸나 · 전투 소모품 칸이 열렸나 (GDD 241-0): 원정 출발 때 펫 동행·펫 드롭·장비 드롭·소모품 버튼을 이것으로 정한다 */
export const petsUnlocked = (save: Pick<SaveData, 'shared'>): boolean => featureUnlocked(save, 'pet');

/** 펫 칸 수 (GDD 8-7 1차 추성, C.506): 1 + 지금 진화체의 펫 칸 +(진화체 × 종족 데이터 extraPetSlots — 종족 분기 없음) */
export function petSlotsOf(save: Pick<SaveData, 'factionId' | 'evolution'>): number {
  return 1 + (save.factionId ? evoExtraPetSlots(save.evolution.formId, save.factionId) : 0);
}

/** 원정·전투에 데리고 가는 펫 두 칸: 2번째 칸은 칸이 열렸을 때만(피해 배율 = 진화체 extraPetPower). 펫이 잠겼으면 둘 다 null */
export function carriedPetsOf(save: Pick<SaveData, 'shared' | 'factionId' | 'evolution'>): { pet: PetCarry | null; pet2: PetCarry | null } {
  if (!petsUnlocked(save)) return { pet: null, pet2: null };
  const ps = save.shared.pets;
  const allowed = getFaction(save.factionId).pets; // 이 종족이 못 쓰는 펫(사신 pet-seek 등, C.569)은 데려가지 않는다
  const pet2 = petSlotsOf(save) >= 2 && save.factionId ? carriedPet2(ps, evoExtraPetPower(save.evolution.formId, save.factionId)) : null;
  const pet = carriedPet(ps);
  return { pet: pet && petAllowed(pet.id, allowed) ? pet : null, pet2: pet2 && petAllowed(pet2.id, allowed) ? pet2 : null };
}

/** 진화체가 바뀌어 펫 칸이 줄면 2번째 칸 펫은 보유 목록으로 (C.506). 런 로그 pets leave. 내렸으면 true */
export function syncPetSlots(save: SaveData, nowMs: number = Date.now()): boolean {
  const ps = save.shared.pets;
  // 이 종족이 못 쓰는 펫(종족 설정 pets — 사신 pet-seek, C.569)을 데리고 있으면 보유 목록으로 (펫은 슬롯 공유라 트랙을 바꿀 때 생길 수 있다)
  const allowed = getFaction(save.factionId).pets;
  let dropped = false;
  for (const k of ['active', 'active2'] as const) {
    const id = ps[k];
    if (id && !petAllowed(id, allowed)) {
      ps[k] = null;
      save.runLog.pets.push({ at: nowMs, factionId: save.factionId, kind: 'leave', petId: id });
      dropped = true;
    }
  }
  if (!ps.active2 || petSlotsOf(save) >= 2) return dropped;
  const id = ps.active2;
  ps.active2 = null;
  save.runLog.pets.push({ at: nowMs, factionId: save.factionId, kind: 'leave', petId: id });
  return true;
}
export const gearUnlocked = (save: Pick<SaveData, 'shared'>): boolean => featureUnlocked(save, 'gear');
/** 무기 열렸나 (GDD 10-2·9-1 — 4단계): 무기 아이템(각인석·제련석)은 이게 열린 뒤에만 나온다 (C.840, 장비와 따로 판정) */
export const weaponUnlocked = (save: Pick<SaveData, 'shared'>): boolean => featureUnlocked(save, 'weapon');
export const battleItemUnlocked = (save: Pick<SaveData, 'shared'>): boolean => featureUnlocked(save, 'battleItem');
