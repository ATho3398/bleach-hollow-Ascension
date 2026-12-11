// 펫 상세 창 (GDD 9-4 v6.377, C.650 — 사용자 2026-12-05 "펫 강화도 가능하게 할거거든? 펫별로. 펫 공격력, 펫 공격속도, 펫 고유 특성 수치, 펫 고유 특성 속도 …
// 펫 공통특성 강화"): 가방 [펫] 탭 카드·장비 탭 펫 칸을 누르면 뜬다. C.793(GDD 9-4 v6.517): 상세 + 강화 한 창(옛 [강화하기] → 강화 창 두 단계 삭제). 왼쪽 그림·이름·친밀도 | 오른쪽 (C.683 v6.411).
// 바꾸면 같은 창을 새 값으로 다시 연다(붕옥 강화 창과 같은 방식). 종족 무관 — 이름은 종족 설정 petNames·statName, 수치는 engine/pet.ts.
import { BALANCE } from '../config/balance';
import type { FactionConfig } from '../engine/faction';
import { affinityOf, petAttackOf, petTraitEnhanceCost, petUniqTracks, petUpgradeCostTo, petUpMax, petWearingTrait, PET_TRAIT_KINDS, PET_UP_KEYS, type PetUpKey } from '../engine/pet';
import { BULK_STEPS, bulkStepTarget } from './bha/bulkEnhance';
import { evoExtraPetPower } from '../data/evolution/uniques';
import type { SaveData } from '../game';
import {
  buyPetTrait, choosePet, choosePet2, enhancePetTraitWithGold, equipPetTrait, petAffinityProgress, petAffinityText, petName, petSlotOf, petTraitName, petTraitText, petUniqueName,
  petUniqueText, upgradePetBulk,
} from '../inventory';
import { button, h, icon } from './bha/dom';
import { itemDialog, moreHint, pixelFit } from './bha/itemUi';
import { showToast } from './bha/nest';
import { pickDialog } from './pickDialog';
import type { PetArtFaction } from './bha/pet';

const PX = BALANCE.provisional.pets;
const pct = (v: number): string => `${Math.round(v * 1000) / 10}%`;

