// 자동 진행 전투의 자동 블록 (GDD 6-17 자동 진행 ② 전투 · 7절, C.731 — 사용자 2026-12-08 "자동전투에서 블록 안쓰잖아 지금. 자동 전투 알고리즘 하나 만들어.
// 내 진화체 블록 아닌건 쌓일 때마다 쓰고(진화 전엔 가장 업글 된 블록 말고 다른거), 내 블록은 3체인으로만 쓰고. 그리고 자동 블록 사용 끄기, 켜기 만들고."):
//   '내 블록' = 진화체가 정한 속성(+ 4단계 몸이면 공격 분류)의 장착 공격 블록. 그런 블록이 없거나 속성 없는 몸(진화 전·노멀)이면 강화 단계가 가장 높은 장착 공격 블록 1종(동점이면 장착 순서 앞).
//   내 블록이 아닌 블록 = 바에 생기면 바로 1개씩 · 내 블록 = 같은 블록 3체인일 때만 · 바가 가득인데 3체인이 없으면 가장 오래된 내 블록 무리를 그냥 쓴다.
//   막기·소모품·장비·해방·처형 막기 = 밸런스 봇(bot.ts)과 같은 규칙. 밸런스 봇·balance:check 는 이 파일을 쓰지 않는다(자동 진행 전투 전용).
// 블록은 사람이 누르는 것과 같은 엔진 입력({ type: 'use', cell })으로 쓴다 — 체인 보상·게이지 충전이 똑같다. 종족 분기 없음(params·데이터만 본다).
import { NORMAL_ELEMENT } from '../../data/elements';
import type { AttackCategory } from '../../data/schema';
import { enhanceLevel } from '../absorb/build';
import { blockMotionBusy, canGuard, canLiberate, canUseGear, canUseItem, chainCapOf, halted, step, ticksOf, BASIC_SKILL_ID, type CombatInput, type CombatParams, type CombatSkill, type CombatState } from './combat';
import { evoChainLinkOf, evoSpecialOf, evoSpecialUsable } from './evoUnique';
import { guardWindowTicks, withExecuteGuard } from './bot';
import { chainGroup, type Block } from './tray';

/** 내 블록을 쓰는 체인 수 (사용자 "3체인으로만") — 체인 상한이 이보다 낮으면 상한 */
export const AUTO_MY_CHAIN = 3;
/** 자동 입력 간격(초) — 밸런스 봇 기본(0.5초)과 같다 */
export const AUTO_ACT_SECONDS = 0.5;

/** '내 블록' 규칙: by = 무엇으로 정했나(form = 진화체 속성·분류, top = 가장 강화된 블록), skillIds = 내 블록 생성원 id(장착 공격 블록) */
export interface MyBlockRule {
  by: 'form' | 'top';
  skillIds: readonly string[];
}

export interface MyBlockSetup {
  /** 빌드 속성 강화 단계(build.enhance) — 진화 전 '가장 강화된 블록'. 없으면 블록 위력 배율로 비교 */
  enhance?: Readonly<Record<string, number>>;
  /** 지금 진화체의 공격 분류(4단계 몸 — formCategoryOf). 없음·mixed = 분류 상관없음 */
  formCategory?: AttackCategory | null;
}

const isAttackSkill = (sk: CombatSkill) => sk.role === 'attack' && sk.id !== BASIC_SKILL_ID;

/** 내 블록 정하기 (순수 함수). 진화체 속성 = params.playerElements(노멀 뺌, 진화 데이터가 정한 몸 속성) */
export function myBlockRuleOf(p: Pick<CombatParams, 'skills' | 'playerElements'>, setup: MyBlockSetup = {}): MyBlockRule {
  const atk = (p.skills ?? []).filter(isAttackSkill);
  const els = (p.playerElements ?? []).filter((e) => e !== NORMAL_ELEMENT);
  if (els.length > 0) {
    const byEl = atk.filter((sk) => sk.element !== null && els.includes(sk.element));
    const cat = setup.formCategory && setup.formCategory !== 'mixed' ? setup.formCategory : null;
    const byCat = cat ? byEl.filter((sk) => sk.category === cat) : byEl;
    const mine = byCat.length > 0 ? byCat : byEl;
    if (mine.length > 0) return { by: 'form', skillIds: mine.map((sk) => sk.id) };
  }
  // 진화 전(또는 진화체 정의 없음): 강화 단계가 가장 높은 장착 공격 블록 1종 — 동점이면 장착 순서 앞쪽. 장착 블록이 없으면 기본 블록
  const lv = (sk: CombatSkill) => (setup.enhance && sk.element ? enhanceLevel({ enhance: { ...setup.enhance } }, sk.element) : sk.powerMultiplier);
  let best: CombatSkill | null = null;
  for (const sk of atk) if (!best || lv(sk) > lv(best)) best = sk;
  return { by: 'top', skillIds: [best ? best.id : BASIC_SKILL_ID] };
}

