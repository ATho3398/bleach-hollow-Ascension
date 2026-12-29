// 특수 방 타일의 선택 버튼 (GDD 6-4, C.995): 고르면 엔진 resolveEvent 로. 무엇이 일어나는지는 창 위 설명(eventHint)과 버튼 글이 말한다
import { statName } from '../../data/elements';
import { TRADE_CURRENCY_NAME } from '../../data/economy';
import { getMaterial } from '../../data/materials';
import { STAT_IDS } from '../../data/schema';
import { crossroadsGold, goldAvailable, type ExpeditionState } from '../../engine/expedition';
import { gambleStake, type FeatureEvent } from '../../engine/expedition/featureRoom';
import type { EventPending } from '../../engine/expedition/variants';
import { numText } from '../../numText';
import { button } from '../bha/dom';

/** lines = 창 본문 줄 · choices = 선택 버튼 · leave = 그냥 지나가기 (없으면 꼭 골라야 하는 방) */
export interface FeatureChoices { lines: string[]; choices: HTMLElement[]; leave: HTMLElement | null }

export function featureChoices(exp: ExpeditionState, ev: EventPending & { event: FeatureEvent }, act: (choice: number | null) => void): FeatureChoices {
  const go = (label: string, icon: string, i = 0, o: { danger?: boolean; disabled?: boolean } = {}): HTMLElement =>
    button({ label, icon, ...(o.danger ? { variant: 'danger' as const } : {}), disabled: o.disabled ?? false, onClick: () => act(i) });
  const leave = (label = '그냥 지나가기'): HTMLElement => button({ label, icon: 'i-chevron-right', variant: 'ghost', onClick: () => act(null) });
  const hpLine = `지금 체력 ${Math.round((exp.hpFraction ?? 1) * 100)}%`;
  switch (ev.event) {
    case 'gamble': {
      const stake = gambleStake(crossroadsGold(exp)), have = goldAvailable(exp);
      return { lines: [`가진 ${TRADE_CURRENCY_NAME} ${numText(have)}`], choices: [go(`${TRADE_CURRENCY_NAME} ${numText(stake)} 걸기`, 'i-rare', 0, { disabled: have < stake })], leave: leave() };
    }
    case 'forge': return { lines: exp.gear ? [] : [`착용한 장비가 없습니다 — 고철을 팔아 ${TRADE_CURRENCY_NAME} ${numText(crossroadsGold(exp))}`], choices: [go(exp.gear ? '장비 벼리기' : '고철 줍기', 'i-attack')], leave: null };
    case 'curse': return { lines: [hpLine], choices: [go('저주 받기', 'i-warn', 0, { danger: true })], leave: leave() };
    case 'shortcut': return { lines: [], choices: [go('샛길로 가기', 'i-chevron-right')], leave: leave('원래 길로 가기') };
    case 'blockspring': return { lines: [], choices: [go('기운 받기', 'i-special')], leave: null };
    case 'statue': return { lines: [], choices: STAT_IDS.map((s, i) => go(`${statName(s, exp.factionId)} (${numText(exp.evolution.ev[s])})`, 'i-practice', i)), leave: null };
    case 'riddle': return { lines: [hpLine], choices: (ev.doors ?? []).map((_, i) => go(`${i + 1}번 문`, 'i-chevron-right', i)), leave: null };
    case 'ore': return { lines: [ev.mats ? Object.entries(ev.mats).map(([id, n]) => `${getMaterial(id)?.name ?? id} ×${n}`).join(' · ') : `${TRADE_CURRENCY_NAME} +${numText(crossroadsGold(exp))}`], choices: [go('캐기', 'i-practice')], leave: null };
    case 'seal': return { lines: [], choices: [go('봉인 풀기', 'i-special', 0, { danger: true })], leave: leave() };
  }
}
