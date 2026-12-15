// 도감 바둑판 (GDD 220장 1·2): 진화체 도감·적 도감 공용 — 카드 = 그림 + 이름 + 속성 마크만, 누르면 상세 창(itemDialog 공용 창 틀).
// 격자 칸 수는 화면 폭에 맞춘다(auto-fill), 넘치면 세로 스크롤 + '▼ 더 있음'. 정렬 버튼은 누를 때마다 다음 기준(engine/dexSort).
// 종족 무관 — 이름·그림·속성은 부르는 화면이 데이터에서 넘긴다.
import { DEX_SORT_LABEL, type DexSortKey } from '../../engine/dexSort';
import { button, el } from './dom';
import { moreHint } from './itemUi';
import { afterFirstPaint } from './afterPaint';

export interface DexCardSpec {
  name: string;
  /** 그림 칸 (미발견은 실루엣으로 넘긴다) */
  art: Node;
  /** 속성 마크 줄 (미발견은 null) */
  marks: Node | null;
  unknown: boolean;
  /** 오른쪽 위 작은 표시 ('지금'·'히든') */
  badge?: string;
  /** '새' 점 (적 도감) */
  dot?: HTMLElement | null;
  /** 카드 색 칠하기 (속성 색 변수) */
  paint?: (node: HTMLElement) => void;
  cls?: string;
  onOpen: () => void;
}

/** 카드 한 장 (카드 전체가 버튼): 그림 · 이름 · 속성 마크 */
export function dexCard(s: DexCardSpec): HTMLButtonElement {
  const card = el('button', ['bha-card bha-itemcard bha-dexcard', s.unknown ? 'is-unknown' : '', s.cls ?? ''].filter(Boolean).join(' '));
  card.type = 'button';
  card.setAttribute('aria-label', s.badge ? `${s.name} ${s.badge}` : s.name);
  const art = el('span', 'bha-itemcard__art bha-dexcard__art');
  art.append(s.art);
  card.append(art, el('b', 'bha-card-name bha-itemcard__name bha-dexcard__name', s.name));
  const foot = el('span', 'bha-dexcard__marks');
  if (s.marks) foot.append(s.marks);
  card.append(foot);
  if (s.badge) card.append(el('span', 'bha-count bha-itemcard__badge', s.badge));
  if (s.dot) card.append(s.dot);
  s.paint?.(card);
  card.onclick = s.onOpen;
  return card;
}

/** 격자 한 칸을 다 쓰는 구역 머리줄 (기본 정렬의 '2단계 3/5' 같은 줄) */
export function dexCaption(text: string): HTMLElement {
  return el('h3', 'bha-mdcap bha-dexgrid__cap', text);
}

/** 바둑판 격자: 넘치면 세로 스크롤 + 바닥 '▼ 더 있음' (부모 칸에 띠) */
export function dexGrid(label: string): HTMLElement {
  const grid = el('div', 'bha-itemgrid bha-dexgrid');
  grid.setAttribute('role', 'group');
  grid.setAttribute('aria-label', label);
  requestAnimationFrame(() => dexGridHint(grid));
  return grid;
}

const hinted = new WeakSet<HTMLElement>();
/** 격자가 화면에 붙어 있으면 '더 있음' 띠를 단다(한 번만). 화면 밖에서 미리 만든 격자(C.885)는 붙은 뒤 다시 부른다. 이미 달았으면 띠만 다시 맞춘다 */
export function dexGridHint(grid: HTMLElement): void {
  if (!grid.isConnected || !grid.parentElement) return;
  if (hinted.has(grid)) return void grid.dispatchEvent(new Event('scroll'));
  hinted.add(grid);
  moreHint(grid, grid.parentElement);
}

/** 지금 그 칸을 채우는 중인 작업 (새로 채우면 앞 작업은 그만둔다) */
const filling = new WeakMap<HTMLElement, object>();
/** 처음에 붙이는 칸 수: 첫 화면 몫(폰 = 한 줄 6칸, 보이는 것은 구역 머리줄 포함 두 줄 남짓 = 9칸쯤)과 그 아래 줄 일부 — 바닥 '더 있음' 띠가 처음부터 맞게 뜬다.
 *  C.885: 20 → 12 (누른 프레임에 안 보이는 카드 8장 ≈ 요소 90개를 덜 만든다) */
