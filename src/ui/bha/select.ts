// 항목 선택 시스템의 순수 부분 (GDD 16-1 2번): 하이라이트 이동과 화면 스택. DOM 에 의존하지 않아 단위 테스트한다 (tests/device-select.test.ts).

/** 위(-1)/아래(+1)로 한 칸 이동. 끝에서는 순환한다. 아직 고른 게 없으면(cur < 0) 아래는 첫 항목, 위는 마지막 항목 */
export function stepIndex(cur: number, dir: 1 | -1, count: number): number {
  if (count <= 0) return -1;
  if (cur < 0 || cur >= count) return dir === 1 ? 0 : count - 1;
  return (cur + dir + count) % count;
}

/** 항목 목록이 바뀐 뒤 하이라이트를 이어 간다: 같은 요소가 남아 있으면 그 자리, 없으면 이전 위치를 목록 안으로 잘라 쓴다 */
export function keepSelection<T>(prev: readonly T[], prevIndex: number, next: readonly T[]): number {
  if (next.length === 0) return -1;
  const was = prev[prevIndex];
  if (was !== undefined) {
    const at = next.indexOf(was);
    if (at >= 0) return at;
  }
  return Math.min(Math.max(prevIndex, 0), next.length - 1);
}

/** 화면 스택: 맨 아래는 항상 홈(방). 취소는 맨 위를 빼고 아래 화면을 다시 연다. locked 인 화면(전투 중 등)은 취소로 못 뺀다 */
export interface ScreenEntry {
  id: string;
  /** 이 화면을 (다시) 그린다 */
  render: () => void;
  /** true 면 취소 버튼이 이 화면을 닫지 못한다 */
  locked?: boolean;
  /** 뒤로(취소)로 이 화면을 닫기 직전에 부른다 (예: 온천에서 나오기, GDD 123장 4) */
  beforeBack?: () => void;
  /** 뒤로를 잠시 맡는다 (예: 온천 나가기 연출, GDD 132장 4): true 면 지금은 빼지 않는다 — 연출이 끝나면 화면이 스스로 back() 을 다시 부른다 */
  interceptBack?: () => boolean;
  /** 홈(방): 더 갈 곳이 없을 때 뒤로 = '처음 화면으로' 확인 (GDD 124장 1). 잠긴 화면·다른 화면에는 붙이지 않는다 (104장 7 버그 재발 방지) */
  home?: boolean;
}

/** 화면 위에 다른 화면을 쌓을 때 아래 화면의 기기 초점을 기억했다가, 뒤로 돌아오면 그 칸으로 돌려준다 (GDD 176장 8 — 월드맵 방식을 모든 화면에) */
export interface FocusMemory {
  save: () => unknown;
  restore: (saved: unknown) => void;
}

export class ScreenStack {
  private entries: ScreenEntry[] = [];
  private saved = new WeakMap<ScreenEntry, unknown>();
  /** 스택이 바뀐 뒤 부른다 — 아래 → 위 id, 잠긴 화면은 'id!' (뒤로 검수 scripts/back-audit.cjs 가 읽는 표지 data-bha-nav, C.666) */
  onChange: ((ids: string[]) => void) | null = null;
  /** 화면을 그린 바로 뒤(같은 작업 안, 브라우저가 스타일을 계산하기 전)에 부른다 — 화면마다 덧붙이는 것(오른쪽 위 재화 칩)을 첫 스타일 계산에 함께 넣으려고 (C.881) */
  onRendered: (() => void) | null = null;
  constructor(private readonly memory: FocusMemory | null = null) {}

  private draw(e: ScreenEntry): void {
    e.render();
    this.onRendered?.();
  }

  /** 아래 → 위 화면 id */
  get ids(): string[] {
    return this.entries.map((e) => e.id);
  }

  /** 잠긴 화면은 id 뒤에 '!' */
  private changed(): void {
    this.onChange?.(this.entries.map((e) => (e.locked ? `${e.id}!` : e.id)));
  }

  /** 아래 화면으로 돌아왔다: 기억한 초점을 돌려줄 준비를 하고 다시 그린다 */
  private reopen(): void {
    const t = this.top!;
    if (this.memory && this.saved.has(t)) this.memory.restore(this.saved.get(t));
    this.changed();
    this.draw(t);
  }

  get size(): number {
    return this.entries.length;
  }

  get top(): ScreenEntry | undefined {
    return this.entries[this.entries.length - 1];
  }

  /** 새 화면을 쌓고 그린다 */
  push(e: ScreenEntry): void {
    const below = this.top;
    if (below && this.memory) this.saved.set(below, this.memory.save());
    this.entries.push(e);
    this.changed();
    this.draw(e);
  }

  /** 맨 위 화면을 다른 화면으로 바꾼다 (같은 흐름 안의 이동: 원정 → 전투 → 결과). 비어 있으면 push */
  replace(e: ScreenEntry): void {
    this.entries.pop();
    // 바꿔 넣을 때는 아래 화면의 기억을 그대로 둔다(아래 화면에서 나간 때의 칸)
    this.entries.push(e);
    this.changed();
    this.draw(e);
  }

  /** 스택을 비우고 홈 하나만 남긴다 */
  reset(home: ScreenEntry): void {
    this.entries = [];
    this.push(home);
  }

  /** locked 여부와 상관없이 맨 위를 빼고 아래 화면을 다시 연다 (화면이 스스로 끝날 때: 전투 포기·결과 닫기). 홈뿐이면 false */
  pop(): boolean {
    if (this.entries.length <= 1) return false;
    this.entries.pop();
    this.reopen();
    return true;
  }

