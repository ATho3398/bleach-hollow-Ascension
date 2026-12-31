// 붕옥 — 등장·공명·드롭·개발(강화)·트랙 열기와 전환

import { BALANCE } from '../config/balance';
import { passNestFrozen, passNestTime } from '../engine/nest';
import type { BattleRecord, HogyokuDevRecord } from '../engine/runLog';
import { FACTIONS } from '../data/factions';
import { HOGYOKU_TRACK_IDS, hogyokuDamageOf, trackCostSum, trackStepCost, type HogyokuCost, type HogyokuTrackId } from '../engine/transcend';
import { queueGuide } from '../engine/tutorial';
import { createRng, nextFloat } from '../engine/rng';
import { materialHave, spendMaterial } from '../engine/hogyokuMaterials';
import type { SaveData } from './types';
import { emptyHogyokuTracks } from './account';
import { activeTrackOf, canSwitchFaction, chapterBossCleared, characterTracks, putActiveTrack, trackIdOf, trackOpenChapter, trackRulesOf } from './tracks';
import { newTrack } from './create';
import { logSpaEnd } from './runLogs';
import { syncPetSlots } from './unlocks';
import { settleTraining } from './training';

/** 붕옥 등장 (GDD 243장 1 · 242장 1 → C.734): 어느 종족이든 스토리 모험 3챕터(라스노체스) 보스를 처음 잡으면 같은 순간 한 번 — 붕옥 탭·방 붕옥 아이콘(hogyoku.tabOpen) + 등장 컷(안내 카드 hogyoku-appear)
 *  + 두 번째 트랙(종족 데이터 순서에서 아직 없는 첫 종족, 트랙 칸이 남았으면). 옛 '5단계에 닿으면 트랙'(twoTrack.openTierIndex)은 폐기 — 옛 세이브에서 이미 열린 트랙·탭은 닫지 않는다.
 *  새로 연 트랙의 종족 id 를 돌려준다 (없으면 null) */
export function checkTrackOpen(save: SaveData, nowMs: number = Date.now(), factions: readonly { id: string }[] = FACTIONS): string | null {
  const by = factions.find((f) => chapterBossCleared(save, trackOpenChapter(), f.id));
  if (!by) return null;
  if (!save.hogyoku.tabOpen) {
    save.hogyoku.tabOpen = true;
    save.hogyoku.tabNotice = true;
    save.hogyoku.appearedAt = nowMs;
    queueGuide(save.help, 'hogyoku-appear');
  }
  checkResonance(save, nowMs, factions);
  const tracks = characterTracks(save);
  if (tracks.length >= BALANCE.provisional.twoTrack.maxTracks) return null;
  const next = factions.find((f) => !tracks.some((t) => t.factionId === f.id));
  if (!next) return null;
  save.otherTracks.push({ ...newTrack(next.id, nowMs, 1), parkedAt: nowMs });
  save.slotLog.trackOpens.push({ at: nowMs, factionId: next.id, byFactionId: by.id });
  save.trackNotice = next.id;
  return next.id;
}

/** 트랙 전환 (GDD 22-3): 지금 트랙을 쉬게 하고 그 종족 트랙을 꺼낸다. 쉬는 동안의 허기는 돌아올 때 오른다(원정 중간 저장이 있으면 오르지 않음).
 *  원정 중간 저장은 트랙마다 따로 남는다. 그 종족 트랙이 없으면 false */
export function switchTrack(save: SaveData, trackId: string, nowMs: number = Date.now()): boolean {
  const i = save.otherTracks.findIndex((t) => trackIdOf(t) === trackId);
  if (save.evolution.trial) return false; // 아란칼화·구상화 도전 중 (C.1008)
  if (!canSwitchFaction(save) || i < 0 || trackId === trackIdOf(save)) return false;
  const next = save.otherTracks[i]!;
  const parked = activeTrackOf(save, nowMs);
  const { parkedAt, ...track } = next;
  // 쉬던 트랙의 시간 흐름 (GDD 102-1): 수치·쇠약·피곤만 — 쓰러짐·사망은 실제 미접속에만 (그동안 다른 트랙으로 접속해 있었다, 코드 판단).
  // 수치가 안 닳는 트랙(트랙 종류 timeDecay: false — 초월자, GDD 12-4 v6.028)은 시계만 멈춘 채 홈 체력만 흐른다
  if (track.activeExpedition == null && Number.isFinite(parkedAt) && nowMs > parkedAt) {
    const hours = (nowMs - parkedAt) / 3_600_000;
    logSpaEnd(track, (trackRulesOf(track).timeDecay ? passNestTime(track.nest, hours, true, nowMs) : passNestFrozen(track.nest, hours, nowMs)).spaEnded);
  }
  track.nest.lastTickMs = nowMs;
  putActiveTrack(save, track);
  save.otherTracks.splice(i, 1, parked);
  settleTraining(save, nowMs); // 쉬는 동안 다 된 수련 (GDD 8-9)
  syncPetSlots(save, nowMs); // 펫은 슬롯 공유 — 새 트랙 진화체에 2번째 칸이 없으면 보유 목록으로 (C.506)
  return true;
}

