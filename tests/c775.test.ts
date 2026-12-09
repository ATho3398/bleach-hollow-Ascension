// C.775 (GDD 9-1 v6.504, 사용자 2026-12-09 "무기 강화 각 부위별로에 일괄강화도 넣어. 내가 몇강할지 선택할 수 있고(내 재료랑 재화 한도까지만 올릴 수 있음) 강화하게.
// 뭐 일괄강화 누르면 별도 창 나오고, 좌우 화살표 형식으로 두고 그거 누르고있으면 주르르륵 강화수치 올라가게 두면 될듯. 재료도 보여주고."): 무기 부위 일괄 강화
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { weaponCostBetween, weaponEnhanceCost, weaponMaxReachable, WEAPON_PARTS } from '../src/engine/weapon';
import { newSaveData } from '../src/game';
import { enhanceWeapon, enhanceWeaponTo } from '../src/weapon';
import { HOLD_REPEAT, holdRepeatGap } from '../src/ui/bha/bulkEnhance';

const W = BALANCE.provisional.weapon;
const NOW = 1_800_000_000_000;
const sumSteps = (a: number, b: number) => {
  let gold = 0, stones = 0;
  for (let i = a; i < b; i++) { const c = weaponEnhanceCost(i)!; gold += c.gold; stones += c.stones; }
  return { gold, stones };
};
function rich(gold: number, stones: number) {
  const s = newSaveData('shinigami', 0);
  s.evolution.tierIndex = 3;
  s.shared.tradeCoins = gold;
  s.shared.refineStones = stones;
  return s;
}

describe('일괄 강화 계산 (엔진, 종족 무관)', () => {
  it('비용 합계 = +1 비용을 한 번씩 더한 것 (여러 구간)', () => {
    for (const [a, b] of [[0, 1], [0, 100], [3, 17], [9, 10], [49, 51], [77, 100], [10, 10]] as const) expect(weaponCostBetween(a, b)).toEqual(sumSteps(a, b));
  });
  it('최대 도달 = 재화·재료 한도 (한 단계 더는 못 감) · 최대 100', () => {
    expect(weaponMaxReachable(0, { gold: 1e9, stones: 1e9 })).toBe(W.maxLevel);
    expect(weaponMaxReachable(100, { gold: 1e9, stones: 1e9 })).toBe(100);
    expect(weaponMaxReachable(5, { gold: 0, stones: 0 })).toBe(5);
    for (const [lv, gold, stones] of [[0, 500, 1000], [20, 1e6, 3], [40, 900, 7], [0, 4400, 55]] as const) {
      const t = weaponMaxReachable(lv, { gold, stones });
      const c = weaponCostBetween(lv, t);
      expect(c.gold <= gold && c.stones <= stones).toBe(true);
      if (t < W.maxLevel) { const n = weaponCostBetween(lv, t + 1); expect(n.gold > gold || n.stones > stones).toBe(true); }
    }
  });
  it('일괄 결과 = +1 반복 결과와 같다 (단계·재화·재료·각인 칸·런 로그)', () => {
    const a = rich(5000, 60), b = rich(5000, 60);
    a.weapon.parts.engrave = b.weapon.parts.engrave = 7;
    const r = enhanceWeaponTo(a, 'engrave', 55, NOW);
    for (let i = 7; i < 55; i++) expect(enhanceWeapon(b, 'engrave', NOW).ok).toBe(true);
    expect(r).toMatchObject({ ok: true, from: 7, level: 55 });
    expect(a.weapon).toEqual(b.weapon);
    expect(a.weapon.engraves).toEqual([null, null]);
    expect([a.shared.tradeCoins, a.shared.refineStones]).toEqual([b.shared.tradeCoins, b.shared.refineStones]);
    expect(a.runLog.weapon).toEqual(b.runLog.weapon);
  });
  it('모자라면·목표가 틀리면·모험 중이면 아무것도 안 바뀐다', () => {
    const s = rich(300, 5);
    const reach = weaponMaxReachable(0, { gold: 300, stones: 5 });
    expect(reach).toBeGreaterThan(0);
    const before = JSON.stringify(s);
    expect(enhanceWeaponTo(s, 'blade', reach + 1, NOW).ok).toBe(false);
    expect(enhanceWeaponTo(s, 'blade', 0, NOW)).toEqual({ ok: false, reason: 'target' });
    expect(enhanceWeaponTo(s, 'blade', 101, NOW)).toEqual({ ok: false, reason: 'target' });
    expect(JSON.stringify(s)).toBe(before);
    s.weapon.parts.handle = 100;
    expect(enhanceWeaponTo(s, 'handle', 100, NOW)).toEqual({ ok: false, reason: 'max' });
    expect(enhanceWeaponTo(s, 'blade', reach, NOW)).toMatchObject({ ok: true, level: reach });
    for (const p of WEAPON_PARTS) expect(['handle', 'guard', 'blade', 'engrave']).toContain(p);
  });
});

describe('일괄 강화 창 (공용 bha/bulkEnhance.ts)', () => {
  it('누르고 있기: 0.4초 뒤 시작, 점점 빨라짐, 하한 있음', () => {
    expect(holdRepeatGap(0)).toBe(400);
    const gaps = Array.from({ length: 30 }, (_, i) => holdRepeatGap(i + 1));
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]!).toBeLessThanOrEqual(gaps[i - 1]!);
    expect(gaps[0]).toBe(HOLD_REPEAT.start);
    expect(gaps.at(-1)).toBe(HOLD_REPEAT.min);
  });
  it('무기 팝업: [강화 +n] 옆 [일괄 강화] · 창 = 공용 컴포넌트 · [취소] · 엔진 함수로 상한·비용', () => {
    const v = readFileSync('src/ui/weaponView.ts', 'utf8');
    expect(v).toContain("bulkBtn.dataset.act = 'weapon-enhance-bulk'");
    expect(v).toContain('bulkEnhanceDialog(');
    expect(v).toContain('weaponMaxReachable(');
    expect(v).toContain('enhanceWeaponTo(');
    expect(v).not.toMatch(/factionId\s*===|'hollow'|'shinigami'/);
    const c = readFileSync('src/ui/bha/bulkEnhance.ts', 'utf8');
    expect(c).toContain("closeLabel: '취소'");
    expect(c).toContain("heading: '일괄 강화'");
  });
  it('CSS = 토큰만 (새 색·간격 없음)', () => {
    const css = readFileSync('src/ui/bha/screens-lcd.css', 'utf8');
    const block = css.split('\n').filter((l) => /\.bha-bulk|\.bha-wpacts/.test(l)).join('\n');
    expect(block).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i);
  });
});
