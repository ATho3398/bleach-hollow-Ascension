// C.824 (GDD 12-3 v6.542, 사용자 2026-12-10 "붕옥 강화도 장비 강화처럼 수정 ㄱㄱ. 지금 막 강화창 들어가서 진행방식이 서로 다르잖아."):
// 붕옥 트랙 강화 = 무기 부위 강화와 같은 흐름 — 재료 칸 누름 → 공용 강화 팝업([강화 n강][일괄 강화]) → 일괄 = 공용 일괄 강화 창(목표 강까지 그 트랙만)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { developGate, developHogyoku, developHogyokuTo, developReach, type SaveData } from '../src/game';
import { newTestSave } from '../src/engine/testMode';
import { trackCostSum } from '../src/engine/transcend';
import { uiSource } from './helpers/uiSource';

const HX = BALANCE.provisional.hogyoku;
const NOW = 1_800_000_000_000;
function opened(soul: number, lv = 0, resonance = true): SaveData {
  const s = newTestSave('hollow', NOW);
  s.hogyoku.resonance = resonance;
  s.hogyoku.tracks.soul = lv;
  s.shared.soulCrystals = soul;
  return s;
}

describe('붕옥 일괄 강화 계산 (엔진)', () => {
  it('갈 수 있는 최고 = 재료 한도 (한 강 더는 못 감) · 최대 50강', () => {
    expect(developReach(opened(1e6), 'soul')).toBe(HX.trackMax);
    expect(developReach(opened(0, 7), 'soul')).toBe(7);
    for (const [have, lv] of [[19, 18], [275, 19], [100, 3], [5, 30]] as const) {
      const s = opened(have, lv);
      const r = developReach(s, 'soul');
      expect(trackCostSum('soul', lv, r)).toBeLessThanOrEqual(have);
      if (r < HX.trackMax) expect(trackCostSum('soul', lv, r + 1)).toBeGreaterThan(have);
    }
  });
  it('공명 전 = 25강까지 (재료가 넉넉해도)', () => {
    expect(developReach(opened(1e6, 10, false), 'soul')).toBe(HX.trackHalf);
    expect(developReach(opened(1e6, HX.trackHalf, false), 'soul')).toBe(HX.trackHalf);
  });
  it('일괄 결과 = 1강 반복 결과와 같다 (강·재료·런 로그)', () => {
    const a = opened(500, 4), b = opened(500, 4);
    const r = developHogyokuTo(a, 'soul', 20, NOW);
    for (let i = 4; i < 20; i++) expect(developHogyoku(b, 'soul', NOW)).not.toBeNull();
    expect(r).toMatchObject({ ok: true, from: 4, level: 20, spent: trackCostSum('soul', 4, 20) });
    expect(a.hogyoku).toEqual(b.hogyoku);
    expect(a.shared.soulCrystals).toBe(b.shared.soulCrystals);
    expect(a.slotLog.hogyokuDev).toEqual(b.slotLog.hogyokuDev);
  });
  it('목표가 한도 밖·틀림·막힘이면 아무것도 안 바뀐다', () => {
    const s = opened(30, 2);
    const reach = developReach(s, 'soul');
    const before = JSON.stringify(s);
    expect(developHogyokuTo(s, 'soul', reach + 1, NOW)).toEqual({ ok: false, reason: 'target' });
    expect(developHogyokuTo(s, 'soul', 2, NOW)).toEqual({ ok: false, reason: 'target' });
    expect(developHogyokuTo(s, 'soul', 2.5, NOW)).toEqual({ ok: false, reason: 'target' });
    expect(JSON.stringify(s)).toBe(before);
    const max = opened(1e6, HX.trackMax);
    expect(developHogyokuTo(max, 'soul', HX.trackMax, NOW)).toEqual({ ok: false, reason: 'max' });
    expect(developGate(opened(0, 3), 'soul').missing).toContain('short');
    expect(developHogyokuTo(opened(0, 3), 'soul', 4, NOW)).toEqual({ ok: false, reason: 'short' });
  });
});

describe('같은 흐름·같은 부품 (화면)', () => {
  const hv = readFileSync('src/ui/hogyokuView.ts', 'utf8');
  const wv = readFileSync('src/ui/weaponView.ts', 'utf8');
  const pop = readFileSync('src/ui/bha/enhancePopup.ts', 'utf8');
  it('무기 부위·붕옥 트랙 모두 공용 강화 팝업(openEnhancePopup + enhanceInfoBox) · 일괄 = 공용 일괄 강화 창', () => {
    for (const v of [hv, wv]) for (const k of ['openEnhancePopup(', 'enhanceInfoBox(', 'bulkEnhanceDialog(', 'stepBox(']) expect(v).toContain(k);
    expect(hv).toContain("act: 'hogyoku-enhance'");
    expect(wv).toContain("act: 'weapon-enhance'");
    expect(hv).toContain('fmt: (n) => `${n}강`');
  });
  it('옛 [강화하기] → 별도 창 · 세 트랙 일괄(확인 창) 흐름 삭제', () => {
    expect(hv).not.toContain('export function developDialog(');
    expect(hv).not.toContain("'강화하기'");
    expect(hv).not.toContain('onDevelopAll');
    const app = uiSource('app');
    expect(app).toContain('developHogyokuTo(s, track, target)');
    expect(app).not.toContain('onDevelopAll');
  });
  it('[강화 +n][일괄 강화] 두 버튼 = 같은 줄·같은 폭(값이 바뀌어도 자리 그대로) · 강화 뒤 팝업 열린 채 제자리 다시 그림', () => {
    expect(pop).toContain("const acts = h('div', 'bha-wpacts');");
    const css = readFileSync('src/ui/bha/screens-lcd.css', 'utf8');
    expect(css).toMatch(/\.bha-wpacts \{[^}]*grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\)/);
    expect(css).toMatch(/\.bha-wpacts > \.bha-btn \{[^}]*white-space: nowrap/);
    expect(hv).toContain('pop?.refresh();');
    expect(wv).toContain('modal?.refresh();');
  });
  it('종족 분기 없음 · CSS 토큰만', () => {
    for (const v of [hv, pop]) expect(v).not.toMatch(/factionId\s*===|faction\.id\s*===/);
    const css = readFileSync('src/ui/bha/screens-lcd.css', 'utf8').split('\n').filter((l) => /bha-wpzoom__icon|bha-hogyoku-main \.bha-lcdpage__body|bha-wpacts/.test(l)).join('\n');
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i);
  });
});

describe('C.836 목표 버튼 줄 공용 (무기·붕옥·펫)', () => {
  it('bulkPick 하나 — 일괄 강화 창과 펫 강화 창 모두 같은 함수', () => {
    const b = readFileSync('src/ui/bha/bulkEnhance.ts', 'utf8');
    const pv = readFileSync('src/ui/petView.ts', 'utf8');
    expect(b).toContain('export function bulkPick(');
    expect(b).toContain('const pick = bulkPick({ value: min, min, max, fmt,');
    expect(pv).toContain('bulkPick({');
    expect(pv).not.toContain('BULK_STEPS');
  });
});