/** 강화 축 이름 (C.820 GDD 9-4 v6.538 — 사용자 2026-12-10 "펫 공격력, 펫 공격속도로 이름 바꾸고"): 고유 특성 = 수치·속도 한 축 */
export function petUpName(_id: string, key: PetUpKey): string {
  return key === 'atk' ? '펫 공격력' : key === 'spd' ? '펫 공격 속도' : '고유 특성';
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

type PetCarryUp = { id: string; level: number; up: Record<PetUpKey, number> };
/** 축 하나의 효과 글 (같은 엔진 값 — petAttackOf·petUniqueText). 펫 공격력 = '피해 56%', 펫 공격 속도 = '2초마다', 고유 특성 = 설명 그대로 */
export function petUpValue(carry: PetCarryUp, key: PetUpKey, faction: { id: string }): string {
  if (key === 'atk') return `피해 ${pct(petAttackOf(carry)?.fraction ?? 0)}`;
  if (key === 'spd') return `${Math.round((petAttackOf(carry)?.seconds ?? 0) * 100) / 100}초마다`;
  return petUniqueText(carry, faction);
}
const withUp = (carry: PetCarryUp, key: PetUpKey, lv: number): PetCarryUp => ({ ...carry, up: { ...carry.up, [key]: lv } });
/** 이 펫에서 이 축을 강화할 수 있나 (고유 특성 = 옛 수치·속도 축이 하나라도 있을 때 — 요루이치·까마귀 = 속도만, 콘 = 수치만) */
const canUp = (id: string, key: PetUpKey): boolean => key !== 'uniq' || petUniqTracks(id) > 0;

/** 펫 창 = 상세 + 강화 한 창 (C.793 GDD 9-4 v6.517 — 사용자 2026-12-10 "펫 강화창 이게 최선임? 그리고 펫 강화 한번 하려면, 가방-장비-팻-펫 클릭-강화하기 클릭이잖아. 존나 길어"):
 *  왼쪽 = 큰 그림 · 이름 · 친밀도 / 오른쪽 = 고유 특성 한 줄 · 강화 4줄(같은 틀 카드: 이름 · +n/최대 · 효과 지금 → 다음 · 같은 폭 [골드 n]/'최대') · 공통 특성 3칸 /
 *  아래 = [닫기] + [데리고 가기/두고 가기]. 바꾸면 같은 창을 새 값으로 다시 연다 */
export function openPetDetail(faction: Faction, save: SaveData, id: string, art: () => HTMLElement, changed: () => void, instant = false): void {
  const o = save.shared.pets.owned[id];
  if (!o) return;
  const slot = petSlotOf(save, id);
  const on = slot !== 0;
  const locked = save.activeExpedition != null ? '모험 중에는 바꿀 수 없다' : null;
  const level = affinityOf(o.laps);
  const carry = { id, level, up: o.up };
  let close: () => void = () => {};
  const again = () => { close(); changed(); openPetDetail(faction, save, id, art, changed, true); }; // 같은 창 새 값 — 애니메이션 없이 (C.823 깜빡임 0)
  const fail = (why: string) => showToast({ eyebrow: '펫', title: '할 수 없다', meta: why }, 0, 2400);

  const right = h('div', 'bha-petpane');
  right.dataset.petInfo = '';
  // 고유 특성 칸 = 단계 + 지금 효과 → 다음 효과 (C.820 — 사용자 2026-12-10 "고유특성 설명칸에다가 강화도 달아놓으면")
  const uMax = petUpMax('uniq');
  const uniq = h('div', 'bha-petpane__unique');
  uniq.dataset.petUpRow = 'uniq';
  const uHead = h('div', 'bha-petpane__uhead');
  uHead.append(h('b', '', `고유 특성 · ${petUniqueName(id, faction.id)}`), h('b', `bha-petup__lv${o.up.uniq > 0 ? ' is-up' : ''}`, canUp(id, 'uniq') ? `+${o.up.uniq}/${uMax}` : '강화 없음'));
  uniq.append(uHead, h('span', '', petUniqueText(carry, faction)));
  if (canUp(id, 'uniq') && o.up.uniq < uMax) uniq.append(h('small', 'bha-petpane__next', `→ +${o.up.uniq + 1}: ${petUniqueText(withUp(carry, 'uniq', o.up.uniq + 1), faction)}`));
  if (slot === 2) uniq.append(h('small', '', `2번째 칸 — 피해 ${Math.round(evoExtraPetPower(save.evolution.formId, save.factionId ?? '') * 100)}%, 특성은 1번째 칸만`));
  right.append(uniq);

  // 펫 공격력 · 펫 공격 속도 = 단계·지금 값만 (강화는 아래 [펫 강화] 일괄 창 — C.820)
  const ups = h('div', 'bha-petups');
  ups.dataset.petUps = '';
  for (const key of ['atk', 'spd'] as const) {
    const lv = o.up[key];
    const card = h('div', 'bha-petup');
    card.dataset.petUpRow = key;
    card.append(h('span', 'bha-petup__name', petUpName(id, key)), h('b', `bha-petup__lv${lv > 0 ? ' is-up' : ''}`, `+${lv}/${petUpMax(key)}`), h('span', 'bha-petup__eff', petUpValue(carry, key, faction)));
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
    heading: '펫', id: `pet-${id}`, name: petName(id, faction), art: art(), lock: locked, cls: 'bha-petmodal', instant,
    desc: '',
    content: [petFrame(save, id, art, right, petName(id, faction), `가진 골드 ${save.shared.tradeCoins}`)],
    actions: [
      // [펫 강화] = 일괄 강화 창 (C.820 — 사용자 2026-12-10 "펫 강화 버튼 만들어서, 누르면 그냥 일괄로 강화되게 해라")
      { key: 'pet-enhance', label: () => '펫 강화', variant: 'primary', disabled: locked !== null, note: locked ?? undefined, onClick: () => { close(); openPetBulk(faction, save, id, art, changed); } },
      {
        key: on ? 'leave' : 'take', label: () => (on ? '두고 가기' : '데리고 가기'), variant: on ? 'ghost' : 'primary', disabled: locked !== null, // 데리고 가기 = 주 버튼 (C.772)
        onClick: () => { close(); if (slot === 2 ? choosePet2(save, null) : choosePet(save, on ? null : id)) changed(); },
      },
    ],
  });
}

/** 펫 일괄 강화 창 (C.820 GDD 9-4 v6.538): 공용 일괄 강화 창과 같은 목표 버튼 [<<][<10][<] +n [>][10>][>>] 을 축마다 한 줄 —
 *  펫 공격력 · 펫 공격 속도 · 고유 특성(수치·속도 같이) 각각 목표 단계 · 효과 지금 → 목표 · 합계 골드 / 가진 골드 · [강화] 한 번에(upgradePetBulk). [취소] = 펫 창으로 */
