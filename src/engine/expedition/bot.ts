// 원정 자동 플레이어: 밸런스 점검·테스트용. 손에 든 타일을 앞쪽 빈 슬롯에 놓고, 정해진 바퀴에서 귀환한다.
import { autoFeatureChoice, isFeatureEvent } from './featureRoom';
import { getTrait } from '../../data/traits';
import { elementCounts, isFull, slotKind, statAbsorbOnly, type BuildState } from '../absorb';
import { playCombatBot } from '../combat';
import {
  advance, branchChoices, branchMapOf, chooseAbsorb, chooseContinue, chooseDraft, chooseRelease, chooseReturn, enterBranchNode, finishBattle, finishRest, pickBranchTiles,
  placeTile, resolveEvent, startBattle, type ExpeditionState,
} from './expedition';
import { getTile } from '../../data/tiles';
import { BALANCE } from '../../config/balance';
import { synergyPairs } from './variants';
import { mazeHint, towardGoal, type MazeHintKind } from './maze';

export interface AutoOptions {
  /** 이 바퀴를 마치면 귀환 */
  returnAfterLap: number;
  /** 둥지 칸에서 이어 온 체력이 이 비율 아래면 returnAfterLap 전이라도 귀환 (GDD 121장 8 — 사냥 힐이 줄어 사람도 체력을 보고 이어 간다). 없으면 체력을 안 본다 */
  minContinueHp?: number;
  /** 전투마다 체력을 가득 채워 시작 (체력 이어 가기 끔): 리스크·흡수 같은 다른 계통만 재는 점검 봇용 — 생존은 이어하기 가드(GDD 121장 8)가 따로 본다 */
  fullHp?: boolean;
  /** 전투 대신 플레이: 기본은 블록 봇 */
  playBattle?: (s: ReturnType<typeof startBattle>) => void;
  /** 손에 든 타일을 놓는가 (기본 true) */
  place?: boolean;
  /** 흡수 화면에서: 'release' = 항상 놓아줌(기본, P2 가드 유지), 'absorb' = 흡수하고 계통을 모으는 쪽으로 장착 */
  absorb?: 'release' | 'absorb';
  /** absorb 가 'absorb' 일 때만: 이 제안(계통)을 흡수할지 정하는 정책. false 면 놓아준다 (계통을 몰거나 흩는 점검 봇용, 없으면 항상 흡수) */
  absorbWanted?: (exp: ExpeditionState) => boolean;
  /** 둥지 칸에 닿을 때마다(바퀴를 마칠 때) 부른다 — 바퀴별 완주·끝 체력을 재는 점검용 (GDD 134장 5) */
  onLapEnd?: (exp: ExpeditionState) => void;
}

/** 미로 갈림길 카드 고르기 규칙 (GDD 6-17 ⑥ '체력 낮으면 휴식, 여유 있으면 강적·보물' — 봇도 사람처럼 칸 내용 대신 카드의 기척 힌트만 본다):
 *  체력 < low → 휴식 > 힌트 없음 > 보물 > 전투 많음 > 강적, 체력 ≥ high → 강적 > 보물 > 전투 많음 > 힌트 없음 > 휴식, 그 사이 → 보물 > 휴식 > 힌트 없음 > 전투 많음 > 강적.
 *  같은 점수면 보스 쪽(목적지에 가까워지는 방향) 먼저, 그다음 카드 순서(위·오른쪽·아래·왼쪽) */
export const BOT_BRANCH = { low: 0.4, high: 0.7 } as const;
export function botBranchPick(exp: ExpeditionState, choices: readonly string[]): string {
  const m = branchMapOf(exp)!;
  const at = exp.branch!.at;
  const hp = exp.hpFraction ?? 1;
  const order: (MazeHintKind | null)[] = hp < BOT_BRANCH.low ? ['rest', null, 'treasure', 'battles', 'elite']
    : hp >= BOT_BRANCH.high ? ['elite', 'treasure', 'battles', null, 'rest']
      : ['treasure', 'rest', null, 'battles', 'elite'];
  const score = (id: string) => order.indexOf(mazeHint(m, at, id).kind) * 2 + (towardGoal(m, at, id) ? 0 : 1);
  return [...choices].sort((a, b) => score(a) - score(b))[0]!;
}

