// C.760 (GDD 9-1 v6.491): 무기 강화 팝업 칼날 확대 칸 = 기본 칼날 도트 그림(45° 대각선 판 156×156, 반짝 연출 APNG) — 사신 먹색 칼날 · 호로 흰 칼날, 종족 설정 weaponPartArt
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { findArtFile } from '../src/data/art/files';
import { getFaction } from '../src/data/factions';
import { parseFactionConfig } from '../src/engine/faction';
import { partArtKey, PART_ART_KEY } from '../src/ui/weaponView';

const png = (name: string) => {
  const p = new URL(`../public/art/${name}`, import.meta.url);
  expect(existsSync(p)).toBe(true);
  const b = readFileSync(p);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};

describe('종족별 칼날 그림', () => {
  it('종족 설정 weaponPartArt: 사신 칼날 = weapon.blade.dark · 호로 = weapon.blade.white, 나머지 부위는 공용 키', () => {
    expect(partArtKey(getFaction('shinigami'), 'blade')).toBe('weapon.blade.dark');
    expect(partArtKey(getFaction('hollow'), 'blade')).toBe('weapon.blade.white');
    for (const f of [getFaction('shinigami'), getFaction('hollow')]) {
      expect(partArtKey(f, 'guard')).toBe(PART_ART_KEY.guard);
      expect(partArtKey(f, 'handle')).toBe(PART_ART_KEY.handle);
    }
    expect(partArtKey({}, 'blade')).toBe('weapon.blade');
  });
  it('그림 파일 = public/art/weapon-blade-dark.png · weapon-blade-white.png (156×156, 움직이는 PNG = acTL 조각)', () => {
    expect(findArtFile('weapon.blade.dark', ['weapon-blade-dark.png'])).toBe('art/weapon-blade-dark.png');
    for (const n of ['weapon-blade-dark.png', 'weapon-blade-white.png']) {
      expect(png(n)).toEqual([156, 156]);
      expect(readFileSync(new URL(`../public/art/${n}`, import.meta.url)).includes(Buffer.from('acTL'))).toBe(true); // 칼날 따라 빛줄기 → 칼끝 반짝
    }
  });
  it('검증: weaponPartArt 는 부위 키 → 비어 있지 않은 그림 키', () => {
    const base = JSON.parse(readFileSync(new URL('../src/data/factions/shinigami.json', import.meta.url), 'utf8'));
    expect(() => parseFactionConfig(base)).not.toThrow();
    expect(() => parseFactionConfig({ ...base, weaponPartArt: { sword: 'x' } })).toThrow(/weaponPartArt\.sword/);
    expect(() => parseFactionConfig({ ...base, weaponPartArt: { blade: '' } })).toThrow(/weaponPartArt\.blade/);
  });
});
