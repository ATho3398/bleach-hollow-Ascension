// 트랙(캐릭터·초월자) 다루기 — 목록·이름·규칙·난이도 ★·챕터 보스 판정

import { BALANCE } from '../config/balance';
import type { ExpeditionState } from '../engine/expedition';
import { getFaction } from '../data/factions';
import { tryGetTranscendent } from '../data/transcendents';
import { DEFAULT_TRACK_KIND, getTrackKind, type TrackKindConfig } from '../data/trackKinds';
import { chapterBossClearedIn } from '../engine/adventure';
import { clampExpeditionDifficulty, clampStreak, MAX_DIFFICULTY, MAX_EXPEDITION_DIFFICULTY, recommendedDifficulty, unlockedByTier } from '../engine/difficulty';
import { type DifficultyState, type SaveData, TRACK_KEYS, type TrackData, type TrackKey } from './types';

/** 이 트랙이 닿아 본 최고 단계(tierIndex): 지금 단계·진화 기록·환생(4단계에서만 한다) (GDD 32-1 8번 마이그레이션·★ 열림) */
export function maxTierReached(t: Pick<SaveData, 'evolution' | 'runLog' | 'rebirth'>): number {
  let best = t.evolution?.tierIndex ?? 0;
  for (const e of t.runLog?.tiers?.evolutions ?? []) if (typeof e.toTier === 'number' && e.toTier > best) best = e.toTier;
  if ((t.rebirth?.count ?? 0) > 0) best = Math.max(best, MAX_DIFFICULTY - 1);
  return Math.max(0, Math.min(MAX_DIFFICULTY - 1, best));
}

/** 난이도 상태 보정: 연 ★ 는 최고 도달 단계 이상, 마지막 선택은 1~연 ★ 안 (없거나 깨졌으면 권장 ★) */
export function sanitizeDifficulty(t: Pick<SaveData, 'evolution' | 'runLog' | 'rebirth'> & Partial<Pick<SaveData, 'transcendentId'>> & { difficulty?: unknown }): DifficultyState {
  const d = (typeof t.difficulty === 'object' && t.difficulty !== null ? t.difficulty : {}) as Partial<DifficultyState>;
  // 원정 난이도 ★ 전부 열림 = 트랙 종류 allDifficulties (GDD 12-4 v6.028 — 초월자)
  // '다 키운 몸' ★ (GDD 6-8 v6.367, C.640): 일반 모험 ★ 범위 = 1~MAX_EXPEDITION_DIFFICULTY — 마지막 단계에 닿은 기록이 있으면 옛 세이브도 로드 때 열린다
  const unlocked = trackRulesOf(t).allDifficulties ? MAX_EXPEDITION_DIFFICULTY : Math.max(unlockedByTier(maxTierReached(t)), typeof d.unlocked === 'number' && Number.isFinite(d.unlocked) ? clampExpeditionDifficulty(d.unlocked) : 1);
  const want = typeof d.last === 'number' && Number.isFinite(d.last) ? clampExpeditionDifficulty(d.last) : recommendedDifficulty(t.evolution?.tierIndex ?? 0);
  const st = (typeof d.streak === 'object' && d.streak !== null ? d.streak : {}) as Partial<{ star: number; count: number }>;
  const streak = { star: typeof st.star === 'number' ? clampExpeditionDifficulty(st.star) : 1, count: typeof st.count === 'number' ? clampStreak(st.count) : 0 };
  return { unlocked, last: Math.min(unlocked, want), streak };
}

/** 이 ★로 떠날 때 적용될 연속 클리어 수: 세이브의 연속이 같은 ★일 때만 (GDD 32-1 10번) */
export function streakFor(save: Pick<SaveData, 'difficulty'>, star: number): number {
  const s = save.difficulty.streak;
  return s.star === star ? s.count : 0;
}

/** 자유 원정이 끝났을 때 연속 클리어 갱신: 귀환이면 같은 ★ +1(상한), 패배·도중 귀환(abort, GDD 81장)이면 0, 다른 ★였으면 그 ★부터 다시 */
export function settleStreak(save: Pick<SaveData, 'difficulty'>, exp: Pick<ExpeditionState, 'difficulty' | 'outcome'> & Partial<Pick<ExpeditionState, 'endReason'>>): void {
  const s = save.difficulty.streak;
  const same = s.star === exp.difficulty;
  save.difficulty.streak = exp.outcome === 'returned' && exp.endReason !== 'abort' ? { star: exp.difficulty, count: clampStreak((same ? s.count : 0) + 1) } : { star: exp.difficulty, count: 0 };
}

/** 단계에 닿으면 그 ★ 를 연다 (진화·로드 때). 새로 열렸으면 true */
export function unlockDifficultyFor(save: Pick<SaveData, 'difficulty' | 'evolution'>): boolean {
  const star = unlockedByTier(save.evolution.tierIndex);
  if (star <= save.difficulty.unlocked) return false;
  save.difficulty.unlocked = star;
  return true;
}

/** 원정 출발 때 기본 난이도 = 내 단계(권장, GDD 32-1 4번). 연 범위 안 */
export function defaultDifficulty(save: Pick<SaveData, 'difficulty' | 'evolution'>): number {
  return Math.min(save.difficulty.unlocked, recommendedDifficulty(save.evolution.tierIndex));
}

/** 지금 트랙의 필드만 떼어 낸다 (같은 객체를 가리킨다) */
export function activeTrackOf(save: SaveData, nowMs: number = Date.now()): TrackData {
  const t = { parkedAt: nowMs } as TrackData;
  for (const k of TRACK_KEYS) (t as Record<string, unknown>)[k] = save[k];
  return t;
}

