// C.733 (GDD 6-17 v6.463, 마스터AW 2026-12-08 · 사용자 2026-12-09 "모험은 맵이랑 보스 위치까지 고정. 최대 5바퀴까지고 … 무조건 그 스테이지 보스 잡아야 다음 스테이지 열리게. 그리고 무한모드는 … 보스 잡아도 계속 돌기 가능" — 사용자 "모험이 끝나는 게 아니라 그 바퀴가 끝나고 그 다음 내가 더 할지 아니면 모험 끝낼지 선택해야지.
// 그리고 보스 잡으면 그 모험은 거기서 끝인 거고."): 한 모험 = 여러 바퀴 · 끝방 보스 = 이번 모험 바퀴 확률 · 바퀴 끝 창(계속/귀환) · 모험 사이 회차 삭제
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { playCombatBot } from '../src/engine/combat';
import {
  advance, autoNestChoice, stageLapSeedOf, botEvent, branchMapOf, chooseContinue, chooseRelease, chooseReturn, createExpedition, finishBattle, finishRest, isStageLapEnd, stageLapSeed, startBattle,
  type ExpeditionState,
} from '../src/engine/expedition';
import { restoreExpedition, serializeExpedition } from '../src/engine/expedition/snapshot';
import { isCleared, isStageOpen } from '../src/engine/adventure';
import { getStage, STAGES } from '../src/data/adventure';
import { migrateSave, newSaveData, recordExpedition, SAVE_FORMAT_VERSION } from '../src/game';

function stageExp(seed: number, id = '1-3', mode?: 'endless'): ExpeditionState {
  const s = newSaveData('hollow', 0);
  return createExpedition({ factionId: 'hollow', seed, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id, diff: 'normal', ...(mode ? { mode } : {}) }, branch: { auto: true } });
}

/** 모험 끝까지(바퀴 끝 창은 늘 계속) */
function walkAll(exp: ExpeditionState, maxLaps = 12): void {
  for (let k = 0; k < maxLaps && exp.phase !== 'ended'; k++) {
    walk(exp);
    if (isStageLapEnd(exp)) chooseContinue(exp);
  }
}

/** 바퀴 끝 창이나 모험 끝까지 걷는다 (전투 전 체력 가득 — 지지 않게, 흡수는 놓아줌, 휴식 칸 창은 계속) */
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

describe('C.733 스테이지 바퀴 수·맵 고정', () => {
  it('스테이지마다 바퀴 1~5 · 1챕터 1~2 · 바퀴별 맵 = 바퀴 수만큼, 시드 고정', () => {
    for (const st of STAGES) {
      expect(st.laps).toBeGreaterThanOrEqual(1);
      expect(st.laps).toBeLessThanOrEqual(5);
      expect(st.maps).toHaveLength(st.laps);
      if (st.chapter === 1) expect(st.laps).toBeLessThanOrEqual(2);
    }
    expect(getStage('1-1')!.laps).toBe(2); // C.837 v6.552 사용자 "1-1은 바퀴도 2바퀴로"
    expect(getStage('1-3')!.laps).toBe(2);
    expect(Math.max(...STAGES.map((s) => s.laps))).toBe(5);
  });
  it('같은 스테이지 = 원정 시드가 달라도 같은 미로(바퀴마다 다른 맵)', () => {
    const a = stageExp(11), b = stageExp(99999);
    expect(a.branch!.seed).toBe(b.branch!.seed);
    expect(a.branch!.seed).toBe(getStage('1-3')!.maps[0]!.seed);
    expect(stageLapSeedOf(a, 2)).toBe(getStage('1-3')!.maps[1]!.seed);
    expect(stageLapSeedOf(a, 2)).not.toBe(stageLapSeedOf(a, 1));
  });
  it('마지막 바퀴 끝방 = 보스방(지도에 보임), 그 전 바퀴 = 출구', () => {
    const exp = stageExp(4242);
    expect(branchMapOf(exp)!.goalKind).toBe('exit');
    walk(exp);
    chooseContinue(exp);
    expect(branchMapOf(exp)!.goalKind).toBe('boss');
    expect(branchMapOf(stageExp(5, '1-1'))!.goalKind).toBe('exit'); // C.837: 1-1 = 2바퀴 → 1바퀴 끝방 = 출구
  });
});

