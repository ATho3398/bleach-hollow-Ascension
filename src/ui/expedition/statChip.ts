// 걷기 상태 칩 (expeditionView.ts 에서 나눔, C.935)

import { el, icon } from '../bha/dom';

/** 걷기 상태 칩 (리디자인 v2 .bha-chip--status, GDD 183장 S08): 아이콘 + 작은 막대 + 고정 폭 숫자(nw 자리) [+ 뒤 글].
 *  color = 디자인 토큰 이름(막대·아이콘 색). 위험이면 위험 색 테두리. 이름·값 전체는 aria-label·title 로 */
export function statChip(iconId: string, color: string, label: string, nw: number, suffix = ''): {
  el: HTMLElement;
  set: (frac: number, text: string, danger: boolean, extra?: string, full?: string) => void;
} {
  const c = el('span', 'bha-chip bha-chip--status bha-exp__stat');
  c.style.setProperty('--c', `var(${color})`);
  c.style.setProperty('--nw', `${nw}ch`);
  c.setAttribute('role', 'img');
  const fill = el('i');
  const bar = el('span', 'bha-chip-meter');
  bar.append(fill);
  const num = el('b');
  const after = el('span', 'bha-exp__statx');
  c.append(icon(iconId, 'sm'), bar, num);
  if (suffix) c.append(el('span', 'bha-exp__statsuf', suffix));
  c.append(after);
  return {
    el: c,
    set: (frac, text, danger, extra = '', full) => {
      fill.style.width = `${Math.round(Math.max(0, Math.min(1, frac)) * 100)}%`;
      num.textContent = text;
      after.textContent = extra;
      after.hidden = extra === '';
      c.classList.toggle('is-danger', danger);
      c.classList.toggle('bha-chip--alert', danger); // 공용 상태 칩 위험 = 빨간 테두리 (C.296)
      const say = full ?? `${label} ${text}${extra ? ` · ${extra}` : ''}`;
      c.setAttribute('aria-label', say);
      c.title = say;
    },
  };
}
