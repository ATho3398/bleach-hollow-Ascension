// 각인 화면 (GDD 9-1·9-3): 가방 장비 탭과 같은 틀(bha/wear.ts) — 가운데 = 무기 그림, 왼쪽 = 강화만 되는 부위 3칸, 오른쪽 = 각인 착용 3칸,
//  오른쪽 반 = 가진 각인석 바둑판, 카드 = 상세 창(착용·교체·해제·강화·비교). 끌어다 놓기도 장비와 같다.
// 종족 무관 — 이름·그림은 종족 설정, 계산은 engine/weapon.ts, 기록은 src/weapon.ts.
import { mainShareNote } from '../blockShares';
import { getFaction } from '../data/factions';
import { GEAR_GRADES } from '../data/gear';
import { combatEvolutionOf } from '../engine/evolution';
import type { FactionConfig } from '../engine/faction';
import { ENGRAVE_EFFECTS, ENGRAVE_PLUS_MAX, engraveId, engravePlusCost, engravePlusNext, engraveValue, parseEngraveId, WEAPON_PARTS, type EngraveEffect, type WeaponPart } from '../engine/weapon';
import type { SaveData } from '../game';
import { engravePowerProbe, type EngravePowerProbe } from '../gearPower';
import { numText } from '../numText';
import { enhanceEngrave, engraveEffectText, engraveGradeName, engraveOrder, setEngrave, withWeapon } from '../weapon';
import { artIcon, artSrc } from './bha/artIcon';
import { openCompare, powerMark, type CompareRow, type CompareSide } from './bha/compareBox';
import { currencyChip } from './bha/corner';
import { costBody, goldCard } from './bha/costCards';
import { button, h, icon, seg } from './bha/dom';
import { itemArtKey } from './bha/itemArt';
import { fitArt, iconArt, itemDialog } from './bha/itemUi';
import { lazyGrid } from './bha/lazyGrid';
import { openWearPage, sortButton, wearCard, wearCol, wearDrag, wearFigure, wearFoot, wearItemActions, wearKeys, wearLeft, wearRestore, wearRight, wearSlot, wearTarget, wearVersus, type WearSort } from './bha/wear';
import { openEngraveFuse } from './engraveView';
import { formLookOf, katanaLayers, lookMainArtKey, metaOf, partArtKey, weaponPartName } from './weaponView';

/** 각인석 그림: 효과 그림이 있으면 그 그림, 없으면 보석 아이콘 (등급은 칸·카드 테두리) */
function stoneArt(id: string): HTMLElement {
  const src = artSrc(itemArtKey(id) ?? '');
  const a = src ? fitArt(src) : iconArt('i-rare');
  if (!src) a.classList.add('bha-itemart--fiticon');
  a.classList.add('bha-itemart--gear', `is-grade-${parseEngraveId(id)!.grade}`);
  return a;
}
/** 효과 이름만 ('힘' · '메인 블록 확률') */
const effectName = (e: EngraveEffect, factionId: string): string => engraveEffectText(engraveId(e, 'normal'), factionId).replace(/ \+[\d.]+%?p?$/, '');
const plusText = (id: string): string | undefined => { const p = parseEngraveId(id)!.plus; return p > 0 ? `+${p}` : undefined; };
const slotKey = (i: number): string => `engrave${i}`;
const slotIndex = (s: string): number => Number(s.slice('engrave'.length));

/** 가운데 무기: 메인 칼 그림을 세워서(손잡이 아래 · 칼끝 위) 원본 배율 그대로 */
function weaponStand(faction: FactionConfig, save: SaveData): HTMLElement {
  const box = h('span', 'bha-eqfigure__art');
  const look = formLookOf(save);
  const key = lookMainArtKey(faction, combatEvolutionOf(save.evolution).formId, look);
  const src = key ? artSrc(key) : null;
  if (!key || !src) {
    box.append(icon('i-rare'));
    return box;
  }
  const m = metaOf(key);
  const sword = h('span', 'bha-wearsword');
  sword.style.width = `${m.w}px`;
  sword.style.height = `${m.h}px`;
  sword.append(...katanaLayers(key, src, m, look));
  box.append(sword);
  return box;
}

export interface EngraveWearHost {
  /** 바꾼 뒤 저장 + 뒤 화면 다시 그리기 */
  changed: () => void;
  /** 고를 수 있는 무기들 (초월자 = 둘) · 지금 무기 · 바꾸면 */
  keys: readonly string[];
  key: string;
  onKey: (key: string) => void;
  /** 고정 칸(부위)을 누르면 그 부위 강화 창 */
  onPart: (p: WeaponPart) => void;
  /** [각인 강화] — 가방 소모품 '각인' 칸의 강화 창으로 (C.796) */
  onEnhance?: () => void;
}

