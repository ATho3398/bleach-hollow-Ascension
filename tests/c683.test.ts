// C.683 (GDD 9-4 v6.411, 사용자 2026-12-07 "펫도 왼쪽에 이미지 띄우고 오른쪽에 설명쓰면 좋잖아. 빈공간이 저리 많은데" · "펫 3안하고 걸음수 이딴거좀 쓰지마라")
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { grantPet } from '../src/engine/pet';
import { newSaveData } from '../src/game';
import { petAffinityProgress, petAffinityText } from '../src/inventory';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('친밀도 = n/5 + 막대 (바퀴 수 글 없음)', () => {
  it('글은 "친밀도 n/5" 만, 막대 = 그 단계 안 진행도', () => {
    const s = newSaveData('hollow', 0);
    grantPet(s.shared.pets, 'pet-kukkapuro', 0);
    const o = s.shared.pets.owned['pet-kukkapuro']!;
    o.laps = 35; // 30 → 60 구간
    expect(petAffinityText(s, 'pet-kukkapuro')).toBe('친밀도 3/5');
    expect(petAffinityProgress(s, 'pet-kukkapuro')).toBeCloseTo(5 / 30, 5);
    o.laps = 0;
    expect(petAffinityProgress(s, 'pet-kukkapuro')).toBe(0);
    o.laps = 500;
    expect(petAffinityText(s, 'pet-kukkapuro')).toBe('친밀도 5/5');
    expect(petAffinityProgress(s, 'pet-kukkapuro')).toBe(1);
  });
  it('펫 화면이 장비 탭과 같은 틀(wear.ts)에 펫 그림 + 친밀도 막대를 놓는다', () => {
    const src = read('src/ui/petView.ts');
    expect(src.match(/openWearPage\(/g)).toHaveLength(1);
    expect(src).toContain('wearFigure(pic, [');
    expect(src).toContain('petAffinityProgress(save, id)');
    expect(read('src/inventory.ts')).not.toContain('다음까지 ${');
  });
});
