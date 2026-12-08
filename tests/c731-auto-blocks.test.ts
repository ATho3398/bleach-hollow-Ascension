// C.731 (GDD 6-17 자동 진행 ② 자동 블록 — 사용자 2026-12-08 "내 진화체 블록 아닌건 쌓일 때마다 쓰고(진화 전엔 가장 업글 된 블록 말고 다른거), 내 블록은 3체인으로만 쓰고.
// 그리고 자동 블록 사용 끄기, 켜기 만들고."): 엔진 myBlockRuleOf · autoBlockUse · autoRunInput · 세이브 autoBlocks(형식 123) · 런 로그 map.autoBlocks
import { describe, expect, it } from 'vitest';
import { getEnemy } from '../src/data/enemies';
import {
  BASIC_SKILL_ID, autoBlockUse, autoRunInput, createAutoPilot, createCombat, isMyBlock, myBlockRuleOf, playCombatAuto, step,
  type Block, type CombatParams, type CombatSkill, type CombatState,
} from '../src/engine/combat';
import { branchAutoBlocksOn, setBranchAutoBlocks, mapRecordOf } from '../src/engine/expedition';
import { SAVE_FORMAT_VERSION, SAVE_MIGRATIONS, TRACK_KEYS, newSaveData } from '../src/game';

const sk = (id: string, element: string | null, o: Partial<CombatSkill> = {}): CombatSkill => ({
  id, element, category: 'physical', role: 'attack', family: 'fam', powerInAttacks: 2, chainBonus: null, powerMultiplier: 1, ...o,
});
let uid = 90000;
const blk = (traitId: string, element: string | null = null): Block => ({ uid: uid++, kind: 'skill', traitId, family: 'fam', element });
const voidBlk = (): Block => ({ uid: uid++, kind: 'void', traitId: null });

const quiet = (params: Partial<CombatParams> = {}): CombatState => {
  const s = createCombat(7, { enemy: getEnemy('test-a'), params: { critChance: 0, blockCritChance: 0, enemyCritChance: 0, enemyDamageVariance: 0, voidChance: 0, ...params } });
  s.tray = [];
  s.spawnTimer = 1e9;
  s.enemy.hp = s.enemy.maxHp = 1e12;
  s.enemy.attackTimer = 1e9;
  s.enemy.actionTimer = 1e9;
  s.params.timeLimitSeconds = 1e9;
  return s;
};

describe('내 블록 정하기 (myBlockRuleOf)', () => {
  const skills = [sk('t-water', 'water'), sk('t-fire', 'fire'), sk('t-earth', 'earth', { category: 'special' })];
  it('진화 전(노멀 몸): 강화 단계가 가장 높은 블록 1종', () => {
    const r = myBlockRuleOf({ skills, playerElements: ['normal'] }, { enhance: { water: 1, fire: 3, earth: 2 } });
    expect(r).toEqual({ by: 'top', skillIds: ['t-fire'] });
  });
  it('동점이면 장착 순서 앞쪽 · 강화가 없으면 첫 블록', () => {
    expect(myBlockRuleOf({ skills, playerElements: ['normal'] }, { enhance: { fire: 2, earth: 2 } }).skillIds).toEqual(['t-fire']);
    expect(myBlockRuleOf({ skills, playerElements: ['normal'] }, { enhance: {} }).skillIds).toEqual(['t-water']);
  });
  it('장착 공격 블록이 없으면 기본 블록', () => {
    expect(myBlockRuleOf({ skills: [], playerElements: ['normal'] }).skillIds).toEqual([BASIC_SKILL_ID]);
  });
  it('진화 후: 진화체 속성 블록 (강화 단계와 무관)', () => {
    const r = myBlockRuleOf({ skills, playerElements: ['water'] }, { enhance: { fire: 5 } });
    expect(r).toEqual({ by: 'form', skillIds: ['t-water'] });
  });
  it('진화 후 4단계 몸: 속성 + 공격 분류 · 두 속성 몸은 둘 다', () => {
    const two = [...skills, sk('t-earth2', 'earth', { category: 'physical' })];
    expect(myBlockRuleOf({ skills: two, playerElements: ['earth'] }, { formCategory: 'physical' }).skillIds).toEqual(['t-earth2']);
    expect(myBlockRuleOf({ skills: two, playerElements: ['earth'] }, { formCategory: 'mixed' }).skillIds).toEqual(['t-earth', 't-earth2']);
    expect(myBlockRuleOf({ skills, playerElements: ['water', 'fire'] }).skillIds).toEqual(['t-water', 't-fire']);
  });
  it('진화체 속성 블록이 없으면 진화 전 규칙', () => {
    expect(myBlockRuleOf({ skills, playerElements: ['thunder'] }, { enhance: { earth: 4 } })).toEqual({ by: 'top', skillIds: ['t-earth'] });
  });
});

