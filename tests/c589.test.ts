// C.589 (GDD 6-16·9-1·5-9·U-21 v6.289, 사용자 2026-12-01 "ㄴㄴ 제련석이랑 다른 장비 재화주면 되지."):
// 요일 '장비 재료 던전'(이름 그대로) 보상 = 제련석 2·3·5·7개 + 재료 22종 중 무작위 2·3·5·7개 · 연습은 보상 없음 · 런 로그 items
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getFaction } from '../src/data/factions';
import { getMaterial, MATERIAL_IDS } from '../src/data/materials';
import type { CombatState } from '../src/engine/combat';
import { specialDungeonLabels } from '../src/engine/faction';
import { dailyReward } from '../src/engine/specialDungeon';
import { newSaveData, settleSpecialRun } from '../src/game';
import { dailyRewardText, dailySub, specialRewardText } from '../src/ui/specialDungeonView';

const SX = BALANCE.provisional.specialDungeon;
const H = getFaction('hollow');
const fake = (won: boolean): CombatState => ({ status: won ? 'won' : 'lost', lossReason: won ? null : 'hp', tick: 100, enemy: { def: { id: 'e1' } }, player: { hp: 50, maxHp: 100 }, params: { playerStartHpFraction: 1 } } as unknown as CombatState);
const win3 = () => [fake(true), fake(true), fake(true)];
const NOW = Date.UTC(2026, 11, 1, 3);

describe('장비 재료 던전 = 제련석 + 재료 22종 (GDD 6-16 v6.289)', () => {
  it('보상 표: ★마다 제련석·재료 개수 (balance gearMat.count·materials), 다른 던전은 재료 0', () => {
    for (const star of [1, 2, 3, 4, 5, 6, 7, 8]) { // 코딩 F: 요일던전 8단계
      const r = dailyReward('gearMat', star);
      expect(r.gearMats).toBe(SX.daily.gearMat.count[star - 1]);
      expect(r.materials).toBe(SX.daily.gearMat.materials[star - 1]);
    }
    expect(SX.daily.gearMat.materials).toEqual([4, 6, 9, 12, 14, 16, 19, 22]); // 코딩 F 8단계 (1~4단계 = C.663 대장장이 재료 확대 값, 옛 2·3·5·7)
    for (const id of ['gold', 'gear', 'accessory', 'soul'] as const) expect(dailyReward(id, 4).materials).toBe(0);
  });

  it('던전 상세 보상 줄에 둘 다 (이름 = 장비 재료 던전 그대로)', () => {
    const t = dailyRewardText(H, 'gearMat', 2);
    expect(t).toContain(`${H.refineStoneName} ${SX.daily.gearMat.count[1]}개`);
    expect(t).toContain(`장비 재료 ${SX.daily.gearMat.materials[1]}개(무작위)`);
    expect(dailySub(H, 'gearMat')).toBe(`${H.refineStoneName}·장비 재료`);
    for (const f of [H, getFaction('shinigami')]) expect(specialDungeonLabels(f).daily.gearMat?.name).toBe('장비 재료 던전'); // 이름 그대로
  });

  it('이기면 제련석 + 무작위 재료 → 가방, 정산 줄에 재료 이름, 런 로그 items·제련석 기록', () => {
    for (const star of [1, 4]) {
      const s = newSaveData('hollow', 1);
      { s.shared.unlocks.gear = 0; s.shared.unlocks.weapon = 0; } // C.840: 장비·무기 해금 뒤 (해금 전엔 드롭 없음)
      const r = settleSpecialRun(s, { mode: 'daily', target: 'gearMat', star, battles: win3(), total: 3, quit: false }, NOW + star);
      const n = Object.values(r.items).reduce((a, b) => a + b, 0);
      expect(n).toBe(SX.daily.gearMat.materials[star - 1]);
      for (const [id, k] of Object.entries(r.items)) {
        expect(MATERIAL_IDS).toContain(id);
        expect(s.shared.items[id]).toBe(k);
      }
      expect(r.refine).toBe(SX.daily.gearMat.count[star - 1]);
      const rec = s.runLog.specialRuns.at(-1)!;
      expect(rec.items).toEqual(r.items);
      expect(rec.refine).toBe(r.refine);
      const line = specialRewardText(r, H);
      expect(line).toContain(`${H.refineStoneName} +${r.refine}`);
      for (const id of Object.keys(r.items)) expect(line).toContain(getMaterial(id)!.name);
    }
  });

  it('지거나 연습이면 보상 없음', () => {
    const s = newSaveData('hollow', 1);
    const lose = settleSpecialRun(s, { mode: 'daily', target: 'gearMat', star: 3, battles: [fake(true), fake(false)], total: 3, quit: false }, NOW);
    expect(lose.items).toEqual({});
    expect(lose.refine).toBe(0);
    const prac = settleSpecialRun(s, { mode: 'daily', target: 'gearMat', star: 3, battles: win3(), total: 3, quit: false, practice: true }, NOW);
    expect(prac.items).toEqual({});
    expect(prac.refine).toBe(0);
    for (const id of MATERIAL_IDS) expect(s.shared.items[id] ?? 0).toBe(0);
    expect(s.shared.refineStones).toBe(0);
  });
});
