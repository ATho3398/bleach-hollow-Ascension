// 화면 보관·다시 붙이기 (C.885 — 창 열 때 끊김 4차, GDD 17절 '창 열기 기준'): 자주 여는 창(상태·책장)은 한 번 만든 화면 DOM 을 닫을 때 버리지 않고 들고 있다가,
// 다시 열 때 '그릴 재료가 그대로'면(서명 같음) 만들지 않고 그대로 붙인다 — 누른 프레임 안의 화면 만들기 JS 가 빠진다.
// 서명 = 화면이 읽는 것 전부를 글로 만든 값(세이브 전체 직렬화 + 종족 등). 한 글자라도 다르면 버리고 새로 그린다 → 오래된 값이 보일 수 없다(tests/c885).
// 화면 코드는 onScreenReattach 로 '다시 붙인 직후 할 일'(아래쪽을 첫 화면 뒤에 다시 붙이기·스크롤 화살표 다시 재기)을 건다.
// DOM 에 의존하는 부분은 넘겨받은 함수뿐이라 단위 테스트한다.

export interface KeptScreen<N> {
  /** 보관한 화면 (root 의 자식 한 덩어리 — .bha-stage) */
  node: N;
  sig: string;
  /** 다시 붙인 직후(같은 작업 안) 부를 것 */
  reattach: Array<() => void>;
}

let collecting: Array<() => void> | null = null;

/** 화면 코드가 그리는 도중 부른다: 이 화면이 보관됐다가 다시 붙을 때(붙인 직후, 브라우저가 그리기 전) 할 일. 보관하지 않는 화면이면 아무 일도 없다 */
export function onScreenReattach(fn: () => void): void {
  collecting?.push(fn);
}

export interface ScreenKeepHost<N> {
  /** 지금 화면 덩어리 (그린 직후 읽는다). 없으면 null */
  current(): N | null;
  /** 보관한 덩어리를 화면에 붙인다 (앞 화면 정리 포함) */
  attach(node: N): void;
}

export class ScreenKeep<N> {
  private kept = new Map<string, KeptScreen<N>>();
  /** 다시 붙인 횟수·새로 그린 횟수 (테스트·점검용) */
  stats = { reused: 0, drawn: 0, prebuilt: 0 };
  constructor(private readonly host: ScreenKeepHost<N>, private readonly limit = 4) {}

  /**
   * id 화면을 연다: 서명이 보관분과 같으면 다시 붙이고 true, 아니면 draw() 로 새로 그려 보관하고 false.
   * sig 가 null 이면(보관하면 안 되는 상태) 보관분을 버리고 그리기만 한다.
   */
  open(id: string, sig: string | null, draw: () => void): boolean {
    const k = this.kept.get(id);
    if (k && sig !== null && k.sig === sig) {
      this.kept.delete(id); // 최근 것을 뒤로
      this.kept.set(id, k);
      this.host.attach(k.node);
      for (const f of k.reattach) f();
      this.stats.reused++;
      return true;
    }
    this.kept.delete(id);
    const outer = collecting;
    const mine: Array<() => void> = (collecting = []);
    try {
      draw();
    } finally {
      collecting = outer;
    }
    this.stats.drawn++;
    const node = sig === null ? null : this.host.current();
    if (node !== null && sig !== null) {
      this.kept.set(id, { node, sig, reattach: mine });
      while (this.kept.size > this.limit) this.kept.delete(this.kept.keys().next().value!);
    }
    return false;
  }

  /**
   * 미리 만들기 (방이 한가할 때): 서명이 보관분과 다르면 make() 로 화면 밖에서 만들어 보관한다. make = 만든 덩어리(못 만들면 null).
   * 이미 같은 서명으로 들고 있으면 아무 일도 안 하고 false. 열 때는 open 이 서명을 다시 견준다 — 그사이 세이브가 바뀌었으면 버리고 새로 그린다
   */
  prebuild(id: string, sig: string | null, make: () => N | null): boolean {
    if (sig === null || this.kept.get(id)?.sig === sig) return false;
    const outer = collecting;
    const mine: Array<() => void> = (collecting = []);
    let node: N | null = null;
    try {
      node = make();
    } finally {
      collecting = outer;
    }
    if (node === null) return false;
    this.kept.delete(id);
    this.kept.set(id, { node, sig, reattach: mine });
    while (this.kept.size > this.limit) this.kept.delete(this.kept.keys().next().value!);
    this.stats.prebuilt++;
    return true;
  }