/** 이 블록이 내 블록인가: 내 블록 생성원에서 나온 스킬 블록 */
export function isMyBlock(rule: MyBlockRule, b: Block): boolean {
  return b.kind === 'skill' && b.traitId !== null && rule.skillIds.includes(b.traitId);
}

const usable = (b: Block) => !(b.sealTicks && b.sealTicks > 0);

/** 블록 하나 고르기 (자동 블록 켜짐일 때) — 없으면 null */
export function autoBlockUse(s: CombatState, rule: MyBlockRule): CombatInput | null {
  const p = s.params;
  const t = s.tray;
  const cap = chainCapOf(s);
  const link = evoChainLinkOf(p);
  const need = Math.max(1, Math.min(AUTO_MY_CHAIN, cap));
  const use = (i: number): CombatInput => ({ type: 'use', cell: i, uid: t[i]!.uid });
  const full = t.length >= p.trayCapacity;
  const voids = t.filter((b) => b.kind === 'void').length;
  // 1. 내 블록이 아닌 블록: 앞(오래된 것)부터 바로 하나씩. 공허는 밸런스 봇 규칙(2개 쌓이거나 바가 가득일 때) · 진화체 특수 블록은 켜졌을 때만(엔진 규칙)
  for (let i = 0; i < t.length; i++) {
    const b = t[i]!;
    if (!usable(b) || isMyBlock(rule, b)) continue;
    if (b.kind === 'void') {
      if (voids >= 2 || full) return use(i);
      continue;
    }
    if (b.kind === 'skill' && evoSpecialOf(p, b.traitId)) {
      if (evoSpecialUsable(s, b)) return use(i);
      continue;
    }
    return use(i);
  }
  // 2. 내 블록: 3체인 묶음이 있으면 (앞 묶음부터)
  for (let i = 0; i < t.length; i++) {
    const b = t[i]!;
    if (!usable(b) || !isMyBlock(rule, b)) continue;
    const g = chainGroup(t, i, cap, link);
    if (g.length >= need && g[0] === i) return use(i);
  }
  // 3. 막힘 방지: 바가 가득인데 3체인이 없으면 가장 오래된 내 블록 무리
  if (full) {
    const i = t.findIndex((b) => usable(b) && isMyBlock(rule, b));
    if (i >= 0) return use(chainGroup(t, i, cap, link)[0] ?? i);
  }
  return null;
}

/** 자동 진행 전투의 입력 하나: 해방 → 막기(강공격 착탄 직전) → [멈춤·블록 동작 중이면 소모품·장비만] → 소모품 → 장비 → 블록(켜짐일 때) */
export function autoRunInput(s: CombatState, o: { blocks: boolean; rule: MyBlockRule }): CombatInput | null {
  if (s.status !== 'playing') return null;
  const p = s.params;
  if (canLiberate(s)) return { type: 'liberate' };
  if (s.enemy.cast && s.enemy.cast.ticks < guardWindowTicks(s) && canGuard(s)) return { type: 'guard' };
  if (halted(s)) return null;
  const item = p.battleItem && canUseItem(s) && (p.battleItem.effect === 'haste' || s.player.hp < s.player.maxHp * 0.4);
  if (item) return { type: 'item' };
  if (canUseGear(s)) return { type: 'gear' };
  if (blockMotionBusy(s) || !o.blocks) return null;
  return autoBlockUse(s, o.rule);
}

/** 자동 진행 전투 조종: 틱마다 부르면 그 틱에 넣을 입력(없으면 null). 밸런스 봇처럼 0.5초마다 고르고, 강공격 막기·처형 막기는 그 틱에 바로 */
export function createAutoPilot(o: { blocks: boolean; rule: MyBlockRule }): (s: CombatState) => CombatInput | CombatInput[] | null {
  return (s) => {
    if (s.status !== 'playing' || s.script) return null;
    const every = ticksOf(s.params, AUTO_ACT_SECONDS);
    const urgent = s.enemy.cast !== null && s.enemy.cast.ticks < guardWindowTicks(s) && canGuard(s);
    return withExecuteGuard(s, s.tick % every === 0 || urgent ? autoRunInput(s, o) : null);
  };
}

/** 헤드리스로 자동 진행 전투를 끝까지 (테스트·측정용) */
export function playCombatAuto(s: CombatState, o: { blocks: boolean; rule: MyBlockRule }, onStep?: (s: CombatState) => void): CombatState {
  const pilot = createAutoPilot(o);
  while (s.status === 'playing') {
    step(s, pilot(s));
    onStep?.(s);
    s.events.length = 0;
  }
  return s;
}
