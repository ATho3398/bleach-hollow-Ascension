// C.679 (GDD 8-1·11-4·12-3·12-4 v6.406, 사용자 2026-12-07 "환생 한5~6회까진 노력치 상한 올리고 … 붕옥데미지로 넣어 … 총 150%"):
// 환생 노력치 상한 · 붕옥 데미지 · 초월자 보너스 999 위로
import { describe, expect, it } from 'vitest';
import { useImmediateHits } from './helpers/hitDelay';
import { BALANCE } from '../src/config/balance';
import { getEnemy } from '../src/data/enemies';
import { createCombat, drainCombatEvents, step, ticksOf, type CombatEvent, type CombatParams, type CombatState } from '../src/engine/combat';
import { applyEvolutionToParams, currentStats, evCaps, evCapsOf, lastTierEvCapTotal, STAT_MAX } from '../src/engine/evolution';
import { hogyokuDamageOf } from '../src/engine/transcend';
import { hogyokuDamageOfSave, migrateSave, newSaveData, SAVE_FORMAT_VERSION } from '../src/game';
import { statusHitStats } from '../src/home';
import { rebirthCapText } from '../src/ui/rebirthView';

useImmediateHits();

const quiet = (params: Partial<CombatParams> = {}): CombatState => {
  const s = createCombat(1, { enemy: getEnemy('test-a'), params: { timeLimitSeconds: 1e9, voidChance: 0, critChance: 0, blockCritChance: 0, enemyCritChance: 0, enemyDamageVariance: 0, ...params } });
  s.spawnTimer = 1e9;
  s.player.attackTimer = 1e9;
  s.player.hp = s.player.maxHp = 1e9;
  s.enemy.hp = s.enemy.maxHp = 1e9;
  s.enemy.attackTimer = 1e9;
  return s;
};
const run = (s: CombatState, seconds: number): CombatEvent[] => {
  const ev: CombatEvent[] = [];
  for (let i = 0, n = ticksOf(s.params, seconds); i < n; i++) { step(s); ev.push(...drainCombatEvents(s)); }
  return ev;
};

describe('환생 노력치 상한 (8-1·11-4)', () => {
  it('4단계 총 상한 = 3200 + 환생 상한 몫 합 (C.870 — 몫은 능력치별·이번 생 노력치 비례)', () => {
    expect([0, 340, 1700].map((n) => evCaps(3, undefined, n).total)).toEqual([3200, 3540, 4900]);
    expect([0, 340, 1700].map(lastTierEvCapTotal)).toEqual([3200, 3540, 4900]);
  });
  it('1~3단계 상한은 환생과 무관', () => {
    for (const t of [0, 1, 2]) expect(evCaps(t, undefined, 5).total).toBe(evCaps(t).total);
  });
  it('옛 세이브(evCapBonus 칸 없음): 횟수 × 340 을 똑같이 나눠 이어 쓰고, 거울(evolution.evCapBonus)을 맞춘다', () => {
    const s = newSaveData('hollow', 1);
    s.evolution.tierIndex = 3;
    s.rebirth.count = 4;
    delete (s.rebirth as { evCapBonus?: unknown }).evCapBonus;
    delete s.evolution.evCapBonus;
    const m = migrateSave(JSON.parse(JSON.stringify(s)))!;
    expect(m.meta.format).toBe(SAVE_FORMAT_VERSION);
    expect(m.evolution.evCapBonus).toBe(340 * 4);
    expect(evCapsOf(m.evolution).total).toBe(3200 + 340 * 4);
  });
  it('환생 확인 창 한 줄: 2회 → 3회 = 3880 → 4220, 5회부터 최대', () => {
    expect(rebirthCapText(2, 680, 340)).toBe('노력치 상한 3880 → 4220');
    expect(rebirthCapText(2, 680, 100)).toBe('노력치 상한 3880 → 3980');
    expect(rebirthCapText(5, 1700, 0)).toBe('노력치 상한 최대 (4900)');
  });
});

