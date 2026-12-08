// C.692 (GDD 6-2 v6.420): 챕터 맵 — 권장 칸 이름(종족 설정 + 데이터, 종족 분기 없음) · 재화 칩 없는 화면
import { describe, expect, it } from 'vitest';
import { getFaction } from '../src/data/factions';
import { rungName } from '../src/ui/chapterMapView';
import { cornerKindOf } from '../src/ui/bha/corner';

describe('C.692 챕터 맵', () => {
  it('권장 칸 이름: 1~4단계 = 종족 단계 이름, 해방 = 종족 해방 이름, 그 위 = 데이터', () => {
    for (const id of ['hollow', 'shinigami']) {
      const f = getFaction(id);
      expect(rungName(f, 't3')).toBe(`3단계(${f.tierNames[2]})`);
      expect(rungName(f, 'ascended')).toBe(f.ascension!.name);
      expect(rungName(f, 'rankLow')).toBe('등급 하');
      expect(rungName(f, 'transcend')).toBe('초월자');
    }
  });
  it('월드맵·챕터 맵 = 재화 칩 없음', () => {
    expect(cornerKindOf('worldmap')).toBeNull();
    expect(cornerKindOf('chapter-map')).toBeNull();
    expect(cornerKindOf('market')).toBe('money');
  });
});