export function openEngraveWear(root: SaveData, hd: EngraveWearHost): void {
  const ui: { tab: EngraveEffect | 'all'; sort: WearSort; slot: string | null; focus: string | null } = { tab: 'all', sort: 'grade', slot: null, focus: null };
  let key = hd.key;
  let faction = getFaction(key);
  let save = hd.keys.length > 1 ? withWeapon(root, key) : root;
  const locked = root.activeExpedition != null ? '모험 중에는 바꿀 수 없습니다' : null;
  const title = weaponPartName(faction, 'engrave');
  /** 지금 그림의 상세 창 열기 (강화 뒤 다시 열 때 옛 그림의 셈을 쓰지 않게) */
  let reopen: (at: string) => void = () => {};
  const nameOf = (id: string): string => engraveEffectText(id, faction.id);
  const nameWithPlus = (id: string): string => `${nameOf(id)}${plusText(id) ? ` (${plusText(id)})` : ''}`;
  /** 칸·카드·탭 이름: 좁은 칸에 두 줄 안으로 ('메인 블록 확률 +2%p' → '메인 블록 +2%p') */
  const short = (text: string): string => text.replace('메인 블록 확률', '메인 블록');

  const page = openWearPage({
    id: 'engrave', title,
    aside: () => hd.keys.length < 2 ? [] : [seg(hd.keys.map((k) => ({ id: k, label: getFaction(k).name })), key, (k) => {
      key = k;
      faction = getFaction(k);
      save = withWeapon(root, k);
      ui.slot = null;
      hd.onKey(k);
      page.draw();
      page.app.querySelector<HTMLElement>('.bha-lcdpage__aside [aria-selected="true"]')?.focus({ preventScroll: true });
    }, { small: true })],
    chips: () => {
      const stones = h('span', 'bha-chip');
      stones.setAttribute('aria-label', `${faction.refineStoneName} ${numText(root.shared.refineStones)}`);
      stones.append(icon('v2-refine'), h('b', 'bha-num', numText(root.shared.refineStones)));
      return [currencyChip('trade', root.shared.tradeCoins), stones];
    },
    build: (pg, signal) => {
      const w = save.weapon;
      // 착용할 칸은 늘 하나 골라져 있다 (처음 = 빈 칸 → 첫 칸)
      const picked = ui.slot = wearTarget([ui.slot], w.engraves.map((_, i) => slotKey(i)), (s) => w.engraves[slotIndex(s)] === null);
      const slotName = (s: string): string => `각인 ${slotIndex(s) + 1}`;
      const redraw = (focus: string | null): void => { ui.focus = focus; pg.draw(); };
      const changed = (focus: string): void => { hd.changed(); redraw(focus); };
      const wear = (slot: string, id: string | null): void => {
        if (!setEngrave(save, slotIndex(slot), id)) return;
        ui.slot = slot;
        changed(`slot:${slot}`);
      };
      let probeMemo: EngravePowerProbe | null = null;
      const probe = (): EngravePowerProbe => (probeMemo ??= engravePowerProbe(save));
      /** 고른 칸에 착용했을 때 전투력 변화 */
      const powerChange = (id: string): number => probe().at(id, slotIndex(picked)) - probe().now;

      // ── 상세 창 ── at = 'slot:0'(착용 중) · 'bag:<id>'
      const openStone = (at: string, instant = false): void => {
        const worn = at.startsWith('slot:') ? Number(at.slice(5)) : null;
        const id = worn !== null ? w.engraves[worn] : at.slice(4);
        if (!id) return;
        const p = parseEngraveId(id)!;
        const cost = engravePlusCost(id), next = engravePlusNext(id);
        const cur = w.engraves[slotIndex(picked)] ?? null;
        const same = cur === id ? '고른 칸에 같은 각인석을 착용 중입니다' : null;
        const lines = [
          `${engraveGradeName(id)} · 강화 +${p.plus}/${ENGRAVE_PLUS_MAX} · ${worn !== null ? `${worn + 1}번 착용 중` : `보유 ${root.shared.engraves[id] ?? 0}개`}`,
          ...(p.effect === 'blockShare' ? [mainShareNote(save)] : []),
          next ? `강화 +${p.plus + 1}: ${nameOf(next)}` : '최대 강화',
        ];
        const stop = !cost ? '더 강화할 수 없습니다' : worn !== null && locked ? '모험 중에는 착용한 각인석을 강화할 수 없습니다' : root.shared.tradeCoins < cost.gold ? '골드 모자람' : root.shared.refineStones < cost.stones ? `${faction.refineStoneName} 모자람` : null;
        let close: () => void = () => {};
        const actions = wearItemActions({
          worn: worn !== null, full: cur !== null, why: locked ?? (worn === null ? same : null), compareWhy: same, close: () => close(),
          onWear: () => wear(picked, id), onTakeOff: () => wear(slotKey(worn!), null), onCompare: () => openStoneCompare(id, () => close()),
        });
        actions.push({
          key: 'engrave-plus', label: () => (cost ? `강화 +${p.plus + 1}` : '최대 강화'), variant: 'primary', disabled: stop !== null, note: stop ?? undefined,
          onClick: () => {
            const r = enhanceEngrave(save, worn !== null ? { from: 'slot', slot: worn } : { from: 'bag', id });
            if (!r.ok) return;
            const to = worn !== null ? at : `bag:${r.stone}`;
            close();
            changed(`item:${to}`);
            reopen(to); // 이어서 강화
          },
        });
        close = itemDialog({
          heading: title, id: 'engrave-stone', name: nameWithPlus(id), desc: lines.join('\n'), art: stoneArt(id), instant, actions,
          ...(worn === null ? { extra: wearVersus(slotName(picked), cur && nameWithPlus(cur), [{ label: '전투력', mark: powerMark(powerChange(id)) }]) } : {}),
          ...(cost ? { content: costBody(lines, [{ key: 'refine', name: faction.refineStoneName, art: iconArt('v2-refine'), have: root.shared.refineStones, need: cost.stones }, goldCard(root.shared.tradeCoins, cost.gold)]) } : {}),
        });
      };
      reopen = (at) => openStone(at, true);
      const openStoneCompare = (id: string, done: () => void): void => {
        const slots = w.engraves.flatMap((x, i) => (x === id ? [] : [slotKey(i)]));
        const side = (x: string): CompareSide => ({ name: nameWithPlus(x), grade: parseEngraveId(x)!.grade, gradeName: engraveGradeName(x), art: stoneArt(x) });
        const curOf = (s: string): string | null => w.engraves[slotIndex(s)] ?? null;
        openCompare({
          heading: '각인석 비교', id: 'engrave-compare', nextTag: '보고 있는 각인석',
          slots: slots.map((s) => ({ id: s, name: slotName(s) })),
          slot: picked,
          next: () => side(id), cur: (s) => { const c = curOf(s); return c ? side(c) : undefined; },
          power: { now: probe().now, at: (s) => probe().at(id, slotIndex(s)) },
          rows: (s) => {
            const a = curOf(s);
            const valueOf = (x: string | null, e: EngraveEffect): number => (x && parseEngraveId(x)!.effect === e ? engraveValue(x) : 0);
            const effects = [...new Set([a, id].filter((x): x is string => x !== null).map((x) => parseEngraveId(x)!.effect))];
            return effects.map((e): CompareRow => {
              const [x, y] = [valueOf(a, e), valueOf(id, e)];
              const text = (v: number): string => (e === 'element' ? `${v}%` : e === 'blockShare' ? `${Math.round(v * 10000) / 100}%p` : numText(v));
              const d = Math.round((y - x) * 10000) / 10000;
              return { key: e, label: effectName(e, faction.id), cur: { main: x ? `+${text(x)}` : '0' }, next: { main: y ? `+${text(y)}` : '0' }, delta: d, change: text(Math.abs(d)) };
            });
          },
          why: locked, onWear: (s) => { done(); wear(s, id); },
        });
      };

      // ── 왼쪽: 고정 부위 3칸 · 무기 · 각인 3칸 ──
      const colL = wearCol(WEAPON_PARTS.map((p) => wearSlot({
        slot: p, label: weaponPartName(faction, p), name: weaponPartName(faction, p), icon: 'i-rare', art: artIcon(partArtKey(faction, p, combatEvolutionOf(save.evolution).formId), 'i-rare'), plus: `+${w.parts[p]}`, fixed: true,
        aria: `${weaponPartName(faction, p)} +${w.parts[p]} 강화`, onClick: () => { page.close(); hd.onPart(p); },
      })), '강화');
      const colR = wearCol(w.engraves.map((id, i) => wearSlot({
        slot: slotKey(i), label: `각인 ${i + 1}`, icon: 'i-rare', on: picked === slotKey(i),
        ...(id ? { name: short(nameOf(id)), art: stoneArt(id), grade: parseEngraveId(id)!.grade, plus: plusText(id) } : {}),
        aria: `각인 ${i + 1}: ${id ? `${nameOf(id)} (${engraveGradeName(id)})` : '비어 있음'}`,
        title: id ? nameOf(id) : '비어 있음 — 오른쪽에서 골라 착용',
        onClick: () => { ui.slot = slotKey(i); ui.tab = 'all'; redraw(`slot:${slotKey(i)}`); },
      })), '착용');
      const { left, doll } = wearLeft(colL, wearFigure(weaponStand(faction, save), locked ? [] : [h('b', '', faction.weaponName)]), colR, locked && '모험 중에는 각인을 바꿀 수 없습니다.');

      // ── 오른쪽: 분류 탭 · 바둑판 ──
      const wornList = w.engraves.flatMap((id, i) => (id ? [{ at: `slot:${i}`, id, n: 1, worn: i }] : []));
      const effectOf = (id: string): EngraveEffect => parseEngraveId(id)!.effect;
      const byKind = (a: string, b: string): number => ENGRAVE_EFFECTS.indexOf(effectOf(a)) - ENGRAVE_EFFECTS.indexOf(effectOf(b));
      const byGrade = (a: string, b: string): number => GEAR_GRADES.indexOf(parseEngraveId(b)!.grade) - GEAR_GRADES.indexOf(parseEngraveId(a)!.grade);
      const sorts: Record<WearSort, (a: string, b: string) => number> = {
        grade: engraveOrder, kind: (a, b) => byKind(a, b) || engraveOrder(a, b), plus: (a, b) => parseEngraveId(b)!.plus - parseEngraveId(a)!.plus || byGrade(a, b) || byKind(a, b),
      };
      const bag = Object.entries(root.shared.engraves).filter(([id, n]) => n > 0 && parseEngraveId(id)).map(([id, n]) => ({ at: `bag:${id}`, id, n, worn: null as number | null })).sort((a, b) => sorts[ui.sort](a.id, b.id));
      const all = [...wornList, ...bag];
      const countOf = (t: EngraveEffect | 'all'): number => all.reduce((a, e) => a + (t === 'all' || effectOf(e.id) === t ? e.n : 0), 0);
      const cards = all.filter((e) => ui.tab === 'all' || effectOf(e.id) === ui.tab).map((e) => ({ key: e.at, make: () => wearCard({
        id: e.at, name: short(nameOf(e.id)), art: stoneArt(e.id), grade: parseEngraveId(e.id)!.grade, drag: 'engrave',
        nums: [plusText(e.id), e.worn === null ? `×${e.n}` : undefined].filter((x): x is string => x !== undefined),
        badge: e.worn !== null ? `${e.worn + 1}번 착용` : undefined, state: e.worn !== null ? 'worn' : undefined,
        power: e.worn !== null ? 0 : powerChange(e.id), onClick: () => openStone(e.at),
      }) }));
      const lazy = lazyGrid(cards, ui.tab === 'all' ? '각인석이 없습니다. 강적·보스·우라하라에게서 얻습니다.' : '비어 있음');
      const { right, tabs } = wearRight([{ id: 'all', label: '전체', count: countOf('all') }, ...ENGRAVE_EFFECTS.map((e) => ({ id: e, label: short(effectName(e, faction.id)), count: countOf(e) }))], ui.tab, (id) => { ui.tab = id as EngraveEffect | 'all'; redraw(null); }, '각인석 분류', slotName(picked), lazy.grid, signal);

      // ── 아래 줄 ──
      const fuse = button({ label: '각인 합성', icon: 'i-swap', size: 'small', onClick: () => { openEngraveFuse(faction, root, () => { hd.changed(); pg.draw(); }); } });
      fuse.dataset.act = 'engrave-fuse-open';
      const up = hd.onEnhance ? button({ label: '각인 강화', icon: 'i-plus', size: 'small', variant: 'primary', onClick: () => { page.close(); hd.onEnhance!(); } }) : null;
      if (up) up.dataset.act = 'engrave-enhance';
      const foot = wearFoot({ text: `각인석 ${numText(countOf('all'))}`, aria: `각인석 ${countOf('all')}개` }, [sortButton(ui.sort, (s) => { ui.sort = s; redraw('act:sort'); }), fuse, ...(up ? [up] : [])]);

      wearDrag({
        page: pg.app, roots: [left, right], locked: locked !== null, slots: w.engraves.map((_, i) => slotKey(i)),
        worn: (s) => s.startsWith('engrave') && w.engraves[slotIndex(s)] !== null,
        onWear: (id, s) => { if (id.startsWith('bag:')) wear(s, id.slice(4)); }, onTakeOff: (s) => wear(s, null),
      });
      wearKeys({ scope: () => pg.app, doll, leftCount: WEAPON_PARTS.length, tabs, grid: lazy.grid, signal });
      return { left, right, foot, restore: () => { const k = ui.focus; ui.focus = null; wearRestore(k, { doll, foot, reveal: (id) => lazy.reveal(id) }); } };
    },
  });
}
