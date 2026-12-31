// 미니게임 — 아직 게임 안에 자리가 없는 것들 (GDD 17-4 테스트 모드에서만 연다)
// 임시값(provisional): 여기 값은 확정이 아니다. BALANCE.provisional.<키> 로 읽는다 — 키를 더하면 ../balance.ts 목록에도 한 줄 더한다.

import { patchTree } from '../patch/runtime';

export const MINIGAME = {
  /** 피하기 (C.1009, 사용자 2026-12-31): 왼쪽 적의 바라·세로를 세 줄에서 피하며 검기로 적 체력을 깎는다. 단계별 배열은 index 0 = 1단계. 내 능력치·장비와 무관 */
  dodge: {
    /** 적 체력 (맞은 횟수, 단계별) */
    enemyHits: [14, 14, 14, 14],
    /** 목숨 */
    lives: 3,
    /** 공격 게이지가 차는 시간 (초) */
    chargeSeconds: 1.2,
    /** 맞은 뒤 무적 (초) */
    safeSeconds: 0.7,
    /** 처음 빠르기 (칸/초, 단계별) */
    speedStart: [3.6, 4.0, 4.4, 4.8],
    /** 20초 때 빠르기 (칸/초, 단계별). 그 뒤로도 같은 기울기로 계속 빨라진다 */
    speedAt20: [5.4, 6.0, 6.5, 7.0],
    /** 바라가 나올 확률 (세로 칸마다, 단계별) */
    baraChance: [0.45, 0.52, 0.58, 0.64],
    /** 같은 세로 칸에 둘째 바라가 붙을 확률 (단계별) */
    pairChance: [0.15, 0.25, 0.35, 0.45],
    /** 첫 바라가 내 줄을 노릴 확률 */
    aimChance: 0.55,
    /** 한 줄에 화면 안 바라 최대 개수 */
    perLane: 3,
    /** 바라 배치가 늘 남겨 두는 한 줄 옮길 시간 (초, 단계별) */
    moveSeconds: [0.5, 0.45, 0.4, 0.35],
    /** 화면 칸 수: 바라가 나오는 자리 · 적이 맞는 자리 · 내 뒤 */
    spawnAt: 6, enemyAt: 6.6, behind: 0.8,
    /** 바라가 부딪히는 폭 (내 자리에서 앞뒤 칸) */
    hitHalf: 0.3,
    /** 검기 빠르기 (칸/초) */
    waveSpeed: 24,
    /** 세로: 적 체력이 이 비율 이하부터 · 경고 시간(초, 단계별) · 맞는 시간(초) */
    cero: { hpShare: 0.5, warnSeconds: [1, 1, 0.9, 0.8], beamSeconds: 0.25 },
    /** 세로 오스큐라스: 적 체력이 이 비율 이하부터 · 경고 시간(초, 이 안에 검기가 맞으면 중단) · 나올 확률(처음은 꼭) · 직전·도중 바라 확률 배율과 직전 시간(초) */
    oscuras: { hpShare: 0.3, warnSeconds: 1, share: 0.75, baraRate: 0.2, quietSeconds: 1.4 },
    /** 경고 공격 사이 간격 (초, 단계별 [최소, 최대]) · 체력 구간에 들어선 뒤 첫 경고까지(초) */
    specialGap: [[2.0, 2.5], [1.8, 2.3], [1.6, 2.1], [1.5, 1.9]], firstSpecial: 0.6,
  },
} as const;

patchTree('balance/minigame', MINIGAME); // 툴에서 고친 값(config/patch/patch.json)을 얹는다 — 맨 끝에 둔다 (C.976, GDD 17-5)
