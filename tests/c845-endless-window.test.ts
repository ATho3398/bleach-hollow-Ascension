// C.845 (GDD 6-18·6-2 v6.560 — 사용자 "무한모험도 맞춰"): 무한 모험 준비 화면 → 챕터 맵 위 무한 모험 창(스토리 스테이지 창과 같은 틀)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { uiSource } from './helpers/uiSource';

const read = (p: string): string => readFileSync(p, 'utf8');

describe('C.845 무한 모험 창', () => {
  it('스토리 창과 같은 틀(openDepart) — 타일 칸·자동 진행 설정·[닫기][자동 진행][출발]', () => {
    const cm = read('src/ui/chapterMapView.ts');
    expect(cm).toContain('function openDepart(titleText: string, info: HTMLElement, hard: boolean, go: (auto: boolean) => void, tilesOff = false)');
    expect(cm).toContain("const titleEl = openDepart(titleOf(), info, false, (auto) => E.onGo(level, h.depart.picked, auto));");
    expect(cm).toContain('titleEl?.replaceChildren(titleText, pick);'); // 난이도 단계 = 제목 줄 오른쪽 고정 자리
    expect(cm).toContain("onClick: () => { if (!lockT) openEndless(); }");
    expect(cm).not.toMatch(/faction\.id === '|faction === '/);
  });
  it('앱: 무한 모험 준비 화면 삭제 · 무한 [출발] = 바로 원정 · 모험 기억 = 챕터 맵 위 무한 창', () => {
    const app = uiSource('app');
    expect(app).not.toContain('function departScreen(');
    expect(app).toContain('endless: endlessDepartOpts(faction, save!),');
    expect(app).toContain('const exp = buildAdventure(faction, st, clampEndlessLevel(level));');
    expect(app).toContain("chapterMapScreen(faction, s.adventure.memory.mode === 'endless' && endlessUnlocked(s.rebirth.count));");
  });
  it('화면 증명: 호로·사신 — 난이도 3→…→20→1→5 · 설정 바꿈 · 타일 3/5 에서 버튼·타일 칸·설정 칸·단계 버튼 rect 한 값, 스크롤·넘침 없음 · 환생 0 = 잠김(안 열림)', () => {
    type R = { same: Record<string, boolean>; levels: string[]; last: { contentScroll: boolean; overflow: boolean[]; picked: string; labels: string[] }; afterGo: string };
    const p = JSON.parse(read('docs/captures/c845/proof.json')) as { errors: string[]; runs: Record<string, R & { endlessBtn: { locked: string }; openedWhenLocked?: number }> };
    expect(p.errors).toEqual([]);
    for (const k of ['hollow-r1', 'shinigami-r1']) {
      const r = p.runs[k]!;
      expect(r.same).toEqual({ rects: true, slots: true, autoPanel: true, stepper: true });
      expect(r.levels).toContain('20');
      expect(r.levels).toContain('1');
      expect(r.last.contentScroll).toBe(false);
      expect(r.last.overflow).toEqual([false, false, false]);
      expect(r.last.picked).toBe('3');
      expect(r.afterGo).toContain('bha-exp');
    }
    expect(p.runs['shinigami-r0']!.endlessBtn.locked).toBe('locked');
    expect(p.runs['shinigami-r0']!.openedWhenLocked).toBe(0);
  });
});
