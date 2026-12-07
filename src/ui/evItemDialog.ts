// 노력치 초기화권·노력치 책 사용 창 (GDD 8-1 v6.266, C.582 — 사용자 2026-11-30 "사용할 때, 게이지랑 숫자 입력 중 선택해서 한번에 여러개 사용할 수 있게 하자"):
// 능력치 고르기(초기화권만 — 책은 그 능력치 하나) → 쓸 개수를 [게이지](끌기) 또는 [숫자 입력] 중 골라 → 쓰기 전·후 노력치·능력치 미리보기 → [사용].
// 최대 = 가진 수와 깎을/올릴 수 있는 만큼 중 작은 것. 둥지(가방)에서만 — 원정 중엔 가방 카드가 잠겨 이 창이 안 열린다. 모양은 확인 창(bha-confirm)과 같다
import { button, el, seg, slider } from './bha/dom';
import { trapModalFocus } from './bha/modalFocus';
import { coverTutorials, getOverlayHost, registerLayer } from './bha/overlayHost';
import { showToast } from './bha/nest';
import { statName } from '../data/elements';
import { STAT_IDS, type StatId } from '../data/schema';
import { evItemOf, evReducible } from '../engine/evItems';
import { fixParticles } from '../engine/josa';
import type { FactionConfig } from '../engine/faction';
import type { SaveData } from '../game';
import { evItemLock, evItemName, evItemPreview, evItemText, traitResetChoices, useEvItems, useTraitReset } from '../inventory';
import { evCounted, evTotal } from '../engine/evolution/evolution';
import { abilityIdLine } from '../engine/evolution/formAbilities';

/** 마지막으로 고른 입력 방식 (다시 열면 그대로) */
const evUi: { mode: 'gauge' | 'number' } = { mode: 'gauge' };

const fmt = (v: number): string => String(Math.round(v * 100) / 100);

