// 펫 상세 창 (GDD 9-4 v6.377, C.650 — 사용자 2026-12-05 "펫 강화도 가능하게 할거거든? 펫별로. 펫 공격력, 펫 공격속도, 펫 고유 특성 수치, 펫 고유 특성 속도 …
// 펫 공통특성 강화"): 가방 장비 탭 펫 카드·펫 칸을 누르면 뜬다. 상세 = 값만 + [강화하기] → 펫 강화 창(강화 4줄·공통 특성 3칸, C.677 GDD 9-4 v6.404). 두 창 = 왼쪽 그림·친밀도 막대 | 오른쪽 (C.683 v6.411).
// 바꾸면 같은 창을 새 값으로 다시 연다(붕옥 강화 창과 같은 방식). 종족 무관 — 이름은 종족 설정 petNames·statName, 수치는 engine/pet.ts.
import { BALANCE } from '../config/balance';
import type { FactionConfig } from '../engine/faction';
import { affinityOf, petAttackOf, petTraitEnhanceCost, petUpgradeCost, petWearingTrait, PET_TRAIT_KINDS, PET_UP_KEYS, type PetUpKey } from '../engine/pet';
import { evoExtraPetPower } from '../data/evolution/uniques';
import type { SaveData } from '../game';
import {
  buyPetTrait, choosePet, choosePet2, enhancePetTraitWithGold, equipPetTrait, petAffinityProgress, petAffinityText, petName, petSlotOf, petTraitName, petTraitText, petUniqueName,
  petUniqueHasValue, petUniqueSpeedName, petUniqueText, upgradePetWithGold,
} from '../inventory';
import { button, h, icon } from './bha/dom';
import { itemDialog, pixelFit } from './bha/itemUi';
import { showToast } from './bha/nest';
import { pickDialog } from './pickDialog';
import type { PetArtFaction } from './bha/pet';

const PX = BALANCE.provisional.pets;
const pct = (v: number): string => `${Math.round(v * 1000) / 10}%`;

/** 상세 줄 하나 (붕옥 상세와 같은 모양) — right 가 있으면 값 옆 버튼 */
function row(label: string, value: string | Node, mod?: 'good' | 'bad' | 'em', right?: HTMLElement): HTMLElement {
  const r = h('div', `bha-hgrow${mod ? ` bha-hgrow--${mod}` : ''}`);
  const v = h('span', 'bha-hgrow__value');
  v.append(value);
  r.append(h('span', 'bha-hgrow__label', label), v);
  if (right) r.append(right);
  return r;
}

/** 강화 축 이름 (④는 펫마다 유지 시간·주기·타일 확률) */
export function petUpName(id: string, key: PetUpKey): string {
  if (key === 'atk') return '공격력';
  if (key === 'spd') return '공격 속도';
  if (key === 'uval') return '고유 특성 수치';
  const sp = petUniqueSpeedName(id);
  return sp ? `고유 특성 속도(${sp})` : '고유 특성 속도';
}

/** 펫 공격 한 줄: '일반 공격 × 40% · 2초마다' (GDD 14절 용어) */
function attackText(carry: Parameters<typeof petAttackOf>[0]): string {
  const pa = petAttackOf(carry);
  return pa ? `일반 공격 × ${pct(pa.fraction)} · ${Math.round(pa.seconds * 100) / 100}초마다` : '';
}

type Faction = FactionConfig & PetArtFaction;

/** 펫 창 틀 (C.683 GDD 9-4 v6.411 — 사용자 2026-12-07 "펫도 왼쪽에 이미지 띄우고 오른쪽에 설명쓰면 좋잖아. 빈공간이 저리 많은데" · "펫 3안하고 걸음수 이딴거좀 쓰지마라"):
 *  왼쪽 = 큰 펫 그림(투명 여백 빼고 정수 배율 — pixelFit) + '친밀도 n/5' + 진행 막대(숫자 없음) / 오른쪽 = right. 상세 창·강화 창이 같이 쓴다 */
