// C.694 (사용자 2026-12-08 "튜토리얼, 좀 걸어가다가 위 아래 선택지 나오게 하라니까. 그리고 튜토창 ㅇㅋ만 눌렀는데 선택지 지맘대로 선택함. 그리고 상자도, 선택하고 바로나와버려서 정신없음. 좀 걷다가 상자 나와야지.")
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getMazeDungeon } from '../src/data/maze';
import { isClickThrough, TUT_CLICK_THROUGH_MS } from '../src/ui/tutorialOverlay';
import { uiSource } from './helpers/uiSource';

const read = (p: string): string => readFileSync(join(__dirname, '..', p), 'utf8');

describe('① 튜토리얼 미로: 출발 3걸음 뒤 갈림길', () => {
  it('출발에서 갈림길까지 외길 3칸 (출발 칸·1칸 뒤가 갈림길이 아님)', () => {
    const m = getMazeDungeon('tutorial')!.layout!;
    let at = m.start;
    let steps = 0;
    while (m.cells[at]!.next.length === 1) { at = m.cells[at]!.next[0]!; steps++; }
    expect(steps).toBe(3);
  });
});

describe('② 안내 [확인] 뒤 갈림길이 저절로 골라지지 않는다', () => {
  const v = uiSource('expeditionView');
  it('갈림길 안내를 닫으면 카드에 기기 ✓ 보호 — 다시 그려진 카드에도 같은 보호', () => {
    expect(v).toContain("showGuide(faction, 'first-junction', { pauseLabel: '안내 중', onDone: () => holdJunctionCards(JUNCTION_GUIDE_HOLD_MS) });");
    expect(v).toMatch(/sheetBox\.replaceChildren\(\.\.\.parts\);\s*applyJunctionHold\(\);/);
    expect(v).toContain("b.dataset.devHoldUntil = String(junctionHoldUntil);");
  });
  it('기기 confirm 은 보호 중 ✓ 를 버리고 보호를 늘린다 (C.522 그대로)', () => {
    const d = read('src/ui/bha/device.ts');
    expect(d).toContain('const hold = Number(cur.el.dataset.devHoldUntil ?? 0);');
  });
  it('안내를 닫은 그 누름의 click 은 밑 화면으로 가지 않는다 (닫힌 뒤 0.7초 안, 닫히기 전에 시작한 누름만)', () => {
    expect(isClickThrough(100, 200, 250)).toBe(true); // 닫히기 전에 누름 → 닫힌 뒤 50ms 에 온 click
    expect(isClickThrough(300, 200, 350)).toBe(false); // 닫힌 뒤 새로 누름
    expect(isClickThrough(100, 200, 200 + TUT_CLICK_THROUGH_MS)).toBe(false); // 너무 늦은 click
    expect(isClickThrough(100, 0, 150)).toBe(false); // 닫힌 안내 없음
    const t = read('src/ui/tutorialOverlay.ts');
    expect(t).toMatch(/const teardown = \(\) => \{\s*liveTeardowns\.delete\(teardown\);\s*lastTutorialCloseAt = performance\.now\(\);/);
  });
});

describe('③ 상자는 걷다가', () => {
  it('튜토리얼: 갈래마다 2걸음 걸은 뒤 보물', () => {
    const m = getMazeDungeon('tutorial')!.layout!;
    let at = m.start;
    while (m.cells[at]!.next.length === 1) at = m.cells[at]!.next[0]!;
    for (const first of m.cells[at]!.next) {
      const a = m.cells[first]!;
      const b = m.cells[a.next[0]!]!;
      const c = m.cells[b.next[0]!]!;
      expect([a.kind, b.kind, c.kind]).toEqual(['path', 'path', 'treasure']);
    }
  });
  it('일반 모험: 갈림길을 고른 바로 다음 칸이 상자면 2걸음 걸은 뒤 상자가 나온다 (화면 연출)', () => {
    const v = uiSource('expeditionView');
    expect(v).toContain('const CHEST_AFTER_PICK_STEPS = 2;');
    expect(v).toContain('const lead = justPicked ? CHEST_AFTER_PICK_STEPS * stepMs : 0;');
    expect(v).toMatch(/justPicked = true;[\s\S]{0,120}afterStep\(ev\);[\s\S]{0,40}justPicked = false;/);
  });
});
