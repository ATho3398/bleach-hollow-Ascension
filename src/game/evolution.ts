// 진화 — 판정·대기·취소·실행·숨은 모습

import { BALANCE } from '../config/balance';
import { homeHpOf, setHomeHp } from '../engine/nest';
import type { ExpeditionState } from '../engine/expedition';
import { canEvolve, currentStats, evolve, addEvFree, recordEvolutionCancel, type EvolutionPending, type EvolveResult } from '../engine/evolution';
import { tryGetForm } from '../data/evolution';
import { recordLookDex } from '../engine/evolution/lookDex';
import type { EvolutionCancelRecord, EvolutionRecord } from '../engine/runLog';
import { judgeCandidates, type JudgeContext } from '../engine/evolution/judge';
import { getFaction } from '../data/factions';
import { STAT_IDS, type StatId } from '../data/schema';
import { getSkin } from '../data/skins';
import type { SaveData } from './types';
import { failLineageOf, statBonusOf } from './util';
import { chapterBossCleared, unlockDifficultyFor } from './tracks';
import { logHomeHeal } from './runLogs';
import { tutorialInProgress } from './tutorial';
import { checkUnlocks, syncPetSlots } from './unlocks';
import { checkTitles } from './records';

/** 진화 판정 문맥 (진화 순간 돌봄·리스크·교감·계보·능력치 합계) — performEvolution 과 후보 확인이 같은 값을 쓴다 */
function judgeContextOf(save: SaveData, care: { hunger: number; condition: number }): JudgeContext {
  return {
    factionId: save.factionId, build: save.build, hunger: care.hunger, condition: care.condition, rebirths: save.rebirth.count,
    risk: save.nest.risk, bond: save.nest.bond, failLineage: failLineageOf(save), collapsed: save.nest.collapsed === true, // 허무형 (GDD 8-8, C.497): 빈사로 귀환
    statTotal: STAT_IDS.reduce((a, k) => a + currentStats(save.evolution, save.factionId, statBonusOf(save).total)[k], 0),
  };
}

/** 첫 진화 관문 (GDD 8-1 v6.563, C.848 — 사용자 2026-12-14 "적어도 1챕은 다 밀어야 진화하게 하자"): 1단계 몸이고 그 종족 트랙이 스토리 모험
 *  balance evolution.firstGateChapter 챕터 보스 스테이지를 아직 못 깼으면 true — 걸음을 채워도 진화하지 않는다. 이미 진화한 몸·초월자 트랙은 관문 없음 */
export function firstEvolutionGated(save: SaveData): boolean {
  const n = BALANCE.provisional.evolution.firstGateChapter;
  return n > 0 && save.evolution.tierIndex === 0 && !save.transcendentId && !chapterBossCleared(save, n);
}

/** 관문에 걸려 기다리는 중인가 (걸음은 채웠는데 챕터를 못 깸) — 결과·원정 화면 안내 */
export function evolutionWaitsForChapter(save: SaveData): boolean {
  return canEvolve(save.evolution) && firstEvolutionGated(save);
}

/** 지금 진화할 수 있나 (GDD 8-5 v6.254, C.568): 진화 기준(걸음 수)에 닿았고, 배제 목록을 뺀 판정 후보가 하나라도 있다 */
export function evolutionReady(save: SaveData, care: { hunger: number; condition: number } = save.nest): boolean {
  return canEvolve(save.evolution) && !firstEvolutionGated(save) && judgeCandidates(save.evolution, judgeContextOf(save, care)).length > 0;
}

/** 진화 연출을 3번 터치로 취소할 수 있나 (GDD 8-5 v6.254, C.568): 강제 진화(취소 뒤 원정 7번)·튜토리얼 원정·튜토리얼 안내 중이면 못 한다 */
export function evolutionCancelAllowed(save: SaveData, pending: Pick<EvolutionPending, 'forced'> | null = save.evolution.pending ?? null): boolean {
  return pending?.forced !== true && !tutorialInProgress(save);
}

/** 방에 들어올 때·결과 화면 뒤에 틀 진화 연출 차례 (GDD 8-5 v6.254, C.568): 그 원정의 몸 상태. 이제 진화할 수 없으면(옛 표시·배제) 지우고 null */
export function pendingEvolution(save: SaveData): EvolutionPending | null {
  const p = save.evolution.pending;
  if (!p) return null;
  if (!evolutionReady(save, p)) {
    delete save.evolution.pending;
    return null;
  }
  return p;
}

/** 귀환 뒤 진화 (GDD 8-5 — 연출이 끝났을 때): 돌보기 판정은 원정을 마친 몸 상태로 (패배 페널티 쇠약은 넣지 않는다: 지고 돌아왔다고 실패형이 되지는 않는다, C.47 정한 것).
 *  허무형 빈사 판정은 둥지 상태(귀환 정산 뒤 — 패배면 빈사) */
export function evolveAfterReturn(save: SaveData, exp: Pick<ExpeditionState, 'hunger' | 'condition'>, nowMs: number = Date.now()): EvolveResult {
  return performEvolution(save, nowMs, { hunger: exp.hunger, condition: exp.condition });
}

/** 진화 연출을 취소했다 (GDD 8-5 v6.254, C.568 — 3번 터치 → [취소한다]): 그 단계에 머문다(걸음·흡수·노력치는 그대로 쌓임). 그 순간 판정 후보 진화체 전부를
 *  배제 목록에 더하고 취소 수 +1 · 마지막 취소 뒤 원정 수 0 · 연출 차례 지움 · 런 로그 tiers.cancels 1건. 진화할 수 없는 때(기준 미달·후보 없음)·강제 진화면 아무것도 안 하고 null */
