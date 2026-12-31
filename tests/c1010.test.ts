// C.1010 (GDD 8-5): 만해 구상화 필드의 칼이 땅에 꽂혀 보인다 — 자리·묻히는 비율은 종족 설정
import { describe, expect, it } from 'vitest';
import { FACTIONS, getFaction } from '../src/data/factions';
import { buryPoint } from '../src/ui/ascensionTrialView';

/** w×h 투명 그림에 점을 찍는다 */
const art = (w: number, h: number, on: (x: number, y: number) => boolean): Uint8ClampedArray => {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y)) d[(y * w + x) * 4 + 3] = 255;
  return d;
};

describe('꽂힌 칼', () => {
  it('곧은 칼: 날 끝에서 전체 길이의 20% 위, 칼 폭 가운데가 묻힌 자리', () => {
    const p = buryPoint(art(120, 20, (x, y) => x >= 10 && x < 111 && y >= 8 && y < 12), 120, 0.2);
    expect(p).toEqual({ x: 90.5, y: 10, gripX: 10.5, gripY: 10 });
  });
  it('휜 칼: 가로가 아니라 칼을 따라 잰다', () => {
    // 가로 60 + 45° 로 꺾인 40칸(길이 약 57) — 20% ≈ 23 → 꺾인 쪽에서 가로 약 17
    const p = buryPoint(art(100, 60, (x, y) => (x < 60 ? y === 5 : y === 5 + (x - 59))), 100, 0.2);
    expect(p.x).toBeGreaterThan(81);
    expect(p.x).toBeLessThan(85);
    expect(p.y - 5.5).toBeCloseTo(p.x - 59.5, 6);
  });
  it('빈 그림도 깨지지 않는다', () => expect(buryPoint(new Uint8ClampedArray(40), 5, 0.2).x).toBe(0));
  it('묻히는 비율은 모두 15~25%, 바닥은 뒤 ≥ 앞', () => {
    for (const f of FACTIONS) {
      const { ground: [far, near], swords = [], plant } = f.ascension.trial;
      expect(far).toBeGreaterThanOrEqual(near);
      for (const w of swords) {
        const b = w.bury ?? plant!.bury;
        expect(b, w.art).toBeGreaterThanOrEqual(0.15);
        expect(b, w.art).toBeLessThanOrEqual(0.25);
      }
    }
  });
  it('사신 필드 바닥은 울타리 아래(배경 바닥 = 아래 21%)', () => expect(getFaction('shinigami').ascension.trial.ground[0]).toBeLessThan(21));
});
