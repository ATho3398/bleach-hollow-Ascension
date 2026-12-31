// 바뀐 것 목록 (C.976 · C.978): 아직 게임에 없는 수치·배치·그림을 한 줄씩. 누르면 그 탭으로 가고, 줄마다 버릴 수 있다.
import { fxListOf, isFxList, sameValue, type PatchEntry } from '../../config/patch/core';
import { isTextPath } from '../../config/patch/uiTextCore';
import { FACTIONS } from '../../data/factions';
import { button, el } from '../../ui/bha/dom';
import { layoutErrors } from '../../ui/bha/layoutFile';
import type { ToolCtx } from '../ctx';
import { fieldsOf, type Field, type Item } from '../values/catalog';
import { fxDiffText, fxListText } from '../values/fxCatalog';
import { checkDoc } from '../values/rules';
import { issueLine } from '../values/view';

export const say = (e: PatchEntry['v'] | undefined): string => (e === undefined ? '' : typeof e === 'number' ? e.toLocaleString('ko-KR', { maximumFractionDigits: 6 }) : typeof e === 'boolean' ? (e ? '켜짐' : '꺼짐') : isFxList(e) ? fxListText(e) : e.length > 40 ? `${e.slice(0, 40)}…` : e);

/** 경로 → 물건·칸 이름 */
export function whereIs(ctx: Pick<ToolCtx, 'catalog'>, path: string): { item: Item; field: Field } | null {
  path = fxListOf(path) ?? path; // 옵션 안의 옛 칸 줄도 그 물건의 '옵션'
  for (const it of ctx.catalog.items) if (it.leaves.some((l) => l.path === path)) {
    const field = fieldsOf(it).find((f) => f.paths.includes(path));
    if (field) return { item: it, field };
  }
  return null;
}
/** 이력에 남는 한 줄: '왕건 고유 효과 등 3개 조정' (more = 배치·그림에서 바뀐 물건 이름들) */
export function commitLine(ctx: Pick<ToolCtx, 'catalog'>, paths: readonly string[], more: readonly string[] = []): string {
  const names = [...new Set([...paths.map((p) => whereIs(ctx, p)?.item.name).filter((x): x is string => !!x), ...more])];
  return `patch(툴): ${names[0] ? `${names.slice(0, 2).join(', ')}${names.length > 2 ? ' 등' : ''} ` : ''}${paths.length + more.length}개 조정`;
}

