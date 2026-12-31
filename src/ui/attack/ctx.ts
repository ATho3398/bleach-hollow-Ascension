// 공격 연출기 구역들이 함께 쓰는 값·함수 모음 (attackFx.ts 가 만들고 setup* 이 차례로 채운다)
import type { AttackFxKind } from '../../engine/faction';
import type { PixelInst, PixelPlan } from '../pixelAttack';
import type { AnimPlayer } from '../bha/animPlayer';
import type { AttackFxLevel } from '../attackFxConfig';
import type { AttackFxOptions, PendingBody, AttackActor } from './types';
import type { FxMode } from './plan';
import type { Side, AttackCue, NameCue } from './cue';
import type { FxFit } from './contact';

/** 전투 한 판에 하나 */
export interface AttackCtx {
  // ── 들어온 값 ──
  readonly opts: AttackFxOptions;

  // ── spawn.ts — 이펙트 하나씩 띄우기 (타격 자국·날아가는 것·이름·도트) ──
  readonly live: Set<Animation>;
  rate: number;
  paused: boolean;
  mode: FxMode;
  readonly unit: () => number;
  readonly pendingBodies: Map<number, PendingBody>;
  chainNow: { id: number; anim: AnimPlayer; stepRate: number; boost: number } | null;
  readonly track: (a: Animation) => Animation;
  readonly gapOf: (from: AttackActor, to: AttackActor) => number;
  readonly hit: (target: AttackActor, level: AttackFxLevel, guardedOf: boolean | (() => boolean), delayMs: number) => void;
  readonly after: (host: HTMLElement, ms: number, fn: () => void) => void;
  readonly boxIn: (layer: HTMLElement, n: HTMLElement) => { x: number; y: number; w: number; h: number; };
  spawnSide: Side;
  spawnLook: string | null;
  readonly mark: (layer: HTMLElement, kind: AttackFxKind, fam: string | undefined, at: { x: number; y: number; h: number; }, scale: number, delay: number, dir: 1 | -1, ms: number, i: number) => void;
  readonly missile: (layer: HTMLElement, kind: AttackFxKind, fam: string | undefined, from: { x: number; y: number; h: number; }, to: { x: number; y: number; h: number; }, delay: number, travel: number, scale: number) => void;
  readonly showName: (layer: HTMLElement, cue: NameCue) => void;
  readonly pixelInst: (layer: HTMLElement, element: string, inst: PixelInst, from: AttackActor, to: AttackActor, fit: FxFit) => number;
  readonly playChain: (anim: AnimPlayer, body: NonNullable<PixelPlan['body']>, swingProbe?: { side: Side; tier: string; }, fromStart?: boolean, onFinalHit?: () => void, onFirstHit?: () => void, motion?: { id: number; boost: number; skipMs: number; hitInMs?: number; holdMs?: number; }) => void;
  readonly defersBody: (cue: AttackCue) => boolean;

  // ── run.ts — 공격 한 번 재생 ──
  readonly run: (cue: AttackCue, done: () => void) => void;
}
