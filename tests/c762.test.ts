// C.762 (GDD 5절 v6.493): 회복 물건 4종(소형·중형·대형 회복약·치료제) 도트 그림 — 먹이 그림과 같은 34×32, 파일 = public/art/item-<id>.png
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { findArtFile } from '../src/data/art/files';
import { itemArtKey } from '../src/ui/bha/itemArt';

const HEAL = ['heal-patch', 'battle-potion', 'heal-salve', 'w-hp-potion'];
const size = (name: string) => {
  const p = new URL(`../public/art/${name}`, import.meta.url);
  expect(existsSync(p)).toBe(true);
  const b = readFileSync(p);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};

describe('회복 물건 그림', () => {
  it('그림 키 item.<id> → 파일 item-<id>.png', () => {
    expect(itemArtKey('heal-patch')).toBe('item.heal-patch');
    expect(findArtFile(itemArtKey('heal-salve'), ['item-heal-salve.png'])).toBe('art/item-heal-salve.png');
    expect(findArtFile(itemArtKey('battle-haste'), ['item-heal-salve.png'])).toBeNull(); // 그림 없는 소모품 = 지금 아이콘
  });
  it('4장 그림 파일이 있다 (C.828: 크기는 그림 바꾸기 도구 범위 16~256px — 사용자가 다른 크기로 바꿀 수 있다)', () => {
    for (const name of ['food-basic.png', ...HEAL.map((id) => `item-${id}.png`)]) for (const v of size(name)) expect(v >= 16 && v <= 256, name).toBe(true);
  });
  it('화면: 가방·보상·상점·팔기·방 빠른 사용·소모품 칸이 소모품 그림을 쓴다 (종족 분기 없음)', () => {
    const src = (f: string) => readFileSync(new URL(`../src/ui/${f}`, import.meta.url), 'utf8');
    expect(src('bha/lootGrid.ts')).toContain(": consumableArt(id, category)");
    expect(src('rewardItems.ts')).toContain('consumableArt(s.id)');
    expect(src('shopView.ts').match(/consumableArt\(/g)?.length).toBe(2);
    expect(src('bha/dock.ts')).toContain('itemArtSrc(q.id)');
    expect(src('equipView.ts')).toContain('artIcon(itemArtKey(bid)'); // 소모품 칸 그림 (상세 창은 C.772 에서 삭제 — 고르기 창)
    for (const f of ['bha/itemArt.ts', 'bha/lootGrid.ts']) expect(src(f)).not.toMatch(/hollow|shinigami/);
  });
});
