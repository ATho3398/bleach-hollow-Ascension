// 강화 팝업 (공용, GDD 9-1·12-3 v6.542 — 사용자 2026-12-10 "붕옥 강화도 장비 강화처럼 수정 ㄱㄱ. 지금 막 강화창 들어가서 진행방식이 서로 다르잖아."):
// 무기 부위(가방 무기 탭)와 붕옥 트랙(붕옥 창)이 같은 흐름·같은 부품·같은 버튼 자리를 쓴다 —
//  칸을 누름 → 가운데 팝업(왼쪽 = 그림 칸, 오른쪽 = 이름·강화 수치 / 최대 · 지금 → 다음 · 비용 칩 · [강화 +n][일괄 강화]) →
//  [강화 +n] = 팝업은 열린 채 숫자·비용만 바뀜(연속 강화) · [일괄 강화] = 공용 일괄 강화 창(bulkEnhance) → 목표까지 한 번에 → 팝업 갱신 + 알림 한 번.
// 닫기 = X · 바깥 누르기 · 뒤로. 종족·물건 무관 — 글·수치는 부르는 쪽이 준다. 클래스 = bha-wp*(무기 팝업에서 시작한 같은 부품).
import { numText } from '../../numText';
import { button, h, icon } from './dom';
import { registerLayer } from './overlayHost';
import { showToast } from './nest';

/** 비용 칩 — 모자라면 경고 칩(bha-chip--warn). 골드 = '필요 / 가진 것'(예 80 / 98630) · 재료(제련석·붕옥 재료 등) = '이름 가진 것 / 필요'(예 제련석 0 / 1)
 *  (C.748 사용자 2026-12-09 "제련석 표기 장난치냐 0/1이 되야지 ㅅㅂ 골드는 잘써놓고") */
export function costChip(iconId: string, cls: string, need: number, have: number, short: boolean, label: string, material: boolean): HTMLElement {
  const c = h('span', `bha-chip ${cls}${short ? ' bha-chip--warn' : ''}`);
  c.dataset.short = String(short);
  c.setAttribute('aria-label', `${label} 필요 ${numText(need)} / 가진 것 ${numText(have)}${short ? ' (모자람)' : ''}`);
  if (material) c.append(icon(iconId), h('b', 'bha-num', `${label} ${numText(have)}`), h('small', '', `/ ${numText(need)}`));
  else c.append(icon(iconId), h('b', 'bha-num', numText(need)), h('small', '', `/ ${numText(have)}`));
  return c;
}

/** 지금 → 다음(목표) 칸 (bha-wpstep): 왼쪽 = 지금, 가운데 ▶, 오른쪽 = 다음(초록) */
export function stepBox(nowLabel: string, nowText: string, nextLabel: string, nextText: string): HTMLElement {
  const box = h('div', 'bha-wpstep');
  const a = h('div'), b = h('div');
  a.append(h('small', '', nowLabel), h('b', '', nowText));
  b.append(h('small', '', nextLabel), h('b', '', nextText));
  box.append(a, icon('i-chevron-right'), b);
  return box;
}

export interface EnhanceInfoSpec {
  /** data-* 표시 (예 { part: 'blade', level: '50' }) */
  data: Record<string, string>;
  name: string;
  /** 큰 강화 수치 ('+50' · '18강') · 그 옆 작은 최대 (' / 100' · ' / 50강') */
  level: string;
  levelMax: string;
  /** 지금 → 다음 (최대면 next = null → '다음 · 최대 강화') */
  now: { label: string; text: string };
  next: { label: string; text: string } | null;
  /** 지금 → 다음 아래 덧붙임 줄 (능력치 환산 등) */
  extra?: Node[];
  /** 비용 칩 (최대면 null) */
  chips: HTMLElement[] | null;
  /** [강화 +n] 글 · 막힌 이유(있으면 두 버튼 흐림 + 누르면 이유 알림) */
  enhanceLabel: string;
  why: string | null;
  /** data-act: 강화 = act, 일괄 = `${act}-bulk` */
  act: string;
  /** 알림 머리 (부위·트랙 이름) */
  eyebrow: string;
  onEnhance: () => void;
  onBulk: () => void;
  /** 버튼 아래 안내 한 줄 (모험 중 등) */
  note?: string | null;
}