describe('붕옥 데미지 (12-3) — 내 피해 증가(곱), 강마다 +1%', () => {
  it('0/25/50강(세 트랙) = +0% / +75% / +150%, trackMax 위는 자른다', () => {
    expect(hogyokuDamageOf({ soul: 0, shard: 0, essence: 0 })).toBe(0);
    expect(hogyokuDamageOf({ soul: 25, shard: 25, essence: 25 })).toBeCloseTo(0.75);
    expect(hogyokuDamageOf({ soul: 50, shard: 50, essence: 50 })).toBeCloseTo(1.5);
    expect(hogyokuDamageOf({ soul: 99, shard: 0, essence: 0 })).toBeCloseTo(0.5);
  });
  it('전투: 기본 피해 기준 덧셈 — 붕옥 몫은 치명·증가 데미지에 안 곱해진다, 숫자 하나(별도 사건 없음)', () => {
    const hit = (params: Partial<CombatParams>): { damage: number; ev: CombatEvent[] } => {
      const s = quiet(params);
      s.player.attackTimer = 1;
      const ev = run(s, 0.05);
      return { damage: (ev.find((e) => e.kind === 'player-attack') as { damage: number }).damage, ev };
    };
    const plain = hit({});
    const hg = hit({ hogyokuDamage: 1.5 });
    expect(hg.damage).toBeCloseTo(plain.damage * 2.5); // 버프 없는 몸 = 1차 피해 그대로 × 150%
    expect(hg.ev.some((e) => e.kind === 'extra-hit')).toBe(false);
    // 증가 데미지(무기 칼날 %)·치명은 붕옥 몫에 안 곱해진다
    const inc = hit({ attackPowerMultiplier: 2 });
    const incHg = hit({ attackPowerMultiplier: 2, hogyokuDamage: 1.5 });
    expect(incHg.damage - inc.damage).toBeCloseTo(hg.damage - plain.damage);
    const crit = hit({ critChance: 1, critChanceMax: 1 });
    const critHg = hit({ critChance: 1, critChanceMax: 1, hogyokuDamage: 1.5 });
    expect(crit.damage).toBeGreaterThan(plain.damage);
    expect(critHg.damage - crit.damage).toBeCloseTo(hg.damage - plain.damage);
  });
  it('옛 세이브: 트랙 강 수 그대로, 능력치 % 는 사라지고 붕옥 데미지로', () => {
    const s = newSaveData('hollow', 1);
    s.hogyoku.tabOpen = true;
    s.hogyoku.tracks = { soul: 30, shard: 20, essence: 10 };
    s.hogyoku.developed = 60;
    const m = migrateSave(JSON.parse(JSON.stringify(s)))!;
    expect(m.hogyoku.tracks).toEqual({ soul: 30, shard: 20, essence: 10 });
    expect(hogyokuDamageOfSave(m)).toBeCloseTo(0.6);
    const p: Partial<CombatParams> = {};
    applyEvolutionToParams(p, m.evolution, 'hollow', 0, false, hogyokuDamageOfSave(m));
    expect(p.playerStats).toEqual(currentStats(m.evolution, 'hollow')); // 붕옥 % 없음
    expect(p.hogyokuDamage).toBeCloseTo(0.6);
    const hs = statusHitStats(m);
    expect(hs.basic.hogyoku).toBeCloseTo(0.6);
    expect(hs.block.hogyoku).toBeCloseTo(0.6);
  });
  it('balance: perStepBonus 삭제 · damagePerStep 0.01', () => {
    expect('perStepBonus' in BALANCE.provisional.hogyoku).toBe(false);
    expect(BALANCE.provisional.hogyoku.damagePerStep).toBe(0.01);
  });
});

describe('초월자 보유 보너스 999 위로 (12-4)', () => {
  it('999 에서 멈춘 뒤 곱한다', () => {
    const s = newSaveData('hollow', 1);
    s.evolution.customStats = true;
    s.evolution.ev.atk = 5000;
    expect(currentStats(s.evolution, 'hollow').atk).toBe(STAT_MAX);
    expect(currentStats(s.evolution, 'hollow', 0.04).atk).toBe(Math.round(STAT_MAX * 1.04));
  });
});
