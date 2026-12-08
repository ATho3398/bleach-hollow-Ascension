// 가방 '무기' 탭 (GDD 9-1 v6.297, C.595 — 사용자 2026-12-01 "무기 눌렀을 떄 관련 새 창 뜨는게 아니라, 장비 앞에 무기 탭 따로 만들어 …
// 손잡이, 코등이, 칼날, 각인 이렇게 4개로 나누고, 붕옥처럼 칼 이미지에 4개 칸 딱딱 띄우고, 그거 하나씩 눌러서 세부 사항 볼 수 있게").
// 붕옥 화면(hogyokuView)처럼: 왼쪽 = 대각선 무기 그림 + 둘레에 제각각 놓인 부위 4칸(누르면 오른쪽 상세) · 이름 · 무기 능력 칸(늘 보임, C.648) / 오른쪽 = 고른 부위 상세(단계·효과·다음 강화·[강화], 각인은 각인석 칸 3개).
// 종족 무관 — 무기·부위·재화 이름은 종족 설정 weaponName·weaponParts·refineStoneName, 계산은 engine/weapon.ts, 기록은 src/weapon.ts.
// 무기 그림 = 임시 실루엣(SVG, 토큰 색) — 정식 그림은 사용자·픽셀FX 대기.
import { BALANCE } from '../config/balance';
import { fixParticles } from '../engine/josa';
import { statName } from '../data/elements';
import type { FactionConfig } from '../engine/faction';
import { combatEvolutionOf } from '../engine/evolution';
import { engraveSlotsAt, weaponEnhanceCost, weaponPartStats, WEAPON_PARTS, type WeaponPart } from '../engine/weapon';
import { statConvertNote } from '../home';
import type { SaveData } from '../game';
import { enhanceWeapon, engraveGradeName, engraveName, setEngrave, weaponLevelSum, weaponPartText, WEAPON_MAX_LEVEL } from '../weapon';
import { evoUniqueLines } from './evolutionPanel';
import { button, h, icon, panel } from './bha/dom';
import { showToast } from './bha/nest';
import { pickDialog } from './pickDialog';
import { elbowLine } from './bha/elbowLine';

const WX = BALANCE.provisional.weapon;
/** 고른 부위 (화면 사이에 남는다) — 처음은 칼날 */
const ui: { part: WeaponPart } = { part: 'blade' };

/** 부위 아이콘 (이미 있는 스프라이트 아이콘 — 부위 그림은 정식 그림 때) */
const PART_ICONS: Record<WeaponPart, string> = { handle: 'i-fx-impact', guard: 'i-guard', blade: 'i-fx-slash', engrave: 'i-rare' };
/** 무기 그림은 대각선(왼쪽 아래 손잡이 → 오른쪽 위 칼끝, 사용자 2026-12-05 "칼 대각선으로 배치하고, 저 부위 위치 제각각으로 해").
 *  판 좌표 0~100(가로·세로 %) 하나로 칼·점선·부위 칸을 같이 놓는다 — 칼 축 A(8,92) → 칼끝, 축 위 거리 t 로 자리를 잰다 */
const AXIS = { x: 8, y: 92, ux: Math.SQRT1_2, uy: -Math.SQRT1_2 };
const onAxis = (t: number, off = 0) => ({ x: AXIS.x + AXIS.ux * t - AXIS.uy * off, y: AXIS.y + AXIS.uy * t + AXIS.ux * off });
/** 부위 칸 자리(판 %, 일렬 아님 — 칼 양쪽 빈 곳에 제각각) · 그 부위가 칼에서 있는 축 거리 t */
/** bend = 꺾임 1번 직각 선의 먼저 갈 방향(C.660 — 'h' 가로 먼저 · 'v' 세로 먼저): 모서리가 칸과 같은 쪽(칼 위/아래)에 있어 칼·다른 선과 안 겹치게 고른 값 */
const PART_SPOTS: Record<WeaponPart, { x: number; y: number; t: number; bend: 'h' | 'v' }> = {
  handle: { x: 13, y: 50, t: 18, bend: 'v' },
  guard: { x: 43, y: 83, t: 36, bend: 'h' },
  blade: { x: 30, y: 19, t: 70, bend: 'h' },
  engrave: { x: 84, y: 58, t: 96, bend: 'v' },
};

export function weaponPartName(faction: Pick<FactionConfig, 'weaponParts'>, part: WeaponPart): string {
  return faction.weaponParts[part];
}

const st = (faction: Pick<FactionConfig, 'id'>) => (k: 'aspd' | 'bspd') => statName(k, faction.id);

/** 무기 그림 (임시 실루엣): 대각선 칼 — 손잡이(감은 끈 무늬)·코등이·칼날·각인 무늬 + 부위 칸으로 가는 점선. 색은 토큰(CSS).
 *  판 전체를 덮는 0~100 좌표(preserveAspectRatio none — 부위 칸 % 자리와 같은 좌표), 선 굵기는 non-scaling-stroke */
