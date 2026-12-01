// 가방 '무기' 탭 (GDD 9-1 v6.297, C.595 — 사용자 2026-12-01 "무기 눌렀을 떄 관련 새 창 뜨는게 아니라, 장비 앞에 무기 탭 따로 만들어 …
// 손잡이, 코등이, 칼날, 각인 이렇게 4개로 나누고, 붕옥처럼 칼 이미지에 4개 칸 딱딱 띄우고, 그거 하나씩 눌러서 세부 사항 볼 수 있게").
// 붕옥 화면(hogyokuView)처럼: 왼쪽 = 가운데 무기 그림 + 그 위 부위 4칸(누르면 오른쪽 상세) · 이름·[무기 능력] / 오른쪽 = 고른 부위 상세(단계·효과·다음 강화·[강화], 각인은 각인석 칸 3개).
// 종족 무관 — 무기·부위·재화 이름은 종족 설정 weaponName·weaponParts·refineStoneName, 계산은 engine/weapon.ts, 기록은 src/weapon.ts.
// 무기 그림 = 임시 실루엣(SVG, 토큰 색) — 정식 그림은 사용자·픽셀FX 대기.
import { BALANCE } from '../config/balance';
import { fixParticles } from '../engine/josa';
import { statName } from '../data/elements';
import type { FactionConfig } from '../engine/faction';
import { combatEvolutionOf } from '../engine/evolution';
import { engraveSlotsAt, weaponEnhanceCost, WEAPON_PARTS, type WeaponPart } from '../engine/weapon';
import type { SaveData } from '../game';
import { enhanceWeapon, engraveGradeName, engraveName, setEngrave, weaponLevelSum, weaponPartText, WEAPON_MAX_LEVEL } from '../weapon';
import { evoUniqueLines } from './evolutionPanel';
import { button, h, icon, panel } from './bha/dom';
import { iconArt, itemDialog } from './bha/itemUi';
import { showToast } from './bha/nest';
import { pickDialog } from './pickDialog';

const WX = BALANCE.provisional.weapon;
/** 고른 부위 (화면 사이에 남는다) — 처음은 칼날 */
const ui: { part: WeaponPart } = { part: 'blade' };

/** 부위 아이콘 (이미 있는 스프라이트 아이콘 — 부위 그림은 정식 그림 때) */
const PART_ICONS: Record<WeaponPart, string> = { handle: 'i-fx-impact', guard: 'i-guard', blade: 'i-fx-slash', engrave: 'i-rare' };
/** 부위 칸 자리(무기 그림 칸 가로 %) · 그 부위가 그림에서 있는 자리(선 끝 %) — 그림: 왼쪽 손잡이 → 코등이 → 칼날(끝 쪽에 각인 무늬) */
const PART_SPOTS: Record<WeaponPart, { x: number; at: number }> = { handle: { x: 13, at: 17 }, guard: { x: 37, at: 33 }, blade: { x: 63, at: 58 }, engrave: { x: 87, at: 80 } };

export function weaponPartName(faction: Pick<FactionConfig, 'weaponParts'>, part: WeaponPart): string {
  return faction.weaponParts[part];
}

const st = (faction: Pick<FactionConfig, 'id'>) => (k: 'atk' | 'int' | 'def' | 'spr') => statName(k, faction.id);

/** 무기 그림 (임시 실루엣): 가로로 누운 칼 — 손잡이(감은 끈 무늬)·코등이·칼날·각인 무늬. 색은 토큰(CSS) */
function weaponSilhouette(): SVGSVGElement {
  const SVG = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'bha-wpboard__art');
  svg.setAttribute('viewBox', '0 0 200 40');
  svg.setAttribute('aria-hidden', 'true');
  const add = (tag: string, cls: string, attrs: Record<string, string | number>) => {
    const n = document.createElementNS(SVG, tag);
    n.setAttribute('class', cls);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    svg.append(n);
    return n;
  };
  add('path', 'bha-wpart bha-wpart--blade', { d: 'M70 17 L172 15 Q188 15 197 20 Q186 24 170 24 L70 23 Z' });
  add('path', 'bha-wpart__edge', { d: 'M70 23 L170 24 Q186 24 197 20' });
  add('rect', 'bha-wpart bha-wpart--collar', { x: 66, y: 15.5, width: 6, height: 9, rx: 1 });
  add('ellipse', 'bha-wpart bha-wpart--guard', { cx: 63, cy: 20, rx: 4, ry: 13 });
  add('rect', 'bha-wpart bha-wpart--handle', { x: 12, y: 15, width: 48, height: 10, rx: 3 });
  for (let x = 16; x < 58; x += 7) add('path', 'bha-wpart__wrap', { d: `M${x} 15 L${x + 4} 20 L${x} 25` });
  add('rect', 'bha-wpart bha-wpart--pommel', { x: 7, y: 15.5, width: 6, height: 9, rx: 2 });
  add('path', 'bha-wpart__mark', { d: 'M150 18 h10 M152 20.5 h8 M150 18 v3' });
  return svg;
}