/** 사용 창을 연다. 쓰면 changed(). 돌려주는 함수는 쓰지 않고 닫는다 */
export function evItemDialog(faction: FactionConfig, save: SaveData, id: string, changed: () => void): () => void {
  const it = evItemOf(id);
  if (it?.kind === 'resetAll' || it?.kind === 'traitReset') return resetTicketDialog(faction, save, id, it.kind, changed);
  const name = evItemName(id, faction);
  const layer = el('div', 'bha-overlay bha-overlay--in-app bha-confirm bha-evitem');
  layer.dataset.evItem = id;
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-modal', 'true');
  layer.setAttribute('aria-label', name);
  const modal = el('div', 'bha-modal');
  const owned = () => save.shared.items[id] ?? 0;
  // 초기화권 = 깎을 노력치가 있는 첫 능력치부터, 책 = 그 능력치 고정
  let stat: StatId = it?.kind === 'book' ? it.stat : STAT_IDS.find((s) => evReducible(save.evolution, s) > 0) ?? STAT_IDS[0];
  let count = 1;
  let closed = false;
  let unregister: () => void = () => {};
  let untrap: () => void = () => {};
  let uncover: () => void = () => {};
  const close = () => {
    if (closed) return;
    closed = true;
    unregister();
    layer.remove();
    uncover();
    untrap();
  };

  const title = el('h2', 'bha-modal__title', name);
  const statRow = el('div', 'bha-evitem__row');
  const modeRow = el('div', 'bha-evitem__row');
  const inputBox = el('div', 'bha-evitem__input');
  const preview = el('p', 'bha-modal__body bha-evitem__preview');
  preview.setAttribute('role', 'status');
  preview.dataset.evPreview = '';
  const useBtn = button({ label: '사용', variant: 'primary', onClick: () => use() });
  useBtn.dataset.act = 'ev-use';
  const closeBtn = button({ label: '닫기', variant: 'ghost', onClick: close });

  const paintPreview = () => {
    const p = evItemPreview(save, id, stat, count);
    count = p.count;
    const sn = statName(stat, faction.id);
    if (p.max < 1) {
      preview.textContent = owned() < 1 ? '가진 것이 없다' : it?.kind === 'book' ? `${sn} 노력치 상한 — 더 오르지 않는다` : `${sn} 깎을 노력치가 없다 (상한 밖 노력치·계승분은 안 깎는다)`;
      useBtn.disabled = true;
      return;
    }
    preview.replaceChildren(
      el('b', '', `${sn} `), `노력치 ${fmt(p.evBefore)} → `, el('b', '', fmt(p.evAfter)), ` · 능력치 ${fmt(p.statBefore)} → `, el('b', '', fmt(p.statAfter)),
      el('br'), el('small', 'bha-faint', `${p.count}개 사용 · 한 번에 최대 ${p.max}개 (보유 ${owned()})`),
    );
    useBtn.disabled = false;
  };

  const paintInput = () => {
    const max = evItemPreview(save, id, stat, 1).max;
    count = Math.max(1, Math.min(Math.max(1, max), count));
    if (max < 1) {
      inputBox.replaceChildren();
    } else if (evUi.mode === 'gauge') {
      inputBox.replaceChildren(slider({ id: `ev-gauge-${id}`, label: '쓸 개수', min: 1, max: Math.max(1, max), step: 1, value: count, unit: '개', format: (v) => String(v), onInput: (v) => { count = v; paintPreview(); } }));
    } else {
      const input = el('input', 'bha-modal__input bha-evitem__num');
      input.type = 'number';
      input.inputMode = 'numeric';
      input.min = '1';
      input.max = String(max);
      input.step = '1';
      input.value = String(count);
      input.setAttribute('aria-label', `쓸 개수 (1~${max})`);
      input.dataset.evNumber = '';
      input.addEventListener('input', () => {
        const v = Math.floor(Number(input.value));
        count = Number.isFinite(v) ? Math.max(1, Math.min(max, v)) : 1;
        paintPreview();
      });
      input.addEventListener('change', () => { input.value = String(count); });
      const row = el('div', 'bha-evitem__numrow');
      row.append(input, el('small', 'bha-faint', `1~${max}개`));
      inputBox.replaceChildren(row);
    }
    paintPreview();
  };

  if (it?.kind === 'reset') {
    statRow.append(el('small', 'bha-faint', '능력치'), seg(STAT_IDS.map((s) => ({ id: s, label: statName(s, faction.id) })), stat, (s) => { stat = s as StatId; count = 1; paintInput(); }, { small: true }));
  } else {
    statRow.append(el('small', 'bha-faint', '능력치'), el('b', '', `${statName(stat, faction.id)} 노력치 +${it?.step ?? 0} / 권`));
  }
  modeRow.append(el('small', 'bha-faint', '개수'), seg([{ id: 'gauge', label: '게이지' }, { id: 'number', label: '숫자 입력' }], evUi.mode, (m) => { evUi.mode = m as 'gauge' | 'number'; paintInput(); }, { small: true }));
  modeRow.dataset.evMode = '';
  modeRow.append(inputBox); // 한 줄: 이름표 · [게이지|숫자 입력] · 게이지 또는 숫자 칸 (LCD 높이 안에 [사용]까지 들게)

  const use = () => {
    const r = useEvItems(save, id, stat, count);
    close();
    const sn = statName(stat, faction.id);
    if (r.ok) showToast({ eyebrow: '가방', title: fixParticles(`${name}을(를) ${r.count}개 썼다`), meta: `${sn} 노력치 ${r.delta > 0 ? '+' : ''}${fmt(r.delta)}` }, 0, 2400);
    else showToast({ eyebrow: '가방', title: '쓸 수 없다', meta: r.reason }, 0, 2400);
    if (r.ok) changed();
  };

  const actions = el('div', 'bha-modal__actions');
  actions.append(closeBtn, useBtn);
  modal.append(title, statRow, modeRow, preview, actions);
  layer.append(modal);
  getOverlayHost().append(layer);
  paintInput();
  uncover = coverTutorials(layer);
  untrap = trapModalFocus(layer);
  unregister = registerLayer(layer, close);
  return close;
}

/** 노력치 전체 초기화권 · 특성 초기화권 사용 창 (코딩393, GDD 8-1·8-6 v6.413): 한 번에 1장 — 바뀌는 것 미리보기 → [사용]. 둥지(가방)에서만.
 *  특성 초기화권 = 비울 특성 칸 고르기 → [사용] → 그 칸이 빈다 */
