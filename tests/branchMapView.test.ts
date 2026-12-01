// 갈래 지도 화면 (GDD 6-17, C.597 3단계): 오른쪽 끝 출발 → 왼쪽 끝 보스 · 지도 시트(자동 켜기·갈 수 있는 칸 = 버튼) · 모험 준비 = 타일 최대 5 고르기 ·
// 일반 모험 = 지도(스토리·튜토리얼은 고정 길) — DOM 환경이 없어 좌표 함수 + 화면 코드 문자열로 본다
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BMAP_COL, NODE_LOOK, bmapX, bmapY } from '../src/ui/bha/branchMap';

const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('지도 그림 좌표', () => {
  it('오른쪽 끝 = 출발(층 0) · 층이 오를수록 왼쪽 · 왼쪽 끝 = 보스(층 11)', () => {
    const m = { floors: 10 };
    expect(bmapX(m, 0)).toBeGreaterThan(bmapX(m, 1));
    for (let f = 1; f <= 11; f++) expect(bmapX(m, f)).toBe(bmapX(m, f - 1) - BMAP_COL);
    expect(bmapX(m, 11)).toBe(BMAP_COL / 2);
    expect(bmapY(1)).toBeGreaterThan(bmapY(0));
  });
  it('칸 종류 6개 모두 아이콘·이름', () => {
    expect(Object.keys(NODE_LOOK).sort()).toEqual(['battle', 'boss', 'elite', 'event', 'rest', 'treasure']);
  });
});

describe('다듬기 (C.601 마스터AT)', () => {
  it('지도·타일 칩 줄: 넘친 쪽 끝 흐리게(edgeCue) · 지도는 지금 칸이 가운데 · 칩 단위로 멈춤', () => {
    const b = src('src/ui/bha/branchMap.ts');
    expect(b).toContain('edgeCue(box)');
    expect(b).toContain('focusX - box.clientWidth / 2');
    expect(b).not.toContain('getBoundingClientRect');
    expect(src('src/ui/planView.ts')).toContain('edgeCue(row)');
    const css = src('src/ui/bha/expedition.css');
    expect(css).toMatch(/\.bha-bmappick \{[^}]*scroll-snap-type: x mandatory/);
    expect(css).toMatch(/\.bha-bmappick__chip \{[^}]*scroll-snap-align: start/);
    expect(css).toMatch(/\.bha-bmap\.is-more-right[^{]*\{[^}]*mask-image/);
  });
  it('자동 중 지도 창: 다시 그릴 때 튀어나오는 애니 없음(is-steady) · 지도 창이 뜨면 걷는 화면 말풍선 숨김(has-map)', () => {
    const v = src('src/ui/expeditionView.ts');
    expect(v).toContain("parts[1]!.classList.add('is-steady')");
    expect(v).toContain("main.classList.toggle('has-map', mapOpen)");
    const css = src('src/ui/bha/expedition.css');
    expect(css).toMatch(/\.bha-bmapsheet\.is-steady \{ animation: none; \}/);
    expect(css).toMatch(/\.bha-exp\.has-map \.bha-exp__msg \{ visibility: hidden; \}/);
  });
  it('기기 비교 점검(ui-audit:devices)에 갈래 지도 장면', () => {
    expect(src('scripts/ui-audit/devices.cjs')).toContain("['갈래 지도', async (page, url) => {");
  });
});

describe('화면 연결', () => {
  it('지도 시트: 걷기 중 지도 · [자동] 켜기/끄기 · 첫 선택지가 기기 시작 칸 · 갈 수 있는 칸만 버튼', () => {
    const v = src('src/ui/expeditionView.ts');
    expect(v).toContain("const mapOpen = !!exp.branch && exp.phase === 'moving'");
    expect(v).toContain('autoBtn.dataset.branchAuto');
    expect(v).toContain("'branch-map'");
    expect(v).toContain('setBranchAuto(');
    expect(v).toContain('enterBranchNode(');
    const b = src('src/ui/bha/branchMap.ts');
    expect(b).toContain("const node = can ? el('button', '') : el('span', '')");
  });
  it('모험 준비: 지도 모드면 타일 배치판 대신 이번 모험 타일 고르기(최대 picksMax) → 출발 때 pickBranchTiles', () => {
    const p = src('src/ui/planView.ts');
    expect(p).toContain('branchPickRow()');
    expect(p).toContain('picksMax');
    expect(p).toContain('pickBranchTiles(exp, branchPicked)');
  });
  it('자동 모드 = 자동 흡수 (C.601): 흡수 화면 대신 트랙 옵션으로 autoAbsorb, 자동 아니면 흡수 화면', () => {
    const a = src('src/ui/app.ts');
    expect(a).toContain("if (exp.phase === 'absorb' && exp.branch?.auto && save && autoAbsorb(exp, save.autoAbsorb).ok) return proceed();");
    expect(a.indexOf('autoAbsorb(exp, save.autoAbsorb)')).toBeLessThan(a.indexOf("if (exp.phase === 'absorb') absorbView("));
  });
  it('일반 모험 출발 = 지도 (branch: true)', () => {
    expect(src('src/ui/app.ts')).toMatch(/갈래 지도[^\n]*\n\s*branch: true,/);
  });
});
