// C.792 (GDD 6-2 v6.516 — 사용자 2026-12-10 "그 모험탭 메모리 기능 반영해서, 마지막으로 한 모험이나 챕터 기억해서 다음에 킬 떄도 그거로 켜지게 해. 마지막에 무한모드 돌았으면, 모험 다시 켰을 때 무한모험으로 켜지게."):
// 트랙 adventure.memory = 마지막 출발 모드 · 무한 난이도 · 가져간 타일 (세이브 형식 132)
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { newAdventureMemory, newAdventureState, rememberDepart, rememberedTiles, sanitizeAdventure, sanitizeAdventureMemory } from '../src/engine/adventure';
import { migrateSave, newSaveData, SAVE_FORMAT_VERSION } from '../src/game';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(p, 'utf8');

describe('C.792 모험 기억', () => {
  it('기본 = 스토리 · 난이도 없음(추천) · 타일 없음', () => {
    expect(newAdventureState().memory).toEqual({ mode: 'story', level: null, tiles: [] });
    expect(newSaveData('hollow', 0).adventure.memory).toEqual(newAdventureMemory());
  });
  it('출발 때 기억: 무한 = 모드·난이도·타일 · 스토리 = 무한 난이도는 이전 값 그대로', () => {
    const a = newAdventureState();
    rememberDepart(a, { mode: 'endless', level: 7, tiles: ['prey-nest-a', 'rest-a'] });
    expect(a.memory).toEqual({ mode: 'endless', level: 7, tiles: ['prey-nest-a', 'rest-a'] });
    rememberDepart(a, { mode: 'story', level: null, tiles: [] });
    expect(a.memory).toEqual({ mode: 'story', level: 7, tiles: [] });
  });
  it('기억한 타일 = 지금 가진 것만(종류마다 가진 장수까지)', () => {
    expect(rememberedTiles(['a', 'a', 'b', 'c'], ['a', 'b', 'b'])).toEqual(['a', 'b']);
    expect(rememberedTiles([], ['a'])).toEqual([]);
  });
  it('세이브 보정: 깨진 값 버림 · 난이도 1~20 · 타일 최대 5', () => {
    expect(sanitizeAdventureMemory({ mode: 'x', level: 99, tiles: 'a' })).toEqual(newAdventureMemory());
    expect(sanitizeAdventureMemory({ mode: 'endless', level: 3, tiles: ['a', 1, 'b', 'c', 'd', 'e', 'f'] })).toEqual({ mode: 'endless', level: 3, tiles: ['a', 'b', 'c', 'd', 'e'] });
    expect(sanitizeAdventure({ memory: { mode: 'endless', level: 5, tiles: [] } }).memory.mode).toBe('endless');
  });
  it('131 → 132: 옛 세이브 = 지금 기본 동작', () => {
    expect(SAVE_FORMAT_VERSION).toBe(147) // C.919 형식 142 (옛 141) // C.915 형식 141; // C.820 형식 135 (옛 134) // C.798 형식 134 (옛 133)
    const old = JSON.parse(JSON.stringify(newSaveData('hollow', 0)));
    old.meta.format = 131;
    delete old.adventure.memory;
    const m = migrateSave(old)!;
    expect(m.meta.format).toBe(147); // C.919 형식 142 (옛 141)
    expect(m.adventure.memory).toEqual(newAdventureMemory());
  });
  it('앱 연결: 출발 때 기억 · 준비 화면에 지난 타일 미리 고름 · 모험 열기 = 무한이면 무한 모험 준비 · [무한 모험] = 기억한 난이도(없으면 추천)', () => {
    const app = uiSource('app');
    expect(app).toContain("rememberDepart(s.adventure, { mode: exp.stage?.mode === 'endless' ? 'endless' : 'story'");
    expect(app).toContain('rememberedTiles(s.adventure.memory.tiles, exp.deck).filter(pickableTile)');
    expect(app).toContain("chapterMapScreen(faction, s.adventure.memory.mode === 'endless' && endlessUnlocked(s.rebirth.count));"); // C.845 무한 모험 창을 바로
    expect(app).toContain('level: s.adventure.memory.level ?? rec,');
  });
});
