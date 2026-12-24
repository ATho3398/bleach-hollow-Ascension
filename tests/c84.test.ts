// C.84 (S-23, GDD 35장 v5.70): 스토리 2장·3장(두 종족), 새 보스 canyon-king(기믹 summon)·forest-lord(기믹 element, 페이즈 3개), 3장 완료 영옥 10 추가, 상점 가격 확정
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readSplit } from './helpers/splitSource';
import { BALANCE } from '../src/config/balance';
import { BOSSES, bossName, getBoss } from '../src/data/bosses';
import { SHOP_PROVISIONAL } from '../src/data/shop';
import { getTrait, traitName } from '../src/data/traits';
import { TITLES, titleName } from '../src/data/titles';
import { createCombat, replayCombat, step, type CombatState } from '../src/engine/combat';
import { bossSetupOf, createExpedition, finishBattle, startBattle, advance, finishRest, chooseRelease, chooseContinue, type ExpeditionState } from '../src/engine/expedition';

const BX = BALANCE.provisional.boss;
const FIDS = ['hollow', 'shinigami'];

function bossCombat(id: string, seed = 5): CombatState {
  const s = createCombat(seed, { enemy: getBoss(id).enemy, boss: bossSetupOf(id) });
  s.player.hp = 1e9;
  s.player.maxHp = 1e9;
  return s;
}

const secs = (s: CombatState, sec: number) => {
  for (let i = 0; i < Math.round(sec / s.params.tickSeconds); i++) step(s);
};

