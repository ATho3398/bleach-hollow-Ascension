// 공용 '획득 보상' 바둑판 (GDD 6-12 v6.350 · 6-17 v6.347): 물건을 얻는 모든 결과 창이 이 하나를 쓴다 — 글 목록 대신 칸(그림 + 개수, 장비는 등급 테두리).
// 칸을 누르면 그 칸 옆에 상세 말풍선(큰 그림·이름·종류·효과·설명·보유 수 — 가방 상세와 같은 데이터, 만드는 쪽이 넘긴다). 다시 누르거나 밖을 누르면 닫힌다.
// 말풍선은 앱 덮개 층(overlayHost)에 붙인다 — 스크롤 칸 안의 바둑판이어도 잘리지 않게. 자리는 칸의 화면 위치를 화면 배율로 나눠 잡는다.
// 칸은 버튼이라 기기 커서(✓)로도 옮기고 연다. 많으면 바둑판 안에서 스크롤. 종족 무관 — 이름·글은 부르는 쪽이 데이터에서 만든다. bha- 클래스·토큰만.
import { numText } from '../../numText';
import { el } from './dom';
import { elementLocalRect } from './viewport';
import { getOverlayHost, isDeviceButtonPress, registerLayer } from './overlayHost';

export type RewardGrade = 'normal' | 'rare' | 'epic' | 'legendary';

export interface RewardItem {
  /** 칸 표시용 키 (data-reward — 시험·캡처가 찾는다) */
  key: string;
  name: string;
  /** 칸·말풍선 그림 (부를 때마다 새로 만든다) */
  art: () => HTMLElement;
  /** 칸 아래 개수 (null = 안 보임). 큰 수는 천 단위 쉼표 */
  count: number | null;
  /** 뽑기 결과 칸 (GDD 5-3): 칸 아래 = 이 이름(두 줄까지). 하나라도 있으면 바둑판 전체가 이름 칸 모양 */
  label?: string;
  /** 뽑기 결과 칸: 얻은 직후 가진 수 — 1 = 오른쪽 위 금색 NEW! · 2부터 왼쪽 위 '×2' */
  owned?: number;
  /** 개수 대신 칸 아래에 쓰는 짧은 글 ('+3') */
  badge?: string;
  /** 장비 등급: 테두리 색 (normal 은 테두리 없음) */
  grade?: RewardGrade;
  /** 말풍선: 종류 한 줄 ('소모품' · '먹이' · '재화' …) */
  kind?: string;
  /** 말풍선: 효과 (가방 상세 글) */
  effect?: string;
  /** 말풍선: 설명 한 줄 (C.728 — 효과 수치가 없는 재화·재료·각인석 등. 줄 머리 '효과' 없이 글만, GDD 14-6 v6.458) */
  desc?: string;
  /** 말풍선: 보유 수 등 한 줄 ('보유 3') */
  have?: string;
}

/** 개수 글 (순수): 천 단위 쉼표 */
export function rewardCountText(n: number): string {
  return numText(Math.round(n));
}

/** 말풍선 자리 (순수): 칸 오른쪽에 자리가 있으면 오른쪽, 없으면 왼쪽. 위아래는 바둑판 안으로 */
export function tipPlacement(cell: { left: number; top: number; width: number; height: number }, tip: { width: number; height: number }, box: { width: number; height: number }, gap = 6): { left: number; top: number; side: 'right' | 'left' } {
  const right = cell.left + cell.width + gap;
  const side = right + tip.width <= box.width || cell.left - gap - tip.width < 0 ? 'right' : 'left';
  const left = side === 'right' ? Math.min(right, Math.max(0, box.width - tip.width)) : cell.left - gap - tip.width;
  const top = Math.max(0, Math.min(cell.top, box.height - tip.height));
  return { left: Math.max(0, left), top, side };
}

export interface RewardGridOptions {
  /** 비었을 때 한 줄 (없으면 '얻은 것 없음') */
  empty?: string;
  /** 바둑판 이름 (aria) */
  label?: string;
  /** 이미 받은 보상 (C.722 — 사용자 12-08 "영옥 위치 위에 마스크 씌우고 '수령' 써 놓으면 되지"): 칸마다 어두운 덮개 + 가운데 이 글자('수령'). 칸 밖 배지 없음 */
  taken?: string;
}

