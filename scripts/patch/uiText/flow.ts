// 화면 글이 어디로 가는지 따라가기 (C.981, GDD 17-5): 코드에 적힌 글 하나에서 시작해 변수·함수·목록·물건 칸을 따라가며
// 화면에 그려지는지(ok), 비교·저장·검색·열쇠로 쓰이는지(bad), 끝을 모르는지(unknown)를 본다. 한 갈래라도 bad·unknown 이면 고칠 수 없는 글이다.
//
// 값의 모양(Shape) = 글까지 가는 길: [] 글 그 자체 · 'A' 목록(어느 칸인지 모름) · 'A2' 목록의 셋째 칸 · 'P:이름' 물건의 칸 · 'P:*' 물건의 아무 칸 · 'F' 부르면 나옴
import ts from 'typescript';

export type Shape = readonly string[];
export type End = { kind: 'ok' | 'bad' | 'unknown'; why: string; /** 그 끝의 자리 (점검용) */ at?: ts.Node };
interface State { node: ts.Node; shape: Shape; /** 어느 부름으로 이 함수에 들어왔나 (돌아갈 때 그 자리로만) */ from: ts.CallExpression | ts.NewExpression | null; mode: 'value' | 'decl' }
interface Step { ends: End[]; next: State[] }

const OK_PROPS = new Set(['textContent', 'innerText', 'title', 'placeholder', 'alt', 'ariaLabel', 'ariaDescription', 'ariaValueText', 'nodeValue', 'data']);
const OK_ATTRS = new Set(['aria-label', 'aria-description', 'aria-valuetext', 'aria-roledescription', 'title', 'placeholder', 'alt']);
const OK_CALLS = new Set(['append', 'prepend', 'replaceChildren', 'before', 'after', 'replaceWith', 'insertAdjacentText', 'createTextNode', 'fillText', 'strokeText', 'measureText', 'alert', 'confirm', 'prompt', 'appendChild']);
/** 글 → 글 */
const TEXT_TO_TEXT = new Set(['trim', 'trimStart', 'trimEnd', 'slice', 'substring', 'padStart', 'padEnd', 'toString', 'concat', 'replace', 'replaceAll', 'normalize', 'repeat', 'at', 'charAt', 'valueOf']);
/** 글의 글자 모양만 보는 것 (조사 고르기) */
const TEXT_PEEK = new Set(['charCodeAt', 'codePointAt']);
const COMPARE = new Set(['includes', 'startsWith', 'endsWith', 'indexOf', 'lastIndexOf', 'match', 'matchAll', 'search', 'localeCompare', 'has', 'delete', 'test', 'exec']);
const LIST_SAME = new Set(['filter', 'slice', 'concat', 'reverse', 'sort', 'toSorted', 'toReversed', 'splice', 'values', 'fill', 'with']);
const LIST_ONE = new Set(['find', 'findLast', 'at', 'pop', 'shift', 'get']);
const LIST_LOOK = new Set(['forEach', 'some', 'every', 'findIndex', 'map', 'flatMap', 'filter', 'find', 'findLast', 'reduce', 'reduceRight']);
const QUIET_FN = new Set(['setTimeout', 'setInterval', 'requestAnimationFrame', 'addEventListener', 'forEach', 'find', 'findIndex', 'filter', 'some', 'every', 'sort', 'toSorted', 'queueMicrotask', 'findLast']);

/** 글자 모양만 보고 그리는 파일 (조사 고르기 · 도트 숫자): 안에서 글자를 견줘도 판정이 아니다 */
const DRAW_ONLY = /\/src\/(engine\/josa|ui\/bha\/pixNum)\.ts$/;
/** 사람이 보고 괜찮다고 확인한 자리: 파일 끝 이름 → 그 식의 글 그대로. 코드가 바뀌면 저절로 풀려 다시 막힌다 */
const VETTED: Readonly<Record<string, readonly string[]>> = {
  // 바로 앞 줄과 같은 글이면 새 줄 대신 ×n — 기록 창 모양만
  'ui/battle/floats.ts': ['lastLine.text === line.text'],
  // 그린 것과 같으면 다시 안 그린다
  'ui/bha/statusMarks.ts': ['key === shown'],
  // 고르는 목록의 묶음 제목 — 같은 제목끼리 모아 그린다
  'ui/bha/pickList.ts': ['b.group === g'],
  // 이름 순 줄 세우기 — 고친 이름대로 선다
  'engine/dexSort.ts': ['a.f.name.localeCompare', "a.f.name.localeCompare(b.f.name, 'ko')"],
  // 확인 스크립트용 표식 — 게임 코드는 읽지 않는다
  'ui/helpView.ts': ['b.dataset.replay = label'],
  'ui/bha/infoTip.ts': ['b.dataset.info = label'],
  // 읽어 주는 글을 바뀔 때만 다시 쓰는 도우미 (부르는 곳이 모두 aria-label·disabled 류)
  'ui/battle/hud.ts': ['e.setAttribute(k, v)'],
};

const isFn = (n: ts.Node): n is ts.FunctionLikeDeclaration => ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n) || ts.isArrowFunction(n) || ts.isMethodDeclaration(n) || ts.isGetAccessor(n) || ts.isConstructorDeclaration(n) || ts.isSetAccessor(n);
const isEmptyText = (n: ts.Expression): boolean => (ts.isStringLiteralLike(n) && n.text === '') || n.kind === ts.SyntaxKind.NullKeyword || (ts.isIdentifier(n) && n.text === 'undefined');
export const HANGUL = /[가-힣]/;

export class Flow {
  private ck: ts.TypeChecker;
  private refs = new Map<ts.Declaration, ts.Node[]>();
  private links = new Map<ts.Declaration, Set<ts.Declaration>>();
  private steps = new Map<string, Step>();
  private ids = new Map<ts.Node, number>();
  private saved = new Set<ts.Declaration>();
  /** 코드가 견주거나 찾는 데 쓰는 글 — 똑같은 글은 화면 쪽도 고치지 않는다 (글이 화면을 거쳐 되돌아오는 길까지 막는다) */
  readonly compared = new Set<string>();

