// C.822 (GDD 6-2·14 v6.540 — 사용자 2026-12-10 "타일배치도 ㅅㅂ... 체력 표기 필요 없잖아 그냥 체력 빼고 타일배치버튼 이쁘게 다시 만들어"):
// 모험 준비 아래 줄 = 같은 폭 칸 3개 [타일 배치 n/5] · [자동 진행] · [출발] — 체력 표기 삭제, 버튼마다 아이콘 + 한 줄(+ 오른쪽 작은 배지), 픽셀 스킨 도트 모양
// 화면 증명 = scripts/c822-proof.cjs (호로·사신 × 스토리·무한, 고른 타일 0/5→5/5 에서 세 버튼 rect 한 값)
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(p, 'utf8');

describe('C.822 모험 준비 아래 줄', () => {
  it("체력 표기 없음 · 같은 폭 칸 그리드(--go-n) · 'n/5'·'환생 1회' = 버튼 안 배지", () => {
    const pv = read('src/ui/planView.ts') + read('src/ui/bha/departRow.ts'); // C.839
    expect(pv).not.toContain("'bha-plan__hp");
    expect(pv).toContain("row.style.setProperty('--go-n', String(btns.length));");
    expect(pv).toContain("el('span', 'bha-badge bha-num bha-plan__tilecount')");
    expect(pv).toContain("el('span', 'bha-badge bha-plan__autolock', lock)");
    const css = read('src/ui/bha/expedition.css');
    expect(css).toContain('.bha-plan__go.bha-sdg__go { display: grid; grid-template-columns: repeat(var(--go-n, 3), minmax(0, 1fr));');
    expect(css).toMatch(/\.bha-plan__tilecount \{ width: 3\.4em;/);
    expect(css).not.toContain('.bha-plan__hp');
  });
  it('픽셀 스킨: 아래 줄 버튼 = 계단 모서리·도트 테두리·윗빛·눌림', () => {
    const px = read('src/ui/bha/pixel-skin.css');
    expect(px).toContain('html[data-bha-skin="pixel"] .bha-plan__go.bha-sdg__go > .bha-btn {');
    expect(px).toMatch(/\.bha-plan__go\.bha-sdg__go > \.bha-btn \{[^}]*clip-path: var\(--bha-px-notch\);[^}]*box-shadow: var\(--bha-px-bevel\);/);
    expect(px).toContain('.bha-plan__go.bha-sdg__go > .bha-btn:not(.is-locked):active { transform: translateY(var(--bha-px)); box-shadow: var(--bha-px-sunk); }');
  });
  it('화면 증명: 체력 표기 없음 · 0/5→5/5 에서 세 버튼 rect 한 값 · 넘침 없음 (호로·사신 × 스토리·무한)', () => {
    const proof = JSON.parse(read('docs/captures/c822/proof.json')) as { errors: string[]; runs: Record<string, { picked: string; hp: boolean; rectDistinct: number[]; overflow: boolean; labels: string[] }> };
    expect(proof.errors).toEqual([]);
    expect(Object.keys(proof.runs)).toHaveLength(4);
    for (const r of Object.values(proof.runs)) {
      expect(r.picked).toBe('0,1,2,3,4,5');
      expect(r.hp).toBe(false);
      expect(r.rectDistinct).toEqual([1, 1, 1]);
      expect(r.overflow).toBe(false);
      expect(r.labels).toHaveLength(3);
    }
  });
});
