// C.763 (GDD 9-1 v6.494): 호로 무기 이름 = 레스렉시온(사신 참백도 그대로) · 무기 탭 오른쪽 아래 = 무기 이름만('부위 강화 합 · 각인 칸 n/3' 줄 삭제)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getFaction } from '../src/data/factions';

describe('무기 이름 · 무기 탭 오른쪽 아래 줄', () => {
  it('호로 weaponName = 레스렉시온, 사신 = 참백도', () => {
    expect(getFaction('hollow').weaponName).toBe('레스렉시온');
    expect(getFaction('shinigami').weaponName).toBe('참백도');
  });
  it("'몸의 무기'가 데이터에 남지 않음", () => {
    expect(readFileSync(new URL('../src/data/factions/hollow.json', import.meta.url), 'utf8')).not.toContain('몸의 무기');
  });
  it('무기 탭: 이름 한 줄만, 부위 강화 합·각인 칸 n/3 글 없음', () => {
    const v = readFileSync(new URL('../src/ui/weaponView.ts', import.meta.url), 'utf8');
    expect(v).toContain("who.append(h('b', '', faction.weaponName));");
    expect(v).not.toContain('부위 강화 합 +$');
    expect(v).not.toContain('각인 칸 ${');
  });
});
