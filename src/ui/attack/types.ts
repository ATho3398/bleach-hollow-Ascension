// 연출기 타입·도형 (attackFx.ts 에서 나눔, C.940)

import type { CombatEvent } from '../../engine/combat';
import type { AttackFxKind, FamilyMotionKind, PixelFxStage } from '../../engine/faction';
import type { AnimAction } from '../../data/art/anim';
import type { PixelFxSheet } from '../bha/pixelFx';
import type { PixelBodySlot, PixelPlan } from '../pixelAttack';
import type { AnimPlayer } from '../bha/animPlayer';
import type { AttackCue, Side, FamilyFxSpec } from './cue';
import type { FxMode } from './plan';

// ───────────────────────── DOM 구동 ─────────────────────────

export interface AttackActor {
  /** 돌진하는 쪽 바깥 요소 */
  root: HTMLElement;
  /** 피격 연출을 받는 안쪽 요소 (잔상의 원본이기도 하다) */
  body: HTMLElement;
  /** 돌진 방향: 상대가 오른쪽이면 +1 */
  dir: 1 | -1;
  /** 프레임 애니 재생기 (GDD 26장). 있는 동작만 애니로 돌고, 없는 동작은 아래 기존 연출(몸통박치기·흔들림)을 쓴다 */
  anim?: AnimPlayer | null;
}

/** 맞았을 때 '맞음' 동작을 재생해도 되는 지금 동작: 정지·대기·이동·맞음 중일 때만 (GDD 117장 2 — 공격·특수 모션은 끊지 않는다) */
export function canPlayHitAnim(playing: AnimAction | null): boolean {
  return playing === null || playing === 'idle' || playing === 'move' || playing === 'hit';
}

/** 이 연출에 쓸 프레임 동작: 필살·계열 공격·강공격은 skill, 그 밖은 attack. 그 동작이 없으면 null(= 기존 연출. 다른 동작으로 대신하지 않는다) */
export function animActionOf(cue: Pick<AttackCue, 'ult' | 'fx' | 'tier'>, has: (a: 'attack' | 'skill') => boolean): 'attack' | 'skill' | null {
  const a = cue.ult || cue.fx || cue.tier === 'special' ? 'skill' : 'attack';
  return has(a) ? a : null;
}

export interface AttackFxDriver {
  /** 사건을 연출로 바꿔 큐에 넣는다. 연출이 필요 없는 사건이면 false */
  react(e: CombatEvent, extra?: Pick<AttackCue, 'windup' | 'onLand' | 'hitInMs' | 'bodyWindup' | 'guardedAt' | 'startNow'>): boolean;
  /** 블록 몸동작 시작 (엔진 block-motion, GDD 7-2 절충안): 그 블록의 연결 동작을 rate 배속·앞 trim 초 잘라 재생 */
  blockMotion(id: number, rate: number, trimSec: number, /** 시작부터 몸 타격까지(초, 엔진 block-motion hit — GDD 7절 v6.320 늘인 준비 동작 끝, C.610) */ hitSec?: number, /** 타격 뒤 타격 자세 멈춤(초, C.610) */ holdSec?: number): void;
  /** 재생 중인 블록 몸동작 빨리 감기 (엔진 motion-hasten) */
  hastenMotion(id: number, rate: number): void;
  /** 배속(1~4) 바꾸기: 재생 중인 연출도 따라간다 */
  setSpeed(speed: number): void;
  /** 일시정지/재개: 재생 중인 연출을 멈췄다 이어간다 */
  setPaused(on: boolean): void;
  /** 방식 바꾸기(설정·모션 줄이기) */
  setMode(mode: FxMode): void;
  /** 공격 연출 없이 이름만 크게 (C.1002 허무형 오리지널 블록) */
  showName(n: { name: string; sub?: string; stage?: number }): void;
  /** 도트 시트 한 장을 맞는 쪽(side) 몸 위에 한 번 (C.584 진화체 능력 발동 연출 — 흙 '지각 파열' 임시). 시트가 아직 없거나 번쩍임 방식이면 건너뛴다(false) */
  burst(sheet: string, element: string | null, side: Side, scale?: number): boolean;
  /** 재생 중인 연출을 모두 지우고 큐를 비운다 */
  destroy(): void;
}