export function putActiveTrack(save: SaveData, t: Omit<TrackData, 'parkedAt'>): void {
  for (const k of TRACK_KEYS) (save as unknown as Record<string, unknown>)[k] = (t as Record<string, unknown>)[k];
}

/** 슬롯의 모든 트랙 (지금 트랙 먼저) */
export function allTracks(save: SaveData): Pick<SaveData, TrackKey>[] {
  return [save, ...save.otherTracks];
}

/** 트랙마다 같은 일을 한다 (마이그레이션·보정): 지금 트랙(세이브 자신)과 쉬는 트랙 */
export function forEachTrack(save: SaveData, fn: (t: Pick<SaveData, TrackKey>) => void): void {
  for (const t of allTracks(save)) fn(t);
}

// ── 트랙 종류 (GDD 12-4 v6.028, C.429): 호로·사신 = 캐릭터, 합체로 얻은 초월자 = 초월자 트랙(최대 초월자 종 수). 무엇을 하고 안 하는지는 트랙 종류 설정(src/data/trackKinds)만 본다 ──

/** 트랙을 가리키는 키 (전환 메뉴·알림): 캐릭터 = 종족 id, 초월자 = 'tr:' + 초월자 id */
export const TRANSCENDENT_TRACK_PREFIX = 'tr:';
export function trackIdOf(t: Pick<SaveData, 'factionId'> & Partial<Pick<SaveData, 'transcendentId'>>): string {
  return t.transcendentId ? `${TRANSCENDENT_TRACK_PREFIX}${t.transcendentId}` : t.factionId;
}

/** 이 트랙의 종류 설정: 초월자면 그 초월자 데이터의 trackKind, 아니면 기본(캐릭터) */
export function trackRulesOf(t: Partial<Pick<SaveData, 'transcendentId'>>): TrackKindConfig {
  const def = t.transcendentId ? tryGetTranscendent(t.transcendentId) : undefined;
  return getTrackKind(def?.trackKind ?? DEFAULT_TRACK_KIND);
}

/** 합체 재료·두 번째 캐릭터 개방 셈에 드는 트랙 (= 트랙 종류 fusion) — 지금 트랙 먼저 */
export function characterTracks(save: SaveData): Pick<SaveData, TrackKey>[] {
  return allTracks(save).filter((t) => trackRulesOf(t).fusion);
}

/** 트랙 이름 (전환 메뉴·이름표): 초월자 = 초월자 이름, 캐릭터 = 종족 이름 */
export function trackNameOf(t: Pick<SaveData, 'factionId'> & Partial<Pick<SaveData, 'transcendentId'>>): string {
  const def = t.transcendentId ? tryGetTranscendent(t.transcendentId) : undefined;
  return def?.name ?? getFaction(t.factionId).name;
}

/** 진화 단계·진화체 이름 대신 보일 이름 (사용자 2026-11-15 "초월자에 진화 단계나 진화체 왜 나옴. 그냥 초월자만 써 놔", GDD 12-4):
 *  진화가 없는 트랙(트랙 종류 evolution false — 초월자)이면 { 이름 = 트랙 이름(초월자 이름), 종류 = 트랙 종류 이름('초월자') }, 아니면 null(진화체 그대로).
 *  종족·초월자 id 로 가르지 않고 트랙 종류 설정만 본다 */
export function noEvolutionLabel(t: Pick<SaveData, 'factionId'> & Partial<Pick<SaveData, 'transcendentId'>>): { name: string; kind: string } | null {
  const rules = trackRulesOf(t);
  if (rules.evolution) return null;
  return { name: trackNameOf(t), kind: rules.label };
}

/** 스토리 모험 n챕터 보스 첫 처치 (C.734, GDD 6-1 — 옛 스토리 장·전부 클리어 조건을 옮김, 마스터 결정 2026-12-09): 그 종족의 캐릭터 트랙(지금·쉬는 트랙)이
 *  일반 갈래 n챕터 마지막 스테이지를 깼나. factionId 를 안 주면 지금 트랙. 특수던전 열림·붕옥 등장·두 번째 트랙·공명이 이것 하나만 본다 — 종족 id 분기 없음 */
export function chapterBossCleared(save: Pick<SaveData, 'factionId' | 'adventure' | 'otherTracks'> & Partial<Pick<SaveData, 'transcendentId'>>, chapter: number, factionId: string = save.factionId): boolean {
  const tracks = [save, ...save.otherTracks].filter((t) => !t.transcendentId && t.factionId === factionId);
  return tracks.some((t) => !!t.adventure && chapterBossClearedIn(t.adventure, chapter));
}

/** 붕옥·두 번째 트랙을 여는 챕터 (balance adventure.unlockChapter.track) */
export const trackOpenChapter = (): number => BALANCE.provisional.adventure.unlockChapter.track;

/** 다른 종족으로 갈 수 있나 (C.63, GDD 22-3·28장 7번 → 243장 1): 다른 트랙이 열렸을 때만 — 트랙은 스토리 모험 3챕터 보스를 잡아 붕옥이 등장해야 checkTrackOpen 이 연다.
 *  그 전에는 어떤 길로도 종족을 바꿀 수 없다(종족 id 분기 없음, 열린 트랙 수만 본다) */
export function canSwitchFaction(save: Pick<SaveData, 'otherTracks'>): boolean {
  return save.otherTracks.length > 0;
}
