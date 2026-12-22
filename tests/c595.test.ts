// C.595 (GDD 9-1·9-3 v6.297): 가방 무기 탭(장비 앞) · 무기 부위 4개(손잡이·코등이·칼날·각인) · 장비·펫 카드 효과 줄 없음 · 형식 105 변환
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { BALANCE } from '../src/config/balance';
import { getFaction } from '../src/data/factions';
import { refStatOf } from '../src/engine/evolution/evolution';
import { referenceLoadout } from '../src/engine/gear';
import { engraveId, legacyWeapon, newWeaponState, sanitizeWeapon, weaponCostTo, weaponPartStats, weaponStats, WEAPON_PARTS, WEAPON_SPOTS } from '../src/engine/weapon';
import { migrateSave, migrateWeaponParts, newSaveData, SAVE_FORMAT_VERSION, SAVE_MIGRATIONS, type SaveData } from '../src/game';
import { enhanceWeapon, gainRefine, loadoutCarry, weaponLevelSum } from '../src/weapon';
import { checkUnlocks } from '../src/game';
import { guidePending } from '../src/engine/tutorial';
import { unlockRule } from '../src/engine/unlocks';
import { uiSource } from './helpers/uiSource';

const W = BALANCE.provisional.weapon;
const NOW = 1_800_000_000_000;
const PHYS = { tierIndex: 3, formId: 't4:fire:physical' };