function petFrame(save: SaveData, id: string, art: () => HTMLElement, right: HTMLElement): HTMLElement {
  const box = h('div', 'bha-petframe');
  const left = h('div', 'bha-petframe__left');
  const pic = h('div', 'bha-petframe__art');
  pic.append(art());
  const aff = h('div', 'bha-petframe__aff');
  aff.append(h('b', '', petAffinityText(save, id)));
  const g = h('div', 'bha-gauge bha-petframe__gauge');
  g.dataset.petAffinity = '';
  const fill = h('i', '');
  fill.style.right = `${Math.round((1 - petAffinityProgress(save, id)) * 1000) / 10}%`;
  g.append(fill);
  left.append(pic, aff, g);
  right.classList.add('bha-petframe__right');
  box.append(left, right);
  pixelFit(pic);
  return box;
}

/** 값 카드 (상세 창 오른쪽): 라벨 · 값(색) · 한 줄 설명(3줄까지) */
function valueCard(label: string, value: string, mod: 'good' | 'em' | 'empty', text?: string, wide = false): HTMLElement {
  const c = h('div', `bha-petcard bha-petcard--${mod}${wide ? ' is-wide' : ''}`);
  c.append(h('small', 'bha-petcard__label', label), h('b', 'bha-petcard__value', value));
  if (text) c.append(h('span', 'bha-petcard__text', text));
  return c;
}

/** 펫 상세 창 (GDD 9-4 v6.404 — 사용자 2026-12-07 "펫도, 스텟만 띄우고, 강화하기 버튼 만들어서 그거 누르면 펫 강화창으로 옮겨."):
 *  펫 공격·고유 특성·친밀도·공통 특성 3칸 값만 + [강화하기](→ 펫 강화 창)·[데리고 가기/두고 가기] */
export function openPetDetail(faction: Faction, save: SaveData, id: string, art: () => HTMLElement, changed: () => void): void {
  const o = save.shared.pets.owned[id];
  if (!o) return;
  const slot = petSlotOf(save, id);
  const on = slot !== 0;
  const locked = save.activeExpedition != null ? '모험 중에는 바꿀 수 없다' : null;
  const level = affinityOf(o.laps);
  const carry = { id, level, up: o.up };
  let close: () => void = () => {};

  // 오른쪽 = 값 카드: 펫 공격 · 고유 특성(넓게) + 공통 특성 1~3(작게, 빈 칸 '비어 있음')
  const info = h('div', 'bha-petcards');
  info.dataset.petInfo = '';
  const second = slot === 2 ? ` · 2번째 칸(피해 ${Math.round(evoExtraPetPower(save.evolution.formId, save.factionId ?? '') * 100)}%, 특성은 1번째 칸만)` : '';
  info.append(
    valueCard('펫 공격', `${attackText(carry)}${second}`, 'em', undefined, true),
    valueCard(`고유 특성 · ${petUniqueName(id, faction.id)}`, petUniqueText(carry, faction), 'good', undefined, true),
  );
  for (let i = 0; i < PX.common.slots; i++) {
    const uid = o.slots[i] ?? null;
    const t = uid ? save.shared.pets.traits.find((x) => x.uid === uid) : undefined;
    const c = t ? valueCard(`공통 특성 ${i + 1}`, `${petTraitName(t.kind, faction.id)} +${t.plus}`, 'good', petTraitText(t.kind, t.plus, faction.id)) : valueCard(`공통 특성 ${i + 1}`, '비어 있음', 'empty');
    c.dataset.petTraitRow = String(i);
    info.append(c);
  }

  close = itemDialog({
    heading: '펫', id: `pet-${id}`, name: petName(id, faction), art: art(), lock: locked, cls: 'bha-petmodal',
    desc: '',
    content: [petFrame(save, id, art, info)],
    actions: [
      { key: 'upgrade', label: () => '강화하기', variant: 'primary', onClick: () => { close(); openPetUpgrade(faction, save, id, art, changed); } },
      {
        key: on ? 'leave' : 'take', label: () => (on ? '두고 가기' : '데리고 가기'), variant: on ? 'ghost' : 'primary', disabled: locked !== null, // 데리고 가기 = 주 버튼 (C.772)
        onClick: () => { close(); if (slot === 2 ? choosePet2(save, null) : choosePet(save, on ? null : id)) changed(); },
      },
    ],
  });
}

