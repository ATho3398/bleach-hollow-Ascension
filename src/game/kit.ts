// 초월자 키트 — 방식 전환·블록 강화·전투 기준

import { cloneBasisBuild, TRANSCENDENT_BASIS, type CombatBasis, type CombatBasisBuild } from '../engine/evolution';
import { kitModeDefOf, kitModesOf, upgradeKitBlock, type KitUpgradeResult } from '../engine/transcendKit';
import { fitSkinToLock } from '../engine/skinLock';
import { cloneLoadout, combatEvolutionOf, currentBasisOf, kitActive, newAbilityLoadout, syncFormMain, type FormMainSync } from '../engine/evolution';
import { FACTIONS } from '../data/factions';
import type { SaveData } from './types';
import { cloneBuildOf } from './util';

/** 한 캐릭터의 지금 전투 빌드 (합체 순간 저장 — GDD 12-4 v6.037) */
function basisBuildOf(t: Pick<SaveData, 'factionId' | 'build' | 'evolution'>): CombatBasisBuild {
  const e = t.evolution;
  return { factionId: t.factionId, formId: e.formId, formHistory: [...e.formHistory], ...(e.ascended ? { ascended: true } : {}), build: cloneBuildOf(t.build), abilities: e.abilities ? cloneLoadout(e.abilities) : newAbilityLoadout() };
}

/** 초월자 전투 기반 상태: '초월자' = 합친 빌드, 키웠던 캐릭터마다(종족 id 키, 먼저 온 것) 그 캐릭터 빌드. 처음 고른 것 = 초월자 */
export function combatBasisFor(chars: readonly Pick<SaveData, 'factionId' | 'build' | 'evolution'>[], merged: CombatBasisBuild): CombatBasis {
  const builds: Record<string, CombatBasisBuild> = { [TRANSCENDENT_BASIS]: cloneBasisBuild({ ...merged, formHistory: [...merged.formHistory] }) };
  if (!merged.ascended) delete builds[TRANSCENDENT_BASIS]!.ascended;
  for (const t of chars) if (!(t.factionId in builds)) builds[t.factionId] = basisBuildOf(t);
  return { current: TRANSCENDENT_BASIS, builds };
}

/** 전투 기반 고르기 칸 (GDD 12-4 v6.037): 초월자 / 키웠던 <종족 이름>(종족 설정 순서). 초월자 트랙이 아니면 빈 목록 */
export function basisChoices(save: Pick<SaveData, 'transcendentId' | 'evolution'>): { key: string; label: string; factionId: string | null; current: boolean }[] {
  const b = save.transcendentId ? save.evolution.basis : undefined;
  if (!b) return [];
  const out: { key: string; label: string; factionId: string | null; current: boolean }[] = [];
  if (b.builds[TRANSCENDENT_BASIS]) out.push({ key: TRANSCENDENT_BASIS, label: '초월자', factionId: null, current: b.current === TRANSCENDENT_BASIS });
  for (const f of FACTIONS) if (b.builds[f.id]) out.push({ key: f.id, label: `키웠던 ${f.name}`, factionId: f.id, current: b.current === f.id });
  return out;
}

/** 전투에 쓰는 종족 설정 id (블록 계열 이름·분류): 초월자 트랙이면 고른 전투 기반의 종족, 아니면 트랙 종족 (GDD 12-4 v6.037) */
export function combatFactionIdOf(save: Pick<SaveData, 'factionId' | 'evolution'>): string {
  const b = save.evolution.basis;
  return b?.builds[b.current]?.factionId ?? save.factionId;
}

export type BasisSwitchResult = { ok: true; changed: boolean } | { ok: false; reason: 'not-transcendent' | 'unknown' | 'expedition' };

/** 전투 기반 바꾸기 (GDD 12-4 v6.037): 지금 기반의 빌드·특성(편집한 것 포함)을 그 기반 자리에 넣어 두고, 고른 기반의 빌드·특성을 트랙에 꺼낸다(기반별 편집은 따로 유지).
 *  능력치·외형은 그대로. 원정 중엔 못 바꾼다(추천안). 런 로그 basisChanges 에 남긴다 */
