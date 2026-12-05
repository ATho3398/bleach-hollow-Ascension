// C.482 (GDD 9-4·17-4 v6.112): 새 펫 7종(효과 미정 — 얻는 길에 없음) · 테스트 모드 = 모든 펫 해금.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getFaction } from '../src/data/factions';
import { findArtFile } from '../src/data/art/files';
import { PET_IDS, PET_POOL_IDS, PETS, getPet } from '../src/data/pets';
import { newPetState, grantPet, petBonus, petBonusKeys, petAttackOf, pickNewPet, rollAnyPet } from '../src/engine/pet';
import { fillAllPets, newTestSave, openTestHogyoku } from '../src/engine/testMode';
import { petEffectText } from '../src/inventory';
import { newSaveData } from '../src/game';

const NEW = ['pet-soul', 'pet-solita', 'pet-kukkapuro', 'pet-yoruichi', 'pet-chappy', 'pet-kon', 'pet-wakame'];

describe('C.482 새 펫 7종 (효과 미정)', () => {
  it('데이터: 뒤에 7종, 효과 none · 얻는 길에 없음 · 양쪽 종족 같은 이름 · 그림 파일 있음(움직이는 webp)', () => {
    expect(PET_IDS.slice(3)).toEqual(NEW); // C.569: 앞 4종 → 2종(pet-belly·pet-guard 삭제) → C.659 까마귀·지옥나비·숨긴 그림자 박쥐
    for (const id of NEW) {
      const p = getPet(id)!;
      expect([p.effect, p.pool]).toEqual(['none', false]);
      expect(getFaction('hollow').petNames[id]).toBe(getFaction('shinigami').petNames[id]);
      const file = p.art.replace(/\./g, '-') + '.webp';
      expect(findArtFile(p.art, [file])).toBe('art/' + file);
      expect(existsSync('public/art/' + file)).toBe(true);
      // 콘은 가만히 선 그림(C.486 — 둥실거림 없앰), 나머지는 움직이는 webp
      expect(readFileSync('public/art/' + file).includes(Buffer.from('ANIM'))).toBe(id !== 'pet-kon');
    }
    expect(NEW.map((id) => getFaction('hollow').petNames[id])).toEqual(['영혼 펫', '솔리타', '쿠카푸로', '요루이치', '챠피', '콘', '미역대사']); // C.659 사용자 표기
  });
  it('C.650 고유 특성이 생겼다(GDD 9-4 v6.377): 골드 보너스 0 · 효과 문구가 있다 · 같이 공격은 한다 · 원정 상시 효과는 혼백(리스크)만', () => {
    for (const id of NEW) {
      expect(petBonusKeys(id)).toEqual(id === 'pet-kon' ? ['reward'] : []); // C.659 원정 상시 = 콘만
      expect(petEffectText(id, 1, { id: 'hollow', riskGaugeName: '리스크' })).not.toBe('');
      expect(petAttackOf({ id, level: 1 })).not.toBeNull();
    }
  });
  it('얻는 길(굴림·펫 알·선물)은 그 종족 펫 목록 안의 얻는 길 펫만 (C.569 — 호로 2종·사신 1종)', () => {
    expect(PETS.filter((p) => p.pool).map((p) => p.id)).toEqual(PET_POOL_IDS);
    const st = newPetState();
    const H = getFaction('hollow').pets, S = getFaction('shinigami').pets;
    for (let i = 0; i < 200; i++) expect(PET_POOL_IDS).toContain(rollAnyPet(() => i / 200, H));
    for (let i = 0; i < 200; i++) expect(PET_POOL_IDS).toContain(rollAnyPet(() => i / 200, S)); // C.659 두 종족 같은 목록
    for (const id of PET_POOL_IDS) grantPet(st, id, 1);
    expect(pickNewPet(st, () => 0.5, H)).toBeNull(); // 다 가지면 '다 가졌다' — 새 펫은 안 나온다
  });
  it('테스트 모드: 새 테스트 칸 = 모든 펫, 옛 테스트 칸도 열 때 채운다. 일반 새 게임은 0마리', () => {
    expect(Object.keys(newTestSave('hollow', 1).shared.pets.owned).sort()).toEqual([...getFaction('hollow').pets].sort()); // C.659 숨긴 펫 빼고 이 종족 목록
    const old = newSaveData('shinigami', 1);
    expect(Object.keys(old.shared.pets.owned)).toEqual([]);
    grantPet(old.shared.pets, 'pet-gold', 5);
    old.shared.pets.owned['pet-gold']!.laps = 33;
    openTestHogyoku(old, 9);
    expect(Object.keys(old.shared.pets.owned).sort()).toEqual([...getFaction('shinigami').pets].sort()); // 이 종족 펫 목록 (C.569 — 사신은 pet-seek 없음)
    expect(old.shared.pets.owned['pet-gold']).toMatchObject({ laps: 33, gotAt: 5 }); // 가진 펫은 그대로 (C.650 강화·칸이 붙음)
    expect(fillAllPets(old, 10)).toBe(0);
  });
});
