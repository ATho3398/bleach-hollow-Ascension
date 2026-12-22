// 기기 항목 선택 시스템 (GDD 16-1, C.25): 하이라이트 이동·순환, 목록 갱신 때 유지, 화면 스택
import { describe, expect, it } from 'vitest';
import { keepSelection, orderByRank, ScreenStack, stepIndex, type ScreenEntry } from '../src/ui/bha/select';
import { uiSource } from './helpers/uiSource';

describe('stepIndex', () => {
  it('아래는 한 칸씩, 끝에서 처음으로 순환한다', () => {
    expect(stepIndex(0, 1, 3)).toBe(1);
    expect(stepIndex(2, 1, 3)).toBe(0);
  });
  it('위는 한 칸씩, 처음에서 끝으로 순환한다', () => {
    expect(stepIndex(2, -1, 3)).toBe(1);
    expect(stepIndex(0, -1, 3)).toBe(2);
  });
  it('고른 게 없으면 아래는 첫 항목, 위는 마지막 항목', () => {
    expect(stepIndex(-1, 1, 4)).toBe(0);
    expect(stepIndex(-1, -1, 4)).toBe(3);
  });
  it('항목이 없으면 -1, 하나뿐이면 제자리', () => {
    expect(stepIndex(0, 1, 0)).toBe(-1);
    expect(stepIndex(0, 1, 1)).toBe(0);
    expect(stepIndex(0, -1, 1)).toBe(0);
  });
});

describe('keepSelection', () => {
  it('같은 항목이 남아 있으면 그 새 위치를 따라간다', () => {
    expect(keepSelection(['a', 'b', 'c'], 1, ['x', 'a', 'b'])).toBe(2);
  });
  it('사라졌으면 이전 위치를 목록 안으로 잘라 쓴다', () => {
    expect(keepSelection(['a', 'b', 'c'], 2, ['x', 'y'])).toBe(1);
    expect(keepSelection(['a'], 0, [])).toBe(-1);
  });
});

describe('ScreenStack', () => {
  const mk = (id: string, log: string[], locked = false): ScreenEntry => ({ id, locked, render: () => log.push(id) });
  it('쌓으면 그리고, 뒤로 가면 아래 화면을 다시 그린다', () => {
    const log: string[] = [];
    const st = new ScreenStack();
    st.reset(mk('room', log));
    st.push(mk('dex', log));
    expect(st.size).toBe(2);
    expect(st.back()).toBe(true);
    expect(log).toEqual(['room', 'dex', 'room']);
    expect(st.back()).toBe(false); // 홈에서는 더 못 간다
  });
  it('locked 화면은 취소로 못 빼지만 pop 으로는 빠진다', () => {
    const log: string[] = [];
    const st = new ScreenStack();
    st.reset(mk('room', log));
    st.push(mk('battle', log, true));
    expect(st.back()).toBe(false);
    expect(st.top?.id).toBe('battle');
    expect(st.pop()).toBe(true);
    expect(st.top?.id).toBe('room');
  });
  it('replace 는 맨 위를 바꾸고, reset 은 홈 하나만 남긴다', () => {
    const log: string[] = [];
    const st = new ScreenStack();
    st.reset(mk('room', log));
    st.push(mk('a', log));
    st.replace(mk('b', log));
    expect(st.size).toBe(2);
    expect(st.top?.id).toBe('b');
    st.reset(mk('room', log));
    expect(st.size).toBe(1);
  });
  it('canBack: 홈 하나뿐이거나 맨 위가 locked 면 false (C.176 — 그때 뒤로는 아무것도 안 한다)', () => {
    const log: string[] = [];
    const st = new ScreenStack();
    expect(st.canBack).toBe(false);
    st.reset(mk('room', log));
    expect(st.canBack).toBe(false);
    st.push(mk('dex', log));
    expect(st.canBack).toBe(true);
    st.replace(mk('walk', log, true));
    expect(st.canBack).toBe(false);
  });
});

// C.176 (GDD 104장 7): 뒤로(◀·Esc·폰 뒤로)는 처음 화면 확인을 띄우지 않는다 — 시작 화면은 더보기 [처음 화면]으로만
describe('뒤로 = 처음 화면 회귀 방지', () => {
  it('기기 onCancel 은 화면 스택 규칙(nav.cancel — 홈 하나뿐일 때만 처음 화면 확인, GDD 124장 1)만 따르고, 튜토리얼 레이어도 처음 화면을 요청하지 않는다', async () => {
    const { readFileSync } = await import('node:fs');
    const app = uiSource('app');
    expect(app).toContain("const r = nav.cancel();\n      if (r === 'home') askReturnToTitle();");
    const askCalls = app.match(/askReturnToTitle\b/g) ?? [];
    expect(askCalls.length).toBe(3); // 정의 1 + 홈 뒤로 1 (C.198) + 더보기 [처음 화면] onTitle 1
    expect(readFileSync('src/ui/tutorialOverlay.ts', 'utf8')).not.toMatch(/requestTitle/);
  });
});

describe('orderByRank (T-3: 머리 탭·버튼은 나머지 뒤로)', () => {
  it('rank 가 같으면 화면 순서를 지킨다', () => {
    expect(orderByRank(['a', 'b', 'c'], () => 0)).toEqual(['a', 'b', 'c']);
  });
  it('rank 1 은 뒤로 가고, 그들 사이 순서도 유지된다', () => {
    const rank = (s: string) => (s.startsWith('tab') ? 1 : 0);
    expect(orderByRank(['tab1', 'tab2', 'row1', 'row2', 'tab3'], rank)).toEqual(['row1', 'row2', 'tab1', 'tab2', 'tab3']);
  });
  it('원본을 바꾸지 않는다', () => {
    const src = ['t', 'r'];
    orderByRank(src, (s) => (s === 't' ? 1 : 0));
    expect(src).toEqual(['t', 'r']);
  });
});
