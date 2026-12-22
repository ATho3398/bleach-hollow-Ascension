// 3차 검수 36·40·42·43 (docs/qa/qa-1222.md)
import { describe, expect, it } from 'vitest';
import { getEnemy } from '../src/data/enemies';
import { getForm } from '../src/data/evolution';
import { canUseItem, createCombat, statusMarksOf, type CombatParams } from '../src/engine/combat';
import { applyInput, BASIC_SKILL_ID } from '../src/engine/combat';
import { useImmediateHits } from './helpers/hitDelay';
import { evoParamsOf } from '../src/engine/evolution';
import { BALANCE } from '../src/config/balance';
import { enterSpecial, migrateSave, recordRankBattle, newSaveData, settleLeftSpecial, settleSpecialRun } from '../src/game';
import { bossKey, raidEntries } from '../src/engine/specialDungeon';

useImmediateHits();
const mk = (extra: Partial<CombatParams>) => createCombat(7, { enemy: getEnemy('test-a'), params: { critChance: 0, voidChance: 0, enemyPassive: true, enemyImmortal: true, trayCapacity: 0, ...extra } });

describe('40 전투 회복약', () => {
  it('체력이 가득이면 못 쓴다(약·횟수 그대로), 한 칸이라도 줄면 쓴다. 각성제는 상관없다', () => {
    const s = mk({ battleItem: { id: 'heal-mid', effect: 'heal', fraction: 0.4, seconds: 0 } as never });
    expect(canUseItem(s)).toBe(false);
    expect(applyInput(s, { type: 'item' })).toBe(false);
    expect(s.itemUsed).toBeFalsy();
    s.player.hp -= 1;
    expect(canUseItem(s)).toBe(true);
    expect(canUseItem(mk({ battleItem: { id: 'x', effect: 'haste', fraction: 0, seconds: 5 } as never }))).toBe(true);
  });
});

describe('42 일반 공격 강화 표시', () => {
  it('묶음이 겹쳐도 횟수 = 가장 긴 묶음, 세기 = 합', () => {
    const s = mk({});
    s.basicBuffs = [{ hits: 39, bonus: 0.1 }, { hits: 37, bonus: 0.1 }, { hits: 37, bonus: 0.2 }];
    const m = statusMarksOf(s, 'hollow').find((x) => x.kind === 'basicBuff')!;
    expect(m.value).toBe('39');
    expect(m.title).toContain('39회');
    expect(m.title).toContain('+40%');
  });
});

describe('43 강화 자기장 표시', () => {
  it('노력치 성장이 실제 피해와 같은 값으로 보인다', () => {
    const n = (BALANCE.provisional.evoUniques.forms['t4:thunder:special']!.hollow as unknown as Record<string, number>);
    const s = mk({ evo: { ...evoParamsOf(getForm('t4:thunder:special'), 'hollow')!, effort: 1 } });
    let uid = 1;
    for (let k = 0; k < n.streak!; k++) {
      const at = s.tray.length;
      for (let i = 0; i < 2; i++) s.tray.push({ uid: uid++, kind: 'skill', traitId: BASIC_SKILL_ID, family: 'family-a' });
      applyInput(s, { type: 'use', cell: at });
    }
    expect(s.evo!.buffs.storm!.value).toBeCloseTo(n.stormDot! * (1 + n.dotGrow!), 6);
  });
});

describe('36 특수던전 도중 꺼짐', () => {
  const raid = raidEntries()[0]!;
  const save = () => {
    const s = newSaveData('hollow', 1);
    s.shared.special.clears[bossKey(raid.boss.id)] = 1;
    s.tower.tickets.raid = 2; s.tower.tickets.weekStart = 9e15; s.tower.tickets.dayStart = 9e15;
    return s;
  };
  it('입장권을 쓰고 들어가 꺼지면, 다시 켤 때 그만두기로 남기고 알린다 — 한 번만, 보상 없음', () => {
    const s = save();
    const now = Date.now();
    expect(enterSpecial(s, 'raid', raid.id, now, 2)).toBe(true);
    const back = migrateSave(JSON.parse(JSON.stringify(s)))!;
    const gold = back.shared.tradeCoins;
    expect(settleLeftSpecial(back, now)).toEqual({ mode: 'raid', target: raid.id, star: 2 });
    expect(back.runLog.specialRuns.at(-1)).toMatchObject({ mode: 'raid', target: raid.id, star: 2, won: false, quit: true, gold: 0 });
    expect(back.shared.tradeCoins).toBe(gold);
    expect(settleLeftSpecial(back, now)).toBeNull();
    expect(back.runLog.specialRuns.length).toBe(1);
  });
  it('정상으로 끝나면 남는 것이 없다', () => {
    const s = save();
    enterSpecial(s, 'raid', raid.id, Date.now(), 1);
    settleSpecialRun(s, { mode: 'raid', target: raid.id, star: 1, battles: [], total: 1, quit: true });
    expect(settleLeftSpecial(s)).toBeNull();
  });
});

describe('32 등급 신기록 영옥 (GDD 5-1·11-2)', () => {
  it('가장 높은 번호를 새로 쓸 때만 +1 — 지면 없음, 이력이 남아 같은 번호는 다시 없음', () => {
    const s = newSaveData('hollow', 1);
    const fight = (won: boolean) => { const c = mk({}); c.status = won ? 'won' : 'lost'; return recordRankBattle(s, c, 1); };
    expect(fight(false).jade).toBe(0);
    expect(fight(true).jade).toBe(BALANCE.rank.recordJade);
    expect(fight(true).jade).toBe(BALANCE.rank.recordJade);
    expect(s.shared.jade).toBe(2 * BALANCE.rank.recordJade);
    const best = s.rank.history.best;
    s.rank = { ...newSaveData('hollow', 1).rank, history: { ...s.rank.history } }; // 환생 = 사다리만 처음부터
    expect(fight(true).jade).toBe(0);
    expect(s.rank.history.best).toBe(best);
  });
});
