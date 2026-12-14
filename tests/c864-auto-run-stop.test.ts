// C.864 (GDD 6-17 자동 v6.577, 사용자 2026-12-14): 자동 진행 중 창 공용(걷기·전투) + 자동 블록 켬/끔 · 더 어두운 막 ·
// 스토리 모험 보스 처치 = 바로 '모험 1-1 클리어' · 자동 진행 종료 조건(우라하라 조우 시 체크 · 강제 = 쓰러짐·가방 가득·진화 조건)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { playCombatBot } from '../src/engine/combat';
import {
  advance, autoRunStopReason, botEvent, branchMapOf, chooseContinue, chooseRelease, createExpedition, defaultAutoRunStopOptions, finishBattle, finishRest,
  sanitizeAutoRunStopOptions, settleStageClear, startBattle, type ExpeditionState,
} from '../src/engine/expedition';
import { migrateSave, newSaveData, SAVE_FORMAT_VERSION } from '../src/game';
import { clearTitleOf } from '../src/ui/resultView';

const src = (p: string): string => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');

function stageExp(seed: number, id = '1-1'): ExpeditionState {
  const s = newSaveData('hollow', 0);
  return createExpedition({ factionId: 'hollow', seed, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id, diff: 'normal' }, branch: { auto: true } });
}

/** 보스를 이길 때까지 걷는다 — 이기는 순간 멈춤(흡수 전) */
function walkToBossWin(exp: ExpeditionState): void {
  for (let g = 0; g < 20000 && exp.phase !== 'ended'; g++) {
    if (exp.phase === 'moving') advance(exp);
    else if (exp.phase === 'battle') {
      exp.hpFraction = 1;
      const boss = !!exp.pending?.boss;
      const b = startBattle(exp);
      if (boss) { b.enemy.hp = 0; b.status = 'won'; } else playCombatBot(b);
      finishBattle(exp, b);
      if (boss) return;
    } else if (exp.phase === 'absorb') chooseRelease(exp);
    else if (exp.phase === 'rest') finishRest(exp);
    else if (exp.phase === 'event') botEvent(exp);
    else if (exp.phase === 'nest-choice') chooseContinue(exp);
  }
}

describe('C.864 스토리 보스 처치 = 바로 클리어', () => {
  it('보스 승리 → 흡수 끝 → settleStageClear 가 걷지 않고 map-clear 로 끝낸다', () => {
    const e = stageExp(5);
    walkToBossWin(e);
    expect(e.freeBoss?.result?.won).toBe(true);
    if (e.phase === 'absorb') chooseRelease(e);
    expect(e.phase).toBe('moving');
    expect(e.branch!.at).toBe(branchMapOf(e)!.goal);
    const ev = settleStageClear(e);
    expect(ev?.kind).toBe('ended');
    expect(e.phase).toBe('ended');
    expect(e.endReason).toBe('map-clear');
    expect(settleStageClear(e)).toBeNull(); // 두 번 끝내지 않는다
  });
  it('보스 전·무한 모험은 그대로(null)', () => {
    const e = stageExp(5);
    expect(settleStageClear(e)).toBeNull();
    expect(e.phase).not.toBe('ended');
  });
  it('결과 제목 = 모험 1-1 클리어 (무한 = 클리어)', () => {
    expect(clearTitleOf({ stage: { id: '1-1', diff: 'normal' } as ExpeditionState['stage'] })).toBe('모험 1-1 클리어');
    expect(clearTitleOf({ stage: { id: '3-5', diff: 'hard', mode: 'endless' } as ExpeditionState['stage'] })).toBe('클리어');
    expect(src('ui/app.ts')).toContain('settleStageClear(exp);');
  });
});

describe('C.864 자동 진행 종료 조건', () => {
  const base = { defeated: false, bagFull: false, evolve: false, uraharaMet: false };
  it('강제 = 쓰러짐 · 가방 가득 · 진화 조건 (설정과 무관, 앞이 먼저)', () => {
    const off = defaultAutoRunStopOptions();
    expect(autoRunStopReason(base, off)).toBeNull();
    expect(autoRunStopReason({ ...base, defeated: true, bagFull: true }, off)).toBe('defeated');
    expect(autoRunStopReason({ ...base, bagFull: true, evolve: true }, off)).toBe('bag-full');
    expect(autoRunStopReason({ ...base, evolve: true }, off)).toBe('evolve');
  });
  it('우라하라 조우 = 체크했을 때만', () => {
    expect(autoRunStopReason({ ...base, uraharaMet: true }, { urahara: false })).toBeNull();
    expect(autoRunStopReason({ ...base, uraharaMet: true }, { urahara: true })).toBe('urahara');
  });
  it('설정 정리 · 세이브 형식 138 (137 → 138 트랙마다 기본 끔)', () => {
    expect(sanitizeAutoRunStopOptions(undefined)).toEqual({ urahara: false });
    expect(sanitizeAutoRunStopOptions({ urahara: true })).toEqual({ urahara: true });
    expect(SAVE_FORMAT_VERSION).toBeGreaterThanOrEqual(138);
    const s = newSaveData('hollow', 0);
    expect(s.autoRunStop).toEqual({ urahara: false });
    const old = JSON.parse(JSON.stringify(s));
    old.meta.format = 137;
    delete old.autoRunStop;
    for (const t of Object.values(old.tracks ?? {}) as Record<string, unknown>[]) delete t.autoRunStop;
    const m = migrateSave(old)!;
    expect(m.meta.format).toBe(SAVE_FORMAT_VERSION);
    expect(m.autoRunStop).toEqual({ urahara: false });
  });
  it('설정 칸·설정 창에 체크 칩 · 결과 화면 자동 줄', () => {
    const v = src('ui/autoAbsorbView.ts');
    expect(v).toContain("chipGroup('종료 조건', ['urahara']");
    expect(v).toContain('box.append(head, elGroup, stGroup, stop);');
    expect(src('ui/resultView.ts')).toContain("line.append(icon('i-pause', 'sm'), ` 자동 진행 종료 — ${auto.stop ?? ''}`);");
  });
});

describe('C.864 자동 진행 중 창 = 걷기·전투 공용', () => {
  it('걷기·전투 모두 autoRunVeil · 자동 블록 스위치 · 더 어두운 막', () => {
    expect(src('ui/expeditionView.ts')).toContain('const veil = autoRunVeil({');
    expect(src('ui/battleView.ts')).toContain('const veil = autoRunVeil({');
    expect(src('ui/bha/expedition.css')).toContain('background: color-mix(in srgb, var(--bha-backdrop) 82%, transparent);');
    expect(src('ui/app.ts')).toContain('createAutoPilot({ get blocks() { return branchAutoBlocksOn(exp); }, rule })');
  });
});
