// 맡겨 두는 수련의 화면 조각 (GDD 8-9 v6.725): 남은 시간 글 · 0.5초 시계 · 막힌 이유 한 줄 · 완료 결과 내용. 수련 화면·수련장 카드·방 이름표가 같이 쓴다.
import { BALANCE } from '../config/balance';
import { STAT_IDS, type StatId } from '../data/schema';
import type { FactionConfig } from '../engine/faction';
import { trainingRemainMs, type TrainingResult } from '../engine/training';
import type { SaveData, SessionBlock } from '../game';
import { powerGainRow } from './bha/combatPower';
import { el } from './bha/dom';
import { evChipRow, type EvGain } from './bha/evChips';
import { fullnessDeltaText } from './bha/fullness';
import { tutorialCardOpen } from './bha/overlayHost';
import { anyWindowOpen } from './bha/windowState';
import { fixParticles } from '../engine/josa';

const T = BALANCE.provisional.training.session;
const LB = BALANCE.provisional.liberation;

/** 남은 시간 '59:07' (1시간 이상이면 '1:00:00') */
export function remainText(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const two = (n: number): string => String(n).padStart(2, '0');
  const m = Math.floor(s / 60);
  return m >= 60 ? `${Math.floor(m / 60)}:${two(m % 60)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}

/** 걸리는 시간 '1시간' · '1시간 30분' · '45분' */
export function durationText(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return [h > 0 ? `${h}시간` : '', m > 0 ? `${m}분` : ''].filter(Boolean).join(' ') || '0분';
}

/** 0.5초마다 남은 시간을 알린다: 수련 중이면 paint(글), 다 됐거나 안 보여 준 결과가 있으면 done() — 다른 창·안내 카드가 떠 있으면 기다린다.
 *  settle = done 전에 창 없이 지나야 하는 횟수(방 = 복귀 창이 먼저 뜨게). root 가 화면에서 빠지면 저절로 멈춘다 */
export function watchTraining(root: HTMLElement, save: Pick<SaveData, 'training'>, paint: (text: string) => void, done: () => void, settle = 1): void {
  let quiet = 0;
  const step = (): void => {
    const a = save.training.active;
    const left = a ? trainingRemainMs(a, Date.now()) : 0;
    if (a && left > 0) paint(remainText(left));
    else if (a || save.training.result) {
      quiet = anyWindowOpen() || tutorialCardOpen() ? 0 : quiet + 1;
      if (quiet >= settle) { quiet = 0; done(); }
    }
  };
  const timer = window.setInterval(() => (root.isConnected ? step() : window.clearInterval(timer)), 500);
  const a = save.training.active;
  if (a) paint(remainText(trainingRemainMs(a, Date.now())));
}

/** 시작할 수 없는 이유 한 줄 (배분이 덜 됐으면 '남은 점수'가 보이므로 빈 글) */
export function trainingBlockText(f: FactionConfig, reason: Exclude<SessionBlock, 'tier' | 'busy'>): string {
  switch (reason) {
    case 'dead': return '방에서 [부활]해야 수련할 수 있습니다.';
    case 'dying': return '빈사 상태로는 수련할 수 없습니다.';
    case 'expedition': return '진행 중인 모험을 끝내야 합니다.';
    case 'full': return '노력치가 모두 상한입니다.';
    case 'tickets': return '수련권이 없습니다. 강적·보스가 가끔 줍니다.';
    case 'fullness': return fixParticles(`${f.fullnessName}이(가) ${T.fullnessCost} 이상이어야 합니다.`);
    case 'condition': return `컨디션이 ${T.conditionCost} 이상이어야 합니다.`;
    case 'points': return '';
  }
}

/** 노력치 칩 (오른 몫 + 상한에 막힌 '가득') */
export function trainingEvChips(factionId: string, ev: Partial<Record<StatId, number>>, blocked: Partial<Record<StatId, number>>): HTMLElement | null {
  const full = (s: StatId): boolean => (blocked[s] ?? 0) > 0.005;
  const gains: EvGain[] = STAT_IDS.filter((s) => Math.round(ev[s] ?? 0) > 0).map((s) => ({ stat: s, amount: Math.round(ev[s]!), full: full(s) }));
  return evChipRow(factionId, { gains, fullOnly: STAT_IDS.filter((s) => full(s) && Math.round(ev[s] ?? 0) <= 0) });
}

/** 완료 창 내용: 오른 노력치 → 전투력 전 → 후 → 배부름·컨디션 변화 (수련 완료를 막 이뤘으면 그 한 줄) */
export function trainingDoneContent(f: FactionConfig, r: TrainingResult, power: { from: number; to: number }): HTMLElement {
  const box = el('div', 'bha-stack');
  box.dataset.trainResult = String(r.rounds);
  const chips = trainingEvChips(f.id, r.ev, r.blocked);
  const gain = powerGainRow(power);
  const down = [fullnessDeltaText(f.fullnessName, r.hunger), Math.round(r.condition) !== 0 ? `컨디션 −${Math.abs(Math.round(r.condition))}` : ''].filter(Boolean).join(' · ');
  if (chips) box.append(chips);
  if (gain) box.append(gain);
  if (down) box.append(el('p', 'bha-train__down', down));
  if (r.completedNow) box.append(el('p', 'bha-train__complete', f.training.completeText), el('p', 'bha-train__down', `${f.liberation.name} 능력치 ×${LB.uniqueStatMultiplier} → ×${LB.trainedStatMultiplier}`));
  return box;
}