  /** 보관분을 버린다 (id 없으면 전부) — 세이브를 갈아 끼울 때 */
  drop(id?: string): void {
    if (id === undefined) this.kept.clear();
    else this.kept.delete(id);
  }

  has(id: string): boolean {
    return this.kept.has(id);
  }
}

/**
 * 늦게 붙는 조각 다루기 (상태 화면 아래쪽): 처음엔 afterPaint 뒤에 build() 로 만들어 붙이고,
 * 보관됐다가 다시 붙을 때는 그 조각들을 잠깐 떼었다가 첫 화면 뒤에 제자리로 돌려놓는다 — 다시 열 때도 첫 프레임의 요소 수가 처음 열 때와 같다.
 * build = 조각을 만들어 제자리에 붙이고, 붙인 노드를 문서 순서대로 돌려준다. connected = 화면이 아직 붙어 있나. done = 다 붙인 뒤(띠 다시 재기)
 */
export function lateParts<N extends { parentNode: unknown; nextSibling: unknown }>(o: {
  build: () => N[];
  connected: () => boolean;
  afterPaint: (fn: () => void) => void;
  done: () => void;
  detach: (n: N) => void;
  insert: (n: N, parent: unknown, before: unknown) => void;
}): { reattach: () => void } {
  let nodes: N[] | null = null;
  let waiting = false;
  const first = (): void => {
    waiting = false;
    if (nodes || !o.connected()) return;
    nodes = o.build();
    o.done();
  };
  waiting = true;
  o.afterPaint(first);
  return {
    reattach: () => {
      if (!nodes) {
        // 처음 붙기 전에 화면을 떠났었다 — 이번에 만든다
        if (!waiting) { waiting = true; o.afterPaint(first); }
        return;
      }
      const list = nodes;
      const spots = list.map((n) => ({ n, parent: n.parentNode, before: n.nextSibling }));
      for (const s of spots) o.detach(s.n);
      o.afterPaint(() => {
        // 뒤에서부터: 다음 형제가 늦은 조각이어도 이미 돌아와 있다
        for (let i = spots.length - 1; i >= 0; i--) o.insert(spots[i]!.n, spots[i]!.parent, spots[i]!.before);
        if (o.connected()) o.done();
      });
    },
  };
}

/** 저장할 때마다 바뀌지만 보관하는 화면(상태·책장)이 읽지 않는 세이브 맨 위 칸: 마지막 접속 시각 · 쌓이는 대기 보상(방에서만 보임) */
export const SIG_SKIP_TOP: readonly string[] = ['lastSeenAt', 'idlePending'];
/** 둥지 수치의 서명 눈금: 허기·컨디션은 시간에 따라 조금씩 흐른다 — 화면은 반올림한 정수를 보이므로 0.1 칸(내림)으로 끊는다(반올림 경계 .5 와 구간 경계 정수가 모두 칸 경계에 놓인다) */
export const SIG_NEST_STEP = 0.1;

/**
 * 보관 서명: 종족(트랙) + 화면에 보이는 반올림 값(shown) + 세이브 전체 직렬화.
 * skipTop = 그 화면이 전혀 읽지 않는 맨 위 칸(책장 = 둥지 수치). 세이브의 어떤 값이든 바뀌면 달라진다 — 빼는 것은 skipTop · SIG_SKIP_TOP 과 둥지의 마지막 계산 시각(lastTickMs)뿐, 둥지 숫자는 SIG_NEST_STEP 눈금으로.
 */
export function screenSig(factionId: string, save: { nest?: object }, shown: readonly (string | number)[] = [], skipTop: readonly string[] = []): string {
  const nest = save.nest;
  const body = JSON.stringify(save, function (this: unknown, k: string, v: unknown) {
    if (this === save && (SIG_SKIP_TOP.includes(k) || skipTop.includes(k))) return undefined;
    if (this === nest) {
      if (k === 'lastTickMs') return undefined;
      if (typeof v === 'number') return Math.floor(v / SIG_NEST_STEP + 1e-9);
    }
    return v;
  });
  return `${factionId}|${shown.join(',')}|${body}`;
}
