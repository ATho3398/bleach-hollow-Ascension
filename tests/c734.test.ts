// C.734 (GDD 6-1·6-15·6-16·12절 v6.464, 사용자 2026-12-09 "이걸 스토리 모험으로 하고 기존 스토리 모험은 지워라"):
// 옛 스토리(장·화·대화) 삭제 → 챕터 스테이지 모험 = '스토리 모험'. 옛 스토리에 걸린 조건은 스토리 모험 챕터 보스 첫 처치(일반 갈래)로 옮김 — 판정은 엔진 한 곳(chapterBossCleared)
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readSplit } from './helpers/splitSource';
import { BALANCE } from '../src/config/balance';
import { CHAPTERS } from '../src/data/adventure';
import { groundBossId } from '../src/data/bosses';
import { FACTIONS } from '../src/data/factions';
import { TITLES } from '../src/data/titles';
import { chapterBossClearedIn, DIFF_BIT, newAdventureState } from '../src/engine/adventure';
import type { ExpeditionState } from '../src/engine/expedition';
import { emptyRunLog } from '../src/engine/runLog';
import { checkCondition } from '../src/engine/titles';
import { towerOpen } from '../src/engine/tower';
import { chapterBossCleared, checkResonance, checkTrackOpen, migrateSave, newSaveData, SAVE_FORMAT_VERSION, SAVE_MIGRATIONS, settleFreeBoss, type SaveData } from '../src/game';
import { clearStory } from './helpers/storyClear';
import { uiSource } from './helpers/uiSource';

const read = (p: string) => readFileSync(p, 'utf8');
const UC = BALANCE.provisional.adventure.unlockChapter;
const lastOf = (no: number) => CHAPTERS[no - 1]!.stages[CHAPTERS[no - 1]!.stages.length - 1]!.id;

describe('옛 스토리 삭제', () => {
  it('데이터·화면·대화 파일이 없다 · 모험 준비 머리에 [자유 모험|스토리] 탭 없음', () => {
    for (const p of ['src/data/story', 'src/ui/storyView.ts', 'src/ui/dialogueView.ts']) expect(existsSync(p), p).toBe(false);
    expect(read('src/ui/planView.ts')).not.toContain('departTabs');
    expect(uiSource('app')).not.toMatch(/storyScreen|startStory|playDialogue/);
    expect('story' in BALANCE.provisional).toBe(false);
  });
  it("이름 = '스토리 모험': 모험 준비 머리·챕터 맵 제목·결과 창", () => {
    expect(read('src/ui/chapterMapView.ts')).toContain("'스토리 모험'");
  });
});

describe('판정 한 곳 chapterBossCleared (일반 갈래 그 챕터 마지막 스테이지)', () => {
  it('마지막 스테이지 앞까지·어려움만으로는 아니다', () => {
    const a = newAdventureState();
    for (const st of CHAPTERS[0]!.stages.slice(0, -1)) a.cleared[st.id] = DIFF_BIT.normal;
    expect(chapterBossClearedIn(a, 1)).toBe(false);
    a.cleared[lastOf(1)] = DIFF_BIT.hard;
    expect(chapterBossClearedIn(a, 1)).toBe(false);
    a.cleared[lastOf(1)] = DIFF_BIT.hard | DIFF_BIT.normal;
    expect(chapterBossClearedIn(a, 1)).toBe(true);
    expect(chapterBossClearedIn(a, 99)).toBe(false);
  });
  it('트랙(종족)마다 — 다른 종족 트랙의 기록은 그 종족 것', () => {
    const s = newSaveData(FACTIONS[0]!.id, 1);
    const other = FACTIONS[1]!.id;
    expect(chapterBossCleared(s, 3)).toBe(false);
    clearStory(s);
    expect(chapterBossCleared(s, 3)).toBe(true);
    expect(chapterBossCleared(s, 3, other)).toBe(false); // 그 종족 트랙이 아직 없다
  });
});

