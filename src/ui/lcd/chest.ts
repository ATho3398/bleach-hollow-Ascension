// 가방 화면: 탭·장비 칸·바로가기 (lcdScreens.ts 에서 나눔, C.940)

import { roomOf, type FactionConfig } from '../../engine/faction';
import { baseTilesFor, deckTilesFor, tileName } from '../../data/tiles';
import { combatFactionIdOf, canSynthesize, statBonusOf, type SaveData } from '../../game';
import { ownedTileList } from '../../tilePresets';
import { loadoutCarry } from '../../weapon';
import { battleSlotButton, equipTab, equipTitle } from '../equipView';
import { weaponTab } from '../weaponView';
import { openEngraveEnhance } from '../engraveView';
import { screenSignal } from '../bha/screenScope';
import { ITEM_CATEGORY_NAMES } from '../../data/shop';
import { gateOpen } from '../../unlockGate';
import { categoryTabs } from '../bha/itemUi';
import { blockWearTab, type BlockWearState } from '../blockWear';
import { transcendentTraitBlock } from '../evolutionPanel';
import { button, h, icon, panel } from '../bha/dom';
import { featureLockScreen } from '../bha/lockScreen';
import { lcdHead, lcdPage, selectLast } from '../bha/lcdpage';
import type { Device } from '../bha/device';
import { tileKindOf } from '../bha/nest';
import { kitActive, combatEvolutionOf, currentStats } from '../../engine/evolution';
import { carryStatBonus } from '../../engine/gear';
import { getFaction } from '../../data/factions';
import { STAT_IDS } from '../../data/schema';
import { statName } from '../../data/elements';
import { tileHint } from '../labels';
import { openTileSynth } from '../tileSynthView';
import { itemsUi } from './bagGroups';
import { itemsTab } from './items';

// 옛 가방 머리 재화 칩 bagWallet(GDD 241-D 6)은 화면 공용 오른쪽 위 재화 칩(bha/corner.ts, GDD 14-4 v6.242 C.561)으로 합쳤다

// 상태 화면의 '가진 것' 칸(먹이·영혼 결정·골드·영옥)은 뺐다 (GDD 241-C 9, C.406) — 재화는 가방·상점 머리에서 본다

// 위 탭 (C.793 GDD 5-2 v6.517): 무기·장비·펫·슬롯·타일·소모품·스킨 — 옛 '기타' 탭은 소모품 안 하위 탭 '기타'·'입장권'으로, 펫은 장비 탭 하위 탭에서 위 탭으로
type ChestTab = 'weapon' | 'gear' | 'pet' | 'slots' | 'tiles' | 'items' | 'skin';
const chestUi: { tab: ChestTab; blocks: BlockWearState } = { tab: 'gear', blocks: {} };

/** 가방을 장비 탭으로 연다 (상태 화면 장비 바로가기, GDD 109장 4번) */
/** 가방을 물건 탭의 소모품 분류로 연다 (튜토리얼 회복 안내 — 구급상자·체력 포션, GDD 123장 5 수정) */
export function openChestAtConsumables(): void {
  chestUi.tab = 'items';
  itemsUi.group = 'medicine';
}

export function openChestAtGear(): void {
  chestUi.tab = 'gear';
}

/** 가방을 펫 탭으로 연다 (장비 탭 펫 칸 — C.793) */
export function openChestAtPets(): void {
  chestUi.tab = 'pet';
}

/** 상자(보관함): 슬롯(왼쪽 슬롯 칸 / 오른쪽 보유 특성) · 타일(왼쪽 설명·배치 프리셋 / 오른쪽 가진 타일 — 덱 없음, GDD 85장 11번) · 물건(카테고리별 보관품, 쓰기·끼기 — GDD 86장 4·5번).
 *  C.140 최소 화면 — 카드형 UI 는 C.141 */
