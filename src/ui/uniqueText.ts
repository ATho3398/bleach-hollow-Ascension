// 고유 효과 문구 (GDD 9-1 전설 고유 효과 · 11-3 칭호 효과): 효과 데이터(uniqueFx) → 화면 글. 이름은 종족 설정·종족표에서 읽는다
import { statName } from '../data/elements';
import { raceName } from '../data/enemies/races';
import type { UniqueFx } from '../data/uniqueFx';
import type { FactionConfig } from '../engine/faction';
import { fixParticles } from '../engine/josa';
import { BLOCK_WORDS } from './labels';

type TextFaction = Pick<FactionConfig, 'id' | 'riskGaugeName'>;

/** 고유 블록이 있어야 도는 효과 */
const NEEDS_OWN: ReadonlySet<UniqueFx['kind']> = new Set(['critSpawn', 'ownShare']);
export const NO_OWN_BLOCK_NOTE = '고유 블록이 생기면 작동';

function line(f: UniqueFx, faction: TextFaction): string {
  switch (f.kind) {
    case 'stat': return `${statName(f.stat, faction.id)} +${f.pct}%`;
    case 'statAll': return `모든 능력치 +${f.pct}%`;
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
    case 'voidMult': return `${BLOCK_WORDS.void} 블록 확률 ×${f.mult}`;
  }
}

/** 효과마다 한 줄. hasOwn = false(고유 블록이 아직 없는 몸)면 쉬는 효과에 짧게 표시 */
export function uniqueFxLines(list: readonly UniqueFx[], faction: TextFaction, hasOwn = true): string[] {
  return list.map((f) => `${line(f, faction)}${!hasOwn && NEEDS_OWN.has(f.kind) ? ` — ${NO_OWN_BLOCK_NOTE}` : ''}`);
}
