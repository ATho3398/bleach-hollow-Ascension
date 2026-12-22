// 물건 창·쓰기 연출 (lcdScreens.ts 에서 나눔, C.940)

import { traitCondLabel, traitCondOn, type TraitCond } from '../../engine/evolution/traitPool';
import { roomOf, type FactionConfig } from '../../engine/faction';
import { BALANCE } from '../../config/balance';
import { artSkinOf, type SaveData, artTierIndexOf } from '../../game';
import { homeHp, homeMaxHp } from '../../home';
import { nestShown, riseFrom, statusFillFx, type GaugeShown } from '../bha/statusBox';
import { changeItems } from '../bha/changeNote';
import { changedKeys } from '../bha/gaugeBlink';
import { roomCharArt } from '../bha/room';
import { choosePet, choosePet2, equipInventoryItem, setBattleItem, unequipInventoryItem, useInventoryItem, overfedToastTitle, type InventoryEntry } from '../../inventory';
import { battleSlotName, openGear, openPet } from '../equipView';
import { fixParticles } from '../../engine/josa';
import { getCosmetic, ITEM_CATEGORY_NAMES } from '../../data/shop';
import { imageArt, itemDialog } from '../bha/itemUi';
import { h } from '../bha/dom';
import { evItemDialog } from '../evItemDialog';
import { isEvItem } from '../../engine/evItems';
import { showToast } from '../bha/nest';
import { statusChips } from '../bha/roomLogic';
import { BAG_GROUPS, bagGroupOf, cardDetailOf } from './bagGroups';

/**
 * 아이템 쓰기 연출 (GDD 132장 3 · 201장): 상태창이 가려진 가방 화면이라 머리 위 상태창(같은 박스 + 발밑 체력 막대)을 잠깐 띄워
 * 오른 값이 0.8초 동안 차오르게 한다(회복 수치 글자 없음). 바뀐 값이 없으면(구급상자 등) false — 부르는 쪽이 예전처럼 알림 띠
 */
function useFx(faction: FactionConfig, save: SaveData, e: InventoryEntry, itemArt: HTMLElement, before: GaugeShown): boolean {
  const to = nestShown(save.nest, homeHp(save).fraction);
  const from = riseFrom(before, to);
  // 바뀐 값(오름·내림 — 광기 내림 약 등)이 있으면 상태창을 띄워 그 막대·아이콘만 깜빡임 (GDD 208장 3·4). 오른 값만 차오른다.
  // 상태창 창 제목('…을(를) 썼다')이 알림 띠와 같은 말이고 자리(화면 위 가운데)도 같아 겹치므로, 창을 띄우면 띠는 없다. 바뀐 값이 없으면(구급상자 등) 아무것도 안 띄운다 (GDD 233장 5)
  const blink = changedKeys(before, to);
  if (!from && blink.length === 0) return false;
  const src = roomCharArt(roomOf(faction, save.wear.talk), faction.id, artTierIndexOf(save), artSkinOf(save)).src;
  statusFillFx({ title: fixParticles(`${e.name}을(를) 썼습니다`), art: src ? imageArt(src) : (itemArt.cloneNode(true) as HTMLElement), chips: () => statusChips(save.nest, faction), from: from ?? to, to, maxHp: homeMaxHp(save), owner: save.nest, blink, note: changeItems(before, to, faction, blink) }); // 바뀐 값 칩 (GDD 209장)
  return true;
}

