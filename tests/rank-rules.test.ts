// 번호 쟁탈전·진급 시험 상대 규칙 (GDD 11-2, U-08 안 C — 사용자 2026-12-22)
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { BALANCE } from '../src/config/balance';
import { RANK_COUNT, RANK_HOLDERS } from '../src/data/ranks';
import { DUEL_RULES, duelRuleOfHolder } from '../src/data/ranks/rules';
import { createCombat, defaultCombatParams, duelAllows, foeExecuteLineOf, parseDuelRule, spawnSecondsNow, step, timeLeftSeconds, withDuelRule, type CombatSetup, type CombatState } from '../src/engine/combat';
import { getFaction } from '../src/data/factions';
import { holderEnemy } from '../src/engine/rank';
import { duelRuleView } from '../src/ui/duelRuleText';
import { uiSource } from './helpers/uiSource';

const holder = (n: number) => RANK_HOLDERS.find((h) => h.rank === n)!;
const rule = (n: number) => duelRuleOfHolder(holder(n).id)!;
/** 죽지도 죽이지도 않는 몸으로 규칙만 본다 */
const setup = (n: number, params: CombatSetup['params'] = {}): CombatSetup => ({ enemy: holderEnemy(holder(n)), params: { playerMaxHp: 1e9, playerAttackDamage: 1e-6, ...params } });
const fight = (n: number, params: CombatSetup['params'] = {}): CombatState => createCombat(7, withDuelRule(setup(n, params), rule(n)));
const run = (s: CombatState, seconds: number): void => { for (let i = 0; i < Math.round(seconds / s.params.tickSeconds); i++) step(s); };

