// C.790 (GDD 6-17 ① v6.514 — 사용자 2026-12-10 "모험 출발or자동 모험 누르면 타일 배치 버튼 따로 만들어서 눌러서 할 수 있게해" · "타일배치 사라지지 않았어? … 타일 관련 전수조사 해봐"):
// 모험 준비 '가져갈 타일 n/5' 칩 줄 → [출발]·[자동 진행] 줄의 [타일 배치] 버튼(작은 n/5) + 고르기 창 · 가방 옛 [타일 배치하러 가기](길 배치판)·tile-plan 안내 삭제
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { pickableTile, togglePick } from '../src/ui/tilePickView';
import { GUIDE_IDS } from '../src/engine/tutorial';
import { GUIDES } from '../src/data/help';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(p, 'utf8');

describe('C.790 가져갈 타일 고르기', () => {
  it('누를 때마다 하나 더 · 가진 수를 다 골랐거나 최대면 그 종류 빼기', () => {
    let p: string[] = [];
    p = togglePick(p, 'a', 2, 5); expect(p).toEqual(['a']);
    p = togglePick(p, 'a', 2, 5); expect(p).toEqual(['a', 'a']);
    p = togglePick(p, 'b', 1, 5); expect(p).toEqual(['a', 'a', 'b']);
    p = togglePick(p, 'a', 2, 5); expect(p).toEqual(['b']); // 다 고른 종류 → 빼기
    p = ['a', 'a', 'b', 'c', 'c'];
    expect(togglePick(p, 'd', 3, 5)).toEqual(p); // 최대(5)면 새 종류는 못 넣는다(그 종류 0장이라 그대로)
    expect(togglePick(p, 'c', 3, 5)).toEqual(['a', 'a', 'b']); // 최대에서 고른 종류 누름 = 빼기
  });
  it('미로에 방이 있는 타일만 (메아리 등 special 은 못 가져감)', () => {
    expect(pickableTile('prey-nest-a')).toBe(true);
    expect(pickableTile('rest-a')).toBe(true);
  });
  it('모험 준비: 칩 줄 없음 · [타일 배치] 버튼이 [자동 진행]·[출발] 앞(같은 줄) · 고르기 창 · 출발 때 pickBranchTiles', () => {
    const pv = read('src/ui/planView.ts') + read('src/ui/bha/departRow.ts'); // C.839
    expect(pv).not.toContain('branchPickRow()');
    expect(pv).toContain("label: '타일 배치', icon: 'i-deck', size: 'lg'");
    expect(pv).toContain('const btns: HTMLButtonElement[] = o.lead ? [o.lead] : [];'); // C.839 앞 칸(스테이지 창 [닫기]) → 타일 배치 → 자동 진행 → 출발 // C.822 같은 폭 3칸
    expect(pv).toContain('openTilePick(');
    expect(pv).toContain('pickBranchTiles(exp, branchPicked)');
    const v = read('src/ui/tilePickView.ts');
    expect(v).toContain('bha-tpick__card bha-tpick__card--');
    expect(v).toContain("label: '확인'");
  });
  it('옛 잔재 삭제: 가방 [타일 배치하러 가기]·배치만 하는 창·tile-plan 안내', () => {
    expect(uiSource('lcdScreens')).not.toContain("label: '타일 배치하러 가기'");
    expect(uiSource('app')).not.toContain('function tilePlaceScreen');
    expect(GUIDE_IDS as readonly string[]).not.toContain('tile-plan');
    expect(Object.keys(GUIDES)).not.toContain('tile-plan');
    expect(GUIDES['tile-intro'].at(-1)!.body).toContain('타일 칸'); // C.844 [타일 배치] 버튼 → 스테이지 창 타일 칸
  });
});
