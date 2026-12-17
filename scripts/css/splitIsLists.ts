// 선택자 변환 (C.881 — 창 열 때 끊김): 맨 끝 묶음이 여러 갈래 `:is(a, b, …)` / `:where(a, b, …)` 뿐인 규칙을 갈래마다 한 선택자로 나눈다.
//   html[data-bha-skin="pixel"] :is(.bha-btn, .bha-tab) b   → 그대로 (맨 끝 묶음 `b` 는 태그가 있다)
//   html[data-bha-skin="pixel"] :is(.bha-btn, .bha-card .x) → html[…] :where(.bha-btn):not(.bha-0.bha-0), html[…] :is(.bha-card .x)
//   :where(html[…] :is(.a, .b))                            → :where(html[…] :is(.a)), :where(html[…] :is(.b))
// 왜: 브라우저(Blink)는 규칙을 맨 끝 묶음의 id·클래스·태그로 통에 나눠 담아, 그 클래스가 있는 요소에만 규칙을 대 본다. 맨 끝이 여러 갈래 :is() 뿐이면
// 통을 못 정해 '모든 요소' 통에 들어가고, 화면의 모든 요소가 그 긴 목록을 하나씩 대 본다(픽셀 스킨 규칙 200여 개 — 스타일 재계산의 약 70%, 실험 scripts/perf).
// 갈래가 하나인 :is(a) 는 브라우저가 안쪽을 보고 통을 정한다(실험으로 확인).
// 뜻은 그대로다: `P R:is(a, b)` 에 맞는 요소 = `P R:is(a)` 또는 `P R:is(b)` 에 맞는 요소. 우선순위도 그대로다: :is() 는 가장 센 갈래의 우선순위를 쓰므로
// 약한 갈래는 `:where(a)`(우선순위 0)로 쓰고 가장 센 갈래만큼 `:not(.bha-0)`(아무 요소에도 없는 이름 — 늘 참, 우선순위만 더함)을 붙인다. :where() 는 우선순위가 0 이라 그냥 나눈다.
// 모르는 모양(중첩 `&`, `:nth-child(… of …)` 등)은 건드리지 않는다. 순수 함수 — tests/splitIsLists.test.ts.

/** 아무 요소에도 없는 이름: 우선순위를 채우는 `:not()` 안에만 쓴다 */
export const PAD_NAME = 'bha-0';

type Spec = [number, number, number];

/** 최상위(괄호·대괄호·따옴표 밖)에서 sep 로 나눈다 */
export function splitTop(s: string, sep: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let quote = '';
  let start = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    if (c === '\\') { i++; continue; }
    if (quote) { if (c === quote) quote = ''; continue; }
    if (c === '"' || c === "'") quote = c;
    else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (c === sep && depth === 0) { out.push(s.slice(start, i)); start = i + 1; }
  }
  out.push(s.slice(start));
  return out;
}

/** 복합 선택자의 맨 끝 묶음이 시작하는 자리 (최상위 결합자 — 공백·>·+·~ — 뒤) */
function lastCompoundStart(s: string): number {
  let depth = 0;
  let quote = '';
  let at = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    if (c === '\\') { i++; continue; }
    if (quote) { if (c === quote) quote = ''; continue; }
    if (c === '"' || c === "'") quote = c;
    else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (depth === 0 && (c === ' ' || c === '>' || c === '+' || c === '~' || c === '\n' || c === '\r' || c === '\t')) at = i + 1;
  }
  return at;
}

/** 묶음 안 조각 하나: 종류와 글자 범위 */
interface Part { kind: 'type' | 'class' | 'id' | 'attr' | 'pseudo' | 'element'; from: number; to: number; name: string; arg: string | null }

