// 펫 상세 창 (GDD 9-4 v6.377, C.650 — 사용자 2026-12-05 "펫 강화도 가능하게 할거거든? 펫별로. 펫 공격력, 펫 공격속도, 펫 고유 특성 수치, 펫 고유 특성 속도 …
// 펫 공통특성 강화"): 가방 [펫] 탭 카드·장비 탭 펫 칸을 누르면 뜬다. C.793(GDD 9-4 v6.517): 상세 + 강화 한 창(옛 [강화하기] → 강화 창 두 단계 삭제). 왼쪽 그림·이름·친밀도 | 오른쪽 (C.683 v6.411).
// 바꾸면 같은 창을 새 값으로 다시 연다(붕옥 강화 창과 같은 방식). 종족 무관 — 이름은 종족 설정 petNames·statName, 수치는 engine/pet.ts.
import { BALANCE } from '../config/balance';
import type { FactionConfig } from '../engine/faction';
import { affinityOf, petAttackOf, petTraitEnhanceCost, petUniqueNumbers, petUpgradeCost, petWearingTrait, PET_TRAIT_KINDS, PET_UP_KEYS, type PetUpKey } from '../engine/pet';
import { evoExtraPetPower } from '../data/evolution/uniques';
import type { SaveData } from '../game';
import {
  buyPetTrait, choosePet, choosePet2, enhancePetTraitWithGold, equipPetTrait, petAffinityProgress, petAffinityText, petName, petSlotOf, petTraitName, petTraitText, petUniqueName,
  petUniqueHasValue, petUniqueSpeedName, petUniqueText, upgradePetWithGold,
} from '../inventory';
import { button, h, icon } from './bha/dom';
import { itemDialog, moreHint, pixelFit } from './bha/itemUi';
import { showToast } from './bha/nest';
import { pickDialog } from './pickDialog';
import type { PetArtFaction } from './bha/pet';

const PX = BALANCE.provisional.pets;
const pct = (v: number): string => `${Math.round(v * 1000) / 10}%`;

/** 강화 축 이름 (④는 펫마다 유지 시간·주기·타일 확률) */
export function petUpName(id: string, key: PetUpKey): string {
  if (key === 'atk') return '공격력';
  if (key === 'spd') return '공격 속도';
  if (key === 'uval') return '고유 특성 수치';
  const sp = petUniqueSpeedName(id);
  return sp ? `고유 특성 속도(${sp})` : '고유 특성 속도';
}

type Faction = FactionConfig & PetArtFaction;

/** 펫 창 틀 (C.683 GDD 9-4 v6.411 — 사용자 2026-12-07 "펫도 왼쪽에 이미지 띄우고 오른쪽에 설명쓰면 좋잖아. 빈공간이 저리 많은데" · "펫 3안하고 걸음수 이딴거좀 쓰지마라"):
 *  왼쪽 = 큰 펫 그림(투명 여백 빼고 정수 배율 — pixelFit) + '친밀도 n/5' + 진행 막대(숫자 없음) / 오른쪽 = right. 상세 창·강화 창이 같이 쓴다 */
function petFrame(save: SaveData, id: string, art: () => HTMLElement, right: HTMLElement, name?: string, foot?: string): HTMLElement {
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
  left.append(pic, ...(name ? [h('b', 'bha-petframe__name', name)] : []), aff, g, ...(foot ? [h('small', 'bha-petframe__foot', foot)] : []));
  right.classList.add('bha-petframe__right');
  box.append(left, right);
  pixelFit(pic);
  requestAnimationFrame(() => { if (right.isConnected) moreHint(right, box); }); // 오른쪽 칸이 넘치면 바닥 '▼ 더 있음' — 아래 줄이 반쯤 잘린 채 끝나 보이지 않게 (C.809 ui:audit)
  return box;
}

/** 강화 한 줄의 효과 값 (같은 엔진 값 — petAttackOf·petUniqueNumbers). next = 한 단계 올린 값 */
function upValue(carry: { id: string; level: number; up: Record<PetUpKey, number> }, key: PetUpKey, next: boolean): string {
  const c = next ? { ...carry, up: { ...carry.up, [key]: carry.up[key] + 1 } } : carry;
  const sec = (v: number) => `${Math.round(v * 100) / 100}초`;
  if (key === 'atk') return pct(petAttackOf(c)?.fraction ?? 0);
  if (key === 'spd') return sec(petAttackOf(c)?.seconds ?? 0);
  const n = petUniqueNumbers(c);
  if (!n) return '';
  if (key === 'uval') return pct(n.value);
  const sp = BALANCE.provisional.pets.unique[carry.id]?.speed;
  return sp === 'value2' ? pct(n.value2) : sp === 'both' ? `${sec(n.every)}·${sec(n.duration)}` : sec(n.every);
}
/** 효과 '지금 → 다음' 한 줄 (최대면 지금만): 공격력 = '피해 56% → 57%', 공격 속도 = '2초 → 1.96초마다' */
function upEffect(carry: { id: string; level: number; up: Record<PetUpKey, number> }, key: PetUpKey, max: boolean): string {
  const now = upValue(carry, key, false);
  const txt = max ? now : `${now} → ${upValue(carry, key, true)}`;
  return key === 'atk' ? `피해 ${txt}` : key === 'spd' ? `${txt}마다` : txt;
}