function resetTicketDialog(faction: FactionConfig, save: SaveData, id: string, kind: 'resetAll' | 'traitReset', changed: () => void): () => void {
  const name = evItemName(id, faction);
  const layer = el('div', 'bha-overlay bha-overlay--in-app bha-confirm bha-evitem');
  layer.dataset.evItem = id;
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-modal', 'true');
  layer.setAttribute('aria-label', name);
  const modal = el('div', 'bha-modal');
  let closed = false;
  let unregister: () => void = () => {};
  let untrap: () => void = () => {};
  let uncover: () => void = () => {};
  const close = () => {
    if (closed) return;
    closed = true;
    unregister();
    layer.remove();
    uncover();
    untrap();
  };
  const owned = save.shared.items[id] ?? 0;
  const preview = el('p', 'bha-modal__body bha-evitem__preview');
  preview.setAttribute('role', 'status');
  preview.dataset.evPreview = '';
  let can = false;
  let pick = '';
  const pickRow = el('div', 'bha-evitem__row');
  pickRow.dataset.traitPick = '';
  if (kind === 'resetAll') {
    const counted = evCounted(save.evolution);
    const rows = STAT_IDS.filter((s) => counted[s] > 0);
    can = owned > 0 && rows.length > 0 && !evItemLock(save);
    if (owned < 1) preview.textContent = '가진 것이 없다';
    else if (evItemLock(save)) preview.textContent = evItemLock(save)!;
    else if (rows.length === 0) preview.textContent = '깎을 노력치가 없다(상한 밖·계승분은 안 깎임)';
    else preview.replaceChildren(
      ...rows.flatMap((s, i) => [...(i > 0 ? [' · '] : []), el('b', '', statName(s, faction.id)), ` ${fmt(save.evolution.ev[s])} → ${fmt(save.evolution.ev[s] - counted[s])}`]),
      el('br'), el('small', 'bha-faint', `노력치 합 −${fmt(evTotal(counted))} · 1장 사용 (보유 ${owned})`),
    );
  } else {
    // 특성 초기화권 (코딩393, GDD 8-6): 비울 특성 칸 고르기 → [사용] → 빈 칸
    const c = traitResetChoices(save);
    can = c.ok;
    if (!c.ok) preview.textContent = c.reason;
    else {
      const owned = save.evolution.abilities?.owned ?? {};
      const nameOf = (tid: string) => abilityIdLine(tid, owned[tid] ?? 1, faction.id)?.name ?? tid;
      pick = c.ids[0]!;
      const paint = () => preview.replaceChildren(el('b', '', nameOf(pick)), ' 칸을 비운다', el('br'), el('small', 'bha-faint', `빈 칸은 다음 진화 때 새 특성 · 1장 사용 (보유 ${owned2})`));
      const owned2 = save.shared.items[id] ?? 0;
      pickRow.append(el('small', 'bha-faint', '특성'), seg(c.ids.map((tid) => ({ id: tid, label: nameOf(tid) })), pick, (tid) => { pick = tid; paint(); }, { small: true }));
      paint();
    }
  }
  const use = () => {
    close();
    if (kind === 'resetAll') {
      const r = useEvItems(save, id, STAT_IDS[0], 1);
      if (r.ok) showToast({ eyebrow: '가방', title: fixParticles(`${name}을(를) 썼다`), meta: `노력치 합 ${fmt(r.delta)}` }, 0, 2400);
      else showToast({ eyebrow: '가방', title: '쓸 수 없다', meta: r.reason }, 0, 2400);
      if (r.ok) changed();
      return;
    }
    const r = useTraitReset(save, pick);
    if (r.ok) showToast({ eyebrow: '가방', title: fixParticles(`${name}을(를) 썼다`), meta: `${abilityIdLine(r.id, 1, faction.id)?.name ?? r.id} 칸을 비웠다` }, 0, 3200);
    else showToast({ eyebrow: '가방', title: '쓸 수 없다', meta: r.reason }, 0, 2400);
    if (r.ok) changed();
  };
  const useBtn = button({ label: '사용', variant: 'primary', onClick: use });
  useBtn.dataset.act = 'ev-use';
  useBtn.disabled = !can;
  const actions = el('div', 'bha-modal__actions');
  actions.append(button({ label: '닫기', variant: 'ghost', onClick: close }), useBtn);
  modal.append(el('h2', 'bha-modal__title', name), el('p', 'bha-modal__body bha-faint', evItemText(id, faction)), ...(pickRow.childNodes.length ? [pickRow] : []), preview, actions);
  layer.append(modal);
  getOverlayHost().append(layer);
  uncover = coverTutorials(layer);
  untrap = trapModalFocus(layer);
  unregister = registerLayer(layer, close);
  return close;
}
