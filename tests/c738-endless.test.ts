// C.738 (GDD 6-18 무한 모험, 마스터AW 2026-12-09 — 사용자 "환생하면 모험 무한모드 열리는거지 … 난이도는 1부터 20까지" · "보스 잡아도 계속 돌기 가능. 걍 캐릭만 안죽으면 자기 원할때까지"):
// 환생 1회부터 · 난이도 1~20(깬 최고 + 1 까지) · R·A 지수 보간 + 바퀴마다 R 누적 · 바퀴마다 새 9×6 미로 · 보스 잡아도 계속 · 기록·영옥·형식 126
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { playCombatBot } from '../src/engine/combat';
import {
  advance, autoNestChoice, botEvent, branchMapOf, chooseContinue, chooseRelease, chooseReturn, createExpedition, expEnemyScale, finishBattle, finishRest, isStageLapEnd, stageLapSeedOf, stageRAOf, stageRewardMult, startBattle,
  type ExpeditionState,
} from '../src/engine/expedition';
import { restoreExpedition, serializeExpedition } from '../src/engine/expedition/snapshot';
import { endlessChapterOf, endlessJadeOf, endlessRA, endlessStageId, endlessUnlocked, isEndlessClear, isEndlessLevelOpen, newEndlessState, sanitizeEndless, settleEndless } from '../src/engine/endless';
import { stageRA } from '../src/engine/difficulty';
import { chapterOfStage, getStage } from '../src/data/adventure';
import { migrateSave, newSaveData, recordExpedition, SAVE_FORMAT_VERSION, TRACK_KEYS } from '../src/game';

const EX = BALANCE.provisional.endless;
/** 엔진 경로 검사(여러 바퀴 걷기)는 바퀴 적 누적을 0 으로 — 테스트 봇(새 1단계 몸)이 지지 않게 */
function noGrowth(fn: () => void): void {
  const w = EX as { lapGrowth: number };
  const g = w.lapGrowth;
  w.lapGrowth = 0;
  try { fn(); } finally { w.lapGrowth = g; }
}

function endlessExp(seed: number, level = 1): ExpeditionState {
  const s = newSaveData('hollow', 0);
  return createExpedition({ factionId: 'hollow', seed, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id: '1-1', diff: 'normal', mode: 'endless', level }, branch: { auto: true } });
}

/** 바퀴 끝 창이나 모험 끝까지 (전투 전 체력 가득 — 지지 않게) */
function walk(exp: ExpeditionState): void {
  for (let g = 0; g < 5000 && exp.phase !== 'ended' && !isStageLapEnd(exp); g++) {
    if (exp.phase === 'moving') advance(exp);
    else if (exp.phase === 'battle') {
      exp.hpFraction = 1;
      const b = startBattle(exp);
      playCombatBot(b);
      finishBattle(exp, b);
    } else if (exp.phase === 'absorb') chooseRelease(exp);
    else if (exp.phase === 'rest') finishRest(exp);
    else if (exp.phase === 'event') botEvent(exp);
    else if (exp.phase === 'nest-choice') chooseContinue(exp);
  }
}

describe('C.738 무한 모험 열림·난이도', () => {
  it('환생 1회부터 열림 (balance endless.minRebirths 1)', () => {
    expect(EX.minRebirths).toBe(1);
    expect(endlessUnlocked(0)).toBe(false);
    expect(endlessUnlocked(1)).toBe(true);
  });
  it('난이도 1~20 · 챕터: 1~3 = 1~3 · 4~6 = 4 · 7~9 = 5 · 10~12 = 6 · 13~15 = 7 · 16~20 = 8', () => {
    expect(EX.levels).toBe(20);
    const want = [1, 2, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 8, 8, 8];
    want.forEach((c, i) => expect(endlessChapterOf(i + 1)).toBe(c));
    // 바탕 스테이지 = 그 챕터 마지막(보스) 스테이지
    for (let d = 1; d <= 20; d++) {
      const st = getStage(endlessStageId(d))!;
      expect(st.chapter).toBe(want[d - 1]);
      expect(st.kind).toBe('boss');
    }
  });
  it('R·A = 1-1 → top 지수 보간 · 바퀴마다 R × (1 + lapGrowth) 누적', () => {
    const b = stageRA('1-1', 'normal');
    expect(endlessRA(1).R).toBeCloseTo(b.R, 6);
    expect(endlessRA(1).A).toBeCloseTo(b.A, 6);
    expect(endlessRA(20).R).toBeCloseTo(EX.top.R, 6);
    expect(endlessRA(20).A).toBeCloseTo(EX.top.A, 6);
    for (let d = 2; d <= 20; d++) expect(endlessRA(d).R).toBeGreaterThan(endlessRA(d - 1).R);
    expect(endlessRA(5, 3).R).toBeCloseTo(endlessRA(5, 1).R * (1 + EX.lapGrowth) ** 2, 6);
    expect(endlessRA(5, 3).A).toBe(endlessRA(5, 1).A);
  });
});

