// 전투력 표시 부품 (GDD 8-1·6-8·14절 v6.495, C.764): 방 상태 박스 줄 · 능력치 창 맨 위 줄 · 고르는 화면 '권장 전투력 n' (비교 색) · 바뀌면 +/− 숫자가 잠깐 떠오름.
// 종족 무관 — 숫자는 엔진 combatPower(능력치 창과 같은 출처). 모양은 room.css·screens-lcd.css 의 .bha-power* (기존 토큰만)
import { BALANCE } from '../../config/balance';
import { powerGrade, powerText } from '../../engine/combatPower';
import { contentRecommendedPower } from '../../engine/contentLevels';
import { el, icon } from './dom';

/** 지난번에 보여 준 전투력 (캐릭터 키별 — 화면을 다시 그려도 바뀐 몫만 뜬다). 처음 보는 키는 떠오름 없음 */
const lastShown = new Map<string, number>();

/** 지난번 값과 비교해 바뀐 몫 (처음이면 0) — 보여 준 값으로 기억한다 */
export function powerDelta(key: string, power: number): number {
  const prev = lastShown.get(key);
  lastShown.set(key, power);
  return prev === undefined ? 0 : power - prev;
}

/** +/− 떠오름 숫자 (row 안 절대 위치, 잠깐 뒤 사라짐). delta 0 이면 아무것도 안 붙인다 */
export function attachPowerDelta(row: HTMLElement, delta: number): void {
  if (delta === 0) return;
  const d = el('span', `bha-power__delta bha-num ${delta > 0 ? 'is-up' : 'is-down'}`, `${delta > 0 ? '+' : '−'}${powerText(Math.abs(delta))}`);
  d.setAttribute('aria-hidden', 'true');
  d.dataset.powerDelta = String(delta);
  row.append(d);
  window.setTimeout(() => d.remove(), BALANCE.provisional.combatPower.deltaMs);
}

/** 전투력 줄 '전투력 12,345' (방 상태 박스 맨 위 · 능력치 창 맨 위). key = 캐릭터 키(떠오름 비교), cls = 화면별 모양 */
export function powerRow(power: number, key: string, cls: string): HTMLElement {
  const row = el('span', `bha-power ${cls}`);
  row.dataset.combatPower = String(power);
  row.title = '전투력 — 능력치·노력치·강화·장비를 모두 모아 대강 센 정도(참고용)';
  row.append(el('span', 'bha-power__label', '전투력'), el('b', 'bha-power__num bha-num', powerText(power)));
  attachPowerDelta(row, powerDelta(key, power));
  return row;
}

/** 성장 결과의 전투력 한 줄 '전투력 1,000 → 1,026 (+26)' (GDD 8-1, C.1006). 안 바뀌었으면 null */
export function powerGainRow(p: { from: number; to: number } | null | undefined): HTMLElement | null {
  if (!p || p.from === p.to) return null;
  const d = p.to - p.from;
  const row = el('p', 'bha-powergain');
  row.dataset.powerGain = String(d);
  row.append(el('span', 'bha-power__label', '전투력'), ' ', el('span', 'bha-num', `${powerText(p.from)} → `), el('b', 'bha-power__num bha-num', powerText(p.to)), ' ',
    el('b', `bha-powergain__delta bha-num ${d > 0 ? 'is-up' : 'is-down'}`, `(${d > 0 ? '+' : '−'}${powerText(Math.abs(d))})`));
  return row;
}

/** 권장 전투력 줄 '권장 전투력 1,813' — 내 전투력과 비교 색(이상 초록 · 80~100% 노랑 · 그 아래 빨강). R = 그 난이도 적 기준 능력치 (같은 세기 스토리 스테이지의 권장 값, C.960) */
export function recPowerLine(mine: number, R: number, cls = ''): HTMLElement {
  return recPowerLineOf(mine, contentRecommendedPower(R), cls);
}

/** 내 전투력까지 함께 적는 한 줄 '내 전투력 1,994 / 권장 6,390' (GDD 11-2, C.1007 — 진급 시험·번호 쟁탈전 상세만). 비교 색은 권장 줄과 같다 */
export function recPowerVsLine(mine: number, R: number): HTMLElement {
  const line = recPowerLine(mine, R);
  line.querySelector('.bha-recpower__label')!.textContent = '/ 권장';
  line.querySelector('.bha-icon')!.after(el('span', 'bha-recpower__label', '내 전투력'), el('b', 'bha-num', powerText(mine)));
  return line;
}

/** 권장 전투력 줄 — 권장 값을 바로 받는다 (스토리 스테이지 = 측정 표, C.960) */
export function recPowerLineOf(mine: number, rec: number, cls = ''): HTMLElement {
  const grade = powerGrade(mine, rec);
  const line = el('span', `bha-recpower is-${grade}${cls ? ` ${cls}` : ''}`);
  line.dataset.recPower = String(rec);
  line.dataset.powerGrade = grade;
  line.title = `권장 전투력 ${powerText(rec)} · 내 전투력 ${powerText(mine)}`;
  line.append(icon('i-attack'), el('span', 'bha-recpower__label', '권장 전투력'), el('b', 'bha-recpower__num bha-num', powerText(rec)));
  return line;
}