  /** 홈(맨 아래 home 화면)까지 위 화면을 모두 빼고 홈을 다시 연다 — 중간 화면은 그리지 않는다. 맨 아래가 홈이 아니거나 이미 홈뿐이면 false (수련장 뒤로 = 방, C.534) */
  popToHome(): boolean {
    if (this.entries.length <= 1 || this.entries[0]?.home !== true) return false;
    this.entries.length = 1;
    this.reopen();
    return true;
  }

  /** 아래에 쌓인 그 화면까지 위 화면을 모두 빼고 다시 연다 — 중간 화면은 그리지 않는다. 아래에 없으면 false (챕터 맵 [월드맵으로]) */
  popTo(id: string): boolean {
    const at = this.ids.lastIndexOf(id);
    if (at < 0 || at >= this.entries.length - 1) return false;
    this.entries.length = at + 1;
    this.reopen();
    return true;
  }

  /** 뒤로 갈 수 있는가: 홈 위에 쌓인 화면이 있고 맨 위가 locked 가 아니다 */
  get canBack(): boolean {
    const t = this.top;
    return !!t && !t.locked && this.entries.length > 1;
  }

  /** 뒤로 규칙 (GDD 124장 1): 한 화면 뒤로('back') → 못 가면 맨 위가 홈 하나뿐일 때만 'home'(처음 화면 확인) → 아니면 'none'. 열린 창·메뉴 닫기는 기기(device)가 먼저 한다 */
  cancel(): 'back' | 'home' | 'none' {
    if (this.back()) return 'back';
    return this.entries.length === 1 && this.top?.home === true && !this.top.locked ? 'home' : 'none';
  }

  /** 뒤로를 받을 수 있나: 한 단계 뒤로 가거나, 홈이라 처음 화면 확인을 띄울 수 있다 */
  get canCancel(): boolean {
    return this.canBack || (this.entries.length === 1 && this.top?.home === true && !this.top.locked);
  }

  /** 한 단계 뒤로. 홈뿐이거나 맨 위가 locked 면 false */
  back(): boolean {
    const t = this.top;
    if (!t || t.locked || this.entries.length <= 1) return false;
    if (t.interceptBack?.()) return true;
    t.beforeBack?.();
    this.entries.pop();
    this.reopen();
    return true;
  }
}

/** 선택 순서: rank(기본 0)가 작은 것부터, 같으면 원래(화면) 순서. rank 1 은 "나머지 뒤로" (머리의 탭·버튼 등, T-3) */
export function orderByRank<T>(items: readonly T[], rank: (t: T) => number): T[] {
  return items.map((t, i) => ({ t, i })).sort((a, b) => rank(a.t) - rank(b.t) || a.i - b.i).map(({ t }) => t);
}

/** 화면 속 한 항목의 자리 (게임 화면 기준 좌표: 세로 폰 회전 출력이어도 회전된 화면 기준). u = 왼→오, v = 위→아래 */
export interface VisualBox {
  u: number;
  v: number;
  w: number;
  h: number;
}

/**
 * 보이는 위치 순서 (GDD 63장): 위→아래 줄로, 같은 줄은 왼→오. 가운데 높이가 두 항목 중 작은 높이의 절반 안이면 같은 줄이다(홈의 물건처럼 크기가 달라도 한 줄로 묶인다).
 * 같은 자리면 원래(DOM) 순서. 돌려주는 값은 items 의 새 순서(원본은 건드리지 않는다)
 */
export function visualOrder<T>(items: readonly T[], box: (t: T) => VisualBox): T[] {
  const rows: Array<{ ref: VisualBox; list: Array<{ t: T; b: VisualBox; i: number }> }> = [];
  const sorted = items.map((t, i) => ({ t, b: box(t), i })).sort((a, b) => a.b.v - b.b.v || a.i - b.i);
  for (const it of sorted) {
    const row = rows.find((r) => Math.abs(it.b.v - r.ref.v) <= Math.min(it.b.h, r.ref.h) / 2);
    if (row) row.list.push(it);
    else rows.push({ ref: it.b, list: [it] });
  }
  rows.sort((a, b) => a.ref.v - b.ref.v);
  return rows.flatMap((r) => r.list.sort((a, b) => a.b.u - b.b.u || a.i - b.i).map((x) => x.t));
}

/** 화면 좌표의 사각형을 게임 화면 기준 자리로: 세로 폰 회전 출력(시계 방향 90도, viewport.ts)이면 화면 y 가 왼→오, 화면 x 가 아래→위다 */
export function uiBox(r: { left: number; top: number; width: number; height: number }, lcd: { left: number; top: number; width: number; height: number }, rotated: boolean): VisualBox {
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  if (!rotated) return { u: cx - lcd.left, v: cy - lcd.top, w: r.width, h: r.height };
  return { u: cy - lcd.top, v: lcd.left + lcd.width - cx, w: r.height, h: r.width };
}

/**
 * 못 쓰는 대상을 건너뛰며 한 칸 이동 (전투 커서, GDD 122장 3): 끝에서 순환. 쓸 수 있는 대상이 없으면 -1.
 * 지금 자리(cur)만 쓸 수 있으면 그 자리 그대로
 */
export function stepUsable(cur: number, dir: 1 | -1, usable: readonly boolean[]): number {
  const n = usable.length;
  let i = cur;
  for (let k = 0; k < n; k++) {
    i = stepIndex(i, dir, n);
    if (usable[i]) return i;
  }
  return -1;
}

/** cur 에서 가장 가까운 쓸 수 있는 대상 (같은 거리면 왼쪽·앞 먼저, 순환하지 않음). 없으면 -1 */
export function nearestUsable(cur: number, usable: readonly boolean[]): number {
  for (let d = 0; d < usable.length; d++) {
    if (usable[cur - d]) return cur - d;
    if (usable[cur + d]) return cur + d;
  }
  return -1;
}