  constructor(program: ts.Program, private own: (f: ts.SourceFile) => boolean, saveRoots: readonly string[]) {
    this.ck = program.getTypeChecker();
    const files = program.getSourceFiles().filter(own);
    for (const f of files) this.index(f, saveRoots);
  }

  // ── 준비: 이름마다 쓰인 자리, 물건 모양 사이 이음 ──
  private index(file: ts.SourceFile, saveRoots: readonly string[]): void {
    const visit = (n: ts.Node): void => {
      if (ts.isIdentifier(n) || ts.isPrivateIdentifier(n)) this.addRef(n);
      else if (ts.isElementAccessExpression(n)) this.addKeyRefs(n);
      else if (ts.isTypeNode(n)) return; // 형식 자리의 이름은 값이 아니다
      if (ts.isExpression(n)) this.link(n);
      if ((ts.isInterfaceDeclaration(n) || ts.isTypeAliasDeclaration(n)) && saveRoots.includes(n.name.text)) this.saveType(this.ck.getTypeAtLocation(n.name), 0, new Set());
      if (ts.isCallExpression(n) && n.expression.getText() === 'JSON.stringify' && n.arguments[0]) this.saveType(this.ck.getTypeAtLocation(n.arguments[0]), 0, new Set());
      this.note(n);
      ts.forEachChild(n, visit);
    };
    ts.forEachChild(file, visit);
  }
  private note(n: ts.Node): void {
    const add = (x: ts.Node): void => {
      if (ts.isStringLiteralLike(x) && HANGUL.test(x.text)) this.compared.add(x.text);
      else if (ts.isArrayLiteralExpression(x)) x.elements.forEach(add);
      else if (ts.isConditionalExpression(x)) { add(x.whenTrue); add(x.whenFalse); }
    };
    if (ts.isBinaryExpression(n) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken].includes(n.operatorToken.kind)) {
      add(n.left);
      add(n.right);
      for (const x of [n.left, n.right]) for (const t of this.fixed(x)) if (HANGUL.test(t)) this.compared.add(t);
    }
    if (ts.isCaseClause(n)) add(n.expression);
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && (COMPARE.has(n.expression.name.text) || /^(querySelector(All)?|closest|matches|split|replace|replaceAll)$/.test(n.expression.name.text))) {
      n.arguments.slice(0, 1).forEach(add);
      if (/^(querySelector|closest|matches)/.test(n.expression.name.text)) for (const m of n.arguments[0]?.getText().matchAll(/=\\?["']([^"'\\]*[가-힣][^"'\\]*)/g) ?? []) this.compared.add(m[1]!);
    }
  }
  /** 이 식이 늘 정해진 글이면 그 글들 */
  private fixed(e: ts.Expression): string[] {
    const t = this.ck.getTypeAtLocation(e);
    const all = t.isUnion() ? t.types : [t];
    const lits = all.filter((x) => !(x.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null)));
    if (lits.length && lits.every((x) => x.isStringLiteral())) return lits.map((x) => (x as ts.StringLiteralType).value);
    const s = ts.isPropertyAccessExpression(e) ? this.ck.getSymbolAtLocation(e.name) : undefined;
    const d = s?.valueDeclaration;
    return d && ts.isPropertyAssignment(d) && ts.isStringLiteralLike(d.initializer) ? [d.initializer.text] : [];
  }
  private declsOf(s: ts.Symbol | undefined): ts.Declaration[] {
    if (!s) return [];
    if (s.flags & ts.SymbolFlags.Alias) s = this.ck.getAliasedSymbol(s);
    const roots = this.ck.getRootSymbols(s);
    return [...new Set([s, ...roots].flatMap((r) => r.declarations ?? []))];
  }
  private put(d: ts.Declaration, n: ts.Node): void {
    (this.refs.get(d) ?? this.refs.set(d, []).get(d)!).push(n);
  }
  private addRef(id: ts.Identifier | ts.PrivateIdentifier): void {
    const p = id.parent;
    if (ts.isShorthandPropertyAssignment(p)) {
      for (const d of this.declsOf(this.ck.getShorthandAssignmentValueSymbol(p))) this.put(d, p);
      return;
    }
    if (ts.isBindingElement(p) && ts.isObjectBindingPattern(p.parent) && (p.propertyName ?? p.name) === id) {
      // { label } = props → props 의 label 칸을 읽는 자리
      const prop = this.ck.getTypeAtLocation(p.parent).getProperty(id.text);
      for (const d of this.declsOf(prop)) if (d !== p) this.put(d, p);
      return;
    }
    if (ts.isImportSpecifier(p) || ts.isExportSpecifier(p) || ts.isImportClause(p) || ts.isNamespaceImport(p)) return;
    for (const d of this.declsOf(this.ck.getSymbolAtLocation(id))) if ((d as { name?: ts.Node }).name !== id) this.put(d, id);
  }
  /** x[k]: 어느 칸인지 모르니 모든 칸을 읽는 것으로 본다 */
  private addKeyRefs(n: ts.ElementAccessExpression): void {
    if (ts.isNumericLiteral(n.argumentExpression)) return;
    const t = this.ck.getTypeAtLocation(n.expression);
    if (this.ck.isArrayLikeType(t) || t.flags & (ts.TypeFlags.StringLike | ts.TypeFlags.Any)) return;
    const key = ts.isStringLiteralLike(n.argumentExpression) ? n.argumentExpression.text : null;
    for (const s of this.ck.getPropertiesOfType(t)) if (key === null || s.name === key) for (const d of this.declsOf(s)) if (this.own(d.getSourceFile())) this.put(d, n);
  }
  private pairs = new Set<string>();
  /** 물건이 다른 모양의 자리로 넘어가면 같은 이름 칸끼리 잇는다 */
  private link(n: ts.Expression): void {
    const p = n.parent;
    const place = (ts.isCallExpression(p) || ts.isNewExpression(p)) ? p.arguments?.includes(n) : ts.isReturnStatement(p) || (ts.isArrowFunction(p) && p.body === n) || ((ts.isVariableDeclaration(p) || ts.isPropertyAssignment(p) || ts.isParameter(p) || ts.isPropertyDeclaration(p) || ts.isBindingElement(p)) && p.initializer === n)
      || (ts.isBinaryExpression(p) && p.right === n) || ts.isArrayLiteralExpression(p) || ts.isConditionalExpression(p) || ts.isAsExpression(p) || ts.isSatisfiesExpression(p) || ts.isSpreadAssignment(p) || ts.isSpreadElement(p) || ts.isParenthesizedExpression(p) || ts.isShorthandPropertyAssignment(p);
    if (!place) return;
    const src = this.ck.getTypeAtLocation(n);
    if (!(src.flags & (ts.TypeFlags.Object | ts.TypeFlags.UnionOrIntersection))) return;
    const dst = ts.isAsExpression(p) ? this.ck.getTypeAtLocation(p) : this.ck.getContextualType(n);
    if (dst) this.linkTypes(src, dst, 0);
    if (ts.isSpreadAssignment(p)) this.linkTypes(src, this.ck.getTypeAtLocation(p.parent), 0);
  }
  private linkTypes(a: ts.Type, b: ts.Type, depth: number): void {
    if (a === b || depth > 3) return;
    const key = `${(a as unknown as { id: number }).id}|${(b as unknown as { id: number }).id}`;
    if (this.pairs.has(key)) return;
    this.pairs.add(key);
    if (a.isUnion()) return a.types.forEach((t) => this.linkTypes(t, b, depth));
    if (b.isUnion()) return b.types.forEach((t) => this.linkTypes(a, t, depth));
    if (!(a.flags & (ts.TypeFlags.Object | ts.TypeFlags.Intersection)) || !(b.flags & (ts.TypeFlags.Object | ts.TypeFlags.Intersection))) return;
    const ea = this.ck.isArrayLikeType(a) ? this.ck.getIndexTypeOfType(a, ts.IndexKind.Number) : undefined;
    if (ea) {
      const eb = this.ck.getIndexTypeOfType(b, ts.IndexKind.Number);
      if (eb) this.linkTypes(ea, eb, depth + 1);
      return;
    }
    const [sa] = a.getCallSignatures();
    const [sb] = b.getCallSignatures();
    if (sa && sb) this.linkTypes(sa.getReturnType(), sb.getReturnType(), depth + 1);
    const ix = this.ck.getIndexTypeOfType(b, ts.IndexKind.String);
    for (const s of this.ck.getPropertiesOfType(a)) {
      const ds = this.declsOf(s).filter((d) => this.own(d.getSourceFile()));
      if (!ds.length) continue;
      const t = this.ck.getPropertyOfType(b, s.name);
      if (t) for (const d of ds) for (const e of this.declsOf(t)) if (d !== e) (this.links.get(d) ?? this.links.set(d, new Set()).get(d)!).add(e);
      const inner = t ? this.ck.getTypeOfSymbol(t) : ix;
      if (inner) this.linkTypes(this.ck.getTypeOfSymbol(s), inner, depth + 1);
    }
  }
  private saveType(t: ts.Type, depth: number, seen: Set<ts.Type>): void {
    if (seen.has(t) || depth > 12) return;
    seen.add(t);
    if (t.isUnionOrIntersection()) t.types.forEach((x) => this.saveType(x, depth, seen));
    if (!(t.flags & (ts.TypeFlags.Object | ts.TypeFlags.Intersection))) return;
    for (const k of [ts.IndexKind.Number, ts.IndexKind.String]) {
      const e = this.ck.getIndexTypeOfType(t, k);
      if (e) this.saveType(e, depth + 1, seen);
    }
    if (this.ck.isArrayLikeType(t)) return;
    for (const s of this.ck.getPropertiesOfType(t)) {
      const ds = this.declsOf(s).filter((d) => this.own(d.getSourceFile()));
      if (!ds.length) continue;
      for (const d of ds) this.saved.add(d);
      this.saveType(this.ck.getTypeOfSymbol(s), depth + 1, seen);
    }
  }

  // ── 따라가기 ──
  private id(n: ts.Node): number {
    return this.ids.get(n) ?? this.ids.set(n, this.ids.size).get(n)!;
  }
  private key(s: State): string {
    return `${s.mode[0]}${this.id(s.node)}|${s.shape.join('.')}|${s.from ? this.id(s.from) : ''}`;
  }
  /** 이 글(식)의 끝들 */
  ends(node: ts.Expression): End[] {
    const start: State = { node, shape: [], from: null, mode: 'value' };
    const seen = new Set<string>([this.key(start)]);
    const todo = [start];
    const out: End[] = [];
    while (todo.length) {
      const s = todo.pop()!;
      const k = this.key(s);
      let step = this.steps.get(k);
      if (!step) {
        step = { ends: [], next: [] };
        if (s.shape.length > 6) step.ends.push({ kind: 'unknown', why: '너무 깊음' });
        else if (s.mode === 'decl') this.declStep(s, step);
        else this.valueStep(s, step);
        if (step.ends.length && this.vetted(s.node)) step.ends = step.ends.filter((e) => e.kind === 'ok');
        for (const e of step.ends) e.at = s.node;
        this.steps.set(k, step);
      }
      for (const e of step.ends) {
        out.push(e);
        if (e.kind !== 'ok') return out; // 한 갈래라도 막히면 끝
      }
      for (const n of step.next) {
        const nk = this.key(n);
        if (!seen.has(nk)) {
          seen.add(nk);
          todo.push(n);
        }
      }
      if (seen.size > 20000) return [{ kind: 'unknown', why: '너무 넓게 퍼짐' }];
    }
    return out;
  }

  private vetted(n: ts.Node): boolean {
    const f = n.getSourceFile().fileName;
    if (DRAW_ONLY.test(f)) return true;
    const list = VETTED[f.slice(f.lastIndexOf('/src/') + 5)];
    if (!list) return false;
    return list.includes(n.parent.getText());
  }
  private declStep(s: State, out: Step): void {
    const d = s.node as ts.Declaration;
    if (this.saved.has(d)) return void out.ends.push({ kind: 'bad', why: '저장' });
    if (!this.own(d.getSourceFile())) return this.libWrite(d, s.shape, out);
    // 묶음 풀기: const [a, b] = … / const { a } = …
    const name = (d as { name?: ts.Node }).name;
    if (name && (ts.isArrayBindingPattern(name) || ts.isObjectBindingPattern(name))) {
      const [head, ...rest] = s.shape;
      name.elements.forEach((e, i) => {
        if (!ts.isBindingElement(e)) return;
        let shape: Shape | null = null;
        if (ts.isArrayBindingPattern(name)) shape = head === undefined ? [] : head === 'A' || head === `A${i}` ? (e.dotDotDotToken ? ['A', ...rest] : rest) : e.dotDotDotToken && head.startsWith('A') ? ['A', ...rest] : null;
        else if (head?.startsWith('P:')) {
          const key = (e.propertyName ?? e.name).getText();
          shape = e.dotDotDotToken ? s.shape : head === 'P:*' || head === `P:${key}` ? rest : null;
        }
        if (shape) out.next.push({ node: e, shape, from: s.from, mode: 'decl' });
      });
      return;
    }
    const local = this.inside(d, s.from);
    for (const r of this.refs.get(d) ?? []) {
      const from = local ? s.from : null;
      if (ts.isBindingElement(r)) out.next.push({ node: r, shape: s.shape, from: null, mode: 'decl' });
      else if (ts.isShorthandPropertyAssignment(r)) this.intoProp(r, s.shape, from, out);
      else if (ts.isElementAccessExpression(r)) out.next.push({ node: r, shape: s.shape, from, mode: 'value' });
      else {
        const p = r.parent;
        const e = (ts.isPropertyAccessExpression(p) && p.name === r) || (ts.isPropertyAssignment(p) && p.name === r) ? p : r;
        if (ts.isPropertyAssignment(e) || !ts.isExpression(e)) continue; // 다른 곳에서 이 칸에 넣는 자리
        out.next.push({ node: e, shape: s.shape, from, mode: 'value' });
      }
    }
    for (const l of this.links.get(d) ?? []) out.next.push({ node: l, shape: s.shape, from: null, mode: 'decl' });
  }
  /** 이 변수가 그 부름으로 들어간 함수 안의 것인가 */
  private inside(d: ts.Node, from: State['from']): boolean {
    if (!from) return false;
    const fns = this.callees(from);
    for (let n: ts.Node | undefined = d; n; n = n.parent) if (fns.includes(n as ts.FunctionLikeDeclaration)) return !ts.isPropertySignature(d) && !ts.isPropertyAssignment(d);
    return false;
  }
  private calleeCache = new Map<ts.Node, ts.FunctionLikeDeclaration[]>();
  private callees(c: ts.CallExpression | ts.NewExpression): ts.FunctionLikeDeclaration[] {
    let r = this.calleeCache.get(c);
    if (!r) {
      const d = this.ck.getResolvedSignature(c)?.declaration;
      r = d && isFn(d) ? [d] : [];
      this.calleeCache.set(c, r);
    }
    return r;
  }
  private libWrite(d: ts.Declaration, shape: Shape, out: Step): void {
    const name = (d as { name?: ts.Node }).name?.getText() ?? '';
    if (/^on[a-z]+$/.test(name)) return;
    if (!shape.length && OK_PROPS.has(name)) return void out.ends.push({ kind: 'ok', why: '화면' });
    if (OK_PROPS.has(name)) return; // 글이거나 목록인 값에서 글일 때만 넣는 자리
    out.ends.push({ kind: 'unknown', why: `바깥 칸 ${name}` });
  }
  /** 물건 글(object literal)의 칸에 들어감 */
  private intoProp(p: ts.PropertyAssignment | ts.ShorthandPropertyAssignment | ts.MethodDeclaration | ts.SpreadAssignment, shape: Shape, from: State['from'], out: Step): void {
    const obj = p.parent as ts.ObjectLiteralExpression;
    if (ts.isSpreadAssignment(p)) return void out.next.push({ node: obj, shape, from, mode: 'value' });
    if (ts.isComputedPropertyName(p.name) && !ts.isStringLiteralLike(p.name.expression)) return void out.next.push({ node: obj, shape: ['P:*', ...shape], from, mode: 'value' });
    const name = ts.isComputedPropertyName(p.name) ? (p.name.expression as ts.StringLiteral).text : (p.name as ts.Identifier | ts.StringLiteral).text;
    out.next.push({ node: p, shape, from: null, mode: 'decl' });
    const ctx = this.ck.getContextualType(obj);
    const parts = ctx ? (ctx.isUnion() ? ctx.types : [ctx]) : [];
    const known = parts.some((t) => this.declsOf(this.ck.getPropertyOfType(t, name)).some((d) => d !== p && (ts.isPropertySignature(d) || ts.isPropertyDeclaration(d) || ts.isMethodSignature(d))));
    // 자리의 모양에 이 칸이 적혀 있으면 그 칸을 읽는 자리만 보면 된다. 아니면(표·이름 없는 물건) 물건째 따라간다
    if (!known) out.next.push({ node: obj, shape: [`P:${name}`, ...shape], from, mode: 'value' });
  }

  private valueStep(s: State, out: Step): void {
    const { node, shape, from } = s;
    const p = node.parent;
    const S = shape.length === 0;
    const go = (n: ts.Node, sh: Shape = shape, f: State['from'] = from): void => void out.next.push({ node: n, shape: sh, from: f, mode: 'value' });
    const decl = (n: ts.Node, sh: Shape = shape, f: State['from'] = from): void => void out.next.push({ node: n, shape: sh, from: f, mode: 'decl' });
    const bad = (why: string): void => void out.ends.push({ kind: 'bad', why });
    const unknown = (why: string): void => void out.ends.push({ kind: 'unknown', why });

    if (ts.isParenthesizedExpression(p) || ts.isAsExpression(p) || ts.isNonNullExpression(p) || ts.isSatisfiesExpression(p) || ts.isAwaitExpression(p)) return go(p);
    if (ts.isConditionalExpression(p)) return p.condition === node ? undefined : go(p);
    if (ts.isTemplateSpan(p)) return S ? go(p.parent) : unknown('글이 아닌 것을 끼움');
    if (ts.isExpressionStatement(p) || ts.isPrefixUnaryExpression(p) || ts.isIfStatement(p) || ts.isWhileStatement(p) || ts.isVoidExpression(p) || ts.isTypeOfExpression(p) || ts.isForStatement(p)) return;
    if (ts.isBinaryExpression(p)) {
      const K = ts.SyntaxKind;
      switch (p.operatorToken.kind) {
        case K.PlusToken: return S ? go(p) : unknown('더하기');
        case K.BarBarToken: case K.QuestionQuestionToken: return go(p);
        case K.AmpersandAmpersandToken: return p.right === node ? go(p) : undefined;
        case K.CommaToken: return p.right === node ? go(p) : undefined;
        case K.EqualsToken: case K.PlusEqualsToken: case K.QuestionQuestionEqualsToken: case K.BarBarEqualsToken:
          if (p.left === node) return;
          go(p);
          return this.into(p.left, shape, from, out);
        case K.EqualsEqualsEqualsToken: case K.ExclamationEqualsEqualsToken: case K.EqualsEqualsToken: case K.ExclamationEqualsToken: {
          if (!S || isEmptyText(p.left === node ? p.right : p.left)) return;
          // 화면 글이 달라졌을 때만 다시 쓰기: if (x.textContent !== t) x.textContent = t
          const other = p.left === node ? p.right : p.left;
          if (/\.(textContent|title|placeholder)$|\.getAttribute\(/.test(other.getText())) return;
          // 정해진 글 하나(상수)와 견주는 자리: 그 상수 글만 못 고치고(compared), 다른 글은 고쳐도 여전히 '다름'이다
          if (this.fixed(other).length && !this.fixed(node as ts.Expression).length) return;
          return bad('비교');
        }
        case K.InKeyword: return S ? bad('열쇠') : undefined;
        case K.InstanceOfKeyword: return;
        default: return S ? bad('비교') : undefined;
      }
    }
    if (ts.isSwitchStatement(p) || ts.isCaseClause(p)) return bad('비교');
    if (ts.isComputedPropertyName(p)) return bad('열쇠');
    if (ts.isPropertyAssignment(p)) return p.initializer === node ? this.intoProp(p, shape, from, out) : undefined;
    if (ts.isSpreadAssignment(p)) return this.intoProp(p, shape, from, out);
    if (ts.isVariableDeclaration(p) || ts.isParameter(p) || ts.isBindingElement(p) || ts.isPropertyDeclaration(p)) return p.initializer === node ? decl(p) : undefined;
    if (ts.isArrayLiteralExpression(p)) {
      const i = p.elements.indexOf(node as ts.Expression);
      return go(p, [p.elements.slice(0, i).some(ts.isSpreadElement) ? 'A' : `A${i}`, ...shape]);
    }
    if (ts.isSpreadElement(p)) {
      const [head, ...rest] = shape;
      if (head === undefined) return unknown('글자 하나씩');
      if (!head.startsWith('A')) return unknown('펼침');
      if (ts.isArrayLiteralExpression(p.parent)) return go(p.parent, ['A', ...rest]);
      if (ts.isCallExpression(p.parent) || ts.isNewExpression(p.parent)) return this.intoCall(p.parent, p, rest, from, out, true);
      return unknown('펼침');
    }
    if (ts.isForOfStatement(p) && p.expression === node) {
      const [head, ...rest] = shape;
      if (head === undefined) return this.ck.getTypeAtLocation(p.expression).flags & ts.TypeFlags.StringLike ? unknown('글자 하나씩') : undefined;
      const v = p.initializer;
      if (!ts.isVariableDeclarationList(v)) return unknown('돌기');
      return decl(v.declarations[0]!, rest);
    }
    if (ts.isForInStatement(p)) return;
    if (ts.isReturnStatement(p) || (ts.isArrowFunction(p) && p.body === node) || ts.isYieldExpression(p)) {
      if (ts.isYieldExpression(p)) return unknown('yield');
      let f: ts.Node = p;
      while (!isFn(f)) f = f.parent;
      // 들어온 부름이 이 함수를 부른 것이면 그 자리로만 돌아간다
      if (from && this.callees(from).includes(f as ts.FunctionLikeDeclaration)) return go(from, shape, null);
      if (ts.isGetAccessor(f)) return decl(f, shape, null);
      if (ts.isArrowFunction(f) || ts.isFunctionExpression(f)) return go(f, ['F', ...shape], from);
      return decl(f, ['F', ...shape], null);
    }
    if (ts.isCallExpression(p) || ts.isNewExpression(p)) {
      if (p.expression === node) {
        if (shape[0] === 'F') return go(p, shape.slice(1));
        return S ? unknown('부름') : undefined;
      }
      return this.intoCall(p, node as ts.Expression, shape, from, out, false);
    }
    if (ts.isElementAccessExpression(p)) {
      if (p.argumentExpression === node) return S ? bad('열쇠') : undefined;
      if (S) return go(p);
      const [head, ...rest] = shape;
      const i = ts.isNumericLiteral(p.argumentExpression) || ts.isStringLiteralLike(p.argumentExpression) ? p.argumentExpression.text : null;
      if (head!.startsWith('A')) return i === null || head === 'A' || head === `A${i}` ? go(p, rest) : undefined;
      if (head!.startsWith('P:')) return i === null || head === 'P:*' || head === `P:${i}` ? go(p, rest) : undefined;
      return;
    }
    if (ts.isPropertyAccessExpression(p)) return this.access(p, shape, from, out);
    if (ts.isThrowStatement(p)) return bad('오류');
    if (ts.isTaggedTemplateExpression(p)) return unknown('꼬리표 글');
    if (ts.isExportAssignment(p)) return unknown('내보냄');
    if (ts.isDeleteExpression(p) || ts.isDoStatement(p) || ts.isPostfixUnaryExpression(p)) return;
    unknown(ts.SyntaxKind[p.kind]);
  }

  /** x.이름 / x.이름(…) */
  private access(p: ts.PropertyAccessExpression, shape: Shape, from: State['from'], out: Step): void {
    const name = p.name.text;
    const call = ts.isCallExpression(p.parent) && p.parent.expression === p ? p.parent : null;
    const go = (n: ts.Node, sh: Shape): void => void out.next.push({ node: n, shape: sh, from, mode: 'value' });
    const end = (kind: End['kind'], why: string): void => void out.ends.push({ kind, why });
    const [head, ...rest] = shape;
    if (name === 'length' || name === 'size') return;
    if (head === undefined) {
      if (!call) return;
      if (TEXT_TO_TEXT.has(name)) return go(call, []);
      if (TEXT_PEEK.has(name)) return;
      if (COMPARE.has(name)) return end('bad', '비교');
      if (name === 'split') {
        const a = call.arguments[0];
        // 자른 조각을 통째로 줄지어 그리면 괜찮다. 몇째 조각을 집어 쓰면(이름: 설명) 고친 글에 나누는 글자가 없을 때 깨진다
        let q: ts.Node = call.parent;
        while (ts.isParenthesizedExpression(q) || ts.isConditionalExpression(q)) q = q.parent;
        const whole = ts.isPropertyAccessExpression(q) && /^(map|filter|join|flatMap|forEach)$/.test(q.name.text);
        return a && ts.isStringLiteralLike(a) && (whole || a.text === '' || a.text === '\n') ? go(call, ['A']) : end('unknown', '잘라 씀');
      }
      // 글일 수도 물건일 수도 있는 값: 글에 없는 칸을 읽는 쪽은 물건일 때다
      return this.ck.getTypeAtLocation(p.expression).flags & ts.TypeFlags.StringLike ? end('unknown', `글.${name}`) : undefined;
    }
    if (head === 'F') return call && (name === 'call' || name === 'apply') ? go(call, rest) : name === 'bind' ? end('unknown', '함수.bind') : undefined;
    if (head.startsWith('P:')) return head === `P:${name}` || head === 'P:*' ? go(p, rest) : undefined;
    // 목록·묶음
    if (!call) return;
    if (LIST_LOOK.has(name)) {
      const cb = call.arguments[0];
      if (cb) this.callback(cb, /^reduce/.test(name) ? 1 : 0, rest, from, out);
      if (/^reduce/.test(name)) return;
    }
    if (LIST_SAME.has(name)) return go(call, ['A', ...rest]);
    if (LIST_ONE.has(name)) return go(call, rest);
    if (name === 'join') return rest.length ? undefined : go(call, []);
    if (name === 'entries') return go(call, ['A', 'A1', ...rest]);
    if (name === 'flat') return go(call, rest[0]?.startsWith('A') ? rest : shape);
    if (COMPARE.has(name)) return rest.length ? undefined : end('bad', '비교');
    if (LIST_LOOK.has(name) || ['push', 'unshift', 'add', 'set', 'clear', 'keys', 'fill'].includes(name)) return;
    if (this.ck.isArrayLikeType(this.ck.getTypeAtLocation(p.expression))) end('unknown', `목록.${name}`);
  }
  /** 목록 칸을 받는 콜백 */
  private callback(cb: ts.Expression, at: number, shape: Shape, from: State['from'], out: Step): void {
    if (ts.isArrowFunction(cb) || ts.isFunctionExpression(cb)) {
      const q = cb.parameters[at];
      if (q) out.next.push({ node: q, shape, from, mode: 'decl' });
      return;
    }
    const d = this.ck.getTypeAtLocation(cb).getCallSignatures()[0]?.declaration;
    if (d && isFn(d) && this.own(d.getSourceFile())) {
      const q = d.parameters[at];
      if (q) out.next.push({ node: q, shape, from: null, mode: 'decl' });
    } else if (/^(Boolean|Number)$/.test(cb.getText())) return;
    else out.ends.push({ kind: 'unknown', why: '모르는 콜백' });
  }

  /** 왼쪽 자리에 넣기 */
  private into(left: ts.Expression, shape: Shape, from: State['from'], out: Step): void {
    while (ts.isParenthesizedExpression(left) || ts.isNonNullExpression(left) || ts.isAsExpression(left)) left = left.expression;
    if (ts.isElementAccessExpression(left)) {
      const t = this.ck.getTypeAtLocation(left.expression);
      return this.into(left.expression, [this.ck.isArrayLikeType(t) ? 'A' : 'P:*', ...shape], from, out);
    }
    if (ts.isPropertyAccessExpression(left)) {
      if (left.expression.getText().endsWith('.dataset')) return void out.ends.push({ kind: 'bad', why: '표식' });
      if (left.name.text === 'innerHTML') return void out.ends.push({ kind: 'unknown', why: 'innerHTML' });
    }
    const id = ts.isPropertyAccessExpression(left) ? left.name : ts.isIdentifier(left) ? left : null;
    const ds = id ? this.declsOf(this.ck.getSymbolAtLocation(id)) : [];
    // 표에 이름으로 넣기: vars.riskText = …
    if (!ds.length && ts.isPropertyAccessExpression(left) && this.ck.getIndexTypeOfType(this.ck.getTypeAtLocation(left.expression), ts.IndexKind.String)) return this.into(left.expression, [`P:${left.name.text}`, ...shape], from, out);
    if (!ds.length) return void out.ends.push({ kind: 'unknown', why: '모르는 자리에 넣음' });
    for (const d of ds) out.next.push({ node: d, shape, from: ts.isPropertyAccessExpression(left) ? null : from, mode: 'decl' });
  }

  /** 부름의 인자로 */
  private intoCall(c: ts.CallExpression | ts.NewExpression, arg: ts.Expression, shape: Shape, from: State['from'], out: Step, spread: boolean): void {
    const go = (sh: Shape): void => void out.next.push({ node: c, shape: sh, from, mode: 'value' });
    const end = (kind: End['kind'], why: string): void => void out.ends.push({ kind, why });
    const S = shape.length === 0;
    const i = c.arguments!.indexOf(arg);
    const sig = this.ck.getResolvedSignature(c);
    const d = sig?.declaration;
    const name = ts.isPropertyAccessExpression(c.expression) ? c.expression.name.text : c.expression.getText();
    if (d && this.own(d.getSourceFile())) {
      const ps = d.parameters as ts.NodeArray<ts.ParameterDeclaration>;
      const last = ps[ps.length - 1];
      const put = (q: ts.ParameterDeclaration, sh: Shape): void => {
        if (isFn(d)) return void out.next.push({ node: q, shape: sh, from: c, mode: 'decl' });
        // 모양만 적힌 함수(인터페이스·형식): 실제 함수를 찾는다
        const impl = this.impls(d);
        if (!impl.length) return end('unknown', `모양만 아는 함수 ${name}`);
        for (const f of impl) {
          const r = f.parameters[ps.indexOf(q)];
          if (r) out.next.push({ node: r, shape: sh, from: null, mode: 'decl' });
        }
      };
      if (spread) {
        for (const q of ps.slice(i)) put(q, q.dotDotDotToken ? ['A', ...shape] : shape);
        return;
      }
      if (last?.dotDotDotToken && i >= ps.length - 1) return put(last, ['A', ...shape]);
      const q = ps[i];
      return q ? put(q, shape) : end('unknown', `인자 ${name}`);
    }
    // 바깥(브라우저·자바스크립트) 함수
    const recv = ts.isPropertyAccessExpression(c.expression) ? c.expression.expression : null;
    if (ts.isNewExpression(c)) {
      if (/Error$/.test(name)) return end('bad', '오류');
      if (name === 'Set') return shape[0]?.startsWith('A') ? go(['A', ...shape.slice(1)]) : end('unknown', 'Set');
      if (name === 'Map') return /^A/.test(shape[0] ?? '') && /^A1?$/.test(shape[1] ?? '') ? go(['A', ...shape.slice(2)]) : end('bad', '열쇠');
      if (name === 'Promise') return;
      return end('unknown', `new ${name}`);
    }
    if (recv?.getText() === 'console') return end('bad', '기록');
    if (recv?.getText() === 'JSON') return end('bad', '저장');
    if (recv?.getText() === 'Object') {
      const [head, ...rest] = shape;
      if (name === 'entries') return head?.startsWith('P:') ? go(['A', 'A1', ...rest]) : end('unknown', 'Object.entries');
      if (name === 'values') return head?.startsWith('P:') || head?.startsWith('A') ? go(['A', ...rest]) : end('unknown', 'Object.values');
      if (name === 'keys') return S ? end('unknown', 'Object.keys') : undefined;
      if (name === 'freeze') return go(shape);
      if (name === 'fromEntries') return /^A/.test(head ?? '') && /^A1?$/.test(rest[0] ?? '') ? go(['P:*', ...rest.slice(1)]) : end('bad', '열쇠');
      if (name === 'assign') {
        const t = c.arguments[0]!;
        go(shape);
        return i ? this.into(t, shape, from, out) : undefined;
      }
      return end('unknown', `Object.${name}`);
    }
    if (recv?.getText() === 'Array' && name === 'from') {
      if (shape[0] === 'F') return go(['A', ...shape.slice(1)]);
      if (!shape[0]?.startsWith('A')) return end('unknown', 'Array.from');
      const cb = c.arguments[1];
      if (cb) return this.callback(cb, 0, shape.slice(1), from, out);
      return go(['A', ...shape.slice(1)]);
    }
    if (recv?.getText() === 'Array' && name === 'isArray') return;
    if (/^(String|structuredClone)$/.test(name)) return go(shape);
    if (/^(Number|Boolean|parseInt|parseFloat|isNaN|encodeURIComponent)$/.test(name)) return S ? end('bad', '비교') : undefined;
    if (name === 'setAttribute' || name === 'toggleAttribute') {
      const a = c.arguments[0]!;
      if (i !== 1) return end('bad', '표식');
      const names = ts.isStringLiteralLike(a) ? [a.text] : [];
      return names.length && names.every((x) => OK_ATTRS.has(x)) ? end('ok', '읽어 주는 글') : end('bad', '표식');
    }
    if (OK_CALLS.has(name)) return S || (spread && S) ? end('ok', '화면') : end('unknown', `${name} 에 글이 아닌 것`);
    if (shape[0] === 'F') {
      const r = shape.slice(1);
      if (QUIET_FN.has(name)) return;
      if (name === 'map') return go(['A', ...r]);
      if (name === 'flatMap') return go(r[0]?.startsWith('A') ? ['A', ...r.slice(1)] : ['A', ...r]);
      if (/^reduce/.test(name)) return go(r);
      if (name === 'then') return go(r);
      if (/^replace(All)?$/.test(name)) return r.length ? end('unknown', 'replace') : go([]);
      if (/^(push|unshift|add|set)$/.test(name) && recv) return this.into(recv, ['A', ...shape], from, out);
      return end('unknown', `콜백 ${name}`);
    }
    if (recv && /^(push|unshift|add|splice)$/.test(name)) return S || shape.length ? (go([]), out.next.pop(), this.into(recv, ['A', ...shape], from, out)) : undefined;
    if (recv && name === 'set') return i === 0 ? (S ? end('bad', '열쇠') : undefined) : this.into(recv, ['A', ...shape], from, out);
    if (recv && name === 'fill') return go(['A', ...shape]);
    if (name === 'join') return S ? go([]) : undefined;
    if (name === 'concat') return go(S && this.ck.getTypeAtLocation(recv!).flags & ts.TypeFlags.StringLike ? [] : shape[0]?.startsWith('A') ? ['A', ...shape.slice(1)] : ['A', ...shape]);
    if (/^reduce/.test(name) && i === 1) return go(shape);
    if (/^replace(All)?$/.test(name) && S) return i === 1 ? go([]) : end('bad', '비교');
    if (/^pad(Start|End)$/.test(name)) return go(shape);
    if (/^(get|has|delete|includes|indexOf|startsWith|endsWith|localeCompare|test|exec|match|split)$/.test(name)) return S ? end('bad', '비교') : undefined;
    if (/^querySelector|^closest$|^matches$|^getElementById$/.test(name)) return end('bad', '찾기');
    if (/^(max|min|sign|abs|floor|round|clearTimeout)$/.test(name)) return;
    return end('unknown', `바깥 ${name}`);
  }
  private implCache = new Map<ts.Node, ts.FunctionLikeDeclaration[]>();
  /** 모양에만 적힌 함수에 실제로 들어가는 함수들 (이음을 거꾸로) */
  private impls(sig: ts.SignatureDeclaration | ts.JSDocSignature): ts.FunctionLikeDeclaration[] {
    if (!this.back) {
      this.back = new Map();
      for (const [a, bs] of this.links) for (const b of bs) (this.back.get(b) ?? this.back.set(b, []).get(b)!).push(a);
    }
    let r = this.implCache.get(sig);
    if (r) return r;
    r = [];
    // 칸에 적힌 모양: interface X { f(a): void } 또는 { f: (a) => void }
    let host: ts.Node = sig;
    while (host && !ts.isPropertySignature(host) && !ts.isMethodSignature(host) && !ts.isParameter(host) && !ts.isVariableDeclaration(host) && !ts.isPropertyDeclaration(host) && !ts.isSourceFile(host) && !ts.isTypeAliasDeclaration(host)) host = host.parent;
    const seen = new Set<ts.Node>();
    const todo: ts.Node[] = [host];
    let open = false;
    while (todo.length) {
      const h = todo.pop()!;
      if (seen.has(h)) continue;
      seen.add(h);
      if (ts.isMethodDeclaration(h) || ts.isFunctionDeclaration(h)) { r.push(h); continue; }
      const init = ts.isPropertyAssignment(h) || ts.isPropertyDeclaration(h) || ts.isVariableDeclaration(h) ? h.initializer : ts.isShorthandPropertyAssignment(h) ? h.name : undefined;
      if (init) this.fnOf(init, r, todo) || (open = true);
      const args = ts.isParameter(h) ? this.argsOf(h) : [];
      if (ts.isParameter(h) && !args.length) open = true;
      for (const a of args) this.fnOf(a, r, todo) || (open = true);
      for (const b of this.back.get(h as ts.Declaration) ?? []) todo.push(b);
      // x.f = (…) => … 로 나중에 넣는 자리
      for (const ref of this.refs.get(h as ts.Declaration) ?? []) {
        const e = ts.isPropertyAccessExpression(ref.parent) && ref.parent.name === ref ? ref.parent : ref;
        const q = e.parent;
        if (q && ts.isBinaryExpression(q) && q.left === e && q.operatorToken.kind === ts.SyntaxKind.EqualsToken) this.fnOf(q.right, r, todo) || (open = true);
      }
    }
    if (open) r = []; // 하나라도 못 찾으면 모른다고 본다
    this.implCache.set(sig, r);
    return r;
  }
  private back: Map<ts.Declaration, ts.Declaration[]> | null = null;
  private fnOf(e: ts.Expression, r: ts.FunctionLikeDeclaration[], todo: ts.Node[]): boolean {
    while (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isNonNullExpression(e)) e = e.expression;
    if (ts.isArrowFunction(e) || ts.isFunctionExpression(e)) { r.push(e); return true; }
    if (e.kind === ts.SyntaxKind.NullKeyword || (ts.isIdentifier(e) && e.text === 'undefined')) return true;
    if (ts.isConditionalExpression(e)) { const a = this.fnOf(e.whenTrue, r, todo); return this.fnOf(e.whenFalse, r, todo) && a; }
    if (ts.isBinaryExpression(e) && [ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken].includes(e.operatorToken.kind)) { const a = this.fnOf(e.left, r, todo); return this.fnOf(e.right, r, todo) && a; }
    const id = ts.isIdentifier(e) ? e : ts.isPropertyAccessExpression(e) ? e.name : null;
    const s = id && (ts.isShorthandPropertyAssignment(id.parent) ? this.ck.getShorthandAssignmentValueSymbol(id.parent) : this.ck.getSymbolAtLocation(id));
    const ds = s ? this.declsOf(s).filter((d) => this.own(d.getSourceFile())) : [];
    if (!ds.length) return false;
    for (const d of ds) if (isFn(d)) r.push(d); else todo.push(d);
    return true;
  }
  /** 이 매개변수에 들어오는 식들 (직접 부르는 자리만) */
  private argsOf(q: ts.ParameterDeclaration): ts.Expression[] {
    const f = q.parent;
    const i = f.parameters.indexOf(q);
    const owner = ts.isArrowFunction(f) || ts.isFunctionExpression(f) ? f.parent : f;
    const out: ts.Expression[] = [];
    for (const r of this.refs.get(owner as ts.Declaration) ?? []) {
      const e = ts.isPropertyAccessExpression(r.parent) && r.parent.name === r ? r.parent : r;
      if (ts.isCallExpression(e.parent) && e.parent.expression === e && e.parent.arguments[i]) out.push(e.parent.arguments[i]!);
    }
    return out;
  }
}