const KIND_SCORE = { skill: 3, passive: 2, part: 1 } as const;

/** 봇의 특성 점수: 슬롯에 같은 속성이 많을수록(속성 보너스), skill > passive > part, 보스 특성 가산 */
function traitScore(b: BuildState, id: string): number {
  const t = getTrait(id);
  return (elementCounts(b)[t.element] ?? 0) * 10 + KIND_SCORE[t.kind] + (t.boss ? 2 : 0);
}

/** 후보 중 가장 좋은 특성과, 가득 찼을 때 교체할 슬롯(교체가 이득이 아니면 null = 포기) */
export function botPickTrait(exp: ExpeditionState): { traitId: string | null; replaceSlot: number | null } {
  const offer = exp.absorbOffer;
  if (!offer || offer.candidates.length === 0) return { traitId: null, replaceSlot: null };
  const best = [...offer.candidates].sort((a, b) => traitScore(exp.build, b) - traitScore(exp.build, a))[0]!;
  if (!isFull(exp.build)) return { traitId: best, replaceSlot: null };
  // 가득 참: 가장 점수 낮은 슬롯을 비교 (새 특성의 속성 개수는 교체될 슬롯이 빠진 뒤로 계산)
  let worst = 0;
  let worstScore = Infinity;
  exp.build.slots.forEach((id, i) => {
    if (slotKind(exp.build, i) !== 'block') return; // 메인·착용 불가·빈 블록 칸은 바꾸지 않는다 (여기 오면 노멀은 이미 다 밀려났다)
    const t = getTrait(id!);
    const sc = (elementCounts(exp.build)[t.element] ?? 0) * 10 + KIND_SCORE[t.kind];
    if (sc < worstScore) {
      worstScore = sc;
      worst = i;
    }
  });
  const trial = { owned: exp.build.owned, main: exp.build.main, slots: exp.build.slots.map((x, i) => (i === worst ? null : x)) };
  if (worstScore === Infinity) return { traitId: null, replaceSlot: null };
  return traitScore(trial, best) > worstScore ? { traitId: best, replaceSlot: worst } : { traitId: null, replaceSlot: null };
}

export function placeAll(exp: ExpeditionState, maxTiles = 4): void {
  for (const id of [...exp.hand]) {
    if (exp.slots.filter((x) => x !== null).length >= maxTiles) return;
    for (let c = exp.pos + 1; c < exp.slots.length; c++) {
      if (exp.slots[c] === null) {
        placeTile(exp, id, c);
        break;
      }
    }
  }
}

/** 드래프트 봇 (GDD 25-5 ①): 앞쪽 첫 빈 칸에 놓았을 때 시너지가 생기는 카드 > 이벤트 타일 > 첫 카드. 고른 카드는 바로 그 칸에 놓는다(덱 놓기 상한과 별개) */
export function botDraft(exp: ExpeditionState): void {
  const d = exp.draft;
  if (!d || d.picked !== null) return;
  const cell = exp.slots.findIndex((x, c) => c > exp.pos && c >= 1 && x === null);
  const before = synergyPairs(exp.slots).length;
  const score = (id: string): number => {
    let sc = getTile(id).kind === 'event' ? 1 : 0;
    if (cell >= 1) {
      const trial = [...exp.slots];
      trial[cell] = id;
      if (synergyPairs(trial).length > before) sc += 2;
    }
    return sc;
  };
  let best = 0;
  d.options.forEach((id, i) => {
    if (score(id) > score(d.options[best]!)) best = i;
  });
  chooseDraft(exp, best);
  if (cell >= 1) placeTile(exp, d.options[best]!, cell);
}

/** 이벤트 봇 (GDD 25-5 ③): 상인 = 사지 않고 지나감(골드를 묻지 않고 쓰지 않는다), 제단 = 리스크가 넉넉하면 첫 특성, 갈림길 = 골드 */
export function botEvent(exp: ExpeditionState): void {
  if (!exp.eventPending) return;
  resolveEvent(exp, botEventChoice(exp));
}

