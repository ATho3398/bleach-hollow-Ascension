// 화면 글 찾기 (C.979, GDD 17-5): src 의 한글 글(문자열·섞인 글)을 전부 모으고, flow.ts 로 따라가 '화면에만 쓰이는 글'만 고칠 수 있게 고른다.
// 손으로 적은 목록은 없다 — 새 코드의 글도 저절로 들어온다. 결과는 node_modules/.cache 에 두고 소스가 그대로면 다시 안 센다.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import ts from 'typescript';
import { textPath, type Hole } from '../../../src/config/patch/uiTextCore';
import { Flow, HANGUL } from './flow';

export interface Unit {
  path: string;
  /** 자리표를 넣은 원래 글 */
  base: string;
  /** 그 파일에서 똑같은 글의 몇 번째 */
  nth: number;
  holes: Hole[];
  /** src/ 아래 파일 (확장자 없이) */
  file: string;
  start: number;
  end: number;
  /** 끼운 식들의 자리 */
  exprs: [number, number][];
}
export interface Scan {
  units: Unit[];
  /** 게임이 구별할 때 쓰는 글 — 다른 글을 이것과 똑같이 바꾸면 헷갈린다 */
  reserved: string[];
  /** 뺀 글: 까닭 → 개수 */
  skipped: Record<string, number>;
  /** 뺀 글 목록 (점검용) */
  out: { file: string; line: number; text: string; why: string; /** 막힌 자리 */ at?: string }[];
}

/** 사람이 볼 화면이 아닌 파일: 툴·테스트 패널·패치 엔진 자체 */
const NOT_SCREEN = /^(tools\/|studio\/|config\/patch\/|config\/balance\/|cloudFake|version$|engine\/(testMode|weaponLook|practiceArena)$|ui\/(testMode|textPick|weaponLookDialog|app\/testArena)|ui\/bha\/(layout(Tool|File|Draft)|v2\/gallery|fxLab))/;
/** 게임에 안 들어가는 화면 — 여기서 어떻게 쓰든 상관없다 */
const NOT_GAME = /^(tools\/|studio\/|ui\/bha\/layoutTool)/;
const SAVE_ROOTS = ['SaveData', 'SharedState', 'SaveMeta'];

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? sources(`${dir}/${e.name}`) : /\.ts$/.test(e.name) ? [`${dir}/${e.name}`] : [])).sort();
}

/** 끼운 식 → 자리표 이름 */
function holeKind(ck: ts.TypeChecker, e: ts.Expression): Hole['kind'] {
  while (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isNonNullExpression(e)) e = e.expression;
  const t = ck.getBaseTypeOfLiteralType(ck.getTypeAtLocation(e));
  if (t.flags & ts.TypeFlags.NumberLike) return '숫자';
  if (ts.isConditionalExpression(e)) {
    const [a, b] = [e.whenTrue, e.whenFalse];
    if (ts.isStringLiteralLike(a) && ts.isStringLiteralLike(b) && /^(이|가|을|를|은|는|과|와|으로|로|이라|라|아|야|으)?$/.test(a.text) && /^(이|가|을|를|은|는|과|와|으로|로|이라|라|아|야|으)?$/.test(b.text)) return '조사';
    if ([a, b].every((x) => ck.getTypeAtLocation(x).flags & ts.TypeFlags.NumberLike || (ts.isStringLiteralLike(x) && !HANGUL.test(x.text)))) return '숫자';
  }
  const name = (ts.isCallExpression(e) ? (ts.isPropertyAccessExpression(e.expression) ? e.expression.name : e.expression) : ts.isPropertyAccessExpression(e) ? e.name : e).getText();
  if (/^(toLocaleString|toFixed)$|^(fmt|num|pct|money|comma|round|signed)|(Num|Pct|Count|Number|Percent)$/.test(name)) return '숫자';
  if (/josa|roParticle|direction|^(eul|iga|ro)$/i.test(name)) return '조사';
  if (/name|title|label/i.test(name)) return '이름';
  return '글';
}
function holesOf(ck: ts.TypeChecker, t: ts.TemplateExpression): Hole[] {
  const kinds = t.templateSpans.map((s) => holeKind(ck, s.expression));
  const lits = [t.head.text, ...t.templateSpans.map((s) => s.literal.text)].join('');
  const seen = new Map<string, number>();
  return kinds.map((kind) => {
    const n = (seen.get(kind) ?? 0) + 1;
    seen.set(kind, n);
    const many = kinds.filter((k) => k === kind).length > 1;
    let name = `{${kind}${many ? n : ''}}`;
    while (lits.includes(name)) name = name.replace('}', "'}");
    return { kind, name };
  });
}

