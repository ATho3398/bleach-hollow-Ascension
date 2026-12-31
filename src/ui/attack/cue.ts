// 공격 신호: 어떤 사건에 어떤 이펙트 단계를 쓰나 (attackFx.ts 에서 나눔, C.940)

import type { CombatEvent } from '../../engine/combat';
import type { AttackFxKind, FamilyMotionKind, PixelFxStage } from '../../engine/faction';
import { NORMAL_ELEMENT } from '../../data/elements';
import { ATTACK_TIER_ORDER, ELITE_HEAVY_ELEMENT, FAMILY_MOTION, FAMILY_STAGE_FX, type AttackTier, type FamilyMotion } from '../attackFxConfig';

export type Side = 'player' | 'enemy';

export interface AttackCue {
  side: Side;
  tier: AttackTier;
  /** 상대가 막았다 (피격 연출을 줄인다) */
  guarded: boolean;
  /** 계열 공격 블록의 연출 종류 (GDD 19-2, 종족 설정 families[].fx). 없으면 몸통박치기 */
  fx?: AttackFxKind;
  /** 계열 기술 단계 1~3 (같은 계열 묶음 크기) */
  stage?: number;
  /** 화면에 크게 띄울 기술 이름 (계열 단계 기술·필살) */
  name?: string;
  /** 이름 뒤 체인 수 ('3체인', C.1002) — 이름이 길면 아래 작은 줄 */
  nameSub?: string;
  /** 필살 이름 (더 크게) */
  ult?: boolean;
  /** 계열 id (효과 색: data-fam → 계열 색 토큰) */
  fam?: string;
  /** 단계 고유 모양·색 (C.63, 종족 설정 tiers[].fxLook): bha-afx--look-<id> */
  look?: string;
  /** 계열 몸동작 (GDD 118장 2, 종족 설정 families[].motion): 종이인형은 이 동작 묶음에서 고른다. 없으면 특수 동작 그대로 */
  motion?: FamilyMotionKind;
  /** 이 단계 종이인형 동작 고정 (GDD 181장, 종족 설정 tiers[].rigMotion): 있으면 그 동작 하나만 */
  rigMotion?: string;
  /** 블록 도트 이펙트·연결 동작 (이펙트 배치 도구 확정 값, 종족 설정 families[].pixelFx.stages[블록-1]) + 블록 속성(속성 색 시트) */
  pixel?: { stage: PixelFxStage; element: string };
  /** 즉발 (GDD 117장 3, 블록 공격): 타격(맞음 반응·자국)을 맨 앞에 보이고 몸 움직임은 뒤따른다. 재생 중인 기본 공격 연출을 기다리지 않는다 */
  instant?: boolean;
  /** 각본 마무리 체인 (GDD 146장): 즉발처럼 기다리지 않고 바로 시작하되, 동작을 처음부터(휘두르기 → 스킬 → 타격) 보인다 */
  windup?: boolean;
  /** 도트 연결 동작을 처음부터 (GDD 224장 2, 튜토리얼 각본 전투): 첫 동작의 '타격 프레임부터'(bodyFromHit)를 무시하고 휘두르기부터 보이며, 그 타격 프레임 = 첫 맞음 반응 = 피해. windup 이면 언제나 */
  bodyWindup?: boolean;
  /** 연출이 적에게 닿는 순간(마지막 타격) 한 번 부른다 — 각본 전투가 이때 피해를 넣는다 (GDD 146장) */
  onLand?: () => void;
  /** 엔진 피해가 들어가기까지 남은 ms(1배) (GDD 214장, C.357): 연출의 첫 맞음 반응을 이 시각에 맞춘다 — 동작의 타격 시각이 더 늦으면 앞을 건너뛰고, 더 이르면 기다렸다 시작. 없으면 옛 타이밍(즉발·동작 그대로) */
  hitInMs?: number;
  /** 맞는 순간 막았나를 그때 묻는다 (GDD 245장 3 강공격 빔): 모션은 판정 전에 시작하므로, 빔이 닿는 프레임에 엔진 판정(막기 → 방어막에 막힘)을 읽는다. 없으면 guarded */
  guardedAt?: () => boolean;
  /** 대기열을 기다리지 않고 바로 (GDD 245장 3 강공격 빔): 엔진 판정 틱에 닿아야 하므로 앞 연출이 끝나길 기다리면 늦는다 */
  startNow?: boolean;
  /** 블록 몸동작 줄 번호 (GDD 7-2 '모션과 이펙트는 따로 계산', C.448 — 엔진 block 사건의 motionId): 있으면 이펙트는 지금 바로(대기열 없이, 겹쳐도 됨), 연결 동작은 엔진 block-motion 사건 때 */
  motionId?: number;
  /** 일반 공격 빨리 감기 배율 (GDD 7-2 '빠른 간격의 모션', C.448 — 엔진 player-attack 의 rate). 앞 자르기는 hitInMs 로 */
  motionRate?: number;
  /** 블록 체인 수 (엔진 block 사건의 chain): 블록 모션 기준 길이를 고른다 (GDD 7절 v6.106, C.476) */
  chain?: number;
  /** 블록 몸동작 재생 배율 (GDD 7절 v6.106 '블록 모션 길이 통일', C.476): 실제 몸동작 길이(blockBodyMs) ÷ 기준 길이. **몸동작에만** —
   *  이펙트(도트 이펙트·투사체)·맞음 반응은 늘 1배 (GDD 7절 v6.150, C.512). 엔진 몸동작 표는 같은 배율, 타격 지연(blockHitDelayOf)은 몸 몫만. 없으면 1 */
  pace?: number;
}

