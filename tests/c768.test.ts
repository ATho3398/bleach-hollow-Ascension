// C.768 (GDD 9-1 v6.499, 사용자 2026-12-09 "칼날 너무 작고 손잡이 반영 안됨 체크"): 무기 강화 팝업 확대 칸 크기 규칙 —
// 칸 짧은 변의 90%(ZOOM_FILL) 안 가장 큰 정수 배율 · 칼날 큰 대각선 판(1배) · 손잡이 = 쓰카 도트 그림(종족 설정 weaponPartArt.handle) · 코등이 3배
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { findArtFile } from '../src/data/art/files';
import { getFaction } from '../src/data/factions';
import { partArtKey, pixelScale, ZOOM_FILL } from '../src/ui/weaponView';

const art = (name: string) => {
  const p = new URL(`../public/art/${name}`, import.meta.url);
  expect(existsSync(p)).toBe(true);
  const b = readFileSync(p);
  return { size: [b.readUInt32BE(16), b.readUInt32BE(20)], apng: b.includes(Buffer.from('acTL')) };
};
/** 팝업 확대 칸(844×390 화면에서 274×262) */
const BOX = Math.floor(262 * ZOOM_FILL);

describe('손잡이 팝업 = 쓰카 도트 그림', () => {
  it('두 종족 손잡이 그림 키 = weapon.tsuka (종족 설정) → public/art/weapon-tsuka.png', () => {
    for (const id of ['shinigami', 'hollow']) expect(partArtKey(getFaction(id), 'handle')).toBe('weapon.tsuka');
    expect(findArtFile('weapon.tsuka', ['weapon-tsuka.png'])).toBe('art/weapon-tsuka.png');
  });
  it('대각선 판 249×251 움직이는 PNG(빛 띠 → 후치 별 한 번)', () => {
    expect(art('weapon-tsuka.png')).toEqual({ size: [249, 251], apng: true });
  });
});

describe('확대 칸 크기 규칙', () => {
  it('ZOOM_FILL = 0.9: 코등이 64 = 3배(4배는 칸을 넘음), 칼날·손잡이 큰 판 = 1배', () => {
    expect(ZOOM_FILL).toBe(0.9);
    expect(pixelScale(BOX, 64)).toBe(3);
    expect(pixelScale(BOX, 270)).toBe(1);
    expect(pixelScale(BOX, 251)).toBe(1);
  });
  it('칼날 판 = 269×270 (칼 228×224 ≈ 칸 262 의 85~90%)', () => {
    for (const n of ['weapon-blade-dark.png', 'weapon-blade-white.png']) expect(art(n)).toEqual({ size: [269, 270], apng: true });
    expect(224 / 262).toBeGreaterThanOrEqual(0.85);
    expect(228 / 262).toBeLessThanOrEqual(0.9);
  });
});