export function openPetBulk(faction: Faction, save: SaveData, id: string, art: () => HTMLElement, changed: () => void): void {
  const o = save.shared.pets.owned[id];
  if (!o) return;
  const carry: PetCarryUp = { id, level: affinityOf(o.laps), up: o.up };
  const keys = PET_UP_KEYS.filter((k) => canUp(id, k));
  const target: Record<PetUpKey, number> = { ...o.up };
  const total = () => keys.reduce((a, k) => a + (petUpgradeCostTo(k, o.up[k], target[k], id) ?? 0), 0);
  const rows = h('div', 'bha-petbulk');
  const sum = h('p', 'bha-petbulk__sum');
  let confirmBtn: HTMLButtonElement | null = null;
  const draw = () => {
    rows.replaceChildren(...keys.map((k) => {
      const max = petUpMax(k);
      const row = h('div', 'bha-petbulk__row');
      row.dataset.petBulk = k;
      const pick = h('div', 'bha-bulk__pick');
      const mid = h('div', 'bha-bulk__mid');
      const num = h('b', 'bha-bulk__num bha-num', `+${target[k]}`);
      num.dataset.target = String(target[k]);
      mid.append(num);
      const btn = (d: (typeof BULK_STEPS)[number]) => {
        const b = button({ label: d.label, size: 'small', onClick: () => { target[k] = bulkStepTarget(target[k], o.up[k], max, d.key); draw(); } });
        b.classList.add('bha-bulk__step');
        b.setAttribute('aria-label', `${petUpName(id, k)} ${d.aria}`);
        b.dataset.bulkStep = d.key;
        b.disabled = d.side < 0 ? target[k] <= o.up[k] : target[k] >= max;
        return b;
      };
      pick.append(...BULK_STEPS.slice(0, 3).map(btn), mid, ...BULK_STEPS.slice(3).map(btn));
      const now = petUpValue(carry, k, faction);
      const next = petUpValue(withUp(carry, k, target[k]), k, faction);
      // 같은 머리·꼬리는 한 번만: '피해 56% → 66%' · '2초 → 1.8초마다'
      const eff = target[k] <= o.up[k] ? now : k === 'atk' ? `${now} → ${next.replace(/^피해 /, '')}` : k === 'spd' ? `${now.replace(/마다$/, '')} → ${next}` : `${now} → ${next}`;
      const name = h('div', 'bha-petbulk__name');
      name.append(h('b', '', petUpName(id, k)), h('small', '', `지금 +${o.up[k]}/${max}`));
      row.append(name, pick, h('span', 'bha-petbulk__eff', eff));
      return row;
    }));
    const t = total();
    sum.replaceChildren(`골드 ${t} / 가진 골드 ${save.shared.tradeCoins}`);
    sum.classList.toggle('is-short', t > save.shared.tradeCoins);
    if (confirmBtn) {
      const off = t === 0 || t > save.shared.tradeCoins;
      confirmBtn.classList.toggle('is-disabled', off);
      confirmBtn.setAttribute('aria-disabled', String(off));
    }
  };
  draw();
  let close: () => void = () => {};
  let done = false;
  close = itemDialog({
    heading: '펫 강화', id: `pet-bulk-${id}`, name: petName(id, faction), desc: '', art: art(), cls: 'bha-bulkmodal bha-petbulkmodal', closeLabel: '취소',
    content: [rows, sum],
    actions: [{ key: 'bulk-enhance', label: () => '강화', variant: 'primary', onClick: () => {
      const t = total();
      if (t === 0) return showToast({ eyebrow: '펫', title: '올릴 단계를 고른다' }, 0, 2000);
      const r = upgradePetBulk(save, id, target);
      if (!r.ok) return showToast({ eyebrow: '펫', title: '강화할 수 없다', meta: r.reason }, 0, 2400);
      done = true;
      close(); changed(); openPetDetail(faction, save, id, art, changed);
    } }],
    onClose: () => { if (!done) openPetDetail(faction, save, id, art, changed); }, // [취소]·× = 펫 창으로
  });
  confirmBtn = document.querySelector<HTMLButtonElement>(`[data-item-dialog="pet-bulk-${id}"] [data-act="bulk-enhance"]`);
  draw();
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
