// 저절로 계산되는 결과 (C.976, GDD 17-5): 고친 값이 게임에서 어떻게 보이는지. 게임이 쓰는 함수 그대로 부르므로 따로 고칠 수 없고, 값을 바꾸면 바로 따라 바뀐다.
import { BALANCE } from '../../config/balance';
import { PATCH_TREES } from '../../config/patch/runtime';
import { FACTIONS } from '../../data/factions';
import { GEAR_GRADES, GEAR_GRADE_NAMES, type GearGrade } from '../../data/gear';
import { getForm } from '../../data/evolution';
import { engraveSellPrice, gearSellPrice, listPrices, sellPriceOf } from '../../engine/sellPrice';
import { detachEffectText } from '../../engine/traitShop';
import { traitDescription } from '../../engine/evolution/traitPool';
import { engraveId, type EngraveEffect } from '../../engine/weapon';
import { wandererFirstPrice } from '../../engine/wanderer';
import { WANDERER_ITEMS } from '../../data/shop';
import { petUniqueText } from '../../inventory';
import { engraveEffectText } from '../../weapon';
import { evoUniqueLines } from '../../ui/evolutionPanel';
import { uniqueFxLines } from '../../ui/uniqueText';
import type { Item } from './catalog';

export interface AutoLine { label: string; text: string }
const gold = (n: number): string => `${n.toLocaleString('ko-KR')} 골드`;
/** 종족마다 글이 같으면 한 줄, 다르면 종족 이름을 붙여 따로 */
function perFaction(label: string, f: (id: string) => string): AutoLine[] {
  const all = FACTIONS.map((x) => ({ name: x.name, text: f(x.id) })).filter((x) => x.text);
  if (new Set(all.map((x) => x.text)).size <= 1) return all.slice(0, 1).map((x) => ({ label, text: x.text }));
  return all.map((x) => ({ label: `${label} · ${x.name}`, text: x.text }));
}

export function autoLines(it: Item): AutoLine[] {
  const a = it.auto;
  if (!a) return [];
  try {
    switch (a.kind) {
      case 'item': {
        const list = listPrices(a.ref);
        return [{ label: '파는 값', text: `${gold(sellPriceOf(a.ref))}${list.length ? ` (가장 싼 가격 ${gold(Math.min(...list))}의 ${Math.round(BALANCE.provisional.sell.shopRate * 100)}%)` : ''}` }];
      }
      case 'wanderer': {
        const w = WANDERER_ITEMS.find((x) => x.id === a.ref)!;
        const id = w.kind === 'food' ? `food-${w.food}` : w.item ?? w.id;
        const out: AutoLine[] = [{ label: '첫 방문 값', text: gold(wandererFirstPrice(w.id)) }];
        const grade = /^w-(gear|engrave)-(\w+)$/.exec(w.id);
        if (grade) out.push({ label: '파는 값', text: gold(grade[1] === 'gear' ? gearSellPrice(grade[2]!) : engraveSellPrice(grade[2] === 'legend' ? 'legendary' : grade[2]!)) });
        else if (['food', 'item', 'consumable'].includes(w.kind) || w.item) out.push({ label: '파는 값', text: `1개 ${gold(sellPriceOf(id))}` });
        return out;
      }
      case 'gearGrade': return [{ label: '파는 값', text: gold(gearSellPrice(a.ref as GearGrade)) }];
      case 'engrave': return GEAR_GRADES.flatMap((g) => perFaction(GEAR_GRADE_NAMES[g], (f) => `${engraveEffectText(engraveId(a.ref as EngraveEffect, g), f)} · 파는 값 ${gold(engraveSellPrice(g))}`));
      case 'legend': {
        const raw = (PATCH_TREES.get('data/gear/gear') as { legends: { id: string; unique?: unknown[] }[] }).legends.find((x) => x.id === a.ref);
        return FACTIONS.slice(0, 1).flatMap((f) => uniqueFxLines((raw?.unique ?? []) as Parameters<typeof uniqueFxLines>[0], f)).map((text, i) => ({ label: `효과 ${i + 1}`, text }));
      }
      case 'trait': return [{ label: '게임에 보이는 효과', text: detachEffectText(BALANCE.provisional.traitShop[a.ref] as Parameters<typeof detachEffectText>[0]) }];
      case 'pool': return [{ label: '게임에 보이는 효과', text: traitDescription(a.ref) }];
      case 'pet': return perFaction('게임에 보이는 효과', (id) => petUniqueText({ id: a.ref, level: 1, up: 0 } as Parameters<typeof petUniqueText>[0], { id }));
      case 'form': {
        const st = getForm(a.ref)?.stats;
        const sum = st ? Object.values(st).reduce((x: number, y) => x + (y as number), 0) : 0;
        return [...(sum ? [{ label: '능력치 합', text: String(Math.round(sum * 100) / 100) }] : []), ...FACTIONS.flatMap((f) => evoUniqueLines(a.ref, f.id, f.liberation.name).map((l) => ({ label: `${f.name} · ${l.label}`, text: l.text })))];
      }
    }
  } catch {
    return [{ label: '결과', text: '이 값으로는 계산할 수 없습니다.' }];
  }
}
