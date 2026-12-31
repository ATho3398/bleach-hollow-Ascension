// 값 검사 (C.976, GDD 17-5): 고친 값이 말이 되는지 그 자리에서 쉬운 말로. block = 게임이 망가질 값(반영 막음), warn = 알리고 허용.
// 기준은 늘 '원래 기본값의 모양'이다 — 원래 합이 100 이던 묶음, 원래 등급대로 오르던 값만 본다. 툴과 CI(scripts/patch/check.ts)가 같이 쓴다.
import type { PatchDoc, PatchValue } from '../../config/patch/core';
import { fxShadowed, isFxList, pathOf, splitPath } from '../../config/patch/core';
import { checkText, isTextPath } from '../../config/patch/uiTextCore';
import { GEAR_GRADES, GEAR_GRADE_NAMES } from '../../data/gear';
import { WANDERER_ITEMS } from '../../data/shop';
import { engraveSellPrice, gearSellPrice, listPrices, sellPriceOf } from '../../engine/sellPrice';
import { wandererAmount, wandererPrice } from '../../engine/wanderer';
import { BALANCE } from '../../config/balance';
import { uniqueFxErrors } from '../../data/uniqueFx';
import { fxText, fxWarnings } from './fxCatalog';
import type { Leaf } from './leaves';

export interface Issue { path: string | null; level: 'block' | 'warn'; text: string }

const EVERY = /^(every|everySeconds)$|(Seconds|Ms|Minutes|Hours|Every|Step|Size|Max|Laps|Floors)$|^(seconds|interval|cells|slots|max|size|max[A-Z]\w*)$/;
const COUNT = /^(count|n|hits|cells|slots|size|stockSize|deckSize|laps|floors|rounds|toWin|tries|perVisit|maxLevel|maxPlus|maxUp|maxChain|clearLaps|maxLaps|dailyMax|daily|entries|refill)$|(Count|Slots|Laps|Floors|Tiles|Tier|Level|Boxes)$/;
const PRICE = /price|cost|gold|jade/i;
const CHANCE = /chance|rate$/i;
const GROUP = /weight|chance|odds|grades?|table|tiers|pct|share|mix/i;

const holes = (s: string): string[] => (s.match(/\{[^{}]*\}/g) ?? []).sort();
const pct = (v: number): string => `${Math.round(v * 1000) / 10}%`;

/** 게임이 구별할 때 쓰는 글 (화면 글 목록과 함께 빌드가 찾아 준다) */
let reserved: ReadonlySet<string> = new Set();
export const setReserved = (list: readonly string[]): void => void (reserved = new Set(list));
/** 코드의 원래 글이 바뀌거나 없어져 안 쓰이는 줄 */
export const goneText = (path: string, v: PatchValue): string => `코드의 원래 글이 바뀌었거나 없어져 이 줄은 쓰이지 않습니다: '${splitPath(path)?.segs[0] ?? ''}' → '${v}'. 새 글을 찾아 다시 고치거나 이 줄을 지워 주세요.`;

/** 한 칸 */
export function checkValue(leaf: Leaf, v: PatchValue): Issue[] {
  const out: Issue[] = [];
  const add = (level: Issue['level'], text: string): void => void out.push({ path: leaf.path, level, text });
  const b = leaf.base;
  if (typeof v !== typeof b) return [{ path: leaf.path, level: 'block', text: typeof b === 'number' ? '숫자만 넣을 수 있습니다.' : '원래와 다른 종류의 값입니다.' }];
  if (isFxList(b) || isFxList(v)) {
    if (!isFxList(b) || !isFxList(v)) return [{ path: leaf.path, level: 'block', text: '원래와 다른 종류의 값입니다.' }];
    v.forEach((f, i) => {
      if (uniqueFxErrors(f).length) add('block', `옵션 ${i + 1}번 줄은 쓸 수 없는 값입니다. 수치를 고치거나 빼 주세요.`);
      else for (const t of fxWarnings(f)) add('warn', `${fxText(f)}: ${t}`);
    });
    return out;
  }
  if (isTextPath(leaf.path)) return checkText(String(b), String(v), reserved).map((i) => ({ ...i, path: leaf.path }));
  if (typeof v === 'string' && typeof b === 'string') {
    if (!v.trim() && b.trim()) add('warn', '글이 비었습니다. 게임에 빈칸으로 나옵니다.');
    const want = holes(b);
    const now = holes(v);
    const lost = [...new Set(want)].filter((x) => !now.includes(x));
    const odd = [...new Set(now)].filter((x) => !want.includes(x));
    if (lost.length) add('warn', `${lost.join(' ')} 자리가 빠졌습니다. 게임이 숫자·이름을 채워 넣는 자리라 그 값이 안 보이게 됩니다.`);
    if (odd.length) add('warn', `${odd.join(' ')} 은(는) 원래 없던 자리라 글자 그대로 보일 수 있습니다.`);
    if (v.length > 12 && v.length > b.length * 2) add('warn', '원래보다 두 배 넘게 깁니다. 칸에서 잘릴 수 있습니다.');
    return out;
  }
  if (typeof v !== 'number' || typeof b !== 'number') return out;
  if (!Number.isFinite(v)) return [{ path: leaf.path, level: 'block', text: '숫자만 넣을 수 있습니다.' }];
  const isPrice = leaf.segs.some((s) => PRICE.test(s));
  if (v < 0 && b >= 0) add('block', '0보다 작은 값은 넣을 수 없습니다.');
  else if (v === 0 && b > 0 && EVERY.test(leaf.key)) add('block', '0이면 게임이 멈출 수 있습니다. 0보다 큰 값을 넣어 주세요.');
  else if (Number.isInteger(b) && !Number.isInteger(v) && COUNT.test(leaf.key)) add('block', '개수라서 소수는 쓸 수 없습니다. 1, 2, 3처럼 넣어 주세요.');
  else if (Number.isInteger(b) && b >= 10 && !Number.isInteger(v) && isPrice) add('block', '가격은 소수로 쓸 수 없습니다.');
  else if (v === 0 && b > 0 && isPrice && /price/i.test(leaf.segs.join('/'))) add('warn', '가격이 0이라 공짜가 됩니다.');
  else if (b > 0 && b <= 1 && v > 1 && CHANCE.test(leaf.key)) add('warn', `확률이 ${pct(v)}입니다. 1이 100%입니다${v <= 100 ? ` — ${v}%라면 ${Math.round(v * 1000) / 100000}(을)를 넣으세요` : ''}.`);
  else if (b > 0 && v >= b * 100) add('warn', `원래 값의 ${Math.round(v / b).toLocaleString('ko-KR')}배입니다. 자릿수를 확인해 주세요.`);
  else if (b > 0 && v > 0 && v <= b / 100) add('warn', '원래 값의 100분의 1도 안 됩니다. 자릿수를 확인해 주세요.');
  return out;
}