export const DEX_FIRST_FILL = 12;
/** 그 뒤 프레임마다 붙이는 칸 수 */
export const DEX_FILL_STEP = 16;

/**
 * 긴 목록 나눠 그리기 (C.881 — 창 열 때 끊김): 처음엔 보이는 만큼(first)만 붙이고 나머지는 첫 화면을 그린 뒤부터 프레임마다 step 개씩 붙인다.
 * 칸 순서·모양·개수는 한꺼번에 붙일 때와 같다(다 붙는 데 몇 프레임). 그사이 다시 채우거나(정렬) 화면을 떠나면 남은 것은 버린다.
 * requestAnimationFrame 이 없으면(테스트) 한꺼번에. 돌려주는 값 = 다 붙었을 때 끝나는 약속
 */
/** 칸 하나 = 만든 노드, 또는 붙일 때 만드는 함수 (C.883 — 뒤쪽 카드는 붙일 프레임에 만든다: 첫 화면 전에 만드는 일을 줄임) */
export type ChunkItem = Node | (() => Node);
const made = (x: ChunkItem): Node => (typeof x === 'function' ? x() : x);
/** 칸 함수를 '한 번만 만들기'로 감싼다 (C.885): 보관한 화면을 다시 붙일 때 같은 카드 노드를 다시 나눠 붙이려고 */
export function memoChunkItems(items: readonly ChunkItem[]): ChunkItem[] {
  return items.map((x) => {
    if (typeof x !== 'function') return x;
    let n: Node | null = null;
    return () => (n ??= x());
  });
}
export function fillChunked(box: HTMLElement, items: readonly ChunkItem[], first = DEX_FIRST_FILL, step = DEX_FILL_STEP, afterPaint: (fn: () => void) => void = afterFirstPaint): Promise<void> {
  const token = {};
  filling.set(box, token);
  const nodes = { slice: (a: number, b?: number): Node[] => items.slice(a, b).map(made), length: items.length };
  if (typeof requestAnimationFrame !== 'function' || nodes.length <= first) {
    box.replaceChildren(...nodes.slice(0));
    return Promise.resolve();
  }
  box.replaceChildren(...nodes.slice(0, first));
  let at = first;
  let waited = false;
  return new Promise((done) => {
    const more = (): void => {
      if (filling.get(box) !== token) return done(); // 다시 채웠다(정렬 바꿈)
      if (!box.isConnected) {
        // 화면에 붙기 전에 채우기 시작했으면 한 프레임 기다려 주고, 그래도 없으면 화면을 떠난 것
        if (waited) return done();
        waited = true;
        return void requestAnimationFrame(more);
      }
      box.append(...nodes.slice(at, at + step));
      at += step;
      if (at < nodes.length) return void requestAnimationFrame(more);
      box.dispatchEvent(new Event('scroll')); // 바닥 '더 있음' 띠가 늘어난 길이에 맞게
      done();
    };
    // 둘째 묶음은 첫 화면을 그린 뒤에 (C.885): rAF 는 그 프레임을 그리기 전에 돌아, 둘째 묶음 16칸이 첫 프레임에 섞여 들어갔다(책장 누른 프레임 +29ms JS + 그만큼의 스타일@6배)
    afterPaint(more);
  });
}

/** 정렬 버튼: '정렬 · 기본' — 누를 때마다 onNext 가 다음 기준을 돌려준다 */
export function dexSortButton(cur: DexSortKey, onNext: () => DexSortKey): HTMLButtonElement {
  const b = button({ label: '', size: 'small', onClick: () => paint(onNext()) });
  b.classList.add('bha-dexsort');
  const paint = (k: DexSortKey): void => {
    b.replaceChildren(el('span', 'bha-dexsort__label', '정렬'), el('b', 'bha-dexsort__key', DEX_SORT_LABEL[k]));
    b.setAttribute('aria-label', `정렬 기준 ${DEX_SORT_LABEL[k]} — 누르면 다음 기준`);
    b.dataset.sort = k;
  };
  paint(cur);
  return b;
}
