// 고유 효과 문구 (GDD 9-1 전설 고유 효과 · 11-3 칭호 효과): 효과 데이터(uniqueFx) → 화면 글. 이름은 종족 설정·종족표에서 읽는다
import { statName } from '../data/elements';
import { raceName } from '../data/enemies/races';
import { extraFxOf } from '../data/extraFx';
import type { UniqueFx } from '../data/uniqueFx';
import type { FactionConfig } from '../engine/faction';
import { GEAR_OPTION_STATS } from '../engine/gear';
import { engraveFx } from '../engine/weapon';
import { fixParticles } from '../engine/josa';
import { BLOCK_WORDS } from './labels';

type TextFaction = Pick<FactionConfig, 'id' | 'riskGaugeName'>;

/** 고유 블록이 있어야 도는 효과 */
const NEEDS_OWN: ReadonlySet<UniqueFx['kind']> = new Set(['critSpawn', 'ownShare']);
export const NO_OWN_BLOCK_NOTE = '고유 블록이 생기면 작동';

function line(f: UniqueFx, faction: TextFaction): string {
  switch (f.kind) {
    case 'stat': return `${statName(f.stat, faction.id)}${f.stat === 'aspd' ? '(능력치)' : ''} +${f.pct}%`; // 최종 공격속도 +%(attackSpeed)와 구별 (C.1005)
    case 'statAll': return `올스탯 +${f.pct}%`;
    case 'dealt': return `피해 +${f.pct}%`;
    case 'heavyTaken': return `적 강공격 피해 −${f.pct}%`;
    case 'raceTaken': return `${raceName(f.race)}에게 받는 피해 −${f.pct}%`;
    case 'raceDealt': return `${raceName(f.race)}에게 주는 피해 +${f.pct}%`;
    case 'raceExtra': return fixParticles(`${raceName(f.race)}을(를) 타격 시 추가 데미지 ${f.pct}%`);
    case 'riskGain': return `${faction.riskGaugeName} 오름 −${f.pct}%`;
    case 'riskLow': return `${faction.riskGaugeName} ${f.at} 이하면 피해 +${f.pct}%`;
    case 'chainNext': return `${f.chain}체인 블록을 쓰면 다음 블록 피해 +${f.pct}%`;
    case 'dodge': return `회피율 +${f.pct}%`;
    case 'evadePower': return `회피 시 ${f.seconds}초간 ${statName('atk', faction.id)} +${f.pct}%`;
    case 'attackSpeed': return `공격속도 +${f.pct}%`;
    case 'critSpawn': return `치명타가 터지면 고유 블록 1개 생성 (${f.seconds}초에 1번)`;
    case 'hurtRamp': return `피격 시마다 피해 +${f.pct}% (전투 동안 최대 ${f.max}번)`;
    case 'ownShare': return `고유 블록이 아닌 블록 등장 확률 −${f.pct}% (줄어든 몫은 고유 블록으로)`;
    case 'blockRepeat': return `블록을 쓸 때 ${f.pct}% 확률로 한 번 더 나감`;
    case 'survive': return `쓰러질 공격을 한 번 버티고 ${f.seconds}초 무적 (전투당 1번${f.off.length > 0 ? `, ${f.off.map((o) => ({ tower: '탑', rank: '번호 쟁탈전' })[o]).join('·')} 제외` : ''})`;
    case 'matchup': return `주는 피해 상성: 불리 ×${f.weak} · 유리 ×${f.strong}`;
    case 'releaseSeconds': return `해방 시간 +${f.seconds}초`;
    case 'lowHp': return `체력이 낮을수록 피해 증가 (최대 +${f.pct}%)`;
    case 'startBlock': return `전투 시작 시 ${Math.min(100, f.pct)}% 확률로 블록 1개 추가${f.pct > 100 ? ` (${f.pct - 100}% 확률로 1개 더)` : ''}`;
    case 'opener': return `전투 시작 후 ${f.seconds}초간 피해 +${f.pct}%`;
    case 'hitHeal': return `타격 시 ${f.pct}% 확률로 체력 ${f.heal}% 회복`;
    case 'critNext': return `치명타가 터지면 다음 블록 피해 +${f.pct}%`;
    case 'alternate': return `직전과 다른 블록을 쓰면 그 블록 피해 +${f.pct}%`;
    case 'chainShield': return `${f.chain}체인을 쓰면 체력 ${f.pct}% 보호막 (${f.seconds}초, 다시 쓰면 새로 갱신)`;
    case 'hurtBlock': return `피격 시 ${f.pct}% 확률로 블록 1개 생성`;
    case 'lowTaken': return `체력 ${f.at}% 이하면 받는 피해 −${f.pct}%`;
    case 'voidGauge': return `${BLOCK_WORDS.void} 블록을 쓰면 해방 게이지 +${f.amount}`;
    case 'releaseHeal': return `해방하면 체력 ${f.pct}% 회복`;
    case 'winCondition': return `모험 전투에서 이기면 컨디션 +${f.amount}`;
    case 'goldGain': return `모험 골드 +${f.pct}%`;
    case 'tickHeal': return `${f.seconds}초마다 체력 ${f.heal}% 회복`;
    case 'winHeal': return `전투에서 이기면 체력 ${f.pct}% 회복`;
    case 'crit': return `치명타 확률 +${f.pct}%`;
    case 'critDamage': return `치명타 피해 +${f.pct}%`;
    case 'voidMult': return `${BLOCK_WORDS.void} 블록 확률 ×${f.mult}`;
  }
}

/** 효과마다 한 줄. hasOwn = false(고유 블록이 아직 없는 몸)면 쉬는 효과에 짧게 표시 */
export function uniqueFxLines(list: readonly UniqueFx[], faction: TextFaction, hasOwn = true): string[] {
  return list.map((f) => `${line(f, faction)}${!hasOwn && NEEDS_OWN.has(f.kind) ? ` — ${NO_OWN_BLOCK_NOTE}` : ''}`);
}

/** 올스탯이 올리는 능력치 이름 (체력·힘·지능·방어·정신력) */
export const allStatNames = (factionId: string): string => GEAR_OPTION_STATS.map((s) => statName(s, factionId)).join('·');

/** 상세 설명용: 올스탯 줄에 어떤 능력치인지 붙인다 (C.1004) */
export function uniqueFxDetailLines(list: readonly UniqueFx[], faction: TextFaction, hasOwn = true): string[] {
  const names = allStatNames(faction.id);
  return uniqueFxLines(list, faction, hasOwn).map((t, i) => (list[i]!.kind === 'statAll' ? `${t} (${names})` : t));
}

/** 패치 툴로 붙인 추가 효과 줄 (펫·진화체, C.1003). 없으면 빈 목록 */
export const extraFxLines = (box: 'pets' | 'forms', id: string | null | undefined, faction: TextFaction, hasOwn = true): string[] => uniqueFxDetailLines(extraFxOf(box, id), faction, hasOwn);

/** 발동형 각인석이 하는 일 한 줄 (능력치형 각인석은 이름이 곧 효과라 빈 목록) */
export function engraveFxLines(stone: string, faction: TextFaction): string[] {
  const f = engraveFx(stone);
  return f ? uniqueFxLines([f], faction) : [];
}