/** 팝업 오른쪽 반쪽: 이름 · 수치 / 최대 · 지금 → 다음 · 비용 칩 · [강화 +n][일괄 강화] (두 버튼 자리·폭 고정 — 값이 바뀌어도 안 움직임) */
export function enhanceInfoBox(s: EnhanceInfoSpec): HTMLElement {
  const box = h('div', 'bha-wpinfo');
  Object.assign(box.dataset, s.data);
  const head = h('div', 'bha-wpinfo__head');
  const lvTag = h('span', 'bha-wpinfo__lv', s.level);
  lvTag.append(h('small', '', s.levelMax));
  head.append(h('h2', 'bha-wpinfo__name', s.name), lvTag);
  box.append(head);
  box.append(stepBox(s.now.label, s.now.text, s.next?.label ?? '다음', s.next?.text ?? '최대 강화'));
  if (s.extra) box.append(...s.extra);
  if (s.chips) {
    const chips = h('div', 'bha-wpcost');
    chips.append(...s.chips);
    box.append(chips);
  }
  const blocked = (title: string) => () => showToast({ eyebrow: s.eyebrow, title, meta: s.why ?? '' }, 0, 2400);
  const btn = button({ label: s.enhanceLabel, icon: 'i-plus', variant: 'primary', block: true, onClick: () => (s.why === null ? s.onEnhance() : blocked('강화할 수 없습니다')()) });
  const bulkBtn = button({ label: '일괄 강화', block: true, onClick: () => (s.why === null ? s.onBulk() : blocked('일괄 강화할 수 없습니다')()) });
  btn.dataset.act = s.act;
  bulkBtn.dataset.act = `${s.act}-bulk`;
  for (const b of [btn, bulkBtn]) {
    b.classList.toggle('is-disabled', s.why !== null);
    b.setAttribute('aria-disabled', String(s.why !== null));
    b.title = s.why ?? '';
  }
  const acts = h('div', 'bha-wpacts');
  acts.append(btn, bulkBtn);
  box.append(acts);
  if (s.note) box.append(h('p', 'bha-eqnote', s.note));
  return box;
}

/** 그림 칸 도트 아이콘이 칸 짧은 변에서 차지하는 몫 (C.833 마스터 검수 "붕옥 그림 칸의 60~70%") */
export const ZOOM_ICON_FILL = 0.68;
/** 도트 아이콘 한 변 px (v2 스프라이트 viewBox 16) — 이 정수배로만 키운다 */
const ZOOM_ICON_GRID = 16;

/** 그림 칸 가운데 큰 도트 아이콘 (붕옥 재료 등 그림 파일 없는 물건): 칸이 붙은 뒤 짧은 변 × ZOOM_ICON_FILL 을 넘지 않는 16의 정수배로 — 흐려지지 않게 */
export function zoomIcon(pic: HTMLElement, iconId: string): HTMLElement {
  const art = h('span', 'bha-wpzoom__icon');
  const svg = icon(iconId);
  art.append(svg);
  const fit = (): void => {
    const box = Math.min(pic.clientWidth, pic.clientHeight);
    if (box <= 0) return;
    const px = Math.max(1, Math.floor((box * ZOOM_ICON_FILL) / ZOOM_ICON_GRID)) * ZOOM_ICON_GRID;
    svg.style.width = `${px}px`;
    svg.style.height = `${px}px`;
  };
  requestAnimationFrame(fit);
  return art;
}

export interface EnhancePopupOpts {
  /** data-* 표시 (예 { part: 'blade' } · { material: 'soul' }) */
  data: Record<string, string>;
  /** 창 이름 (aria-label) */
  label: string;
  /** 왼쪽 그림 칸 채우기 — 없으면 그림 칸 없이 한 열(bha-wpwin--plain) */
  pic?: (pic: HTMLElement) => void;
  /** 오른쪽 반쪽 (refresh 때마다 다시 만든다) */
  info: () => HTMLElement;
  onClose?: () => void;
}

export interface EnhancePopup {
  el: HTMLElement;
  /** 오른쪽 반쪽을 지금 값으로 다시 (팝업은 그대로) */
  refresh(): void;
  close(): void;
}

/** 가운데 팝업을 host 안에 띄운다 (host 는 position: relative — 무기 탭 본문 · 붕옥 창 본문). 뒤 = 어둡게(누르면 닫기) */
export function openEnhancePopup(host: HTMLElement, o: EnhancePopupOpts): EnhancePopup {
  const wrap = h('div', 'bha-wpmodal');
  Object.assign(wrap.dataset, o.data);
  const scrim = h('div', 'bha-wpmodal__scrim');
  const win = h('section', 'bha-panel bha-panel--raised bha-wpwin');
  win.setAttribute('role', 'dialog');
  win.setAttribute('aria-label', o.label);
  let info = o.info();
  const x = button({ label: '닫기', iconOnly: true, icon: 'i-close', variant: 'ghost', size: 'small', onClick: () => close() });
  x.classList.add('bha-wpwin__x');
  if (o.pic) {
    const pic = h('div', 'bha-wpzoom');
    o.pic(pic);
    win.append(pic, info, x);
  } else {
    win.classList.add('bha-wpwin--plain');
    win.append(info, x);
  }
  wrap.append(scrim, win);
  host.append(wrap);
  let done = false;
  const unregister = registerLayer(wrap, () => close());
  const close = (): void => {
    if (done) return;
    done = true;
    unregister();
    wrap.remove();
    o.onClose?.();
  };
  scrim.onclick = close;
  return {
    el: wrap,
    refresh: () => {
      if (done) return;
      const next = o.info();
      info.replaceWith(next);
      info = next;
    },
    close,
  };
}