/** 이벤트 봇의 선택 (자동 진행 이벤트 창도 같은 규칙 — GDD 6-17 ②, C.732): 고를 번호, null = 그냥 지나간다 */
export function botEventChoice(exp: ExpeditionState): number | null {
  const ev = exp.eventPending;
  if (!ev) return null;
  let choice: number | null = null;
  if (ev.event === 'altar') choice = (ev.traits ?? []).length > 0 && exp.risk + BALANCE.provisional.tileVariants.events.altar.risk < 70 ? 0 : null;
  else if (ev.event === 'crossroads') choice = 1;
  else if (isFeatureEvent(ev.event)) choice = autoFeatureChoice(exp, ev.event);
  return choice;
}

export function playExpedition(exp: ExpeditionState, opt: AutoOptions): ExpeditionState {
  for (let guard = 0; exp.phase !== 'ended' && guard < 10000; guard++) {
    if (exp.phase === 'moving' && exp.branch) {
      // 미로 (GDD 6-17): 출발 전 타일 = 가진 타일 앞에서 최대 5개, 갈림길이 아니거나 자동이면 엔진이 걷고(자동 = 무작위 카드), 갈림길이면 봇 카드 고르기 규칙
      if (exp.branch.visited.length === 1 && exp.branch.picked.length === 0 && opt.place !== false) pickBranchTiles(exp, exp.deck.filter((id) => BALANCE.provisional.maze.rooms.boostByKind[getTile(id).kind]).slice(0, BALANCE.provisional.maze.picksMax)); // 미로에 방이 없는 타일(메아리)은 빼고
      const choices = branchChoices(exp);
      if (exp.branch.auto || choices.length === 0) {
        if (advance(exp) === null && exp.phase === 'moving') break; // 더 갈 곳이 없다(보스에게 졌는데 끝나지 않은 것 등 — 방어)
      } else enterBranchNode(exp, botBranchPick(exp, choices));
    } else if (exp.phase === 'moving') {
      if (opt.place !== false) placeAll(exp);
      advance(exp);
    } else if (exp.phase === 'battle') {
      if (opt.fullHp) exp.hpFraction = 1;
      const b = startBattle(exp);
      (opt.playBattle ?? playCombatBot)(b);
      finishBattle(exp, b);
    } else if (exp.phase === 'absorb') {
      if (opt.absorb === 'absorb' && (opt.absorbWanted?.(exp) ?? true)) {
        // 능력치만·놓아주기만 화면(초월자 전용 블록 몸·허무 적, GDD 8-3 v6.154)은 능력치 흡수
        if (exp.absorbOffer && statAbsorbOnly(exp.absorbOffer)) chooseAbsorb(exp, null, undefined, 'stat');
        else {
          const pick = botPickTrait(exp);
          chooseAbsorb(exp, pick.traitId, pick.replaceSlot);
        }
      } else chooseRelease(exp);
    } else if (exp.phase === 'rest') finishRest(exp);
    else if (exp.phase === 'event') botEvent(exp);
    else if (exp.phase === 'nest-choice' && exp.branch) {
      // 미로 휴식 칸·체크포인트 창: 체력이 기준 아래면 귀환, 아니면 계속 (바퀴 기준 returnAfterLap 은 미로에서 안 씀)
      if (opt.minContinueHp !== undefined && (exp.hpFraction ?? 1) < opt.minContinueHp) chooseReturn(exp);
      else chooseContinue(exp);
    } else if (exp.phase === 'nest-choice') {
      opt.onLapEnd?.(exp);
      if (opt.place !== false) placeAll(exp);
      if (opt.place !== false && exp.lap < opt.returnAfterLap) botDraft(exp); // 귀환해도 임시 타일은 사라질 뿐이라 먼저 고른다
      if (exp.lap >= opt.returnAfterLap || (opt.minContinueHp !== undefined && (exp.hpFraction ?? 1) < opt.minContinueHp)) chooseReturn(exp);
      else chooseContinue(exp);
    }
  }
  return exp;
}
