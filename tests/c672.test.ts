// C.672 (GDD 7-3·14 v6.399, 사용자 2026-12-07 "던파 보면 데미지 증가랑, 추가 데미지가 달라"): 추가 데미지(일반 공격·블록) · 상태 화면 피해 묶음
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readSplit } from './helpers/splitSource';
import { useImmediateHits } from './helpers/hitDelay';
import { BALANCE } from '../src/config/balance';
import { getEnemy } from '../src/data/enemies';
import { BASIC_SKILL_ID, applyInput, createCombat, drainCombatEvents, step, ticksOf, type Block, type CombatEvent, type CombatParams, type CombatState } from '../src/engine/combat';
import { extraDamageOf } from '../src/engine/evolution';
import { newTestSave, setExtraDamage, resetStats } from '../src/engine/testMode';
import { SAVE_FORMAT_VERSION, SAVE_MIGRATIONS } from '../src/game';
import { statusHitStats } from '../src/home';
import { uiSource } from './helpers/uiSource';

useImmediateHits();
const read = (p: string) => readFileSync(p, 'utf8');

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
let uid = 90000;
const blk = (): Block => ({ uid: uid++, kind: 'skill', traitId: BASIC_SKILL_ID, family: 'family-a' });

describe('추가 데미지 = 1타마다 그 피해 × n% 가 따로 한 번 더', () => {
  it('기본값 0 (balance) — 추가 데미지 사건이 없다', () => {
    expect(BALANCE.provisional.combat.extraDamage).toEqual({ basic: 0, block: 0 });
    const s = quiet();
    s.player.attackTimer = 1;
    const ev = run(s, 0.5);
    expect(ev.some((e) => e.kind === 'player-attack')).toBe(true);
    expect(ev.some((e) => e.kind === 'extra-hit')).toBe(false);
  });
  it('일반 공격 30% → 그 타 피해 × 0.3 이 별도 사건 extra-hit(basic) + 적 체력이 그만큼 더 깎인다', () => {
    const s = quiet({ extraDamage: { basic: 0.3, block: 0 } });
    s.player.attackTimer = 1;
    const hp0 = s.enemy.hp;
    const ev = run(s, 0.05);
    const atk = ev.find((e) => e.kind === 'player-attack') as { damage: number };
    const x = ev.find((e) => e.kind === 'extra-hit') as { damage: number; basic: boolean };
    expect(x).toBeDefined();
    expect(x.basic).toBe(true);
    expect(x.damage).toBeCloseTo(atk.damage * 0.3);
    expect(hp0 - s.enemy.hp).toBeCloseTo(atk.damage * 1.3);
    expect(s.extraDealt).toBeCloseTo(atk.damage * 0.3);
  });
  it('블록 20% → 블록 피해 × 0.2 (일반 공격 값은 블록에 안 붙음)', () => {
    const s = quiet({ extraDamage: { basic: 0.5, block: 0.2 }, trayCapacity: 8 });
    s.tray.push(blk());
    applyInput(s, { type: 'use', cell: s.tray.length - 1 });
    const ev = [...drainCombatEvents(s), ...run(s, 2)];
    const block = ev.find((e) => e.kind === 'block') as { damage: number };
    const xs = ev.filter((e) => e.kind === 'extra-hit') as { damage: number; basic: boolean }[];
    expect(xs).toHaveLength(1);
    expect(xs[0]!.basic).toBe(false);
    expect(xs[0]!.damage).toBeCloseTo(block.damage * 0.2);
  });
  it('치명 피해 포함 최종 피해 기준 · 추가 데미지는 다시 맞힌 뒤 효과를 부르지 않는다(onHit 없음)', () => {
    const s = quiet({ extraDamage: { basic: 1, block: 0 }, critChance: 1, critChanceMax: 1 });
    s.player.attackTimer = 1;
    const ev = run(s, 0.05);
    const atk = ev.find((e) => e.kind === 'player-attack') as { damage: number; crit: boolean };
    const x = ev.find((e) => e.kind === 'extra-hit') as { damage: number };
    expect(atk.crit).toBe(true);
    expect(x.damage).toBeCloseTo(atk.damage);
    const src = readSplit('src/engine/combat/combat.ts');
    const body = src.slice(src.indexOf('function extraHit('), src.indexOf('function extraHit(') + 600);
    expect(body).not.toContain('onHit(');
    expect(body).not.toContain('strike(');
  });
});

describe('테스트 입력 · 세이브', () => {
  it('setExtraDamage % → extraDamageOf 비율, 0 이면 지움, [진화체 기본값으로]도 지움', () => {
    const s = newTestSave('hollow', 0);
    expect(extraDamageOf(s.evolution)).toEqual({ basic: 0, block: 0 });
    expect(setExtraDamage(s, { basic: 30, block: 20 })).toEqual({ basic: 0.3, block: 0.2 });
    expect(s.evolution.testExtraDamage).toEqual({ basic: 30, block: 20 });
    expect(statusHitStats(s).basic.extra).toBeCloseTo(0.3);
    expect(statusHitStats(s).block.extra).toBeCloseTo(0.2);
    setExtraDamage(s, { basic: 0, block: 0 });
    expect(s.evolution.testExtraDamage).toBeUndefined();
    setExtraDamage(s, { basic: 9999 });
    expect(s.evolution.testExtraDamage).toEqual({ basic: 500 });
    resetStats(s);
    expect(s.evolution.testExtraDamage).toBeUndefined();
  });
  it('형식 117 · 116 → 117 구조 보정 없음', () => {
    expect(SAVE_FORMAT_VERSION).toBe(147) // C.919 형식 142 (옛 141) // C.915 형식 141; // C.820 형식 135 (옛 134) // C.798 형식 134 (옛 133) // C.792 형式 132 (옛 131) // C.777 형식 131 (옛 130) // C.767 형식 130 (옛 129) // C.755 형식 129 (옛 128) // C.751 형식 128 (옛 127) // C.748 형식 127 (옛 126) // C.738 형식 126 (옛 125) // C.732 형식 124 (옛 123) // C.731 형식 123 (옛 122) // 코딩 F 형식 122 (옛 121) // C.702 형식 121 (옛 120) // C.680 형식 118 (옛 117)
    expect(typeof SAVE_MIGRATIONS[116]).toBe('function');
  });
});

describe('상태 화면 피해 묶음 (GDD 14 v6.399)', () => {
  it('장비 없는 새 몸 = 증가 데미지 +0% · 추가 데미지 0 · 치명 피해 ×1.5', () => {
    const s = newTestSave('shinigami', 0);
    const h = statusHitStats(s);
    expect(h.basic.inc).toBeCloseTo(0);
    expect(h.block.inc).toBeCloseTo(0);
    expect(h.basic.critMul).toBeCloseTo(BALANCE.provisional.combat.critMultiplier);
  });
  it('속성 피해 한 줄(내 속성) + [일반 공격 | 블록] 5줄씩, 속성 8칸 줄 나열 없음', () => {
    const lcd = uiSource('lcdScreens');
    expect(lcd).toContain("h('span', 'bha-statrow__name', '속성 피해')");
    expect(lcd).not.toContain('elementDamageRows(');
    for (const n of ["'증가 데미지'", "'추가 데미지'", "'치명타 확률'", "'치명타 데미지'"]) expect(lcd).toContain(n);
    expect(read('src/ui/bha/screens-lcd.css')).toContain('.bha-care__grouphead');
  });
});