function weaponSilhouette(): SVGSVGElement {
  const SVG = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'bha-wpboard__art');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  const add = (tag: string, cls: string, attrs: Record<string, string | number>) => {
    const n = document.createElementNS(SVG, tag);
    n.setAttribute('class', cls);
    n.setAttribute('vector-effect', 'non-scaling-stroke');
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    svg.append(n);
    return n;
  };
  const pt = (t: number, off = 0) => { const p = onAxis(t, off); return `${p.x.toFixed(2)} ${p.y.toFixed(2)}`; };
  /** 축 t0~t1, 양쪽 반폭 w0 → w1 인 띠 */
  const band = (t0: number, t1: number, w0: number, w1 = w0) => `M${pt(t0, -w0)} L${pt(t1, -w1)} L${pt(t1, w1)} L${pt(t0, w0)} Z`;
  // 부위 칸 → 칼의 그 자리 점선 (칼 아래 층) — 꺾임 1번 직각 선 (C.660, 공용 elbowLine)
  for (const p of WEAPON_PARTS) {
    const at = onAxis(PART_SPOTS[p].t);
    const ln = elbowLine('bha-wpboard__line', PART_SPOTS[p].x, PART_SPOTS[p].y, at.x, at.y, PART_SPOTS[p].bend);
    ln.dataset.part = p;
    svg.append(ln);
  }
  // 칼날: 등(-) 쪽은 곧게, 날(+) 쪽은 끝에서 등 쪽으로 휘어 칼끝(t 120)
  add('path', 'bha-wpart bha-wpart--blade', { d: `M${pt(41, -3)} L${pt(110, -3)} Q${pt(118, -2.4)} ${pt(121, 0)} Q${pt(116, 3.2)} ${pt(108, 3.4)} L${pt(41, 3.4)} Z` });
  add('path', 'bha-wpart__edge', { d: `M${pt(41, 2.2)} L${pt(108, 2.2)} Q${pt(116, 2)} ${pt(121, 0)}` });
  add('path', 'bha-wpart bha-wpart--collar', { d: band(37.5, 41.5, 3.6) });
  const g = onAxis(36);
  add('ellipse', 'bha-wpart bha-wpart--guard', { cx: g.x.toFixed(2), cy: g.y.toFixed(2), rx: 8.5, ry: 2.4, transform: `rotate(45 ${g.x.toFixed(2)} ${g.y.toFixed(2)})` });
  add('path', 'bha-wpart bha-wpart--handle', { d: band(4, 34, 2.8) });
  for (let t = 7; t < 33; t += 4.5) add('path', 'bha-wpart__wrap', { d: `M${pt(t, -2.8)} L${pt(t + 2.4, 0)} L${pt(t, 2.8)}` });
  add('path', 'bha-wpart bha-wpart--pommel', { d: band(0, 4.5, 3.2) });
  add('path', 'bha-wpart__mark', { d: `M${pt(92, -1.6)} L${pt(100, -1.6)} M${pt(93.5, 0.6)} L${pt(99, 0.6)} M${pt(92, -1.6)} L${pt(92, 0.8)}` });
  return svg;
}

/** 무기 능력 (GDD 9-1 v6.375: 버튼 창 → 무기 탭에 늘 보이는 칸, 사용자 2026-12-05 "무기능력도 눌러서 보는게 아니라, 항상 띄워놔야지"):
 *  지금 진화체의 고유 능력·특수 블록·해방(8-7). 길면 칸 안에서 스크롤 */
export function weaponAbilityBox(faction: FactionConfig, save: SaveData): HTMLElement {
  const evo = combatEvolutionOf(save.evolution);
  const ability = evoUniqueLines(evo.formId, faction.id, faction.liberation.name);
  const box = h('section', 'bha-wpability');
  box.dataset.act = 'weapon-ability';
  box.setAttribute('aria-label', '무기 능력');
  box.append(h('b', 'bha-wpability__title', '무기 능력'));
  const body = h('div', 'bha-wpability__body');
  if (ability.length === 0) body.append(h('p', 'bha-wpability__none', '고유 능력 없음 — 4단계 진화체부터 무기 능력이 붙는다'));
  for (const l of ability) {
    const p = h('p', 'bha-wpability__line');
    p.append(h('b', '', `${l.label} `), l.text);
    body.append(p);
  }
  box.append(body);
  return box;
}

