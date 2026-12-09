// C.761 (GDD 9-1 v6.492): 무기 탭 메인 칼 = 카타나 도트 그림(옆모습 212×32, 3배) — 사신 먹색 칼날 · 호로 흰 칼날, 종족 설정 weaponArt. 없으면 칼 실루엣
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { findArtFile } from '../src/data/art/files';
import { getFaction } from '../src/data/factions';
import { parseFactionConfig } from '../src/engine/faction';
import { KATANA_ART, KATANA_BOX, KATANA_T, katanaX } from '../src/ui/weaponView';

const file = (name: string) => new URL(`../public/art/${name}`, import.meta.url);
const view = readFileSync(new URL('../src/ui/weaponView.ts', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/ui/bha/screens-lcd.css', import.meta.url), 'utf8');

describe('무기 탭 메인 카타나 그림', () => {
  it('종족 설정 weaponArt: 사신 = weapon.katana.dark · 호로 = weapon.katana.white (코드에 종족 분기 없음)', () => {
    expect(getFaction('shinigami').weaponArt).toBe('weapon.katana.dark');
    expect(getFaction('hollow').weaponArt).toBe('weapon.katana.white');
    expect(view).not.toMatch(/faction\.id === '(hollow|shinigami)'/);
  });
  it('그림 파일 = public/art/weapon-katana-dark.png · weapon-katana-white.png (212×32, 움직이는 PNG = acTL 조각)', () => {
    expect(findArtFile('weapon.katana.dark', ['weapon-katana-dark.png'])).toBe('art/weapon-katana-dark.png');
    for (const n of ['weapon-katana-dark.png', 'weapon-katana-white.png']) {
      expect(existsSync(file(n))).toBe(true);
      const b = readFileSync(file(n));
      expect([b.readUInt32BE(16), b.readUInt32BE(20)]).toEqual([KATANA_ART.w, KATANA_ART.h]);
      expect(b.includes(Buffer.from('acTL'))).toBe(true); // 칼날 따라 빛줄기 → 칼끝 반짝
    }
  });
  it('정수 배율 3: 그림 상자 = 필드(620px) 가운데 636px, 부위 점은 그림 자리(손잡이 → 코등이 → 칼날 → 각인 순)', () => {
    const W = KATANA_ART.fieldW;
    expect((KATANA_BOX.width * W) / 100).toBeCloseTo(KATANA_ART.w * KATANA_ART.scale, 6);
    expect(KATANA_BOX.left + KATANA_BOX.width / 2).toBeCloseTo(50, 6);
    expect((katanaX(KATANA_T.guard) * W) / 100).toBeCloseTo((KATANA_BOX.left * W) / 100 + 59.5 * 3, 6); // 코등이 옆면 가운데 = 그림 x 59
    const xs = (['handle', 'guard', 'blade', 'engrave'] as const).map((p) => katanaX(KATANA_T[p]));
    expect([...xs].sort((a, b) => a - b)).toEqual(xs);
    for (const x of xs) expect(x > 0 && x < 100).toBe(true);
    expect(css).toMatch(/\.bha-wpsword__img \{[^}]*image-rendering: pixelated/);
  });
  it('검증: weaponArt 는 비어 있지 않은 그림 키', () => {
    const base = JSON.parse(readFileSync(new URL('../src/data/factions/shinigami.json', import.meta.url), 'utf8'));
    expect(() => parseFactionConfig(base)).not.toThrow();
    expect(() => parseFactionConfig({ ...base, weaponArt: '' })).toThrow(/weaponArt/);
    const { weaponArt: _, ...noArt } = base;
    expect(parseFactionConfig(noArt).weaponArt).toBeUndefined();
  });
});