/** 바둑판 하나: 칸 = 그림 + 개수 · 칸 누르면 옆 말풍선. 돌려주는 상자에 data-rewards */
export function rewardGrid(items: readonly RewardItem[], o: RewardGridOptions = {}): HTMLElement {
  const wrap = el('div', 'bha-rewards');
  wrap.dataset.rewards = String(items.length);
  const grid = el('div', `bha-rewards__grid${items.some((it) => it.label) ? ' is-named' : ''}`);
  grid.setAttribute('role', 'list');
  grid.setAttribute('aria-label', o.label ?? '획득 보상');
  wrap.append(grid);
  if (items.length === 0) {
    wrap.append(el('p', 'bha-small bha-faint bha-rewards__empty', o.empty ?? '얻은 것 없음'));
    return wrap;
  }
  let tip: HTMLElement | null = null;
  let openKey: string | null = null;
  let watch = 0;
  let unreg = (): void => undefined;
  const onOutside = (e: Event): void => {
    if (!tip) return;
    const t = e.target as Node | null;
    if (isDeviceButtonPress(t)) return; // 기기 ◀ 는 레이어 취소로 이 말풍선만 닫는다 (C.666 — 옛: 바깥 누름으로 닫히고 같은 ◀ 가 밑 창까지 닫았다)
    if (t && (tip.contains(t) || (t instanceof Element && t.closest('.bha-rewards__cell') && wrap.contains(t)))) return;
    close();
  };
  function close(): void {
    window.clearInterval(watch);
    tip?.remove();
    tip = null;
    unreg();
    unreg = () => undefined;
    openKey = null;
    wrap.querySelectorAll('.bha-rewards__cell.is-open').forEach((c) => c.classList.remove('is-open'));
    document.removeEventListener('pointerdown', onOutside, true);
  }
  function open(it: RewardItem, cell: HTMLElement): void {
    close();
    openKey = it.key;
    cell.classList.add('is-open');
    const t = el('div', `bha-rewardtip${it.grade && it.grade !== 'normal' ? ` is-grade-${it.grade}` : ''}`);
    t.setAttribute('role', 'dialog');
    t.setAttribute('aria-label', it.name);
    t.dataset.rewardTip = it.key;
    const head = el('div', 'bha-rewardtip__head');
    const art = el('div', 'bha-rewardtip__art');
    art.append(it.art());
    const names = el('div', 'bha-rewardtip__names');
    names.append(el('b', 'bha-rewardtip__name', it.name));
    if (it.kind) names.append(el('span', 'bha-rewardtip__kind', it.kind));
    head.append(art, names);
    t.append(head);
    if (it.effect) {
      const row = el('div', 'bha-rewardtip__effect');
      row.append(el('span', 'bha-rewardtip__label', '효과'), el('span', 'bha-rewardtip__text', it.effect));
      t.append(row);
    }
    if (it.desc) {
      const row = el('div', 'bha-rewardtip__effect bha-rewardtip__effect--desc');
      row.append(el('span', 'bha-rewardtip__text', it.desc));
      t.append(row);
    }
    if (it.have) t.append(el('p', 'bha-rewardtip__have bha-num', it.have));
    // 창(확인 창·타일 뽑기 등) 안 바둑판이면 그 창 층에, 아니면 앱 덮개 층에 — 창이 다른 쌓임 층이라 덮개 층에 붙이면 창 뒤로 숨는다 (C.634)
    const host = wrap.closest<HTMLElement>('.bha-overlay, dialog') ?? getOverlayHost();
    host.append(t);
    tip = t;
    const hr = elementLocalRect(host); // 기기 안 좌표 — 화면 배율과 세로 폰의 90° 회전을 걷어 낸다
    const cr = elementLocalRect(cell);
    const k = host.offsetWidth > 0 && hr.width > 0 ? hr.width / host.offsetWidth : 1;
    const p = tipPlacement({ left: (cr.left - hr.left) / k, top: (cr.top - hr.top) / k, width: cr.width / k, height: cr.height / k }, { width: t.offsetWidth, height: t.offsetHeight }, { width: host.offsetWidth || hr.width, height: host.offsetHeight || hr.height });
    t.style.left = `${p.left}px`;
    t.style.top = `${p.top}px`;
    t.dataset.side = p.side;
    document.addEventListener('pointerdown', onOutside, true);
    unreg = registerLayer(t, close); // 뒤로(◀·Esc·폰 뒤로) = 이 말풍선만 닫기 (GDD 14-4 ①)
    watch = window.setInterval(() => { if (!wrap.isConnected) close(); }, 300); // 화면이 바뀌면(기기 버튼 등) 말풍선도 닫는다
  }
  items.forEach((it, i) => {
    const cell = el('button', `bha-rewards__cell${it.grade && it.grade !== 'normal' ? ` is-grade-${it.grade}` : ''}`);
    cell.type = 'button';
    cell.setAttribute('role', 'listitem');
    cell.setAttribute('aria-label', it.count === null ? it.name : `${it.name} ${rewardCountText(it.count)}`);
    cell.dataset.reward = it.key;
    cell.style.setProperty('--reward-i', String(i));
    const art = el('span', 'bha-rewards__art');
    art.append(it.art());
    cell.append(art);
    if (it.label) {
      cell.append(el('b', 'bha-rewards__name', it.label));
      if (it.owned === 1) cell.append(el('b', 'bha-rewards__new', 'NEW!'));
      else if (it.owned) cell.append(el('b', 'bha-rewards__own bha-num', `×${rewardCountText(it.owned)}`));
      cell.setAttribute('aria-label', `${it.name}${it.owned === 1 ? ' · 처음 얻음' : it.owned ? ` · 보유 ${rewardCountText(it.owned)}` : ''}`);
    } else if (it.count !== null) cell.append(el('b', 'bha-rewards__n bha-num', rewardCountText(it.count)));
    else if (it.badge) {
      cell.append(el('b', 'bha-rewards__n bha-num', it.badge));
      cell.setAttribute('aria-label', `${it.name} ${it.badge}`);
    }
    if (o.taken) {
      cell.classList.add('is-taken');
      cell.append(el('span', 'bha-rewards__taken', o.taken));
      cell.setAttribute('aria-label', `${cell.getAttribute('aria-label') ?? it.name} · ${o.taken}`);
    }
    cell.onclick = () => (openKey === it.key ? close() : open(it, cell));
    grid.append(cell);
  });
  return wrap;
}
