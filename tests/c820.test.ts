// C.820 (GDD 9-4 v6.538): 펫 강화 — 이름 '펫 공격력'·'펫 공격 속도' · 고유 특성 한 축(수치·속도 같이) · [펫 강화] 일괄 창 · 세이브 134 → 135
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { BALANCE } from '../src/config/balance';
import { grantPet, newPetState, petUniqueNumbers, petUniqTracks, petUpgradeCost, petUpgradeCostTo, petUpsFrom, PET_UP_KEYS } from '../src/engine/pet';
import { migrateSave, newSaveData, SAVE_FORMAT_VERSION, SAVE_MIGRATIONS } from '../src/game';
import { upgradePetBulk } from '../src/inventory';
import { petUpName } from '../src/ui/petView';

const PX = BALANCE.provisional.pets;

describe('C.820 펫 강화 축', () => {
  it('축 = 펫 공격력·펫 공격 속도·고유 특성 (이름)', () => {
    expect([...PET_UP_KEYS]).toEqual(['atk', 'spd', 'uniq']);
    expect(PET_UP_KEYS.map((k) => petUpName('pet-kon', k))).toEqual(['펫 공격력', '펫 공격 속도', '고유 특성']);
  });
  it('고유 특성 한 단계 = 수치·속도 같이, 최대 = 옛 두 축 끝(수치 ×1.8 · 속도 ×1.6)', () => {
    const a = petUniqueNumbers({ id: 'pet-kukkapuro', level: 1 })!;
    const m = petUniqueNumbers({ id: 'pet-kukkapuro', level: 1, up: { uniq: PX.upgrade.uniq.max } })!;
    expect(m.value).toBeCloseTo(a.value * (1 + 0.08 * 10));
    expect(m.duration).toBeCloseTo(a.duration * (1 + 0.06 * 10));
    expect(m.every).toBeCloseTo(a.every / (1 + 0.06 * 10));
  });
  it('한 단계 비용 = 그 펫에 있는 옛 축 수 × 옛 비용 (쿠카푸로 2 · 요루이치·까마귀 속도만 1 · 콘 수치만 1)', () => {
    expect(petUniqTracks('pet-kukkapuro')).toBe(2);
    expect(petUniqTracks('pet-yoruichi')).toBe(1);
    expect(petUniqTracks('pet-gold')).toBe(1);
    expect(petUniqTracks('pet-kon')).toBe(1);
    expect(petUpgradeCost('uniq', 3, 'pet-kukkapuro')).toBe(2 * (PX.upgrade.costBase + 3 * PX.upgrade.costStep));
    expect(petUpgradeCost('uniq', 3, 'pet-kon')).toBe(PX.upgrade.costBase + 3 * PX.upgrade.costStep);
    expect(petUpgradeCost('uniq', PX.upgrade.uniq.max, 'pet-kon')).toBeNull();
    expect(petUpgradeCostTo('atk', 0, 3)).toBe(3 * PX.upgrade.costBase + 3 * PX.upgrade.costStep);
  });
  it('일괄 강화: 합계 골드 한 번에 · 모자라면 아무것도 안 함 · 런 로그 단계마다', () => {
    const s = newSaveData('shinigami', 0);
    grantPet(s.shared.pets, 'pet-kukkapuro', 1);
    const need = petUpgradeCostTo('atk', 0, 5)! + petUpgradeCostTo('uniq', 0, 2, 'pet-kukkapuro')!;
    s.shared.tradeCoins = need - 1;
    expect(upgradePetBulk(s, 'pet-kukkapuro', { atk: 5, uniq: 2 }).ok).toBe(false);
    expect(s.shared.pets.owned['pet-kukkapuro']!.up).toEqual({ atk: 0, spd: 0, uniq: 0 });
    s.shared.tradeCoins = need;
    expect(upgradePetBulk(s, 'pet-kukkapuro', { atk: 5, uniq: 2 })).toEqual({ ok: true, gold: need });
    expect(s.shared.tradeCoins).toBe(0);
    expect(s.shared.pets.owned['pet-kukkapuro']!.up).toEqual({ atk: 5, spd: 0, uniq: 2 });
    expect(s.runLog.pets.filter((r) => r.kind === 'upgrade')).toHaveLength(7);
  });
});

describe('C.820 세이브 134 → 135', () => {
  it('옛 uval·uspd → uniq = 둘 중 큰 단계 (펫 · 원정 중간 저장)', () => {
    expect(SAVE_FORMAT_VERSION).toBe(142) // C.919 형식 142 (옛 141) // C.915 형식 141;
    expect(petUpsFrom({ atk: 3, spd: 1, uval: 4, uspd: 7 })).toEqual({ atk: 3, spd: 1, uniq: 7 });
    const s = newSaveData('hollow', 0);
    const raw = JSON.parse(JSON.stringify(s));
    raw.meta.format = 134;
    raw.shared.pets.owned = { 'pet-kon': { laps: 0, gotAt: 1, up: { atk: 2, spd: 0, uval: 5, uspd: 0 }, slots: [null, null, null] } };
    raw.activeExpedition = { exp: { pet: { id: 'pet-kon', level: 1, up: { atk: 2, spd: 0, uval: 5, uspd: 3 } } } };
    SAVE_MIGRATIONS[134]!(raw);
    expect(raw.shared.pets.owned['pet-kon'].up).toEqual({ atk: 2, spd: 0, uniq: 5 });
    expect(raw.activeExpedition.exp.pet.up).toEqual({ atk: 2, spd: 0, uniq: 5 });
    const m = migrateSave(JSON.parse(JSON.stringify({ ...raw, activeExpedition: null })))!;
    expect(m.meta.format).toBe(142); // C.919 형식 142 (옛 141)
    expect(m.shared.pets.owned['pet-kon']!.up).toEqual({ atk: 2, spd: 0, uniq: 5 });
    void newPetState;
  });
});

describe('C.820 화면', () => {
  it('펫 창 = 값만 + [펫 강화] 하나 · 일괄 창 = 공용 목표 버튼 · 토큰만', () => {
    const v = readFileSync('src/ui/petView.ts', 'utf8');
    expect(v).toContain("key: 'pet-enhance', label: () => '펫 강화'");
    expect(v).toContain('export function openPetBulk(');
    expect(v).toContain('bulkPick({ value: target[k], min: o.up[k], max'); // C.836: 목표 버튼 줄 = 공용 bulkPick (무기·붕옥과 같은 부품)
    expect(v).not.toContain('upgradePetWithGold');
    const css = readFileSync('src/ui/bha/screens-lcd.css', 'utf8');
    const blk = css.slice(css.indexOf('/* C.820 (GDD 9-4 v6.538)'));
    expect(blk).toContain('.bha-petbulk {');
    expect(blk).not.toMatch(/#[0-9a-f]{3,6}\b|rgb\(/i);
  });
});