/** 펫 강화 창 (GDD 9-4 v6.404): 강화 4줄(골드) + 공통 특성 3칸(누르면 끼기·빼기·강화·얻기). [뒤로] = 펫 상세 창. 바꾸면 같은 창을 새 값으로 다시 연다 */
export function openPetUpgrade(faction: Faction, save: SaveData, id: string, art: () => HTMLElement, changed: () => void): void {
  const o = save.shared.pets.owned[id];
  if (!o) return;
  const locked = save.activeExpedition != null ? '모험 중에는 바꿀 수 없다' : null;
  let close: () => void = () => {};
  const again = () => { close(); changed(); openPetUpgrade(faction, save, id, art, changed); };
  const fail = (why: string) => showToast({ eyebrow: '펫', title: '할 수 없다', meta: why }, 0, 2400);

  // ── 강화 4줄 ──
  const ups = h('div', 'bha-hgrows bha-petups');
  ups.dataset.petUps = '';
  for (const key of PET_UP_KEYS) {
    const lv = o.up[key];
    const max = PX.upgrade[key].max;
    const none = (key === 'uspd' && petUniqueSpeedName(id) === null) || (key === 'uval' && !petUniqueHasValue(id)); // 콘 ④·요루이치·까마귀 ③ 없음 (C.659)
    const cost = none ? null : petUpgradeCost(key, lv);
    const short = cost !== null && save.shared.tradeCoins < cost;
    const b = button({ label: none ? '없음' : cost === null ? '최대' : `골드 ${cost}`, size: 'small', variant: short || cost === null ? 'ghost' : 'primary', onClick: () => {
      const r = upgradePetWithGold(save, id, key);
      if (!r.ok) return fail(r.reason);
      again();
    } });
    b.dataset.petUp = key;
    if (locked || none || cost === null || short) { b.classList.add('is-disabled'); b.setAttribute('aria-disabled', 'true'); }
    const step = Math.round(PX.upgrade[key].step * 100);
    const what = none ? '이 펫은 없음' : key === 'atk' ? `피해 +${step}%씩` : key === 'spd' ? `간격 ÷(1+${step}%)씩` : key === 'uval' ? `수치 +${step}%씩` : `+${step}%씩`;
    b.title = `${petUpName(id, key)} — 단계마다 ${what}`;
    const r = row(petUpName(id, key), `+${lv}/${max}`, lv > 0 ? 'good' : undefined, b);
    r.title = b.title;
    ups.append(r);
  }

  // ── 공통 특성 3칸 (빈 칸 = + 아이콘만, 설명 글 없음) ──
  const slots = h('div', 'bha-wpengraves bha-pettraits');
  slots.dataset.petTraits = '';
  for (let i = 0; i < PX.common.slots; i++) {
    const uid = o.slots[i] ?? null;
    const t = uid ? save.shared.pets.traits.find((x) => x.uid === uid) : undefined;
    const b = h('button', `bha-eqslot bha-wpengrave${t ? '' : ' is-empty'}`) as HTMLButtonElement;
    b.type = 'button';
    b.dataset.petTraitSlot = String(i);
    b.append(icon(t ? 'i-rare' : 'i-plus'));
    if (t) b.append(h('span', 'bha-eqslot__name', `+${t.plus}`));
    const label = t ? `${petTraitName(t.kind, faction.id)} +${t.plus}` : '비어 있음';
    b.setAttribute('aria-label', `공통 특성 ${i + 1}: ${label}`);
    b.title = label;
    b.onclick = () => {
      if (locked) return fail(locked);
      pickTraitSlot(faction, save, id, i, again, fail);
    };
    const cell = h('div', 'bha-wpengraves__cell');
    if (t) {
      const txt = h('small', 'bha-wpengraves__text');
      txt.append(h('b', '', petTraitName(t.kind, faction.id)), document.createElement('br'), petTraitText(t.kind, t.plus, faction.id));
      cell.append(b, txt);
    } else cell.append(b);
    slots.append(cell);
  }

  close = itemDialog({
    heading: '펫 강화', id: `pet-up-${id}`, name: petName(id, faction), art: art(), lock: locked, cls: 'bha-petmodal',
    desc: '',
    content: [petFrame(save, id, art, (() => {
      const r = h('div', 'bha-stack');
      r.append(h('b', 'bha-small', `강화 (골드, 실패 없음) · 가진 골드 ${save.shared.tradeCoins}`), ups, h('b', 'bha-small', `공통 특성 (${PX.common.slots}칸 · 최대 +${PX.common.maxPlus})`), slots);
      return r;
    })())],
    actions: [{ key: 'back', label: () => '뒤로', variant: 'ghost', onClick: () => { close(); openPetDetail(faction, save, id, art, changed); } }],
  });
}

