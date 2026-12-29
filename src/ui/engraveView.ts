// 각인 강화 · 각인 합성 창 (C.796, GDD 9-1 — 사용자 2026-12-10 "소모품에 각인탭 만들어놓고, 각인 강화는 거기서 하는거로. 각인탭에서 각인 강화 버튼 만들어서 누르면 별도창에서 강화할 수 있게"
//  · "합성도 가능하고 합성한걸 강화도 할거임. 아래등급 각인석 3개 합성하면 확률로 윗등급 각인석 뜸. 각인석 강화는 단순히 수치 증가고 +3강까지 가능").
// 공용 상세 창 틀(itemDialog) 안에 목록·지금 → 다음·비용·버튼을 그리고, 누를 때마다 창 안만 다시 그린다. 종족 무관 — 이름은 종족 설정, 계산은 engine/weapon.ts, 기록은 src/weapon.ts.
import { mainShareNote } from '../blockShares';
import { GEAR_GRADE_NAMES } from '../data/gear';
import { getFaction } from '../data/factions';
import type { FactionConfig } from '../engine/faction';
import { fixParticles } from '../engine/josa';
import { ENGRAVE_FUSE_COUNT, ENGRAVE_PLUS_MAX, engraveFuseGrade, engraveFuseInfo, engravePlusCost, engravePlusNext, parseEngraveId } from '../engine/weapon';
import type { SaveData } from '../game';
import { enhanceEngrave, engraveEffectText, engraveGradeName, engraveName, engraveTargetId, fuseEngraves, weaponKeysOf, weaponOfKey, type EngraveTarget } from '../weapon';
import { engraveFxLines } from './uniqueText';
import { button, h, icon } from './bha/dom';
import { iconArt, itemDialog } from './bha/itemUi';
import { showToast } from './bha/nest';
import { costChip } from './weaponView';

/** 창 본문 두 열(왼쪽 = 고르기 줄 · 오른쪽 = 효과·비용·버튼)의 한 열 */
const col = (...nodes: Node[]): HTMLElement => {
  const c = h('div', 'bha-engrave__col');
  c.append(...nodes);
  return c;
};
const keyOf = (t: EngraveTarget): string => (t.from === 'slot' ? `slot:${t.weapon ? `${t.weapon}:` : ''}${t.slot}` : `bag:${t.id}`);
const byId = ([a]: [string, number], [b]: [string, number]): number => a.localeCompare(b);

/** 강화할 수 있는 각인석 목록: 무기에 착용한 것(칸 순서) → 가방의 것(id 순서) */
export function engraveTargets(save: Pick<SaveData, 'shared' | 'weapon' | 'evolution' | 'factionId' | 'otherWeapons'>): EngraveTarget[] {
  const out: EngraveTarget[] = [];
  const keys = weaponKeysOf(save);
  for (const k of keys) weaponOfKey(save, k).engraves.forEach((s, slot) => { if (s) out.push({ from: 'slot', slot, ...(keys.length > 1 ? { weapon: k } : {}) }); }); // 초월자 = 무기 둘 다
  for (const [id, n] of Object.entries(save.shared.engraves).sort(byId)) if (n > 0 && parseEngraveId(id)) out.push({ from: 'bag', id });
  return out;
}

