// 코드 점검 2026-12-22 세이브 쪽: 무한 모험 보스 도감(A12) · 전투 재시작 소모품 횟수(A14) · 부활 노력치 상한(E5) · 사망·트랙 관문(E6·E8) · 우라하라 희귀 타일(G5)
import { describe, expect, it } from 'vitest';
import { advance, createExpedition, markLapItem, startBattle, type ExpeditionState } from '../src/engine/expedition';
import { restoreExpedition, serializeExpedition } from '../src/engine/expedition/snapshot';
import { fusionGate, markBattleEntry, meetWanderer, newSaveData, performRebirth, performRevive, restoreBattleEntry, settleFreeBoss, type SaveData } from '../src/game';
import { uiSource } from './helpers/uiSource';
import { getWandererItem } from '../src/data/shop';
import { testGrantTranscendent } from '../src/engine/testMode';

const endless = (s: SaveData): ExpeditionState => createExpedition({ factionId: 'hollow', seed: 31, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id: '1-1', diff: 'normal', mode: 'endless', level: 1 }, branch: { auto: true } });

it('무한 모험에서 이긴 보스는 바퀴마다 모두 도감·전투 기록에 남는다 (A12)', () => {
  const s = newSaveData('hollow', 0);
  const exp = endless(s);
  const br = (won: boolean) => ({ bossId: 'br-byakuya', won, durationSeconds: 9, phase: 1, seals: 0, lossReason: null }) as never;
  exp.freeBoss = { ...(exp.freeBoss as object), past: [br(true), br(true)], result: br(false) } as never;
  settleFreeBoss(s, exp, 1000);
  expect(s.bossDex['br-byakuya']!.kills).toBe(2);
  expect(s.runLog.bossBattles.map((b) => [b.won, b.firstKill])).toEqual([[true, true], [true, false], [false, false]]);
  const none = newSaveData('hollow', 0);
  exp.freeBoss = { ...(exp.freeBoss as object), result: null } as never;
  settleFreeBoss(none, exp, 1000);
  expect(none.bossDex['br-byakuya']!.kills).toBe(2); // 마지막 바퀴에 보스가 없어도
});

it('전투를 처음부터 다시 하면 소모품 개수와 사용 횟수가 같이 돌아온다 (A14)', () => {
  const s = newSaveData('hollow', 0);
  s.shared.items = { 'potion-small': 3 };
  s.shared.battleItem = 'potion-small';
  const exp = endless(s);
  exp.phase = 'battle';
  exp.pending = { seed: 77 } as never;
  const left = exp.branch!.itemCharges;
  expect(markBattleEntry(s, exp)).toBe(true);
  markLapItem(exp, 'potion-small', 'battle');
  s.shared.items['potion-small'] = 2;
  expect(exp.branch!.itemCharges).toBe(left - 1);
  expect(restoreBattleEntry(s, exp)).toBe('potion-small');
  expect([exp.branch!.itemCharges, exp.lapItems!.length, s.shared.items['potion-small']]).toEqual([left, 0, 3]);
});

it('전투 직전 기록에 더한 칸도 중간 저장을 오간다 (A14)', () => {
  const s = newSaveData('hollow', 0);
  const exp = endless(s);
  exp.battleEntry = { seed: 1, itemId: null, itemCount: 0, used: 2, charges: 1 };
  const snap = JSON.parse(JSON.stringify(serializeExpedition(exp, 1, 0)!));
  const r = restoreExpedition(snap);
  expect(r.ok && r.exp.battleEntry).toEqual(exp.battleEntry);
  delete snap.exp.battleEntry.used;
  delete snap.exp.battleEntry.charges;
  expect(restoreExpedition(snap).ok).toBe(true); // 옛 중간 저장
});

it('부활해도 환생으로 오른 노력치 상한이 남는다 (E5, GDD 3-6)', () => {
  const s = newSaveData('hollow', 0);
  s.evolution.evCapBonus = 294;
  s.nest.dead = true;
  expect(performRevive(s, 5).ok).toBe(true);
  expect(s.evolution.evCapBonus).toBe(294);
});

describe('관문 (E6·E8)', () => {
  it('사망하면 환생·합체를 못 한다', () => {
    const s = newSaveData('hollow', 0);
    s.evolution.tierIndex = 3;
    s.nest.dead = true;
    expect(performRebirth(s, 5)).toEqual({ ok: false, reason: 'dead' });
    expect(s.rebirth.count).toBe(0);
    expect(fusionGate(s).missing).toContain('dead');
    s.nest.dead = false;
    expect(fusionGate(s).missing).not.toContain('dead');
    expect(performRebirth(s, 5).ok).toBe(true);
  });
  it('환생 없는 트랙(초월자)은 엔진도 거절한다', () => {
    const s = newSaveData('hollow', 0);
    testGrantTranscendent(s, 'ichigo', 2000);
    expect(performRebirth(s, 5)).toEqual({ ok: false, reason: 'track' });
  });
});

it('우라하라는 타일 해금 전에 희귀 타일을 안 가져온다 (G5, GDD 5-5)', () => {
  const rare = (open: boolean) => {
    let n = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const s = newSaveData('hollow', 0);
      s.shared.wanderer.met = true;
      if (open) s.tiles.unlocked = true;
      const v = meetWanderer(s, { seed, runId: 1 }, { lap: 1, cell: 3, at: 10 })!;
      n += v.stock.filter((x) => getWandererItem(x.itemId)?.kind === 'rareTile').length;
    }
    return n;
  };
  expect(rare(false)).toBe(0);
  expect(rare(true)).toBeGreaterThan(0);
});

it('토벌전도 빈사 페널티(체력 10%·속도 절반)를 받고, 연습은 소모품을 싣지 않는다 (A7·A8)', () => {
  const s = newSaveData('hollow', 0);
  const hp = (dying: boolean) => {
    const exp = createExpedition({ factionId: 'hollow', seed: 5, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, care: { weak: false, tired: false, dying }, raid: { road: { 1: 'normal' }, bossId: 'br-byakuya', ra: { R: 50, A: 1 } } } as never);
    for (let g = 0; g < 50 && exp.phase !== 'battle'; g++) advance(exp);
    return startBattle(exp).player.maxHp;
  };
  expect(hp(true) / hp(false)).toBeCloseTo(0.1, 2);
  const src = uiSource('app');
  const raid = src.slice(src.indexOf('function startRaid('));
  expect(raid.slice(0, 2600)).toContain('...battleCareOf(s0) }');
  expect(src).toMatch(/!raidRuns\.get\(exp\)\?\.practice \? expBattleItemOpts/);
  expect(src).toMatch(/if \(raidRuns\.get\(exp\)\?\.practice\) \{\s+showToast/);
});
