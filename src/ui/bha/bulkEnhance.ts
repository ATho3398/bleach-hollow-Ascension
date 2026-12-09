// 일괄 강화 창 (공용, GDD 9-1 v6.504 — 사용자 2026-12-09 "일괄강화 누르면 별도 창 나오고, 좌우 화살표 형식으로 두고 그거 누르고있으면 주르르륵 강화수치 올라가게 두면 될듯. 재료도 보여주고."):
// 공용 상세 창 틀(itemDialog) — 가운데 큰 목표 수치 + 양옆 ◀ ▶(한 번 = ±1, 누르고 있으면 계속, 오래 누를수록 빨라짐) · 아래 = 부르는 쪽이 그리는 줄(비용·효과) · [취소][강화].
// 종족·물건 무관 — 수치 범위와 줄 내용은 부르는 쪽이 준다(무기 부위 = weaponView).
import { button, el } from './dom';
import { itemDialog } from './itemUi';

/** 누르고 있기 반복 규칙: 첫 누름 = 1번 · delay 뒤부터 반복 · 간격은 start 에서 매번 × accel, min 까지 */
export const HOLD_REPEAT = { delay: 400, start: 150, accel: 0.85, min: 30 } as const;

/** n 번째 반복(0부터) 전 기다리는 시간 (ms) — 0번째 = delay, 그 뒤 = start × accel^(n−1) (min 아래로 안 내려감) */
export function holdRepeatGap(n: number): number {
  if (n <= 0) return HOLD_REPEAT.delay;
  return Math.max(HOLD_REPEAT.min, Math.round(HOLD_REPEAT.start * HOLD_REPEAT.accel ** (n - 1)));
}

/** 버튼을 누르고 있으면 step 을 반복 (step 이 false 를 돌려주면 멈춤). 손 뗌·벗어남·취소 = 멈춤. 키보드(Enter·Space) = 한 번 */
export function holdRepeat(btn: HTMLButtonElement, step: () => boolean): void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let n = 0;
  const stop = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };
  const tick = () => {
    if (!btn.isConnected || !step()) return stop();
    timer = setTimeout(tick, holdRepeatGap(++n));
  };
  btn.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    stop();
    n = 0;
    if (!step()) return;
    timer = setTimeout(tick, holdRepeatGap(0));
  });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel', 'blur'] as const) btn.addEventListener(ev, stop);
  btn.addEventListener('click', (e) => { if (e.detail === 0) step(); }); // 키보드·기기 버튼 누름 (포인터 클릭은 pointerdown 이 이미 함)
  btn.addEventListener('contextmenu', (e) => e.preventDefault()); // 길게 누를 때 폰 메뉴 안 뜨게
}

export interface BulkEnhanceSpec {
  /** 창 id (data-item-dialog) */
  id: string;
  /** 머리 줄 이름 ("칼날") */
  name: string;
  art: Node;
  /** 지금 강화 수치 */
  from: number;
  /** 갈 수 있는 최고 (가진 재화·재료 한도, ≤ hardMax) — from 보다 커야 창을 연다 */
  reach: number;
  /** 강화 최대 (100) */
  hardMax: number;
  /** 목표 수치에 맞춰 그리는 줄들 (비용 합계 / 보유 · 효과 지금 → 목표 · 열리는 칸) */
  rows: (target: number) => Node[];
  /** reach < hardMax 일 때 상한 이유 한 줄 ("골드가 모자라 +37까지") */
  capNote?: (reach: number) => string;
  onConfirm: (target: number) => void;
}

/** 일괄 강화 창을 연다. 처음 목표 = 지금 + 1. 돌려주는 함수는 창을 닫는다 */
export function bulkEnhanceDialog(s: BulkEnhanceSpec): () => void {
  const min = s.from + 1;
  const max = Math.min(s.hardMax, s.reach);
  let target = min;
  const num = el('b', 'bha-bulk__num bha-num');
  const rows = el('div', 'bha-bulk__rows');
  const dec = button({ label: '목표 낮추기', iconOnly: true, icon: 'i-chevron-left', variant: 'ghost' });
  const inc = button({ label: '목표 높이기', iconOnly: true, icon: 'i-chevron-right', variant: 'ghost' });
  dec.dataset.bulkDec = '';
  inc.dataset.bulkInc = '';
  const draw = () => {
    num.replaceChildren(`+${target}`);
    num.dataset.target = String(target);
    dec.disabled = target <= min;
    inc.disabled = target >= max;
    rows.replaceChildren(...s.rows(target));
  };
  const step = (d: number) => () => {
    const t = Math.max(min, Math.min(max, target + d));
    if (t === target) return false;
    target = t;
    draw();
    return t > min && t < max;
  };
  holdRepeat(dec, step(-1));
  holdRepeat(inc, step(+1));
  const pick = el('div', 'bha-bulk__pick');
  const mid = el('div', 'bha-bulk__mid');
  mid.append(el('small', 'bha-bulk__label', `목표 (지금 +${s.from})`), num);
  pick.append(dec, mid, inc);
  const content: Node[] = [pick];
  if (max < s.hardMax && s.capNote) content.push(el('p', 'bha-bulk__cap', s.capNote(max)));
  content.push(rows);
  draw();
  let close: () => void = () => {};
  close = itemDialog({
    heading: '일괄 강화', id: s.id, name: s.name, desc: '', art: s.art, content, cls: 'bha-bulkmodal', closeLabel: '취소',
    actions: [{ label: () => '강화', variant: 'primary', key: 'bulk-enhance', onClick: () => { close(); s.onConfirm(target); } }],
  });
  return close;
}