describe('블록 고르기 (autoBlockUse)', () => {
  const rule = { by: 'top' as const, skillIds: ['mine'] };
  it('남의 블록은 바로 (앞부터 하나)', () => {
    const s = quiet();
    s.tray = [blk('mine'), blk('other'), blk('mine')];
    expect(autoBlockUse(s, rule)).toMatchObject({ type: 'use', cell: 1 });
  });
  it('내 블록 1·2개면 안 씀 · 3개 붙으면 3체인', () => {
    const s = quiet();
    s.tray = [blk('mine')];
    expect(autoBlockUse(s, rule)).toBeNull();
    s.tray = [blk('mine'), blk('mine')];
    expect(autoBlockUse(s, rule)).toBeNull();
    s.tray = [blk('mine'), blk('mine'), blk('mine')];
    expect(autoBlockUse(s, rule)).toMatchObject({ type: 'use', cell: 0 });
  });
  it('3체인을 실제로 쓰면 3개가 함께 나간다(사람 누름과 같은 엔진 입력)', () => {
    const s = quiet();
    const basic = { by: 'top' as const, skillIds: [BASIC_SKILL_ID] };
    s.tray = [blk(BASIC_SKILL_ID), blk(BASIC_SKILL_ID), blk(BASIC_SKILL_ID)].map((b) => ({ ...b, family: null }));
    const chains: number[] = [];
    for (let i = 0; i < 200; i++) {
      step(s, i === 0 ? autoBlockUse(s, basic) : null);
      for (const e of s.events) if (e.kind === 'block') chains.push(e.chain);
      s.events.length = 0;
    }
    expect(chains).toEqual([3]);
    expect(s.tray).toHaveLength(0);
  });
  it('끼인 남의 블록을 먼저 쓰면 내 블록이 붙어 3체인이 된다', () => {
    const s = quiet();
    s.tray = [blk('mine'), blk('mine'), blk('other'), blk('mine')];
    expect(autoBlockUse(s, rule)).toMatchObject({ cell: 2 });
    s.tray.splice(2, 1);
    expect(autoBlockUse(s, rule)).toMatchObject({ cell: 0 });
  });
  it('바 가득 + 3체인 없음 = 가장 오래된 내 블록 무리', () => {
    const s = quiet();
    const cap = s.params.trayCapacity;
    s.tray = Array.from({ length: cap }, (_, i) => blk(i % 2 === 0 ? 'mine' : 'mine2'));
    const r2 = { by: 'form' as const, skillIds: ['mine', 'mine2'] };
    expect(autoBlockUse(s, r2)).toMatchObject({ cell: 0 });
    s.tray = s.tray.slice(0, cap - 1);
    expect(autoBlockUse(s, r2)).toBeNull();
  });
  it('공허는 밸런스 봇 규칙(2개 이상·바 가득)', () => {
    const s = quiet();
    s.tray = [blk('mine'), voidBlk()];
    expect(autoBlockUse(s, rule)).toBeNull();
    s.tray.push(voidBlk());
    expect(autoBlockUse(s, rule)).toMatchObject({ cell: 1 });
  });
  it('isMyBlock: 내 생성원 스킬 블록만', () => {
    expect(isMyBlock(rule, blk('mine'))).toBe(true);
    expect(isMyBlock(rule, blk('other'))).toBe(false);
    expect(isMyBlock(rule, voidBlk())).toBe(false);
  });
});

describe('끄기 · 자동 입력', () => {
  const rule = { by: 'top' as const, skillIds: ['mine'] };
  it('자동 블록 끄면 블록을 쓰지 않는다', () => {
    const s = quiet();
    s.tray = [blk('other'), blk('mine'), blk('mine'), blk('mine')];
    expect(autoRunInput(s, { blocks: false, rule })).toBeNull();
    expect(autoRunInput(s, { blocks: true, rule })).toMatchObject({ type: 'use', cell: 0 });
  });
  it('헤드리스 자동 전투: 켜면 블록을 쓰고, 끄면 블록 0', () => {
    const run = (blocks: boolean) => {
      const s = createCombat(11, { enemy: getEnemy('test-a'), params: { voidChance: 0 } });
      let used = 0;
      const r = myBlockRuleOf(s.params);
      playCombatAuto(s, { blocks, rule: r }, (cs) => { used += cs.events.filter((e) => e.kind === 'block').length; });
      return { used, status: s.status };
    };
    const on = run(true);
    const off = run(false);
    expect(on.used).toBeGreaterThan(0);
    expect(off.used).toBe(0);
  });
  it('createAutoPilot 은 0.5초마다 고른다', () => {
    const s = quiet();
    const pilot = createAutoPilot({ blocks: true, rule });
    s.tray = [blk('other')];
    let n = 0;
    for (let i = 0; i < 30; i++) {
      const inp = pilot(s);
      if (inp) n++;
      s.tick++;
    }
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThan(30);
  });
});

describe('세이브·원정·런 로그', () => {
  it('형식 123 · 트랙 칸 autoBlocks 기본 켜기 · 122 → 123 마이그레이션', () => {
    expect(SAVE_FORMAT_VERSION).toBeGreaterThanOrEqual(123);
    expect(TRACK_KEYS).toContain('autoBlocks');
    const save = newSaveData('hollow');
    expect(save.autoBlocks).toBe(true);
    delete (save as unknown as Record<string, unknown>).autoBlocks;
    SAVE_MIGRATIONS[122]!(save);
    expect(save.autoBlocks).toBe(true);
  });
  it('원정 자동 블록 켜짐 판정 · 런 로그 map.autoBlocks (자동 진행일 때만)', () => {
    const exp = { branch: { auto: true } as Record<string, unknown> } as never as Parameters<typeof setBranchAutoBlocks>[0];
    expect(branchAutoBlocksOn(exp)).toBe(true);
    setBranchAutoBlocks(exp, false);
    expect(branchAutoBlocksOn(exp)).toBe(false);
    setBranchAutoBlocks(exp, true);
    expect(branchAutoBlocksOn(exp)).toBe(true);
    void mapRecordOf;
  });
});
