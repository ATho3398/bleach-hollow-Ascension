// C.961 진화체 격차 줄이기 (GDD 8절): 같은 몸 비교로 맞춘 값이 지켜야 하는 규칙 — 사용자 확정값·평타형 대가·해방 2배 원칙
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { evoNumsOf } from '../src/data/evolution/uniques';

const PB = BALANCE.provisional.physBlocks;
describe('진화체 격차 줄이기', () => {
  it('사용자 확정값은 밸런스 조정으로 안 바뀐다: 추파카브라 저장 100%·×1 · 에스카라바호 재생 12초·평타당 0.5초 · 소로 여우불 2.5초·5개', () => {
    expect(evoNumsOf('t4:blood:physical', 'hollow')).toMatchObject({ store: 1, useMult: 1 });
    expect(evoNumsOf('t4:earth:physical', 'hollow')).toMatchObject({ regrow: 12, cut: 0.5 });
    expect(evoNumsOf('t4:fire:physical', 'hollow')).toMatchObject({ seconds: 2.5, need: 5 });
  });
  it('물리 몸 피해 배율: 혈이 가장 크고 나머지는 1 미만, 불은 다시 0.76 아래로 안 내려간다 (0.72 = 6~8챕터 19~27%)', () => {
    const { blood, ...rest } = PB.damageByElement;
    for (const v of Object.values(rest)) { expect(v).toBeLessThan(1); expect(v).toBeLessThan(blood!); }
    expect(PB.damageByElement.fire).toBeGreaterThanOrEqual(0.76);
  });
  it('흙 방어막이 다시 넘치지 않는다 (옛 20%·7%·15% = 6~8챕터 100%)', () => {
    expect(evoNumsOf('t4:earth:physical', 'hollow').shield).toBeLessThanOrEqual(0.06);
    expect(evoNumsOf('t4:earth:special', 'hollow').s3).toBeLessThanOrEqual(0.04);
    expect(evoNumsOf('t4:earth:mixed', 'shinigami').cap).toBeLessThanOrEqual(0.06);
  });
});
