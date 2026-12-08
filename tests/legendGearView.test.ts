// 전설 장비 상세 창 ③안 (GDD 9-1 v6.425, 사용자 2026-12-08 "전설은 c안으로 가되.판매창 왜넣어놓지? … 버튼엔 변환 세공 진화 말고 다른 거 쓰지마 … 수치 몇이 무슨 티어인지 굳이 알필요 없잖아 유저는")
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { legendOptGradeRanges, legendOptLines, legendOptRange } from '../src/engine/gear';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('전설 상세 창', () => {
  const v = read('src/ui/legendGearView.ts');
  it('버튼 글 = 변환·세공·강화 두 글자만 · 그래프·범위 설명 글 없음', () => {
    expect(v).toContain("const ACT_NAMES: Record<OptAction, string> = { convert: '변환', refine: '세공', optUp: '강화' };");
    expect(v).toMatch(/button\(\{ label: ACT_NAMES\[act\]/);
    expect(v).not.toMatch(/세공 값\(색|하위 40%|다음 30%|×1\.05씩/);
  });
  it('판매 버튼 없음 (가방 장비 상세 창 전부 — 판매는 상점)', () => {
    expect(read('src/ui/equipView.ts')).not.toContain("key: 'sell'");
    expect(v).not.toContain("key: 'sell'");
  });
  it('머리 ⓘ = 도움말 · 세공 확인 칸 ⓘ = 공통 효과 상세정보', () => {
    expect(v).toContain('headExtra: help');
    expect(v).toMatch(/if \(act === 'refine'\) \{\s*const info = button/);
  });
});

describe('상세정보 수치 = 같은 엔진 값', () => {
  it('등급 구간 4개가 최소~최대를 이어 덮고, 줄 값(강화 0)은 전체 범위 안', () => {
    const g = legendOptGradeRanges('armor', 4, 'hp');
    const r = legendOptRange('armor', 4, 'hp');
    expect(g.map((x) => x.grade)).toEqual(['normal', 'rare', 'epic', 'legendary']);
    expect(g[0]!.min).toEqual(r.min);
    expect(g[3]!.max).toEqual(r.max);
    for (let i = 0; i < 3; i++) expect(g[i]!.max).toEqual(g[i + 1]!.min);
    const v = legendOptLines('armor', 4, { key: 'hp', q: 0.55, up: 0 }).hp!;
    expect(v).toBeGreaterThanOrEqual(r.min.hp!);
    expect(v).toBeLessThanOrEqual(r.max.hp!);
  });
});