/** 묶음(결합자 없는 선택자)을 조각으로. 못 읽으면 null */
function parseCompound(s: string): Part[] | null {
  const parts: Part[] = [];
  let i = 0;
  const ident = (): string => {
    const from = i;
    while (i < s.length) {
      const c = s[i]!;
      if (c === '\\') { i += 2; continue; }
      if (/[\w-]/.test(c) || c.charCodeAt(0) > 127) i++;
      else break;
    }
    return s.slice(from, i);
  };
  while (i < s.length) {
    const from = i;
    const c = s[i]!;
    if (c === '*') { i++; parts.push({ kind: 'type', from, to: i, name: '*', arg: null }); }
    else if (c === '.') { i++; const name = ident(); if (!name) return null; parts.push({ kind: 'class', from, to: i, name, arg: null }); }
    else if (c === '#') { i++; const name = ident(); if (!name) return null; parts.push({ kind: 'id', from, to: i, name, arg: null }); }
    else if (c === '[') {
      const close = matchClose(s, i);
      if (close < 0) return null;
      i = close + 1;
      parts.push({ kind: 'attr', from, to: i, name: '', arg: null });
    } else if (c === ':') {
      const element = s[i + 1] === ':';
      i += element ? 2 : 1;
      const name = ident().toLowerCase();
      if (!name) return null;
      let arg: string | null = null;
      if (s[i] === '(') {
        const close = matchClose(s, i);
        if (close < 0) return null;
        arg = s.slice(i + 1, close);
        i = close + 1;
      }
      // 옛 한 점 표기 가상 요소(:before 등)도 요소로 센다
      const legacy = name === 'before' || name === 'after' || name === 'first-line' || name === 'first-letter';
      parts.push({ kind: element || legacy ? 'element' : 'pseudo', from, to: i, name, arg });
    } else if (/[a-zA-Z_\\-]/.test(c) || c.charCodeAt(0) > 127) {
      const name = ident();
      if (!name) return null;
      parts.push({ kind: 'type', from, to: i, name, arg: null });
    } else return null;
  }
  return parts;
}

/** 여는 괄호·대괄호 자리 → 짝 닫는 자리 (-1 = 없음) */
function matchClose(s: string, open: number): number {
  let depth = 0;
  let quote = '';
  for (let i = open; i < s.length; i++) {
    const c = s[i]!;
    if (c === '\\') { i++; continue; }
    if (quote) { if (c === quote) quote = ''; continue; }
    if (c === '"' || c === "'") quote = c;
    else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') { depth--; if (depth === 0) return i; }
  }
  return -1;
}

const maxSpec = (a: Spec, b: Spec): Spec => (a[0] !== b[0] ? (a[0] > b[0] ? a : b) : a[1] !== b[1] ? (a[1] > b[1] ? a : b) : a[2] >= b[2] ? a : b);

/** 선택자 목록의 우선순위 = 가장 센 갈래. 못 읽으면 null */
function listSpec(list: string): Spec | null {
  let best: Spec = [0, 0, 0];
  for (const one of splitTop(list, ',')) {
    const s = complexSpec(one.trim());
    if (!s) return null;
    best = maxSpec(best, s);
  }
  return best;
}

/** 복합 선택자 하나의 우선순위 [id, 클래스·속성·가상 클래스, 태그·가상 요소]. 못 읽으면 null */
export function complexSpec(sel: string): Spec | null {
  const total: Spec = [0, 0, 0];
  // 결합자로 나눠 묶음마다 더한다
  let rest = sel.trim();
  while (rest) {
    const at = lastCompoundStart(rest);
    const compound = rest.slice(at);
    if (compound) {
      const parts = parseCompound(compound);
      if (!parts) return null;
      for (const p of parts) {
        if (p.kind === 'id') total[0]++;
        else if (p.kind === 'class' || p.kind === 'attr') total[1]++;
        else if (p.kind === 'type') { if (p.name !== '*') total[2]++; }
        else if (p.kind === 'element') total[2]++;
        else if (p.name === 'where') { /* 0 */ }
        else if (p.name === 'is' || p.name === 'not' || p.name === 'has' || p.name === 'matches' || p.name === '-webkit-any') {
          const inner = p.arg === null ? null : listSpec(p.arg);
          if (!inner) return null;
          total[0] += inner[0]; total[1] += inner[1]; total[2] += inner[2];
        } else if (p.arg !== null && /\bof\b/.test(p.arg)) return null; // :nth-child(… of S) — 여기서는 다루지 않는다
        else total[1]++;
      }
    }
    rest = rest.slice(0, at).replace(/[\s>+~]+$/, '');
  }
  return total;
}

