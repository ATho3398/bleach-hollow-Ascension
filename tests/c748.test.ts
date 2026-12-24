// C.748 (GDD 9-1 v6.478, 사용자 2026-12-09 "무기 강화 한 100강으로 하자. 수치는 지금꺼 100에 맞춰서 쪼개" · "강화수치를 왜 게이지로 보여주는거야" ·
// "제련석 표기 장난치냐 0/1이 되야지 ㅅㅂ 골드는 잘써놓고"): 무기 부위 100강 · 세이브 ×10 · 막대 삭제 · 재료 칩 '가진 것 / 필요'
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { ENGRAVE_SLOTS, weaponCostTo, weaponEnhanceCost, weaponPartStats } from '../src/engine/weapon';
import { migrateSave, newSaveData, SAVE_FORMAT_VERSION } from '../src/game';
import { weaponPartText } from '../src/weapon';

const W = BALANCE.provisional.weapon;
const EVO = { tierIndex: 3, formId: 't4:fire:physical' };

describe('무기 100강', () => {
  it('최대 100 · 옛 +n 효과 = 새 +10n 효과 · 사이 단계는 선형(+51 칼날 = +5.1%)', () => {
    expect(W.maxLevel).toBe(100);
    expect(weaponPartStats('blade', 50, EVO, 'hollow').damage).toBeCloseTo(0.05);
    expect(weaponPartStats('blade', 100, EVO, 'hollow').damage).toBeCloseTo(0.1);
    expect(weaponPartStats('guard', 100, EVO, 'hollow').blockShare).toBeCloseTo(0.1);
    const s = newSaveData('hollow', 0);
    s.weapon.parts.blade = 51;
    expect(weaponPartText(s, 'blade', () => '')).toBe('피해 +5.1%');
  });
  it('각인 칸 = 처음부터 3칸 (C.796 — 옛 +10·+50·+100 각인 부위 강화 삭제)', () => {
    expect(W.engraveSlots).toBe(3);
    expect(ENGRAVE_SLOTS).toBe(3);
  });
  it('0→100 총비용 = 옛 0→10 총비용 × 골드 25(골드 80×55×25 · 제련석 55, C.915)', () => {
    expect(weaponCostTo(100)).toEqual({ gold: 80 * 55 * 25, stones: 55 });
    const sum = Array.from({ length: 100 }, (_, i) => weaponEnhanceCost(i)!).reduce((a, c) => ({ gold: a.gold + c.gold, stones: a.stones + c.stones }), { gold: 0, stones: 0 });
    expect(sum).toEqual({ gold: 110000, stones: 55 });
    expect(weaponEnhanceCost(100)).toBeNull();
  });
  it('형식 126 → 127: 부위 단계·강화 기록 level ×10 (→ 132: 각인 부위 삭제·환급·3칸)', () => {
    expect(SAVE_FORMAT_VERSION).toBe(156) // C.919 형식 142 (옛 141) // C.915 형식 141; // C.820 형식 135 (옛 134) // C.798 형식 134 (옛 133) // C.792 형식 132 (옛 131) // C.777 형식 131 (옛 130) // C.767 형식 130 (옛 129) // C.755 형식 129 (옛 128) // C.751 형식 128 (옛 127)
    const s = newSaveData('hollow', 0) as unknown as Record<string, any>;
    s.meta.format = 126;
    s.weapon = { parts: { handle: 4, guard: 2, blade: 10, engrave: 5 }, engraves: ['eg:atk:rare', null] };
    s.runLog.weapon = [{ at: 1, factionId: 'hollow', kind: 'enhance', part: 'blade', level: 10, gold: 800, stones: 10 }];
    const coins0 = s.shared.tradeCoins as number, stones0 = s.shared.refineStones as number;
    const m = migrateSave(JSON.parse(JSON.stringify(s)))!;
    expect(m.weapon).toEqual({ parts: { handle: 40, guard: 20, blade: 100 }, engraves: ['eg:atk:rare', null, null] });
    expect([m.shared.tradeCoins - coins0, m.shared.refineStones - stones0]).toEqual([weaponCostTo(50).gold, weaponCostTo(50).stones]); // 옛 각인 +5 → +50 까지 쓴 재화 환급 (C.796)
    expect(m.runLog.weapon[0]).toMatchObject({ level: 100, gold: 800, stones: 10 });
  });
  it('팝업: 단계 막대 없음 · 재료 칩 = 이름 가진 것 / 필요, 골드 칩 = 필요 / 가진 것', () => {
    const v = readFileSync(new URL('../src/ui/weaponView.ts', import.meta.url), 'utf8') + readFileSync(new URL('../src/ui/bha/enhancePopup.ts', import.meta.url), 'utf8'); // C.824 공용 강화 팝업
    expect(v).not.toContain('bha-wppips');
    expect(v).toContain("if (material) c.append(icon(iconId), h('b', 'bha-num', `${label} ${numText(have)}`), h('small', '', `/ ${numText(need)}`));");
    expect(v).toContain("else c.append(icon(iconId), h('b', 'bha-num', numText(need)), h('small', '', `/ ${numText(have)}`));");
  });
});