/** 왼쪽 판: 대각선 무기 그림 + 칼 둘레에 제각각 놓인 부위 4칸(n/10, 누르면 오른쪽 상세) · 이름·부위 합 · 무기 능력 칸(늘 보임) */
function weaponBoard(faction: FactionConfig, save: SaveData, pick: (p: WeaponPart) => void): HTMLElement {
  const w = save.weapon;
  const board = h('div', 'bha-wpboard');
  board.setAttribute('aria-label', `${faction.weaponName} 부위`);
  const field = h('div', 'bha-wpboard__field');
  field.append(weaponSilhouette());
  for (const p of WEAPON_PARTS) {
    const lv = w.parts[p];
    const b = h('button', `bha-hgmat bha-wpslot${lv >= WEAPON_MAX_LEVEL ? ' is-max' : ''}`) as HTMLButtonElement;
    b.type = 'button';
    b.style.left = `${PART_SPOTS[p].x}%`;
    b.style.top = `${PART_SPOTS[p].y}%`;
    b.dataset.part = p;
    b.dataset.sel = p;
    b.dataset.level = String(lv);
    b.setAttribute('aria-label', `${weaponPartName(faction, p)} +${lv} / ${WEAPON_MAX_LEVEL}`);
    b.append(h('small', 'bha-hgmat__t', weaponPartName(faction, p)), icon(PART_ICONS[p]), h('b', 'bha-hgmat__n', `+${lv}/${WEAPON_MAX_LEVEL}`));
    b.onclick = () => pick(p);
    field.append(b);
  }
  const who = h('div', 'bha-hgorb__who bha-wpboard__who');
  who.append(h('b', '', faction.weaponName), h('small', '', `부위 강화 합 +${weaponLevelSum(w)} · 각인 칸 ${w.engraves.length}/${WX.slotLevels.length}`));
  field.append(who);
  board.append(field, weaponAbilityBox(faction, save));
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

/** 부위 효과 설명 한 줄 (GDD 9-1 v6.376 — 사용자 2026-12-05 "무기 강화는 손잡이=공속, 블속, 코등이 물마크확, 칼날=물마뎀 강화로 ㄱㄱ" · 코등이는 v6.380 "장착한 블록 확률 증가") */
function partRule(faction: FactionConfig, p: WeaponPart): string {
  // 효과 한 줄 + 괄호 제한 (C.676 사용자 2026-12-07 "템설명이나 스텟설명에 이런거 싹 검수해서 바꿔")
  const W = BALANCE.provisional.weapon;
  if (p === 'handle') return `강화마다 ${statName('aspd', faction.id)}·${statName('bspd', faction.id)} 오름(일반 공격 0.3초·블록 1초까지)`;
  if (p === 'guard') return `강화마다 장착 블록 등장 확률 +${Math.round(W.blockSharePerLevel * 100)}%p`;
  if (p === 'blade') return `강화마다 내 피해 +${Math.round(W.damagePerLevel * 100)}%(물리·특수)`;
  return '';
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
  // 능력치 환산 (C.655, GDD 7-2): 이 부위가 공격속도를 주고 이 몸이 일반 공격 없는 몸이면 한 줄
  const conv = (weaponPartStats(p, Math.max(1, lv), save.evolution, save.factionId) as { aspd?: number }).aspd ? statConvertNote(save) : null;
  if (conv) pp.append(h('p', 'bha-hgcap', conv));
  if (p === 'engrave') {
    const slots = h('div', 'bha-wpengraves');
    WX.slotLevels.forEach((open, i) => {
      const opened = i < engraveSlotsAt(lv);
      const cur = opened ? w.engraves[i] ?? null : null;
      const b = h('button', `bha-eqslot bha-wpengrave${cur ? ` is-grade-${cur.split(':')[2] ?? ''}` : ' is-empty'}${opened ? '' : ' is-locked'}`) as HTMLButtonElement;
      b.type = 'button';
      b.dataset.engraveSlot = String(i);
      b.append(icon(opened ? 'i-rare' : 'i-lock'), h('span', 'bha-eqslot__name', opened ? (cur ? engraveGradeName(cur) : `각인 ${i + 1}`) : `+${open}`));
      const label = opened ? (cur ? `${engraveName(cur, faction)} (${engraveGradeName(cur)})` : '비어 있음') : `잠김 +${open}`; // 잠긴 칸 = 자물쇠 + '+n' 만 ('+n 에 열림' 글 삭제 — C.707 GDD 9-1 v6.437)
      b.setAttribute('aria-label', `각인 ${i + 1}: ${label}`);
      b.title = label;
      b.onclick = () => {
        if (!opened) return showToast({ eyebrow: weaponPartName(faction, 'engrave'), title: '잠겨 있다' }, 0, 2400);
        pickEngraveStone(faction, save, i, changed);
      };
      const cell = h('div', 'bha-wpengraves__cell');
      cell.append(b);
      if (opened) cell.append(h('small', 'bha-wpengraves__text', cur ? engraveName(cur, faction).replace(/^각인석 · /, '') : '비어 있음'));
      slots.append(cell);
    });
    pp.append(slots); // 설명 줄은 두지 않는다 — 칸 높이 안에 다 들어가게(C.596). 여는 단계는 칸 글자, 빼기·바꾸기 안내는 고르기 창 본문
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
  pickDialog({ title: `각인 ${slot + 1}`, body: `${cur ? `지금: ${engraveName(cur, faction)}` : '빈 칸 — 박을 각인석을 고른다'} · 빼거나 바꾼 각인석은 가방으로 돌아온다.`, options, cls: options.length > 3 ? 'bha-shoppick--two' : undefined });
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
  board = weaponBoard(faction, save, pick);
  pick(ui.part);
  const left = h('div', 'bha-wpleft');
  left.append(board);
  if (locked) left.append(h('p', 'bha-eqnote', '모험 중에는 강화·각인을 바꿀 수 없다.'));
  const right = h('div', 'bha-hgright');
  right.append(detail, foot);
  return { left, right };
}
