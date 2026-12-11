// C.832 펫 위치 재조정 (GDD 9-4): 방·전투 땅 펫 발바닥 = 캐릭터 발바닥 줄 · 공중 펫 = 어깨~머리 높이(airHeight) ·
// facing 있는 펫은 어느 화면이든 캐릭터 쪽(몸통박치기·걷기 방향)을 본다 · 방 펫 겹침 한도(roomMaxOverlap, 방 물건 안 가림)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import PLACE from '../src/data/pets/place.json';
import { CHAR_FACING, PET_AIR_HEIGHT, petPlace, petWalkFlip, ROOM_PET_MAX_OVERLAP } from '../src/data/pets';
import { hostAxisY } from '../src/ui/bha/pet';

const read = (p: string) => readFileSync(p, 'utf8');

describe('C.832 펫 위치 재조정', () => {
  it('임시값은 데이터(place.json)에 provisional 로', () => {
    expect(PET_AIR_HEIGHT).toBe(PLACE.airHeight);
    expect(PET_AIR_HEIGHT).toBeGreaterThanOrEqual(0);
    expect(PET_AIR_HEIGHT).toBeLessThan(0.5); // 어깨~머리
    expect(ROOM_PET_MAX_OVERLAP).toBe(PLACE.roomMaxOverlap);
    expect(ROOM_PET_MAX_OVERLAP).toBeLessThanOrEqual(0.15);
    expect(PLACE.airHeightNote).toContain('provisional');
    expect(PLACE.roomMaxOverlapNote).toContain('provisional');
  });
  it('요루이치·쿠카푸로 = 캐릭터가 보는 쪽(전투 몸통박치기·모험 걷기 방향)을 본다', () => {
    for (const k of ['pet.yoruichi-cat', 'pet.kukkapuro']) {
      const p = petPlace(k);
      expect(p.facing).toBeTruthy();
      const shown = petWalkFlip(k) ? (p.facing === 'left' ? 'right' : 'left') : p.facing;
      expect(shown).toBe(CHAR_FACING);
    }
    // 방·전투에서도 같은 반전 (옛: 방·전투 = flip 그대로라 요루이치가 반대쪽)
    const src = read('src/ui/bha/pet.ts');
    expect(src).toContain('const flipped = petWalkFlip(key);');
    expect(src).not.toContain("if (petPlace(key).flip) img.style.transform");
  });
  it('세로 축: 회전 없으면 top, 세로 폰 90° 회전이면 화면 오른쪽 끝의 음수', () => {
    const flat = hostAxisY({ offsetHeight: 100 }, { width: 400, height: 200 }, false);
    expect(flat.k).toBe(0.5);
    expect(flat.lo({ left: 10, top: 30, width: 5 })).toBe(30);
    expect(flat.len({ width: 5, height: 7 })).toBe(7);
    const rot = hostAxisY({ offsetHeight: 100 }, { width: 200, height: 400 }, true);
    expect(rot.k).toBe(0.5);
    expect(rot.lo({ left: 10, top: 30, width: 5 })).toBe(-15);
    expect(rot.len({ width: 5, height: 7 })).toBe(5);
  });
  it('높이는 몸 그림에서 자동 — 종족·펫 이름 분기 없음, 전투·방 모두', () => {
    const src = read('src/ui/bha/pet.ts');
    expect(src.match(/petLiftY\(/g)?.length).toBeGreaterThanOrEqual(3); // 정의 + 전투 + 방
    expect(src).toContain('headY + (feetY - headY) * PET_AIR_HEIGHT');
    expect(src).not.toMatch(/hollow|shinigami|yoruichi/);
  });
});
