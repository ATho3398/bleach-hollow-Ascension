// 화면 글을 패치에 태우는 빌드 플러그인 (C.979, GDD 17-5). 코드 파일은 손대지 않고, 빌드할 때 글이 적힌 자리만 바꾼다.
//   bake  게임 빌드: patch.json 에 고친 글이 있는 자리만 새 글로 굽는다. 고친 글이 없으면 스캔도 변환도 없다 — 결과물이 지금과 글자 하나까지 같다
//   live  해보기용 게임(try.html): 모든 글 자리를 bt(이름표, 자리표, 값) 으로 감싸 이 브라우저의 편집본을 읽는다 — '글 고치기'도 이것으로 원래 글을 찾는다
//   list  툴: 고칠 수 있는 글 목록(virtual:bha-ui-texts)만
import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { parsePatch, PATCH_PATH, type PatchValues } from '../../../src/config/patch/core';
import { cutText, isTextPath } from '../../../src/config/patch/uiTextCore';
import { scanRepo, type Scan, type Unit } from './scan';

export type Mode = 'bake' | 'live' | 'list' | 'mark';
const LIST = 'virtual:bha-ui-texts';
const RUNTIME = '/src/config/patch/uiText.ts';
const PICK = '/src/ui/textPick.ts';

const inTemplate = (s: string): string => s.replace(/[\\`]|\$\{/g, '\\$&').replace(/\r/g, '\\r');

/** 파일 하나 바꾸기. units = 그 파일의 글들 */
export function rewrite(code: string, units: readonly Unit[], mode: Exclude<Mode, 'list'>, values: PatchValues): string {
  const used = units.filter((u) => mode !== 'bake' || typeof values[u.path]?.v === 'string').sort((a, b) => a.start - b.start || b.end - a.end);
  /** [from, to) 를 옮겨 적되 그 안의 글은 바꿔 적는다 (끼운 식 안에 또 글이 있을 수 있다) */
  const copy = (from: number, to: number, list: readonly Unit[]): string => {
    let out = '';
    let at = from;
    for (const u of list) {
      if (u.start < at || u.end > to) continue;
      out += code.slice(at, u.start) + one(u, list.filter((x) => x !== u && x.start >= u.start && x.end <= u.end));
      at = u.end;
    }
    return out + code.slice(at, to);
  };
  const one = (u: Unit, inner: readonly Unit[]): string => {
    const exprs = u.exprs.map(([a, b]) => copy(a, b, inner.filter((x) => x.start >= a && x.end <= b)));
    if (mode === 'live') return `__bt(${JSON.stringify(u.path)}${exprs.length ? `, ${JSON.stringify(u.holes.map((h) => h.name))}, [${exprs.map((e) => `(${e})`).join(', ')}]` : ''})`;
    const v = mode === 'mark' ? `${u.base}※` : (values[u.path]!.v as string);
    if (!exprs.length) return JSON.stringify(v);
    const cut = cutText(v, u.holes.map((h) => h.name));
    if (!cut) return copyRaw(u, inner); // 자리표가 안 맞는 글은 원래대로 (CI 검사가 미리 막는다)
    // 순서를 옮겼으면 식은 원래 순서로 먼저 셈한다
    const moved = cut.order.some((x, i) => x !== i);
    const body = `\`${cut.lits.map((l, i) => inTemplate(l) + (i < cut.order.length ? `\${${moved ? `$${cut.order[i]}` : exprs[cut.order[i]!]}}` : '')).join('')}\``;
    return moved ? `((${exprs.map((_, i) => `$${i}`).join(', ')}) => ${body})(${exprs.map((e) => `(${e})`).join(', ')})` : body;
  };
  const copyRaw = (u: Unit, inner: readonly Unit[]): string => copy(u.start, u.end, inner);
  const out = copy(0, code.length, used);
  return mode === 'live' && used.length ? `import { bt as __bt } from '${RUNTIME}';\n${out}` : out;
}

const byFile = (scan: Scan): Map<string, Unit[]> => {
  const m = new Map<string, Unit[]>();
  for (const u of scan.units) (m.get(u.file) ?? m.set(u.file, []).get(u.file)!).push(u);
  return m;
};

export function uiTextPlugin(mode: Mode | null): Plugin {
  let units: Map<string, Unit[]> | null = null;
  let values: PatchValues = {};
  const root = process.cwd().replace(/\\/g, '/');
  return {
    name: 'bha-ui-text',
    enforce: 'pre',
    buildStart() {
      values = mode === 'bake' ? parsePatch(readFileSync(PATCH_PATH, 'utf8')).values : {};
      units = !mode || mode === 'list' || (mode === 'bake' && !Object.keys(values).some(isTextPath)) ? null : byFile(scanRepo());
    },
    resolveId: (id) => (id === LIST ? `\0${LIST}` : undefined),
    load(id) {
      if (id !== `\0${LIST}`) return undefined;
      const s = scanRepo();
      // 파일마다 [원래 글, 순번] — 이름표는 툴이 다시 만든다
      const files: Record<string, [string, number][]> = {};
      for (const u of s.units) (files[u.file] ??= []).push([u.base, u.nth]);
      return `export default JSON.parse(${JSON.stringify(JSON.stringify({ files, reserved: s.reserved }))})`;
    },
    transform(code, id) {
      if (!units || !mode || mode === 'list' || !id.startsWith(`${root}/src/`) || !id.endsWith('.ts')) return undefined;
      const file = id.slice(root.length + 5, -3);
      const list = units.get(file);
      const pick = mode === 'live' && file === 'main' ? `\nimport '${PICK}';\n` : ''; // 해보기 게임에만 '글 고치기'
      if (!list && !pick) return undefined;
      const out = (list ? rewrite(code, list, mode, values) : code) + pick;
      return out === code ? undefined : { code: out, map: null };
    },
  };
}
