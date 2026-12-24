// C.979 (GDD 17-5): 화면 글 패치 — 코드의 글 찾기(비교·저장·오류 글 제외) · 굽기(빈 패치 = 그대로) · 자리표 · 조사 · 같은 글 여러 곳 · 원래 글이 바뀐 경우
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import ts from 'typescript';
import { checkText, cutText, holeDiff, textPath } from '../src/config/patch/uiTextCore';
import type { PatchValues } from '../src/config/patch/core';
import { fixParticles } from '../src/engine/josa';
import { addUiTexts, placeNames } from '../src/tools/values/uiTexts';
import { fieldsOf, matches, searchText, type Catalog } from '../src/tools/values/catalog';
import { checkDoc, setReserved } from '../src/tools/values/rules';
import { Draft } from '../src/tools/values/draft';
import { emptyPatch } from '../src/config/patch/core';
import { rewrite, uiTextPlugin } from '../scripts/patch/uiText/plugin';
import { scanFiles, type Scan } from '../scripts/patch/uiText/scan';

const SRC = `
export interface SaveData { name: string; memo?: string }
export interface Row { label: string; id: string; group?: string }
export const fix = (s: string): string => s.replace('이(가)', '이');
export function el(tag: string, cls = '', text = ''): HTMLElement { const e = document.createElement(tag); if (text) e.textContent = fix(text); return e; }
export const LOCK = '잠겨 있습니다';
export const lockOf = (n: number): string | null => (n > 3 ? LOCK : n > 1 ? '재료가 모자랍니다' : null);
export const rows: Row[] = [{ label: '공격', id: '가' }, { label: '방어', id: 'b' }];
export function draw(box: HTMLElement, n: number, name: string, save: SaveData): void {
  box.append(el('p', '', '열기'), el('p', '', '열기'));
  box.append(el('p', '', \`\${name}이(가) \${n}개 있습니다\`));
  box.append(el('p', '', \`\${n > 0 ? \`남은 \${n}번\` : '없음'} · 끝\`));
  const lock = lockOf(n);
  if (lock === LOCK) box.classList.add('x');
  if (lock) box.title = lock;
  for (const r of rows) { if (r.id === '가') continue; box.append(el('b', '', r.label)); }
  save.memo = '저장할 글';
  JSON.stringify(save);
  console.warn('기록 글');
  if (n < 0) throw new Error('오류 글');
  box.dataset.kind = '표식 글';
  const by = new Map<string, number>([['열쇠 글', 1]]);
  by.get('찾는 글');
  switch (name) { case '갈래 글': break; }
}
draw(document.body, 1, 'x', { name: 'y' });
`;
let dir = '';
let scan: Scan;
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'bha-ui-text-'));
  mkdirSync(join(dir, 'src/ui'), { recursive: true });
  writeFileSync(join(dir, 'src/ui/shopView.ts'), SRC);
  scan = scanFiles([join(dir, 'src/ui/shopView.ts')], dir);
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const bases = (): string[] => scan.units.map((u) => u.base);
const at = (base: string, nth = 1): string => textPath('ui/shopView', base, nth);
const bake = (values: PatchValues): string => rewrite(SRC, scan.units, 'bake', values);
const put = (base: string, v: string, nth = 1): PatchValues => ({ [at(base, nth)]: { v, base } });
/** 바꾼 코드를 돌려 화면에 나온 글들 */
function shown(code: string, n: number, name: string): string[] {
  const js = ts.transpileModule(code, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const made: { textContent: string }[] = [];
  const node = (): Record<string, unknown> => ({ textContent: '', dataset: {}, classList: { add: () => undefined }, append: () => undefined });
  const doc = { body: node(), createElement: () => { const e = node(); made.push(e as { textContent: string }); return e; } };
  const m = { exports: {} as { draw: (b: unknown, n: number, name: string, s: object) => void } };
  new Function('exports', 'module', 'document', 'console', js)(m.exports, m, doc, { warn: () => undefined });
  made.length = 0;
  m.exports.draw(doc.body, n, name, { name: '' });
  return made.map((e) => e.textContent);
}

describe('코드의 글 찾기', () => {
  it('화면에 그리는 글은 들어온다: 일반 · 섞인 글 · 안에 든 글 · 표를 거친 글 · 함수를 거친 글', () => {
    for (const t of ['열기', '{이름}이(가) {숫자}개 있습니다', '남은 {숫자}번', '없음', '{글} · 끝', '방어', '재료가 모자랍니다']) expect(bases()).toContain(t);
  });
  it('비교·저장·기록·오류·표식·열쇠·찾기에 쓰는 글은 빠진다', () => {
    for (const t of ['잠겨 있습니다', '가', '저장할 글', '기록 글', '오류 글', '표식 글', '열쇠 글', '찾는 글', '갈래 글']) expect(bases()).not.toContain(t);
    expect(scan.reserved).toEqual(expect.arrayContaining(['잠겨 있습니다', '가', '갈래 글']));
    expect(Object.keys(scan.skipped)).toEqual(expect.arrayContaining(['비교', '저장', '기록', '오류', '표식', '열쇠']));
  });
  it('같은 글이 여럿이면 순번, 줄이 밀려도 이름표가 같다', () => {
    expect(scan.units.filter((u) => u.base === '열기').map((u) => u.path)).toEqual([at('열기'), at('열기', 2)]);
    const f = join(dir, 'src/ui/shopView.ts');
    writeFileSync(f, `// 새 줄\n\nconst other = 1;\nvoid other;\n${SRC}`);
    expect(scanFiles([f], dir).units.map((u) => u.path)).toEqual(scan.units.map((u) => u.path));
    writeFileSync(f, SRC);
  });
});

describe('굽기', () => {
  it('빈 패치 = 코드 글자 하나까지 같다 · 플러그인도 손대지 않는다', () => {
    expect(bake({})).toBe(SRC);
    const p = uiTextPlugin(null) as unknown as { buildStart(): void; transform(c: string, id: string): unknown };
    p.buildStart();
    expect(p.transform(SRC, `${process.cwd()}/src/ui/shopView.ts`)).toBeUndefined();
  });
  it('일반 글 · 같은 글 중 한 곳만', () => {
    expect(shown(bake(put('열기', "열어 '보기' `$" + '{n}`')), 2, '검').slice(0, 2)).toEqual(["열어 '보기' `$" + '{n}`', '열기']);
    expect(shown(bake({ ...put('열기', '문'), ...put('열기', '창', 2) }), 2, '검').slice(0, 2)).toEqual(['문', '창']);
  });
  it('섞인 글: 자리표 순서를 옮겨도 값이 맞게 들어가고, 안에 든 글도 같이 바뀐다', () => {
    const v = { ...put('{이름}이(가) {숫자}개 있습니다', '{숫자}개의 {이름}'), ...put('남은 {숫자}번', '{숫자}번 더'), ...put('{글} · 끝', '끝: {글}') };
    const t = shown(bake(v), 3, '검');
    expect(t).toContain('3개의 검');
    expect(t).toContain('끝: 3번 더');
  });
  it('조사: 이(가) 를 남기면 앞 이름에 맞게 붙고, 하나만 적으면 알려 준다', () => {
    const out = shown(bake(put('{이름}이(가) {숫자}개 있습니다', '{이름}이(가) 모두 {숫자}개')), 3, '검');
    expect(out).toContain('검이 모두 3개');
    expect(fixParticles('사과이(가) 모두')).toBe('사과가 모두');
    expect(checkText('{이름}이(가) 있다', '{이름}이 있다').map((i) => i.level)).toEqual(['warn']);
  });
  it('자리표가 안 맞는 글은 원래대로 둔다 (게임이 깨지지 않게)', () => expect(bake(put('남은 {숫자}번', '남았다'))).toBe(SRC));
  it('해보기용: 모든 자리를 감싸도 화면은 같다', () => {
    const code = rewrite(SRC, scan.units, 'live', {}).replace(/^import .*\n/, "const cut = (p: string) => p.slice(p.indexOf('#') + 1).replace(/\\/\\d+$/, '').replace(/~1/g, '/');\nconst __bt = (p: string, h: string[] = [], a: unknown[] = []): string => h.reduce((s, x, i) => s.replace(x, String(a[i])), cut(p));\n");
    expect(shown(code, 3, '검')).toEqual(shown(SRC, 3, '검'));
    expect(code.match(/__bt\(/g)!.length).toBe(scan.units.length);
  });
});

describe('자리표·값 검사', () => {
  it('지움 · 없던 것 · 두 번 = 막음, 옮기기 = 됨', () => {
    const b = '{숫자1}/{숫자2} {이름}';
    expect(holeDiff(b, '{이름} {숫자2}/{숫자1}')).toEqual({ lost: [], odd: [], twice: [] });
    expect(checkText(b, '{이름} {숫자1}')[0]).toMatchObject({ level: 'block', text: expect.stringContaining('{숫자2}') });
    expect(checkText(b, `${b} {글}`)[0]!.level).toBe('block');
    expect(checkText(b, `${b} {이름}`)[0]!.level).toBe('block');
    expect(cutText('{이름} {숫자1}', ['{숫자1}', '{숫자2}', '{이름}'])).toBeNull();
  });
  it('빈 글 막음 · 게임이 구별에 쓰는 글 막음 · 길면 주의 · 그대로면 조용', () => {
    expect(checkText('확인', ' ')[0]!.level).toBe('block');
    expect(checkText('확인', '보유', new Set(['보유']))[0]!.level).toBe('block');
    expect(checkText('확인', '확인하고 다음으로')[0]).toMatchObject({ level: 'warn', text: expect.stringContaining('깁니다') });
    expect(checkText('확인', '좋아')).toEqual([]);
    expect(checkText('확인', '확인')).toEqual([]);
  });
});

describe('툴', () => {
  const make = (): Catalog => {
    const c: Catalog = { items: [], leaves: [], byPath: new Map() };
    addUiTexts(c, { files: { 'ui/shopView': [['열기', 1], ['열기', 2], ['{숫자}개 삼', 1]], 'ui/battle/hud': [['열기', 1]], 'ui/newScreen': [['새 글', 1]] }, reserved: [] });
    return c;
  };
  it('같은 글은 한 물건, 화면으로 묶고, 글로 찾는다. 새 파일은 그 밖의 화면', () => {
    const c = make();
    const open = c.items.find((i) => i.name === '열기')!;
    expect(open.screens).toEqual(['전투', '상점']);
    expect(placeNames(open)).toEqual(['상점 1번째 자리', '상점 2번째 자리', '전투']);
    expect(fieldsOf(open)).toHaveLength(3);
    expect(c.items.filter((i) => matches(searchText(i), '개 삼')).map((i) => i.name)).toEqual(['{숫자}개 삼']);
    expect(c.items.find((i) => i.name === '새 글')!.screens).toEqual(['그 밖의 화면']);
  });
  it('모두 바꾸기 · 한 곳만 · 되돌리기는 기존 편집본 그대로', () => {
    const c = make();
    const d = new Draft(c.byPath, emptyPatch(), null);
    const all = c.items.find((i) => i.name === '열기')!.leaves.map((l) => l.path);
    d.set(all, '펼치기');
    expect(d.diff()).toHaveLength(3);
    d.set([all[2]!], '열기');
    expect(d.diff().map((x) => x.path).sort()).toEqual(all.slice(0, 2).sort());
    d.revert(all);
    expect(d.diff()).toEqual([]);
  });
  it('원래 글이 코드에서 바뀌면 알려 주되 배포는 막지 않는다', () => {
    setReserved([]);
    const c = make();
    const gone = checkDoc({ format: 1, values: put('옛 글', '고친 글') }, c);
    expect(gone).toMatchObject([{ level: 'warn', text: expect.stringContaining("'옛 글' → '고친 글'") }]);
    expect(checkDoc({ format: 1, values: put('{숫자}개 삼', '삼') }, c)[0]!.level).toBe('block');
  });
});
