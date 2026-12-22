// 밸런스 수치의 구조 타입

/** 숨은 피해 성향 한 칸 (GDD 8-1 v6.265, C.576 provisional) — kind 가 막는 능력치를 정하고, attack·hp 는 그 적의 공격·체력 배율(없으면 1) */
export interface FoeLeaning {
  kind: 'physical' | 'special' | 'endurance';
  attack?: number;
  hp?: number;
}

/** 자세 모드 수치 (GDD 12-4 천년혈전, C.460 provisional) — 아래 transcendentKits.<초월자>.modes.<모드> */
export interface TybwModeNumbers {
  stance: { switchSeconds: number; stackSeconds: number; stackMax: number; releaseAt: number };
  speedPerStack: number;
  powerPerStack: number;
  clones: { perChain: number; max: number };
  fixed: { attackSeconds: number; releaseAttackSeconds: number };
  hold: { perSecond: number; max: number };
  draw: { maxPower: number; fullSeconds: number; stackEverySeconds: number; stacks: number; breakSeconds: number; breakTaken: number };
  parry: { windowSeconds: number; stacks: number; power: number; ignoreDefense: number; stunSeconds: number };
  lanterns: { basicPower: number; max: number; perStacks: number; perPower: number; perStun: number; perTaken: number };
  blocks: Record<string, { weight: number; power: number; tiers: readonly number[] }>;
}