export interface RuleData {
  leaves: readonly Leaf[];
  byPath: ReadonlyMap<string, Leaf>;
}
let groups: { of: RuleData; box: Map<string, Leaf[]> } | null = null;
/** 같은 상자 안 숫자 칸들 */
function siblings(d: RuleData, l: Leaf): Leaf[] {
  if (groups?.of.leaves !== d.leaves) {
    const box = new Map<string, Leaf[]>();
    for (const x of d.leaves) if (typeof x.base === 'number') {
      const k = pathOf(x.tree, x.segs.slice(0, -1));
      (box.get(k) ?? box.set(k, []).get(k)!).push(x);
    }
    groups = { of: d, box };
  }
  return groups!.box.get(pathOf(l.tree, l.segs.slice(0, -1))) ?? [];
}

const grow = (v: readonly number[]): 1 | -1 | 0 => (v.every((x, i) => !i || x > v[i - 1]!) ? 1 : v.every((x, i) => !i || x < v[i - 1]!) ? -1 : 0);

/** 문서 전체 (칸마다 + 묶음). d 의 base = 기본값. 값 나무에는 이미 doc 이 얹혀 있어야 사고팔기 검사가 맞다 */
export function checkDoc(doc: PatchDoc, d: RuleData): Issue[] {
  const out: Issue[] = [];
  const now = (l: Leaf): number => (doc.values[l.path]?.v ?? l.base) as number;
  const seen = new Set<string>();
  const once = (key: string, f: () => void): void => {
    if (seen.has(key)) return;
    seen.add(key);
    f();
  };
  for (const [path, e] of Object.entries(doc.values)) {
    const l = d.byPath.get(path);
    if (!l && isTextPath(path)) {
      out.push({ path, level: 'warn', text: goneText(path, e.v) }); // 막지 않는다 — 게임은 새 원래 글로 멀쩡히 돈다
      continue;
    }
    if (!l) {
      out.push({ path, level: 'block', text: '게임에서 없어졌거나 고칠 수 없는 칸입니다. 이 줄을 지워 주세요.' });
      continue;
    }
    if (fxShadowed(path, doc.values)) {
      out.push({ path, level: 'warn', text: '옵션 목록을 통째로 고친 줄이 따로 있어 이 줄은 쓰이지 않습니다.' });
      continue;
    }
    out.push(...checkValue(l, e.v));
    if (typeof l.base !== 'number' || typeof e.v !== 'number') continue;
    const sibs = siblings(d, l);
    const box = pathOf(l.tree, l.segs.slice(0, -1));
    // 확률·비중 합
    if (sibs.length > 1 && l.segs.slice(0, -1).some((s) => GROUP.test(s))) once(`sum|${box}`, () => {
      const total = (f: (x: Leaf) => number): number => sibs.reduce((a, x) => a + f(x), 0);
      const b = total((x) => x.base as number);
      const n = total(now);
      const full = Math.abs(b - 100) < 1e-6 ? 100 : Math.abs(b - 1) < 1e-6 ? 1 : 0;
      if (full && Math.abs(n - full) > 1e-6) out.push({ path, level: 'warn', text: `이 묶음의 합이 ${full === 1 ? pct(n) : `${Math.round(n * 100) / 100}%`}입니다. 합이 100%가 되게 다른 칸도 맞춰 주세요.` });
    });
    // 최소·최대 (둘짜리)
    if (sibs.length === 2 && l.segs.at(-1)!.match(/^[01]$/)) once(`pair|${box}`, () => {
      const [a, b] = sibs as [Leaf, Leaf];
      if ((a.base as number) <= (b.base as number) && now(a) > now(b)) out.push({ path, level: 'warn', text: '최소가 최대보다 큽니다.' });
    });
    // 등급 순서: 경로에 등급이 있으면 그 자리만 바꿔 네 등급을 견준다
    const gi = l.segs.findIndex((s) => (GEAR_GRADES as readonly string[]).includes(s));
    const isEngrave = l.tree === 'balance/items' && l.segs[0] === 'weapon' && l.segs[1] === 'engrave';
    if (gi >= 0 || isEngrave) {
      const at = isEngrave ? l.segs.length - 1 : gi;
      const row = GEAR_GRADES.map((g, i) => ({ g, leaf: d.byPath.get(pathOf(l.tree, l.segs.map((s, k) => (k === at ? (isEngrave ? String(i) : g) : s)))) })).filter((x): x is { g: (typeof GEAR_GRADES)[number]; leaf: Leaf } => typeof x.leaf?.base === 'number');
      if (row.length > 1) once(`grade|${row[0]!.leaf.path}`, () => orderIssue(row.map((x) => ({ name: GEAR_GRADE_NAMES[x.g], base: x.leaf.base as number, now: now(x.leaf) })), path));
    }
    const shop = /^(w-(?:gear|engrave)-)(\w+)$/.exec(l.segs[l.segs.length - 2] ?? '');
    if (shop && l.key === 'price') once(`shop|${shop[1]}`, () => {
      const ids = [['rare', '레어'], ['epic', '영웅'], ['legend', '전설']] as const;
      const row = ids.map(([g, name]) => ({ name, leaf: d.byPath.get(pathOf(l.tree, l.segs.map((s, k) => (k === l.segs.length - 2 ? `${shop[1]}${g}` : s)))) })).filter((x) => x.leaf);
      orderIssue(row.map((x) => ({ name: x.name, base: x.leaf!.base as number, now: now(x.leaf!) })), path);
    });
    // 이름으로 알아보는 장비
  }
  function orderIssue(row: { name: string; base: number; now: number }[], path: string): void {
    const was = grow(row.map((x) => x.base));
    if (row.length < 2 || !was || grow(row.map((x) => x.now)) === was) return;
    const i = row.findIndex((x, k) => k > 0 && (x.now - row[k - 1]!.now) * was <= 0);
    if (i > 0) out.push({ path, level: 'warn', text: `등급 순서가 뒤집혔습니다: ${row[i - 1]!.name} ${row[i - 1]!.now.toLocaleString('ko-KR')} · ${row[i]!.name} ${row[i]!.now.toLocaleString('ko-KR')}` });
  }
  if (Object.keys(doc.values).some((p) => PRICE.test(p) || /#sell\/|wanderer/.test(p))) out.push(...resale());
  return out;
}

/** 사서 되팔면 이득인 물건 (지금 값 나무 기준). 첫 방문 반값은 한 번뿐이라 넣지 않는다 */
export function resale(): Issue[] {
  const bad = new Set<string>();
  const P = BALANCE.provisional;
  const test = (name: string, buy: number, sell: number): void => void (buy > 0 && sell > buy && bad.add(`${name}: ${Math.round(buy).toLocaleString('ko-KR')}에 사서 ${sell.toLocaleString('ko-KR')}에 팔 수 있습니다`));
  const ids = new Set([...Object.keys(BALANCE.shop.goldPrices), ...Object.keys(P.nest.medicinePrices), ...Object.keys(P.battleItems), ...WANDERER_ITEMS.map((w) => (w.kind === 'food' ? `food-${w.food}` : w.item ?? w.id))]);
  for (const id of ids) {
    const list = listPrices(id);
    if (list.length) test('상점 물건', Math.min(...list), sellPriceOf(id));
  }
  test('노멀 장비', P.gear.shopPrice, gearSellPrice('normal'));
  for (const w of WANDERER_ITEMS) {
    const g = /^w-(gear|engrave)-(\w+)$/.exec(w.id);
    if (g) test(g[1] === 'gear' ? '장비' : '각인석', wandererPrice(w.id) / (g[1] === 'engrave' ? Math.max(1, wandererAmount(w.id)) : 1), g[1] === 'gear' ? gearSellPrice(g[2] === 'legend' ? 'legendary' : g[2]!) : engraveSellPrice(g[2] === 'legend' ? 'legendary' : g[2]!));
  }
  return [...bad].slice(0, 3).map((text) => ({ path: null, level: 'warn' as const, text: `사서 되팔면 이득입니다 — ${text}.` }));
}
