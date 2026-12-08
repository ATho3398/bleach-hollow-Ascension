// 떠오르는 글자 겹침 비키기 (마스터AW 2026-12-08 '전투 지침!/협공! 글자 겹침 — 겹치면 위아래로 비키게', 버그 수정): floatNudgePx
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { floatNudgePx } from '../src/ui/bha/battle';

const B = { top: 0, bottom: 300 };
const box = (left: number, top: number, w = 60, h = 20) => ({ left, right: left + w, top, bottom: top + h });

describe('floatNudgePx', () => {
  it('안 겹치면 0', () => {
    expect(floatNudgePx(box(10, 100), [box(200, 100)], B)).toBe(0);
    expect(floatNudgePx(box(10, 100), [box(10, 140)], B)).toBe(0);
  });
  it('겹치면 덜 움직이는 쪽으로 — 아래가 가까우면 아래, 위가 가까우면 위', () => {
    expect(floatNudgePx(box(10, 110), [box(20, 100)], B)).toBe(12); // 앞 글자 bottom 120 + 틈 2 − 110
    expect(floatNudgePx(box(10, 90), [box(20, 100)], B)).toBe(-12); // 앞 글자 top 100 − 틈 2 − bottom 110
  });
  it('비킨 자리에 또 글자가 있으면 이어서 비킴 · 결과는 아무와도 안 겹침', () => {
    const others = [box(10, 100), box(10, 122)];
    const g = box(15, 105);
    const sh = floatNudgePx(g, others, B);
    const moved = { ...g, top: g.top + sh, bottom: g.bottom + sh };
    for (const o of others) expect(o.top >= moved.bottom || o.bottom <= moved.top).toBe(true);
  });
  it('위아래 끝 밖으로는 안 감', () => {
    const sh = floatNudgePx(box(10, 5), [box(10, 0, 60, 20)], { top: 0, bottom: 300 });
    expect(5 + sh).toBeGreaterThanOrEqual(0);
    expect(sh).toBeGreaterThan(0);
  });
  it('전투 화면이 새 글자 묶음마다 비키기를 건다 (기기 안 좌표)', () => {
    const v = readFileSync('src/ui/battleView.ts', 'utf8');
    expect(v).toContain('nudgeFloatGroup(floatGroup);');
    expect(v).toContain('floatNudgePx(group, others, { top: host.top, bottom: host.bottom }, 6)');
  });
});
