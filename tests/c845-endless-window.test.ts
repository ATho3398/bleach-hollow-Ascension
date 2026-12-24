// C.845 (GDD 6-18·6-2 v6.560 — 사용자 "무한모험도 맞춰"): 무한 모험 준비 화면 → 챕터 맵 위 무한 모험 창(스토리 스테이지 창과 같은 틀)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { uiSource } from './helpers/uiSource';

const read = (p: string): string => readFileSync(p, 'utf8');

describe('C.845 무한 모험 창', () => {
  it('스토리 창과 같은 틀(openDepart) — 타일 칸·나오는 적·[닫기][자동 진행][출발]', () => {
    const cm = read('src/ui/departWindow.ts'); // 출발 창 틀 + 무한 모험 창을 챕터 맵에서 나눔
    expect(cm).toContain('export function openDepart(faction: FactionConfig, d: DepartOpts, titleText: string, info: HTMLElement, foes: HTMLElement, hard: boolean, go: (auto: boolean) => void, tilesOff = false)');
    expect(cm).toContain("const titleEl = openDepart(faction, d, titleOf(), info, foes, false, (auto) => E.onGo(level, d.picked, auto));");
    expect(cm).toContain('titleEl?.replaceChildren(titleText, pick);'); // 난이도 단계 = 제목 줄 오른쪽 고정 자리
    expect(cm).not.toMatch(/faction\.id === '|faction === '/);
  });
  it('앱: 무한 모험 준비 화면 삭제 · 무한 [출발] = 바로 원정 · 무한 모험 창 = 모험 카드 화면 위', () => {
    const app = uiSource('app');
    expect(app).not.toContain('function departScreen(');
    expect(app).toContain('onEndless: () => openEndless(faction, s, depart, endlessDepartOpts(faction, s)),');
    expect(app).toContain('const exp = buildAdventure(faction, st, clampEndlessLevel(level));');
    expect(read('src/ui/chapterMapView.ts')).not.toContain('openEndless'); // 들어가는 길 = 카드 하나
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