/** 보관함 카드 상세 창: 쓰기·장착·해제 (GDD 86장 5번) */
export function openItem(faction: FactionConfig, save: SaveData, e: InventoryEntry, art: HTMLElement, changed: () => void): void {
  if (e.gear) return openGear(faction, save, e.id, changed);
  if (e.category === 'pet') return openPet(faction, save, e.id, changed); // 펫 = 상세 + 강화 한 창 (C.793)
  const actions: Parameters<typeof itemDialog>[0]['actions'] = [];
  let close: () => void = () => {};
  if (e.action === 'use') {
    actions.push({
      key: 'use', label: () => '사용', disabled: e.lock !== null,
      onClick: () => {
        close();
        if (isEvItem(e.id)) return void evItemDialog(faction, save, e.id, changed); // 노력치 초기화권·책 = 사용 창 (GDD 8-1 v6.266, C.582)
        const before = nestShown(save.nest, homeHp(save).fraction);
        const r = useInventoryItem(save, faction, e.id);
        // 오른 값이 있으면 상태창 차오름만 (GDD 201장 2: 회복 수치 알림 없음). '사용' 확인 알림은 뺐다 (GDD 233장 5) — 뱉음·못 씀만 알림 띠 (233장 6)
        // 상태이상을 풀었을 때만 알림 한 줄 '○○이(가) 풀렸다' (GDD 234장 1) — 상태창(차오름)이 같은 자리에 뜨면 겹치지 않게 띠만
        if (r.ok && r.cured?.length) showToast({ eyebrow: '가방', title: fixParticles(`${r.cured.join('·')}이(가) 풀렸습니다`) }, 0, 2400);
        else if (r.ok && r.overfed) showToast({ eyebrow: '가방', title: overfedToastTitle() }, 0, 3200); // 과식 (C.915, GDD 3-5 v6.631)
        else if (r.ok) useFx(faction, save, e, art, before);
        else showToast({ eyebrow: '가방', title: '쓸 수 없습니다', meta: r.reason }, 0, 2400);
        if (r.ok) changed();
      },
    });
  } else if (e.action === 'take' || e.action === 'leave') {
    const on = e.action === 'take';
    actions.push({
      key: on ? 'take' : 'leave', label: () => (on ? '데리고 가기' : '두고 가기'), variant: on ? 'primary' : 'ghost', disabled: e.lock !== null,
      onClick: () => {
        close();
        if (!on && save.shared.pets.active2 === e.id ? choosePet2(save, null) : choosePet(save, on ? e.id : null)) changed(); // 데리고 다님·두고 감 알림은 뺐다 (GDD 233장 5) · 2번째 칸(C.506)
      },
    });
  } else if (e.action === 'equip' || e.action === 'unequip') {
    const on = e.action === 'equip';
    actions.push({
      key: on ? 'equip' : 'unequip', label: () => (on ? '장착' : '해제'), variant: on ? 'primary' : 'ghost',
      onClick: () => {
        close();
        if (on ? equipInventoryItem(save, e.id) : unequipInventoryItem(save, e.id)) changed();
      },
    });
  }
  // 전투 소모품 칸 넣기·빼기 (GDD 193장 9 — 장비 탭 '전투 소모품' 분류를 없애고 여기 한 곳에서): 원정 중에는 못 바꾼다(장비와 같이)
  if (e.battleSlot) {
    const slot = battleSlotName(faction);
    const inSlot = e.battleSlot.inSlot;
    const lock = save.activeExpedition != null ? '모험 중에는 바꿀 수 없습니다' : null;
    actions.push({
      key: inSlot ? 'battle-out' : 'battle-in', label: () => (inSlot ? `${slot} 칸에서 빼기` : `${slot} 칸에 넣기`), variant: inSlot ? 'ghost' : actions.length > 0 ? undefined : 'primary', disabled: lock !== null,
      note: lock ?? undefined,
      onClick: () => {
        close();
        if (setBattleItem(save, inSlot ? null : e.id)) changed(); // 넣음·뺌 알림은 뺐다 (GDD 233장 5)
      },
    });
  }
  close = itemDialog({
    // 상세 창은 자세한 수치(detail), 목록 칸만 짧은 한 줄(brief) — GDD 159장 25. 머리 = 소모품 칸 이름(음식·약·전투 소모품)
    id: e.id, heading: BAG_GROUPS.find(([g]) => g === bagGroupOf(e))?.[1] ?? ITEM_CATEGORY_NAMES[e.category], name: e.name, desc: '', flavor: e.flavor, effects: detailLines(e), art, have: `보유 ${e.count}`,
    tag: getCosmetic(e.id)?.category === 'skin' ? '미리보기' : undefined, lock: e.lock, actions,
  });
}

/** 상세 창 효과 목록 (C.815 — 줄마다 하나, '·' 로 잇지 않음): 먹이 = 효과마다 한 줄, 그 밖 = 상세 글의 줄 그대로 */
function detailLines(e: InventoryEntry): string[] {
  const text = cardDetailOf({ ...e, brief: undefined });
  return (e.category === 'food' ? text.split(' · ') : text.split('\n')).map((t) => t.trim()).filter(Boolean);
}

/** 4단계 특성 조건 한 줄 (GDD 8-6): 둥지 값으로 지금 켜짐/꺼짐, 전투 안에서만 정해지는 조건(체력·해방 중)은 '전투 중' */
export function traitCondLine(cond: TraitCond, save: SaveData): HTMLElement {
  const n = save.nest;
  const on = traitCondOn(cond, { bond: n.bond ?? 0, condition: n.condition, fullness: BALANCE.provisional.expedition.hungerMax - n.hunger, risk: n.risk });
  const el = h('span', 'bha-small', ` · ${traitCondLabel(cond)}: ${on === null ? '전투 중' : on ? '켜짐' : '꺼짐'}`);
  el.dataset.traitCond = on === null ? 'battle' : on ? 'on' : 'off';
  return el;
}
