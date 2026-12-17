// C.771 (GDD 9-1 v6.501, 사용자 2026-12-09 "손잡이엔 반짝 넣으라 한적도 없는데 반짝이고, 정작 코등이는 반짝 사라짐. 패치해"):
// 무기 강화 팝업 연출 — 손잡이 = 없음(정지 그림) · 코등이 = 있음(국화 코등이 광택, 움직이는 PNG) · 칼날·메인 카타나 = 그대로 있음
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const file = (n: string) => readFileSync(new URL(`../public/art/${n}`, import.meta.url));
/** 움직이는 PNG(acTL) 이고 장 수가 2장 이상인가 */
const animated = (n: string) => {
  const b = file(n), i = b.indexOf(Buffer.from('acTL'));
  return i >= 0 && b.readUInt32BE(i + 4) > 1;
};

describe('무기 부위 그림 연출 있음/없음', () => {
  it('손잡이 = 연출 없음(정지 그림)', () => {
    expect(animated('weapon-tsuka.png')).toBe(false);
  });
  it('코등이 = 연출 있음(64×64, 첫 장 = 옛 정지 그림과 같은 모양)', () => {
    expect(animated('weapon-guard.png')).toBe(true);
    const b = file('weapon-guard.png');
    expect([b.readUInt32BE(16), b.readUInt32BE(20)]).toEqual([64, 64]);
  });
  it('칼날(사신·호로)·메인 카타나(사신·호로) = 연출 있음', () => {
    for (const n of ['weapon-blade-dark.png', 'weapon-blade-white.png', 'weapon-katana-dark.png', 'weapon-katana-white.png']) expect(animated(n)).toBe(true);
  });
});
