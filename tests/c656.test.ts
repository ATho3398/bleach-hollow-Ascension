// C.656 (GDD 14-8 v6.383 — 사용자 2026-12-05 "이 별도창 뒤로 화살표 존나 헷갈리니까 다빼. … 일반 진화 애니, 히든 진화 애니 넣으란거였어. 그냥 대표 모델 하나만"):
// 테스트 모드 애니메이션 탭 = 지금 종족, 연출 종류마다 대표 하나. 바뀌기 전 고르기 창 없음.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { FORM_TABLE, tryGetForm } from '../src/data/evolution';
import { FACTIONS, getFaction } from '../src/data/factions';
import { testEvolveSamples } from '../src/engine/gallery';

describe('테스트 모드 대표 진화 연출', () => {
  for (const f of FACTIONS) {
    it(`${f.id}: 일반 1 + 히든 연출 종류마다 1, 히든 칸은 정말 특수 연출이 걸리고 일반 칸은 안 걸린다`, () => {
      const fx = getFaction(f.id).evolveFx;
      const s = testEvolveSamples(f.id, fx, FORM_TABLE);
      const kinds = Object.keys(fx?.byKind ?? {}).length + Object.keys(fx?.byForm ?? {}).length;
      expect(s.filter((x) => !x.special)).toHaveLength(1);
      expect(s.filter((x) => x.special)).toHaveLength(kinds);
      const fxOf = (id: string) => { const form = tryGetForm(id)!; return fx?.byForm?.[form.id]?.fx ?? fx?.byKind?.[form.label.kind]?.fx ?? null; };
      const used = new Set<string>();
      for (const x of s) {
        expect(x.entry?.kind).toBe('evolve');
        if (x.entry?.kind !== 'evolve') continue;
        const k = fxOf(x.entry.toFormId);
        if (x.special) { expect(k).not.toBeNull(); used.add(k!); } else { expect(k).toBeNull(); expect([x.entry.fromTier, x.entry.toTier]).toEqual([0, 1]); }
      }
      expect(used.size).toBe(kinds); // 종류마다 서로 다른 연출
    });
  }
  it('화면: 바뀌기 전 고르기 창·뒤로 화살표 없음, 테스트 모드는 지금 종족만', () => {
    const v = readFileSync('src/ui/galleryView.ts', 'utf8');
    expect(v).not.toMatch(/testEvolveCards|바뀌기 전 고르기|`← /);
    expect(v).toContain('testSlotsOf(faction)');
  });
});
