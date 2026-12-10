// C.816 (GDD 6-18 v6.535 — 사용자 2026-12-10 "버튼 위치가 바뀌는건 uiux적으로 최악 … 몇번을 강조하냐"):
// 무한 모험 난이도 칩 [◀] 난이도 n [추천] [▶] — '추천' 자리는 늘 두고(추천 아니면 visibility 숨김) 숫자 칸 고정 폭 → ◀·▶ 위치가 난이도·추천 여부와 무관
// 화면 증명 = scripts/c816-proof.cjs (1~20 × 호로·사신 × 가로·세로, ◀·▶·칩 rect 가 모두 한 값)
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(p, 'utf8');

describe('C.816 난이도 칩 버튼 위치 고정', () => {
  it("'추천' 배지는 늘 칩 안에 있다 (추천 아님 = is-off 숨김) · 순서 ◀ 숫자 추천 ▶", () => {
    const pv = read('src/ui/planView.ts');
    expect(pv).toContain("const rec = el('span', `bha-badge bha-plan__levelrec${isRec ? '' : ' is-off'}`, '추천');");
    expect(pv).toContain('levelPick.append(down, lv, rec, up);');
    expect(pv).not.toContain('...(rec ? [rec] : [])');
  });
  it('숫자 칸 = 고정 폭(min-width 아님) · 추천 아님 = visibility hidden(자리 유지)', () => {
    const css = read('src/ui/bha/expedition.css');
    expect(css).toMatch(/\.bha-plan__levelnum \{ width: 4\.6em;[^}]*text-align: center;[^}]*tabular-nums;/);
    expect(css).not.toMatch(/\.bha-plan__levelnum \{ min-width/);
    expect(css).toContain('.bha-plan__levelrec.is-off { visibility: hidden; }');
  });
  it('화면 증명: 1~20 에서 ◀·▶·칩 위치가 한 값 (호로·사신 × 가로·세로)', () => {
    const proof = JSON.parse(read('docs/captures/c816/proof.json')) as { errors: string[]; runs: Record<string, { levels: string; downDistinct: number; upDistinct: number; chipDistinct: number; recAt: string[] }> };
    expect(proof.errors).toEqual([]);
    expect(Object.keys(proof.runs).sort()).toEqual(['hollow-landscape', 'hollow-portrait', 'shinigami-landscape', 'shinigami-portrait']);
    for (const r of Object.values(proof.runs)) {
      expect(r.levels.split(',')).toHaveLength(20);
      expect(r.recAt.length).toBeGreaterThan(0); // 추천 난이도를 지나간다
      expect([r.downDistinct, r.upDistinct, r.chipDistinct]).toEqual([1, 1, 1]);
    }
  });
});
