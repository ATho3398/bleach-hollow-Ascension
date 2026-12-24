// 물건 그림 (C.976): 게임이 쓰는 그림 함수 그대로. 그림이 없으면 아이콘.
import { artUrls } from '../../data/art/manifest';
import type { FoodId } from '../../engine/faction';
import { iconArt, imageArt } from '../../ui/bha/itemUi';
import { iconImage, el } from '../../ui/bha/dom';
import { foodArt, itemArtOr } from '../../ui/bha/lootGrid';
import { fixArt, ROOT } from '../shared/root';
import type { ArtRef } from './catalog';

const known = (id: string): boolean => !!document.getElementById(id) || !!iconImage(id)?.src;

export function artOf(a: ArtRef): HTMLElement {
  const box = el('span', 'bha-pt-art');
  const pick = (): HTMLElement => {
    if (a.food) return foodArt(a.food as FoodId);
    const src = a.art ? artUrls(a.art, ROOT).src : null;
    if (src) return imageArt(src);
    const icon = known(a.icon) ? a.icon : 'i-guard';
    return a.item ? itemArtOr(a.item, icon) : iconArt(icon);
  };
  try {
    box.append(pick());
  } catch {
    box.append(iconArt('i-basic'));
  }
  for (const img of box.querySelectorAll('img')) img.loading = 'lazy';
  return fixArt(box);
}
