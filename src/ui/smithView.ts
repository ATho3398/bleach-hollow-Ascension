// 대장장이 화면 (C.663, GDD 9-2 v6.390): 시장 안 한 칸, 해방 클리어 뒤에 열린다(그 전엔 시장에서 자물쇠 + 한 줄).
// 탭 [장비 제작] = 전설 15개 카드 → 상세 창(재료·골드·미리 보기 — 기본 옵션 · '전설 옵션: 준비 중' · 랜덤 옵션 1줄) → [제작] · 가진 같은 전설의 [랜덤 옵션 다시 굴리기]
//    [소모품 제작] = 초기화권 카드 → 상세 창(재료·골드) → [제작].
// 화면은 상점과 같은 LCD 페이지·카드·상세 창(bha- 컴포넌트) — 새 색·간격 없음. 종족 무관 — 이름은 종족 설정 market.props.smith, 판정·기록은 src/smith.ts.
import { BALANCE } from '../config/balance';
import { getGoldItem } from '../data/shop';
import { evItemEffectText } from '../shop';
import { getMaterial } from '../data/materials';
import { marketOf, type FactionConfig } from '../engine/faction';
import { legendBaseLines, type GearItem } from '../engine/gear';
import type { SaveData } from '../game';
import { gearKindName, gearLinesText, gearName } from '../inventory';
import { exchangeLegendBlueprints, ownedLegendBlueprints, costBlock, craftBlueprint, craftCost, craftItem, craftLegend, craftStar, itemRecipe, matsText, ownedBlueprints, rerollCost, rerollLegend, SMITH_ITEM_IDS, SMITH_LEGENDS } from '../smith';
import { blueprintCost, blueprintGearKind, blueprintName, legendBlueprintId } from '../engine/blueprint';
import { gearArt } from './equipView';
import type { Device } from './bha/device';
import { h } from './bha/dom';
import { categoryTabs, iconArt, itemCard, itemDialog, itemGrid } from './bha/itemUi';
import { lcdHead, lcdPage } from './bha/lcdpage';
import { showToast } from './bha/nest';
import { pickDialog } from './pickDialog';
import { confirmDialog } from './confirmDialog';

type SmithTab = 'gear' | 'item';
const ui: { tab: SmithTab } = { tab: 'gear' };
const TAB_NAMES: Record<SmithTab, string> = { gear: '장비 제작', item: '소모품 제작' };

/** 재료 줄: "천 조각 3/5 · 질긴 실 5/5" (가진 수 / 드는 수) */
function haveText(save: Pick<SaveData, 'shared'>, mats: Readonly<Record<string, number>>): string {
  return Object.entries(mats).map(([id, n]) => `${getMaterial(id)?.name ?? id} ${save.shared.items[id] ?? 0}/${n}`).join(' · ');
}

