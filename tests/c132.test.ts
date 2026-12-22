// C.132 (S-23, GDD 78·80·81장): 시작 외형 스탯 편향 삭제 · 슬롯 하나마다 기본 블록 몫 ×0.75 · 원정 도중 [귀환하기]
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readSplit } from './helpers/splitSource';
import { BALANCE } from '../src/config/balance';
import { getEnemy } from '../src/data/enemies';
import { FACTIONS } from '../src/data/factions';
import { buildCombatParams, gainTrait, newBuild } from '../src/engine/absorb';
import { basicShareOf, createCombat, spawnRatesOf, type CombatParams } from '../src/engine/combat';
import { currentStats } from '../src/engine/evolution';
import { abortExpedition, advance, canAbort, createExpedition, summarize, type ExpeditionState } from '../src/engine/expedition';
import { applyStartLook, migrateSave, newSaveData, recordExpedition } from '../src/game';
import { snapshotOf } from '../src/engine/titles/evaluate';
import { uiSource } from './helpers/uiSource';

// C.850: 호로는 종족 설정 startSkin(보라 호로)으로 시작 — 옛 추첨(startLooks)은 startSkin 없는 종족 규칙으로 계속 검사
// C.884: 옛 4종은 없앤 외형 — 추첨 규칙은 입을 수 있는 시작 전용 스킨 4개를 넣은 가상 설정으로
const hollow = { ...FACTIONS.find((f) => f.id === 'hollow')!, startSkin: null, startLooks: ['hollownormal', 'hollowwater', 'hollowfire', 'hollowearth'] };

describe('78장 시작 외형 = 그림만, 능력치 편향 없음', () => {
  it('호로 시작 외형 5종 모두 능력치가 같다 (기본 외형·편향 없는 새 세이브와 같음)', () => {
    const plain = currentStats(newSaveData('hollow', 1000).evolution, 'hollow');
    const looks = new Set<string | null>();
    for (const r of [0, 0.25, 0.45, 0.65, 0.9]) {
      const s = newSaveData('hollow', 1000);
      looks.add(applyStartLook(s, hollow, r));
      expect(currentStats(s.evolution, 'hollow')).toEqual(plain);
      expect('bias' in s.evolution).toBe(false);
    }
    expect(looks.size).toBe(5); // 그림은 그대로 5종
  });
  it('종족 설정·balance 에 편향 표가 없다', () => {
    for (const f of FACTIONS) expect('startLookBias' in f).toBe(false);
    expect('startBias' in BALANCE.provisional.stats).toBe(false);
  });
  it('옛 세이브(C.108~C.131)의 bias 는 형식 그대로 불러올 때 버린다', () => {
    const old = JSON.parse(JSON.stringify(newSaveData('hollow', 0)));
    old.evolution.bias = { hp: -2, atk: -2, int: -2, def: -2, spr: -2, aspd: 10 };
    const m = migrateSave(old)!;
    expect(m).not.toBeNull();
    expect('bias' in m.evolution).toBe(false);
    expect(currentStats(m.evolution, 'hollow')).toEqual(currentStats(newSaveData('hollow', 0).evolution, 'hollow'));
  });
  it('상태 화면에 "시작 외형 편향" 문구가 없다', () => {
    expect(uiSource('lcdScreens')).not.toContain('시작 외형 편향');
  });
});

// C.133 (GDD 80장 v5.166 수정): 0.75^칸(75·56·42%)은 옛 몫보다 올라 "줄여"와 반대 → 옛 몫 60·45·35% × 0.75^칸 = 45·25·15%
describe('80장 기본 블록 몫 — 옛 몫 × 0.75^칸 (v5.166)', () => {
  const IDS = ['t-poison-c', 't-earth-a', 't-thunder-b']; // C.136: 막기·회복 속성 특성 삭제
  const paramsOf = (n: number): CombatParams => {
    const b = newBuild();
    for (const id of IDS.slice(0, n)) gainTrait(b, id);
    return createCombat(1, { enemy: getEnemy('test-a'), params: buildCombatParams(b, 'hollow') }).params;
  };
  it('0칸 100% · 1칸 45% · 2칸 25% · 3칸 15% (초당 생성 기대치)', () => {
    const want = [1, 0.45, 0.25, 0.15];
    for (let n = 0; n <= 3; n++) {
      const p = paramsOf(n);
      expect(p.skills).toHaveLength(n);
      expect(basicShareOf(p)).toBeCloseTo(want[n]!);
      expect(1 - spawnRatesOf(p).absorbedShare).toBeCloseTo(want[n]!, 2);
    }
  });
  it('줄어든 몫은 장착 특성 블록 쪽으로 (특성 몫 = 1 − 기본 몫)', () => {
    for (let n = 1; n <= 3; n++) expect(spawnRatesOf(paramsOf(n)).absorbedShare).toBeCloseTo(1 - [1, 0.45, 0.25, 0.15][n]!, 2);
  });
  it('체인 보상 수치는 그대로 (66장)', () => {
    expect(BALANCE.provisional.combat.basicBlockChainBonus).toBeDefined();
    expect(readSplit('src/config/balance.ts')).toContain('basicShareBySlots: [1, 0.45, 0.25, 0.15]');
  });
});

