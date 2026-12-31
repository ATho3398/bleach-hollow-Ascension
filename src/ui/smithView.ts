// 대장장이 화면 (C.663, GDD 9-2 v6.390): 시장 안 한 칸, 해방 클리어 뒤에 열린다(그 전엔 시장에서 자물쇠 + 한 줄).
// 탭 [장비 제작] = 전설 카드 → 상세 창(재료·골드·고유 효과) → [제작] · 가진 같은 전설의 [랜덤 옵션 다시 굴리기]
//    [소모품 제작] = 초기화권 카드 → 상세 창(재료·골드) → [제작].
// 화면은 상점과 같은 LCD 페이지·카드·상세 창(bha- 컴포넌트) — 새 색·간격 없음. 종족 무관 — 이름은 종족 설정 market.props.smith, 판정·기록은 src/smith.ts.
import { numText } from '../numText';
import { BALANCE } from '../config/balance';
import { getGoldItem } from '../data/shop';
import { evItemEffectText } from '../shop';
import { getMaterial } from '../data/materials';
import { marketOf, type FactionConfig } from '../engine/faction';
import type { GearItem } from '../engine/gear';
import { checkTitles, type SaveData } from '../game';
import { gearKindName, gearLinesText, gearName } from '../inventory';
import { exchangeLegendBlueprints, ownedLegendBlueprints, costBlock, craftBlueprint, craftCost, craftItem, craftLegend, craftStar, itemRecipe, matsText, ownedBlueprints, SMITH_ITEM_IDS, SMITH_LEGENDS } from '../smith';
import { blueprintCost, blueprintGearKind, blueprintName, legendBlueprintId, parseBlueprint } from '../engine/blueprint';
import { gearArt } from './equipView';
import { ownBlockOf } from '../home';
import { showTitleToasts } from './titleDexView';
import { uniqueFxDetailLines } from './uniqueText';
import type { Device } from './bha/device';
import { h } from './bha/dom';
import { categoryTabs, iconArt, itemCard, itemDialog, itemGrid } from './bha/itemUi';
import { costBody, goldCard, materialCards, type CostCard } from './bha/costCards';
import { lcdHead, lcdPage } from './bha/lcdpage';
import { showToast } from './bha/nest';
import { pickDialog } from './pickDialog';
import { confirmDialog } from './confirmDialog';

/** 제작 뒤 이만큼(ms) 누름이 멎어야 다음 카드가 열린다 */
const AFTER_CRAFT_MS = 800;

type SmithTab = 'gear' | 'item';
const ui: { tab: SmithTab } = { tab: 'gear' };
const TAB_NAMES: Record<SmithTab, string> = { gear: '장비 제작', item: '소모품 제작' };

/** 재료 카드 줄 (C.823 — 옛 한 줄 글 '재료: 천 조각 3/5 · …' 대체): 재료 + (설계도) + 골드 */
function smithCards(save: Pick<SaveData, 'shared'>, mats: Readonly<Record<string, number>>, gold: number, extra: CostCard[] = []): CostCard[] {
  return [...materialCards(save.shared.items, mats), ...extra, goldCard(save.shared.tradeCoins, gold)];
}

