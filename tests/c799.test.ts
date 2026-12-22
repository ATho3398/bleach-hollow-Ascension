// C.799 (GDD 9-3·9-4 v6.523): 장비 탭 안 펫 분류·펫 칸 동작 복원(C.793 이전) — 위 [펫] 탭은 그대로 · 스킨 탭 캐릭터 카드도 발 중심
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(p, 'utf8');

describe('C.799', () => {
  it('장비 탭: 펫 분류 있음 · 펫 칸 = 장비 탭 안 펫 분류 (위 [펫] 탭으로 옮기지 않음) · 카드 = 같은 펫 창', () => {
    const eq = read('src/ui/equipView.ts');
    expect(eq).toContain("const kindTabs: EquipTab[] = ['all', ...GEAR_ITEM_KINDS, 'pet'];");
    expect(eq).not.toContain('openPets');
    expect(eq).toContain('onClick: () => openPet(faction, save, e.id, changedAt(`item:${e.id}`))');
    const l = uiSource('lcdScreens');
    expect(l).not.toContain('openPets');
    expect(l).toContain("{ id: 'pet', label: '펫'"); // 위 [펫] 탭은 그대로 (C.793)
  });
  it('스킨 탭 캐릭터 카드(.bha-skinpick) = C.875 부터 발 중심 대신 보이는 상자 가로·세로 가운데', () => {
    const u = read('src/ui/bha/itemUi.ts');
    expect(u).not.toContain("img.closest('.bha-skinpick') ? footCenterX(img) : null");
    expect(u).toContain("img.style.top = `${Math.round((full - o.h * zs) / 2 - o.y * zs)}px`;");
  });
});
