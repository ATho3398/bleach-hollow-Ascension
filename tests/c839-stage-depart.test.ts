// C.839 (GDD 6-2 v6.554): 스토리 모험 [출발 준비] 단계 삭제 — 챕터 맵 스테이지 창 안에 출발 줄 [닫기][타일 배치 n/5][자동 진행][출발]
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { uiSource } from './helpers/uiSource';

const read = (p: string): string => readFileSync(p, 'utf8');

describe('C.839 스테이지 창 출발 줄', () => {
  it('스테이지 창 = [출발 준비] 버튼 없음 · 공용 출발 줄(departRow) + 앞 칸 [닫기]', () => {
    const cm = read('src/ui/chapterMapView.ts') + read('src/ui/departWindow.ts'); // 출발 창 틀 = departWindow.ts
    expect(cm).not.toContain("yes: '출발 준비'");
    expect(cm).toContain('departRow({');
    expect(cm).toContain('lead: shut,');
    expect(cm).toContain('(auto) => { save_(); h.depart.onGo(sel.id, mode, noRooms ? [] : h.depart.picked, auto); }'); // C.845 공용 openDepart · C.900 이벤트 칸 없는 스테이지 = 타일 안 가져감
    expect(cm).not.toMatch(/faction\.id === '|faction === '/); // 종족 분기 없음
  });
  it('앱: 스테이지 창 [출발] = 모험 준비 화면 없이 바로 원정 (배치 단계 → 가져갈 타일 → 자동 여부 → 배치 끝 → 출발)', () => {
    const app = uiSource('app');
    expect(app).not.toContain('onStart: (id, diff) => departScreen(');
    expect(app).toContain('depart: storyDepartOpts(faction, save!),');
    expect(app).toMatch(/beginPlanning\(exp\);\s*if \(exp\.branch\) pickBranchTiles\(exp, picked\);\s*setBranchAuto\(exp, auto\);\s*finishPlanning\(exp\);\s*launchAdventure\(faction, exp, false\);/);
    expect(app).not.toContain('function departScreen('); // C.845 무한 모험도 창으로 — 준비 화면 삭제
  });
  it('창 크기 고정 · 내용 칸만 스크롤 · 스크롤바 자리 고정 (토큰·기존 값만)', () => {
    const css = read('src/ui/bha/chapterMap.css');
    expect(css).toContain('.bha-lcd .bha-confirm.bha-chmap__dialog .bha-modal { width: 100%; height: calc(100% - 16px); }'); // C.844 가로 = LCD 안 전부
    expect(css).toContain('.bha-chmap__dialog .bha-modal > .bha-modal__content { flex: 1 1 auto; scrollbar-gutter: stable; }');
  });
  it('확인 창 actions 옵션: 버튼 줄 통째로 · [data-focus] 처음 초점', () => {
    const cd = read('src/ui/confirmDialog.ts');
    expect(cd).toContain('actions?: (close: () => void) => HTMLElement;');
    expect(cd).toContain("row.querySelector<HTMLElement>('[data-focus]')?.focus({ preventScroll: true });");
  });
  it('도움말·타일 안내 문구에 [출발 준비] 없음', () => {
    expect(read('src/data/help/screens.json')).not.toContain('[출발 준비]');
    expect(read('src/data/help/guides.json')).not.toContain('[출발 준비]');
    expect(read('src/data/tutorial/lines.json')).not.toContain('[출발 준비]'); // C.918 대사 = lines.json
  });
  it('화면 증명: 호로·사신 × 1챕터 스테이지 4개 · 타일 0→3 · 다시 열기 — 버튼 rect 한 값, 넘침 없음, [출발] → 원정', () => {
    const p = JSON.parse(read('docs/captures/c839/proof.json')) as { errors: string[]; runs: Record<string, { stages: unknown[]; sameRects: boolean; after: { overflow: boolean[]; picked: string }; reopen: { picked: string }; afterGo: string }> };
    expect(p.errors).toEqual([]);
    for (const fid of ['hollow', 'shinigami']) {
      const r = p.runs[fid]!;
      expect(r.stages.length).toBeGreaterThanOrEqual(2);
      expect(r.sameRects).toBe(true);
      expect(r.after.overflow).toEqual([false, false, false, false]);
      expect(r.after.picked).toBe('3');
      expect(r.reopen.picked).toBe('3');
      expect(r.afterGo).toContain('bha-exp');
    }
  });
});