describe('가방 탭 · 장비 카드 (GDD 9-1 ①·9-3 v6.297)', () => {
  const chest = uiSource('lcdScreens');
  const equip = readFileSync('src/ui/equipView.ts', 'utf8');
  it('가방 위 탭 순서 = 무기 · 장비 · 슬롯 …', () => {
    const tabs = chest.match(/\{ id: 'weapon', label: '무기' \}, \{ id: 'gear'.*?\{ id: 'slots'/);
    expect(tabs).not.toBeNull();
    expect(chest).toContain("type ChestTab = 'weapon' | 'gear'");
  });
  it('장비 탭에 무기 칸·무기 능력 창 없음 (왼쪽 세로 = 방어구·소모품·펫 — C.657 3+3)', () => {
    expect(equip).not.toMatch(/openWeapon|bha-eqslot--weapon|weaponEnhanceCost/);
    expect(equip).toContain("colL.append(...(['armor'] as GearSlot[]).map(slotBtn), battleBtn, petBtn");
  });
  it('장비·펫 카드에는 이름만 (itemCard 에 detail 없음 — 효과는 상세 창)', () => {
    const cards = [...equip.matchAll(/itemCard\(\{[\s\S]*?\}\)/g)].map((m) => m[0]);
    expect(cards.length).toBeGreaterThanOrEqual(1); // C.793: 펫 카드는 가방 [펫] 탭(lcdScreens itemsTab)
    for (const c of cards) expect(c).not.toMatch(/detail:/);
  });
  it('종족 분기 없음 (무기 탭·무기 계산)', () => {
    for (const f of ['src/ui/weaponView.ts', 'src/engine/weapon.ts', 'src/weapon.ts']) expect(readFileSync(f, 'utf8')).not.toMatch(/'hollow'|'shinigami'/);
  });
  it('부위 이름 = 종족 설정 weaponParts (두 종족 같은 이름 — v6.298 확정)', () => {
    for (const id of ['hollow', 'shinigami']) {
      const f = getFaction(id);
      expect(WEAPON_SPOTS.map((p) => f.weaponParts[p])).toEqual(['손잡이', '코등이', '칼날', '각인']);
      expect([...WEAPON_PARTS]).toEqual(['handle', 'guard', 'blade']); // C.796: 강화 부위 3개 (각인 = 강화 없는 칸)
    }
  });
});

describe('부위 4개 강화 (GDD 9-1 ③)', () => {
  it('부위마다 효과 (C.649 GDD 9-1 v6.376): 손잡이 = 공격속도·블록속도 · 코등이 = 장착 블록 등장 확률(C.653) · 칼날 = 내 피해 % · 각인 = 능력치 없음', () => {
    const sp = Math.round(refStatOf(3) * W.speedPerLevel * 60); // C.748 100강: 옛 +6 = 새 +60
    expect(weaponPartStats('handle', 60, PHYS, 'hollow')).toEqual({ aspd: sp, bspd: sp });
    expect(weaponPartStats('guard', 60, PHYS, 'hollow').blockShare).toBeCloseTo(W.blockSharePerLevel * 60); // C.653: 코등이 = 장착 블록 등장 확률
    expect(weaponPartStats('blade', 60, PHYS, 'hollow').damage).toBeCloseTo(W.damagePerLevel * 60);
    // +10 = 장비 한 칸 이하: 코등이 치명 = 전설 장신구 치명 줄 · 손잡이 속도 합 ≤ 전설 신발 공속 줄 · 칼날 = 출정품 '용기' 한 칸
    expect(BALANCE.provisional.blockPool.basicShareBySlots[3]! - W.blockSharePerLevel * W.maxLevel).toBeCloseTo(BALANCE.provisional.blockPool.basicShareFloor); // 코등이 최대(+100, 옛 +10) = 3칸 기본 몫 15% → 하한 5%
    expect(Math.round(refStatOf(3) * W.speedPerLevel * W.maxLevel) * 2).toBeLessThanOrEqual(12);
    expect(W.damagePerLevel * W.maxLevel).toBeCloseTo(BALANCE.provisional.sortie.items['sortie-courage']!.value);
  });

  it('부위 따로 강화: 비용 = 그 부위 다음 단계 식, 다른 부위는 그대로 · 전투 합계에 세 부위 줄 · 런 로그 part', () => {
    const s = newSaveData('hollow', 0);
    s.evolution.tierIndex = 3;
    s.evolution.formId = PHYS.formId;
    s.shared.tradeCoins = 100000;
    gainRefine(s, 1000, 'test', NOW);
    for (const p of ['handle', 'handle', 'guard', 'blade'] as const) expect(enhanceWeapon(s, p, NOW).ok).toBe(true);
    expect(loadoutCarry(s)).toBeNull(); // 무기가 열리기 전(4단계 전, GDD 9-1 v6.298)에는 무기 효과 없음
    expect(checkUnlocks(s, NOW)).toContain('weapon'); // tierIndex 3 = 4단계에 닿음 → 열림 + 안내 카드
    expect(guidePending(s.help, 'unlock-weapon')).toBe(true);
    expect(s.weapon.parts).toEqual({ handle: 2, guard: 1, blade: 1 });
    expect(s.weapon.engraves).toEqual([null, null, null]); // C.796: 각인 칸은 처음부터 3칸
    expect(weaponLevelSum(s.weapon)).toBe(4);
    expect(s.shared.tradeCoins).toBe(100000 - weaponCostTo(2).gold - 2 * weaponCostTo(1).gold); // C.748 누적 비용식
    expect(s.runLog.weapon.filter((r) => r.kind === 'enhance').map((r) => r.part)).toEqual(['handle', 'handle', 'guard', 'blade']);
    const c = loadoutCarry(s)!;
    const st = weaponStats(s.weapon, s.evolution, 'hollow');
    expect(c.blockShare).toBeCloseTo(W.blockSharePerLevel * 1); // 코등이 +1 (C.653)
    expect(c.stats.aspd).toBe(st.aspd); // 손잡이 +2
    expect(c.stats.bspd).toBe(st.bspd);
    expect(c.damage).toBeCloseTo(st.damage!); // 칼날 +1
  });

  it('참고 줄 무기 몫 = 세 부위 refLevel(+3): 손잡이 속도·코등이 치명·칼날 피해 — 4단계 전 단계는 무기 몫 0 (v6.298)', () => {
    expect(referenceLoadout(2).blockShare ?? 0).toBe(0);
    const r = referenceLoadout(3);
    expect(r.stats.atk).toBeUndefined();
    expect(r.blockShare).toBeCloseTo(W.blockSharePerLevel * W.refLevel);
    expect(r.damage).toBeCloseTo(W.damagePerLevel * W.refLevel);
    expect(r.stats.bspd).toBe(Math.round(refStatOf(3) * W.speedPerLevel * W.refLevel));
  });

});

describe('해금 4단계 (GDD 9-1 v6.298)', () => {
  it('무기 = 4단계(tierIndex 3)부터 · 가방 무기 탭 잠김 한 줄', () => {
    expect(unlockRule('weapon')).toEqual({ tierIndex: 3 });
    const chest = uiSource('lcdScreens');
    expect(chest).toContain("chestUi.tab === 'weapon' && !gateOpen(save, 'weapon')");
  });
});

describe('형식 105 변환 (GDD 9-1 ④)', () => {
  it('옛 강화 단계 → 칼날, 박힌 각인석 → 각인 부위 칸, 각인 단계 = 그 칸을 여는 최소 단계 (옛 10강 눈금 — 형식 126 변환이 ×10, C.748)', () => {
    const OLD = [1, 5, 10];
    const a = engraveId('atk', 'rare');
    const b = engraveId('blockShare', 'epic');
    expect(legacyWeapon({ level: 7, engraves: [a, null] })).toEqual({ weapon: { parts: { handle: 0, guard: 0, blade: 7, engrave: OLD[0] }, engraves: [a] }, overflow: [] });
    expect(legacyWeapon({ level: 10, engraves: [null, a, b] }).weapon).toEqual({ parts: { handle: 0, guard: 0, blade: 10, engrave: OLD[1] }, engraves: [a, b] });
    expect(legacyWeapon({ level: 3, engraves: [] }).weapon).toEqual({ parts: { handle: 0, guard: 0, blade: 3, engrave: 0 }, engraves: [] });
    const over = legacyWeapon({ level: 10, engraves: [a, a, a, b] });
    expect(over.weapon.engraves).toEqual([a, a, a]);
    expect(over.overflow).toEqual([b]);
  });

  it('104 → 105: 트랙 무기 변환 · 넘친 각인석은 가방 · 이미 새 모양이면 그대로', () => {
    expect(SAVE_FORMAT_VERSION).toBe(152) // C.919 형식 142 (옛 141) // C.915 형식 141; // C.820 형식 135 (옛 134) // C.798 형식 134 (옛 133) // C.792 형식 132 (옛 131) // C.777 형식 131 (옛 130) // C.767 형식 130 (옛 129) // C.755 형식 129 (옛 128) // C.751 형식 128 (옛 127) // C.748 형식 127 (옛 126) // C.738 형식 126 (옛 125) // C.732 형식 124 (옛 123) // C.731 형식 123 (옛 122) // 코딩 F 형식 122 (옛 121) // C.702 형식 121 (옛 120) // C.680 형식 118 (옛 117) // C.663 형식 116 (옛 115) // C.661 형식 115 (옛 114) // C.659 형식 114 (옛 113) // C.657 형식 113 (옛 112) // C.650 형식 112 (옛 111) // C.648 형식 111 (옛 110) // C.618 형식 109 (옛 108) // C.609 형식 108 (옛 107) // C.597 형식 106 (옛 105)
    expect(typeof SAVE_MIGRATIONS[104]).toBe('function');
    const a = engraveId('atk', 'rare');
    const b = engraveId('blockShare', 'epic');
    const s = newSaveData('hollow', 0) as unknown as Record<string, any>;
    s.meta.format = 104;
    s.weapon = { level: 8, engraves: [a, b, a, b] };
    s.shared.engraves = { [a]: 1 };
    const coins0 = s.shared.tradeCoins as number, stones0 = s.shared.refineStones as number;
    const m = migrateSave(JSON.parse(JSON.stringify(s)))!;
    expect(m.meta.format).toBe(152); // C.919 형식 142 (옛 141) // C.820 형식 135 (옛 134) // C.798 형식 134 (옛 133) // C.792 형식 132 (옛 131) // C.777 형식 131 (옛 130) // C.767 형식 130 (옛 129) // C.755 형식 129 (옛 128) // C.751 형식 128 (옛 127) // C.748 형식 127 // C.738 형식 126 (옛 125) // C.731 형식 123 (옛 122) // C.659 형식 114 (옛 113) // C.650 형식 112 (옛 111) // C.609 형식 108 (옛 107) // C.597 형식 106 (옛 105)
    expect(m.weapon).toEqual({ parts: { handle: 0, guard: 0, blade: 80 }, engraves: [a, b, a] }); // 옛 +8 → 105 칼날 8 → 127 ×10 = 80, 각인 10 → 100 → 132 각인 부위 삭제(C.796)
    expect([m.shared.tradeCoins - coins0, m.shared.refineStones - stones0]).toEqual([weaponCostTo(100).gold, weaponCostTo(100).stones]); // 각인 부위 +100 까지 쓴 재화 환급
    expect(m.shared.engraves).toEqual({ [a]: 1, [b]: 1 });
    const again = m as unknown as SaveData;
    migrateWeaponParts(again);
    expect(again.weapon).toEqual(m.weapon);
    expect(again.shared.engraves).toEqual({ [a]: 1, [b]: 1 });
  });

  it('새 세이브 = 네 부위 0 · 깨진 값 정리', () => {
    expect(newSaveData('shinigami', 0).weapon).toEqual(newWeaponState());
    expect(sanitizeWeapon({ parts: { handle: -3, guard: 'x', blade: 4.7 } })).toEqual({ parts: { handle: 0, guard: 0, blade: 4 }, engraves: [null, null, null] });
  });
});
