// 밸런스 버전 출력과 구간 소요 시간(stderr) 찍기

import { BALANCE_VERSION } from '../../src/config/balance';

/** 첫 줄 출력 + 구간 머리글마다 누적 초를 stderr 에 */
export function startLog(): void {
  console.log(`밸런스 버전 ${BALANCE_VERSION}`);
  // 구간 소요 시간 (C.108): 구간 머리글('\n' 으로 시작하는 줄)마다 stderr 에 누적 초를 찍는다. stdout 출력·가드 판정은 그대로
  const T0 = Date.now();
  const origLog = console.log.bind(console);
  console.log = (...a: unknown[]): void => {
    if (typeof a[0] === 'string' && a[0].startsWith('\n')) process.stderr.write(`[${((Date.now() - T0) / 1000).toFixed(0)}s] ${a[0].trim().split('\n')[0]!.slice(0, 60)}\n`);
    origLog(...a);
  };
}