export interface AttackFxOptions {
  player: AttackActor;
  enemy: AttackActor;
  top: number;
  mode: FxMode;
  /** 길이 단위 배율 (화면 배율). 기본 1 */
  unit?: () => number;
  /** 돌진 거리 상한(px, 레이아웃 기준). 없으면 간격 × REACH_RATIO 그대로 (적에게 붙는다) */
  maxReach?: () => number;
  /** 계열 효과(자국·투사체·광선)와 기술 이름을 그리는 레이어 (장면 위, 조작을 막지 않는다). 없으면 효과 없이 움직임만 */
  layer?: HTMLElement;
  /** 계열 id → 연출 종류 (종족 설정 families[].fx) */
  familyFx?: (familyId: string, stage: number) => FamilyFxSpec | null | undefined;
  /** 적 강공격 도트 연출 (강적 = 빨간 세로, GDD 227장). 없으면 옛 돌진 */
  heavyPixel?: PixelFxStage | null;
  /** 사건 → 크게 띄울 기술 이름 (없으면 null) */
  nameOf?: (e: CombatEvent) => { name: string; sub?: string; ult?: boolean } | null;
  /** 이름 → 이미 받아 둔 도트 시트 (pixelFx.ts readyPixelFx). 없으면 그 이펙트는 건너뛴다 */
  pixelSheet?: (name: string) => PixelFxSheet | null;
  /** 치는 쪽 몸동작 칸: 종이인형 남·여 / 프레임 그림 (블록 연결 동작을 고른다) */
  bodySlot?: () => PixelBodySlot;
  /** 3단계 계열 공격의 화면 흔들림 (설정에서 흔들림을 끄면 호출하는 쪽이 무시한다) */
  shake?: () => void;
  /** 맞는 쪽 반응이 실제로 일어난 순간(타격 프레임) 알림 — 테스트 모드 실측용(GDD 224장, C.367). 평소 없음 */
  onHitFrame?: (side: Side, guarded: boolean, tier: string) => void;
  /** 치는 쪽 동작이 타격 프레임에 닿은 순간 알림 — 테스트 모드 실측용(GDD 224장, C.367). 평소 없음 */
  onSwingFrame?: (side: Side, tier: string) => void;
  /** 블록 모션 기준 길이(초) (GDD 7절 v6.106, C.476 — 엔진 blockMotionTarget): 체인 수 → 초. 없거나 null 이면 실제 동작 길이 그대로 */
  blockLength?: (chain: number) => number | null;
  /** 블록 몸동작 재생 배율 (엔진 blockPaceOf — C.985): 실제 길이·타격(초), 체인 → 배율. 없으면 실제 길이 ÷ blockLength */
  blockPace?: (nat: { total: number; hit: number }, chain: number) => number | null;
}

const SVG_OPEN = '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">';
/** 효과 모양 (그림 파일 없이 SVG, 색은 currentColor = 계열 색) */
export const MARK_SVG: Record<AttackFxKind, string> = {
  claw: `${SVG_OPEN}<g fill="none" stroke-linecap="round"><g stroke="currentColor" stroke-width="9"><path d="M22 8 L58 92"/><path d="M40 4 L76 88"/><path d="M58 8 L90 80"/></g><g class="afx-core-s" stroke-width="2.5"><path d="M22 8 L58 92"/><path d="M40 4 L76 88"/><path d="M58 8 L90 80"/></g></g></svg>`,
  bite: '',
  shot: `${SVG_OPEN}<circle cx="50" cy="50" r="30" fill="none" stroke="currentColor" stroke-width="10"/><circle cx="50" cy="50" r="14" class="afx-core"/></svg>`,
  slash: `${SVG_OPEN}<path d="M6 80 Q40 -6 96 26 Q46 12 6 80 Z" fill="currentColor"/><path d="M14 72 Q44 6 90 28" fill="none" class="afx-core-s" stroke-width="2.5" stroke-linecap="round"/></svg>`,
  impact: `${SVG_OPEN}<circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" stroke-width="9"/><g class="afx-core-s" stroke-width="4" stroke-linecap="round"><path d="M50 2 L50 18"/><path d="M50 82 L50 98"/><path d="M2 50 L18 50"/><path d="M82 50 L98 50"/><path d="M16 16 L27 27"/><path d="M73 73 L84 84"/><path d="M84 16 L73 27"/><path d="M27 73 L16 84"/></g></svg>`,
  beam: `${SVG_OPEN}<circle cx="50" cy="50" r="42" fill="currentColor" opacity=".45"/><circle cx="50" cy="50" r="24" class="afx-core"/></svg>`,
};
export const JAW_SVG = `${SVG_OPEN}<path d="M2 0 H98 V34 L88 34 L82 70 L74 34 L64 34 L58 78 L50 34 L42 34 L36 78 L28 34 L18 34 L12 70 L6 34 L2 34 Z" fill="currentColor"/></svg>`;
export const ORB_SVG = `${SVG_OPEN}<circle cx="50" cy="50" r="46" fill="currentColor" opacity=".55"/><circle cx="50" cy="50" r="26" class="afx-core"/></svg>`;

/** Web Animations 를 지원하지 않는 환경(구형 브라우저·테스트)에서는 아무것도 하지 않는다 */
export const canAnimate = (n: HTMLElement): boolean => typeof n.animate === 'function';

/** 요소의 레이아웃 위치(offsetLeft/Top 을 offsetParent 끝까지 더한 값)와 그 끝(root). 변환(회전·배율·연출 이동)은 들어가지 않는다 */
export function offsetOrigin(n: HTMLElement): { x: number; y: number; root: Element | null } | null {
  if (typeof n.offsetLeft !== 'number') return null;
  let x = 0;
  let y = 0;
  let cur: HTMLElement | null = n;
  let root: Element | null = n;
  while (cur) {
    x += cur.offsetLeft;
    y += cur.offsetTop;
    root = cur;
    cur = cur.offsetParent as HTMLElement | null;
  }
  return { x, y, root };
}

/** 이펙트만 먼저 재생하고 엔진 block-motion 을 기다리는 블록 연결 동작 (GDD 7-2 '모션과 이펙트는 따로 계산', C.448): 줄 번호 → 재생 정보 */
export type PendingBody =
  | { kind: 'chain'; anim: AnimPlayer; body: NonNullable<PixelPlan['body']>; startAt: number; probe?: { side: Side; tier: string }; host: HTMLElement }
  | { kind: 'clip'; anim: AnimPlayer; act: 'attack' | 'skill'; motion?: FamilyMotionKind; rigMotion?: string; lengthMs?: number; onHit?: () => void };
