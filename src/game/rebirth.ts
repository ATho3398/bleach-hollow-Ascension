// 환생

import { BALANCE } from '../config/balance';
import { newNest } from '../engine/nest';
import { newEvolution, nextStageSeed, playerElementsOf } from '../engine/evolution';
import { abilitySlotCount, cloneLoadout, setAbilitySlots } from '../engine/evolution';
import type { RebirthRecord } from '../engine/runLog';
import { resetRankKeepHistory } from '../engine/rank';
import { STAT_IDS } from '../data/schema';
import { canRebirth, inheritableTraits, rebirthBuild, rebirthEvCapGain, statSum, nextCarry, startingCarry } from '../engine/rebirth';
import type { SaveData } from './types';
import { runsCompleted } from './util';
import { trackRulesOf } from './tracks';
import { checkUnlocks, syncPetSlots } from './unlocks';

/** 환생 결과 (화면이 연출·안내에 쓴다) */
export type RebirthResult =
  | { ok: true; record: RebirthRecord; jade: number }
  | { ok: false; reason: 'tier' | 'expedition' | 'track' | 'dead' | 'training' };

/** 환생 (GDD 22-1·22-7): 4단계에서 둥지로부터. 되돌릴 수 없다 — 자동 백업(24-5 stashSlot 'rebirth')은 부르는 쪽(화면)이 먼저 한다.
 *  초기화: 단계·진화체·경로·걸음·등급 사다리(번호·전적)·노력치(10% 누적 계승)·리스크 0·허기·컨디션 기본값·원정 중간 저장.
 *  남김: 흡수한 블록·속성 강화 전부(C.866), 도감·칭호, 등급 이력, 수련(완료·수련치·수련권), 공유 자원(먹이·골드·영옥·영혼 결정), 타일, 스킨, 런 로그.
 *  보상: 첫 환생만 영옥 10 (튜토리얼 first-rebirth 는 다음 저장 때 claimTutorialGoals 가 준다) */
export function performRebirth(save: SaveData, nowMs: number = Date.now()): RebirthResult {
  if (!trackRulesOf(save).rebirth) return { ok: false, reason: 'track' }; // 환생 없는 트랙 (초월자)
  if (save.nest.dead) return { ok: false, reason: 'dead' }; // 사망하면 [부활]만 할 수 있다 (GDD 3-6)
  if (!canRebirth(save.evolution)) return { ok: false, reason: 'tier' };
  if (save.activeExpedition != null || save.evolution.trial) return { ok: false, reason: 'expedition' }; // 아란칼화·구상화 도전 중도 같다 (C.1008)
  if (save.training.active) return { ok: false, reason: 'training' }; // 수련 중 (GDD 8-9)
  const kept = inheritableTraits(save.build);
  const prev = save.evolution;
  const carry = nextCarry(save.rebirth, prev);
  const count = save.rebirth.count + 1;
  // 노력치 상한 몫 (GDD 8-1·11-4 v6.584, C.870): 이번 생 능력치별 노력치 비례, 5회까지
  const capGain = rebirthEvCapGain(save.rebirth, prev);
  const evCapBonus = { ...save.rebirth.evCapBonus };
  for (const k of STAT_IDS) evCapBonus[k] += capGain[k];
  save.rebirth = { count, carry, evCapBonus };
  // 첫 환생에 펫·출정품이 열린다 (GDD 241-0): 안 가진 펫 1마리 선물 + 안내
  checkUnlocks(save, nowMs);
  const evolution = newEvolution(nextStageSeed(prev.stageSeed, 100 + count));
  evolution.carry = startingCarry(carry);
  evolution.evCapBonus = statSum(evCapBonus); // 4단계 총 상한 = 3200 + 능력치별 몫 합 (GDD 8-1·11-4 v6.584, C.870)
  // 특성 (GDD 126-1 수정 1·2): 보유·장착은 환생해도 남고, 칸은 환생 1회당 +1 (최대 4)
  if (prev.abilities) {
    evolution.abilities = cloneLoadout(prev.abilities);
    setAbilitySlots(evolution.abilities, abilitySlotCount(count, evolution.abilities.tier4Ever));
  }
  save.evolution = evolution;
  save.build = rebirthBuild(save.build); // 흡수한 블록·속성 강화 전부 이어진다 (GDD 11-4 v6.580, C.866 — 옛 '가지고 갈 블록 1개' 폐기)
  save.rank = resetRankKeepHistory(save.rank);
  const fresh = newNest(nowMs);
  save.nest = { ...save.nest, hunger: fresh.hunger, condition: fresh.condition, risk: 0, weakened: false, lastMealAt: nowMs }; // 쇠약 시계도 새로 (GDD 241-C 6)
  save.activeExpedition = null;
  save.lastScreen = 'room';
  const RB = BALANCE.provisional.rebirth;
  const jade = count === 1 ? RB.firstJade : 0; // 붕옥 재료는 주지 않는다 (GDD 12-3 v6.015)
  save.shared.jade += jade;
  const record: RebirthRecord = {
    at: nowMs, count, factionId: save.factionId, prevFormId: prev.formId, prevTierIndex: prev.tierIndex, prevElements: playerElementsOf(prev),
    keptTraitId: null, keptTraitIds: kept, evCapGain: { ...capGain }, carry: { ...evolution.carry }, runsCompleted: runsCompleted(save),
  };
  save.runLog.rebirths.push(record);
  syncPetSlots(save, nowMs); // 펫 칸이 줄면 2번째 펫은 보유 목록으로 (C.506)
  return { ok: true, record, jade };
}