/** 그리고, 올려도 되면 true */
export function drawChanges(changes: HTMLElement, ctx: ToolCtx, draw: () => void): boolean {
  const { draft, layout, art, catalog } = ctx;
  const diff = draft.diff();
  const issues = checkDoc(draft.mine, catalog);
  const spotBad = layoutErrors(layout.mine, FACTIONS);
  const list = el('ul', 'bha-pt-changes');
  const seen = new Set<Field['leaf']['path']>();
  for (const d of diff) {
    if (seen.has(d.path)) continue;
    const at = whereIs(ctx, d.path);
    // 화면 글을 '모두 바꾸기'로 고친 것은 한 줄로
    const paths = at?.item.screens ? diff.filter((x) => at.item.leaves.some((l) => l.path === x.path) && sameValue(x.to?.v, d.to?.v) && sameValue(x.from?.v, d.from?.v)).map((x) => x.path) : at?.field.paths ?? [d.path];
    for (const p of paths) seen.add(p);
    const base = at?.field.leaf.base ?? d.to?.base ?? d.from?.base;
    const li = el('li', 'bha-pt-change');
    const name = at ? `${at.item.name} — ${at.item.screens ? `화면 글${paths.length > 1 ? ` ${paths.length}곳` : ''}` : [at.field.head, at.field.name].filter(Boolean).join(' · ')}` : isTextPath(d.path) ? `코드에서 없어진 글 '${say(d.to?.base ?? d.from?.base)}'` : '게임에서 없어진 칸';
    const a = button({ label: name, variant: 'ghost', size: 'small', onClick: () => at && ctx.go('values', at.item.id) });
    li.append(a, el('span', 'bha-pt-vals', isFxList(base) ? `${fxDiffText((d.from?.v ?? base) as typeof base, (d.to?.v ?? base) as typeof base)}${d.to ? '' : ' (원래대로)'}` : `${say(d.from?.v ?? base)} → ${say(d.to?.v ?? base)}${d.to ? '' : ' (기본값)'}`));
    if (at) {
      // 게임에 지금 들어가 있는 값으로 (툴로 예전에 고친 값이면 그 값)
      li.append(button({ label: '버리기', size: 'small', onClick: () => { draft.discard(paths); draw(); } }));
    } else li.append(button({ label: '줄 지우기', size: 'small', onClick: () => { draft.revert([d.path]); draw(); } }));
    list.append(li);
  }
  const line = (name: string, what: string, tab: string, item: string, drop: () => void): void => {
    const li = el('li', 'bha-pt-change');
    li.append(button({ label: name, variant: 'ghost', size: 'small', onClick: () => ctx.go(tab, item) }), el('span', 'bha-pt-vals', what), button({ label: '버리기', size: 'small', onClick: () => { drop(); draw(); } }));
    list.append(li);
  };
  const spots = layout.changes();
  for (const s of spots) line(`UI 배치 · ${s.name}`, s.what, 'layout', s.scene, () => layout.revert(s.paths));
  for (const p of art.list) line(`그림 · ${p.name}`, [p.bytes ? '새 그림' : '', p.remove ? '그림 지움' : '', p.place !== undefined ? '크기·위치' : ''].filter(Boolean).join('·'), 'art', p.id, () => art.drop(p.stem));
  const total = ctx.pending();
  changes.replaceChildren(el('h2', 'bha-pt-h2', total ? `아직 게임에 없는 변경 ${total}개` : '아직 게임에 없는 변경이 없습니다'));
  if (layout.legacy) changes.append(el('p', 'bha-pt-note', '예전 배치 도구에서 하던 편집을 이어받았습니다. 게임에 넣고 싶지 않은 줄은 [버리기]를 눌러 주세요.'));
  if (total) changes.append(list);
  const gone = Object.keys(draft.mine.values).filter((p) => !catalog.byPath.has(p) && !seen.has(p));
  if (gone.length) changes.append(el('p', 'bha-pt-note', `게임에서 없어진 칸을 고친 줄이 ${gone.length}개 있습니다.`), button({ label: '없어진 줄 지우기', size: 'small', onClick: () => { draft.revert(gone); draw(); } }));
  const moved = draft.moved();
  if (moved.length) {
    const m = el('div', 'bha-pt-moved');
    m.append(el('p', '', `툴에서 고친 뒤 게임의 원래 값이 바뀐 칸이 ${moved.length}개 있습니다. 지금은 툴에서 정한 값이 그대로 쓰입니다.`));
    for (const x of moved.slice(0, 12)) {
      const at = whereIs(ctx, x.path);
      m.append(el('p', 'bha-pt-note', `${at ? `${at.item.name} · ${at.field.name}` : '칸'}: 원래 ${say(x.was)} → ${say(x.base)}, 툴 값 ${say(draft.mine.values[x.path]?.v)}`));
    }
    const r = el('div', 'bha-pt-row');
    r.append(button({ label: '툴 값 유지', size: 'small', onClick: () => { draft.acceptBase(moved.map((x) => x.path)); draw(); } }), button({ label: '새 원래 값 쓰기', size: 'small', onClick: () => { draft.revert(moved.map((x) => x.path)); draw(); } }));
    m.append(r);
    changes.append(m);
  }
  const lines = new Map(issues.map((i) => {
    const at = i.path ? whereIs(ctx, i.path) : null;
    const text = `${at ? `${at.item.name} · ${at.field.name}: ` : ''}${i.text}`;
    return [text, { ...i, text }] as const;
  }));
  changes.append(...[...lines.values()].slice(0, 20).map(issueLine));
  changes.append(...spotBad.slice(0, 10).map((text) => issueLine({ path: '', level: 'block', text })));
  const r = el('div', 'bha-pt-row');
  if (total) r.append(button({ label: '이번 변경 버리기', size: 'small', onClick: () => void ctx.ask('이번 변경을 버릴까요?', '지금 게임에 들어가 있는 상태로 돌아갑니다.', '버리기').then((y) => { if (y) { draft.load(draft.start); layout.discard(); for (const p of art.list) art.drop(p.stem); ctx.undo.clear(); draw(); } }) }));
  const all = Object.keys(draft.mine.values).length;
  if (all) r.append(button({ label: `수치·문구 전부 기본값으로 (${all}칸)`, size: 'small', onClick: () => void ctx.ask('전부 기본값으로 되돌릴까요?', '툴에서 지금까지 고친 수치·문구를 모두 뺍니다. 반영하기 전에는 게임이 바뀌지 않습니다.', '되돌리기').then((y) => { if (y) { draft.revertAll(); draw(); } }) }));
  if (r.childElementCount) changes.append(r);
  return total > 0 && !spotBad.length && !issues.some((i) => i.level === 'block');
}