/** 이름만 띄울 때 필요한 값 */
export type NameCue = Pick<AttackCue, 'side' | 'name' | 'nameSub' | 'ult' | 'stage'>;

/** 계열 연출 조회 결과: 종류만, 또는 종류 + 단계 고유 모양 (C.63) */
export type FamilyFxSpec = AttackFxKind | { fx: AttackFxKind; look?: string | null; motion?: FamilyMotionKind | null; rigMotion?: string | null; pixel?: PixelFxStage | null };

/** 단계의 세기 순위 (클수록 세다) */
export const tierRank = (t: AttackTier): number => ATTACK_TIER_ORDER.indexOf(t);

/** 체인 단계(1~) → 연출 단계. top = 체인 최대 단계 */
export function chainTier(chain: number, top: number): AttackTier {
  const c = Math.max(1, Math.min(chain, top, 3));
  return c >= 3 ? 'chain3' : c === 2 ? 'chain2' : 'chain1';
}

/**
 * 전투 사건 하나 → 연출. 연출이 필요 없는 사건(막기·회복·공허·상태 변화 …)은 null.
 * familyFx(계열 id) = 그 계열의 연출 종류 (종족 설정에서 읽는 함수, 없으면 몸통박치기). 자동 기본 공격은 늘 몸통박치기.
 */
export function attackCueOf(e: CombatEvent, top: number, familyFx?: (familyId: string, stage: number) => FamilyFxSpec | null | undefined, heavyPixel?: PixelFxStage | null): AttackCue | null {
  switch (e.kind) {
    case 'player-attack':
      // 혈쇄참월 분신 한 대 (C.460): 내 몸 모션 없음 — 화면이 몸 그림 반투명 사본만 낸다
      if (e.kitClone) return null;
      // 마무리 평타 연출 (C.473, GDD 12-4 v6.102): 종이인형 몸은 데이터 동작(kitMotion — 무월 '특수1' 4.1초)을 제 속도로, 그림 없는 몸은 기존 공격 연출(타격 시각만 맞춤)
      if (e.damage <= 0) return null;
      {
        const cue: AttackCue = { side: 'player', tier: 'basic', guarded: false, ...(e.rate && e.rate !== 1 ? { motionRate: e.rate } : {}), ...(e.kitMotion ? { rigMotion: e.kitMotion } : {}) };
        // 진화체 특수 평타 (C.514 석양홍 「석양」): 데이터가 고른 계열·단계의 이미 연결된 도트 이펙트를 그 속성 색으로 재사용 (새 이펙트 연결 아님)
        if (e.evoShotFx) applyFamilySpec(cue, e.evoShotFx.family, e.evoShotFx.stage, familyFx?.(e.evoShotFx.family, e.evoShotFx.stage), e.evoShotElement ?? null);
        return cue;
      }
    case 'block': {
      if (e.damage <= 0 || e.block === 'void') return null;
      const cue: AttackCue = { side: 'player', tier: e.matchup === 'strong' ? 'weak' : chainTier(e.chain, top), guarded: false, instant: true, chain: e.chain };
      const stage = familyStage(e.chain);
      if (e.family && e.role === 'attack') applyFamilySpec(cue, e.family, stage, familyFx?.(e.family, stage), e.element);
      if (e.motionId !== undefined) cue.motionId = e.motionId;
      return cue;
    }
    case 'enemy-attack':
      return e.damage > 0 || e.guarded ? { side: 'enemy', tier: 'basic', guarded: e.guarded } : null;
    case 'counter':
      return { side: 'enemy', tier: 'chain1', guarded: e.guarded };
    case 'heavy-hit':
      return heavyCue(e.guarded, heavyPixel);
    case 'heavy-windup':
      return heavyCue(false, heavyPixel); // 빔 발사 준비 (GDD 245장 3): 막았나는 닿는 순간 guardedAt 으로

    default:
      return null;
  }
}

