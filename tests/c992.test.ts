// C.992: 먹이·소모품 그림 세로 가운데 · 가방 제련석·설계도 그림 · 요루이치 방 대기 = 오른쪽 (GDD 5·9-4)
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import ICONS from '../src/data/art/iconImages.json';
import { getPet, petIdleFlip, petPlace, petWalkFlip, PET_PLACES } from '../src/data/pets';
import { studioCatalog } from '../src/studio/catalog';
import { ITEM_ICON_IDS, itemArtKey, itemArtSrc } from '../src/ui/bha/itemArt';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(p, 'utf8');

describe('C.992 가방 그림', () => {
  it('제련석 = 상점·보상 창 그림 아이콘과 같은 파일', () => {
    const icons = ICONS.icons as Record<string, { art: string }>;
    for (const [id, iconId] of Object.entries(ITEM_ICON_IDS)) {
      expect(itemArtKey(id)).toBe(icons[iconId]!.art);
      expect(existsSync(`public/art/${itemArtKey(id).replace(/\./g, '-')}.png`)).toBe(true);
    }
    expect(itemArtSrc('refine-stone', ['icon-refine.png'])).toContain('art/icon-refine.png');
    expect(existsSync('public/art/item-refine-stone.png')).toBe(false); // 복사본을 만들지 않는다
    expect(studioCatalog().find((x) => x.id === 'refine-stone')).toMatchObject({ artKey: 'icon.refine', iconId: 'v2-refine' });
  });
  it('다른 물건의 그림 키는 그대로', () => {
    expect(itemArtKey('heal-patch')).toBe('item.heal-patch');
    expect(itemArtKey('bp:armor:hp')).toBe('item.blueprint');
  });
  it('설계도 = 대장간과 같은 장비 그림', () => {
    expect(uiSource('lcdScreens')).toContain("gearArt(blueprintGearKind(id), 'epic', undefined, undefined, bp.opt)");
  });
  it('먹이·소모품 그림은 칸 세로 가운데 맞춤', () => {
    const fit = read('src/ui/bha/itemUi.ts');
    expect(fit).toContain("const mid = img.matches('.bha-itemart--food, .bha-itemart--item')");
    expect(fit).toContain('mid ? Math.min((full - o.h * z) / 2, bh - o.h * z)');
  });
});

describe('C.992 요루이치 대기 방향', () => {
  const art = getPet('pet-yoruichi')!.art;
  const shown = (flip: boolean) => ((petPlace(art).facing === 'right') !== flip ? 'right' : 'left');
  it('방 대기 = 화면 오른쪽, 모험·전투 = 캐릭터가 보는 쪽(왼쪽) 그대로', () => {
    expect(shown(petIdleFlip(art))).toBe('right');
    expect(shown(petWalkFlip(art))).toBe('left');
  });
  it('다른 펫은 방에서도 그대로', () => {
    for (const k of Object.keys(PET_PLACES)) if (k !== art) expect(petIdleFlip(k), k).toBe(petWalkFlip(k));
  });
  it('방만 부른다 (붙이기 전에)', () => {
    expect(read('src/ui/roomView.ts')).toContain('faceIdleDirection(buddy); char.append(buddy);');
    expect(uiSource('battleView')).not.toContain('faceIdleDirection');
    expect(read('src/ui/bha/walk.ts')).not.toContain('faceIdleDirection');
  });
});