/** 왼쪽 판: 무기 그림 + 그 위 부위 4칸(n/10, 누르면 오른쪽 상세) · 이름·부위 합 · [무기 능력] */
function weaponBoard(faction: FactionConfig, save: SaveData, pick: (p: WeaponPart) => void, onAbility: () => void): HTMLElement {
  const w = save.weapon;
  const board = h('div', 'bha-wpboard');
  board.setAttribute('aria-label', `${faction.weaponName} 부위`);
  const field = h('div', 'bha-wpboard__field');
  const SVG = 'http://www.w3.org/2000/svg';
  const lines = document.createElementNS(SVG, 'svg');
  lines.setAttribute('class', 'bha-hgorb__lines');
  lines.setAttribute('viewBox', '0 0 100 100');
  lines.setAttribute('preserveAspectRatio', 'none');
  lines.setAttribute('aria-hidden', 'true');
  for (const p of WEAPON_PARTS) {
    const ln = document.createElementNS(SVG, 'line');
    ln.setAttribute('x1', String(PART_SPOTS[p].x)); ln.setAttribute('y1', '24'); ln.setAttribute('x2', String(PART_SPOTS[p].at)); ln.setAttribute('y2', '68');
    ln.setAttribute('vector-effect', 'non-scaling-stroke');
    lines.append(ln);
  }
  field.append(lines, weaponSilhouette());
  for (const p of WEAPON_PARTS) {
    const lv = w.parts[p];
    const b = h('button', `bha-hgmat bha-wpslot${lv >= WEAPON_MAX_LEVEL ? ' is-max' : ''}`) as HTMLButtonElement;
    b.type = 'button';
    b.style.left = `${PART_SPOTS[p].x}%`;
    b.dataset.part = p;
    b.dataset.sel = p;
    b.dataset.level = String(lv);
    b.setAttribute('aria-label', `${weaponPartName(faction, p)} +${lv} / ${WEAPON_MAX_LEVEL}`);
    b.append(h('small', 'bha-hgmat__t', weaponPartName(faction, p)), icon(PART_ICONS[p]), h('b', 'bha-hgmat__n', `+${lv}/${WEAPON_MAX_LEVEL}`));
    b.onclick = () => pick(p);
    field.append(b);
  }
  const who = h('div', 'bha-hgorb__who');
  who.append(h('b', '', faction.weaponName), h('small', '', `부위 강화 합 +${weaponLevelSum(w)} · 각인 칸 ${w.engraves.length}/${WX.slotLevels.length}`));
  const ab = button({ label: '무기 능력', icon: 'i-evolve', size: 'small', onClick: onAbility });
  ab.dataset.act = 'weapon-ability';
  board.append(field, who, ab);
  return board;
}

/** 상세 줄 하나 (붕옥 상세와 같은 모양) */
function row(label: string, value: string | Node, mod?: 'good' | 'bad' | 'em'): HTMLElement {
  const r = h('div', `bha-hgrow${mod ? ` bha-hgrow--${mod}` : ''}`);
  const v = h('span', 'bha-hgrow__value');
  v.append(value);
  r.append(h('span', 'bha-hgrow__label', label), v);
  return r;
}

/** 부위 효과 설명 한 줄 */
function partRule(faction: FactionConfig, p: WeaponPart): string {
  if (p === 'blade') return fixParticles(`강화하면 ${statName('atk', faction.id)}/${statName('int', faction.id)}이(가) 오른다 (진화체 타입 — 물리 ${statName('atk', faction.id)} · 특수 ${statName('int', faction.id)} · 혼합 반씩).`);
  if (p === 'handle') return '강화하면 치명 확률이 오른다.';
  if (p === 'guard') return fixParticles(`강화하면 ${statName('def', faction.id)}·${statName('spr', faction.id)}이(가) 오른다.`);
  return `강화 ${WX.slotLevels.map((l) => `+${l}`).join('·')} 에 각인 칸이 1칸씩 열린다. 칸에 각인석을 박으면 그 효과가 붙는다.`;
}

