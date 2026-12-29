// 칸별 가드 예외 (C.989): 적힌 칸의 적힌 끝만 바뀌고, 다른 칸·다른 끝은 원래 기준 그대로
import { describe, expect, it } from 'vitest';
import { guardBand } from '../scripts/lib/guardExceptions';

describe('칸별 가드 예외', () => {
  it('적힌 끝만 바뀐다', () => {
    expect(guardBand('사다리 L6 boss', 0.55, 0.7)).toEqual([0.55, 0.78]);
    expect(guardBand('사다리 L13 boss', 0.55, 0.76)).toEqual([0.52, 0.76]);
    expect(guardBand('원소별 처치 시간 3단계 일반', 0.89, 1.11)).toEqual([0.87, 1.11]);
  });
  it('적히지 않은 칸은 그대로', () => {
    expect(guardBand('사다리 L5 boss', 0.55, 0.7)).toEqual([0.55, 0.7]);
    expect(guardBand('스토리 normal 7-3', -0.25, 0.25)).toEqual([-0.25, 0.25]);
  });
});
