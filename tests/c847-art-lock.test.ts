// C.847: ① 월드맵 장소 그림 사라짐 막기(구운 윤곽이 비면 원본 img 그대로) + 회귀 증명 ② 자동 진행 잠김 = 네모 판 + 자물쇠 + '환생 1회 후 해금'
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { uiSource } from './helpers/uiSource';

const read = (p: string): string => readFileSync(p, 'utf8');

describe('C.847 월드맵 그림 · 자동 진행 잠김 판', () => {
  it('윤곽 굽기: 빈 결과면 원본 img 를 숨기지 않는다', () => {
    const a = read('src/ui/bha/artOutline.ts');
    expect(a).toContain('export function bakedIsBlank(src: Baked): boolean {');
    expect(a).toMatch(/if \(bakedIsBlank\(b\)\) \{ img\.dataset\.bakeBlank = ''; return; \}[^\n]*\n\s*if \(!paint\(img, canvas, b, w, h\)\) return;/);
    // is-baked(원본 숨김)는 캔버스에 그린 뒤에만
    const show = a.slice(a.indexOf('const show = '), a.indexOf('const hit = baked.get(key);'));
    expect(show.indexOf("img.classList.add('is-baked')")).toBeGreaterThan(show.indexOf('paint(img, canvas, b, w, h)'));
  });
  it('ui:audit ⑮ 그림 사라짐 검사', () => {
    const lc = read('scripts/ui-audit/layout-checks.cjs');
    expect(lc).toContain("push('그림 사라짐'");
    expect(lc).toContain("'원본 숨김 · 구운 캔버스 없음'");
  });
  it('화면 증명: 호로·사신 × 새 게임·진행 세이브 × 처음·챕터 맵 다녀온 뒤 — 장소 그림 전부 보임(크기 > 0 · 불투명 픽셀 > 0)', () => {
    type Art = { place: string; ok: boolean; w: number; opaque: number };
    const p = JSON.parse(read('docs/captures/c847/proof.json')) as { errors: string[]; worldmap: Record<string, { first: Art[]; back: Art[] | null; allOk: boolean }>; lock: { panel: number[]; cover: number[]; text: string; lockIcon: boolean; opacity: string; autoBtn: string } };
    expect(p.errors).toEqual([]);
    for (const k of ['hollow-early', 'shinigami-early', 'hollow-late', 'shinigami-late']) {
      const w = p.worldmap[k]!;
      expect(w.allOk).toBe(true);
      expect(w.first.length).toBe(6);
      expect(w.back?.length).toBe(6);
      for (const a of [...w.first, ...w.back!]) { expect(a.w).toBeGreaterThan(0); expect(a.opaque).toBeGreaterThan(0); }
    }
    // ② 잠김 판 = 설정 칸과 같은 자리·크기, 자물쇠 + 문구, 칸 흐림 없음, [자동 진행] 잠김 표시 그대로
    expect(p.lock.cover).toEqual(p.lock.panel);
    expect(p.lock.text).toBe('환생 1회 후 해금');
    expect(p.lock.lockIcon).toBe(true);
    expect(p.lock.opacity).toBe('1');
    expect(p.lock.autoBtn).toBe('locked');
  });
  it('잠김 판 코드: 문구 = 환생 n회 후 해금(밸런스 값) · 토큰만', () => {
    expect(uiSource('app')).toContain('`환생 ${BALANCE.provisional.autoRun.minRebirths}회 후 해금`');
    const css = read('src/ui/bha/chapterMap.css');
    const rule = css.slice(css.indexOf('.bha-autorun__lock {'), css.indexOf('}', css.indexOf('.bha-autorun__lock {')));
    expect(rule).toContain('inset: 0;');
    expect(rule).not.toMatch(/#[0-9a-f]{3,6}\b|rgb\(/i);
  });
});
