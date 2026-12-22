// C.938 (GDD 17-4): 테스트 패널 골드·영옥 직접 설정 — 0 이상 정수만, 틀리면 이유 한 줄 + 아무것도 안 바뀜
import { describe, expect, it } from 'vitest';
import { newSaveData } from '../src/game';
import { parseTestWallet, setTestWallet, TEST_WALLET_MAX } from '../src/engine/testMode';

describe('테스트 모드 골드·영옥 설정', () => {
  it('넣은 숫자가 그대로 가진 양이 된다 (0·최대·쉼표 포함)', () => {
    const s = newSaveData('hollow', 0);
    s.shared.tradeCoins = 500;
    expect(setTestWallet(s, { gold: '1,234', jade: '0' })).toBeNull();
    expect([s.shared.tradeCoins, s.shared.jade]).toEqual([1234, 0]);
    expect(setTestWallet(s, { gold: '0', jade: String(TEST_WALLET_MAX) })).toBeNull();
    expect([s.shared.tradeCoins, s.shared.jade]).toEqual([0, TEST_WALLET_MAX]);
  });
  it('잘못된 값은 이유를 주고 둘 다 그대로 둔다', () => {
    const s = newSaveData('hollow', 0);
    s.shared.tradeCoins = 7;
    s.shared.jade = 8;
    for (const bad of ['', '-1', '1.5', 'abc', '1e5', String(TEST_WALLET_MAX + 1)]) {
      expect(parseTestWallet(bad).ok, bad).toBe(false);
      expect(setTestWallet(s, { gold: bad, jade: '1' }), bad).toMatch(/^골드: /);
      expect(setTestWallet(s, { gold: '1', jade: bad }), bad).toMatch(/^영옥: /);
      expect([s.shared.tradeCoins, s.shared.jade]).toEqual([7, 8]);
    }
  });
});
