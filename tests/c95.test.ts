// C.95 QA 2차 후속 (GDD 42장): 스토리 흡수 목표 화의 흡수 화면 · 테스트 모드 기본 특성 · 컨디션 바퀴당 하한 · 넘친 먹이 → 골드
import { isBasicBlockTrait, slotKind } from '../src/engine/absorb';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getTrait } from '../src/data/traits';
import { FORM_TABLE } from '../src/data/evolution';
import { advance, chooseAbsorb, conditionFloor, createExpedition, finishBattle, startBattle, type ExpeditionState } from '../src/engine/expedition';
import { newFoodStock, settleFood } from '../src/engine/food';
import { expeditionEndVitals } from '../src/engine/nest';
import { fillDefaultTraits, newTestSave } from '../src/engine/testMode';
import { newSaveData, sanitizeDeck } from '../src/game';
import { getFaction } from '../src/data/factions';

const PX = BALANCE.provisional.expedition;
const SKILL = { id: 't-fire-a', element: 'fire', category: 'physical', role: 'attack', powerInAttacks: 1, chainBonus: null, powerMultiplier: 1 } as const;

function mk(fid: string, _story: null, over: { condition?: number } = {}): ExpeditionState {
  const save = newSaveData(fid, 1);
  return createExpedition({
    factionId: fid, seed: 7, hunger: 20, condition: over.condition ?? 80, deck: sanitizeDeck(save.tiles, fid), build: save.build, evolution: save.evolution,
  });
}

/** 다음 칸에서 싸우고(적 등급을 바꿔서) 흡수 조건 없이 이긴다 — 장착 skill 이 있는 전투(첫 흡수 보장 없음) */
function winPlain(exp: ExpeditionState, cls: 'normal' | 'elite'): void {
  exp.wildCells = [exp.pos + 1];
  for (let i = 0; i < 50 && exp.phase === 'moving'; i++) advance(exp);
  expect(exp.phase).toBe('battle');
  exp.pending!.enemy = { ...exp.pending!.enemy, class: cls };
  const b = startBattle(exp);
  b.enemy.hp = 0;
  b.status = 'won';
  b.finisher = { kind: 'basic-attack', traitId: null, element: null };
  b.weakChain3Count = 0;
  b.params = { ...b.params, skills: [SKILL as never] };
  finishBattle(exp, b);
}

describe('C.95 ① 이기면 언제나 흡수 화면 (C.125 71장 — 옛 스토리 흡수 목표 화는 C.734 삭제)', () => {
  it('일반·강적 모두 흡수 화면', () => {
    const a = mk('hollow', null);
    winPlain(a, 'normal');
    expect(a.phase).toBe('absorb');
    const c = mk('hollow', null);
    winPlain(c, 'elite');
    expect(c.phase).toBe('absorb');
  });
});

describe('C.95 ② 테스트 모드 기본 특성 (GDD 42장 2번)', () => {
  for (const fid of ['hollow', 'shinigami']) {
    it(`${fid}: 전체 해금 새 세이브는 칸을 공격 특성으로 채운다 (C.136: 막기·회복 속성 특성 삭제 — GDD 84장 7번)`, () => {
      const save = newTestSave(fid, 1);
      // C.184 (GDD 111장 1): 노멀 몸이면 기본 블록이 그 역할이라 노멀 그대로 — 불 몸으로 채운다
      expect(save.build.slots.slice(1).every((x) => x === null || isBasicBlockTrait(x))).toBe(true); // C.798: 1번 칸 = 노멀 메인 블록 잠금
      expect(save.build.slots[0]).toBe(save.build.main);
      const fire = FORM_TABLE.find((f) => f.elements?.[0] === 'fire')!;
      save.evolution.formId = fire.id;
      fillDefaultTraits(save);
      const roles = save.build.slots.filter((x): x is string => x !== null).map((id) => getTrait(id).role);
      expect(save.build.slots.every((x, i) => (slotKind(save.build, i) === 'locked') === (x === null))).toBe(true); // 착용 불가 칸만 빈다 (GDD 8-3)
      expect(roles.every((r) => r === 'attack')).toBe(true);
      for (const id of save.build.slots) if (id && id !== save.build.main) expect(save.build.owned).toContain(id);
    });
  }
  it('이미 장착한 특성이 있으면 건드리지 않는다', () => {
    const save = newSaveData('hollow', 1);
    save.build.slots[0] = 't-water-a';
    expect(fillDefaultTraits(save)).toBe(0);
    expect(save.build.slots).toEqual(['t-water-a', 't-normal-b', 't-normal-c']);
  });
});

describe('C.95 ③ 컨디션 바퀴당 감소 하한 (GDD 42장 3번)', () => {
  it('하한 = 출발 − 25 × 바퀴, 전투 감소가 그 아래로 안 간다', () => {
    const exp = mk('hollow', null, { condition: 74 });
    expect(conditionFloor(exp)).toBe(74 - PX.conditionLossPerLapMax);
    exp.condition = 50;
    winPlain(exp, 'normal');
    expect(exp.condition).toBe(74 - PX.conditionLossPerLapMax);
  });
  it('QA 사례: 74 로 나가 2바퀴, 폭주(−30)해도 74 − 50 = 24 아래로 안 간다 (전에는 5)', () => {
    const exp = mk('hollow', null, { condition: 74 });
    exp.lap = 2;
    exp.condition = 35;
    exp.breakthrough = { lap: 2, cell: 3 };
    exp.phase = 'ended';
    exp.outcome = 'returned';
    expect(expeditionEndVitals(exp).condition).toBe(24);
  });
  it('옛 중간 저장(출발 값 없음)은 하한 없음', () => {
    const exp = mk('hollow', null, { condition: 74 });
    delete exp.startCondition;
    expect(conditionFloor(exp)).toBe(0);
  });
});

describe('C.95 ④ 넘친 먹이 → 골드 — GDD v6.005 에서 삭제(먹이 보관 상한 없음)', () => {
  it('원정 정산: 상한 없이 다 들어가고 넘침·골드 없음', () => {
    const s = newFoodStock();
    s.snack = 9;
    const r = settleFood(s, ['snack', 'snack', 'basic']);
    expect(r.overflow).toBe(0);
    expect(r.overflowGold).toBeUndefined();
    expect(s.snack).toBe(11);
  });

});