/** 공통 특성 칸 하나: 낀 것 강화·빼기 + 가진 다른 특성 끼기(다른 펫 것이면 옮겨 옴) + [새로 얻기] */
function pickTraitSlot(faction: Faction, save: SaveData, petId: string, slot: number, again: () => void, fail: (why: string) => void): void {
  const ps = save.shared.pets;
  const cur = ps.owned[petId]?.slots[slot] ?? null;
  const curT = cur ? ps.traits.find((x) => x.uid === cur) : undefined;
  const name = (kind: string, plus: number) => `${petTraitName(kind, faction.id)} +${plus}`;
  const options: { key: string; label: string; onPick: () => void }[] = [];
  if (curT) {
    const cost = petTraitEnhanceCost(curT.plus);
    options.push({ key: 'enhance', label: cost === null ? `${name(curT.kind, curT.plus)} — 최대 강화` : `강화 → +${curT.plus + 1} · 골드 ${cost} (${petTraitText(curT.kind, curT.plus + 1, faction.id)})`, onPick: () => {
      const r = enhancePetTraitWithGold(save, curT.uid);
      if (!r.ok) return fail(r.reason);
      again();
    } });
    options.push({ key: 'out', label: `빼기 — ${name(curT.kind, curT.plus)}`, onPick: () => { const r = equipPetTrait(save, petId, slot, null); if (!r.ok) return fail(r.reason); again(); } });
  }
  const others = ps.traits.filter((t) => t.uid !== cur).sort((a, b) => b.plus - a.plus || a.kind.localeCompare(b.kind));
  for (const t of others) {
    const wearer = petWearingTrait(ps, t.uid);
    const where = wearer === petId ? ' (이 펫 다른 칸 — 이 칸으로 옮긴다)' : wearer ? ` (지금 ${petName(wearer, faction)} 칸 — 옮겨 온다)` : '';
    options.push({ key: `t:${t.uid}`, label: `끼기 — ${name(t.kind, t.plus)} · ${petTraitText(t.kind, t.plus, faction.id)}${where}`, onPick: () => {
      const r = equipPetTrait(save, petId, slot, t.uid);
      if (!r.ok) return fail(r.reason);
      again();
    } });
  }
  options.push({ key: 'buy', label: `새로 얻기 — 종류를 고른다 · 골드 ${PX.common.getGold}`, onPick: () => buyTrait(faction, save, petId, slot, again, fail) });
  pickDialog({
    title: `공통 특성 ${slot + 1}`,
    body: `${curT ? `지금: ${name(curT.kind, curT.plus)}` : '빈 칸'} · 모든 펫이 같이 쓰는 특성 — 다른 펫에 낀 것을 고르면 옮겨 온다. 부활은 한 펫에 1개만.`,
    options,
    cls: options.length > 3 ? 'bha-shoppick--two' : undefined,
  });
}

/** 공통 특성 새로 얻기: 종류를 고르면 골드를 내고 얻어 이 칸에 바로 낀다 */
function buyTrait(faction: Faction, save: SaveData, petId: string, slot: number, again: () => void, fail: (why: string) => void): void {
  pickDialog({
    title: '공통 특성 얻기',
    body: `골드 ${PX.common.getGold} · 얻으면 이 칸에 바로 낀다 (가진 골드 ${save.shared.tradeCoins})`,
    options: PET_TRAIT_KINDS.map((kind) => ({ key: `k:${kind}`, label: `${petTraitName(kind, faction.id)} — ${petTraitText(kind, 0, faction.id)}`, onPick: () => {
      const r = buyPetTrait(save, kind, petId);
      if (!r.ok) return fail(r.reason);
      const e = equipPetTrait(save, petId, slot, r.uid);
      if (!e.ok) showToast({ eyebrow: '펫', title: '얻었다 — 칸에는 못 낌', meta: e.reason }, 0, 2400);
      again();
    } })),
    cls: 'bha-shoppick--two',
  });
}
