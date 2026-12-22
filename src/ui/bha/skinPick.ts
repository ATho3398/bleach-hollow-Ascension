// 가방 > 스킨 > 캐릭터 (GDD 5절 '캐릭터 스킨 분류' v6.044, C.440): 대분류 [진화체][특수][한정] → 중분류 → 카드 격자(스킨 하나당 한 칸).
// 카드를 누르면 상세 창 = 큰 미리보기 + 색 칩(속성 색·성별) + [장착]/[해제]. 캐릭터 스킨은 여기서만 바꾼다(상태 화면 목록 삭제 — 테스트 패널은 그대로).
// 분류·중분류 이름은 데이터(스킨 cls·종족 설정 skinGroups/단계 이름)에서 — 종족 분기 없음.
import { charArt } from '../../data/art/manifest';
import { WEAPON_KINDS } from '../../data/art/rig/pose';
import { characterSkinEntries, LIMITED_SUB_NAMES, SKIN_CLASS_NAMES, skinSubGroups, type LookListOptions, type SkinEntry, type SkinVariant } from '../../data/skins/lookOptions';
import { getSkin, SKIN_CLASSES, type SkinClass } from '../../data/skins';
import { elementName } from '../../data/elements';
import { SKIN_SUB_EMPTY } from '../../data/shop';
import { artTierIndexOf, bodyWeaponOf, equipSkin, equipWeaponSkin, ownedWeaponSkins, reachedTiers, type SaveData } from '../../game';
import type { FactionConfig } from '../../engine/faction';
import { categoryTabs, iconArt, imageArt, itemCard, itemDialog, itemGrid } from './itemUi';
import { skinAllowedNow, skinLockOf, skinLockReason } from '../../engine/skinLock';
import { showToast } from './nest';
import { elementDot } from './element';
import { el, icon } from './dom';

/** 고른 대분류·중분류 (화면을 다시 그려도 유지) */
export const skinPickUi: { cls: SkinClass; sub: Partial<Record<SkinClass, string>> } = { cls: 'form', sub: {} };