export function scanFiles(files: string[], root: string, opts: { srcDir?: string } = {}): Scan {
  const src = resolve(root, opts.srcDir ?? 'src');
  const conf = ts.readConfigFile(resolve(root, 'tsconfig.json'), ts.sys.readFile).config as { compilerOptions?: object } | undefined;
  const options = ts.convertCompilerOptionsFromJson(conf?.compilerOptions ?? { target: 'ES2022', module: 'ESNext', moduleResolution: 'Bundler', strict: true }, root).options;
  const program = ts.createProgram(files, { ...options, noEmit: true, types: [] });
  const own = (f: ts.SourceFile): boolean => !f.isDeclarationFile && f.fileName.startsWith(`${src}/`) && f.fileName.endsWith('.ts');
  const flow = new Flow(program, (f) => own(f) && !NOT_GAME.test(f.fileName.slice(src.length + 1)), SAVE_ROOTS);
  const ck = program.getTypeChecker();
  const res: Scan = { units: [], reserved: [...flow.compared].sort(), skipped: {}, out: [] };
  for (const f of program.getSourceFiles().filter(own)) {
    const file = relative(src, f.fileName).replace(/\\/g, '/').replace(/\.ts$/, '');
    const seen = new Map<string, number>();
    const visit = (n: ts.Node): void => {
      const plain = ts.isStringLiteralLike(n);
      if ((plain && HANGUL.test(n.text)) || (ts.isTemplateExpression(n) && [n.head.text, ...n.templateSpans.map((s) => s.literal.text)].some((t) => HANGUL.test(t)))) {
        const p = n.parent;
        const holes = plain ? [] : holesOf(ck, n);
        const base = plain ? n.text : n.head.text + n.templateSpans.map((s, i) => holes[i]!.name + s.literal.text).join('');
        // 순번은 뺀 글까지 세어, 고르는 규칙이 바뀌어도 이름표가 안 밀린다
        const nth = (seen.get(base) ?? 0) + 1;
        seen.set(base, nth);
        let why = '';
        let at: string | undefined;
        if (NOT_SCREEN.test(file)) why = '툴·테스트 화면';
        else if (ts.isLiteralTypeNode(p) || ts.isImportDeclaration(p) || ts.isExportDeclaration(p)) why = '형식';
        else if ((ts.isPropertyAssignment(p) || ts.isPropertySignature(p) || ts.isMethodDeclaration(p)) && p.name === n) why = '열쇠';
        else if (ts.isTaggedTemplateExpression(p)) why = '모름: 꼬리표 글';
        else if (flow.compared.has(base)) why = '비교';
        else {
          const ends = flow.ends(n as ts.Expression);
          const stop = ends.find((e) => e.kind === 'bad') ?? ends.find((e) => e.kind === 'unknown');
          if (stop) why = stop.kind === 'bad' ? stop.why : `모름: ${stop.why}`;
          if (stop?.at) {
            const g = stop.at.getSourceFile();
            at = `${relative(src, g.fileName)}:${g.getLineAndCharacterOfPosition(stop.at.getStart()).line + 1}`;
          }
          if (!ends.length) why = '모름: 화면까지 못 따라감';
        }
        if (why) {
          res.out.push({ file, line: f.getLineAndCharacterOfPosition(n.getStart()).line + 1, text: base, why, at });
          const k = why.startsWith('모름') ? '모름' : why;
          res.skipped[k] = (res.skipped[k] ?? 0) + 1;
        } else res.units.push({ path: textPath(file, base, nth), base, nth, holes, file, start: n.getStart(), end: n.end, exprs: plain ? [] : n.templateSpans.map((s) => [s.expression.getStart(), s.expression.end]) });
      }
      ts.forEachChild(n, visit);
    };
    visit(f);
  }
  return res;
}

let memo: { key: string; scan: Scan } | null = null;
/** 저장소 전체 */
export function scanRepo(root = process.cwd()): Scan {
  const here = `${root}/scripts/patch/uiText`;
  const files = sources(`${root}/src`);
  const h = createHash('sha1').update(ts.version);
  for (const f of [...sources(here), `${root}/src/config/patch/uiTextCore.ts`, ...files]) h.update(f.slice(root.length)).update('\0').update(readFileSync(f)).update('\0');
  const key = h.digest('hex');
  if (memo?.key === key) return memo.scan;
  const cache = `${root}/node_modules/.cache/bha-ui-text.json`;
  try {
    if (existsSync(cache)) {
      const c = JSON.parse(readFileSync(cache, 'utf8')) as { key: string; scan: Scan };
      if (c.key === key) return (memo = c).scan;
    }
  } catch {
    /* 깨진 저장본은 다시 센다 */
  }
  const scan = scanFiles(files, root);
  memo = { key, scan };
  try {
    mkdirSync(dirname(cache), { recursive: true });
    writeFileSync(cache, JSON.stringify(memo));
  } catch {
    /* 저장 못 해도 결과는 같다 */
  }
  return scan;
}