/** 오른쪽 상세: 고른 부위 — 단계·지금 효과·다음 강화(효과·비용) · 각인이면 각인석 칸 3개(누르면 박기/빼기) */
function partDetail(faction: FactionConfig, save: SaveData, p: WeaponPart, changed: () => void): HTMLElement {
  const w = save.weapon;
  const lv = w.parts[p];
  const pp = panel({ title: weaponPartName(faction, p), aside: `+${lv} / ${WEAPON_MAX_LEVEL}` });
  pp.setAttribute('aria-label', `${weaponPartName(faction, p)} 상세`);
  pp.dataset.part = p;
  pp.dataset.level = String(lv);
  const cost = weaponEnhanceCost(lv);
  const rows = h('div', 'bha-hgrows');
  rows.append(row('지금 효과', weaponPartText(save, p, st(faction)), lv > 0 ? 'good' : undefined));
  if (cost) {
    rows.append(row(`다음 +${lv + 1}`, weaponPartText(save, p, st(faction), lv + 1)));
    const shortGold = save.shared.tradeCoins < cost.gold;
    const shortStone = save.shared.refineStones < cost.stones;
    rows.append(row('강화 비용', `골드 ${cost.gold} · ${faction.refineStoneName} ${cost.stones} (실패 없음)`, shortGold || shortStone ? 'bad' : undefined));
  } else rows.append(row('다음', '최대 강화', 'em'));
  pp.append(rows);
  if (p !== 'engrave') pp.append(h('p', 'bha-hgcap', partRule(faction, p)));
  if (p === 'engrave') {
    const slots = h('div', 'bha-wpengraves');
    WX.slotLevels.forEach((open, i) => {
      const opened = i < engraveSlotsAt(lv);
      const cur = opened ? w.engraves[i] ?? null : null;
      const b = h('button', `bha-eqslot bha-wpengrave${cur ? ` is-grade-${cur.split(':')[2] ?? ''}` : ' is-empty'}${opened ? '' : ' is-locked'}`) as HTMLButtonElement;
      b.type = 'button';
      b.dataset.engraveSlot = String(i);
      b.append(icon(opened ? 'i-rare' : 'i-lock'), h('span', 'bha-eqslot__name', opened ? (cur ? engraveGradeName(cur) : `각인 ${i + 1}`) : `+${open}`));
      const label = opened ? (cur ? `${engraveName(cur, faction)} (${engraveGradeName(cur)})` : '비어 있음') : `${weaponPartName(faction, 'engrave')} +${open} 에 열림`;
      b.setAttribute('aria-label', `각인 ${i + 1}: ${label}`);
      b.title = label;
      b.onclick = () => {
        if (!opened) return showToast({ eyebrow: weaponPartName(faction, 'engrave'), title: '잠겨 있다', meta: label }, 0, 2400);
        pickEngraveStone(faction, save, i, changed);
      };
      const cell = h('div', 'bha-wpengraves__cell');
      cell.append(b, h('small', 'bha-wpengraves__text', opened ? (cur ? engraveName(cur, faction).replace(/^각인석 · /, '') : '비어 있음') : `+${open} 에 열림`));
      slots.append(cell);
    });
    pp.append(slots, h('p', 'bha-hgcap', `${partRule(faction, p)} 바꾸거나 빼면 있던 각인석은 가방으로 돌아온다.`));
  }
  return pp;
}

/** 각인석 고르기 (C.583 그대로): 지금 든 것 빼기 + 가진 각인석 목록 */
function pickEngraveStone(faction: FactionConfig, save: SaveData, slot: number, changed: () => void): void {
  if (save.activeExpedition != null) return void showToast({ eyebrow: faction.weaponName, title: '모험 중에는 바꿀 수 없다', meta: '' }, 0, 2400);
  const cur = save.weapon.engraves[slot] ?? null;
  const owned = Object.entries(save.shared.engraves).filter(([id, n]) => n > 0 && id !== cur).sort(([a], [b]) => a.localeCompare(b));
  const options = [
    ...(cur ? [{ key: 'out', label: `빼기 — ${engraveName(cur, faction)}`, onPick: () => { if (setEngrave(save, slot, null)) changed(); } }] : []),
    ...owned.map(([id, n]) => ({ key: id, label: `${engraveName(id, faction)} (${engraveGradeName(id)}) ×${n}`, onPick: () => { if (setEngrave(save, slot, id)) changed(); } })),
  ];
  if (options.length === 0) {
    showToast({ eyebrow: faction.weaponName, title: '박을 각인석이 없다', meta: '강적·보스 드롭·우라하라에게서 얻는다' }, 0, 2400);
    return;
  }
  pickDialog({ title: `각인 ${slot + 1}`, body: cur ? `지금: ${engraveName(cur, faction)}` : '빈 칸 — 박을 각인석을 고른다', options, cls: options.length > 3 ? 'bha-shoppick--two' : undefined });
}