/** 각인 강화 창: 왼쪽 줄 = 각인석 고르기(착용한 것·가방) / 고른 것의 지금 → 다음 효과 · 비용 · [강화]. 강화하면 창 안만 다시 그린다 */
export function openEngraveEnhance(faction: FactionConfig, save: SaveData, changed: () => void): () => void {
  let sel: string | null = null;
  const body = h('div', 'bha-engrave');
  body.dataset.engraveEnhance = '';
  const draw = (): void => {
    const targets = engraveTargets(save);
    let cur = targets.find((t) => keyOf(t) === sel) ?? targets.find((t) => engravePlusCost(engraveTargetId(save, t) ?? '')) ?? targets[0] ?? null;
    sel = cur ? keyOf(cur) : null;
    if (!cur) {
      body.replaceChildren(h('p', 'bha-faint', '강화할 각인석이 없습니다. 강적·보스 드롭·우라하라에게서 얻습니다.'));
      return;
    }
    const id = engraveTargetId(save, cur)!;
    const cost = engravePlusCost(id);
    const next = engravePlusNext(id);
    const p = parseEngraveId(id)!;
    // 지금 → 다음
    const step = h('div', 'bha-wpstep');
    const a = h('div'), b = h('div');
    a.append(h('small', '', `지금 +${p.plus}`), h('b', '', engraveEffectText(id, faction.id)));
    b.append(h('small', '', next ? `다음 +${p.plus + 1}` : '다음'), h('b', '', next ? engraveEffectText(next, faction.id) : '최대 강화'));
    step.append(a, icon('i-chevron-right'), b);
    const note = p.effect === 'blockShare' ? mainShareNote(save) : engraveFxLines(next ?? id, faction)[0] ?? null;
    const locked = cur.from === 'slot' && save.activeExpedition != null;
    const shortGold = !!cost && save.shared.tradeCoins < cost.gold;
    const shortStone = !!cost && save.shared.refineStones < cost.stones;
    const chips = h('div', 'bha-wpcost');
    if (cost) chips.append(costChip('v2-coin', 'bha-chip--gold', cost.gold, save.shared.tradeCoins, shortGold, '골드', false), costChip('v2-refine', '', cost.stones, save.shared.refineStones, shortStone, faction.refineStoneName, true));
    const why = !cost ? `최대 강화 (+${ENGRAVE_PLUS_MAX})` : locked ? '모험 중에는 착용한 각인석을 강화할 수 없습니다' : shortGold ? '골드 모자람' : shortStone ? fixParticles(`${faction.refineStoneName} 모자람`) : null;
    const target = cur;
    const btn = button({ label: cost ? `강화 +${p.plus + 1}` : '최대 강화', icon: 'i-plus', variant: 'primary', block: true, onClick: () => {
      if (why !== null) return void showToast({ eyebrow: '각인 강화', title: '강화할 수 없습니다', meta: why }, 0, 2400);
      const r = enhanceEngrave(save, target);
      if (!r.ok) return void showToast({ eyebrow: '각인 강화', title: '강화할 수 없습니다', meta: '' }, 0, 2400);
      if (target.from === 'bag') sel = keyOf({ from: 'bag', id: r.stone }); // 강화된 그 각인석을 계속 고른 채
      changed();
      draw();
    } });
    btn.dataset.act = 'engrave-plus';
    btn.classList.toggle('is-disabled', why !== null);
    btn.setAttribute('aria-disabled', String(why !== null));
    btn.title = why ?? '';
    // 고르기 줄
    const list = h('div', 'bha-stack bha-stack--tight');
    list.dataset.engraveTargets = '';
    for (const t of targets) {
      const tid = engraveTargetId(save, t)!;
      const label = `${t.from === 'slot' ? `${t.weapon ? `${getFaction(t.weapon).name} ` : ''}착용 ${t.slot + 1} · ` : ''}${engraveName(tid, faction)} (${engraveGradeName(tid)})${t.from === 'bag' ? ` ×${save.shared.engraves[tid] ?? 0}` : ''}`;
      const row = button({ label: label.replace(/ · /g, ' · '), block: true, size: 'small', on: keyOf(t) === sel, onClick: () => { sel = keyOf(t); draw(); } });
      row.dataset.engraveTarget = keyOf(t);
      list.append(row);
    }
    body.replaceChildren(col(h('small', 'bha-faint', '강화할 각인석'), list), col(step, ...(note ? [h('p', 'bha-hgcap', note)] : []), chips, ...(why && cost ? [h('p', 'bha-eqnote', why)] : []), btn));
  };
  draw();
  return itemDialog({ heading: '각인', id: 'engrave-enhance', name: '각인 강화', desc: '', art: iconArt('i-rare'), content: [body], cls: 'bha-engravemodal', actions: [] });
}

/** 합성 결과 한 줄 (성공 = 좋음 색, 실패 = 경고 색) */
function resultLine(r: { ok: boolean; text: string }): HTMLElement {
  const p = h('p', `bha-hgcap ${r.ok ? 'is-good' : 'is-bad'}`, r.text);
  p.dataset.fuseResult = r.ok ? 'win' : 'fail';
  p.setAttribute('role', 'status');
  return p;
}