describe('C.733 바퀴 끝 창', () => {
  it('끝방(마지막 바퀴 전) → 바퀴 끝 창, 모험은 안 끝남', () => {
    const exp = stageExp(4242);
    walk(exp);
    expect(exp.phase).toBe('nest-choice');
    expect(isStageLapEnd(exp)).toBe(true);
    expect(exp.stage!.run).toBe(1);
    expect(exp.stage!.boss).toBe(false);
    expect(exp.endReason).toBeNull();
  });

  it('[계속] = 다음 바퀴 맵·출발 칸부터·바퀴 +1·체력·배고픔·전투 기록 이어짐', () => {
    const exp = stageExp(4242);
    walk(exp);
    const hp = exp.hpFraction, hunger = exp.hunger, battles = exp.battles.length, visited = exp.branch!.visited.length;
    chooseContinue(exp);
    expect(exp.phase).toBe('moving');
    expect(exp.stage!.run).toBe(2);
    expect(exp.stage!.boss).toBeUndefined();
    expect(exp.branch!.seed).toBe(getStage('1-3')!.maps[1]!.seed);
    const m = branchMapOf(exp)!;
    expect(exp.branch!.at).toBe(m.start);
    expect(exp.branch!.visited).toEqual([m.start]);
    expect(exp.hpFraction).toBe(hp);
    expect(exp.hunger).toBe(hunger);
    expect(exp.battles.length).toBe(battles);
    expect(exp.branch!.prevLaps).toHaveLength(1);
    expect(exp.branch!.prevLaps![0]!.visited).toHaveLength(visited);
    expect(exp.stage!.choices).toEqual(['continue']);
  });

  it('보스 전 [귀환] = 모험 끝(귀환) · 클리어 아님 · 다음 스테이지 안 열림 · 런 로그', () => {
    const exp = stageExp(4242);
    walk(exp);
    chooseReturn(exp);
    expect(exp.phase).toBe('ended');
    expect(exp.endReason).toBe('returned');
    const save = newSaveData('hollow', 0);
    save.adventure.cleared['1-1'] = 2;
    save.adventure.cleared['1-2'] = 2;
    recordExpedition(save, exp, Date.now());
    const r = save.runLog.runs[save.runLog.runs.length - 1]!;
    expect(r.stageRun).toBe(1);
    expect(r.stageBoss).toBe(false);
    expect(r.stageLapChoices).toEqual(['return']);
    expect(isCleared(save.adventure, '1-3')).toBe(false);
    expect(isStageOpen(save.adventure, '1-4')).toBe(false);
    expect('runs' in save.adventure).toBe(false);
  });

  it('바퀴 끝 창에서 저장 → 이어하기해도 바퀴 끝 창', () => {
    const exp = stageExp(4242);
    walk(exp);
    const r = restoreExpedition(JSON.parse(JSON.stringify(serializeExpedition(exp, 1))));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(isStageLapEnd(r.exp)).toBe(true);
      chooseContinue(r.exp);
      expect(r.exp.stage!.run).toBe(2);
    }
  });

  it('마지막 바퀴 보스 처치 = 클리어·모험 끝·다음 스테이지 열림 · 런 로그 지난 바퀴 미로', () => {
    // C.734 고정 맵: 갓 1단계 새 몸(흡수 놓아줌)이 보스에게 질 수도 있어 이기는 원정 시드를 고른다
    let exp = stageExp(4242);
    for (let seed = 4242; seed < 4242 + 40; seed++) {
      exp = stageExp(seed);
      walkAll(exp);
      if (exp.endReason === 'map-clear') break;
    }
    expect(exp.endReason).toBe('map-clear');
    expect(exp.stage!.run).toBe(2);
    expect(exp.stage!.boss).toBe(true);
    const save = newSaveData('hollow', 0);
    save.adventure.cleared['1-1'] = 2;
    save.adventure.cleared['1-2'] = 2;
    const jade = save.shared.jade;
    recordExpedition(save, exp, Date.now());
    expect(isCleared(save.adventure, '1-3')).toBe(true);
    expect(isStageOpen(save.adventure, '1-4')).toBe(true);
    expect(save.shared.jade).toBe(jade + 1 + BALANCE.provisional.boss.reward.firstJade); // 스테이지 첫 클리어 1 + 보스 첫 처치 10 (C.734 — 옛 스토리 보스 첫 처치 영옥을 옮김)
    const r = save.runLog.runs[save.runLog.runs.length - 1]!;
    expect(r.stageRun).toBe(2);
    expect(r.stageBoss).toBe(true);
    expect(r.stageLapChoices).toEqual(['continue']);
    expect(r.map!.prevLaps).toHaveLength(1);
    expect(r.stageMode).toBeUndefined();
  });
});