describe('규칙 데이터', () => {
  it('상대 10명에 서로 다른 규칙이 하나씩, 두 종족 이름이 다 있다', () => {
    expect(new Set(RANK_HOLDERS.map((h) => duelRuleOfHolder(h.id)?.id)).size).toBe(RANK_COUNT);
    for (const f of ['hollow', 'shinigami']) {
      const names = DUEL_RULES.map((r) => getFaction(f).duelRuleNames[r.id]);
      expect(names.every((x) => typeof x === 'string' && x.length > 0)).toBe(true);
      expect(new Set(names).size).toBe(RANK_COUNT);
      for (const r of DUEL_RULES) expect(duelRuleView(r, getFaction(f))!.line).toMatch(/니다[.(]|니다\./);
    }
  });
  it('틀린 데이터는 던진다', () => {
    expect(() => parseDuelRule({ id: 'x', kind: 'nope' })).toThrow();
    expect(() => parseDuelRule({ id: 'x', kind: 'time-limit' })).toThrow();
    expect(() => parseDuelRule({ id: 'x', kind: 'element-shift', belowHp: [0.5], elements: [] })).toThrow();
  });
});

describe('번호마다 규칙', () => {
  it('10번: 체력 절반 아래면 공격 간격 ÷ 1.25, 보스로 치지 않고 시간 제한도 그대로', () => {
    const s = fight(10);
    expect(s.boss!.attackMult).toBe(1);
    s.enemy.hp = s.enemy.maxHp * 0.5;
    s.params.playerAttackDamage = 1e-6;
    run(s, 3);
    expect(s.boss!.attackMult).toBeCloseTo(0.8, 9);
    expect(s.boss!.setup.rule).toBe(true);
    expect(s.params.timeLimitSeconds).toBe(defaultCombatParams().timeLimitSeconds);
  });
  it('9번: 20초마다 졸개 1마리', () => {
    const s = fight(9);
    run(s, 19.5);
    expect(s.boss!.summons).toBe(0);
    run(s, 1);
    expect(s.boss!.summons).toBe(1);
    expect(s.boss!.minion).not.toBeNull();
  });
  it('8번: 주기마다 블록 칸 봉인', () => {
    const s = fight(8);
    run(s, 12);
    expect(s.boss!.seals).toBeGreaterThan(0);
  });
  it('7번: 막기 게이지 12초', () => {
    expect(defaultCombatParams().guardGaugeSeconds).toBe(8);
    const s = fight(7);
    run(s, 11);
    expect(s.guardGauge).toBeLessThan(1);
    run(s, 1.5);
    expect(s.guardGauge).toBe(1);
  });
  it('6번: 60초를 넘기면 패배', () => {
    const s = fight(6);
    expect(timeLeftSeconds(s)).toBe(60);
    run(s, 61);
    expect([s.status, s.lossReason]).toEqual(['lost', 'timeout']);
  });
  it('5번: 소모품만 막힘 · 1번: 펫과 소모품 막힘', () => {
    expect(duelAllows(rule(5))).toEqual({ pet: true, item: false });
    expect(duelAllows(rule(1))).toEqual({ pet: false, item: false });
    const own = { battleItem: { id: 'battle-potion', effect: 'heal' as const, fraction: 0.25 }, petAttack: { petId: 'x', seconds: 3, fraction: 0.1 } };
    expect(fight(5, own).params).toMatchObject({ battleItem: null, petAttack: own.petAttack });
    expect(fight(1, own).params).toMatchObject({ battleItem: null, petAttack: null });
    expect(duelRuleView(rule(5), getFaction('hollow'))!.itemBlocked).toContain('소모품');
    expect(duelRuleView(rule(4), getFaction('hollow'))!.itemBlocked).toBeUndefined();
  });
  it('4번: 체력이 줄 때마다 속성이 바뀌고, 처형선은 강적 그대로', () => {
    const s = fight(4);
    const seen = [s.enemy.def.element];
    expect(foeExecuteLineOf(s)).toBe(foeExecuteLineOf(createCombat(7, setup(4))));
    for (const h of [0.75, 0.5, 0.25]) { s.enemy.hp = s.enemy.maxHp * h; run(s, 3); seen.push(s.enemy.def.element); }
    expect(new Set(seen).size).toBe(4);
  });
  it('3번: 체력 70% 시작 + 주는 피해 +15%', () => {
    const s = fight(3), base = createCombat(7, setup(3));
    expect(s.player.hp / s.player.maxHp).toBeCloseTo(0.7, 9);
    expect(s.params.playerPowerMultiplier / base.params.playerPowerMultiplier).toBeCloseTo(1.15, 9);
    expect(s.enemy.maxHp).toBe(base.enemy.maxHp);
  });
  it('2번: 10초마다 블록 생성 5% 느려짐, 최대 30%', () => {
    const s = fight(2);
    const at0 = spawnSecondsNow(s);
    s.tick = Math.round(10 / s.params.tickSeconds);
    expect(spawnSecondsNow(s) / at0).toBeCloseTo(1.05, 6);
    s.tick = Math.round(140 / s.params.tickSeconds);
    expect(spawnSecondsNow(s) / at0).toBeCloseTo(1.3, 6);
  });
});

describe('다른 전투는 그대로', () => {
  it('규칙이 없으면 받은 재료 그대로, 원본도 바꾸지 않는다', () => {
    const a = setup(3);
    expect(withDuelRule(a, null)).toBe(a);
    const before = JSON.stringify(a);
    for (const r of DUEL_RULES) withDuelRule(a, r);
    expect(JSON.stringify(a)).toBe(before);
  });
  it('규칙은 runRankBattle 에서만 켠다 · 엔진에 번호·종족 분기 없음', () => {
    const app = uiSource('app');
    expect(app.match(/withDuelRule\(/g)).toHaveLength(1);
    expect(readFileSync('src/engine/combat/duelRule.ts', 'utf8')).not.toMatch(/hollow|shinigami|rank-holder/);
    const K = BALANCE.provisional.adventure.content.rank;
    expect([K.rankHp.length, K.rankAttack.length]).toEqual([RANK_COUNT, RANK_COUNT]);
  });
});