describe('옮긴 조건', () => {
  it('특수던전(탑·요일·보스전) 열림 = 1챕터 보스 첫 처치', () => {
    expect(UC.special).toBe(1);
    const a = newAdventureState();
    expect(towerOpen(a)).toBe(false);
    a.cleared[lastOf(1)] = DIFF_BIT.normal;
    expect(towerOpen(a)).toBe(true);
  });
  it('붕옥 등장·두 번째 종족 트랙 = 3챕터(라스노체스) 보스 첫 처치 · 공명 = 모든 종족 트랙 3챕터', () => {
    expect(UC.track).toBe(3);
    expect(CHAPTERS[2]!.name).toBe('라스노체스');
    const s = newSaveData(FACTIONS[0]!.id, 1);
    clearStory(s, FACTIONS[0]!.id, 2);
    expect(checkTrackOpen(s, 5)).toBeNull();
    expect(s.hogyoku.tabOpen).toBe(false);
    clearStory(s);
    const opened = checkTrackOpen(s, 6);
    expect(opened).toBe(FACTIONS[1]!.id);
    expect(s.hogyoku.tabOpen).toBe(true);
    expect(s.hogyoku.resonance).toBe(false);
    clearStory(s, opened!);
    expect(checkResonance(s, 7)).toBe(true);
  });
  it('recordExpedition: 스테이지 클리어(map-clear) 정산 뒤 checkTrackOpen 을 부른다', () => {
    const g = readSplit('src/game.ts');
    expect(g).toMatch(/exp\.stageSettled = r;[\s\S]{0,400}checkTrackOpen\(save, nowMs\);/);
    expect(g).not.toContain('storyAllCleared');
  });
  it("칭호 '스토리 n장' 3개 = 스토리 모험 n챕터 보스 첫 처치 (일반 갈래 원정 기록)", () => {
    const ts = TITLES.filter((t) => t.id.startsWith('story-ch'));
    expect(ts.map((t) => t.condition)).toEqual([1, 2, 3].map((n) => ({ type: 'chapterBossCleared', chapter: n })));
    const log = emptyRunLog();
    const c = { type: 'chapterBossCleared', chapter: 1 } as const;
    expect(checkCondition(c, log)).toBe(false);
    log.runs.push({ stage: lastOf(1), stageDiff: 'hard', stageClear: { first: true, jade: 1 } } as never);
    expect(checkCondition(c, log)).toBe(false);
    log.runs.push({ stage: lastOf(1), stageDiff: 'normal', stageClear: { first: true, jade: 1 } } as never);
    expect(checkCondition(c, log)).toBe(true);
  });
  it('끝방 장 보스 = 보스 테이블 groundId (종족 분기 없음)', () => {
    for (const f of FACTIONS) expect(['outskirts', 'canyon', 'forest'].map((g) => groundBossId(f.id, g))).toEqual(['sand-maw', 'canyon-king', 'forest-lord']);
  });
  it('보스 첫 처치 영옥 = 스토리 모험 보스 첫 처치 (도감 처치 0 → 1 때만)', () => {
    const s = newSaveData('hollow', 1);
    const exp = { runId: 1, difficulty: 1, evolution: s.evolution, freeBoss: { beaten: [], appear: null, result: { bossId: 'sand-maw', won: true, durationSeconds: 10, phase: 2, seals: 0, lossReason: null } } } as unknown as ExpeditionState;
    const j0 = s.shared.jade;
    settleFreeBoss(s, exp, 5);
    // C.840: 보스 첫 처치 영옥 0 (모험에서 영옥 없음 — 스테이지 클리어 1개만) → 지갑·결과 칸 모두 없음
    expect(BALANCE.provisional.boss.reward.firstJade).toBe(0);
    expect(s.shared.jade - j0).toBe(0);
    expect(exp.bossFirstJade).toBeUndefined();
    expect(s.runLog.bossBattles.at(-1)).toMatchObject({ bossId: 'sand-maw', won: true, firstKill: true });
    const exp2 = { ...exp, bossFirstJade: undefined } as ExpeditionState;
    settleFreeBoss(s, exp2, 6);
    expect(s.shared.jade - j0).toBe(0);
    expect(exp2.bossFirstJade).toBeUndefined();
    expect(s.bossDex['sand-maw']!.kills).toBe(2);
  });
});

describe('세이브 형식 125', () => {
  it('124 → 125: 슬롯 story 칸 버림 · 진행 중 옛 스토리 화 원정은 버림(그 밖 원정은 그대로) · 칭호·영옥 그대로', () => {
    expect(SAVE_FORMAT_VERSION).toBe(150) // C.919 형식 142 (옛 141) // C.915 형식 141; // C.820 형식 135 (옛 134) // C.798 형식 134 (옛 133) // C.792 형式 132 (옛 131) // C.777 형식 131 (옛 130) // C.767 형식 130 (옛 129) // C.755 형식 129 (옛 128) // C.751 형식 128 (옛 127) // C.748 형식 127 (옛 126) // C.738 형식 126 (옛 125) //
    expect(typeof SAVE_MIGRATIONS[124]).toBe('function');
    const s = newSaveData('hollow', 1);
    s.shared.jade = 77;
    const raw = JSON.parse(JSON.stringify(s)) as SaveData & Record<string, unknown>;
    raw.meta.format = 124;
    raw.story = { hollow: { cleared: { 'ch1/ep1': { firstAt: 1, clears: 1 } }, chapters: ['ch1'] } };
    raw.activeExpedition = { version: 8, exp: { story: { chapterId: 'ch1', episodeId: 'ep2' } } } as never;
    const m = migrateSave(raw)!;
    expect(m.meta.format).toBe(150); // C.919 형식 142 (옛 141) // C.820 형식 135 (옛 134) // C.798 형식 134 (옛 133) // C.792 형式 132 (옛 131) // C.777 형식 131 (옛 130) // C.767 형식 130 (옛 129) // C.755 형식 129 (옛 128) // C.751 형식 128 (옛 127) // C.748 형식 127 (옛 126) // C.738 형식 126 (옛 125) //
    expect('story' in m).toBe(false);
    expect(m.activeExpedition).toBeNull();
    expect(m.shared.jade).toBe(77);
  });
});
