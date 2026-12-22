// 미로 화면 (GDD 6-17 v6.311~v6.313, C.609 — 옛 갈래 지도 화면 C.597·C.601 시험 자리): 안개 지도 · 갈림길 카드(초안 D) · 걷기 지도 · [자동] ·
// 자동 모드 = 자동 흡수 연결(C.601 그대로) — DOM 환경이 없어 화면 코드 문자열로 본다
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CELL_LOOK, DIR_LOOK } from '../src/ui/bha/mazeView';
import { MAZE_DIRS } from '../src/engine/expedition/maze';
import { uiSource } from './helpers/uiSource';

const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('미로 그림', () => {
  it('칸 종류마다 이름·색 · 방향 4개(대각선 없음) 이름·아이콘', () => {
    expect(Object.keys(CELL_LOOK).sort()).toEqual(['battle', 'boss', 'checkpoint', 'elite', 'event', 'exit', 'path', 'rest', 'start', 'supply', 'treasure']); // supply = 튜토리얼 미로 보급 칸 (C.611)
    expect(CELL_LOOK.path.icon).toBeNull();
    expect(Object.keys(DIR_LOOK).sort()).toEqual(Object.keys(MAZE_DIRS).sort());
  });
  it('안개: 밟은 칸·기억 칸만 내용, 다음 칸은 길 모양만(is-ahead, 아이콘 없음), 목적지는 늘 표시 · 큰 던전은 지금 칸 둘레만', () => {
    const v = src('src/ui/bha/mazeView.ts');
    expect(v).toContain("state === 'is-seen' || state === 'is-here' || isGoal");
    expect(v).toContain("c && ahead.has(id) ? 'is-ahead'");
    expect(v).toContain('window?: { cols: number; rows: number }');
    expect(v).not.toContain('getBoundingClientRect');
  });
  it('카드 = 방향 + 기척(없으면 줄 없음) + 보스 쪽 · 카드 = 버튼 · 첫 카드 = 기기 시작 칸', () => {
    const v = src('src/ui/bha/mazeView.ts');
    expect(v).toContain("if (c.hint) b.append(el('span', 'bha-mazecard__hint', c.hint));");
    expect(v).toContain("if (i === 0) b.dataset.devStart = 'maze-card';");
    expect(v).toContain("const b = el('button', 'bha-mazecard');");
  });
});

describe('원정 화면 연결', () => {
  it('갈림길(수동)에서만 카드 창 · 카드 수 = 갈래 수(branchChoices) · 걷는 동안은 걷기 지도 (자동 = 덮개, C.703)', () => {
    const v = uiSource('expeditionView');
    expect(v).toContain("const junction = !!exp.branch && exp.phase === 'moving' && !exp.branch.auto && branchChoices(exp).length >= 2;");
    expect(v).toContain("mazeHud.hidden = !(exp.branch && ((exp.phase === 'moving' && !junction) || exp.phase === 'battle'));");
    expect(v).toContain("choices.map((to) => ({ to, dir: dirOf(m.cells[b.at]!, m.cells[to]!), hint: tut ? null : mazeHintText(mazeHint(m, b.at, to)), toward: !tut && m.goalKind !== 'exit' && towardGoal(m, b.at, to) }))"); // 튜토리얼 미로 = 힌트 없음 (C.611) · 출구(끝방) 쪽 표시 없음 (C.732)
    // C.703: 지도 [자동] 토글은 뺐다 — 자동은 모험 준비 [자동 진행], 원정 중엔 '자동 진행 중' 덮개 + [중지]
    expect(v).not.toContain('autoToggle(');
    expect(v).toContain("autoFade.hidden = !(exp.branch?.auto && exp.phase !== 'ended');");
  });
  it('갈림길에서 엔진이 기다리면(null) 카드 창을 띄우고 시계는 멈춘다 · 체크포인트 = 귀환/계속 창', () => {
    const v = uiSource('expeditionView');
    expect(v).toContain('if (exp.branch) return render();');
    expect(v).toContain("case 'checkpoint':");
    expect(v).toContain("'체크포인트 — 귀환하시겠습니까?'");
  });
  it('다시 그릴 때 카드 창은 튀어나오는 애니 없음(is-steady) · 카드 창이 뜨면 걷는 화면 말풍선 숨김(has-map)', () => {
    const v = uiSource('expeditionView');
    expect(v).toContain("parts[1]!.classList.add('is-steady')");
    expect(v).toContain("main.classList.toggle('has-map', junction)");
    const css = src('src/ui/bha/expedition.css');
    expect(css).toMatch(/\.bha-mazesheet\.is-steady \{ animation: none; \}/);
    expect(css).toMatch(/\.bha-exp\.has-map \.bha-exp__msg \{ visibility: hidden; \}/);
  });
  it('모험 준비: 지도 모드면 이번 모험 타일 고르기(최대 picksMax) → 출발 때 pickBranchTiles · 끝 흐리게(C.601)', () => {
    const p = src('src/ui/planView.ts') + src('src/ui/bha/departRow.ts'); // C.839 출발 줄 = 공용 부품
    expect(p).toContain('tiles: branchMode && !h.tilesLocked'); // C.790: 칩 줄 → [타일 배치] 버튼 + 고르기 창(tilePickView)
    expect(p).toContain('BALANCE.provisional.maze.picksMax');
    expect(p).toContain('pickBranchTiles(exp, branchPicked)');
  });
  it('일반 모험 출발 = 미로 (branch: true) · 자동 모드 = 자동 흡수 (C.601)', () => {
    const a = uiSource('app');
    expect(a).toMatch(/사각 미로[^\n]*\n\s*branch: true,/);
    expect(a).toContain("if (exp.phase === 'absorb' && exp.branch?.auto && save && autoAbsorb(exp, save.autoAbsorb).ok) return proceed();");
  });
  it('기기 비교 점검(ui-audit:devices)에 미로 장면', () => {
    expect(src('scripts/ui-audit/devices.cjs')).toContain("['갈래 지도', async (page, url) => {");
  });
});