export function chestView(dev: Device, faction: FactionConfig, save: SaveData, title: string, persist: () => void, onWear?: () => void): void {
  const tileCount = () => ownedTileList(save.tiles, faction.id).length;
  const petCount = () => Object.keys(save.shared.pets.owned).filter((id) => faction.pets.includes(id)).length; // 이 종족 펫 목록 안에서만 (C.569)
  // 장비가 잠긴 동안(3단계 전, GDD 10-2)은 잠김 안내만 있는 장비 탭 대신 소모품 탭으로 연다 (C.511, GDD 5-2 v6.149). 2단계부터는 그 탭에 전투 소모품 칸이 있지만(C.518) 여는 탭은 그대로
  if ((chestUi.tab === 'gear' || chestUi.tab === 'weapon') && !gateOpen(save, 'gear')) chestUi.tab = 'items';

  // 위쪽 탭 [장비 · 슬롯 · 타일 · 소모품 · 스킨 · 펫 · 기타] (C.149, 94장 A-6 · 109장 4번 장비 = 첫 탭 · 154장 1 기타 = 재료 · 159장 24 물건 → 소모품, 스킨은 위 탭으로).
  // 장비·타일·펫·기타에는 가진 수를 같이 보인다 (기타 = 재료 + 수련권 등)
  // 펫은 장비 탭 안 '펫' 분류로 옮겼다 (GDD 241-D 3)
  const headTabs = (): HTMLElement => selectLast(categoryTabs([
    // 장비 탭 숫자 = 장비 수 (GDD 159장 27 → 193장 9: 전투 소모품은 소모품 탭 한 곳)
    // 무기 탭 = 장비 앞 (GDD 9-1 v6.297, C.595 — 사용자 2026-12-01 "장비 앞에 무기 탭 따로 만들어")
    { id: 'weapon', label: '무기' }, { id: 'gear', label: equipTitle(faction), count: save.shared.gear.items.length }, { id: 'pet', label: '펫', count: petCount() }, { id: 'slots', label: '블록' }, { id: 'tiles', label: '타일', count: tileCount() }, { id: 'items', label: ITEM_CATEGORY_NAMES.consumable }, { id: 'skin', label: ITEM_CATEGORY_NAMES.skin },
  ], chestUi.tab, (id) => {
    chestUi.tab = id as ChestTab;
    fill();
  }, `${title} 보기`));
  // 머리 = 탭. 재화(골드·영옥)는 머리 줄 오른쪽 끝 공용 칩 (GDD 14-4 v6.242, C.561 — 옛 가방 전용 bagWallet, GDD 241-D 6)
  const head = (): HTMLElement[] => [headTabs()];
  const page = lcdPage(dev.view, { cls: 'bha-chest-page', cols: '1fr 1fr' }, lcdHead({ title, aside: head() }), [], []);
  const signal = screenSignal(dev.view);
  /** 탭 그림마다 새로 받는 신호 (장비 탭 좌우 키 리스너가 다시 그릴 때마다 쌓이지 않게) */
  let tabCtl = new AbortController();
  signal.addEventListener('abort', () => tabCtl.abort());

  // 가방 탭 줄 좌우 키 (GDD 109장 4번 '탭 좌우 키'): 하이라이트가 탭 줄에 있을 때 옆 탭으로
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    if (document.querySelector('.bha-itemdialog, .bha-confirm')) return;
    const cur = page.app.querySelector<HTMLElement>('.bha-lcdpage__aside .bha-sel[role="tab"]');
    if (!cur) return;
    const all = [...cur.parentElement!.querySelectorAll<HTMLElement>('[role="tab"]')];
    all[(all.indexOf(cur) + (e.key === 'ArrowRight' ? 1 : -1) + all.length) % all.length]?.click();
    e.preventDefault();
  }, { signal });

  function fill(): void {
    tabCtl.abort();
    tabCtl = new AbortController();
    // 탭의 타일·펫 수와 눌린 탭을 새로 맞춘다 (탭 줄만 다시 만든다)
    dev.view.querySelector('.bha-chest-page .bha-lcdpage__aside')?.replaceChildren(...head());
    // 두 열/한 열 전환은 탭마다 먼저 맞춘다 (C.159 A2: 물건·펫 탭에서 숨긴 오른쪽 열이 슬롯 탭으로 돌아와도 숨은 채여서 장착 칸만 보였다)
    const body = page.left.parentElement!;
    if (!(['weapon', 'gear', 'pet', 'slots', 'tiles', 'items', 'skin'] as ChestTab[]).includes(chestUi.tab)) chestUi.tab = 'gear';
    const oneCol = chestUi.tab === 'items' || chestUi.tab === 'skin' || chestUi.tab === 'pet' || chestUi.tab === 'weapon';
    body.style.gridTemplateColumns = oneCol ? 'minmax(0, 1fr)' : chestUi.tab === 'gear' || chestUi.tab === 'slots' ? '252px minmax(0, 1fr)' : '1fr 1fr';
    page.right.hidden = oneCol;
    page.app.classList.toggle('bha-equip-page', chestUi.tab === 'gear' || chestUi.tab === 'slots');
    page.app.classList.toggle('bha-weapon-page', chestUi.tab === 'weapon');
    page.app.querySelector(':scope > .bha-eqfoot')?.remove();
    // 잠긴 탭 = 내용 영역 전체 잠김 화면 하나 (C.675, GDD 14 v6.402 — 사용자 "화면 전체를 잠금표시 해놓고, 아쥬커스 진화 후 해방 일케 해야지").
    //  탭마다 자기 해금 id (옛 버그: 무기 탭이 장비가 잠긴 동안 장비 카드·'…가 되면 장비가 열린다'를 띄웠다 — 무기는 4단계, 장비는 3단계)
    const lockId = chestUi.tab === 'weapon' && !gateOpen(save, 'weapon') ? 'weapon' as const : chestUi.tab === 'gear' && !gateOpen(save, 'gear') ? 'gear' as const : chestUi.tab === 'pet' && !gateOpen(save, 'pet') ? 'pet' as const : null;
    if (lockId) {
      body.style.gridTemplateColumns = 'minmax(0, 1fr)';
      page.right.hidden = true;
      page.app.classList.remove('bha-equip-page', 'bha-weapon-page');
      const lock = featureLockScreen(faction, lockId);
      // 전투 소모품 칸은 2단계에 먼저 열린다 (GDD 10-2 v6.158, C.518): 장비가 잠긴 동안에도 장비 탭에 그 칸만 — 잠김 화면 아래 한 칸
      if (lockId === 'gear' && gateOpen(save, 'battleItem')) {
        const slot = h('div', 'bha-lockscreen__extra');
        slot.dataset.battleSlotOnly = '';
        slot.append(battleSlotButton(faction, save, () => () => { persist(); fill(); }));
        lock.append(slot);
      }
      page.left.replaceChildren(lock);
      page.right.replaceChildren(h('div'));
      return;
    }
    if (chestUi.tab === 'weapon') {
      // 무기 탭 (GDD 9-1, L3 C.730): 본문 한 열 전체 = 부위 카드 4장 · 가로 칼 · 무기 능력, 부위 상세는 가운데 팝업
      page.left.replaceChildren(weaponTab(faction, save, {
        persist,
        // 각인 창 [각인 강화] → 소모품 '각인' 칸으로 넘어가 각인 강화 창 (C.796)
        onEngraveEnhance: () => {
          chestUi.tab = 'items';
          itemsUi.group = 'engrave';
          fill();
          openEngraveEnhance(faction, save, () => { persist(); fill(); });
        },
      }));
      page.right.replaceChildren(h('div'));
      return;
    }
    if (chestUi.tab === 'gear') {
      // 장비 탭 (GDD 109장 4번): C.179 장비 화면 → 리디자인 v2 S14 (아래 고정 줄은 화면 맨 아래 두 열에 걸쳐)
      const t = equipTab(dev, faction, save, { persist, rerender: fill, scope: () => page.app, signal: tabCtl.signal });
      page.left.replaceChildren(t.left);
      page.right.replaceChildren(t.right);
      page.app.append(t.foot);
      t.restore();
      return;
    }
    if (chestUi.tab === 'slots') {
      // 초월자 전투 기반 (GDD 12-4 v6.037): 블록 이름·분류는 고른 기반의 종족 설정으로
      const blockFaction = getFaction(combatFactionIdOf(save));
      const t = blockWearTab(blockFaction, save, chestUi.blocks, {
        onChange: () => { persist(); fill(); }, redraw: fill, scope: () => page.app, signal: tabCtl.signal,
      }, save.evolution.tierIndex, kitActive(save.evolution) ? null : combatEvolutionOf(save.evolution).formId); // 지금 몸의 진화체 고유 블록 이름 (C.532 → C.757) — 초월자 kit 몸은 바뀜 없음(엔진과 같게)
      // 초월 특성 칸 (GDD 12-4 v6.039, C.436): 빌드 탭에도 — 기반과 상관없이 늘 붙는다
      const tt = transcendentTraitBlock(save.evolution);
      if (tt) t.left.append(tt);
      page.left.replaceChildren(t.left);
      page.right.replaceChildren(t.right);
      page.app.append(t.foot);
      t.restore();
      return;
    }
    // 물건 탭은 한 열 (카드 격자가 폭을 다 쓴다), 나머지는 두 열
    if (oneCol) {
      const [l, r] = itemsTab(faction, save, () => {
        persist();
        onWear?.();
        fill();
      }, chestUi.tab === 'skin' ? 'skin' : chestUi.tab === 'pet' ? 'pet' : 'items');
      page.left.replaceChildren(l);
      page.right.replaceChildren(r);
      return;
    }
    // 첫 진화 전에는 타일이 잠겨 있다 (GDD 64장 1번): 덱 대신 잠금 안내
    if (!save.tiles.unlocked) {
      body.style.gridTemplateColumns = 'minmax(0, 1fr)';
      page.right.hidden = true;
      page.left.replaceChildren(featureLockScreen(faction, 'tiles')); // 잠김 화면 공용 (C.675)
      page.right.replaceChildren(h('div'));
      return;
    }
    const info = panel({ title: '가진 타일', aside: h('span', 'bha-chip', `${tileCount()}장`) });
    info.querySelector('.bha-panel__title')?.prepend(icon('i-deck'));
    // 한 줄 요약만, 합성 규칙은 합성 목록을 열었을 때만 (GDD 159장 29)
    // 타일 합성 (GDD 6-6 v6.375, C.648): [합성] → 합성 창(위 결과 칸 1개 · 아래 재료 칸 3개). 같은 3장 = 그 타일 '+', 서로 다르면 무작위 '+'
    const synthBtn = button({
      label: '합성', icon: 'i-plus', block: true,
      onClick: () => openTileSynth(save, baseTilesFor(faction.id).filter((x) => canSynthesize(x.id)).map((x) => x.id), () => { persist(); fill(); }),
    });
    synthBtn.dataset.sc = 'synth';
    info.append(synthBtn);
    // 옛 [타일 배치하러 가기](길 배치판, GDD 241-D 7) 삭제 (C.790 — 미로 모험 = 모험 준비 [타일 배치]에서 가져갈 타일만 고른다, GDD 6-17)
    // 그 자리 = 안내 한 줄 (C.794 — 마스터 2026-12-10 "그 자리는 '모험 준비 화면 [타일 배치]에서 고른다' 안내 한 줄 정도로")
    const pickHint = h('p', 'bha-faint bha-tilepickhint', '가져갈 타일은 모험 스테이지 창의 타일 칸에서 고릅니다.');
    pickHint.dataset.tilePickHint = '';
    info.append(pickHint);
    // 가진 타일 목록 (GDD 100장 #57): 가져갈 타일 고르기는 모험 준비 [타일 배치]에서만 — 보관함은 보기·합성만
    const owned = deckTilesFor(faction.id).filter((t) => (save.tiles.collection[t.id] ?? 0) > 0);
    const list = h('div', 'bha-stack');
    list.dataset.ownedTiles = '';
    for (const t of owned) {
      const row = h('div', 'bha-deckrow');
      row.dataset.tile = t.id; // 타일 안내가 합성한 타일 줄을 가리킨다 (GDD 13-6 v6.568, C.854)
      const kind = tileKindOf(t);
      row.style.setProperty('--tile', `var(--bha-tile-${kind.cls})`);
      const ic = h('span', 'bha-deckrow__icon');
      ic.append(icon(kind.icon));
      const main = h('span', 'bha-deckrow__main');
      main.append(h('span', 'bha-deckrow__name', tileName(t.id, faction.id)), h('span', 'bha-deckrow__desc', `${tileHint(t, faction.id)} · 보유 ${save.tiles.collection[t.id]}`));
      row.append(ic, main);
      list.append(row);
    }
    if (owned.length === 0) list.append(h('p', 'bha-faint', '가진 타일이 없습니다.'));
    page.left.replaceChildren(info);
    page.right.replaceChildren(list);
  }
  fill();
}

