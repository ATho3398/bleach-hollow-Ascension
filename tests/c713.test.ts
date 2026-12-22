// 떠오르는 글자 겹침 비키기 (마스터AW 2026-12-08 '전투 지침!/협공! 글자 겹침 — 겹치면 위아래로 비키게', 버그 수정): floatNudgePx
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { floatNudgePx } from '../src/ui/bha/battle';
import { uiSource } from './helpers/uiSource';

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
    const v = uiSource('battleView');
    expect(v).toContain('nudgeFloatGroup(floatGroup);');
    expect(v).toContain('floatNudgePx(group, others, bounds, 6)');
  });
});

describe('도트 피해 숫자 ↔ 발동 글자 (마스터AW 2026-12-08 재지시 — 캡처에서 −12 가 사냥!, −37 이 협공! 을 덮음)', () => {
  it('pixNumReach: 도트 숫자는 상자 위로 떠오르며 커진다 — 닿는 거리 > 0, 같은 모양은 한 번만 잰다', async () => {
    const { pixNumReach } = await import('../src/ui/bha/pixNum');
    const spec = { look: 'simple', crit: false, text: '-12', size: 'normal', element: null, weak: false, seed: 1 } as never;
    const r = pixNumReach(spec);
    expect(r.up).toBeGreaterThan(10); // 상자(22px) 윗변 위로 약 29px
    expect(pixNumReach(spec)).toBe(r);
  });
  it('겹침 검사·묶음 쌓기·체력 막대 아래 끝이 닿는 거리를 쓴다', () => {
    const v = uiSource('battleView');
    expect(v).toContain('const boxes = mine.map(reachBox);');
    expect(v).toContain("!('pixDone' in c.dataset)");
    expect(v).toContain('const hpTop = enemyHp.root.isConnected');
    const b = readFileSync('src/ui/bha/battle.ts', 'utf8');
    expect(b).toContain('y + numSlack + reachUp');
    expect(b).toContain('number.dataset?.reachUp');
    expect(readFileSync('src/ui/bha/pixNum.ts', 'utf8')).toContain('host.dataset.reachUp = String(Math.ceil(reach.up));');
  });
});
