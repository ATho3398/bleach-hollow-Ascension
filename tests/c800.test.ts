// C.800 (GDD 9-4 v6.524): 모험 걷는 동안 걷기 그림(`<그림 키>-walk`)이 있는 펫 = 걷기 그림, 멈추면 기본 그림 — 펫 이름 하드코딩 없음
import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { findArtFile } from '../src/data/art/files';
import { getPet } from '../src/data/pets';
import { PET_WALK_SUFFIX } from '../src/ui/bha/pet';
import cardFit from '../src/data/pets/cardFit.json';

const read = (p: string) => readFileSync(p, 'utf8');

describe('C.800 펫 걷기 그림', () => {
  it('요루이치·쿠카푸로 = 걷기 그림 파일 + 맞춤 상자(기본·걷기 모두)', () => {
    for (const id of ['pet-yoruichi', 'pet-kukkapuro']) {
      const art = getPet(id)!.art;
      const stem = art.replace('.', '-');
      expect(findArtFile(`${art}${PET_WALK_SUFFIX}`, [`${stem}-walk.webp`])).toBe(`art/${stem}-walk.webp`);
      expect(existsSync(`public/art/${stem}-walk.webp`)).toBe(true);
      const b = cardFit.boxes as Record<string, unknown>;
      expect(b[`${stem}.webp`]).toBeTruthy();
      expect(b[`${stem}-walk.webp`]).toBeTruthy();
    }
  });
  it('petArt 가 파일이 있으면 자동으로 data-walk · 걷기 화면 update 가 걷는 동안만 바꾼다 (이름·종족 분기 없음)', () => {
    const p = read('src/ui/bha/pet.ts');
    expect(p).toContain('const walk = findArtFile(`${key}${PET_WALK_SUFFIX}`);');
    expect(p).toContain('export function setPetWalking(box: HTMLElement, walking: boolean): void');
    expect(p).not.toMatch(/yoruichi|kukkapuro|hollow|shinigami/);
    expect(read('src/ui/bha/walk.ts')).toContain("for (const p of walker.querySelectorAll<HTMLElement>('.bha-pet[data-walk]')) setPetWalking(p, walking);");
  });
});