/** 펫 창 = 상세 + 강화 한 창 (C.793 GDD 9-4 v6.517 — 사용자 2026-12-10 "펫 강화창 이게 최선임? 그리고 펫 강화 한번 하려면, 가방-장비-팻-펫 클릭-강화하기 클릭이잖아. 존나 길어"):
 *  왼쪽 = 큰 그림 · 이름 · 친밀도 / 오른쪽 = 고유 특성 한 줄 · 강화 4줄(같은 틀 카드: 이름 · +n/최대 · 효과 지금 → 다음 · 같은 폭 [골드 n]/'최대') · 공통 특성 3칸 /
 *  아래 = [닫기] + [데리고 가기/두고 가기]. 바꾸면 같은 창을 새 값으로 다시 연다 */
export function openPetDetail(faction: Faction, save: SaveData, id: string, art: () => HTMLElement, changed: () => void): void {
  const o = save.shared.pets.owned[id];
  if (!o) return;
  const slot = petSlotOf(save, id);
  const on = slot !== 0;
  const locked = save.activeExpedition != null ? '모험 중에는 바꿀 수 없다' : null;
  const level = affinityOf(o.laps);
  const carry = { id, level, up: o.up };
  let close: () => void = () => {};
  const again = () => { close(); changed(); openPetDetail(faction, save, id, art, changed); };
  const fail = (why: string) => showToast({ eyebrow: '펫', title: '할 수 없다', meta: why }, 0, 2400);

  const right = h('div', 'bha-petpane');
  right.dataset.petInfo = '';
  // 고유 특성 한 줄 (2번째 칸이면 피해 배율 한 줄 덧붙임)
  const uniq = h('div', 'bha-petpane__unique');
  uniq.append(h('b', '', `고유 특성 · ${petUniqueName(id, faction.id)}`), h('span', '', petUniqueText(carry, faction)));
  if (slot === 2) uniq.append(h('small', '', `2번째 칸 — 피해 ${Math.round(evoExtraPetPower(save.evolution.formId, save.factionId ?? '') * 100)}%, 특성은 1번째 칸만`));
  right.append(uniq);

  // 강화 4줄 — 같은 틀 카드 (이름 · +n/최대 · 효과 지금 → 다음 · 같은 폭 버튼)
  const ups = h('div', 'bha-petups');
  ups.dataset.petUps = '';
  for (const key of PET_UP_KEYS) {
    const lv = o.up[key];
    const max = PX.upgrade[key].max;
    const none = (key === 'uspd' && petUniqueSpeedName(id) === null) || (key === 'uval' && !petUniqueHasValue(id)); // 콘 ④·요루이치·까마귀 ③ 없음 (C.659)
    const cost = none ? null : petUpgradeCost(key, lv);
    const short = cost !== null && save.shared.tradeCoins < cost;
    const card = h('div', `bha-petup${none ? ' is-none' : ''}`);
    card.dataset.petUpRow = key;
    const name = h('span', 'bha-petup__name', petUpName(id, key));
    const lvl = h('b', `bha-petup__lv${lv > 0 ? ' is-up' : ''}`, `+${lv}/${max}`);
    const eff = h('span', 'bha-petup__eff', none ? '이 펫은 없음' : upEffect(carry, key, cost === null));
    const b = button({ label: none ? '없음' : cost === null ? '최대' : `골드 ${cost}`, size: 'small', variant: none || cost === null ? undefined : 'primary', onClick: () => {
      if (locked) return fail(locked);
      const r = upgradePetWithGold(save, id, key);
      if (!r.ok) return fail(r.reason);
      again();
    } });
    b.classList.add('bha-petup__btn');
    b.dataset.petUp = key;
    if (locked || none || cost === null || short) { b.classList.add('is-disabled'); b.setAttribute('aria-disabled', 'true'); }
    if (short && !locked) b.onclick = () => fail(`골드가 모자라다 (${save.shared.tradeCoins}/${cost})`);
    card.append(name, lvl, eff, b);
    ups.append(card);
  }
  right.append(ups);

  // 공통 특성 3칸 (아래 줄) — 누르면 끼기·빼기·강화·얻기
  const slots = h('div', 'bha-pettraits');
  slots.dataset.petTraits = '';
  for (let i = 0; i < PX.common.slots; i++) {
    const uid = o.slots[i] ?? null;
    const t = uid ? save.shared.pets.traits.find((x) => x.uid === uid) : undefined;
    const b = h('button', `bha-pettrait${t ? '' : ' is-empty'}`) as HTMLButtonElement;
    b.type = 'button';
    b.dataset.petTraitSlot = String(i);
    b.dataset.petTraitRow = String(i);
    if (t) b.append(h('b', 'bha-pettrait__name', `${petTraitName(t.kind, faction.id)} +${t.plus}`), h('small', 'bha-pettrait__text', petTraitText(t.kind, t.plus, faction.id)));
    else b.append(icon('i-plus'), h('small', 'bha-pettrait__text', `공통 특성 ${i + 1}`));
    b.setAttribute('aria-label', `공통 특성 ${i + 1}: ${t ? `${petTraitName(t.kind, faction.id)} +${t.plus}` : '비어 있음'}`);
    b.onclick = () => {
      if (locked) return fail(locked);
      pickTraitSlot(faction, save, id, i, again, fail);
    };
    slots.append(b);
  }
  right.append(slots);

  close = itemDialog({
    heading: '펫', id: `pet-${id}`, name: petName(id, faction), art: art(), lock: locked, cls: 'bha-petmodal',
    desc: '',
    content: [petFrame(save, id, art, right, petName(id, faction), `가진 골드 ${save.shared.tradeCoins}`)],
    actions: [
      {
        key: on ? 'leave' : 'take', label: () => (on ? '두고 가기' : '데리고 가기'), variant: on ? 'ghost' : 'primary', disabled: locked !== null, // 데리고 가기 = 주 버튼 (C.772)
        onClick: () => { close(); if (slot === 2 ? choosePet2(save, null) : choosePet(save, on ? null : id)) changed(); },
      },
    ],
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