export function switchCombatBasis(save: SaveData, key: string, nowMs: number = Date.now()): BasisSwitchResult {
  const b = save.transcendentId ? save.evolution.basis : undefined;
  if (!b) return { ok: false, reason: 'not-transcendent' };
  const next = b.builds[key];
  if (!next) return { ok: false, reason: 'unknown' };
  if (save.activeExpedition != null || save.evolution.trial) return { ok: false, reason: 'expedition' };
  if (b.current === key) return { ok: true, changed: false };
  const cur = b.builds[b.current];
  if (cur) {
    cur.build = cloneBuildOf(save.build);
    cur.abilities = save.evolution.abilities ? cloneLoadout(save.evolution.abilities) : newAbilityLoadout();
  }
  save.build = cloneBuildOf(next.build);
  save.evolution.abilities = cloneLoadout(next.abilities);
  (save.runLog.basisChanges ??= []).push({ at: nowMs, from: b.current, to: key });
  b.current = key;
  syncTrackFormMain(save); // 기반이 바뀌면 메인 블록도 그 기반 진화체 것으로 (C.798)
  fitSkinToLock(save); // 초월자 기반으로 오면 묶음 밖 스킨 → 그 묶음 첫 모델 (GDD 12-4 v6.093, C.465)
  return { ok: true, changed: true };
}

/** 이 트랙의 1번 칸 = 진화체 메인 블록으로 맞춘다 (C.798, GDD 8-7): 전투에서 쓰는 몸(전투 기반 포함)의 진화체 기준, 초월자 kit 몸이면 메인 블록 없음(1번 칸 자유) */
export function syncTrackFormMain(t: Pick<SaveData, 'build' | 'evolution' | 'factionId'>): FormMainSync {
  const e = t.evolution;
  const ce = kitActive(e) ? null : combatEvolutionOf(e);
  return syncFormMain(t.build, ce?.formId ?? null, currentBasisOf(e)?.factionId ?? t.factionId);
}

/** 전투 모드 고르기 (GDD 12-4 이치고 기본/천년혈전, C.460 — 상태 화면 '전투 모드'): 모드 체인지 초월자 트랙만, 모험 중엔 잠김(force = 테스트 모드) */
export function kitModeChoices(save: SaveData): { id: string; name: string; current: boolean }[] {
  const k = save.evolution.kit;
  if (!save.transcendentId || !k) return [];
  const cur = kitModeDefOf(k)?.id;
  return kitModesOf(save.transcendentId).map((m) => ({ ...m, current: m.id === cur }));
}

export function switchKitMode(save: SaveData, modeId: string, force = false): { ok: true; changed: boolean } | { ok: false; reason: 'not-mode' | 'unknown' | 'expedition' } {
  const k = save.evolution.kit;
  const choices = kitModeChoices(save);
  if (!k || choices.length === 0) return { ok: false, reason: 'not-mode' };
  if (!choices.some((c) => c.id === modeId)) return { ok: false, reason: 'unknown' };
  if (save.activeExpedition != null && !force) return { ok: false, reason: 'expedition' };
  if (choices.find((c) => c.current)?.id === modeId) return { ok: true, changed: false };
  k.mode = modeId;
  fitSkinToLock(save, true); // 전투 모드를 바꾸면 그 모드의 첫 모델로 (GDD 12-4 v6.093 추천안, C.465) — 전투 기반이 초월자일 때만
  return { ok: true, changed: true };
}

/** 초월자 전용 블록 1강 올리기 (GDD 12-4 v6.048, C.441): 지금 트랙이 초월자이고 그 초월자에 전용 블록이 있어야. 초월 조각(슬롯 공유)을 쓰고 런 로그 kitShards 'upgrade' */
export function upgradeTranscendentBlock(save: SaveData, blockId: string, nowMs: number = Date.now()): KitUpgradeResult {
  const k = save.evolution.kit;
  if (!save.transcendentId || !k) return { ok: false, reason: '초월자만 강화할 수 있습니다' };
  if (save.activeExpedition) return { ok: false, reason: '모험 중에는 강화할 수 없습니다' };
  const r = upgradeKitBlock(k, blockId, save.shared.transcendShards);
  if (!r.ok) return r;
  save.shared.transcendShards -= r.cost;
  (save.runLog.kitShards ??= []).push({ at: nowMs, kind: 'upgrade', blockId, level: r.level, cost: r.cost });
  return r;
}
