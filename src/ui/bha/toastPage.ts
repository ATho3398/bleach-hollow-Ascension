// 목록 화면(.bha-lcdpage — 가방·상점·도감 등)의 공용 알림 띠 자리 (검수490 6, GDD 14-5): 맨 위 가운데 띠가 머리 줄(제목·탭·재화)과
// 바로 아래 탭 줄을 덮었다 — 가로는 가운데 그대로, 세로만 머리·탭 줄·먼저 뜬 띠와 안 겹치는 첫 자리로 내린다(C.899 '안 겹치는 첫 자리'와 같은 식).
// 방·온천(toastLow)·설정(아래 가운데, lcd.css)·가운데 띠는 그대로. 종족 무관.
import { elementLocalBox } from './viewport';

type Band = { top: number; bottom: number; left: number; right: number };

/** 띠 위 끝 y (기기 안 좌표): start 에서 시작해 가로 [left, right] 와 겹치는 막는 것들 아래 끝 + gap 으로 내려가며 첫 빈 자리. limit(띠 아래 끝 한계)을 넘으면 null */
export function pageToastTop(o: { h: number; left: number; right: number; start: number; limit: number; gap: number; blockers: readonly Band[] }): number | null {
  let top = o.start;
  const cols = o.blockers.filter((b) => b.left < o.right && b.right > o.left && b.bottom > b.top);
  for (let i = 0; i < 20; i++) {
    if (top + o.h > o.limit) return null;
    const hit = cols.filter((b) => b.top < top + o.h && b.bottom > top);
    if (!hit.length) return top;
    top = Math.max(...hit.map((b) => b.bottom)) + o.gap;
  }
  return null;
}

/** 피할 것: 머리 줄 안 보이는 것들 + 본문 탭 줄 (목록 칸·카드는 피하지 않는다 — 띠는 누름 통과) */
const BLOCK_SEL = '.bha-lcdpage__head [role="tablist"], .bha-lcdpage__head .bha-btn, .bha-lcdpage__title, .bha-lcdpage__sub, .bha-lcdpage__aside > *, .bha-lcdpage__body [role="tablist"]';

/** 띠 하나를 목록 화면 자리로 (자리가 없거나 목록 화면이 아니면 손대지 않는다 = 옛 맨 위 가운데) */
export function placePageToast(t: HTMLElement, host: HTMLElement): void {
  if (t.classList.contains('bha-toast--center') || t.classList.contains('is-low')) return;
  const lcd = host.closest('.bha-lcd') ?? host;
  if (lcd.querySelector('[data-screen="settings"]')) return; // 설정 = 아래 가운데 (lcd.css)
  const page = [...lcd.querySelectorAll<HTMLElement>('.bha-app.bha-lcdpage')].find((p) => p.isConnected && p.offsetWidth > 0);
  if (!page) return;
  const base = (t.offsetParent as HTMLElement | null) ?? host;
  const hr = elementLocalBox(base);
  const w = t.offsetWidth, h = t.offsetHeight;
  if (!w || !h || !hr.height) return;
  const gap = parseFloat(getComputedStyle(t).getPropertyValue('--bha-sp-1')) || 2;
  const borderT = parseFloat(getComputedStyle(base).borderTopWidth) || 0;
  const cx = hr.left + hr.width / 2;
  const others = [...host.querySelectorAll<HTMLElement>('.bha-toast.is-under')].filter((x) => x !== t && !x.classList.contains('is-out'));
  const blockers = [...page.querySelectorAll<HTMLElement>(BLOCK_SEL), ...others].filter((b) => b.offsetWidth > 0).map((b) => elementLocalBox(b));
  const pr = elementLocalBox(page);
  const top = pageToastTop({ h, left: cx - w / 2 - gap, right: cx + w / 2 + gap, start: hr.top + borderT + gap, limit: pr.bottom, gap, blockers });
  if (top === null) return;
  t.classList.add('is-under');
  t.style.setProperty('--toast-top', `${Math.round(top - hr.top - borderT)}px`);
}