/** 무기 능력 창 (GDD 9-1 v6.269 → v6.297: 무기 탭 [무기 능력]): 지금 진화체의 고유 능력·특수 블록·해방(8-7). 강화·각인은 무기 탭에서 */
export function openWeaponAbility(faction: FactionConfig, save: SaveData): void {
  const evo = combatEvolutionOf(save.evolution);
  const ability = evoUniqueLines(evo.formId, faction.id, faction.liberation.name);
  const lines = ability.length ? ability.map((l) => `${l.label}: ${l.text}`) : ['고유 능력 없음 — 4단계 진화체부터 무기 능력이 붙는다 (진화 특성은 특성 그대로)'];
  itemDialog({ heading: '무기 능력', id: 'weapon', name: faction.weaponName, desc: lines.join('\n'), art: iconArt('i-attack'), actions: [] });
}

export interface WeaponTabHost {
  persist: () => void;
  rerender: () => void;
}

/** 가방 무기 탭: left = 무기 판, right = 부위 상세 + [강화] (붕옥 화면과 같은 배치) */
export function weaponTab(faction: FactionConfig, save: SaveData, hd: WeaponTabHost): { left: HTMLElement; right: HTMLElement } {
  const changed = () => {
    hd.persist();
    hd.rerender();
  };
  const locked = save.activeExpedition != null;
  const detail = h('div', 'bha-hgdetail');
  detail.setAttribute('aria-live', 'polite');
  const enh = button({ label: '강화', icon: 'i-plus', variant: 'primary', block: true, onClick: () => {
    const r = enhanceWeapon(save, ui.part);
    if (!r.ok) {
      const why = r.reason === 'gold' ? '골드가 모자라다' : r.reason === 'stones' ? fixParticles(`${faction.refineStoneName}이(가) 모자라다`) : r.reason === 'max' ? '최대 강화' : '모험 중에는 강화할 수 없다';
      showToast({ eyebrow: weaponPartName(faction, ui.part), title: '강화할 수 없다', meta: why }, 0, 2400);
      return;
    }
    changed();
  } });
  enh.dataset.act = 'weapon-enhance';
  const have = h('p', 'bha-hgcap', `가진 것: 골드 ${save.shared.tradeCoins} · ${faction.refineStoneName} ${save.shared.refineStones}`);
  const foot = h('div', 'bha-hgfoot');
  foot.append(have, enh);
  let board: HTMLElement;
  const pick = (p: WeaponPart) => {
    ui.part = p;
    board.querySelectorAll<HTMLElement>('[data-sel]').forEach((b) => {
      b.classList.toggle('is-on', b.dataset.sel === p);
      b.setAttribute('aria-pressed', String(b.dataset.sel === p));
    });
    detail.replaceChildren(partDetail(faction, save, p, changed));
    detail.dataset.part = p;
    detail.scrollTop = 0;
    const cost = weaponEnhanceCost(save.weapon.parts[p]);
    const short = locked ? '모험 중' : !cost ? '최대 강화' : save.shared.tradeCoins < cost.gold ? '골드 모자람' : save.shared.refineStones < cost.stones ? `${faction.refineStoneName} 모자람` : null;
    enh.replaceChildren(icon('i-plus'), cost ? `${weaponPartName(faction, p)} 강화 +${save.weapon.parts[p] + 1}` : '최대 강화');
    enh.classList.toggle('is-disabled', short !== null);
    enh.setAttribute('aria-disabled', String(short !== null));
    enh.title = short ?? '';
  };
  board = weaponBoard(faction, save, pick, () => openWeaponAbility(faction, save));
  pick(ui.part);
  const left = h('div', 'bha-wpleft');
  left.append(board);
  if (locked) left.append(h('p', 'bha-eqnote', '모험 중에는 강화·각인을 바꿀 수 없다.'));
  const right = h('div', 'bha-hgright');
  right.append(detail, foot);
  return { left, right };
}