export function smithView(dev: Device, faction: FactionConfig, save: SaveData, hd: { persist: () => void }): void {
  const root = dev.view;
  const title = marketOf(faction).props.smith;
  const locked = (): string | null => (save.activeExpedition != null ? '모험 중에는 할 수 없다' : null);

  const openLegend = (id: string) => {
    const def = SMITH_LEGENDS.find((l) => l.id === id)!;
    const star = craftStar(save);
    const c = craftCost(def);
    const owned = save.shared.gear.items.filter((it) => it.legend === def.id);
    const rr = rerollCost(def);
    const lines = [
      `전설 ${gearKindName(def.kind, faction)} · ★${star}(지금 단계 권장)`,
      `기본 옵션: ${gearLinesText(legendBaseLines(def, star), faction)}`,
      '전설 옵션: 준비 중',
      '랜덤 옵션: 만들 때 1줄 무작위',
      `재료: ${haveText(save, c.mats)} · 설계도 ${save.shared.items[legendBlueprintId(def.id)] ?? 0}/1 · 골드 ${c.gold}`,
      ...(owned.length > 0 ? [`가진 ${def.name} ${owned.length}개 — 랜덤 옵션 다시 굴리기: ${matsText(rr.mats)} · 골드 ${rr.gold}`] : []),
    ];
    let close: () => void = () => {};
    const block = locked() ?? ((save.shared.items[legendBlueprintId(def.id)] ?? 0) <= 0 ? '전설 설계도가 없다' : costBlock(save, c.mats, c.gold)); // 전설 제작 = 설계도 1장 필요 (C.681)
    const actions: Parameters<typeof itemDialog>[0]['actions'] = [{
      key: 'craft', label: () => `제작 · 골드 ${c.gold}`, variant: 'primary', disabled: block !== null, note: block ?? undefined,
      onClick: () => {
        const r = craftLegend(save, def.id);
        close();
        if (!r.ok) return void showToast({ eyebrow: title, title: '만들 수 없다', meta: r.reason }, 0, 2600);
        hd.persist();
        showToast({ eyebrow: title, title: `${gearName(r.item, faction)} 완성`, meta: `옵션: ${gearLinesText(r.item.extra ?? {}, faction)}` }, 0, 3200);
        render();
      },
    }];
    for (const it of owned.slice(0, 2)) {
      const rb = locked() ?? costBlock(save, rr.mats, rr.gold);
      actions.push({
        key: `reroll-${it.uid}`, label: () => `다시 굴리기 (${gearName(it, faction)} · 지금 ${gearLinesText(it.extra ?? {}, faction) || '없음'})`, variant: 'ghost', disabled: rb !== null, note: rb ?? undefined,
        onClick: () => {
          const r = rerollLegend(save, it.uid);
          close();
          if (!r.ok) return void showToast({ eyebrow: title, title: '굴릴 수 없다', meta: r.reason }, 0, 2600);
          hd.persist();
          showToast({ eyebrow: title, title: `${gearName(r.item, faction)} 랜덤 옵션`, meta: gearLinesText(r.item.extra ?? {}, faction) }, 0, 3200);
          render();
        },
      });
    }
    close = itemDialog({ heading: TAB_NAMES.gear, name: def.name, desc: lines.join('\n'), art: gearArt(def.kind, 'legendary'), have: `골드 ${save.shared.tradeCoins}`, lock: locked(), actions });
  };

  /** 설계도 제작 상세 (C.681): 영웅 장비 1개 — 옵션 종류 = 설계도, 값만 굴림 */
  const openBlueprint = (id: string) => {
    const c = blueprintCost(id)!;
    let close: () => void = () => {};
    const block = locked() ?? costBlock(save, { ...c.mats, [id]: 1 }, c.gold);
    close = itemDialog({
      heading: TAB_NAMES.gear, name: blueprintName(id, faction), art: gearArt(blueprintGearKind(id), 'epic'),
      desc: [`영웅 ${gearKindName(blueprintGearKind(id), faction)} · ★${craftStar(save)}(지금 단계 권장)`, `재료: ${haveText(save, c.mats)} · 골드 ${c.gold}`].join('\n'),
      have: `설계도 ${save.shared.items[id] ?? 0} · 골드 ${save.shared.tradeCoins}`, lock: locked(),
      actions: [{
        key: 'craft', label: () => `제작 · 골드 ${c.gold}`, variant: 'primary', disabled: block !== null, note: block ?? undefined,
        onClick: () => {
          const r = craftBlueprint(save, id);
          close();
          if (!r.ok) return void showToast({ eyebrow: title, title: '만들 수 없다', meta: r.reason }, 0, 2600);
          hd.persist();
          showToast({ eyebrow: title, title: `${gearName(r.item, faction)} 완성`, meta: gearLinesText(r.item.stats, faction) }, 0, 3200);
          render();
        },
      }],
    });
  };

  /** 설계도 교환: 3장을 차례로 고른 뒤 확인 (첫 번째로 고른 설계도는 결과에서 빠진다) */
  const openExchange = () => {
    const block = locked();
    if (block) return void showToast({ eyebrow: title, title: '설계도 교환', meta: block }, 0, 2400);
    const picks: string[] = [];
    const step = () => {
      const left = (id: string) => (save.shared.items[id] ?? 0) - picks.filter((x) => x === id).length;
      const opts = ownedLegendBlueprints(save).filter((id) => left(id) > 0);
      if (picks.length < 3 && opts.length === 0) return void showToast({ eyebrow: title, title: '설계도 교환', meta: '전설 설계도가 모자라다' }, 0, 2400);
      if (picks.length === 3) {
        return void confirmDialog({
          title: '설계도 교환', body: `${picks.map((id) => blueprintName(id, faction)).join(' · ')} → 전설 설계도 1장(${blueprintName(picks[0]!, faction)} 제외)`, yes: '교환', no: '아니요',
          onYes: () => {
            const r = exchangeLegendBlueprints(save, picks);
            if (!r.ok) return void showToast({ eyebrow: title, title: '교환할 수 없다', meta: r.reason }, 0, 2600);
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
      desc: [evItemEffectText(id, faction.id), `재료: ${haveText(save, r.mats)} · 골드 ${r.gold}`, `가진 수 ${save.shared.items[id] ?? 0}`].filter(Boolean).join('\n'), // 효과 한 줄 먼저 (코딩393)
      have: `골드 ${save.shared.tradeCoins}`, lock: locked(),
      actions: [{
        key: 'craft', label: () => `제작 · 골드 ${r.gold}`, variant: 'primary', disabled: block !== null, note: block ?? undefined,
        onClick: () => {
          const res = craftItem(save, id);
          close();
          if (!res.ok) return void showToast({ eyebrow: title, title: '만들 수 없다', meta: res.reason }, 0, 2600);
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
        return itemCard({ id: def.id, name: def.name, art: gearArt(def.kind, 'legendary'), grade: 'legendary', badge: bpN > 0 ? `설계도 ${bpN}` : n > 0 ? `보유 ${n}` : undefined, foot: bpN <= 0 ? '설계도 없음' : ok ? '제작 가능' : '재료 모자람', onClick: () => openLegend(def.id) });
      }).concat([(() => {
        // 설계도 교환 (C.681): 전설 설계도 3장 → 무작위 다른 전설 설계도 1장 (첫 번째로 넣은 설계도는 결과에서 빠진다)
        const total = ownedLegendBlueprints(save).reduce((a, id) => a + (save.shared.items[id] ?? 0), 0);
        return itemCard({ id: 'bp-exchange', name: '설계도 교환', art: iconArt('v2-swap'), grade: 'legendary', badge: `전설 설계도 ${total}`, foot: total >= 3 ? '교환 가능' : '설계도 모자람', onClick: openExchange });
      })()]).concat(ownedBlueprints(save).map((id) => {
        // 가진 설계도만 칸이 열린다 (C.681, 마스터 추천안)
        const c = blueprintCost(id)!;
        const ok = costBlock(save, { ...c.mats, [id]: 1 }, c.gold) === null;
        return itemCard({ id, name: blueprintName(id, faction), art: gearArt(blueprintGearKind(id), 'epic'), grade: 'epic', badge: `보유 ${save.shared.items[id] ?? 0}`, foot: ok ? '제작 가능' : '재료 모자람', onClick: () => openBlueprint(id) });
      }))
      : SMITH_ITEM_IDS.map((id) => {
        const r = itemRecipe(id)!;
        return itemCard({ id, name: getGoldItem(id)?.name ?? id, art: iconArt(id === 'trait-reset' ? 'i-slot' : 'i-loop'), badge: `보유 ${save.shared.items[id] ?? 0}`, price: { icon: 'v2-coin', value: r.gold }, onClick: () => openItem(id) });
      });
    // 안내 줄(전설은 여기서만·재료 개수·강화는 가방에서 / 초기화권을 만든다)은 삭제 — 쓰는 법 덧붙임 금지 (GDD 14-6, C.681)
    lcdPage(root, { cls: 'bha-shop bha-shop--cards bha-smith', cols: 'minmax(0, 1fr)' }, lcdHead({ title, aside: [] }), [tabs, itemGrid(cards, '만들 것이 없다.')], []);
  }
  render();
}