/** 우선순위만 더하는 늘 참인 조각들 */
function pad(diff: Spec): string {
  return (diff[0] > 0 ? `:not(${`#${PAD_NAME}`.repeat(diff[0])})` : '') + (diff[1] > 0 ? `:not(${`.${PAD_NAME}`.repeat(diff[1])})` : '') + `:not(${PAD_NAME})`.repeat(Math.max(0, diff[2]));
}

/** 복합 선택자 하나 → 나눈 선택자들 (안 나누면 [그대로]). padded = 우선순위를 채울지(:where 안쪽은 0 이라 안 채운다) */
function splitComplex(sel: string, padded = true): string[] {
  const s = sel.trim();
  if (!s || s.includes('&')) return [sel];
  const at = lastCompoundStart(s);
  const prefix = s.slice(0, at);
  const compound = s.slice(at);
  const parts = parseCompound(compound);
  if (!parts) return [sel];
  // 통을 정할 수 있는 조각(id·클래스·태그)이 이미 있으면 그대로
  if (parts.some((p) => p.kind === 'id' || p.kind === 'class' || (p.kind === 'type' && p.name !== '*'))) return [sel];
  const fn = parts.find((p) => p.kind === 'pseudo' && (p.name === 'is' || p.name === 'where') && p.arg !== null);
  if (!fn) return [sel];
  const args = splitTop(fn.arg!, ',').map((a) => a.trim());
  if (args.some((a) => !a)) return [sel];
  const before = compound.slice(0, fn.from);
  const after = compound.slice(fn.to);
  if (fn.name === 'where') {
    // :where(a, b) → :where(a) / :where(b) (우선순위 0). 갈래 안쪽도 같은 방식으로 더 나눈다
    const inner = args.flatMap((a) => splitComplex(a, false));
    if (args.length === 1 && inner.length === 1 && inner[0] === args[0]) return [sel];
    return inner.map((a) => `${prefix}${before}:where(${a.trim()})${after}`);
  }
  if (args.length < 2) return [sel]; // 갈래 하나짜리 :is(a) 는 브라우저가 안쪽으로 통을 정한다
  if (!padded) return args.map((a) => `${prefix}${before}:is(${a})${after}`);
  const specs: Spec[] = [];
  for (const a of args) {
    const sp = complexSpec(a);
    if (!sp) return [sel];
    specs.push(sp);
  }
  const top = specs.reduce(maxSpec);
  // 가장 센 갈래와 우선순위가 같은 갈래는 :is(a) 그대로, 약한 갈래는 :where(a)(우선순위 0) + 가장 센 갈래만큼 채움 — 어느 쪽이든 원래 :is(…) 와 우선순위가 같다
  return args.map((a, i) => {
    const sp = specs[i]!;
    const same = sp[0] === top[0] && sp[1] === top[1] && sp[2] === top[2];
    return `${prefix}${before}${same ? `:is(${a})` : `:where(${a})${pad(top)}`}${after}`;
  });
}

/** 규칙의 선택자 글 → 바꾼 선택자 글 (바꿀 것이 없으면 받은 글 그대로) */
export function splitIsLists(selector: string): string {
  if (!selector.includes(':is(') && !selector.includes(':where(')) return selector;
  const list = splitTop(selector, ',');
  let changed = false;
  const out: string[] = [];
  for (const one of list) {
    const next = splitComplex(one);
    if (next.length !== 1 || next[0] !== one) changed = true;
    out.push(...next);
  }
  return changed ? out.map((x) => x.trim()).join(', ') : selector;
}

/** Vite(css.postcss.plugins)에 넣는 PostCSS 플러그인: 규칙마다 선택자를 바꾼다 (@keyframes 단계는 :is 가 없어 그대로) */
export function splitIsListsPlugin(): { postcssPlugin: string; Rule: (rule: { selector: string }) => void } {
  return {
    postcssPlugin: 'bha-split-is-lists',
    Rule(rule) {
      const next = splitIsLists(rule.selector);
      if (next !== rule.selector) rule.selector = next;
    },
  };
}