/** 공명 (GDD 244장 2 → C.734): 스토리 모험 3챕터 보스를 잡은 종족 수가 트랙 수(twoTrack.maxTracks)에 닿으면 처음 한 번 — 6~10단계 개발·합체가 열리고 공명의 정수 +30, 짧은 컷(안내 카드 hogyoku-resonance).
 *  종족 id 분기 없음 — 종족 데이터와 트랙의 모험 기록만 본다. 이번에 공명했으면 true */
export function checkResonance(save: SaveData, nowMs: number = Date.now(), factions: readonly { id: string }[] = FACTIONS): boolean {
  const h = save.hogyoku;
  if (!h.tabOpen || h.resonance) return false;
  const cleared = factions.filter((f) => chapterBossCleared(save, trackOpenChapter(), f.id)).length;
  if (cleared < Math.min(factions.length, BALANCE.provisional.twoTrack.maxTracks)) return false;
  h.resonance = true;
  h.resonatedAt = nowMs;
  queueGuide(save.help, 'hogyoku-resonance');
  return true;
}


/** 사냥 드롭 (GDD 12-3 v6.015): 모험에서 이긴 전투마다 — 일반 = 확률로 1개, 강적·보스 = 확정 여러 개(+ 바퀴 변이 폭풍의 강적 추가분 = 첫 재료). 재료는 weights 비율.
 *  난수 = 그 원정 runId 로 고정 (같은 원정 = 같은 드롭). 재료별 개수를 돌려준다 */
export function rollHogyokuDrops(battles: readonly Pick<BattleRecord, 'won' | 'enemyClass'>[], runId: number, bonus = 0): HogyokuCost {
  const D = BALANCE.provisional.hogyokuDrops;
  const rng = createRng(((runId >>> 0) * 2654435761 + 0x5bd1e995) >>> 0);
  const ids = HOGYOKU_TRACK_IDS;
  const total = ids.reduce((a, id) => a + Math.max(0, D.weights[id] ?? 0), 0);
  const pick = (): HogyokuTrackId => {
    let r = nextFloat(rng) * total;
    for (const id of ids) { r -= Math.max(0, D.weights[id] ?? 0); if (r < 0) return id; }
    return ids[ids.length - 1]!;
  };
  const out = emptyHogyokuTracks();
  for (const b of battles) {
    if (!b.won) continue;
    const n = b.enemyClass === 'boss' ? D.bossCount : b.enemyClass === 'elite' ? D.eliteCount : nextFloat(rng) < D.normalChance ? 1 : 0;
    for (let k = 0; k < n; k++) out[pick()] += 1;
  }
  if (bonus > 0) out[ids[0]!] += Math.floor(bonus);
  return out;
}

/** 붕옥 데미지 (GDD 12-3 v6.406, C.679): 세 트랙 강 수 합 × 1% = 내 피해 + 비율. 붕옥이 아직 안 나왔으면 강 수가 0 이라 0.
 *  합체를 한 번이라도 했으면(slotLog.fusions — 합체 조건 = 세 트랙 50강) 합체 직전 값(+150%)을 유지 (C.714 — 세이브 칸 없음, 옛 세이브도 불러올 때 같은 계산) */
export function hogyokuDamageOfSave(save: Pick<SaveData, 'hogyoku'> & { slotLog?: { fusions?: readonly unknown[] } }): number {
  return hogyokuDamageOf(save.hogyoku.tracks, (save.slotLog?.fusions?.length ?? 0) > 0);
}

/** 다음 강화가 막힌 이유 (GDD 12-3 v6.014): 붕옥 미등장 · 그 트랙 50강 · 26강부터 공명 필요 · 그 트랙 재료 부족('short') */
export type DevelopBlock = 'tab' | 'max' | 'resonance' | 'short';

/** 트랙 track 을 1강 더 올릴 수 있나. next = 올라갈 강, cost = 그 트랙 재료 수(50강이면 null). 막힌 이유를 모두 */
export function developGate(save: SaveData, track: HogyokuTrackId): { ok: boolean; next: number; cost: number | null; have: number; missing: DevelopBlock[] } {
  const HX = BALANCE.provisional.hogyoku;
  const h = save.hogyoku;
  const cur = h.tracks[track] ?? 0;
  const have = materialHave(save, track);
  const missing: DevelopBlock[] = [];
  if (!h.tabOpen) missing.push('tab');
  if (cur >= HX.trackMax) return { ok: false, next: cur, cost: null, have, missing: [...missing, 'max'] };
  const next = cur + 1;
  const cost = trackStepCost(track, next);
  if (next > HX.trackHalf && !h.resonance) missing.push('resonance');
  if (have < cost) missing.push('short');
  return { ok: missing.length === 0, next, cost, have, missing };
}