describe('C.738 무한 모험 원정', () => {
  it('난이도 → 챕터 사냥터·바탕 스테이지 · 일반 갈래 · 9×6 미로 · 시드 파생(바퀴마다 다른 미로)', () => {
    const exp = endlessExp(4242, 8);
    expect(exp.stage!.mode).toBe('endless');
    expect(exp.stage!.level).toBe(8);
    expect(exp.stage!.id).toBe(endlessStageId(8));
    expect(exp.stage!.diff).toBe('normal');
    expect(exp.groundId).toBe(chapterOfStage(endlessStageId(8))!.groundId);
    const m = branchMapOf(exp)!;
    expect([m.width, m.height]).toEqual([...EX.mazeSize]);
    expect(m.goalKind).toBe('exit');
    expect(stageLapSeedOf(exp, 2)).not.toBe(stageLapSeedOf(exp, 1));
    expect(endlessExp(4243, 8).branch!.seed).not.toBe(exp.branch!.seed);
  });
  it('적 세기 = 난이도·바퀴 R·A (다음 바퀴 = 더 셈) · 보상 × (1 + 0.1 × (바퀴 − 1))', () => {
    const exp = endlessExp(4242, 1);
    expect(stageRAOf(exp)).toEqual(endlessRA(1, 1));
    const s1 = expEnemyScale(exp, 'normal');
    expect(stageRewardMult(exp)).toBe(1);
    walk(exp);
    expect(isStageLapEnd(exp)).toBe(true);
    chooseContinue(exp);
    expect(exp.stage!.run).toBe(2);
    expect(stageRAOf(exp)).toEqual(endlessRA(1, 2));
    const s2 = expEnemyScale(exp, 'normal');
    expect(s2.hp).toBeGreaterThan(s1.hp);
    expect(stageRewardMult(exp)).toBeCloseTo(1 + EX.lapReward, 9);
  });
  it('보스를 잡아도 바퀴 끝 창 → 계속 (쓰러지거나 귀환할 때까지, 클리어 없음)', () => noGrowth(() => {
    const exp = endlessExp(7919, 1);
    for (let k = 0; k < 12 && exp.phase !== 'ended' && !(exp.stage!.bossKills ?? 0); k++) {
      walk(exp);
      if (isStageLapEnd(exp) && !(exp.stage!.bossKills ?? 0)) chooseContinue(exp);
    }
    expect(exp.stage!.bossKills).toBe(1);
    expect(isStageLapEnd(exp)).toBe(true);
    const run = exp.stage!.run!;
    chooseContinue(exp);
    expect(exp.phase).toBe('moving');
    expect(exp.stage!.run).toBe(run + 1);
    walk(exp);
    if (isStageLapEnd(exp)) chooseReturn(exp);
    expect(exp.endReason).not.toBe('map-clear');
  }));
  it('자동 진행 바퀴 끝 = autoNestChoice (체력 30% 미만 귀환)', () => {
    expect(autoNestChoice({ hpFraction: 0.29 })).toBe('return');
    expect(autoNestChoice({ hpFraction: 0.5 })).toBe('continue');
  });
  it('중간 저장 → 이어하기: 난이도·바퀴 그대로', () => {
    const exp = endlessExp(4242, 1);
    walk(exp);
    chooseContinue(exp);
    const r = restoreExpedition(JSON.parse(JSON.stringify(serializeExpedition(exp, 1))));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.exp.stage!.level).toBe(1);
      expect(r.exp.stage!.run).toBe(2);
      expect(branchMapOf(r.exp)!.width).toBe(EX.mazeSize[0]);
    }
  });
});

