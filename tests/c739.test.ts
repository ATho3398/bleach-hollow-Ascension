// C.739 (GDD 9-1 v6.469): 무기 강화 팝업 — 부위 그림 파일이 있으면 확대 칸에 그 도트 그림, 코등이 = 기본 코등이(코등이 번호 1)
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { findArtFile } from '../src/data/art/files';
import { PART_ART_KEY } from '../src/ui/weaponView';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('무기 부위 그림', () => {
  it('부위마다 그림 키 weapon.<부위>, 파일 규칙 = public/art/weapon-<부위>.png', () => {
    expect(PART_ART_KEY.guard).toBe('weapon.guard');
    expect(findArtFile('weapon.guard', ['weapon-guard.png'])).toBe('art/weapon-guard.png');
  });
  it('기본 코등이 그림 = 64×64 PNG 가 들어 있다', () => {
    const p = new URL('../public/art/weapon-guard.png', import.meta.url);
    expect(existsSync(p)).toBe(true);
    const b = readFileSync(p);
    expect(b.readUInt32BE(16)).toBe(64); // IHDR 가로
    expect(b.readUInt32BE(20)).toBe(64); // IHDR 세로
  });
  it('팝업 확대 칸: 그림이 있으면 img(픽셀 그대로), 없으면 칼 실루엣 확대', () => {
    const view = read('src/ui/weaponView.ts');
    expect(view).toContain('pic.append(partZoomArt(p)');
    expect(view).toContain('if (!src) return weaponSilhouette({ zoom: p });');
    expect(read('src/ui/bha/screens-lcd.css')).toMatch(/\.bha-wpzoom__img \{[^}]*image-rendering: pixelated/);
  });
});