/** 상태 화면의 장비 바로가기 한 줄 (GDD 108장 1번 · 109장 4번): [가방 · 장비] 버튼(가방 장비 탭) + 장비 합산 능력치 숫자 */
export function gearShortcut(faction: FactionConfig, save: SaveData, onGear: () => void): HTMLElement {
  const c = loadoutCarry(save);
  const add = c ? carryStatBonus(c, currentStats(save.evolution, save.factionId, statBonusOf(save).total)) : {}; // % 줄을 실제 오르는 값으로
  const sum = c ? [
    ...STAT_IDS.filter((k) => add[k]).map((k) => `${statName(k, faction.id)} +${add[k]}`),
    ...(c.crit > 0 ? [`치명 +${Math.round(c.crit * 1000) / 10}%`] : []),
  ].join(' · ') : '';
  const row = h('div', 'bha-row bha-gearshortcut');
  row.dataset.gear = '';
  const btn = button({ label: `${roomOf(faction).props.chest} · ${equipTitle(faction)}`, icon: 'i-attack', size: 'small', onClick: onGear });
  btn.dataset.act = 'gear-screen';
  // 장비 합계 줄은 낀 장비가 있을 때만 (C.673, GDD 14-6 v6.400 — 옛 '장비 없음' 안내 줄 삭제). 버튼은 그대로
  row.append(btn);
  if (sum) row.append(h('span', 'bha-small', `장비 합계: ${sum}`));
  return row;
}