/** 적 강공격 신호 (GDD 227장): heavyPixel(강적 = 빨간 세로)이 있으면 그 도트 연출 — 엔진 지연 표(hitDelaysOf)도 같은 신호로 잰다 */
export function heavyCue(guarded: boolean, heavyPixel?: PixelFxStage | null): AttackCue {
  return { side: 'enemy', tier: 'special', guarded, ...(heavyPixel ? { pixel: { stage: heavyPixel, element: ELITE_HEAVY_ELEMENT } } : {}) };
}

/** 계열 연출 설정을 신호에 얹는다 (종류·단계·계열·모양·몸동작·도트 연출) */
export function applyFamilySpec(cue: AttackCue, family: string, stage: number, spec: FamilyFxSpec | null | undefined, element: string | null): void {
  const fx = typeof spec === 'string' ? spec : spec?.fx;
  if (!fx) return;
  cue.fx = fx;
  cue.stage = stage;
  cue.fam = family;
  if (typeof spec === 'object' && spec?.look) cue.look = spec.look;
  if (typeof spec === 'object' && spec?.motion) cue.motion = spec.motion;
  if (typeof spec === 'object' && spec?.rigMotion) cue.rigMotion = spec.rigMotion;
  if (typeof spec === 'object' && spec?.pixel) cue.pixel = { stage: spec.pixel, element: element ?? NORMAL_ELEMENT };
}

/** 체인 수 → 계열 연출 단계 (1~3) */
export function familyStage(chain: number): number {
  return Math.max(1, Math.min(FAMILY_STAGE_FX.length, Math.floor(chain) || 1));
}

export interface FamilyHit {
  /** 연출 시작부터 이 타격까지(ms, 1배 기준) */
  atMs: number;
  /** 효과 크기 배율 */
  scale: number;
}

/**
 * 계열 공격의 타격 시각표 (순수, GDD 19-2). firstMs = 첫 타격 시각(돌진이 닿는 때 / 투사체가 닿는 때).
 * 1단계 1회, 2단계 연타 3회, 3단계 연타 뒤 마지막 타격이 크게.
 */
export function familyHits(stage: number, firstMs: number): FamilyHit[] {
  const st = FAMILY_STAGE_FX[familyStage(stage) - 1]!;
  return Array.from({ length: st.hits }, (_, i) => ({
    atMs: firstMs + st.gapMs * i,
    scale: i === st.hits - 1 ? st.scale : Math.min(st.scale, 1.1),
  }));
}

/**
 * 연출이 적에게 닿는 순간(ms, 1배, 시작부터) (GDD 146장): 계열 공격이면 마지막 타격, 아니면 첫 타격(hitAtMs).
 * 각본 마무리 체인은 이 순간에 피해가 들어간다 — 언제나 hitAtMs(동작이 닿는 때) 이상이다
 */
export function landAtMs(hitAtMs: number, stage: number | null): number {
  if (stage === null) return hitAtMs;
  const hits = familyHits(stage, hitAtMs);
  return hits[hits.length - 1]!.atMs;
}

/** 이 단계에서 화면을 흔드는가 */
export const familyShakes = (stage: number): boolean => FAMILY_STAGE_FX[familyStage(stage) - 1]!.shake;

/** 연출 종류의 몸 움직임 (데이터 FAMILY_MOTION) */
export const familyMotion = (fx: AttackFxKind): FamilyMotion => FAMILY_MOTION[fx];
