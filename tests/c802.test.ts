// C.802 (GDD 9-4 v6.526): 모험 걷기 화면 펫 = 캐릭터가 보는 쪽을 봄 — place.json facing(펫 원본) · charFacing(캐릭터 그림 규칙 '왼쪽을 보는 그림')
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { CHAR_FACING, getPet, petPlace, petWalkFlip } from '../src/data/pets';
import { uiFiles } from './helpers/uiSource';

describe('C.802 걷기 화면 펫 방향', () => {
  it('캐릭터 = 왼쪽, 요루이치·쿠카푸로 원본 = 오른쪽 → 걷기 화면에서 반전', () => {
    expect(CHAR_FACING).toBe('left');
    for (const id of ['pet-yoruichi', 'pet-kukkapuro']) {
      const art = getPet(id)!.art;
      expect(petPlace(art).facing).toBe('right');
      expect(petWalkFlip(art)).toBe(true);
    }
  });
  it('facing 이 없는 펫은 flip 그대로 (방·전투는 faceWalkDirection 을 안 부름)', () => {
    expect(petWalkFlip('pet.bone-crow')).toBe(!!petPlace('pet.bone-crow').flip);
    expect(petWalkFlip('pet.hell-butterfly')).toBe(!!petPlace('pet.hell-butterfly').flip);
    const walk = readFileSync('src/ui/bha/walk.ts', 'utf8');
    expect(walk).toContain('faceWalkDirection(p)');
    for (const f of ['src/ui/roomView.ts', ...uiFiles('battleView')]) expect(readFileSync(f, 'utf8')).not.toContain('faceWalkDirection');
    expect(readFileSync('src/ui/bha/pet.ts', 'utf8')).not.toMatch(/hollow|shinigami|yoruichi|kukkapuro/);
  });
});