describe('C.738 기록·영옥·열림', () => {
  it("'깸' = 3바퀴 이상 또는 보스 1회 → 다음 난이도 열림 · 영옥 d × 1 한 번만 · 최고 기록", () => {
    const s = newEndlessState();
    expect(isEndlessLevelOpen(s, 1)).toBe(true);
    expect(isEndlessLevelOpen(s, 2)).toBe(false);
    const a = settleEndless(s, 1, 2, 0);
    expect(a).toMatchObject({ best: true, firstClear: false, jade: 0, opened: null });
    const b = settleEndless(s, 1, 3, 0);
    expect(b).toMatchObject({ best: true, firstClear: true, jade: endlessJadeOf(1), opened: 2 });
    expect(endlessJadeOf(7)).toBe(7);
    expect(endlessJadeOf(20)).toBe(20);
    const c = settleEndless(s, 1, 2, 0);
    expect(c).toMatchObject({ best: false, firstClear: false, jade: 0, opened: null });
    expect(s.levels['1']).toEqual({ laps: 3, boss: 0 });
    const d = settleEndless(s, 2, 1, 1); // 보스 1회 = 깸
    expect(d).toMatchObject({ firstClear: true, jade: 2, opened: 3 });
    expect(isEndlessClear(s.levels['2'])).toBe(true);
    expect(s.open).toBe(3);
    // 20 = 끝 (21 없음)
    const t = newEndlessState();
    t.open = 20;
    expect(settleEndless(t, 20, 3, 0).opened).toBeNull();
    expect(t.open).toBe(20);
  });
  it('recordExpedition: 무한 기록·영옥 · 스테이지 클리어·마지막 스테이지는 그대로 · 런 로그 mode·난이도·바퀴·보스·선택', () => noGrowth(() => {
    const save = newSaveData('hollow', 0);
    save.rebirth.count = 1;
    const last = { ...save.adventure.last };
    const exp = endlessExp(4242, 1);
    for (let k = 0; k < 2; k++) {
      walk(exp);
      chooseContinue(exp);
    }
    walk(exp);
    expect(exp.stage!.run).toBe(3);
    if (isStageLapEnd(exp)) chooseReturn(exp);
    expect(exp.phase).toBe('ended');
    const jade = save.shared.jade;
    recordExpedition(save, exp, Date.now());
    expect(save.endless.levels['1']!.laps).toBe(3);
    expect(save.endless.open).toBe(2);
    expect(save.shared.jade).toBe(jade + 1);
    expect(exp.endlessSettled).toMatchObject({ level: 1, best: true, firstClear: true, jade: 1, opened: 2 });
    expect(save.adventure.last).toEqual(last);
    expect(Object.keys(save.adventure.cleared)).toHaveLength(0);
    const r = save.runLog.runs[save.runLog.runs.length - 1]!;
    expect(r.stageMode).toBe('endless');
    expect(r.stageLevel).toBe(1);
    expect(r.stageRun).toBe(3);
    expect(r.stageLapChoices).toEqual(['continue', 'continue', 'return']);
  }));
  it('세이브 보정: 깨진 값 버림 · 깬 난이도 + 1 은 늘 열림', () => {
    const s = sanitizeEndless({ open: 99, levels: { '3': { laps: 4, boss: 0 }, x: 1, '25': { laps: 3, boss: 0 }, '5': { laps: 0, boss: 2 } } });
    expect(s.open).toBe(20);
    expect(Object.keys(s.levels)).toEqual(['3']);
    expect(sanitizeEndless({ open: 1, levels: { '3': { laps: 3, boss: 0 } } }).open).toBe(4);
    expect(sanitizeEndless(null)).toEqual(newEndlessState());
  });
});

describe('C.738 세이브 형식 126', () => {
  it('125 → 126: 트랙마다 새 무한 기록 (난이도 1 열림)', () => {
    expect(SAVE_FORMAT_VERSION).toBe(127); // C.748 형식 127 (옛 126)
    expect(TRACK_KEYS).toContain('endless');
    const old = JSON.parse(JSON.stringify(newSaveData('hollow', 0)));
    old.meta.format = 125;
    delete old.endless;
    const m = migrateSave(old)!;
    expect(m.meta.format).toBe(127); // C.748
    expect(m.endless).toEqual(newEndlessState());
  });
});
