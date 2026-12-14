// C.806 (GDD 9-4 v6.529): 모험 걷기 화면 펫 자리 — 캐릭터 뒤쪽, 땅 펫 발바닥 = 캐릭터 발바닥 줄, 겹침 0 (그림에서 자동, 공중 펫 air 는 높이 dy)
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { getPet, petPlace } from '../src/data/pets';
import { WALK_PET_GAP_FRAC } from '../src/ui/bha/pet';

describe('C.806 걷기 화면 펫 자리', () => {
  it('공중 펫(air) = 나비·까마귀·박쥐·영혼·솔리타, 땅 펫 = 요루이치·쿠카푸로·콘·챠피·미역', () => {
    for (const id of ['pet-butterfly', 'pet-gold', 'pet-soul', 'pet-solita']) expect(petPlace(getPet(id)!.art).air).toBe(true);
    for (const id of ['pet-yoruichi', 'pet-kukkapuro', 'pet-kon', 'pet-chappy', 'pet-wakame']) expect(petPlace(getPet(id)!.art).air).toBeUndefined();
  });
  it('걷기 화면만 그림 픽셀 기준(fitWalkPet) — 화면 사각형 대신 걷는 캐릭터 상자 안 px, 틈 = 몸 폭 비율, 종족·이름 분기 없음', () => {
    const p = readFileSync('src/ui/bha/pet.ts', 'utf8');
    expect(p).toContain("if (host.classList?.contains('bha-walker') && !buddy.classList.contains('bha-pet--second')) return fitWalkPet(buddy, host) && placed(buddy);");
    expect(p).toContain('const ty = pl.air ? map.y(body.head) + (map.y(body.feet) - map.y(body.head)) * PET_AIR_HEIGHT - (pTop + pBottom) / 2 : map.y(body.feet) - pBottom;'); // 공중 펫 = 어깨~머리 (C.838)
    expect(WALK_PET_GAP_FRAC).toBeGreaterThan(0);
    expect(p).not.toMatch(/hollow|shinigami|yoruichi|kukkapuro/);
  });
});
