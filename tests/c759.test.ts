// C.759 (GDD 9-1 v6.490): 무기 강화 팝업 — 부위 그림 파일이 있으면 확대 칸에 그 도트 그림(정수 배율), 코등이 = 기본 코등이(코등이 번호 1)
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { findArtFile } from '../src/data/art/files';
import { PART_ART_KEY, pixelScale } from '../src/ui/weaponView';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('무기 부위 그림', () => {
  it('부위마다 그림 키 weapon.<부위>, 파일 규칙 = public/art/weapon-<부위>.png', () => {
    expect(PART_ART_KEY).toEqual({ handle: 'weapon.handle', guard: 'weapon.guard', blade: 'weapon.blade', engrave: 'weapon.engrave' });
    expect(findArtFile('weapon.guard', ['weapon-guard.png'])).toBe('art/weapon-guard.png');
  });
  it('기본 코등이 그림 = 64×64 PNG 가 들어 있다', () => {
    const p = new URL('../public/art/weapon-guard.png', import.meta.url);
    expect(existsSync(p)).toBe(true);
    const b = readFileSync(p);
    expect(b.readUInt32BE(16)).toBe(64);
    expect(b.readUInt32BE(20)).toBe(64);
  });
  it('정수 배율 = 칸에 들어가는 가장 큰 정수 배, 최소 1', () => {
    expect(pixelScale(300, 64)).toBe(4);
    expect(pixelScale(255, 64)).toBe(3);
    expect(pixelScale(40, 64)).toBe(1);
    expect(pixelScale(300, 0)).toBe(1);
  });
  it('팝업 확대 칸: 그림이 있으면 img(픽셀 그대로), 없으면 칼 실루엣 확대', () => {
    const view = read('src/ui/weaponView.ts');
    expect(view).toContain('pic.append(partZoomArt(faction, p, pic, '); // C.761: 종족 설정 그림 키 · C.922: 진화체 전용 칼날
    expect(view).toContain('if (!src) return weaponSilhouette({ zoom: p });');
    expect(read('src/ui/bha/screens-lcd.css')).toMatch(/\.bha-wpzoom__img \{[^}]*image-rendering: pixelated/);
  });
});
