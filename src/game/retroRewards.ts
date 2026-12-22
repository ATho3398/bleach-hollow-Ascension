// 잠겨 있어 못 받은 첫 보상 소급 (GDD 9-1): 장비가 열리기 전에 깬 탑 10층마다·챕터 보스 어려움의 영웅 장신구, 무기가 열리기 전에 이긴 보스전의 제련석.
// 런 로그에 남은 것만, 그 기능이 열리는 순간(이미 열린 옛 세이브는 처음 읽을 때) 한 번만. 가방이 차면 shared.gearOwed 에 남겨 [대기 보상 받기]로 준다.

import { BALANCE } from '../config/balance';
import { getStage } from '../data/adventure';
import type { GearGrade, GearKind } from '../data/gear';
import { MAX_DIFFICULTY } from '../engine/difficulty';
import { grantGear, rollGear, type GearRoll } from '../engine/gear';
import { createRng, nextFloat } from '../engine/rng';
import type { RunLog } from '../engine/runLog';
import { bossRushEntry, bossRushReward } from '../engine/specialDungeon';
import { towerReward } from '../engine/tower';
import { featureUnlocked } from '../engine/unlocks';
import { gainRefine } from '../weapon';
import type { OwedGear, SaveData } from './types';

const logsOf = (save: Pick<SaveData, 'runLog' | 'otherTracks'>): RunLog[] => [save, ...(save.otherTracks ?? [])].map((t) => t.runLog).filter((l) => l !== undefined);

/** 영웅 장신구 한 개 (탑·챕터 보스 어려움 보상과 같은 굴림) */
function owe(kind: GearKind, grade: GearGrade, star: number, source: OwedGear['source'], seed: number): OwedGear {
  const rng = createRng(seed >>> 0);
  return { ...rollGear({ kind, grade, star, epicAccessory: true }, () => nextFloat(rng)), source };
}

/** 장비가 열리기 전(openedAt 앞)에 깬 첫 보상 중 못 받은 장신구 */
function missedGear(save: SaveData, openedAt: number): OwedGear[] {
  const out: OwedGear[] = [];
  const S = BALANCE.provisional.adventure.hardBossFirstGear;
  for (const log of logsOf(save)) {
    const given = (log.gear ?? []).filter((g) => g.source === 'tower');
    for (const b of log.towerBattles ?? []) {
      if (!b.won || !b.firstClear || b.at >= openedAt || !towerReward(b.floor).accessory || given.some((g) => g.at === b.at)) continue;
      out.push(owe('accessory', 'epic', b.star, 'tower', b.at ^ (b.floor * 7919)));
    }
    // 모험 기록에는 시각이 없다 → 첫 클리어 수에서 받은 수를 뺀다
    const firsts = (log.runs ?? []).filter((r) => r.stageDiff === 'hard' && r.stageClear?.first && r.stage && getStage(r.stage)?.kind === 'boss');
    const paid = (log.gear ?? []).filter((g) => g.source === 'stage').length;
    for (const r of firsts.slice(0, Math.max(0, firsts.length - paid))) out.push(owe(S.kind as GearKind, S.grade as GearGrade, MAX_DIFFICULTY, 'stage', (r.seed ?? 0) ^ 0x2545f491));
  }
  return out;
}

/** 무기가 열리기 전에 이긴 보스전의 제련석: 보스마다 첫 승리 한 번 몫 */
function missedRefine(save: SaveData, openedAt: number): number {
  let n = 0;
  for (const log of logsOf(save)) {
    const seen = new Set<string>();
    for (const r of log.specialRuns ?? []) {
      if (r.mode !== 'boss' || !r.won || r.practice || seen.has(r.target)) continue;
      seen.add(r.target);
      const e = bossRushEntry(r.target);
      if (e && r.at < openedAt && !r.refine) n += bossRushReward(e, r.star).refine;
    }
  }
  return n;
}

/** 남긴 장비(소급분)를 가방 빈 칸만큼 넣는다. 넣은 수 */
export function grantOwedGear(save: SaveData, nowMs: number): number {
  const owed = save.shared.gearOwed ?? [];
  let got = 0;
  while (owed.length > 0) {
    const { source, ...roll } = owed[0]!;
    const it = grantGear(save.shared.gear, roll as GearRoll, nowMs);
    if (!it) break;
    save.runLog.gear.push({ at: nowMs, factionId: save.factionId, kind: 'get', uid: it.uid, gearKind: it.kind, grade: it.grade, star: it.star, source });
    owed.shift();
    got++;
  }
  if (owed.length > 0) save.shared.gearOwed = owed;
  else delete save.shared.gearOwed;
  return got;
}

/** 열린 기능마다 한 번: 못 받은 첫 보상을 준다 (checkUnlocks 가 부른다) */
export function settleRetroRewards(save: SaveData, nowMs: number): void {
  const due = (id: 'gear' | 'weapon'): boolean => {
    if (!featureUnlocked(save, id) || save.shared.retroPaid?.[id]) return false;
    (save.shared.retroPaid ??= {})[id] = true;
    return true;
  };
  if (due('gear')) {
    const missed = missedGear(save, save.shared.unlocks.gear!);
    if (missed.length > 0) {
      save.shared.gearOwed = [...(save.shared.gearOwed ?? []), ...missed];
      grantOwedGear(save, nowMs);
    }
  }
  if (due('weapon')) gainRefine(save, missedRefine(save, save.shared.unlocks.weapon!), 'boss', nowMs);
}
