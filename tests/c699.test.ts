// C.699 (GDD 6-12 v6.427, 사용자 2026-12-08 "체인별로 무슨 스킬 쓰는지 왜알려주는데. 저거 다 지우고 … 그리고 그 밑에 불속성 본체기술이다 이런거 다뺴"): 흡수 후보 설명 줄 삭제
import { describe, expect, it } from 'vitest';
import { getFaction } from '../src/data/factions';
import { TRAITS } from '../src/data/traits';
import { absorbInfoLine } from '../src/ui/absorbView';

describe('흡수 후보 한 줄', () => {
  it('공격·막기·회복 블록·외형 파츠 = 없음 (계열·단계 기술·3단계 효과·본체 기술 설명 안 보임), 패시브 = 효과 한 줄', () => {
    for (const fid of ['hollow', 'shinigami']) {
      const f = getFaction(fid);
      for (const t of TRAITS) {
        const line = absorbInfoLine(f, t.id);
        if (t.kind === 'passive' && t.passive) {
          expect(line).toBeTruthy();
          expect(line).not.toMatch(/계열|→|본체|시해/);
        } else expect(line).toBeNull();
      }
    }
  });
});