describe('C.733 무한 모드 (엔진만)', () => {
  it('끝방 보스 = 바퀴 확률(3~8바퀴) · 잡아도 바퀴 끝 창 · 계속 돌 수 있음 · 클리어 없음', () => {
    // C.738: 무한 모험 바퀴마다 적 R 누적(endless.lapGrowth)은 0 으로 — 테스트 봇(새 1단계 몸)이 지지 않게 (엔진 경로 검사)
    const EXW = BALANCE.provisional.endless as { lapGrowth: number };
    const g0 = EXW.lapGrowth;
    EXW.lapGrowth = 0;
    const at: number[] = [];
    for (let seed = 1; seed <= 16; seed++) {
      const exp = stageExp(seed * 7919, '1-1', 'endless');
      expect(stageLapSeedOf(exp, 1)).not.toBe(getStage('1-1')!.maps[0]!.seed);
      for (let k = 0; k < 12 && exp.phase !== 'ended' && !(exp.stage!.bossKills ?? 0); k++) {
        walk(exp);
        if (isStageLapEnd(exp) && !(exp.stage!.bossKills ?? 0)) chooseContinue(exp);
      }
      expect(exp.stage!.bossKills).toBe(1);
      expect(isStageLapEnd(exp)).toBe(true);
      expect(exp.phase).toBe('nest-choice');
      at.push(exp.stage!.run!);
      chooseContinue(exp);
      expect(exp.phase).toBe('moving');
      expect(exp.stage!.run).toBe(at[at.length - 1]! + 1);
      walk(exp);
      if (isStageLapEnd(exp)) chooseReturn(exp);
      expect(exp.endReason).not.toBe('map-clear');
    }
    EXW.lapGrowth = g0;
    expect(Math.min(...at)).toBeGreaterThanOrEqual(3);
    expect(Math.max(...at)).toBeLessThanOrEqual(8);
  });
});

describe('C.733 자동 진행 바퀴 끝 고르기 (C.732 autoNestChoice 재사용)', () => {
  it('체력 30% 이상 계속 · 미만 귀환 (autoRun.returnHpBelow)', () => {
    expect(BALANCE.provisional.autoRun.returnHpBelow).toBe(0.3);
    expect(autoNestChoice({ hpFraction: 0.3 })).toBe('continue');
    expect(autoNestChoice({ hpFraction: 0.29 })).toBe('return');
    expect(autoNestChoice({ hpFraction: 1 })).toBe('continue');
  });
});

describe('C.733 세이브 형식 124', () => {
  it('123 → 124: 모험 사이 회차 adventure.runs 버림 · 진행 중 스테이지 원정 run → 1', () => {
    expect(SAVE_FORMAT_VERSION).toBe(136); // C.820 형식 135 (옛 134) // C.798 형식 134 (옛 133) // C.792 형式 132 (옛 131) // C.777 형식 131 (옛 130) // C.767 형식 130 (옛 129) // C.755 형식 129 (옛 128) // C.751 형식 128 (옛 127) // C.748 형식 127 (옛 126) // C.738 형식 126 (옛 125) //
    const old = JSON.parse(JSON.stringify(newSaveData('hollow', 0)));
    old.meta.format = 123;
    old.adventure.runs = { 'normal:1-1': 4 };
    const exp = stageExp(4242);
    const snap = JSON.parse(JSON.stringify(serializeExpedition(exp, 1)));
    snap.exp.stage.run = 5;
    old.activeExpedition = snap;
    const m = migrateSave(old)!;
    expect(m.meta.format).toBe(136); // C.820 형식 135 (옛 134) // C.798 형식 134 (옛 133) // C.792 형式 132 (옛 131) // C.777 형식 131 (옛 130) // C.767 형식 130 (옛 129) // C.755 형식 129 (옛 128) // C.751 형식 128 (옛 127) // C.748 형식 127 (옛 126) // C.738 형식 126 (옛 125) //
    expect('runs' in m.adventure).toBe(false);
    expect((m.activeExpedition as unknown as { exp: ExpeditionState }).exp.stage!.run).toBe(1);
  });
});