const base = (): string => (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';

/** 캐릭터 스킨 목록 조건: 이 세이브가 가진 것 */
export function skinListOptions(save: SaveData, test: boolean): LookListOptions {
  return { test, owned: save.shared.cosmetics, dex: save.transcendentDex.map((x) => x.id), tier: reachedTiers(save).get(save.factionId) ?? 0 };
}

/** 스킨 '무기' 하위 탭 카드 (GDD 5-2 '무기 스킨'): [기본](지금 몸의 무기) + 되어 본 진화체·단계의 무기. 누르면 바로 든다.
 *  무기를 못 바꾸는 몸이면 고른 것을 기억만 하고 카드에 '안 보임' */
export function weaponSkinCards(save: SaveData, test: boolean, changed: () => void): HTMLElement[] {
  const owned = ownedWeaponSkins(save, test);
  if (owned.length === 0) return [];
  const own = WEAPON_KINDS.find((w) => w.id === bodyWeaponOf(save));
  const art = (w: (typeof WEAPON_KINDS)[number]) => imageArt(base() + w.src);
  const card = (id: string | null, name: string, pic: HTMLElement) => {
    const on = save.weaponSkin === id;
    return itemCard({
      id: `weapon-skin-${id ?? 'none'}`, name, art: pic, badge: on ? '착용 중' : undefined, state: on ? 'worn' : undefined,
      detail: id !== null && !own ? '이 몸엔 안 보임' : undefined,
      onClick: () => { if (!on && equipWeaponSkin(save, id, { test })) changed(); },
    });
  };
  return [
    card(null, own ? `기본 · ${own.name}` : '기본 · 무기 없음', own ? art(own) : iconArt('i-attack')),
    ...WEAPON_KINDS.filter((w) => owned.includes(w.id)).map((w) => card(w.id, w.name, art(w))),
  ];
}

/** 외형 id 의 미리보기 그림 */
function previewSrc(faction: FactionConfig, save: SaveData, lookId: string): string | null {
  return charArt(faction.id, artTierIndexOf(save), '', base(), undefined, undefined, lookId).src;
}

/** 가방 스킨 '캐릭터' 탭 카드 그림 주소 전부(모든 분류·색) — 방이 한가할 때 보이는 부분 상자를 미리 재 두려고 (C.886 artBox). 카드 그림과 같은 규칙 */
export function skinPreviewUrls(faction: FactionConfig, save: SaveData, test: boolean): string[] {
  const out = new Set<string>();
  for (const e of characterSkinEntries(faction.id, skinListOptions(save, test))) {
    for (const v of e.variants) {
      const src = previewSrc(faction, save, v.id);
      if (src) out.add(src);
    }
  }
  return [...out];
}

/** 칩 글자: 속성 색이면 속성 이름, 성별이면 남/여, 하나뿐이면 '기본' */
export function variantLabel(v: SkinVariant, factionId: string): string {
  if (v.label !== undefined) return v.label;
  if (v.element) return elementName(v.element, factionId);
  if (v.gender) return v.gender === 'female' ? '여' : '남';
  return '기본';
}

/** 지금 입은 칸 (없으면 -1) */
const wornIndex = (e: SkinEntry, save: SaveData): number => e.variants.findIndex((v) => v.id === save.skin);

/** 못 연 색을 눌렀을 때 한 줄 (C.876 — 사용자 C.850 "조건은 공개하지 말고" 우선): 조건·숫자·속성 흡수 언급 없이 '<색>: 아직 열리지 않은 색' */
export function colorLockLine(v: SkinVariant, factionId: string): string {
  return `${variantLabel(v, factionId)}: 아직 열리지 않은 색`;
}

/** 색 고르는 기본 스킨 창 (GDD 15절 '색 고르기', C.875): 큰 미리보기 + 색 칩 줄(3열 고정) — 연 색을 누르면 바로 입고 저장(changed), 못 연 색 = 자물쇠 칩·누르면 '아직 열리지 않은 색'(조건 비공개, C.876).
 *  칩·버튼 자리는 무엇을 골라도 그대로(조건 줄은 늘 한 줄 자리) */
function openColorPick(faction: FactionConfig, save: SaveData, e: SkinEntry, test: boolean, changed: () => void): void {
  const firstOpen = Math.max(0, e.variants.findIndex((v) => !v.locked));
  let pick = wornIndex(e, save) >= 0 ? wornIndex(e, save) : firstOpen;
  const art = imageArt(previewSrc(faction, save, e.variants[pick]!.id) ?? '');
  const chips = el('div', 'bha-skinpick__chips bha-skinpick__chips--color');
  chips.setAttribute('role', 'radiogroup');
  chips.setAttribute('aria-label', '색');
  const note = el('p', 'bha-faint bha-small bha-skinpick__note bha-skinpick__note--fixed');
  let msg = '';
  const sync = () => {
    const v = e.variants[pick]!;
    const src = previewSrc(faction, save, v.id);
    const modal = art.closest('.bha-itemmodal');
    if (src) { art.setAttribute('src', src); modal?.querySelector<HTMLImageElement>('.bha-itemmodal__icon img')?.setAttribute('src', src); }
    chips.querySelectorAll<HTMLButtonElement>('.bha-skinpick__chip').forEach((b, i) => {
      b.classList.toggle('is-on', i === pick);
      b.setAttribute('aria-checked', String(i === pick));
    });
    const act = modal?.querySelector<HTMLButtonElement>('[data-act="skin-equip"]');
    if (act) act.textContent = save.skin === v.id ? '해제' : '입기';
    note.textContent = msg || (save.skin === v.id ? `${variantLabel(v, faction.id)} — 지금 입고 있습니다.` : '');
  };
  e.variants.forEach((v, i) => {
    const b = el('button', 'bha-chip bha-skinpick__chip');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.dataset.look = v.id;
    if (v.locked) {
      b.classList.add('is-locked');
      b.setAttribute('aria-label', `${variantLabel(v, faction.id)} 잠김`);
      b.append(icon('i-lock', 'sm'), variantLabel(v, faction.id));
      b.onclick = () => { msg = colorLockLine(v, faction.id); sync(); };
    } else {
      if (v.element) b.append(elementDot(v.element, faction.id));
      b.append(variantLabel(v, faction.id));
      b.onclick = () => {
        msg = '';
        pick = i;
        // 고르면 바로 입고 저장 (스킨 잠금 중이면 안내만)
        const lock = skinLockOf(save);
        if (lock && !skinAllowedNow(save, v.id)) { msg = skinLockReason(lock); sync(); return; }
        if (save.skin !== v.id && equipSkin(save, v.id, { test })) changed();
        sync();
      };
    }
    chips.append(b);
  });
  const close = itemDialog({
    id: `skin:${e.key}`, heading: '캐릭터 스킨', name: e.name, desc: '', art, hero: true,
    content: [el('b', 'bha-small', '색 고르기'), chips, note],
    actions: [{
      key: 'skin-equip', label: () => (save.skin === e.variants[pick]!.id ? '해제' : '입기'),
      onClick: () => {
        const id = e.variants[pick]!.id;
        const next = save.skin === id ? null : id;
        const lock = skinLockOf(save);
        if (lock && !skinAllowedNow(save, next)) { showToast({ eyebrow: '스킨 잠김', title: next === null ? `${skinLockReason(lock)} — 벗을 수 없습니다` : skinLockReason(lock) }, 0, 2600); return; }
        if (!equipSkin(save, next, { test })) return;
        close();
        changed();
      },
    }],
  });
  sync();
}

/** 상세 창: 큰 미리보기 + 색 칩 + [장착]/[해제] */
export function openSkinDetail(faction: FactionConfig, save: SaveData, e: SkinEntry, test: boolean, changed: () => void): void {
  if (e.colorPick) { openColorPick(faction, save, e, test, changed); return; }
  let pick = Math.max(0, wornIndex(e, save));
  const art = imageArt(previewSrc(faction, save, e.variants[pick]!.id) ?? '');
  const chips = el('div', 'bha-row bha-skinpick__chips');
  chips.setAttribute('role', 'radiogroup');
  chips.setAttribute('aria-label', '색');
  const note = el('p', 'bha-faint bha-skinpick__note');
  const sync = () => {
    const v = e.variants[pick]!;
    const src = previewSrc(faction, save, v.id);
    if (src) art.setAttribute('src', src);
    const modal = art.closest('.bha-itemmodal');
    if (src) modal?.querySelector<HTMLImageElement>('.bha-itemmodal__icon img')?.setAttribute('src', src);
    chips.querySelectorAll<HTMLButtonElement>('.bha-skinpick__chip').forEach((b, i) => {
      b.classList.toggle('is-on', i === pick);
      b.setAttribute('aria-checked', String(i === pick));
    });
    const on = save.skin === v.id;
    const act = modal?.querySelector<HTMLButtonElement>('[data-act="skin-equip"]');
    if (act) act.textContent = on ? '해제' : '장착';
    note.textContent = on ? '지금 입고 있습니다.' : e.variants.findIndex((x) => x.id === save.skin) >= 0 ? `지금은 ${variantLabel(e.variants[wornIndex(e, save)]!, faction.id)}을(를) 입고 있습니다.` : '';
  };
  e.variants.forEach((v, i) => {
    const b = el('button', 'bha-chip bha-skinpick__chip');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.dataset.look = v.id;
    if (v.element) b.append(elementDot(v.element, faction.id));
    b.append(variantLabel(v, faction.id));
    b.onclick = () => { pick = i; sync(); };
    chips.append(b);
  });
  const content: Node[] = [];
  if (e.variants.length > 1) content.push(el('b', 'bha-small', e.variants.every((v) => v.gender) ? '모습 고르기' : '색 고르기'), chips);
  if (e.waiting) content.push(el('p', 'bha-faint', '그림 대기 — 지금은 자리 표시 모습입니다. 그림이 오면 바뀝니다.'));
  content.push(note); // 쓰는 법·규칙 덧붙임 줄 삭제 (C.671, 사용자 2026-12-07 "지워; 저게 왜필요해 대체")
  const close = itemDialog({
    id: `skin:${e.key}`, heading: '캐릭터 스킨', name: e.name, desc: '', art, hero: true, content,
    actions: [{
      key: 'skin-equip', label: () => (save.skin === e.variants[pick]!.id ? '해제' : '장착'),
      onClick: () => {
        const id = e.variants[pick]!.id;
        const next = save.skin === id ? null : id;
        // 초월자 전투 방식 스킨 잠금 (GDD 12-4 v6.093, C.465): 묶음 밖이면 안내만 (지금 모드 모델은 벗을 수 없다)
        const lock = skinLockOf(save);
        if (lock && !skinAllowedNow(save, next)) { showToast({ eyebrow: '스킨 잠김', title: next === null ? `${skinLockReason(lock)} — 벗을 수 없습니다` : skinLockReason(lock) }, 0, 2600); return; }
        if (!equipSkin(save, next, { test })) return;
        close();
        changed();
      },
    }],
  });
  sync();
}

/** 캐릭터 하위 탭 내용: 대분류 탭 · 중분류 탭 · 카드 격자 */
export function characterSkinTab(faction: FactionConfig, save: SaveData, test: boolean, changed: () => void): HTMLElement[] {
  const entries = characterSkinEntries(faction.id, skinListOptions(save, test));
  const cls = skinPickUi.cls;
  const clsTabs = categoryTabs(SKIN_CLASSES.map((c) => ({ id: c, label: SKIN_CLASS_NAMES[c], count: entries.filter((x) => x.cls === c).length })), cls, (id) => { skinPickUi.cls = id as SkinClass; changed(); }, '스킨 분류', true);
  clsTabs.classList.add('bha-skinpick__cls');
  // 대분류·중분류 탭을 한 줄에 (가로 844 에서 카드 격자 두 줄이 보이게) — 넘치면 중분류 줄만 가로로 민다
  const bar = el('div', 'bha-row bha-skinpick__bar');
  bar.append(clsTabs);
  const out: HTMLElement[] = [bar];
  const subs = skinSubGroups(faction.id, cls);
  let rows = entries.filter((x) => x.cls === cls);
  if (subs.length > 0) {
    const cur = subs.some((s) => s.id === skinPickUi.sub[cls]) ? skinPickUi.sub[cls]! : subs[0]!.id;
    const subTabs = categoryTabs(subs.map((s) => ({ id: s.id, label: cls === 'limited' ? LIMITED_SUB_NAMES[s.id as keyof typeof LIMITED_SUB_NAMES] : s.name, count: rows.filter((x) => x.sub === s.id).length })), cur, (id) => { skinPickUi.sub[cls] = id; changed(); }, '스킨 중분류', true);
    subTabs.classList.add('bha-skinpick__sub');
    bar.append(subTabs);
    rows = rows.filter((x) => x.sub === cur);
  }
  // 초월자 전투 방식 = 스킨 잠금 (GDD 12-4 v6.093, C.465): 묶음 밖 칸은 잠김 표시, 누르면 안내
  const lock = skinLockOf(save);
  if (lock) {
    const n = el('p', 'bha-faint bha-small bha-skinpick__lock', `${skinLockReason(lock)} 고를 수 있습니다 (전투 기반을 바꾸면 모든 스킨).`);
    n.setAttribute('role', 'note');
    out.push(n);
  }
  const cards = rows.map((e) => {
    // 숨은 조건 스킨 (C.850): 못 얻은 칸 = '???' + 검은 실루엣, 눌러도 조건은 안 알려 준다
    if (e.secret) {
      const src = previewSrc(faction, save, e.variants[0]!.id);
      const art = src ? imageArt(src) : iconArt('i-lock');
      art.classList.add('bha-skinpick__secret');
      return itemCard({ id: e.key, name: e.name, art, detail: '', badge: '잠김', state: 'locked', foot: '???', onClick: () => { showToast({ eyebrow: '스킨', title: '아직 얻지 못한 스킨' }, 0, 2000); } });
    }
    const w = wornIndex(e, save);
    const v = e.variants[w >= 0 ? w : Math.max(0, e.variants.findIndex((x) => !x.locked))]!;
    if (e.colorPick) {
      // 색 고르는 기본 스킨 (C.875): 카드 하나 — 지금 입은 색(아니면 첫 연 색) 그림, 윗줄 '색 연 수/전체', 버튼 줄 '색'
      const open = e.variants.filter((x) => !x.locked).length;
      const src = previewSrc(faction, save, v.id);
      return itemCard({
        id: e.key, name: e.name, art: src ? imageArt(src) : iconArt('i-rare'), detail: `색 ${open}/${e.variants.length}`,
        badge: w >= 0 ? '착용 중' : undefined, state: w >= 0 ? 'worn' : undefined, foot: '색',
        onClick: () => openSkinDetail(faction, save, e, test, changed),
      });
    }
    const src = previewSrc(faction, save, v.id);
    const locked = !!lock && w < 0 && !e.variants.some((x) => lock.looks.includes(x.id));
    return itemCard({
      id: e.key, name: e.name, art: src ? imageArt(src) : iconArt('i-rare'),
      detail: e.waiting ? '그림 대기' : e.variants.length < 2 ? '' : e.variants.every((v) => v.gender) ? '남·여' : `색 ${e.variants.length}`,
      badge: w >= 0 ? '착용 중' : locked ? '잠김' : undefined, state: w >= 0 ? 'worn' : locked ? 'locked' : undefined,
      foot: w >= 0 ? (lock && !lock.looks.includes(null) ? (e.variants.length > 1 ? '색' : '착용 중') : e.variants.length > 1 ? '색·해제' : '해제') : locked ? '잠김' : '장착',
      onClick: locked ? () => { showToast({ eyebrow: '스킨 잠김', title: skinLockReason(lock!) }, 0, 2600); } : () => openSkinDetail(faction, save, e, test, changed),
    });
  });
  out.push(itemGrid(cards, SKIN_SUB_EMPTY));
  return out;
}

/** 스킨 획득 창 (GDD 15절 '속성 스킨', C.850 · 색이면 '새 색!' C.875): '스킨 획득!' + 스킨 그림 + [닫기][장착]. 여러 개면 닫을 때마다 다음 것을 차례로. 조건 글은 없다.
 *  changed = 장착해서 다시 그려야 할 때, done = 마지막 창까지 닫힌 뒤 */
export function openSkinUnlocks(faction: FactionConfig, save: SaveData, ids: readonly string[], changed: () => void, done?: () => void): void {
  const [id, ...rest] = ids;
  const d = id ? getSkin(id) : undefined;
  if (!id || !d) { done?.(); return; }
  const src = previewSrc(faction, save, id);
  const art = src ? imageArt(src) : iconArt('i-rare');
  let equipped = false;
  let close: () => void = () => {};
  // 색 고르는 기본 스킨의 색이면 '새 색!' (C.875) — 그 밖 숨은 조건 스킨은 '스킨 획득!'
  const color = d.colorName !== undefined && d.look;
  close = itemDialog({
    id: `skin-unlock:${id}`, heading: color ? '새 색!' : '스킨 획득!', name: d.name, desc: '', art, hero: true, cls: 'bha-skinunlock',
    content: [el('p', 'bha-faint', color ? `가방 > 스킨 > ${d.look!.groupName} 카드에서 언제든 색을 바꿀 수 있습니다.` : '가방 > 스킨에서 언제든 바꿀 수 있습니다.')],
    actions: [{
      key: 'skin-unlock-equip', variant: 'primary', label: () => (color ? '이 색 입기' : '장착'),
      onClick: () => { if (equipSkin(save, id)) equipped = true; close(); },
    }],
    onClose: () => {
      if (equipped) changed();
      window.setTimeout(() => openSkinUnlocks(faction, save, rest, changed, done), 0);
    },
  });
}
