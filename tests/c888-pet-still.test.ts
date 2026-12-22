// C.888 (GDD 9-4 v6.602): 펫 창·목록 칸의 펫 그림 = 정지 그림 한 장(대기 동작 첫 장), 방·모험·전투 따라다니는 펫은 그대로 움직임.
// 사용자 2026-12-15 "그 펫창, 선택에서도 움직일 필요는 없는데. 걍 정지이미지로 ㄱㄱ."
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { ART_FILES } from '../src/data/art/files';
import { PETS } from '../src/data/pets';
import { PET_STILL_SUFFIX, petCardSrc, petArtSrc, petStillOf } from '../src/ui/bha/pet';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(p, 'utf8');

/** webp 그림 판 크기 + 움직이는 그림인지 (RIFF 머리만 읽음) */
function webpInfo(path: string): { w: number; h: number; anim: boolean } {
  const b = readFileSync(path);
  expect(b.toString('ascii', 0, 4)).toBe('RIFF');
  expect(b.toString('ascii', 8, 12)).toBe('WEBP');
  const kind = b.toString('ascii', 12, 16);
  if (kind === 'VP8X') return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3), anim: (b[20]! & 0x02) !== 0 };
  if (kind === 'VP8L') { const v = b.readUInt32LE(21); return { w: 1 + (v & 0x3fff), h: 1 + ((v >> 14) & 0x3fff), anim: false }; }
  return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff, anim: false }; // 'VP8 '
}

const nameOf = (src: string) => src.slice(src.lastIndexOf('/') + 1);
const factions = readdirSync('src/data/factions').filter((f) => f.endsWith('.json')).map((f) => JSON.parse(read(`src/data/factions/${f}`)) as { petArt?: Record<string, string> });

describe('C.888 펫 창·목록 칸 = 정지 그림', () => {
  it('모든 펫(종족 그림 키 포함)의 움직이는 카드 그림마다 같은 판 크기의 움직이지 않는 -still 그림이 있다', () => {
    let n = 0;
    for (const f of [undefined, ...factions]) {
      for (const p of PETS) {
        const src = petCardSrc(p.id, f) ?? petArtSrc(p.id, f);
        if (!src || !existsSync(`public/art/${nameOf(src)}`)) continue;
        const still = petStillOf(src);
        if (!webpInfo(`public/art/${nameOf(src)}`).anim) { expect(still, p.id).toBe(src); continue; } // 원래 정지 그림(콘)은 그대로
        expect(still, p.id).not.toBe(src);
        expect(nameOf(still)).toBe(nameOf(src).replace(/\.webp$/, `${PET_STILL_SUFFIX}.webp`));
        const a = webpInfo(`public/art/${nameOf(src)}`), b = webpInfo(`public/art/${nameOf(still)}`);
        expect(b.anim, nameOf(still)).toBe(false);
        expect([b.w, b.h], nameOf(still)).toEqual([a.w, a.h]); // 판 크기 같음 = 상자·자리 그대로
        n++;
      }
    }
    expect(n).toBeGreaterThan(5);
  });

  it('petStillOf: 같은 폴더 주소로 바꾸고, 정지 그림이 없으면 원본 그대로', () => {
    const files = ['pet-chappy.webp', 'pet-chappy-still.webp', 'pet-kon.webp'];
    expect(petStillOf('/bleach-hollow-Ascension/art/pet-chappy.webp', files)).toBe('/bleach-hollow-Ascension/art/pet-chappy-still.webp');
    expect(petStillOf('./art/pet-chappy.webp', files)).toBe('./art/pet-chappy-still.webp');
    expect(petStillOf('/art/pet-kon.webp', files)).toBe('/art/pet-kon.webp');
    expect(ART_FILES).toContain('pet-chappy-still.webp');
    expect(ART_FILES).not.toContain('pet-kon-still.webp');
  });

  it('창 안(petCardArt) = 정지 그림, 상자·배치값은 원본 파일 기준', () => {
    const src = read('src/ui/bha/pet.ts');
    const card = src.slice(src.indexOf('export function petCardArt'), src.indexOf('export const PET_STILL_SUFFIX'));
    expect(card).toContain('const still = petStillOf(src)');
    expect(card).toContain('fitArt(still, undefined, petCenterBox(src) ?? petCardBox(src))');
    expect(card).toContain('tagPlace(img, placeOf(artStemOfSrc(src)))');
    // 펫 창·가방 펫 탭·장비 칸·펫 스킨·보상 칸은 모두 petCardArt 를 거친다
    for (const f of ['src/ui/equipView.ts', 'src/ui/lcdScreens.ts', 'src/ui/rewardItems.ts']) expect(f.endsWith('/lcdScreens.ts') ? uiSource('lcdScreens') : read(f)).toContain('petCardArt(');
  });

  it('홈·걷기·전투 따라다니는 펫(petArt/petBuddy) = 원본 움직이는 그림 그대로', () => {
    const src = read('src/ui/bha/pet.ts');
    const art = src.slice(src.indexOf('export function petArt('), src.indexOf('export function petBuddy('));
    expect(art).toContain('const src = petArtSrc(petId, faction)');
    expect(art).not.toContain('petStillOf');
    expect(webpInfo('public/art/pet-chappy.webp').anim).toBe(true);
    expect(webpInfo('public/art/pet-hell-butterfly.webp').anim).toBe(true);
  });

  it('굽기 스크립트·측정 도구', () => {
    expect(read('scripts/pet-card-frame.py')).toContain('im.seek(0)');
    const perf = read('scripts/perf/open-windows.cjs');
    expect(perf).toContain("['펫 창'");
    expect(perf).toContain('PERF_HOLD');
  });
});