export function cancelEvolution(save: SaveData, nowMs: number = Date.now()): EvolutionCancelRecord | null {
  const p = save.evolution.pending;
  const care = p ?? save.nest;
  if (p?.forced || !canEvolve(save.evolution) || firstEvolutionGated(save)) return null;
  const candidates = judgeCandidates(save.evolution, judgeContextOf(save, care)).map((c) => c.formId);
  if (candidates.length === 0) return null;
  const count = recordEvolutionCancel(save.evolution, candidates);
  const rec: EvolutionCancelRecord = { at: nowMs, tier: save.evolution.tierIndex, count, formId: save.evolution.formId, steps: save.evolution.steps, excluded: candidates, ...(p ? { runId: p.runId } : {}) };
  (save.runLog.tiers.cancels ??= []).push(rec);
  return rec;
}

/** 숨은 모습 (GDD 241-C 4, C.406): 종족 설정 specialLooks 중 이번 진화 단계·교감 수 조건을 채운 것이 있으면 단계 외형 대신 그 외형으로.
 *  보너스(모든 능력치 +bonusEv = 상한 밖 노력치, 노력치 상한이 그만큼 넓어진다)는 세이브 전체에서 처음 1번만 — 환생·두 번째 트랙에서 다시 나와도 외형만 */
function applySpecialLook(save: SaveData, record: EvolutionRecord, bondCare: number): void {
  const fac = getFaction(save.factionId);
  const sp = (fac.specialLooks ?? []).find((x) => x.toTierIndex === save.evolution.tierIndex && bondCare >= x.minBondCare);
  if (!sp) return;
  save.evolution.look = sp.look;
  if (getSkin(save.skin)?.startOnly) save.skin = null;
  const key = `${save.factionId}:${sp.id}`;
  const bonus = !save.shared.specialLooks.includes(key);
  if (bonus) {
    save.shared.specialLooks.push(key);
    const gain: Partial<Record<StatId, number>> = {};
    for (const k of STAT_IDS) gain[k] = sp.bonusEv;
    addEvFree(save.evolution, gain);
  }
  record.specialLook = { id: sp.id, bondCare, bonus };
}

/** 둥지에서 진화를 확정한다 (원정 중에는 부르지 않는다, 귀환 때 recordExpedition 이 부른다). 그 순간 장착 특성·허기·컨디션으로 판정.
 *  슬롯 +1, 단계 기록 리셋(노력치 유지), 도감 해금, 런 로그에 기록. 리스크는 그대로 */
export function performEvolution(save: SaveData, nowMs: number = Date.now(), care: { hunger: number; condition: number } = save.nest, opts: { forceFormId?: string } = {}): EvolveResult {
  const bondCare = save.evolution.bondCare ?? 0; // 이 단계 동안 교감한 수 — 진화하면 지워지므로 먼저 읽는다 (GDD 241-C 4)
  const { build: _build, ...ctx } = judgeContextOf(save, care);
  // opts.forceFormId = 테스트 모드 '진화'(GDD 17절 v6.313, C.607)만 넘긴다: 그 진화체로(조건 무시) · 런 로그 test 표시. 진짜 게임 진화(귀환·연출)는 넘기지 않는다
  const force = opts.forceFormId !== undefined ? tryGetForm(opts.forceFormId) : undefined;
  if (opts.forceFormId !== undefined && !force) return { ok: false, reason: '없는 진화체입니다' };
  const r = evolve(save.evolution, save.build, ctx, nowMs, undefined, force);
  if (r.ok && force) r.record.test = true;
  if (r.ok) {
    applySpecialLook(save, r.record, bondCare);
    save.runLog.tiers.evolutions.push(r.record);
    // 진화하면 체력 가득 (GDD 145장 2): 체력만 — 빈사·상태 이상은 그대로(빈사면 상한 10%까지)
    const hpFrom = homeHpOf(save.nest);
    const hpTo = setHomeHp(save.nest, 1);
    if (hpTo > hpFrom + 1e-9) logHomeHeal(save, { at: nowMs, kind: 'evolution', hpFrom: Math.round(hpFrom * 100) / 100, hpTo: Math.round(hpTo * 100) / 100 });
    // 진화마다 하나씩 열린다 (GDD 241-0): 2단계 타일(시작 타일 3장 + 타일 안내, 64장 1번)·전투 소모품(C.518) · 3단계 장비 · 4단계 본능 수련·번호 쟁탈전
    checkUnlocks(save, nowMs);
    // n단계에 처음 닿으면 원정 난이도 ★n 이 열린다 (GDD 32-1 4번, 영구)
    unlockDifficultyFor(save);
    if (!save.formDex.includes(r.form.id)) save.formDex.push(r.form.id);
    // 모델 단위 진화체 (GDD 8-5 v6.096, C.470): 외형 모델·색 발견 기록과 런 로그 진화 기록의 외형 id (숨은 모습까지 정해진 뒤)
    r.record.look = save.evolution.look ?? null;
    recordLookDex(save, getFaction(save.factionId), r.form, save.evolution.look);
    // 단계 외형이 정해지면 시작 외형(시작 전용 스킨)은 그 외형에 덮인다 (GDD 53). 상점에서 산 스킨은 그대로. 스킨 패널에서 다시 고를 수 있다
    if (save.evolution.look && getSkin(save.skin)?.startOnly) save.skin = null;
    checkTitles(save, 'evolution', nowMs);
  }
  syncPetSlots(save, nowMs); // 펫 칸이 줄면 2번째 펫은 보유 목록으로 (C.506)
  return r;
}