describe('81장 원정 도중 [귀환하기]', () => {
  const mk = (opt: { tutorial?: boolean; difficulty?: number } = {}): ExpeditionState =>
    createExpedition({ factionId: 'hollow', seed: 7, hunger: 10, condition: 100, deck: [], difficulty: opt.difficulty ?? 1, groundId: 'forest', tutorial: opt.tutorial });
  it('걷기·휴식 중만 가능, 전투·둥지 칸은 안 됨 · 튜토리얼은 [포기]로 가능(C.862)', () => {
    const e = mk();
    expect(e.phase).toBe('moving');
    expect(canAbort(e)).toBe(true);
    e.phase = 'rest';
    expect(canAbort(e)).toBe(true);
    for (const ph of ['battle', 'nest-choice', 'event', 'ended'] as const) {
      e.phase = ph;
      expect(canAbort(e)).toBe(false);
      // C.172: 전투 중 귀환은 전투 일시정지 [귀환] 쪽(canAbortBattle)에서만 된다
      if (ph !== 'battle') expect(() => abortExpedition(e)).toThrow();
    }
    expect(canAbort(mk({ tutorial: true }))).toBe(true); // [포기] (C.862)
  });
  it('모은 것은 지키고 이번 바퀴 완주 보상은 없다, 런 로그 종료 사유 abort', () => {
    const e = mk();
    e.slots = e.slots.map(() => null);
    e.wildCells = [];
    for (let i = 0; i < 3; i++) advance(e);
    e.goldLoot.push({ amount: 30, lap: e.lap });
    e.foodLoot.push({ food: 'snack', lap: e.lap });
    e.acquired.push({ tileId: 'rest', lap: e.lap } as ExpeditionState['acquired'][number]);
    abortExpedition(e);
    expect(e.phase).toBe('ended');
    expect(e.outcome).toBe('returned');
    expect(e.endReason).toBe('abort');
    const sum = summarize(e);
    expect(sum.keptGold).toBe(30);
    expect(sum.keptFood).toContain('snack');
    expect(sum.lost).toEqual([]);
    expect(sum.laps).toBe(0); // 바퀴를 마치지 않았다 → 완주 보상 타일 없음
    const s = newSaveData('hollow', 10);
    s.difficulty.streak = { star: 1, count: 4 };
    const runs = s.runLog.runs.length;
    recordExpedition(s, e);
    expect(s.runLog.runs).toHaveLength(runs + 1);
    expect(s.runLog.runs.at(-1)!.endReason).toBe('abort');
    expect(s.difficulty.streak).toEqual({ star: 1, count: 0 }); // 연속 클리어 끊김
    expect(snapshotOf(s.runLog, s as never).returned).toBe(0); // 칭호 '귀환' 수에 안 셈
  });
  it('화면: 기존 bha- 버튼·확인창 문구, 걷기 화면에서 canAbort 로 숨김', () => {
    const src = uiSource('expeditionView');
    expect(src).toContain("label: '귀환하기'");
    expect(src).toContain("title: '지금 귀환'");
    expect(src).toContain("exp.raid ? RAID_RETURN_TEXT : '이번 바퀴 완주 보상은 없습니다'");
    expect(src).toContain('    syncAbortBtn();'); expect(src).toContain("abortBtn.classList.toggle('is-vacant', !ok);"); // C.744: canAbort + 바퀴 끝·휴식 귀환/계속 창
    expect(uiSource('app')).toContain("exp.endReason === 'abort'");
  });
});