/** 각인 합성 창: 재료 칸 3개(누르면 빼기) · 가방의 합성할 수 있는 각인석(강화 0 · 전설 아님 — 누르면 넣기, 같은 등급끼리만) · 확률 · 골드 · [합성] */
export function openEngraveFuse(faction: FactionConfig, save: SaveData, changed: () => void, rand: () => number = Math.random): () => void {
  let mats: string[] = [];
  /** 방금 합성한 결과 줄 — 알림(토스트)은 이 창 뒤에 가려져 창 안에 적는다. 재료를 다시 넣으면 지운다 */
  let last: { ok: boolean; text: string } | null = null;
  const body = h('div', 'bha-engrave');
  body.dataset.engraveFuse = '';
  const draw = (): void => {
    mats = mats.filter((m, i) => mats.slice(0, i + 1).filter((x) => x === m).length <= (save.shared.engraves[m] ?? 0)); // 그새 줄어든 것은 뺀다
    const grade = mats[0] ? parseEngraveId(mats[0])!.grade : null;
    const info = grade ? engraveFuseInfo(grade) : null;
    const slots = h('div', 'bha-wpengraves');
    for (let i = 0; i < ENGRAVE_FUSE_COUNT; i++) {
      const cur = mats[i] ?? null;
      const b = h('button', `bha-eqslot bha-wpengrave${cur ? ` is-grade-${parseEngraveId(cur)!.grade}` : ' is-empty'}`) as HTMLButtonElement;
      b.type = 'button';
      b.dataset.fuseSlot = String(i);
      b.append(icon('i-rare'), h('span', 'bha-eqslot__name', cur ? engraveGradeName(cur) : `재료 ${i + 1}`));
      b.setAttribute('aria-label', `재료 ${i + 1}: ${cur ? engraveName(cur, faction) : '비어 있음'}`);
      b.onclick = () => { if (cur) { mats.splice(i, 1); draw(); } };
      const cell = h('div', 'bha-wpengraves__cell');
      cell.append(b, h('small', 'bha-wpengraves__text', cur ? engraveEffectText(cur, faction.id) : '비어 있음'));
      slots.append(cell);
    }
    const ready = engraveFuseGrade(mats) !== null;
    const shortGold = !!info && save.shared.tradeCoins < info.gold;
    const line = h('p', 'bha-hgcap', info
      ? `${GEAR_GRADE_NAMES[grade!]} ${ENGRAVE_FUSE_COUNT}개 → ${Math.round(info.chance * 100)}% 확률로 ${GEAR_GRADE_NAMES[info.to]} 1개 · 실패하면 재료 1개만 돌아옵니다`
      : `같은 등급 각인석 ${ENGRAVE_FUSE_COUNT}개를 넣습니다 — 확률로 윗등급 1개`);
    const chips = h('div', 'bha-wpcost');
    if (info) chips.append(costChip('v2-coin', 'bha-chip--gold', info.gold, save.shared.tradeCoins, shortGold, '골드', false));
    const why = !ready ? `재료 ${ENGRAVE_FUSE_COUNT}개를 넣습니다` : shortGold ? '골드 모자람' : null;
    const btn = button({ label: '합성', icon: 'i-plus', variant: 'primary', block: true, onClick: () => {
      if (why !== null) return void showToast({ eyebrow: '각인 합성', title: '합성할 수 없습니다', meta: why }, 0, 2400);
      const r = fuseEngraves(save, mats, rand);
      if (!r.ok) return void showToast({ eyebrow: '각인 합성', title: '합성할 수 없습니다', meta: '' }, 0, 2400);
      mats = [];
      last = { ok: r.success, text: `${r.success ? '합성 성공' : '합성 실패 · 재료 1개만 돌아옴'} — ${engraveName(r.stone, faction)} (${engraveGradeName(r.stone)})` };
      changed();
      draw();
    } });
    btn.dataset.act = 'engrave-fuse';
    btn.classList.toggle('is-disabled', why !== null);
    btn.setAttribute('aria-disabled', String(why !== null));
    btn.title = why ?? '';
    // 넣을 수 있는 각인석: 강화 0 · 윗등급이 있는 등급 · (재료가 있으면) 같은 등급 · 아직 안 넣은 몫이 남은 것
    const list = h('div', 'bha-stack bha-stack--tight');
    list.dataset.fuseStock = '';
    const stock = Object.entries(save.shared.engraves).sort(byId).filter(([id, n]) => {
      const p = parseEngraveId(id);
      return !!p && n > 0 && p.plus === 0 && engraveFuseInfo(p.grade) !== null && (!grade || p.grade === grade);
    });
    for (const [id, n] of stock) {
      const left = n - mats.filter((m) => m === id).length;
      const row = button({ label: `${engraveName(id, faction)} (${engraveGradeName(id)}) ×${left}`.replace(/ · /g, ' · '), block: true, size: 'small', disabled: left <= 0 || mats.length >= ENGRAVE_FUSE_COUNT, onClick: () => { last = null; mats.push(id); draw(); } });
      row.dataset.fuseStone = id;
      list.append(row);
    }
    if (stock.length === 0) list.append(h('p', 'bha-faint', grade ? '같은 등급 각인석이 더 없습니다.' : '합성할 각인석이 없습니다(강화하지 않은 노말~영웅 각인석).'));
    body.replaceChildren(col(h('small', 'bha-faint', '넣을 각인석 (누르면 넣기 · 재료 칸을 누르면 빼기)'), list), col(slots, last ? resultLine(last) : line, chips, btn));
  };
  draw();
  return itemDialog({ heading: '각인', id: 'engrave-fuse', name: '각인 합성', desc: '', art: iconArt('i-rare'), content: [body], cls: 'bha-engravemodal', actions: [] });
}