/** 붕옥 강화 1강 (GDD 12-3 v6.014): 그 트랙 재료만 바치고 그 트랙 +1강 — 두 캐릭터 붕옥 데미지(내 피해) +1%(C.679). 런 로그(slotLog.hogyokuDev)에 트랙·강·쓴 재료.
 *  막혔으면 null */
export function developHogyoku(save: SaveData, track: HogyokuTrackId, nowMs: number = Date.now()): HogyokuDevRecord | null {
  const g = developGate(save, track);
  if (!g.ok || g.cost === null) return null;
  const h = save.hogyoku;
  spendMaterial(save, track, g.cost);
  h.tracks[track] = g.next;
  h.developed += 1;
  const spent = { ...emptyHogyokuTracks(), [track]: g.cost } as HogyokuCost;
  const rec: HogyokuDevRecord = { at: nowMs, track, level: g.next, ...spent, factionId: save.factionId, cycle: save.slotLog.fusions.length + 1 };
  (save.slotLog.hogyokuDev ??= []).push(rec);
  return rec;
}

/** 이 트랙이 지금 가진 재료·공명으로 갈 수 있는 최고 강 (일괄 강화 상한): +1 씩, 누적 재료가 가진 것 안이고 막힘(붕옥 미등장·공명 전 26강)이 없는 데까지, 최대 trackMax. 한 강도 못 가면 지금 강 */
export function developReach(save: SaveData, track: HogyokuTrackId): number {
  const HX = BALANCE.provisional.hogyoku;
  const h = save.hogyoku;
  const cur = h.tracks[track] ?? 0;
  if (!h.tabOpen) return cur;
  const have = materialHave(save, track);
  let t = cur;
  while (t < HX.trackMax && (t + 1 <= HX.trackHalf || h.resonance) && trackCostSum(track, cur, t + 1) <= have) t++;
  return t;
}

export type DevelopToResult = { ok: true; track: HogyokuTrackId; from: number; level: number; spent: number } | { ok: false; reason: DevelopBlock | 'target' };

/** 붕옥 일괄 강화 = 트랙 하나 목표 강까지 한 번에 (GDD 12-3 v6.542 — 무기 부위 일괄 강화와 같은 흐름, 사용자 2026-12-10 "붕옥 강화도 장비 강화처럼 수정 ㄱㄱ"):
 *  실패 없는 강화라 1강을 (목표 − 지금)번 한 것과 결과·재료·런 로그가 같다. 목표가 갈 수 있는 최고(developReach)보다 높거나 틀리면 아무것도 안 바뀐다 */
export function developHogyokuTo(save: SaveData, track: HogyokuTrackId, target: number, nowMs: number = Date.now()): DevelopToResult {
  const from = save.hogyoku.tracks[track] ?? 0;
  const g = developGate(save, track);
  if (!g.ok) return { ok: false, reason: g.missing[0] ?? 'max' };
  if (!Number.isInteger(target) || target <= from || target > developReach(save, track)) return { ok: false, reason: 'target' };
  let spent = 0;
  while ((save.hogyoku.tracks[track] ?? 0) < target) {
    const rec = developHogyoku(save, track, nowMs);
    if (!rec) break; // developReach 로 확인했으니 닿지 않는다
    spent += rec[track];
  }
  return { ok: true, track, from, level: save.hogyoku.tracks[track] ?? 0, spent };
}

/** 일괄 강화 (GDD 12-3 v6.014 [일괄 강화]): 가진 재료로 세 트랙 모두 갈 수 있는 데까지. 순서 = 지금 강이 가장 낮은 트랙부터 1강씩 번갈아
 *  (같으면 트랙 목록 순서) — 한 트랙만 먼저 치솟지 않게. 오른 강 수를 트랙별로 돌려준다 */
export function developAll(save: SaveData, nowMs: number = Date.now()): { gained: HogyokuCost; records: HogyokuDevRecord[] } {
  const gained = emptyHogyokuTracks();
  const records: HogyokuDevRecord[] = [];
  for (;;) {
    const open = HOGYOKU_TRACK_IDS.filter((id) => developGate(save, id).ok);
    if (open.length === 0) break;
    const pick = open.reduce((a, b) => ((save.hogyoku.tracks[b] ?? 0) < (save.hogyoku.tracks[a] ?? 0) ? b : a));
    const rec = developHogyoku(save, pick, nowMs);
    if (!rec) break;
    gained[pick] += 1;
    records.push(rec);
  }
  return { gained, records };
}