export function smithView(dev: Device, faction: FactionConfig, save: SaveData, hd: { persist: () => void }): void {
  const root = dev.view;
  const title = marketOf(faction).props.smith;
  const locked = (): string | null => (save.activeExpedition != null ? '모험 중에는 할 수 없습니다' : null);

  // 제작 직후 같은 자리를 연달아 누르면 창이 닫힌 뒤의 카드가 열리고 그 [제작]까지 눌렸다 → 마지막 누름에서 AFTER_CRAFT_MS 가 지나야 카드가 열린다
  let quietUntil = 0;
  const crafted = () => { quietUntil = performance.now() + AFTER_CRAFT_MS; };
  const quiet = () => {
    if (performance.now() >= quietUntil) return false;
    crafted();
    return true;
  };

  const openLegend = (id: string) => {
    if (quiet()) return;
    const def = SMITH_LEGENDS.find((l) => l.id === id)!;
    const star = craftStar(save);
    const c = craftCost(def);
    // 설명은 짧은 줄로, 재료는 블록 카드로 (C.823 — 사용자 2026-12-10 "블록 형식으로 쭉 리스트로 보여줘야 보이지")
    const lines = [
      `전설 ${gearKindName(def.kind, faction)} · ★${star}`,
      ...uniqueFxDetailLines(def.unique, faction, ownBlockOf(save)).map((t) => `고유 효과 · ${t}`),
      '공통 효과 3줄 · 만들 때 무작위',
    ];
    const bpId = legendBlueprintId(def.id);
    const cards = smithCards(save, c.mats, c.gold, [{ key: bpId, name: '설계도', art: gearArt(def.kind, 'legendary', def.id), have: save.shared.items[bpId] ?? 0, need: 1 }]);
    let close: () => void = () => {};
    const block = locked() ?? ((save.shared.items[legendBlueprintId(def.id)] ?? 0) <= 0 ? '전설 설계도가 없습니다' : costBlock(save, c.mats, c.gold)); // 전설 제작 = 설계도 1장 필요 (C.681)
    const actions: Parameters<typeof itemDialog>[0]['actions'] = [{
      key: 'craft', label: () => `제작 · 골드 ${numText(c.gold)}`, variant: 'primary', disabled: block !== null, note: block ?? undefined,
      onClick: () => {
        const r = craftLegend(save, def.id);
        crafted();
        close();
        if (!r.ok) return void showToast({ eyebrow: title, title: '만들 수 없습니다', meta: r.reason }, 0, 2600);
        checkTitles(save, 'craft'); // 전설 제작이 조건인 칭호 (GDD 11-3)
        hd.persist();
        showToast({ eyebrow: title, title: `${gearName(r.item, faction)} 완성`, meta: `공통 효과: ${gearLinesText(r.item.stats, faction)}` }, 0, 3200);
        showTitleToasts(save, faction, hd.persist); // 만들어서 열린 칭호
        render();
      },
    }];
    close = itemDialog({ heading: TAB_NAMES.gear, name: def.name, desc: '', content: costBody(lines, cards), art: gearArt(def.kind, 'legendary', def.id), lock: locked(), actions });
  };

  /** 설계도 제작 상세 (C.681): 영웅 장비 1개 — 옵션 종류 = 설계도, 값만 굴림 */
  const openBlueprint = (id: string) => {
    if (quiet()) return;
    const c = blueprintCost(id)!;
    let close: () => void = () => {};
    const block = locked() ?? costBlock(save, { ...c.mats, [id]: 1 }, c.gold);
    close = itemDialog({
      heading: TAB_NAMES.gear, name: blueprintName(id, faction), art: gearArt(blueprintGearKind(id), 'epic', undefined, undefined, parseBlueprint(id)?.opt),
      desc: '', content: costBody([`영웅 ${gearKindName(blueprintGearKind(id), faction)} · ★${craftStar(save)}`], smithCards(save, c.mats, c.gold, [{ key: id, name: '설계도', art: gearArt(blueprintGearKind(id), 'epic', undefined, undefined, parseBlueprint(id)?.opt), have: save.shared.items[id] ?? 0, need: 1 }])),
      lock: locked(),
      actions: [{
        key: 'craft', label: () => `제작 · 골드 ${numText(c.gold)}`, variant: 'primary', disabled: block !== null, note: block ?? undefined,
        onClick: () => {
          const r = craftBlueprint(save, id);
          crafted();
          close();
          if (!r.ok) return void showToast({ eyebrow: title, title: '만들 수 없습니다', meta: r.reason }, 0, 2600);
          hd.persist();
          showToast({ eyebrow: title, title: `${gearName(r.item, faction)} 완성`, meta: gearLinesText(r.item.stats, faction) }, 0, 3200);
          render();
        },
      }],
    });
  };

  /** 설계도 교환: 3장을 차례로 고른 뒤 확인 (첫 번째로 고른 설계도는 결과에서 빠진다) */
  const openExchange = () => {
    if (quiet()) return;
    const block = locked();
    if (block) return void showToast({ eyebrow: title, title: '설계도 교환', meta: block }, 0, 2400);
    const picks: string[] = [];
    const step = () => {
      const left = (id: string) => (save.shared.items[id] ?? 0) - picks.filter((x) => x === id).length;
      const opts = ownedLegendBlueprints(save).filter((id) => left(id) > 0);
      if (picks.length < 3 && opts.length === 0) return void showToast({ eyebrow: title, title: '설계도 교환', meta: '전설 설계도가 모자랍니다' }, 0, 2400);
      if (picks.length === 3) {
        return void confirmDialog({
          title: '설계도 교환', body: `${picks.map((id) => blueprintName(id, faction)).join(' · ')} → 전설 설계도 1장(${blueprintName(picks[0]!, faction)} 제외)`, yes: '교환', no: '아니요',
          onYes: () => {
            const r = exchangeLegendBlueprints(save, picks);
            if (!r.ok) return void showToast({ eyebrow: title, title: '교환할 수 없습니다', meta: r.reason }, 0, 2600);
            hd.persist();
            showToast({ eyebrow: title, title: blueprintName(r.got, faction) }, 0, 3000);
            render();
          },
        });
      }
      pickDialog({
        title: `설계도 교환 ${picks.length + 1}/3`, body: picks.length ? picks.map((id) => blueprintName(id, faction)).join(' · ') : '',
        options: opts.map((id) => ({ key: id, label: `${blueprintName(id, faction)} ×${left(id)}`, onPick: () => { picks.push(id); step(); } })),
        cls: opts.length > 3 ? 'bha-shoppick--two' : undefined,
      });
    };
    step();
  };

  const openItem = (id: string) => {
    const r = itemRecipe(id)!;
    const name = getGoldItem(id)?.name ?? id;
    let close: () => void = () => {};
    const block = locked() ?? costBlock(save, r.mats, r.gold);
    close = itemDialog({
      heading: TAB_NAMES.item, name, art: iconArt('i-loop'),
      desc: '', content: costBody([evItemEffectText(id, faction.id), `가진 수 ${save.shared.items[id] ?? 0}`].filter(Boolean), smithCards(save, r.mats, r.gold)), // 효과 한 줄 먼저 (코딩393) · 재료 = 블록 카드 (C.823)
      lock: locked(),
      actions: [{
        key: 'craft', label: () => `제작 · 골드 ${numText(r.gold)}`, variant: 'primary', disabled: block !== null, note: block ?? undefined,
        onClick: () => {
          const res = craftItem(save, id);
          close();
          if (!res.ok) return void showToast({ eyebrow: title, title: '만들 수 없습니다', meta: res.reason }, 0, 2600);
          hd.persist();
          render();
          openItem(id);
        },
      }],
    });
  };

  function render(): void {
    const tabs = categoryTabs((Object.keys(TAB_NAMES) as SmithTab[]).map((id) => ({ id, label: TAB_NAMES[id] })), ui.tab, (id) => {
      ui.tab = id as SmithTab;
      render();
    }, '제작 분류');
    const cards = ui.tab === 'gear'
      ? SMITH_LEGENDS.map((def) => {
        const c = craftCost(def);
        const bpN = save.shared.items[legendBlueprintId(def.id)] ?? 0;
        const ok = bpN > 0 && costBlock(save, c.mats, c.gold) === null;
        const n = save.shared.gear.items.filter((it: GearItem) => it.legend === def.id).length;
        return itemCard({ id: def.id, name: def.name, art: gearArt(def.kind, 'legendary', def.id), grade: 'legendary', badge: bpN > 0 ? `설계도 ${bpN}` : n > 0 ? `보유 ${n}` : undefined, foot: bpN <= 0 ? '설계도 없음' : ok ? '제작 가능' : '재료 모자람', onClick: () => openLegend(def.id) });
      }).concat([(() => {
        // 설계도 교환 (C.681): 전설 설계도 3장 → 무작위 다른 전설 설계도 1장 (첫 번째로 넣은 설계도는 결과에서 빠진다)
        const total = ownedLegendBlueprints(save).reduce((a, id) => a + (save.shared.items[id] ?? 0), 0);
        return itemCard({ id: 'bp-exchange', name: '설계도 교환', art: iconArt('v2-swap'), grade: 'legendary', badge: `전설 설계도 ${total}`, foot: total >= 3 ? '교환 가능' : '설계도 모자람', onClick: openExchange });
      })()]).concat(ownedBlueprints(save).map((id) => {
        // 가진 설계도만 칸이 열린다 (C.681, 마스터 추천안)
        const c = blueprintCost(id)!;
        const ok = costBlock(save, { ...c.mats, [id]: 1 }, c.gold) === null;
        return itemCard({ id, name: blueprintName(id, faction), art: gearArt(blueprintGearKind(id), 'epic', undefined, undefined, parseBlueprint(id)?.opt), grade: 'epic', badge: `보유 ${save.shared.items[id] ?? 0}`, foot: ok ? '제작 가능' : '재료 모자람', onClick: () => openBlueprint(id) });
      }))
      : SMITH_ITEM_IDS.map((id) => {
        const r = itemRecipe(id)!;
        return itemCard({ id, name: getGoldItem(id)?.name ?? id, art: iconArt(id === 'trait-reset' ? 'i-slot' : 'i-loop'), badge: `보유 ${save.shared.items[id] ?? 0}`, price: { icon: 'v2-coin', value: r.gold }, onClick: () => openItem(id) });
      });
    // 안내 줄(전설은 여기서만·재료 개수·강화는 가방에서 / 초기화권을 만든다)은 삭제 — 쓰는 법 덧붙임 금지 (GDD 14-6, C.681)
    lcdPage(root, { cls: 'bha-shop bha-shop--cards bha-smith', cols: 'minmax(0, 1fr)' }, lcdHead({ title, aside: [] }), [tabs, itemGrid(cards, '만들 것이 없습니다.')], []);
  }
  render();
}
