// 코드 점검 2026-12-22 E3: 합체 = 키웠던 두 캐릭터의 무기를 둘 다 이어받는다 (GDD 12-4 v6.664)
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { fusionReady } from './helpers/fusionSave';
import { loadSave, performFusion, SAVE_KEY, switchCombatBasis, type SaveData } from '../src/game';
import { combatWeaponOf, engraveTargetId, enhanceEngrave, enhanceWeapon, loadoutCarry, setEngrave, weaponKeysOf, weaponOfKey, withWeapon } from '../src/weapon';
import { fusionLists } from '../src/ui/hogyokuView';
import { engraveTargets } from '../src/ui/engraveView';

const T0 = Date.UTC(2026, 11, 22, 3);
function fused(): SaveData {
  const s = fusionReady();
  const [a, b] = [s, s.otherTracks[0]!];
  for (const t of [a, b]) {
    const h = t.factionId === 'hollow';
    t.weapon = { parts: h ? { handle: 40, guard: 5, blade: 10 } : { handle: 3, guard: 20, blade: 30 }, engraves: h ? ['eg:atk:epic', null, null] : ['eg:int:rare:2', 'eg:aspd:normal', null] };
  }
  s.shared.unlocks = { ...s.shared.unlocks, weapon: 1 };
  expect(performFusion(s, T0).ok).toBe(true);
  return s;
}
const reload = (s: SaveData): SaveData => loadSave({ getItem: (k: string) => (k === SAVE_KEY ? JSON.stringify(s) : null), setItem: () => {}, removeItem: () => {} } as never)!;
const stones = (s: SaveData): number => [s, ...s.otherTracks].flatMap((t) => [t.weapon, ...Object.values(t.otherWeapons ?? {})]).flatMap((w) => w.engraves).filter(Boolean).length;

describe('합체 무기 (E3)', () => {
  it('두 무기를 강화·각인석째 이어받고, 새 두 캐릭터는 새 무기 — 각인석은 늘지 않는다', () => {
    const s = fused();
    expect(weaponKeysOf(s)).toEqual(['hollow', 'shinigami']);
    expect(weaponOfKey(s, 'hollow').parts).toEqual({ handle: 40, guard: 5, blade: 10 });
    expect(weaponOfKey(s, 'shinigami').engraves).toEqual(['eg:int:rare:2', 'eg:aspd:normal', null]);
    expect(stones(s)).toBe(3);
    for (const t of s.otherTracks) expect([Object.values(t.weapon.parts), t.otherWeapons]).toEqual([[0, 0, 0], undefined]);
  });
  it('전투 무기 = 기반의 무기 · 초월자 기반 = 부위마다 높은 단계 + 세 부위 합이 높은 쪽 각인석', () => {
    const s = fused();
    expect(combatWeaponOf(s)).toEqual({ parts: { handle: 40, guard: 20, blade: 30 }, engraves: weaponOfKey(s, 'hollow').engraves }); // 55 > 53
    const both = JSON.stringify(loadoutCarry(s));
    expect(switchCombatBasis(s, 'shinigami', T0).ok).toBe(true);
    expect(combatWeaponOf(s)).toBe(weaponOfKey(s, 'shinigami'));
    expect(JSON.stringify(loadoutCarry(s))).not.toBe(both);
    switchCombatBasis(s, 'transcendent', T0);
    weaponOfKey(s, 'shinigami').parts.blade += 2; // 합이 같으면 종족 설정에서 앞쪽
    expect(combatWeaponOf(s).engraves).toEqual(weaponOfKey(s, 'hollow').engraves);
    weaponOfKey(s, 'shinigami').parts.blade += 1;
    expect(combatWeaponOf(s).engraves).toEqual(weaponOfKey(s, 'shinigami').engraves);
  });
  it('고른 무기만 강화·각인되고, 저장·불러오기를 오간다', () => {
    const s = fused();
    s.shared.tradeCoins = 1e9;
    s.shared.refineStones = 1e6;
    s.shared.engraves = { 'eg:bspd:normal': 1 };
    for (const k of ['hollow', 'shinigami']) {
      const before = weaponOfKey(s, k).parts.blade;
      const view = withWeapon(s, k);
      expect(enhanceWeapon(view, 'blade', T0)).toMatchObject({ ok: true });
      expect(weaponOfKey(s, k).parts.blade).toBe(before + 1);
    }
    expect(s.shared.tradeCoins).toBeLessThan(1e9);
    expect(s.runLog.weapon!.map((r) => r.factionId)).toEqual(['hollow', 'shinigami']);
    expect(setEngrave(withWeapon(s, 'shinigami'), 2, 'eg:bspd:normal', T0)).toBe(true);
    const slots = engraveTargets(s).filter((t) => t.from === 'slot');
    expect(slots).toHaveLength(4);
    const t = slots.find((x) => engraveTargetId(s, x) === 'eg:aspd:normal')!;
    expect(enhanceEngrave(s, t, T0)).toMatchObject({ ok: true, plus: 1 });
    expect(weaponOfKey(s, 'shinigami').engraves).toEqual(['eg:int:rare:2', 'eg:aspd:normal:1', 'eg:bspd:normal']);
    const r = reload(s);
    for (const k of ['hollow', 'shinigami']) expect(weaponOfKey(r, k)).toEqual(weaponOfKey(s, k));
    expect(combatWeaponOf(r)).toEqual(combatWeaponOf(s));
  });
  it('이미 합체한 세이브: 그동안 키운 초월자 무기는 그대로, 없던 쪽은 새 무기 — 전투 값은 같다', () => {
    const s = fused();
    delete s.otherWeapons;
    const mine = structuredClone(s.weapon);
    s.meta.format = 147;
    const r = reload(s);
    expect(weaponKeysOf(r)).toEqual(['hollow', 'shinigami']);
    expect(r.weapon).toEqual(mine);
    expect(combatWeaponOf(r)).toEqual(mine);
  });
  it('캐릭터 트랙은 지금처럼 자기 무기 하나 · 합체 확인 창에 이어진다고 적는다', () => {
    const s = fusionReady();
    expect(weaponKeysOf(s)).toEqual([s.factionId]);
    expect(combatWeaponOf(s)).toBe(s.weapon);
    expect(fusionLists().keeps.join()).toContain('무기');
    expect(BALANCE.provisional.weapon.maxLevel).toBeGreaterThan(40);
  });
});