describe('새 보스 2종 (GDD 35장)', () => {
  it('데이터: 두 종족 공유·이름과 보스 특성 이름은 종족별, 체력 150회분, 기믹·페이즈', () => {
    const ck = getBoss('canyon-king');
    const fl = getBoss('forest-lord');
    expect([bossName('canyon-king', 'hollow'), bossName('canyon-king', 'shinigami')]).toEqual(['엠버 스론', '엠버 스론']);
    expect([bossName('forest-lord', 'hollow'), bossName('forest-lord', 'shinigami')]).toEqual(['썬더우드', '썬더우드']);
    expect([traitName(ck.trait, 'hollow'), traitName(ck.trait, 'shinigami')]).toEqual(['엠버 스론의 뿔', '대허의 갑각']);
    expect([traitName(fl.trait, 'hollow'), traitName(fl.trait, 'shinigami')]).toEqual(['썬더우드의 가면', '문지기의 사슬']);
    for (const b of [ck, fl]) {
      expect(b.enemy.hpInAttacks).toBe(150);
      expect(getTrait(b.trait).boss).toBe(true);
      expect(b.provisional).toBe(true);
    }
    expect(ck.gimmick).toBe('summon');
    expect(ck.phases).toEqual([{ belowHpFraction: 0.5, attackSecondsMult: 0.8 }]);
    expect(fl.gimmick).toBe('element');
    expect(fl.phases.map((p) => p.belowHpFraction)).toEqual([0.66, 0.33]);
    expect(fl.phases.map((p) => p.attackSecondsMult)).toEqual([0.9, 0.81]);
    expect(fl.elementShifts).toHaveLength(2);
    expect(BX.summon).toEqual({ everySeconds: 20, hpInAttacks: 6, attackSeconds: 3, attackInAttacks: 0.1 });
    expect(BOSSES.filter((b) => b.gimmick !== 'element').every((b) => b.elementShifts === undefined)).toBe(true);
  });

  it('기믹 summon: 20초마다 졸개 1마리(한 번에 1마리), 내 피해를 먼저 받고, 3초마다 작은 공격', () => {
    const s = bossCombat('canyon-king');
    s.status = 'playing';
    // 내 공격을 막아 보스 체력이 안 움직이는 것만 보기 위해 자동 공격을 멈춘다
    s.player.attackTimer = 1e9;
    secs(s, 19.9);
    expect(s.boss!.minion ?? null).toBeNull();
    secs(s, 0.2);
    const m = s.boss!.minion!;
    expect(m).toBeTruthy();
    const unit = s.params.hpAttackScale * s.params.playerAttackDamage * s.params.growthMultiplier * s.params.hpScale; // C.118 hpScale
    expect(m.maxHp).toBeCloseTo(6 * unit, 6);
    expect(s.boss!.summons).toBe(1);
    // 20초 뒤에도 살아 있으면 두 번째 졸개는 오지 않는다
    s.player.attackTimer = 1e9;
    const hits0 = s.events.filter((e) => e.kind === 'minion-attack').length;
    secs(s, 20);
    expect(s.boss!.summons).toBe(1);
    const hits = s.events.filter((e) => e.kind === 'minion-attack').length - hits0;
    expect(hits).toBeGreaterThanOrEqual(6);
    expect(hits).toBeLessThanOrEqual(7);
    // 졸개가 내 피해를 먼저 받는다: 졸개 체력보다 큰 피해 → 졸개는 쓰러지고 넘친 만큼만 보스에게
    const bossHp = s.enemy.hp;
    const over = s.boss!.minion!.hp + 10;
    s.enemy.dot = { ticks: 1, perTick: over };
    step(s);
    expect(s.boss!.minion).toBeNull();
    expect(s.boss!.minionKills).toBe(1);
    expect(bossHp - s.enemy.hp).toBeCloseTo(10, 6);
    expect(s.events.some((e) => e.kind === 'minion-down')).toBe(true);
  });

  it('기믹 element: 체력 66%·33% 에서 페이즈 2·3, 속성이 elementShifts 대로 바뀌고 상성도 바뀐 속성으로 본다', () => {
    const fl = getBoss('forest-lord');
    const s = bossCombat('forest-lord');
    expect(s.enemy.def.element).toBe(fl.enemy.element);
    s.enemy.dot = { ticks: 1, perTick: s.enemy.maxHp * 0.35 };
    step(s);
    expect(s.boss!.phase).toBe(2);
    expect(s.enemy.def.element).toBe(fl.elementShifts![0]);
    expect(s.boss!.attackMult).toBe(0.9);
    s.enemy.dot = { ticks: 1, perTick: s.enemy.maxHp * 0.34 };
    step(s);
    expect(s.boss!.phase).toBe(3);
    expect(s.enemy.def.element).toBe(fl.elementShifts![1]);
    expect(s.boss!.attackMult).toBe(0.81);
    expect(s.events.filter((e) => e.kind === 'boss-element').map((e) => (e as { element: string }).element)).toEqual(fl.elementShifts);
    // 보스 데이터 자체는 바뀌지 않는다 (다음 전투는 처음 속성)
    expect(getBoss('forest-lord').enemy.element).toBe(fl.enemy.element);
  });

  it('같은 시드·입력이면 같은 결과 (summon·element 도 재현)', () => {
    for (const id of ['canyon-king', 'forest-lord']) {
      const a = createCombat(21, { enemy: getBoss(id).enemy, boss: bossSetupOf(id) });
      for (let i = 0; i < 3000 && a.status === 'playing'; i++) step(a);
      const b = replayCombat(21, { enemy: getBoss(id).enemy, boss: bossSetupOf(id) }, a.inputs);
      expect(b.status).toBe(a.status);
      expect(b.tick).toBe(a.tick);
      expect(b.enemy.hp).toBe(a.enemy.hp);
    }
  });

  it('보스 기믹 엔진은 보스 id·종족으로 분기하지 않는다 (데이터로 고름)', () => {
    const src = readSplit('src/engine/combat/combat.ts');
    for (const bad of ['canyon-king', 'forest-lord', 'sand-maw', "'hollow'", "'shinigami'"]) expect(src).not.toContain(bad);
    const exp = readFileSync('src/engine/expedition/expedition.ts', 'utf8');
    for (const bad of ['canyon-king', 'forest-lord']) expect(exp).not.toContain(bad);
  });
});

describe('상점 가격 확정 (GDD 25-9 v5.70)', () => {
  it('가격표는 확정 구역(BALANCE.shop)으로, 값은 그대로, 임시 표시 없음', () => {
    expect((BALANCE.provisional as Record<string, unknown>).shop).toBeUndefined();
    expect(BALANCE.shop.goldPrices).toEqual({
      'food-scrap': 500, 'food-instant': 500, 'food-driedfish': 500, // C.915 ×25 · C.711: 보급 먹이 전부 상점에서
      'food-snack': 500, // C.591: 상점 먹이 = 건빵만(옛 food-scrap 12·food-basic 35·food-hearty 60) · C.510: 특식 tonic 100·feast 140 삭제 — 특식은 상점에서 안 판다(사용자 2026-11-20)
      calm: 4000, wake: 3000, 'training-ticket': 5000, 'rare-tile': 150000, // C.915 ×25 · 희귀 타일 꾸러미 15만 // C.648: reroll 120 삭제(다시 뽑기권)
    });
    expect(BALANCE.shop.deckSlotPrices).toEqual([10000, 20000]); // C.915 ×25
    expect(BALANCE.shop.skinPrice).toBe(30);
    expect(SHOP_PROVISIONAL).toBe(false);
  });
});
