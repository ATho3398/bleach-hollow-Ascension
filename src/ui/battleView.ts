// 전투 화면 v3 (GDD 3-5, UI 디자인 U-2, R-2): 실시간 자동 전투 + 일자 8칸 스킬 블록 바. 원정과 연습이 같이 쓴다.
// 엔진 틱(0.1초)을 실시간 1배 고정으로 돌린다(배속은 C.118 에 삭제, GDD 62장). 클릭(같은 블록 위에서 누르고 뗌) = 블록 사용(붙은 같은 블록이 함께 발동해 체인).
// 블록 순서는 바꿀 수 없다(GDD 17-2): 나온 순서대로 쓴다. 클릭 판정은 여기서, 엔진은 use 결과만 받는다.
// 텍스트는 FactionConfig·데이터에서 읽고 종족 id 로 분기하지 않는다.
// 화면 모양(DOM·클래스)은 디자인 패키지 battle.html 을 따른다. 전투는 고정 틱으로 계속 갱신되므로 DOM 을 통째로 다시 만들지 않고
// 바뀐 곳만 갱신한다(블록은 uid 로 같은 요소를 계속 쓰고, 묶음·삽입 막대는 달라졌을 때만 바꾼다).
import { GIVE_UP_TEXT } from '../data/adventure';
import { giveUpPenaltyContent } from './bha/expedition';
import { rewardGrid, type RewardItem } from './bha/rewardGrid';
import { BALANCE } from '../config/balance';
import { enemyPatternKind } from '../data/enemies';
import { comboName, formRelease, formReleaseCutin, tryGetForm } from '../data/evolution';
import { pickFaction } from '../data/schema';
import { traitAbbr, traitName } from '../data/traits';
import { absorbReasons } from '../engine/absorb';
import {
  BASIC_SKILL_ID, blockEffect, blockElementOf, isBasicBlockId, isFormBlockUse, canLiberate, chainGroupsOf, comboOf, sourceOf, drainCombatEvents, elapsedSeconds, LIBERATION_GAUGE_MAX, liberationActive, maxChain, runsOf, step, timeLeftSeconds,
  type Block, type CombatEvent, type HitCategory, type ElemHit, type CombatInput, type CombatParams, type CombatState,
  canGuard, canUseGear, canUseItem, halted as combatHalted, spawnGaugeOf, voidChanceOf, kitBlockOf, kitCounterOpen, kitEvadeBuffSecondsLeft,
  scriptAck, scriptLand, scriptPrompt, scriptStep, scriptWaitOf, SCRIPT_STAGES,
  kitRiskOf,
  kitMasteryOn,
  kitSecondOn,
  kitNextReleaseIsSecond,
  stanceOf, kitStanceStackOf, canSwitchStance, stanceSwitchWaitOf, stanceHoldBonusOf, stanceBreakTakenOf, stanceLitCountOf, stanceCloneCountOf, stanceDrawPreviewOf,
  statusMarksOf,
  blockMotionTarget,
  evoSpecialOf, evoSpecialUsable, evoExecLinesOf, evoSpecialOffReason, evoResting,
  chainCapOf, evoChainTierOf, evoHardenedStarts, evoHardenName, evoChainLinkOf,
  foeExecuteRingOf,
} from '../engine/combat';
import { evoText, fillEvoText } from '../data/evolution/uniques';
import { statusMarkRow, statusMarkRows } from './bha/statusMarks';
import { SCRIPT_SCENES } from '../data/help';
import { riskText } from '../data/help/riskText';
import { numLine, SECTION } from '../data/help/textFormat';
import { infoTip } from './bha/infoTip';
import { statusInfo } from './bha/statusInfo';
import { consumableName, petName, petUniqueName } from '../inventory';
import { petBuddy, setPetStanding } from './bha/pet';
import { battleItemText } from '../shop';
import { FAMILY_TIERS, familyOf, roomOf, type FactionConfig, type FamilyConfig } from '../engine/faction';
import { frameTicks } from '../engine/tutorial';
import { button, chip, el, icon, tag } from './bha/dom';
import { autoRunVeil } from './autoAbsorbView';
import { mountV2Root } from './bha/v2/root';
import { keepOldIcons } from './bha/iconMap';
import { setV2Gauge, setV2GaugeCap, v2Button, v2Chip, v2Gauge, v2IconButton, v2Notice, v2Svg } from './bha/v2/components';
import { setHpBar, setV2Locked, v2AttackKind, v2BlockEl, v2ChainEl, v2CutEl, v2StatusChip, v2TrayEl, type HpBar, type V2BlockKind } from './bha/v2/battle';
import { animOf, switchAnim } from './bha/animPlayer';
import { onHold } from './bha/hold';
import { onAppAway } from './bha/appAway';
import {
  blockEl, blockVisual, heroEl, heroAltEl, cutEl, floatPool, groupCuts, floatSpot, petFloatSpot, isFloatLabel, stackFloatGroup, floatNudgePx, afxNameBottomPct, foeArtOf, foeEl, heroArtOf, HURT_SPOTS, logLineEl, LOG_ICON, PATTERN_VIEW, pickAbbr, ABBR_LINE_CHARS,
  playOnce, replayOnce, runEl, runSpecs, secondsText, setHidden, setText, trayEl, gaugeFill, gaugeSlots, headGaugeEl, trackTotal, type HeadGauge,
  type BlockSpec, type BlockVisual, damageTier, BATTLE_LOG_MAX, hpNumbers, type FloatKind, type FloatOpts, type LogRole, type RunSpec,
} from './bha/battle';
import { elementColor, elementDamageAbbr, elementDamagePct, elementDot, elementMark } from './bha/element';
import { categoryName, ELEMENT_IDS, elementName, NORMAL_ELEMENT, weaknessesOf } from '../data/elements';
import { fxSheetName, loadPixelFx, readyPixelFx } from './bha/pixelFx';
import { isFemaleRigLook, layeredArt } from '../data/art/manifest';
import { tryGetTranscendent } from '../data/transcendents';
import { elementLocalBox, elementLocalRect, pointerLocal } from './bha/viewport';
import { battleLabels, comboBlockLabel, familySkillName, liberationBlockLabel, liberationHint, skillBlockLabel, type BattleLabels } from './labels';
import { helpOverlay } from './helpView';
import { settingsOverlay } from './settingsView';
import { confirmDialog } from './confirmDialog';
import { pickDialog } from './pickDialog';
import { showToast } from './bha/nest';
import { libReadyEdge, libReadyNoticeEl, libReadyText } from './bha/libReady';
import { cineCaptionAt } from './bha/finisherCine';
import { bankaiAuraPhase, mountBankaiAura } from './bha/bankaiAura';
import { LIVE_FLAMES, mountLiveFlame } from './bha/liveFlame';
import { coverTutorials, registerLayer } from './bha/overlayHost';
import { tutorialOverlay, type TutorialHandle } from './tutorialOverlay';
import { releaseUse, slotAt } from './pointer';
import { cellsInScreenOrder, loadTrayFlip, TRAY_FLIP_CLASS, TRAY_FLIP_EVENT, trayIndexAtScreen } from './trayFlip';
import { registerCancelHook, registerShortcutHandlers } from './bha/shortcuts';
import { asBack, battleBackHook } from './bha/screenBack';
import { currentViewState } from './viewScale';
import { cueOf, emitFeedback, hookAudioUnlock, strongestCue, type FxCue } from './fx';
import { loadFxSettings, prefersReducedMotion } from './fxSettings';
import { attackFx, fxModeOf, hitDelaysOf, motionsOf, type FamilyFxSpec } from './attackFx';
import { familyStagesFor, type PixelBodySlot } from './pixelAttack';
import { eliteHeavyFor, ELITE_HEAVY_ELEMENT, FX_REACH_FIELD } from './attackFxConfig';
import { rigPackOfLook } from '../data/art/rig/pose';
import { playCosmeticFx } from './bha/cosmeticFx';
import { sceneBgEl } from './bha/sceneBg';
import type { SceneBg } from '../data/art/backgrounds';
import { isTestMode, testSpeedMul } from './testMode';
import { abilityProcText } from './evolutionPanel';
import { shownName } from './displayName';

/** 소모품 칸 깜빡임 체력 비율 (GDD 222장 8, 화면 연출값 — 체력 막대 is-danger 와 같은 30%) */
export const ITEM_URGE_HP = 0.3;

export interface BattleViewBaseOptions {
  /** 전투 시간 초과 = 모험 실패 (GDD 6-18·7-15, C.767 — 무한 모험): 있으면 남은 시간 warnSeconds 이하에서 타이머 경고 색, 시간 초과 패배 창 = '모험 실패 · 보상 없음' 안내 */
  timeFail?: { warnSeconds: number };
  /** 이기면 승리 창에 보일 얻은 것 (GDD 216장 1: 강적·보스 처치 수련권) = 공용 획득 보상 바둑판 칸 (GDD 6-12 v6.350, C.634 — 옛 '수련권 +1' 글 칩). 없으면 칸 없음 */
  winRewards?: RewardItem[];
  /** 조우 연출 윗줄: 원정이면 바퀴·칸·타일 정보. 없으면 "전투 연습" */
  banner?: string;
  /** 있으면 필드 가운데 칩 줄 맨 위에 안내(.bha-notice)를 보인다 (체험 전투 "기록되지 않음" 등, C.160) */
  notice?: string;
  /** 폭주 중이면 그 이름 (GDD 23-2, 종족 설정 frenzyName): 위 막대에 상태 칩, 화면 테두리 */
  frenzy?: string;
  /** 이 원정의 현재 공허(리스크 게이지) 수치 (C.131, GDD 77장 ⑥). 있으면 위 막대에 `이름 값` 칩: 원정 수치 + 이번 전투에서 오른 만큼 (실시간). 원정 밖 전투는 없음 */
  risk?: number;
  /** 있으면 '그만두기' 버튼을 보인다 (원정 중에는 없다). 모든 전투는 onQuit·onReturn 중 하나가 꼭 있다 (BattleExit) */
  onQuit?: () => void;
  /** 있으면 일시정지 창에 [귀환] (원정 전투, GDD 100장 v5.220): 확인 창(기본 = 귀환하기) 뒤 전투를 패배 없이 끝내고 한 번 불린다 */
  onReturn?: () => void;
  /** 도중 귀환이 없는 모험 전투(스토리·튜토리얼): 일시정지 창 [귀환] 자리 = [포기] (C.862). 확인 창 뒤 전투를 패배 없이 끝내고 한 번 불린다 */
  onGiveUp?: () => void;
  /** [포기] 확인 창에 미리 보여 줄 컨디션 패널티 (C.878, 0·없음 = 줄 없음 — 튜토리얼) */
  giveUpCondition?: number;
  /** 있으면 전투 시작 직전에 첫 플레이 튜토리얼을 보여 준다 (GDD 14-2). 끝나거나 건너뛰면 한 번 불린다. 튜토리얼 동안 전투 시간은 멈춘다 */
  tutorial?: { onDone: () => void };
  /** 육성 단계(0부터): 단계별 캐릭터 그림 파일(char-<종족>-<번호>)을 고른다. 없으면 1단계 취급 */
  tierIndex?: number;
  /** 지금 진화체 id (GDD 198장): 고유 해방 컷인을 진화체 레스렉시온·만해 이름으로 채운다. 없으면 종족 기본 컷인 */
  formId?: string | null;
  /** 블록·계열·콤보·해방 이름을 읽는 종족 설정 (GDD 12-4 v6.037 전투 기반, C.436): 초월자 트랙이면 고른 기반의 종족. 없으면 faction */
  combatFaction?: FactionConfig;
  /** 입고 있는 스킨 id (GDD 26-5) */
  skinId?: string | null;
  /** 보스전 (GDD 25-3·25-7): 등장 이름 띠 위 줄 문구 ("보스"). 있으면 강적 표시 대신 보스 표시·페이즈 칩을 보인다 */
  boss?: { eyebrow: string };
  /** 등급전처럼 내 등장 연출(상점 꾸밈, GDD 25-11)을 보이는 전투. 보스전(boss)도 보인다 */
  enter?: boolean;
  /** 장면 배경 그림 (GDD 34-1): 원정이면 그 사냥터, 등급전·보스전이면 무대. 정지 배경. 없으면 지금 모습 */
  bg?: SceneBg | null;
  /** 전투 [소모품] (GDD 108장 3번): 소모품 칸에 든 것의 보관 개수와, 썼을 때 한 번 불리는 함수(보관 개수 −1). 없으면 칸이 빈 것 — 버튼은 자리 그대로 비활성 */
  battleItem?: { count: number; onUse: () => void };
  /** 빈 소모품 칸 고르기 (GDD 193장 6): 칸이 비었을 때 [소모품]을 누르면 가진 전투 소모품 고르기 창 — options 가 비면 창 없이 안내만.
   *  pick = 고른 것을 칸에 넣고 이 전투에 싣는다(돌려준 값이 battleItem 대신) */
  pickBattleItem?: { options: () => { id: string; label: string }[]; pick: (id: string) => BattleViewOptions['battleItem'] };
  /** 모험 전투 (GDD 212장 1·2): 소모품은 칸에 끼운 1개를 바퀴당 1번(걷기에서 썼어도). spentId = 이번 바퀴에 이미 쓴 끼운 소모품 id(버튼 흐림 '씀'), 문구는 '바퀴당 1번'. 없으면 전투당 1번(탑·등급전 등) */
  lapItem?: { spentId: string | null; /** 바퀴 개념이 없는 모험(스토리 — 모험 종류 데이터 laps, C.900): 문구 = '모험당 1번' */ noLaps?: boolean };
  /** 테스트 모드 적 설정 (GDD 17-4 v6.083, C.457): 적 자리를 비워 둔다(적 그림·체력 숨김, 시간 정지). slot = 빈 적 자리에 놓을 버튼([적 설정]). 쓴 쪽이 hold 로 멈춤을 쥔다.
   *  back = 빈 자리에서 뒤로(◀·Esc·폰 뒤로)가 일시정지 대신 할 일 — 전투를 멈추고 부른다 (수련장 훈련 인형 = 방, GDD 8-9 v6.194 C.534) */
  emptyFoe?: { slot?: HTMLElement; back?: () => void };
  /** 바깥이 시간을 멈춘다 (on 인 동안 엔진·입력 정지 — 테스트 모드 적 설정 창) */
  hold?: { on: boolean };
  /** true = 끝나면 결과 창 없이 바로 onEnd (테스트 모드 연속 전투, C.457) */
  autoEnd?: boolean;
  /** true = 이기면 흡수 화면으로 간다(원정 전투만) — 승리 창 버튼 '포식하러 가기'. 없으면 '계속' (C.457: 수련장·탑·특수던전·등급전도 '포식하러 가기'가 떠서 눌러도 흡수가 없었다) */
  absorb?: boolean;
  /** 승리·패배가 판정된 순간(결과 오버레이·[결과 보기]보다 먼저) 한 번 불린다 — 원정 전투는 여기서 결과를 저장한다 (GDD 6-11 v6.147, C.510) */
  onDecided?: (s: CombatState) => void;
  /** 자동 진행 전투 조종 (GDD 6-17 자동 ②, C.731 — 엔진 createAutoPilot): 틱마다 불러 나온 입력을 사람 입력과 같은 줄(queue)로 넣는다 */
  autoPilot?: (s: CombatState) => CombatInput | CombatInput[] | null;
  /** 전투가 끝나고 결과 오버레이의 버튼을 누르면 한 번 불린다 */
  onEnd: (s: CombatState) => void;
  /** 자동 진행 중 전투 (GDD 6-17 자동, C.732 — 사용자 2026-12-08 "자동모험할 때, 전투씬도 내가 못건드리게 해. 아예 해제하는거 아니면"):
   *  블록·막기·소모품·장비·해방·일시정지·기기 버튼 입력을 모두 막고(흐림), '자동 진행 중' + [중지]만 받는다. 결과 창은 잠깐 뒤 저절로 넘어간다.
   *  [중지] = onStop(자동 진행 끄기) 뒤 그 자리부터 손으로 */
  autoRun?: { onStop: () => void; /** 자동 블록 켬/끔 (C.864 — 걷기와 같은 창 안 스위치, 바로 반영) */ blocks?: () => boolean; onBlocks?: (on: boolean) => void };
}

/** 자동 진행 중 결과 창이 저절로 넘어가기까지 (C.732) */
const AUTO_RESULT_MS = 1400;

/** 장비 발동 이름·효과 한 줄 (GDD 105장 수정 4) */
function gearActiveText(p: CombatParams): string {
  const g = p.activeGear;
  if (!g) return '발동 장비 없음';
  const name = '장비';
  return g.effect === 'shield' ? `${name} — ${g.seconds}초 받는 피해 −${Math.round(g.reduction * 100)}%` : `${name} — 일반 공격 ${g.powerInAttacks}회분 피해`;
}

/** 블록 이름 (GDD 84장 4번, C.138): 스킬 = 계열 약어(조·탄·교)·`막기`·`회복`(속성은 색으로만), 공허 = `공허`, 콤보 = `콤보_계열` */
export function blockName(b: Block, labels: BattleLabels, factionId: string, p: CombatParams): string {
  if (b.kind === 'void') return labels.voidBlock;
  if (b.kind === 'combo') return comboBlockLabel(labels, comboOf(p, b.traitId)?.family);
  if (b.kind === 'liberation') return liberationBlockLabel(factionId, p.playerElements[0]);
  // 초월자 전용 블록 (GDD 12-4 v6.048): 데이터의 블록 이름 (경화수월·귀도·프라고르)
  const kb = kitBlockOf(p, b.traitId);
  if (kb) return kb.name;
  // 진화체 특수 블록 (GDD 8-7 1차, C.499): 데이터 이름 (노도 연격 등)
  const es = evoSpecialOf(p, b.traitId);
  if (es) return evoText(es.name, factionId);
  const src = sourceOf(p, b.traitId);
  // 물공 특수 블록 (GDD 49장): 기본 공격 블록이 물공 블록인 몸은 표의 이름(종족별 데이터)
  // 진화체 고유 블록 (GDD 8-7 v6.487, C.757): 그 속성·계열 블록 하나만 바뀐 이름(물공 블록·대응표 이름)
  if (p.formBlock?.name && src?.role === 'attack' && isFormBlockUse(p, src.id, b.family ?? src.family, src.element)) return p.formBlock.name;
  const name = skillBlockLabel(labels, b.family ?? src?.family, src?.role ?? 'attack');
  return name ?? (b.traitId && !isBasicBlockId(b.traitId) ? traitName(b.traitId, factionId) : labels.skillBlock);
}

/** 블록 약어 = 블록 이름. 한 줄(4자)을 넘으면 `_` 뒤에서 줄을 나눈다 (예 노멀_ 막기) */
export function blockAbbr(b: Block, labels: BattleLabels, factionId: string, p: CombatParams): string {
  const name = blockName(b, labels, factionId, p);
  return pickAbbr(undefined, Array.from(name).length > ABBR_LINE_CHARS ? name.replace('_', '_ ') : name);
}

/** 사건의 스킬 블록 표시 이름 (계열 약어·막기·회복, 84장 4번) */
function eventBlockLabel(e: Extract<CombatEvent, { kind: 'block' }>, s: CombatState, labels: BattleLabels, factionId: string): string {
  if (s.params.formBlock?.name && e.role === 'attack' && isFormBlockUse(s.params, e.traitId, e.family, e.element)) return s.params.formBlock.name; // C.757 진화체 고유 블록
  return skillBlockLabel(labels, e.family, e.role) ?? (e.traitId && !isBasicBlockId(e.traitId) ? traitName(e.traitId, factionId) : labels.skillBlock);
}

/** 피해 줄의 속성 피해 표시 (GDD 48장 4·7번): 0 이 아닐 때만 " (불 +50%)", 융합은 " (물·흙 +15%)" */
function elemText(elem: ElemHit | undefined, factionId: string): string {
  return elem && elem.pct !== 0 ? ` (${elem.ids.map((id) => elementDamageAbbr(id, factionId)).join('·')} ${elementDamagePct(elem.pct)})` : '';
}

interface LogLine {
  role: LogRole;
  icon: string;
  text: string;
}

/** 사건 한 줄 (전투 연출 텍스트) */
/** 적 공격 분류 글자 '물리 '·'특수 ' (GDD 245장 11 — 혼합 적은 공격마다 굴린 결과). 분류가 없으면 '' */
const catWord = (cat: HitCategory | undefined, factionId: string): string => (cat ? `${categoryName(cat, factionId)} ` : '');

function eventLine(e: CombatEvent, s: CombatState, labels: BattleLabels, factionId: string): LogLine | null {
  const n = (v: number) => Math.round(v);
  switch (e.kind) {
    // 펫 고유 특성·부활 (GDD 9-4 v6.377, C.650)
    case 'pet-buff':
      return e.heal !== undefined
        ? { role: 'guard', icon: 'i-heal', text: `펫 — ${petUniqueName(e.petId, factionId)}! 체력 ${n(e.heal)} 회복` }
        : e.seconds > 0
          ? { role: 'guard', icon: 'i-care-pet', text: `펫 — ${petUniqueName(e.petId, factionId)}! ${Math.round(e.seconds * 10) / 10}초 동안 +${Math.round(e.value * 1000) / 10}%` }
          : { role: 'guard', icon: 'i-care-pet', text: `펫 — ${petUniqueName(e.petId, factionId)}!${e.buff === 'spawn' ? ' 블록 1개' : ` (${e.value})`}` };
    // 까마귀 방어막·미역대사 따라 쓰기 (C.659)
    case 'pet-ward':
      return { role: 'guard', icon: 'i-guard', text: `펫 방어막이 적 공격을 막았습니다 (${n(e.damage)} 무효)` };
    case 'pet-echo':
      return { role: 'attack', icon: 'i-care-pet', text: `펫 따라 쓰기! ${n(e.damage)} 피해` };
    // 추가 데미지 (GDD 7-3 v6.399, C.672): 그 타와 따로 한 줄
    case 'extra-hit':
      return { role: 'attack', icon: LOG_ICON.attack, text: `추가 데미지 ${n(e.damage)}` };
    case 'pet-revive':
      return { role: 'chain', icon: 'i-care-pet', text: `펫 공통 특성 — 부활! 체력 ${n(e.heal)} 회복하고 일어났습니다` };
    case 'block': {
      // 초월자 전용 블록 (GDD 12-4 v6.048): 기술 이름(체인 단계·마무리 기술) + 반격 성공
      if (e.kitName && e.kitCharge !== undefined) {
        // 충전 블록 (GDD 12-4 v6.069 월아천충): 피해 없이 다음 평타 충전
        return { role: e.chain > 1 ? 'chain' : 'attack', icon: e.chain > 1 ? `i-chain-${Math.min(3, e.chain)}` : LOG_ICON.attack, text: `${e.kitName}${e.chain > 1 ? ` ${labels.chain}${e.chain}` : ''} — 다음 일반 공격 ${e.kitName} ${e.kitCharge}번` };
      }
      if (e.kitName) {
        const kitText = `${e.kitName}${e.chain > 1 ? ` ${labels.chain}${e.chain}` : ''}! ${n(e.damage)} 피해${e.crit ? ' (치명!)' : ''}${e.kitCounter ? ' · 반격' : ''}${e.heal > 0 ? ` · 회복 +${n(e.heal)}` : ''}${e.kitFinisher ? ' · 적 공격 불능' : ''}`;
        return { role: e.chain > 1 || e.kitCounter || e.kitFinisher ? 'chain' : 'attack', icon: e.kitFinisher || e.kitCounter ? 'i-special' : e.chain > 1 ? `i-chain-${Math.min(3, e.chain)}` : LOG_ICON.attack, text: kitText };
      }
      // 블록 이름은 `속성_계열`(GDD 20장 v5.4), 계열 공격은 단계 기술 이름(17-3)을 뒤에 붙인다
      // 계열 단계를 넘긴 체인 (C.514 현음 '사현'·'칠성'): 진화체 고유 능력 이름
      const over = e.block === 'skill' && e.role === 'attack' && e.chain > s.params.chainMultipliers.length ? evoChainTierOf(s, e.chain) : null;
      const skillName = e.block === 'skill' ? (over ? evoText(over.name, factionId) : familySkillName(labels, e.family, e.chain)) : null;
      const name = e.block === 'skill'
        ? `${eventBlockLabel(e, s, labels, factionId)}${e.chain > 1 ? ` ${labels.chain}${e.chain}` : ''}${skillName ? ` 「${skillName}」` : ''}`
        : e.block === 'combo' ? comboBlockLabel(labels, comboOf(s.params, e.traitId)?.family) : e.block === 'liberation' ? liberationBlockLabel(factionId, e.element) : labels.voidBlock;
      // 피해 없는 진화체 블록 (GDD v6.133, C.499): 이름만
      if (e.noDamage) return { role: e.chain > 1 ? 'chain' : 'attack', icon: e.chain > 1 ? `i-chain-${Math.min(3, e.chain)}` : LOG_ICON.attack, text: `${name}!` };
      const parts = [`${name}! ${n(e.damage)} 피해${elemText(e.elem, factionId)}${e.crit ? ' (치명!)' : ''}`]; // 상성 문구 삭제 (C.704, 사용자 "효과가 굉장하다 안보여 빼")
      if (e.heal > 0) parts.push(`${labels.role.heal} +${n(e.heal)}`);
      if (e.guardSeconds > 0) {
        // 막기 (GDD 105장 수정 v5.233): 강공격만 완전히 막는다 — 막기 버튼은 피해 줄 없이 이 줄만
        const g = `${labels.role.guard} ${e.guardSeconds}초 (강공격 완전 막기)`;
        if (e.damage <= 0) return { role: 'guard', icon: 'i-guard', text: `${g}!` };
        parts.push(g);
      }
      if (e.bonus === 'reflect') parts.push('반사 준비');
      if (e.bonus === 'cleanse') parts.push('봉인 해제');
      if (e.block === 'void') parts.push(`${labels.riskGauge} ↑`);
      const text = parts.join(' · ');
      if (e.block === 'void') return { role: 'void', icon: 'i-void', text };
      if (e.block === 'combo' || e.block === 'liberation') return { role: 'chain', icon: 'i-special', text };
      if (e.chain > 1) return { role: 'chain', icon: `i-chain-${Math.min(3, e.chain)}`, text };
      const role: LogRole = e.role ?? 'attack';
      return { role, icon: LOG_ICON[role], text };
    }
    case 'combo':
      return { role: 'chain', icon: 'i-special', text: `콤보! ${comboBlockLabel(labels, comboOf(s.params, e.comboId)?.family)} 블록이 생겼습니다 (${comboName(e.comboId, factionId)})` };
    case 'player-attack':
      // 충전 평타·마무리 평타 (GDD 12-4 v6.069 월아천충·최후의 월아천충): 맞는 순간 한 줄 (보통 평타는 줄 없음)
      if (e.kitShot && e.landed) return { role: e.kitFinisher ? 'chain' : 'attack', icon: e.kitFinisher ? 'i-special' : LOG_ICON.attack, text: `${e.kitShot}! ${n(e.damage)} 피해${e.crit ? ' (치명!)' : ''}` };
      return null;
    case 'liberation-ready':
      // 게이지 소모형 (GDD 12-4 v6.069): 수련 게이지가 가득이면 두 번째 해방(무월)
      if (s.params.kit?.mastery && kitMasteryOn(s)) return { role: 'chain', icon: 'i-special', text: `${s.params.kit.mastery.name} 가득 — ${s.params.kit.mastery.releaseName} 준비, 캐릭터를 누르세요` };
      // 리스크 소모형 해방 (GDD 12-4 v6.050): 게이지 옆 [해방 이름] 버튼으로도
      if (s.params.kit?.riskRelease) return { role: 'chain', icon: 'i-special', text: `${labels.riskGauge} ${s.params.kit.riskRelease.minRisk} — ${labels.liberation.name}` };
      return { role: 'chain', icon: 'i-special', text: `${labels.liberation.name} 준비 — 캐릭터를 누르세요` }; // GDD 139장 3
    case 'heavy-cast':
      return { role: 'cast', icon: 'i-cast', text: `강공격 예고! ${e.seconds}초 안에 ${labels.role.guard} 버튼으로 막으세요` };
    // 허무 적의 처형 (GDD 8-8 v6.160 ④, C.531)
    case 'foe-execute':
      return { role: 'cast', icon: 'i-warn', text: '처형 시도! 줄어드는 원이 표식에 닿는 순간 눌러 막으세요' };
    case 'foe-execute-end':
      return e.ok
        ? { role: 'guard', icon: 'i-guard', text: `처형을 막았습니다! ${n(e.damage)} 피해 · 적 ${e.stunSeconds}초 스턴(받는 피해 ×${s.params.foeExecute?.stunTakenMult ?? 1})` }
        : { role: 'cast', icon: 'i-broken', text: '처형당했습니다.' };
    case 'heavy-hit':
      return e.guarded
        ? { role: 'guard', icon: 'i-guard', text: `강공격을 막았습니다! ${n(e.damage)} ${catWord(e.cat, factionId)}피해${e.reflected > 0 ? ` · ${n(e.reflected)} 반사` : ''}` }
        : { role: 'cast', icon: 'i-cast', text: `강공격 적중! ${n(e.damage)} ${catWord(e.cat, factionId)}피해` };
    case 'seal':
      return { role: 'cast', icon: 'i-seal', text: `봉인! ${e.seconds}초 동안 ${labels.skillBlock} 생성 정지` };
    case 'cell-seal':
      return { role: 'cast', icon: 'i-lock', text: `블록 봉인! ${labels.skillBlock} 1칸을 ${e.seconds}초 동안 쓸 수 없습니다` };
    case 'boss-phase':
      return { role: 'cast', icon: 'i-warn', text: `페이즈 ${e.phase}! ${shownName(pickFaction(s.enemy.def.name, factionId))}의 공격이 빨라졌습니다` };
    case 'boss-summon':
      return { role: 'cast', icon: 'i-warn', text: `졸개가 앞을 막아섭니다! 내 공격을 먼저 받습니다 (체력 ${n(e.hp)})` };
    case 'minion-attack':
      return { role: 'cast', icon: 'i-cast', text: `졸개의 공격 ${n(e.damage)} 피해${e.guarded ? ' (막기로 경감)' : ''}` };
    case 'minion-down':
      return { role: 'chain', icon: 'i-chain-3', text: '졸개를 쓰러뜨렸습니다!' };
    case 'kit-line':
      return { role: 'chain', icon: 'i-special', text: `「${e.text}」` };
    // 자세 모드 (GDD 12-4 천년혈전, C.460)
    case 'kit-stance':
      return { role: 'chain', icon: 'i-swap', text: `자세 — ${e.name}` };
    case 'kit-parry':
      return e.ok ? { role: 'guard', icon: 'i-guard', text: `${stanceOf(s)?.parry?.name ?? labels.role.guard} 성공! 적 자세가 무너졌습니다` } : { role: 'guard', icon: 'i-guard', text: `${stanceOf(s)?.parry?.name ?? labels.role.guard} 빗나감` };
    case 'kit-break': {
      const bt = s.params.kit?.stance?.stances.find((x) => x.draw)?.draw?.breakTaken ?? 0;
      return { role: 'void', icon: 'i-warn', text: `자세 무너짐! 일반 공격 취소 · ${e.seconds}초 동안 받는 피해 +${Math.round(bt * 100)}%` };
    }
    case 'kit-stack':
      return { role: 'chain', icon: 'i-special', text: `${s.params.kit?.stackName ?? '스택'} ${e.stack}/${e.full}` };
    case 'evade':
      // 폭주 중 회피 (GDD 101장 4번)
      return { role: 'guard', icon: 'i-guard', text: '회피! 적의 공격을 통째로 피했습니다' };
    case 'boss-element':
      return { role: 'cast', icon: 'i-weak', text: `${shownName(pickFaction(s.enemy.def.name, factionId))}의 속성이 ${elementName(e.element, factionId)}(으)로 바뀌었습니다!` };
    case 'stance':
      return { role: 'guard', icon: 'i-guard', text: `방어 자세! ${e.seconds}초 동안 내 블록 피해 감소 · 블록을 쓰면 반격` };
    case 'stance-end':
      return { role: 'guard', icon: 'i-guard', text: '방어 자세가 풀렸습니다' };
    case 'counter':
      return { role: 'cast', icon: 'i-cast', text: `반격! ${n(e.damage)} ${catWord(e.cat, factionId)}피해${e.guarded ? ' (막기로 경감)' : ''}` };
    case 'shuffle':
      return { role: 'chain', icon: 'i-swap', text: '블록 바의 순서가 섞였습니다' };
    case 'ability':
      // 진화체 특성 발동 (C.89, GDD 39장 5번)
      return { role: 'chain', icon: 'i-rare', text: `${abilityProcText(e.effect, factionId)}${e.damage > 0 ? ` ${n(e.damage)} 피해` : ''}` };
    case 'evo-proc':
      // 진화체 고유 능력 발동 (GDD 8-7 1차, C.499): 데이터 글자
      return { role: 'chain', icon: 'i-special', text: `${e.text}${e.damage > 0 ? ` ${n(e.damage)} 피해` : ''}` };
    case 'liberate':
      if (e.endless) return { role: 'chain', icon: 'i-special', text: e.name ?? labels.liberation.name };
      return { role: 'chain', icon: 'i-special', text: `${labels.liberation.cutin} ${e.seconds}초 동안 블록이 빠르게 나옵니다${e.unique ? ' · 공격 속도·체인 속도 ↑' : ''}` };
    case 'item':
      return { role: 'heal', icon: 'i-heal', text: `${consumableName(e.id)}! ${e.effect === 'heal' ? `체력 +${n(e.heal)}` : `${battleItemText(e.id)}`}` };
    case 'gear':
      return { role: 'chain', icon: e.effect === 'shield' ? 'i-guard' : 'i-attack', text: e.effect === 'shield' ? `장비 발동! ${gearActiveText(s.params)}` : `장비 발동! ${n(e.damage)} 피해` };
    case 'kit-risk':
      return { role: 'void', icon: 'i-risk', text: `${labels.riskGauge} ${e.spent < 0 ? '+' : '−'}${Math.round(Math.abs(e.spent) * 10) / 10} (${Math.round(e.risk)})` };
    case 'liberation-end':
      // 게이지 소모형 (GDD 12-4 v6.069): 호로화 0 → 각호고 풀림·무월수련 / 최후의 월아천충 → 무월 풀림·호로화 가득
      if (e.endless && s.params.kit?.riskDrain) return { role: 'void', icon: 'i-risk', text: (kitRiskOf(s) ?? 0) > 0 ? `${s.params.kit.mastery?.releaseName ?? labels.liberation.name} 풀림 — ${labels.riskGauge} ${s.params.kit.riskDrain.limit}` : `${labels.liberation.name} 풀림 — ${labels.riskGauge} 0${s.params.kit.mastery ? ` · ${s.params.kit.mastery.name} 시작` : ''}` };
      if (e.endless) return { role: 'void', icon: 'i-risk', text: `${labels.liberation.name} 풀림 — ${labels.riskGauge} ${s.params.kit?.riskRelease?.minRisk ?? 0} 밑` };
      return { role: 'void', icon: 'i-risk', text: e.risk > 0 ? `${labels.liberation.endText} ${labels.riskGauge} +${Math.round(e.risk * 10) / 10}` : labels.liberation.endText.split('.')[0] + '.' };
    case 'end':
      return e.status === 'won' ? { role: 'chain', icon: 'i-flag-win', text: `${shownName(pickFaction(s.enemy.def.name, factionId))}을(를) 쓰러뜨렸습니다!` } : null;
    default:
      return null;
  }
}

function safeStorage(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

/** 상태 칩 하나: 아이콘 + 이름 + 값(시간·횟수) */
function statusChip(mod: 'guard' | 'seal' | undefined, iconId: string, label: string): { root: HTMLElement; value: HTMLElement } {
  const root = el('span', mod ? `bha-chip bha-chip--${mod}` : 'bha-chip');
  const value = el('span', 'bha-chip__time');
  root.append(icon(iconId), label, ' ', value);
  root.hidden = true;
  return { root, value };
}

/** 상태 바 값 글자(첫 글자 노드)만 바꾼다 */
function setMeterValue(root: HTMLElement, value: number, max?: number): void {
  const t = root.querySelector('.bha-meter__value')?.firstChild;
  const text = String(value);
  if (t && t.nodeValue !== text) t.nodeValue = text;
  // 최대값이 바뀌는 경우(해방 중 최대 체력, GDD 22-5)
  const small = max === undefined ? null : root.querySelector('.bha-meter__value small');
  if (small && max !== undefined && small.textContent !== ` / ${max}`) {
    small.textContent = ` / ${max}`;
    root.setAttribute('aria-valuemax', String(max));
  }
}

/** 모든 전투에 복귀 (GDD 7절 v6.544, C.826 — 사용자 2026-12-10 "모든 전투에 복귀 다넣어"): 일시정지 창에 [그만두기](onQuit) 또는 [귀환](onReturn)이 꼭 있다.
 *  onGiveUp = 도중 귀환이 없는 모험(스토리·튜토리얼 — C.856)의 전투: [귀환] 자리에 [포기] (C.862, 사용자 2026-12-14 "아니 시발 자꾸 모험에 모험 포기 사라지냐 왜").
 *  타입으로 강제 — 새 전투 종류가 둘 다 빼먹으면 타입체크에서 걸린다 (목록·점검 = src/ui/battleModes.ts · tests/c826) */
export type BattleExit = { onQuit: () => void } | { onReturn: () => void } | { onGiveUp: () => void; giveUpCondition?: number };
export type BattleViewOptions = BattleViewBaseOptions & BattleExit;

export function battleView(root: HTMLElement, faction: FactionConfig, s: CombatState, opts: BattleViewOptions): void {
  // 전투 기반 (C.436): 블록·계열·콤보·해방 이름은 기반 종족(bf), 리스크·패배 상태·사냥터 같은 트랙 몫은 트랙 종족(faction)
  const bf = opts.combatFaction ?? faction;
  const labels = {
    ...battleLabels(bf, opts.tierIndex ?? 0, s.params.liberationUnique, s.params.liberationUnique ? formReleaseCutin(opts.formId ? tryGetForm(opts.formId) : undefined, bf.id) : null),
    riskGauge: faction.riskGaugeName, defeatState: faction.defeatStateName, huntingGround: faction.huntingGroundName, factionName: faction.name,
  };
  // 초월자 해방 이름 (GDD 12-4 v6.048 — 아이젠 = 붕옥 융합): 초월자 데이터 kit.liberationName
  if (s.params.kit) labels.liberation = { ...labels.liberation, name: s.params.kit.liberationName, cutin: s.params.kit.riskRelease || s.params.kit.riskDrain ? s.params.kit.liberationName : `${s.params.kit.liberationName}!` };
  const p = s.params;
  const enemy = s.enemy.def;
  const enemyName = shownName(pickFaction(enemy.name, faction.id));
  const top = maxChain(p);
  /** 지금 체인 상한 (C.514 현음: 진화체 chainExtend — 4, 만해 5). 바 묶음·체인 표시는 이것, 체인3 칩·연출 단계는 top(계열 단계) */
  const capNow = () => chainCapOf(s);
  /** 계열 단계를 넘긴 체인의 기술 이름 (C.514 현음 '사현'·'칠성') */
  const overTierName = (chain: number): string | null => {
    const t = chain > top ? evoChainTierOf(s, chain) : null;
    return t ? evoText(t.name, bf.id) : null;
  };
  const hardName = evoText(evoHardenName(p) ?? undefined, bf.id);
  const cap = p.trayCapacity;
  /** 설정 화면 '전투 효과' (피해 숫자·진동·효과음·흔들림). 전투 시작 때 읽는다 */
  const fx = loadFxSettings(safeStorage());
  if (fx.sound) hookAudioUnlock();
  /** 적 속성 칩 (GDD 20-2): 적 속성만 — 약점 속성은 보여 주지 않는다 (C.704, 사용자 2026-12-08 "전투창에 적 약점 속성 보여주지 마". 상성 계산은 그대로) */
  // 보스 기믹 element 는 전투 중 속성이 바뀐다 (GDD 35장) — 칩은 지금 속성(s.enemy.def)으로 다시 그린다
  const fillElementChip = (c: HTMLElement): HTMLElement => {
    const elId = s.enemy.def.element;
    c.replaceChildren(elementMark(elId, faction.id));
    return c;
  };
  const elementChip = (): HTMLElement => fillElementChip(el('span', 'bha-chip bha-chip--attr'));
  /** 적 속성 = 적 체력 바 앞(왼쪽) 동그란 속성 그림만 (GDD 7-4, 사용자 2026-12-14 "별도 카드로 적 속성 띄우지 말고, 그냥 체력바 앞에 속성 이미지 동그란거만"): 바 위치·폭은 그대로, 바 앞 여백에 */
  const foeElDot = el('span', 'bha-v2hp__el');
  const fillFoeElDot = (): void => {
    foeElDot.replaceChildren(elementDot(s.enemy.def.element, faction.id));
    foeElDot.title = elementName(s.enemy.def.element, faction.id);
  };
  fillFoeElDot();

  // ── 1. 적 이름·약점 (필드 위 한 줄 왼쪽, v2 칩) ──
  const foeName = el('div', 'bha-v2foename');
  const foeTitle = el('h1', 'bha-display bha-lg bha-v2foename__text', enemyName);
  foeTitle.title = enemyName; // 칩에 밀려 말줄임이 되어도 전체 이름 (C.160)
  foeName.append(foeTitle);
  if (opts.boss || s.boss) foeName.append(v2Chip('보스', 'danger')); // 보스 기믹이 있으면 보스 (테스트 바로 전투는 opts.boss 없이 들어온다, C.160)
  else if (enemy.class === 'elite') foeName.append(v2Chip('강적', 'danger'));
  const foeHead = el('header', 'bha-v2foehead');
  foeHead.append(foeName);
  // 필드 가운데 칩 줄 (C.160, 핸드오프 Battle.dc.html 의 '강공격·봉인' 칩 자리 left 290·top 45): 알림·임시·패턴·페이즈·졸개 칩을 나·적 그림 사이에 세로로 쌓는다.
  // 위 한 줄에 다 넣으면 적 이름이 말줄임으로 사라지고 칩끼리 겹쳤다 (GDD 98장 A5)
  const fieldTags = el('div', 'bha-v2fieldtags');
  if (opts.notice) fieldTags.append(v2Notice('', opts.notice, 'i-info'));

  const patternView = PATTERN_VIEW[enemyPatternKind(enemy)];
  const patternChipEl = (): HTMLElement => v2Chip(patternView!.label, 'default', { icon: patternView!.icon });
  if (patternView) fieldTags.append(patternChipEl());
  // 보스 페이즈 칩 (GDD 25-3): 지금 페이즈 / 전체 페이즈
  const phaseChip = v2Chip('', 'danger', { icon: 'i-warn' });
  phaseChip.classList.add('bha-battle__phase');
  const phaseText = () => `페이즈 ${s.boss?.phase ?? 1}/${(s.boss?.setup.phases.length ?? 0) + 1}`;
  if (s.boss) {
    phaseChip.append(el('span', '', phaseText()));
    fieldTags.append(phaseChip);
  }
  // 졸개 칩 (보스 기믹 summon, GDD 35장): 졸개가 서 있는 동안 체력 표시
  const minionText = el('span');
  const minionChip = v2Chip('', 'danger', { icon: 'i-guard' });
  minionChip.classList.add('bha-battle__minion');
  minionChip.append(minionText);
  minionChip.hidden = true;
  if (s.boss?.setup.gimmick === 'summon') fieldTags.append(minionChip);

  // ── 2. 유닛 두 칸: 머리 위 게이지 / 그림 / 체력 바 (GDD 18-6, 핸드오프 필드 200px) ──
  // 머리 위 게이지: 적 = 강공격 예고(시전 바, 항상 한 칸 자리를 지킨다) + 방어 자세, 나 = 봉인 + 막기. 엔진 이벤트·상태에서 읽기만 한다
  const castGauge = headGaugeEl('cast', 'i-cast', '강공격 예고');
  const stanceGauge = headGaugeEl('stance', 'i-guard');
  const sealGauge = headGaugeEl('seal', 'i-seal');
  const guardGauge = headGaugeEl('guard', 'i-guard');
  const weakenGauge = headGaugeEl('weaken', 'i-heal');
  let blockedUntil = 0;
  let blockedDamage = 0;
  const heads = (...gauges: HeadGauge[]): HTMLElement => {
    const h = el('div', 'bha-unit__heads');
    h.append(...gauges.map((g) => g.root));
    return h;
  };
  const foeHeads = heads(castGauge, stanceGauge);
  foeHeads.dataset.help = 'battle.cast';
  const meHeads = heads(sealGauge, guardGauge, weakenGauge);
  const totals = { seal: 0, guard: 0, stance: 0, weaken: 0 };

  const foe = foeEl(enemy.class === 'elite' ? 'foe-b' : 'foe-a', elementColor(enemy.element), foeArtOf(enemy.id));
  // 내 그림 한 장 (몸통박치기 연출 대상, GDD 17-4). 그림 파일이 없으면 자리표시 도형
  const heroArt = heroArtOf(roomOf(faction), faction.id, opts.tierIndex ?? 0, opts.skinId);
  const hero = heroEl(heroArt);
  // 두 번째 해방 중 몸 그림 (C.456 무월 — 초월자 데이터 kit.mastery.releaseArt, 몸 뒤·몸 앞 불꽃 레이어). 데이터·그림 파일이 없으면 null(그림 그대로)
  const secondArtKey = s.params.kit ? tryGetTranscendent(s.params.kit.id)?.kit?.mastery?.releaseArt : undefined;
  const secondArt = secondArtKey ? layeredArt(secondArtKey, (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/') : null;
  const heroSecond = secondArt ? heroAltEl(hero.body, secondArt) : null;
  // 프레임 애니 (GDD 26장): 있는 동작만. 없으면 null / 없는 동작은 기존 연출. 해방 중 바꿔 입은 몸이 종이인형이면(C.465 무월) 그동안 그 몸이 동작을 받는다
  const heroAnimBase = animOf(hero.root);
  const heroAnim = heroSecond?.anim ? switchAnim(heroAnimBase, heroSecond.anim, () => heroSecond.on) : heroAnimBase;
  // 실시간 불꽃 (C.461, 도트 세션 live.py): 그림 데이터 layers.live 가 있으면 몸 뒤를 캔버스로 — 불이 장면에 남아 돌진하면 뒤로 끌린다. 동작 줄이기면 PNG 레이어 그대로
  const liveData = secondArt?.layers?.live ? LIVE_FLAMES[secondArt.layers.live] ?? null : null;
  const liveFlame = liveData && secondArt && hero.body.parentElement && !prefersReducedMotion()
    ? mountLiveFlame(hero.body.parentElement, hero.body, liveData, {
      scale: secondArt.fieldScale ?? secondArt.scale,
      dyPct: secondArt.offsetY,
      dashOf: () => {
        const t = getComputedStyle(hero.root).transform;
        if (!t || t === 'none') return [0, 0];
        const m = new DOMMatrixReadOnly(t);
        return [m.e, m.f];
      },
    })
    : null;
  const foeAnim = animOf(foe);

  // 체력 바 (핸드오프 게이지 hp·foe + 숫자 "78 / 108" — 숫자는 막대 안, GDD 127장 1): 값만 제자리에서 바꾼다
  const hpBar = (kind: 'hp' | 'foe', label: string, now: number, max: number): HpBar => {
    const root = el('div', 'bha-v2hp');
    const gauge = v2Gauge(kind, 100, { width: '184px', label });
    const num = el('span', 'bha-num bha-sm bha-b');
    const nowEl = el('span', '', String(now));
    const maxEl = el('span', 'bha-t2', ` / ${max}`);
    maxEl.style.fontWeight = '500';
    num.append(nowEl, maxEl);
    root.append(gauge, num);
    return { root, gauge, nowEl, maxEl };
  };
  const enemyHp = hpBar('foe', '적 체력', hpNumbers(s.enemy.hp, s.enemy.maxHp).now, hpNumbers(s.enemy.hp, s.enemy.maxHp).max);
  // 빈사 중 내 체력 = 지금 / 원래 최대 (GDD 3절 v6.320, C.610): 엔진 최대(상한 10%) × playerHpShown — 막대도 원래 최대 기준, 상한 위는 막힌 구간
  const shownMaxHp = (): number => s.player.maxHp * (s.params.playerHpShown ?? 1);
  const playerHp = hpBar('hp', '내 체력', hpNumbers(s.player.hp, shownMaxHp()).now, hpNumbers(s.player.hp, shownMaxHp()).max);
  setV2GaugeCap(playerHp.gauge, s.params.playerHpShown && s.params.playerHpShown > 1 ? 1 / s.params.playerHpShown : null);
  playerHp.root.dataset.help = 'battle.hp'; // 각본 전투 카드 대상 (C.199)
  hero.root.dataset.help = 'battle.hero'; // 각본 전투 '일반 공격은 자동' 카드 대상 (GDD 224장 1)
  /** 적 체력 바: 무적 적(수련장 기본 훈련 인형 · 적 설정 창 '무적', GDD 8-9 v6.316)은 늘 가득 + 숫자 '∞' (C.605) */
  const foeImmortal = s.params.enemyImmortal === true;
  const drawEnemyHp = (): void => {
    if (!foeImmortal) return setHpBar(enemyHp, s.enemy.hp, s.enemy.maxHp);
    setHpBar(enemyHp, s.enemy.maxHp, s.enemy.maxHp);
    if (enemyHp.nowEl.textContent !== '∞') enemyHp.nowEl.textContent = '∞';
    if (enemyHp.maxEl.textContent !== '') enemyHp.maxEl.textContent = '';
  };
  if (foeImmortal) enemyHp.root.dataset.immortal = '';
  enemyHp.root.prepend(foeElDot);
  drawEnemyHp();
  setHpBar(playerHp, s.player.hp, shownMaxHp());
  // 처형선 (GDD 8-8, C.499 — 사용자 "블록용 처형 선은 다른 색으로"): 적 체력 막대 위 세로선 두 개 — 평타선(처형 특성)·블록선(처형 특수 블록)
  const execLines = { basic: el('span', 'bha-execline'), block: el('span', 'bha-execline bha-execline--block') };
  execLines.basic.hidden = true;
  execLines.block.hidden = true;
  enemyHp.gauge.append(execLines.basic, execLines.block);
  let execShown = '';
  const drawExecLines = (): void => {
    const L = s.evo || s.params.abilityEffects.execute ? evoExecLinesOf(s) : { basic: 0, block: 0 };
    const key = `${L.basic}|${L.block}`;
    if (key === execShown) return;
    execShown = key;
    for (const k of ['basic', 'block'] as const) {
      const node = execLines[k];
      node.hidden = !(L[k] > 0);
      node.style.left = `${Math.round(L[k] * 1000) / 10}%`;
      node.title = `${k === 'basic' ? '처형선(일반 공격)' : '처형선(블록)'} ${Math.round(L[k] * 1000) / 10}%`;
    }
  };
  drawExecLines();
  // 스택 네모 줄 (GDD 7-13, C.471): 체력 막대 바로 위 — 내 것 = 내 막대, 적에게 건 것 = 적 막대
  const meMarks = statusMarkRow('self');
  const foeMarks = statusMarkRow('foe');
  const unit = (cls: string, headsEl: HTMLElement, fig: HTMLElement, hp: HTMLElement, markRow: HTMLElement): HTMLElement => {
    const u = el('div', `bha-unit ${cls}`);
    const figBox = el('div', 'bha-unit__fig');
    figBox.append(fig);
    const hpBox = el('div', 'bha-unit__hp');
    hpBox.append(markRow, hp);
    u.append(headsEl, figBox, hpBox);
    return u;
  };
  /** 처형 원이 틱 사이를 매끄럽게 줄어들게 — 실시간 루프의 쌓인 시간(ms). 루프가 정해지면 바꿔 끼운다 */
  let execAcc: () => number = () => 0;
  const units = el('div', 'bha-v2units');
  const foeUnit = unit('bha-unit--foe', foeHeads, foe, enemyHp.root, foeMarks);
  units.append(unit('bha-unit--me', meHeads, hero.root, playerHp.root, meMarks), foeUnit);
  // 허무 적 처형 막기 (GDD 8-8 v6.160 ④, C.531): 전투 화면 가운데 원형 표식 + 바깥에서 줄어드는 원 테두리 — 테두리가 표식에 닿는 순간 누른다
  const execRing = el('button', 'bha-execring');
  execRing.type = 'button';
  execRing.hidden = true;
  execRing.setAttribute('aria-label', '처형 막기');
  execRing.dataset.sc = 'execute-guard';
  execRing.append(el('span', 'bha-execring__ring'), el('span', 'bha-execring__label', '막기'));
  units.append(execRing);
  // 테스트 모드 적 설정 (C.457): 적 자리를 비우고 그 자리에 [적 설정] 버튼
  if (opts.emptyFoe) {
    foeUnit.classList.add('is-empty');
    if (opts.emptyFoe.slot) foeUnit.append(opts.emptyFoe.slot);
  }
  // 펫 (GDD 241-D 4): 데리고 간 펫이 내 옆에서 같이 때린다 — 공격 때 앞으로 튀는 연출 + 피해 숫자
  const petId = s.params.petAttack?.petId ?? null;
  const petEl = petBuddy(petId, petName(petId ?? '', faction), faction, s.params.petAttack?.skin); // 펫 스킨 (C.650)
  if (petEl) {
    petEl.classList.add('bha-pet--battle');
    setPetStanding(petEl); // 전투 중 = 걷기 한 장을 멈춘 서 있는 자세 (C.819)
    units.querySelector('.bha-unit--me .bha-unit__fig')?.append(petEl);
  }
  // 2번째 칸 펫 (GDD 8-7 1차 추성 펫 칸 +1, C.506): 1번째 펫 오른쪽
  const pet2Id = s.params.petAttack2?.petId ?? null;
  const pet2El = petBuddy(pet2Id, petName(pet2Id ?? '', faction), faction);
  if (pet2El) {
    pet2El.classList.add('bha-pet--battle', 'bha-pet--second');
    setPetStanding(pet2El);
    units.querySelector('.bha-unit--me .bha-unit__fig')?.append(pet2El);
  }

  const floats = el('div', 'bha-battle__floats');
  // 사건 로그 (C.63, GDD 28장 3번): 가운데 실시간 안내 대신 [로그] 버튼으로 여는 목록. 닫혀 있으면 안 보인다(일시정지 없이 겹쳐 본다)
  const log = el('div', 'bha-log bha-battle__logpanel');
  log.setAttribute('role', 'log');
  log.setAttribute('aria-label', '전투 기록');
  log.hidden = true;
  // 필드 (핸드오프 `.bha-field`, 위 200px): 위 한 줄 / 나·적 그림 / 체력 바 / 강공격 예고 띠 / 피해 숫자. 그 위에 UI 패널을 띄우지 않는다
  const arena = el('section', 'bha-field bha-battle__arena');
  arena.setAttribute('aria-label', '전투 필드');
  // 효과 레이어: 번쩍임 한 장(투명도만 애니메이션). 조작을 막지 않는다
  const fxFlash = el('div', 'bha-fxflash');
  fxFlash.setAttribute('aria-hidden', 'true');
  // 계열 공격 효과·기술 이름 레이어 (GDD 19-2): 자국·투사체·광선·이름이 여기 뜬다. 조작을 막지 않는다
  const fxLayer = el('div', 'bha-afx-layer');
  fxLayer.setAttribute('aria-hidden', 'true');

  // ── 3. 내 상태 칩 (필드 아래 가운데, 나·적 체력 줄 사이 고정 자리 — C.183 UI 검수: 스킬창 범례 줄 오른쪽에 있을 때는 생기면 [막기]·[소모품] 버튼 위로 넘쳐 겹쳤다).
  //    영력(SP) 바·필살 블록은 C.118 에 삭제 (GDD 66장: 필살기는 저장형만) ──
  const voidChip = v2StatusChip('i-void', labels.voidBlock);
  // 전투 상태 칩 ⓘ (GDD 104장 2 — C.176 이 미룬 전투 칩, 공용 infoTip): 폰 = 누르면, PC = 올리면 설명 창
  // C.185 (GDD 111장 4): 전투 칩 ⓘ 창 = 한 줄 요약 → 하는 일 (수치 줄)
  voidChip.root.append(infoTip(labels.voidBlock, () => ({
    lead: '블록 자리를 빼앗는 손해 블록이다',
    groups: [{ title: SECTION.does, lines: [
      numLine('블록 생성', `${Math.round(voidChanceOf(p) * 100)}% 확률로 ${labels.voidBlock}(으)로 바뀐다`),
      numLine('사용', `${labels.riskGauge} +${p.riskPerVoidBlock}`, `${p.voidStunSeconds}초 경직(내 공격·블록 생성·블록 사용 멈춤, ${labels.role.guard}만 누를 수 있다)`),
    ] }],
  })));
  const meStatus = el('div', 'bha-v2status');
  meStatus.append(voidChip.root); // 체인3 사용 횟수 칩 삭제 (GDD 7-4, 사용자 2026-12-14 "전투화면에 3체인 몇번쓴지 왜보여주는거임? 없애") — 폭주 칩 자리는 그대로(맨 아래)

  // ── 4. 블록 바 (스킬창, 핸드오프 각인 컷) ──
  const tray = v2TrayEl(cap);
  tray.root.dataset.help = 'battle.tray';
  tray.grid.dataset.help = 'battle.runrow';
  const trayNote = el('p', 'bha-tray__note');
  // 블록 역할 범례(■공격 ■폭주 ■콤보 색 점)는 삭제 (GDD 7-4, 사용자 2026-12-14 "바랑 캐릭터 창 사이에 공격 폭주 있는거 머임? 필요해 이거?? 광기 수치 그냥 여기에 표시하면 될거같은데") — 그 자리 = 리스크 게이지 칩(아래)


  // 해방 카드 (GDD 83장, 핸드오프 영력 해방 카드: 스킬창 오른쪽 128px 세로): 블록과 같은 클릭 판정. 게이지가 차면 눌러 해방(한 전투 여러 번), 해방 중에는 남은 시간
  const libOn = p.liberationEnabled;
  // 오오라 색 = 내 속성 색 토큰 (GDD 83장 4번: 진화체 속성에 따라)
  const auraEl = p.playerElements[0];
  // C.216 (GDD 139장 3): 해방 카드·게이지 막대는 숨기고(게이지는 엔진에서 그대로 찬다) 내 캐릭터 그림 칸 전체가 해방 버튼.
  // 가득 차면 캐릭터 주변 아우라(.is-lib-ready), 해방 중 남은 시간은 머리 위 작은 숫자. 누름 판정·기기 ✓ 는 옛 해방 카드와 같다
  const libBtn = el('button', `bha-v2herolib is-disabled${labels.liberation.unique ? ' is-unique' : ''}`);
  libBtn.type = 'button';
  libBtn.dataset.help = 'battle.liberation';
  const libTime = el('span', 'bha-num bha-v2herolib__time');
  libBtn.append(libTime);
  // 무엇으로 차는지·해방 중 나오는 블록 한 줄 (GDD 95장 B2 ③, C.154): C.171(GDD 100장 #37) 범례 줄에서 빼고 해방 버튼 툴팁으로 (자세한 것은 도움말 battle.liberation)
  const hintFull = liberationHint();
  const hintDuring = hintFull.slice(hintFull.lastIndexOf(' · ') + 3); // 해방 중에는 나오는 블록만 ('해방 중 장착 탄·조')
  libBtn.title = hintFull;
  libBtn.hidden = !libOn;
  const libChip = v2Chip('', 'default', { icon: 'i-special' });
  libChip.classList.add('bha-v2libchip');
  const libChipValue = el('span');
  const libChipName = el('span', '', labels.liberation.name);
  libChip.append(libChipName, ' ', libChipValue);
  libChip.hidden = true;
  const libChipRoot = { root: libChip, value: libChipValue };
  // 스택 표시 (GDD 7-13 스택 표시, C.471 사용자 2026-11-17 "적한테 걸리는거면 적 체력바 위에, 나한테 쌓이는거면 내 체력바 위에. 작은 네모 아이콘으로"):
  // 영창·월아천충·최후의 월아천충·자세 스택·발도·자세 무너짐·유지·치명 버프·물공 버프·지속 피해·넉백 = 엔진 statusMarksOf(걸린 쪽·아이콘 = 데이터) → 걸린 쪽 체력 막대 바로 위 네모 줄(statusMarkRows)
  const marks = statusMarkRows(meMarks, foeMarks);
  // 자세 모드 (GDD 12-4 천년혈전, C.460): [자세] 버튼(범례 줄) — 자세 스택·발도·자세 무너짐·유지는 체력 막대 위 네모(C.471)
  const stanceKit = p.kit?.stance ?? null;
  const stanceBtn = stanceKit ? v2Button({ label: '자세', small: true, disabled: true }) : null;
  if (stanceBtn) {
    stanceBtn.classList.add('bha-kitrelease');
    stanceBtn.dataset.sc = 'stance';
    stanceBtn.title = `자세 바꾸기 (대기 ${stanceKit!.switchSeconds}초 · 만해 중엔 못 바꿈)`;
    stanceBtn.style.flexShrink = '0'; // 범례 줄에서 글자가 세로로 접히지 않게 (C.460 캡처 02)
    stanceBtn.style.whiteSpace = 'nowrap';
  }
  let stanceShown = '';
  // 초월자 대사 띠 (GDD 12-4 v6.048): 반격 성공·되살아남 대사를 장면 가운데에 잠깐
  const kitLine = el('div', 'bha-kitline');
  kitLine.setAttribute('role', 'status');
  kitLine.setAttribute('aria-live', 'polite');
  kitLine.append(el('span', 'bha-kitline__text'));
  /** 마무리 평타 연출 자막 (C.473, GDD 12-4 v6.102): 지금 띄운 자막 번호 (−1 = 없음) · 자막 끄기 타이머(앞 자막 타이머가 다음 자막을 끄지 않게 하나만) */
  let cineCaption = -1;
  let cineCapTimer = 0;
  // 해방 컷인 (공통 연출 하나, 11-5 변주는 미정): 장면 위에 한 줄
  const libCut = el('div', 'bha-libcut');
  libCut.setAttribute('aria-hidden', 'true');
  libCut.append(el('span', 'bha-libcut__text', labels.liberation.cutin));
  // 해방 준비 (GDD 215장, C.353): 가득 차는 순간 '<해방 이름> 가능!' 알림 (이름 = 종족 설정). 옛 발밑 기운(.bha-libaura, 임시)은 C.473 삭제 — 준비 표시 = 만해 오라
  const libReadyNotice = libReadyNoticeEl();
  const libReadyRose = libReadyEdge();
  // 만해 오라 (GDD 15-6, C.461·C.473): 해방이 열린 동안만 몸 뒤 pixelfx 시트(해방 중엔 끔) — 색 = 내 속성, 크기 = 몸 키 비례. 모든 몸 같은 장치. 시트는 전투 시작 때 미리 받는다
  const bankaiAura = libOn && hero.body.parentElement
    ? mountBankaiAura(hero.body.parentElement, heroArt, auraEl, { reduced: prefersReducedMotion() })
    : null;
  // 막기 방어막 (GDD 241-B 2): 막는 동안 몸 둘레 반구 막(색 = --bha-guard 토큰). 보이는 것은 CSS(.is-guarding)
  const guardShield = el('span', 'bha-guardshield');
  guardShield.setAttribute('aria-hidden', 'true');
  hero.root.append(guardShield);

  // 막기 게이지·[소모품]·[장비] (GDD 105장 수정 v5.233 6번): 해방 알약 버튼 모양, 범례 줄 오른쪽 해방 옆. 못 쓸 때도 자리 그대로(흐리게)
  const actBtn = (kind: 'guard' | 'item' | 'gear', iconId: string, name: string) => {
    const b = el('button', `bha-panel bha-v2role bha-v2role--${kind} is-disabled`);
    b.type = 'button';
    const nameEl = el('span', 'bha-v2role__name', name);
    const meta = el('span', 'bha-v2role__meta');
    b.append(icon(iconId), nameEl, meta);
    b.dataset.sc = kind;
    return { root: b, meta };
  };
  const guardBtn = actBtn('guard', 'i-guard', labels.role.guard);
  const guardNameEl = guardBtn.root.querySelector<HTMLElement>('.bha-v2role__name')!;
  guardBtn.root.dataset.help = 'battle.guard'; // 각본 전투 카드 대상 (C.199)
  // 막기 게이지 (0 → 100%): 다 차야 누를 수 있다
  const guardBar = el('span', 'bha-v2role__bar');
  const guardFill = el('i');
  guardBar.append(guardFill);
  guardBtn.meta.replaceWith(guardBar);
  const itemBtn = actBtn('item', 'i-heal', '소모품');
  const gearBtn = actBtn('gear', 'i-attack', '장비');
  // 블록 생성 게이지 (GDD 178장 1·2): [막기] 왼쪽, 같은 알약 모양. 버튼이 아니라 표시(누르지 않는다·초점 대상 아님).
  // 엔진의 실제 생성 타이머·간격(spawnGaugeOf)을 읽어 차오른다. 블록 바 가득 = 가득·흐림, 봉인 = 자물쇠·회색·남은 초 (블록 칸은 덮지 않는다)
  const spawnPill = el('div', 'bha-panel bha-v2role bha-v2role--spawn');
  const spawnIcon = el('span', 'bha-v2role__ico');
  spawnIcon.append(icon('i-deck'));
  const spawnSealIcon = el('span', 'bha-v2role__ico bha-v2role__ico--seal');
  spawnSealIcon.append(icon('i-seal'));
  const spawnBar = el('span', 'bha-v2role__bar');
  const spawnFill = el('i');
  spawnBar.append(spawnFill);
  const spawnMeta = el('span', 'bha-v2role__meta bha-v2role__meta--spawn');
  spawnPill.append(spawnIcon, spawnSealIcon, el('span', 'bha-v2role__name bha-v2role__name--block', '블록'), el('span', 'bha-v2role__name bha-v2role__name--seal', '봉인'), spawnBar, spawnMeta);
  const roles = el('div', 'bha-v2roles is-alone'); // 해방 카드가 캐릭터로 옮겨 가 버튼 줄은 오른쪽 끝 (C.216)
  roles.append(spawnPill, guardBtn.root, itemBtn.root, gearBtn.root);
  // 발동 장비(방패 부적·폭발석)는 삭제 (GDD 9-1 v6.384) — 발동 효과가 없으면 [장비] 버튼을 숨긴다(엔진 activeGear 는 그대로, 언제나 null)
  if (!p.activeGear) gearBtn.root.style.display = 'none';

  // 스킬창 (핸드오프 `.bha-skillpanel`, 아래 130px): 맨 윗줄 범례(+해방 중 표시) → 블록 바 8칸(왼쪽) → 해방 카드(오른쪽)
  const legendRow = el('div', 'bha-v2legendrow');
  legendRow.append(libChip);
  if (stanceBtn) libChip.before(stanceBtn);
  // 범례·칩은 줄어들지 않게
  libChip.style.flexShrink = '0';
  const controls = el('section', 'bha-skillpanel');
  controls.setAttribute('aria-label', '스킬창');
  controls.append(legendRow, roles, tray.root);
  if (libOn) units.querySelector('.bha-unit--me .bha-unit__fig')?.append(libBtn);

  // ── 7. 하단 컨트롤 ──
  // 배속 버튼은 C.118 에 삭제 — 1배 고정 (GDD 62장). 테스트 모드 속도 배율(GDD 38-4)만 남는다
  let paused = false;
  /** 튜토리얼·도움말·조우 연출이 열려 있는 동안 true: 엔진 시간이 흐르지 않고 입력도 받지 않는다 (결정성에 영향 없음, engine/tutorial frameTicks) */
  let overlayOpen = false;
  /** 이 전투에 실은 소모품 (빈 칸 고르기로 바뀔 수 있다, GDD 193장 6) */
  let armedItem = opts.battleItem;
  let tutorialOpen = false;
  let stopped = false;
  /** 자동 진행 잠금 중 (C.732): 켜져 있으면 입력 잠금 덮개가 있고 결과 창이 저절로 넘어간다 */
  let autoOn = !!opts.autoRun;
  let autoResultTimer = 0;
  let releaseAutoLock = (): void => undefined;
  /** C.139 (GDD 88장 4): 전투가 끝나거나(승패·포기·떠남) 화면을 떠날 때 hold 구독을 바로 푼다 */
  let unhold = (): void => undefined;
  let unaway = (): void => undefined;
  let unflip = (): void => undefined;
  const stop = (): void => {
    stopped = true;
    heroSecond?.stop();
    unhold();
    unaway();
    unflip();
  };
  const halted = () => paused || overlayOpen || !!opts.hold?.on;

  const pauseBtn = v2IconButton({ label: '일시정지', icon: 'i-pause' });
  const helpBtn = v2IconButton({ label: '도움말', icon: 'i-help' });
  const timeNum = el('b', '', String(Math.ceil(timeLeftSeconds(s))));
  const timeEl = el('span', 'bha-num bha-v2time');
  timeEl.append(v2Svg('i-timer'), timeNum, el('span', 'bha-sm bha-t2', ' 초'));
  if (opts.timeFail) { timeEl.dataset.battle = 'time-fail'; timeEl.title = '이 시간을 넘기면 모험 실패 (보상 없음)'; } // 무한 모험 (C.767)
  // 위 오른쪽: 남은 시간 + 그만두기·로그·일시정지·도움말
  const bar = el('div', 'bha-v2bar');
  bar.append(timeEl);
  let quitBtn: HTMLButtonElement | null = null;
  if (opts.onQuit) {
    quitBtn = v2IconButton({ label: '그만두기', icon: 'i-quit' });
    quitBtn.onclick = () => quit();
    bar.append(quitBtn);
  }
  const logBtn = v2Button({ label: '로그', small: true });
  logBtn.style.minWidth = '44px';
  logBtn.setAttribute('aria-expanded', 'false');
  logBtn.dataset.help = 'battle.stage';
  logBtn.onclick = () => {
    log.hidden = !log.hidden;
    logBtn.classList.toggle('is-focus', !log.hidden);
    logBtn.setAttribute('aria-expanded', String(!log.hidden));
    if (!log.hidden) log.scrollTop = log.scrollHeight;
  };
  bar.append(logBtn, pauseBtn, helpBtn);
  if (opts.frenzy) {
    const fc = v2Chip(opts.frenzy, 'danger', { icon: 'i-risk' });
    fc.classList.add('bha-frenzychip');
    fc.append(infoTip(opts.frenzy, () => { const rt = riskText(faction); return { lead: rt.frenzyLead, groups: [{ title: SECTION.does, lines: rt.frenzyLines }] }; }));
    bar.prepend(fc);
  }

  // 공허 수치 칩 (C.131, GDD 77장 ⑥): 원정 중 전투만. 값 = 원정 수치 + 이번 전투 공허 블록으로 오른 만큼 (실시간)
  let riskChipValue: HTMLElement | null = null;
  let riskChipRoot: HTMLElement | null = null;
  // 게이지 모드 해방 (GDD 12-4 v6.052 붕옥 융합): 게이지 칩 옆 [해방 이름] 버튼 — 게이지가 문턱 이상이면 켜진다, 융합 중엔 강조.
  // 칩·버튼은 위 줄이 아니라 스킬창 범례 줄 (C.443: 위 줄에 두면 적 이름이 한 글자로 잘렸다 — c442/02)
  const riskRel = p.kit?.riskRelease ?? null;
  const kitRelBtn = riskRel ? v2Button({ label: labels.liberation.name, small: true, kind: 'danger', disabled: true }) : null;
  if (kitRelBtn) {
    kitRelBtn.classList.add('bha-kitrelease');
    kitRelBtn.dataset.sc = 'kit-release';
    kitRelBtn.title = `${labels.riskGauge} ${riskRel!.minRisk} 이상이면 ${labels.liberation.name} — ${riskRel!.minRisk} 밑이면 풀림`;
    kitRelBtn.addEventListener('click', () => {
      if (app.isConnected && !stopped && canLiberate(s) && !halted()) queue.push({ type: 'liberate' });
    });
    legendRow.append(kitRelBtn);
  }
  // 게이지 소모형 (GDD 12-4 v6.069 이치고): 호로화 칩 — 0 이 되면 같은 칩이 무월수련(이름·값)으로 바뀐다. 범례 줄
  const riskDrn = p.kit?.riskDrain ?? null;
  const riskChipName = el('span', '', labels.riskGauge);
  const riskChipExtra = el('span');
  if (opts.risk !== undefined || riskRel || riskDrn) {
    const rc = v2Chip('', 'danger', { icon: 'i-risk' });
    riskChipRoot = rc;
    rc.classList.add('bha-riskchip');
    riskChipValue = el('b', 'bha-num', String(Math.round(kitRiskOf(s) ?? opts.risk ?? 0)));
    // 원정 리스크 게이지 = 지금/최대 (GDD 7-4, C.867: 옛 위 막대 칩 → 블록 바 위 범례 자리). 초월자 게이지 칩은 값만(옛 그대로)
    const riskChipMax = riskRel || riskDrn ? '' : `/${BALANCE.provisional.risk.limit}`;
    const riskNum = el('span', 'bha-num');
    riskNum.append(riskChipValue, riskChipMax);
    rc.append(riskChipName, ' ', riskNum, riskChipExtra, infoTip(labels.riskGauge, () => statusInfo('risk', faction, Number(riskChipValue?.textContent ?? 0))));
    rc.setAttribute('aria-label', labels.riskGauge);
    if (kitRelBtn) kitRelBtn.before(rc);
    else legendRow.append(rc);
  }

  const flashVoid = el('div', 'bha-edgeflash bha-edgeflash--void');
  const flashHit = el('div', 'bha-edgeflash bha-edgeflash--hit');

  // 필드 위 한 줄: 왼쪽 = 적 이름·칩, 가운데 = 약점 칩, 오른쪽 = 시간·버튼
  const topRow = el('div', 'bha-v2toprow');
  topRow.append(foeHead, bar);
  if (opts.bg) {
    arena.classList.add('has-bg');
    arena.append(sceneBgEl(opts.bg, false));
  }
  arena.append(units, fieldTags, meStatus, topRow, fxLayer, floats, fxFlash, libCut, libReadyNotice, kitLine, log);
  const v2 = mountV2Root(root, faction, arena, controls, flashVoid, flashHit);
  const app = v2.root;
  app.classList.add('bha-battle'); // 해방 오오라·광기 테두리 같은 효과 CSS 가 이 클래스를 본다
  keepOldIcons(app); // C.302 (GDD 190장 2): 전투 화면 아이콘 = 옛(C.281) 그림. 화면이 바뀌면 루트째 떨어져 관찰도 끝난다
  if (auraEl) app.style.setProperty('--bha-aura', elementColor(auraEl));
  app.classList.toggle('is-frenzy', !!opts.frenzy);
  if (opts.boss || opts.enter) window.setTimeout(() => playCosmeticFx('enter', hero.root), 0); // 등장 연출 (GDD 25-11): 보스·등급전 입장

  const quit = () => {
    stop();
    opts.onQuit?.();
  };

  // ── 오버레이 (조우 · 일시정지 · 결과) ──
  let overlayEl: HTMLElement | null = null;
  const showOverlay = (inner: HTMLElement): HTMLElement => {
    overlayEl?.remove();
    const ov = el('div', 'bha-overlay bha-overlay--in-app');
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    const ovTitle = inner.querySelector('h2');
    if (ovTitle) {
      ovTitle.id = 'bha-battle-ov-title';
      ov.setAttribute('aria-labelledby', ovTitle.id);
    }
    ov.append(inner);
    app.append(ov);
    overlayEl = ov;
    return ov;
  };
  const hideOverlay = () => {
    overlayEl?.remove();
    overlayEl = null;
  };
  const ovMark = (iconId: string, color?: string) => {
    const m = el('span', 'bha-battle-ov__mark');
    m.append(icon(iconId));
    if (color) m.style.color = color;
    return m;
  };

  // ── 튜토리얼·도움말 ──
  let tutorial: TutorialHandle | null = null;
  let tutorialPractice = false;
  /** 첫 전투에 저절로 뜬 튜토리얼이면 true — 회색 덮개·멈춘 화면 모습 없이 (GDD 129-1). 도움말 다시 보기는 false */
  let tutorialAuto = false;
  // 각본 전투 카드는 멈춰 있어도 화면을 흐리게 하지 않는다 (GDD 129장 3)
  const syncPausedLook = () => app.classList.toggle('is-paused', paused || (tutorialOpen && !tutorialPractice && !tutorialAuto));

  // ── 각본 전투 (첫 원정 첫 전투, GDD 123장 5, C.199): 엔진 각본(engine/combat/script)이 멈춰 기다리면 설명 카드를 띄운다.
  // 설명 카드(ack) = 전투 멈춤 + [다음](✓), 막기·블록 카드 = 전투 시간은 멈춘 채 그 버튼만 누를 수 있다 (기기 ▲▼ 도 그 대상만)
  const scripted = !!s.script;
  /** 카드 닫힘 → 행동까지 빈 화면 (GDD 129-2 1 "한 0.5초") */
  const SCRIPT_ACT_DELAY_MS = 500;
  let scriptReady = false;
  let scriptCard: TutorialHandle | null = null;
  let scriptCardStage: string | null = null;
  let scriptAckOpen = false;
  /** 설명 카드가 뜨는 단계 (단계 글자 "튜토리얼 n / 7") */
  const SCRIPT_CARDS: readonly string[] = SCRIPT_STAGES.filter((x) => !!SCRIPT_SCENES[x]);
  const scriptHold = (): boolean => !!s.script && scriptPrompt(s) !== null;
  /** 각본 행동 단계(막기·블록)에서 누른 입력 (GDD 129-2 1): 카드를 먼저 닫고 SCRIPT_ACT_DELAY_MS 빈 화면(전투 멈춘 채) 뒤에 엔진에 넣는다 */
  let scriptPending: { input: CombatInput; at: number; stage: string } | null = null;
  /** 각본 행동 입력이 방금 들어갔다 (GDD 224장 2): 이 프레임에 시작한 모션과 엔진 시계를 같은 출발점에 — 멈춰 있던 동안의 프레임 시간을 더하지 않고 연출도 바로 푼다 */
  let scriptResumed = 0;
  /** 누른 입력이 지금 기다리는 행동과 맞는가 (막기 = guard, 블록 = use) — 맞지 않는 누름은 카드를 닫지 않는다 */
  const scriptWants = (x: CombatInput): boolean => {
    const pr = scriptPrompt(s);
    return !!pr && pr.wait !== 'ack' && pr.wait === x.type;
  };
  /** 각본 행동 입력 처리 (프레임마다): 맞는 입력이 오면 카드 닫기 → 0.5초 뒤 엔진. 받아들여지지 않으면 카드를 다시 띄운다 */
  const pumpScriptInput = (now: number): void => {
    if (!scriptPending) {
      const input = queue.find(scriptWants);
      queue.length = 0;
      if (!input) return;
      const pr = scriptPrompt(s)!;
      scriptPending = { input, at: now + SCRIPT_ACT_DELAY_MS, stage: pr.stage };
      scriptCardStage = `act:${pr.stage}`; // 닫힘(onFinish)이 다음 카드를 띄우지 않게
      scriptCard?.dismiss();
      scriptCard = null;
      return;
    }
    queue.length = 0;
    if (now < scriptPending.at) return;
    const { input, stage } = scriptPending;
    scriptPending = null;
    const ok = scriptPrompt(s)?.stage === stage && scriptStep(s, input)[0] === true;
    if (ok) scriptResumed = 2; // 이번 프레임 + 다음 프레임: 새 연출은 다음 프레임부터 시간이 흐른다(실측 C.367 — 안 그러면 피해가 1프레임 먼저)
    if (!ok && scriptCardStage === `act:${stage}`) scriptCardStage = null; // 안 됐으면 같은 카드를 다시
    syncScript();
    drawHud();
    drawTray();
  };
  const syncScript = (): void => {
    if (!scripted || !scriptReady || scriptPending) return; // 행동 입력을 기다리는 0.5초 동안은 카드를 다시 띄우지 않는다
    const pr = s.status === 'playing' ? scriptPrompt(s) : null;
    const id = pr?.stage ?? null;
    if (id === scriptCardStage) return;
    scriptCard?.dismiss();
    scriptCard = null;
    scriptCardStage = id;
    if (scriptAckOpen) overlayOpen = false;
    scriptAckOpen = false;
    const scene = pr ? SCRIPT_SCENES[pr.stage] : undefined;
    if (!pr || !scene) {
      syncPausedLook();
      return;
    }
    const ack = pr.wait === 'ack';
    scriptAckOpen = ack;
    if (ack) overlayOpen = true;
    syncPausedLook();
    scriptCard = tutorialOverlay(faction, {
      scenes: [scene],
      name: 'script',
      vars: scriptVars,
      pauseLabel: ack ? '튜토리얼 중 — 전투 멈춤' : null,
      finishLabel: '다음',
      script: { step: scriptStepOf(pr.stage), waitFor: pr.wait === 'guard' ? '[data-sc="guard"]' : pr.wait === 'use' ? '[data-sc^="block."]' : pr.wait === 'liberate' ? '[data-sc="liberate"]' : undefined, onPrev: ack ? scriptBackFrom(pr.stage, pr.stage) : undefined },
      onFinish: (status) => {
        if (scriptCardStage !== id) return;
        scriptCard = null;
        scriptCardStage = null;
        if (scriptAckOpen) overlayOpen = false;
        scriptAckOpen = false;
        if (status === 'completed' && ack) scriptAck(s);
        syncScript();
        drawHud();
        drawTray();
      },
    });
  };
  /** 각본 카드 자리표시자: {libName} = 지금 쓰는 해방 이름(영력 해방 / 레스렉시온 — 종족 설정) (GDD 241-B 1) */
  // {libFullName} = 진화 뒤 해방 이름(레스렉시온 / 만해 — 종족 설정 liberation.name). GDD 243장 9 보충: 공격 속도는 그때만 오른다
  /** 꺼진 진화체 특수 블록 안내 한 줄 (C.508 점검C 8): 처형선 0 = 데이터 offNote(켜는 법), 강적·보스·선 위 = 공통 문구. 켜져 있으면 '' */
  const evoOffNote = (b: Block): string => {
    const why = evoSpecialOffReason(s, b);
    if (!why) return '';
    if (why === 'elite') return '강적·보스에게는 쓸 수 없습니다';
    if (why === 'above') return `적 체력이 블록 처형선(${Math.round(evoExecLinesOf(s).block * 100)}%) 아래로 내려가면 켜집니다`;
    const note = evoText(evoSpecialOf(p, b.traitId)?.offNote, bf.id);
    if (why === 'need') return note && p.evo ? fillEvoText(note, p.evo.nums) : '아직 쓸 수 없습니다'; // C.515 데이터 조건(추파카브라 '저장돼야')
    return note && p.evo ? fillEvoText(note, p.evo.nums) : '블록 처형선이 0%라 꺼져 있습니다';
  };
  // {ascName} = 레스렉시온/만해를 여는 승급 이름(아란칼화 / 만해 구상화 — 종족 설정 ascension.name, C.522 점검D TOP 8)
  const scriptVars = { libName: labels.liberation.name, libFullName: bf.liberation.name, ascName: bf.ascension.name };
  const scriptStepOf = (stage: string): string => `튜토리얼 ${SCRIPT_CARDS.indexOf(stage) + 1} / ${SCRIPT_CARDS.length}`;
  /** 앞(-1)·뒤(+1) 설명 카드(ack) — 막기·블록을 기다리는 카드는 건너뛴다 (GDD 229장 1) */
  const scriptAckNear = (stage: string, dir: -1 | 1): string | null => {
    for (let i = SCRIPT_CARDS.indexOf(stage) + dir; i >= 0 && i < SCRIPT_CARDS.length; i += dir) if (scriptWaitOf(SCRIPT_CARDS[i]!) === 'ack') return SCRIPT_CARDS[i]!;
    return null;
  };
  /** [이전] 동작: 앞 설명 카드가 있으면 그 글을 다시 띄우는 함수 (없으면 undefined = [이전] 없음). cur = 지금 전투가 기다리는 단계 */
  const scriptBackFrom = (stage: string, cur: string): (() => void) | undefined => {
    const back = scriptAckNear(stage, -1);
    return back ? () => scriptReview(back, cur) : undefined;
  };
  /**
   * 각본 전투 [이전] (GDD 229장 1): 앞 설명 카드의 글만 다시 보여 준다 — 전투 상태(엔진 각본 단계)는 멈춘 그대로.
   * [다음]은 다음 설명 카드로, 지금 단계까지 오면 지금 카드를 다시 띄운다. 지금 카드가 설명 카드일 때만 [이전]이 있어 전투는 내내 멈춰 있다
   */
  const scriptReview = (stage: string, cur: string): void => {
    const scene = SCRIPT_SCENES[stage];
    if (!scene || scriptCardStage !== cur) return;
    scriptCard = tutorialOverlay(faction, {
      scenes: [scene],
      name: 'script',
      vars: scriptVars,
      pauseLabel: '튜토리얼 중 — 전투 멈춤',
      finishLabel: '다음',
      script: { step: scriptStepOf(stage), onPrev: scriptBackFrom(stage, cur) },
      onFinish: (status) => {
        if (scriptCardStage !== cur) return;
        scriptCard = null;
        if (status !== 'completed') return;
        const fwd = scriptAckNear(stage, 1);
        if (fwd && SCRIPT_CARDS.indexOf(fwd) < SCRIPT_CARDS.indexOf(cur)) return scriptReview(fwd, cur);
        // 지금 카드로 돌아옴: syncScript 가 같은 단계를 새로 띄운다
        scriptCardStage = null;
        syncScript();
      },
    });
  };
  const startTutorial = (auto = false) => {
    if (tutorial) return;
    overlayOpen = true;
    tutorialOpen = true;
    tutorialAuto = auto;
    syncPausedLook();
    tutorial = tutorialOverlay(faction, {
      replay: !auto,
      // 직접 해 보기 장면: 전투가 다시 흐르고 블록 바를 만질 수 있다. 장면을 나가면 다시 멈춘다
      onPractice: (on) => {
        tutorialPractice = on;
        overlayOpen = !on;
        syncPausedLook();
      },
      onFinish: () => {
        tutorialPractice = false;
        tutorial = null;
        overlayOpen = false;
        tutorialOpen = false;
        syncPausedLook();
        opts.tutorial?.onDone();
      },
    });
  };
  const openHelp = () => {
    if (overlayOpen) return;
    overlayOpen = true; // 열려 있는 동안 전투를 멈춘다
    helpOverlay(faction, { screen: 'battle', onClose: () => (overlayOpen = false), onReplayTutorial: () => { overlayOpen = false; startTutorial(false); } });
  };
  helpBtn.onclick = openHelp;
  pauseBtn.dataset.sc = 'pause';
  helpBtn.dataset.sc = 'help';
  libBtn.dataset.sc = 'liberate';
  tray.cells.forEach((c, i) => (c.dataset.sc = `block.${i + 1}`));
  // 기기 버튼 커서 (C.197, GDD 122장 3): 순서 = 머리 버튼 → 막기·소모품·장비·해방 → 블록 칸 왼쪽부터. 시작 = 첫 블록 칸(칸 1), ✓ = 'bha-press'
  // C.216 (GDD 138장 2): 칸 1 이 맨 오른쪽이라 DOM 순서를 뒤집어 ▲▼ 도 화면 왼쪽 → 오른쪽으로 (칸 자리는 grid-column 이 정한다)
  // C.541 (GDD 7절 v6.206 [블록 생성 위치 반전]): 켜면 칸 1 이 맨 왼쪽(격자 ltr) — DOM 도 칸 1 부터. 전투 중 설정에서 바꿔도 바로 따라간다
  let trayFlip = loadTrayFlip(safeStorage());
  const applyTrayFlip = () => {
    tray.grid.classList.toggle(TRAY_FLIP_CLASS, trayFlip);
    tray.grid.prepend(...cellsInScreenOrder(tray.cells, trayFlip));
  };
  applyTrayFlip();
  const onTrayFlip = () => {
    if (stopped || !app.isConnected) return unflip();
    const now = loadTrayFlip(safeStorage());
    if (now === trayFlip) return;
    trayFlip = now;
    applyTrayFlip();
  };
  window.addEventListener(TRAY_FLIP_EVENT, onTrayFlip);
  unflip = () => window.removeEventListener(TRAY_FLIP_EVENT, onTrayFlip);
  for (const b of [guardBtn.root, itemBtn.root, gearBtn.root, libBtn]) b.dataset.devOrder = '1';
  tray.cells.forEach((c, i) => {
    c.dataset.devOrder = '2';
    c.dataset.devPress = '';
    c.dataset.devOff = '';
    if (i === 0) c.dataset.devStart = '';
  });

  // ── 일시정지 ──
  /** 일시정지 창의 기기 레이어 등록을 푼다 (닫힐 때·그만둘 때) */
  let unregPause = (): void => undefined;
  const setPaused = (on: boolean) => {
    if (s.status !== 'playing' || overlayOpen) return;
    paused = on;
    attack.setPaused(halted());
    pauseBtn.replaceChildren(v2Svg(on ? 'i-play' : 'i-pause'));
    pauseBtn.setAttribute('aria-label', on ? '계속' : '일시정지');
    tray.root.classList.toggle('is-paused', on);
    syncPausedLook();
    unregPause();
    if (!on) return hideOverlay();
    // C.170 (GDD 100장 #7·#41): 버튼 한 줄 [계속][설정][그만두기] — 도움말은 머리 ? 아이콘. 뒤로(◀)·Esc = 계속 (기기 레이어로 등록)
    const inner = el('div', 'bha-battle-ov');
    const actions = el('div', 'bha-battle-ov__actions bha-battle-ov__actions--row');
    actions.append(button({ label: '계속', variant: 'primary', icon: 'i-play', onClick: () => setPaused(false) }));
    actions.append(button({ label: '설정', icon: 'i-settings', onClick: () => {
      if (overlayOpen) return;
      overlayOpen = true; // 설정 레이어가 열려 있는 동안도 전투는 멈춰 있다
      settingsOverlay(() => (overlayOpen = false));
    } }));
    if (opts.onQuit) actions.append(button({ label: '그만두기', variant: 'danger', icon: 'i-quit', onClick: () => { unregPause(); quit(); } }));
    // C.172 (GDD 100장 v5.220): 원정 전투는 [귀환] — 걷기 중간 귀환과 같은 확인 창(기본 선택 = 귀환하기), 아니요면 일시정지 그대로
    // 도중 귀환이 없는 모험 전투 (C.862): [귀환] 자리에 [포기] — 같은 크기·위치. 확인 창 문구 provisional
    if (opts.onGiveUp) actions.append(button({ label: '포기', icon: 'i-quit', onClick: () => {
      if (overlayOpen) return;
      overlayOpen = true;
      // 문구 = 데이터 giveUp.json (C.878, provisional) + 컨디션 패널티 미리 보기
      confirmDialog({
        title: GIVE_UP_TEXT.title,
        body: GIVE_UP_TEXT.body,
        ...giveUpPenaltyContent(opts.giveUpCondition ?? 0),
        yes: GIVE_UP_TEXT.yes,
        no: GIVE_UP_TEXT.noBattle,
        focusNo: true,
        onYes: () => {
          overlayOpen = false;
          unregPause();
          stop();
          opts.onGiveUp?.();
        },
        onNo: () => (overlayOpen = false),
      });
    } }));
    if (opts.onReturn) actions.append(button({ label: '귀환', icon: 'i-return', onClick: () => {
      if (overlayOpen) return;
      overlayOpen = true;
      confirmDialog({
        title: '지금 귀환',
        body: '이 전투는 패배로 치지 않습니다. 이번 바퀴 완주 보상은 없습니다.',
        yes: '귀환하기',
        no: '계속 싸우기',
        onYes: () => {
          overlayOpen = false;
          unregPause();
          stop();
          opts.onReturn?.();
        },
        onNo: () => (overlayOpen = false),
      });
    } }));
    inner.append(ovMark('i-pause'), el('h2', 'bha-battle-ov__title', '일시정지'), actions); // 설명 줄 삭제 (C.704, 사용자 2026-12-08 "이거 설명 뺴고")
    // 튜토리얼 카드·강조 틀은 일시정지 창이 열려 있는 동안 숨는다 — [계속]/[설정]이 가리지 않게, [계속]이면 같은 단계 카드가 다시 뜬다 (GDD 194장 1·2)
    const ov = showOverlay(inner);
    const uncover = coverTutorials(ov);
    const off = registerLayer(ov, () => setPaused(false));
    unregPause = () => {
      unregPause = () => undefined;
      off();
      uncover();
    };
  };
  pauseBtn.onclick = () => setPaused(!paused);
  // 뒤로(◀·Esc·폰 뒤로) = 일시정지 (C.176, GDD 104장 7: 잠긴 화면에서 처음 화면 확인 대신). 일시정지 창이 열리면 그 창의 뒤로 = 계속
  // C.489: 화면을 떠난 전투(stop 없이 바꿔 끼움)는 멈추고 등록을 지운다 — 옛 코드는 뒤로를 계속 삼켜 수련장 입구에서 다시 못 나갔다
  registerCancelHook(battleBackHook({
    connected: () => app.isConnected,
    stopped: () => stopped,
    stop,
    busy: () => paused || overlayOpen || s.status !== 'playing',
    pause: () => setPaused(true),
    ...(opts.emptyFoe?.back ? { leave: opts.emptyFoe.back } : {}), // 수련장 빈 적 자리 뒤로 = 방 (C.534)
  }), { button: true });
  // 처음 화면 복귀 확인창(Q-3)이 열리면 전투를 멈추고, 아니요로 닫히면 우리가 멈춘 것만 풀어 준다
  let heldByApp = false;
  unhold = onHold((sig) => {
    if (!app.isConnected || stopped) return stop();
    if (sig === 'hold') {
      if (!paused && !overlayOpen && s.status === 'playing') {
        setPaused(true);
        heldByApp = true;
      }
    } else if (sig === 'release') {
      if (heldByApp && paused) setPaused(false);
      heldByApp = false;
    } else {
      stop();
      tutorial?.dismiss(); // 튜토리얼은 본 것으로 치지 않는다 (다음 첫 전투에서 다시)
      tutorial = null;
      scriptCard?.dismiss();
      scriptCard = null;
    }
  });
  // 앱 이탈 (GDD 119장 2): 홈키·앱 전환이면 일시정지 창을 띄운다. 돌아와도 자동으로 풀지 않는다(사용자가 [계속]).
  // 조우 연출·도움말이 덮고 있어 지금 못 멈추면 돌아왔을 때 멈춘다
  let awayPause = false;
  unaway = onAppAway((away) => {
    if (stopped || !app.isConnected) return unaway();
    if (s.status !== 'playing') return;
    const canPause = !paused && !overlayOpen;
    if (away) {
      if (canPause) setPaused(true);
      else awayPause = !paused; // 덮개가 닫힌 뒤 돌아오면 멈춘다
      return;
    }
    if (awayPause && canPause) setPaused(true);
    awayPause = false;
  });
  // ── 사건 로그 · 플로팅 숫자 · 번쩍임 ──
  const lines: HTMLElement[] = [];
  const say = (line: LogLine) => {
    const node = logLineEl(line.role, line.icon, line.text);
    log.append(node);
    lines.push(node);
    while (lines.length > BATTLE_LOG_MAX) lines.shift()!.remove();
    if (!log.hidden) log.scrollTop = log.scrollHeight;
  };
  let floatCount = 0;
  let petFloatCount = 0;
  let hurtCount = 0;
  let floatGroup: { tick: number; spot: { left: number; top: number }; below: boolean; number: HTMLElement | null; labels: HTMLElement[] } | null = null;
  const pool = floatPool(floats);
  /** 피해 숫자(내가 준 것·받은 것·공허)는 설정에서 끌 수 있다. 막기·회복·체인 표시는 그대로 */
  // 실측 기록 (GDD 224장, C.367): 테스트 모드(?test=1)에서만 — 피해 숫자 등장·타격 프레임·엔진 사건 시각. 평소에는 없음
  const probe: Record<string, unknown>[] | null = isTestMode() ? ((window as unknown as { __bhaProbe?: Record<string, unknown>[] }).__bhaProbe = []) : null;
  const note = (type: string, extra: Record<string, unknown>) => probe?.push({ t: performance.now(), tick: s.tick, stage: s.script?.stage ?? null, ...extra, type });
  const spawnFloat = (kind: FloatKind, text: string, opt: FloatOpts = {}) => {
    note('float', { kind, text });
    if (!fx.damageNumbers && (kind === 'attack' || kind === 'hurt' || kind === 'void')) return;
    const onMe = kind === 'hurt' || kind === 'void' || kind === 'guard' || kind === 'heal'; // 맞은 쪽 머리 위 (GDD 100장 #38)
    if (onMe) return void pool.show(kind, text, HURT_SPOTS[hurtCount++ % HURT_SPOTS.length]!, opt);
    // 펫 피해 숫자 (C.754): 내 숫자 묶음과 따로, 적 옆구리 자리 — 떠 있는 다른 글자와 겹치면 비킨다
    if (opt.pet) {
      const spot = petFloatSpot(petFloatCount++);
      const node = pool.show(kind, text, spot, opt);
      stackFloatGroup(node, [], false);
      nudgeFloatGroup({ tick: s.tick, spot, below: false, number: node, labels: [] });
      return;
    }
    // 같은 틱의 피해 숫자 + 이름 글자(기술 이름·체인·상성)는 한 자리에 — 이름은 숫자 위로 쌓아 겹치지 않게 (C.474). 숫자가 둘이면 새 자리
    const label = isFloatLabel(kind);
    if (!floatGroup || floatGroup.tick !== s.tick || (!label && floatGroup.number)) {
      // 장면 가운데 큰 기술 이름(체인 기술·콤보)이 떠 있으면 그 아래로 내린다 — 같은 높이의 숫자 자리 5곳이 모두 그 이름과 겹쳤다 (C.474 실측)
      const spot = floatSpot(floatCount++);
      const clear = afxNameBottomPct(fxLayer, floats);
      const below = clear !== null && clear > spot.top;
      floatGroup = { tick: s.tick, spot: below ? { left: spot.left, top: clear } : spot, below, number: null, labels: [] };
    }
    const node = pool.show(kind, text, floatGroup.spot, opt);
    if (label) floatGroup.labels.push(node);
    else floatGroup.number = node;
    stackFloatGroup(floatGroup.number, floatGroup.labels, floatGroup.below);
    nudgeFloatGroup(floatGroup);
  };
  /** 다른 틱에 뜬 글자 묶음과 겹치면 위아래로 비킨다 (C.701 버그 수정 — '지침!/협공!' 겹침): 자리 목록(FLOAT_SPOTS)은 이웃 칸이 4~6% 차이라
   *  묶음이 연달아 뜨면 앞 글자와 겹쳤다. 기기 안 좌표(elementLocalBox)로 재고 top 에 px 를 더한다 */
  const nudgeFloatGroup = (g: NonNullable<typeof floatGroup>) => {
    const mine = [g.number, ...g.labels].filter((x): x is HTMLElement => !!x);
    if (!mine.length) return;
    const top0 = `${g.spot.top}%`;
    for (const m of mine) m.style.top = top0;
    // 도트 숫자는 그림이 상자 밖(위·옆)으로 나간다 (C.717) — 닿는 거리까지 넓혀 잰다
    const reachBox = (n: HTMLElement) => {
      const b = elementLocalBox(n);
      const k = n.offsetHeight > 0 ? b.height / n.offsetHeight : 1;
      const up = (Number(n.dataset.reachUp ?? 0) || 0) * k, down = (Number(n.dataset.reachDown ?? 0) || 0) * k, side = (Number(n.dataset.reachSide ?? 0) || 0) * k;
      return { left: b.left - side, right: b.right + side, top: b.top - up, bottom: b.bottom + down };
    };
    const boxes = mine.map(reachBox);
    const group = { left: Math.min(...boxes.map((b) => b.left)), right: Math.max(...boxes.map((b) => b.right)), top: Math.min(...boxes.map((b) => b.top)), bottom: Math.max(...boxes.map((b) => b.bottom)) };
    const others = [...floats.children].filter((c): c is HTMLElement => c instanceof HTMLElement && !c.hidden && !('pixDone' in c.dataset) && !mine.includes(c)).map(reachBox);
    const host = elementLocalBox(floats);
    // 아래 끝 = 적 체력 막대 윗변 (C.717): 글자가 체력 숫자를 덮지 않게 — 넘치면 위로 올린 뒤 다시 비키기
    const hpTop = enemyHp.root.isConnected ? elementLocalBox(enemyHp.root).top : host.bottom;
    const bounds = { top: host.top, bottom: Math.min(host.bottom, hpTop - 2) };
    let shift = floatNudgePx(group, others, bounds, 6); // 틈 6px = 나타날 때 1.15배 번짐 몫
    if (group.bottom + shift > bounds.bottom) {
      const up = bounds.bottom - group.bottom;
      shift = up + floatNudgePx({ ...group, top: group.top + up, bottom: group.bottom + up }, others, bounds, 6);
      // 위아래 어디도 다 비지 않으면: 체력 막대 위에 붙여 두고(막대를 덮지 않음) 가장 덜 겹치는 높이 — 거의 사라진 앞 글자와 겹치는 편이 낫다
      if (group.bottom + shift > bounds.bottom) shift = bounds.bottom - group.bottom;
    }
    if (shift !== 0) for (const m of mine) m.style.top = `calc(${top0} + ${Math.round(shift)}px)`;
  };
  /** 번쩍임: 한 번에 한 종류만 */
  const FLASH_CLASSES = ['is-chain2', 'is-chain3', 'is-guard', 'is-cast', 'is-special', 'is-win', 'is-lose'];
  const flash = (cls: string, ms = 500) => {
    fxFlash.classList.remove(...FLASH_CLASSES);
    replayOnce(fxFlash, cls, ms);
  };
  /** 화면 흔들림은 무대(블록 바 밖)만, 짧게. 블록 판정 좌표에는 영향이 없다 */
  const shake = () => {
    if (fx.shake) replayOnce(arena, 'is-shake', 320);
  };
  const cues: FxCue[] = [];
  // 블록 도트 이펙트 시트 미리 받기 (이펙트 배치 도구 확정 값, 종족 설정 families[].pixelFx): 속성 색이면 속성 8색, 원래 색이면 한 장. 못 받은 시트는 그 이펙트만 빠진다
  // 몸마다 따로(GDD 230장): 내 몸(뼈대/몸 id)에 따로 맞춘 블록이 있으면 그것 — 사람형은 공통(stages)
  const heroBodyKey = (() => {
    const look = heroArt.rig?.look;
    const pack = look ? rigPackOfLook(look) : undefined;
    return pack && look ? `${pack.id}/${pack.rig.looks[look]!.body}` : null;
  })();
  const stagesOf = (f: FamilyConfig) => familyStagesFor(f.pixelFx, heroBodyKey);
  for (const f of bf.families)
    for (const st of stagesOf(f) ?? [])
      for (const L of st.layers) for (const el of L.color === 'element' ? ELEMENT_IDS : [null]) void loadPixelFx(fxSheetName(L.fx, el));
  // 계열별 공격 (GDD 19-2): 연출 종류는 종족 설정 계열 데이터(fx)에서, 기술 이름은 17-3 단계 기술 이름
  // 단계 고유 연출 (C.63): 종족 설정 tiers[].fx·fxLook 이 있으면 그 단계만 다르게 (예 세로 오스큐라스 = 검은 빔 + 녹색 테두리)
  const familyFx = (id: string, stage: number): FamilyFxSpec | null => {
    const f = familyOf(bf, id);
    if (!f) return null;
    const t = f.tiers[stage - 1];
    return { fx: t?.fx ?? f.fx, look: t?.fxLook ?? null, motion: f.motion ?? null, rigMotion: t?.rigMotion ?? null, pixel: stagesOf(f)?.[stage - 1] ?? null };
  };
  // 블록 도트 이펙트 (이펙트 배치 도구 확정 값): 치는 쪽 몸동작 칸(종이인형 여성 외형 = female, 남성 = male, 프레임 그림 = frames)
  // 여성 외형(해방 등 '-f-' 를 품은 것 포함, C.398) = 여 칸
  const bodySlot = (): PixelBodySlot => (heroArt.rig ? (isFemaleRigLook(heroArt.rig.look) ? 'female' : 'male') : 'frames');
  // 타격 지연 (GDD 214장, C.357): 엔진이 피해를 넣는 시각 = 실제 동작 데이터(종이인형 hit 시각·프레임 hit 장·도트 연출 첫 반응)의 타격 순간. 전투가 시작되기 전(틱 0)에만 — 종족 무관, 숫자만 넘긴다
  // 튜토리얼 각본 전투(GDD 224장 2): 블록 도트 연결 동작을 처음부터(휘두르기 → 타격 프레임 = 피해) — 지연 표도 그 기준
  // 강적 강공격 = 빨간 세로 (GDD 227장): 보스가 아닌 강적만. 시트(혈 속성 = 빨강)를 미리 받아 둔다 — 못 받으면 그 이펙트만 빠진다
  // 강적 강공격 세로 (GDD 227장): 이 적 몸(뼈대/몸 id)의 블록 — 입 자리가 몸마다 다르다. 종이인형이 아니면 덩치 값
  const foeRigLook = foeArtOf(enemy.id)?.rig?.look;
  const foePack = foeRigLook ? rigPackOfLook(foeRigLook) : undefined;
  const foeBodyKey = foePack && foeRigLook ? `${foePack.id}/${foePack.rig.looks[foeRigLook]!.body}` : null;
  // 강적 강공격 + 튜토리얼 각본 전투의 강공격(각본 강공격·막기 단계, GDD 227장 보충 6 — 사용자 "튜토 강공격도 fx 반영 해야지?")에 빨간 세로. 일반 몬스터 평소 강공격·보스는 그대로
  const heavyPixel = (enemy.class === 'elite' || scripted) && !(opts.boss || s.boss) ? eliteHeavyFor(foeBodyKey) : null;
  if (heavyPixel) for (const L of heavyPixel.layers) void loadPixelFx(fxSheetName(L.fx, L.color === 'element' ? ELITE_HEAVY_ELEMENT : null));
  // 진화체 고유 능력 발동 연출 시트 (C.584 규칙 fx — 흙 '지각 파열')
  for (const r of s.params.evo?.ability.rules ?? []) if (r.fx) void loadPixelFx(fxSheetName(r.fx.sheet, r.fx.element ?? null));
  if (s.tick === 0) s.params.hitDelay = hitDelaysOf({ player: heroAnim, enemy: foeAnim, slot: bodySlot(), familyIds: bf.families.map((f) => f.id), familyFx, fallback: s.params.hitDelay, bodyWindup: !!s.script, heavyPixel });
  // 몸동작 표 (GDD 7-2 '빠른 간격의 모션'·'모션 중엔 평타 없음', C.448): 실제 동작 데이터의 몸동작 길이(이펙트 제외) — 종족 무관, 숫자만
  if (s.tick === 0 && s.params.motion) s.params.motion = motionsOf({ player: heroAnim, slot: bodySlot(), familyIds: bf.families.map((f) => f.id), familyFx, fallback: s.params.motion });
  /** 공격 연출 (GDD 17-4): 사건이 난 뒤 연출만 얹는다. 모션 줄이기·화면 흔들림 끔이면 돌진 없이 번쩍임만 */
  const attack = attackFx({
    // C.216 (GDD 138장): 나 = 오른쪽(왼쪽으로 공격), 적 = 왼쪽(오른쪽으로 공격)
    player: { root: hero.root, body: hero.body, dir: -1, anim: heroAnim },
    enemy: { root: foe, body: foe.querySelector<HTMLElement>('.bha-foe__body')!, dir: 1, anim: foeAnim },
    top,
    mode: fxModeOf(prefersReducedMotion(), fx.shake),
    unit: () => 1.6, // 장면이 커졌으므로 물러남·밀림 거리도 함께 키운다
    maxReach: () => arena.offsetWidth * FX_REACH_FIELD, // 몸통박치기는 필드 폭의 18% 만 앞으로 (적까지 가지 않는다, GDD 99장 4)
    layer: fxLayer,
    familyFx,
    heavyPixel,
    // 블록 도트 이펙트 (이펙트 배치 도구 확정 값): 시트
    pixelSheet: readyPixelFx,
    bodySlot,
    nameOf: (e) => {
      if (e.kind !== 'block' || e.damage <= 0) return null;
      if (e.block === 'combo') return { name: e.traitId ? comboName(e.traitId, bf.id) : '콤보', ult: true };
      if (e.block !== 'skill' || e.role !== 'attack') return null;
      const name = overTierName(e.chain) ?? familySkillName(labels, e.family, Math.min(e.chain, FAMILY_TIERS));
      return name ? { name } : null;
    },
    shake,
    onHitFrame: probe ? (side, guarded, tier) => note('hit-frame', { side, guarded, tier }) : undefined,
    onSwingFrame: probe ? (side, tier) => note('swing-frame', { side, tier }) : undefined,
    // 블록 모션 기준 길이 (GDD 7절 v6.106, C.476): 엔진과 같은 표 — 화면은 블록마다 실제 동작 길이 ÷ 이 값으로 재생
    blockLength: (chain) => blockMotionTarget(s.params.motion, chain),
  });
  if (testSpeedMul() !== 1) attack.setSpeed(testSpeedMul());
  const n0 = (v: number) => String(Math.round(v));
  /** 피해 크기 기준 (C.63): 내 기본 공격 1회 피해(육성·환경 반영) / 적 쪽은 기본 공격 피해 단위 */
  const myUnit = p.playerAttackDamage * p.growthMultiplier * p.playerPowerMultiplier * p.attackPowerMultiplier;
  const hurtUnit = p.playerAttackDamage;
  /** 블록 사건의 피해 숫자·상성 문구·체인 표시 */
  const blockFloats = (e: Extract<CombatEvent, { kind: 'block' }>) => {
    if (e.block === 'void') {
      spawnFloat('void', `−${n0(e.damage)}`, { iconId: 'i-void' });
      replayOnce(flashVoid, 'is-on', 900);
    } else if (e.block === 'skill' && e.role === 'guard') {
      spawnFloat('guard', secondsText(e.guardSeconds), { iconId: 'i-guard' });
    } else if (e.block === 'skill' && e.role === 'heal') {
      spawnFloat('heal', n0(e.heal));
    } else if (e.noDamage) {
      // 피해 없는 진화체 블록 (GDD v6.133, C.499): 피해 숫자 없음
    } else {
      const ult = e.block === 'combo' || e.block === 'liberation';
      spawnFloat('attack', `−${n0(e.damage)}`, { weak: e.matchup === 'strong', chained: e.chain > 1, size: damageTier(e.damage, myUnit, { chain: e.chain, ult }), critical: !!e.crit, element: e.element });
    }
    // 상성 문구('효과가 굉장하다'·'효과가 별로인 듯하다') 띄우지 않음 (C.704, 사용자 2026-12-08 "효과가 굉장하다 안보여 빼") — 피해 숫자 표시는 그대로
    if (e.chain > 1) {
      // 계열 공격은 단계 기술 이름을 공격 연출이 장면 위쪽에 크게 띄운다(GDD 19-2). 그 밖(막기·회복·기본 블록)은 체인 N. 초월자 전용 블록은 기술 이름(아래 react)
      if (!familySkillName(labels, e.family, e.chain) && !e.kitName && !(e.role === 'attack' && e.family && overTierName(e.chain))) spawnFloat('chain', `${labels.chain}${e.chain}!`, { chain3: e.chain >= top });
      flash(e.chain >= top ? 'is-chain3' : 'is-chain2');
    }
    if (e.block === 'combo') flash('is-special', 600);
  };
  /** 경화수월 분신 (GDD 12-4 v6.048): 내 몸 그림을 반투명으로 복제해 적 쪽으로 미끄러지게 — 0.6초 뒤 지운다 */
  const kitClone = (delayMs = 0) => {
    if (prefersReducedMotion()) return;
    const go = () => {
      const ghost = hero.root.cloneNode(true) as HTMLElement;
      // 캔버스로 그리는 몸(움직이는 도트 그림)은 복제해도 그림이 비어 있다 — 지금 프레임을 옮겨 그린다 (C.460 캡처 04)
      const from = hero.root.querySelectorAll('canvas');
      ghost.querySelectorAll('canvas').forEach((c, i) => {
        const src = from[i];
        if (!src || src.width === 0 || src.height === 0) return;
        c.width = src.width;
        c.height = src.height;
        try { c.getContext('2d')?.drawImage(src, 0, 0); } catch { /* 그릴 수 없는 캔버스면 빈 채로 */ }
      });
      ghost.classList.add('bha-kitclone');
      ghost.removeAttribute('data-help');
      ghost.setAttribute('aria-hidden', 'true');
      hero.root.parentElement?.append(ghost);
      window.setTimeout(() => ghost.remove(), 650);
    };
    if (delayMs > 0) window.setTimeout(go, delayMs); else go();
  };
  /** 혈쇄참월 분신 (C.460): 같은 평타의 분신 둘은 겹치지 않게 0.2초 차이로 */
  let cloneSeq = 0;
  let cloneSeqTimer = 0;
  const stanceClone = () => {
    kitClone(cloneSeq * 200);
    cloneSeq++;
    window.clearTimeout(cloneSeqTimer);
    cloneSeqTimer = window.setTimeout(() => { cloneSeq = 0; }, 60);
  };
  /** 이번 강공격 판정 결과 막았나 (GDD 245장 3): 빔 모션은 판정 전에 시작하고, 빔이 닿는 프레임에 이 값(아직 판정 전이면 지금 막기 중인가)을 읽는다 */
  let heavyGuarded: boolean | null = null;
  /** 강공격 빔 모션이 나가는 중 (windup 뒤 판정 전) */
  let heavyInFlight = false;
  /** 튜토리얼 마무리 체인의 블록 사건 (GDD 146장): 착탄까지 숫자를 미룬다 */
  let heldBlock: Extract<CombatEvent, { kind: 'block' }> | null = null;
  const react = (e: CombatEvent) => {
    // 휘두르기 (GDD 214장, C.357): 공격 모션은 지금 시작하고, 피해 숫자·체력 막대·맞음 반응은 엔진 피해가 들어가는 틱(atTick)에.
    // 연출에는 남은 ms 를 넘겨 타격 프레임을 그 순간에 맞춘다(이 프레임에 이미 지났으면 0 = 타격부터)
    if (probe && e.kind !== 'swing') note('event', { kind: e.kind, landed: 'landed' in e && !!e.landed, damage: 'damage' in e ? e.damage : undefined, ...(e.kind === 'block' ? { family: e.family, chain: e.chain } : {}) });
    if (e.kind === 'swing') {
      note('swing', { kind: e.hit.kind, atTick: e.atTick, damage: e.hit.damage });
      // 남은 ms = 남은 틱 × 틱 길이 − 이번 프레임에 이미 쌓인 시간(acc): 다음 틱은 acc 만큼 일찍 온다 (GDD 224장 3, C.367 — 빼지 않으면 최대 한 프레임 일찍 맞음)
      if (e.hit.kind === 'block' && e.hit.kitFx === 'clone') kitClone(); // 경화수월 분신은 휘두르는 순간
      if (e.hit.kind === 'player-attack' && e.hit.kitClone) {
        stanceClone(); // 혈쇄참월 분신 (C.460): 몸 그림 반투명 사본이 같이 한 대 — 내 몸 모션은 평타 한 번만
        return;
      }
      attack.react(e.hit, { hitInMs: Math.max(0, (e.atTick - s.tick) * p.tickSeconds * 1000 - acc), ...(s.script ? { bodyWindup: true } : {}) });
      return;
    }
    // 블록 몸동작 줄 (GDD 7-2 절충안, C.448): 엔진이 정한 순서·배율·앞 자르기로 연결 동작만 (이펙트는 블록을 쓴 순간 이미 시작)
    if (e.kind === 'block-motion') return void attack.blockMotion(e.id, e.rate, e.trim, e.hit, e.hold);
    if (e.kind === 'motion-hasten') return void attack.hastenMotion(e.id, e.rate);
    // 강공격 빔 발사 준비 (GDD 245장 3): 예고가 끝나는 틱(atTick)에 빔이 닿게 지금 모션을 시작한다. 피해 숫자·막기 표시는 그 틱의 heavy-hit(landed) 때 — 같은 프레임
    if (e.kind === 'heavy-windup') {
      heavyGuarded = null;
      heavyInFlight = true;
      note('swing', { kind: 'heavy-hit', atTick: e.atTick, damage: 0 });
      attack.react(e, { hitInMs: Math.max(0, (e.atTick - s.tick) * p.tickSeconds * 1000 - acc), guardedAt: () => heavyGuarded ?? s.guard.ticks > 0, startNow: true, ...(s.script ? { bodyWindup: true } : {}) });
      return;
    }
    // 맞은 순간(landed): 모션은 swing 때 시작했으니 숫자·번쩍임·효과음만
    const landed = 'landed' in e && !!e.landed;
    // 각본 마무리 체인 (GDD 146장): 동작 → 스킬 연출 → 닿는 순간 피해. 피해는 엔진이 맡겨 두고 연출이 닿을 때 scriptLand 로 넣는다
    const landing = e.kind === 'block' && s.script?.stage === 'chain-hit' && !!s.script.held;
    if (landing) heldBlock = e;
    const cue = landing ? null : cueOf(e, top);
    if (cue) cues.push(cue);
    if (landing) attack.react(e, { windup: true, onLand: () => void scriptLand(s) });
    else if (!landed) attack.react(e);
    if (e.kind === 'block' || e.kind === 'liberate') tutorial?.blockUsed();
    switch (e.kind) {
      case 'pet-attack':
        if (e.second ? pet2El : petEl) replayOnce((e.second ? pet2El : petEl)!, 'is-pounce', 420);
        spawnFloat('attack', `−${n0(e.damage)}`, { pet: true }); // 내 피해 숫자와 같은 도트 스킨, 작게 (C.750 — 옛 '펫 이름 −n' 글자)
        break;
      // 펫 고유 특성 (C.650): 회복은 내 머리 위 숫자, 버프는 이름 글자 + 펫 빛남(켜진 동안)
      case 'pet-buff':
        if (e.heal !== undefined) { if (e.heal > 0) spawnFloat('heal', n0(e.heal)); if (petEl) replayOnce(petEl, 'is-buff', 600); }
        else if (e.seconds > 0) {
          spawnFloat('guard', petUniqueName(e.petId, faction.id));
          petEl?.classList.add('is-buff');
        } else {
          // 한 번 종류 (C.659): 블록 생성 = 빛남 한 번 · 방어막·따라 쓰기 = 펫 위 쌓인 수 표시
          if (petEl) replayOnce(petEl, 'is-buff', 600);
          if (petEl && (e.buff === 'shield' || e.buff === 'echo')) { petEl.dataset.stacks = String(e.value); petEl.dataset.stackKind = e.buff; }
        }
        break;
      case 'pet-ward':
        spawnFloat('guard', '방어막!');
        if (petEl) { replayOnce(petEl, 'is-buff', 600); delete petEl.dataset.stacks; }
        break;
      case 'pet-echo':
        // 따라 쓰기 = 블록 연출은 따라 하지 않고 별도 이펙트 하나(펫이 한 바퀴 튀어 오름) + 피해 숫자 (사용자 2026-12-05)
        if (petEl) {
          replayOnce(petEl, 'is-echo', 520);
          const left = Number(petEl.dataset.stacks ?? 0) - 1;
          if (left > 0) petEl.dataset.stacks = String(left); else delete petEl.dataset.stacks;
        }
        spawnFloat('attack', `−${n0(e.damage)}`, { pet: true }); // 따라 쓰기도 같은 작은 도트 숫자 (C.750)
        break;
      case 'extra-hit':
        // 추가 데미지 (C.672): 그 타 숫자와 따로 숫자 하나 더 (같은 틱 두 번째 숫자 = 새 자리)
        spawnFloat('attack', `−${n0(e.damage)}`);
        break;
      case 'pet-buff-end':
        petEl?.classList.remove('is-buff');
        break;
      case 'pet-revive':
        spawnFloat('heal', n0(e.heal));
        flash('is-special', 700);
        break;
      case 'player-attack':
        // 혈쇄참월 분신 한 대 (C.460): 숫자만 (분신 그림은 휘두를 때 냈다)
        if (e.kitClone) {
          if (!e.landed) stanceClone(); // 지연 없이 바로 맞은 타격 — 지연이 있으면 휘두를 때(swing) 이미 냈다
          spawnFloat('attack', `−${n0(e.damage)}`, { critical: !!e.crit });
          break;
        }
        // 충전 평타·마무리 평타 (GDD 12-4 v6.069 월아천충): 기술 이름 + 숫자를 크게 (맞는 순간)
        if (e.kitShot) {
          if (!e.landed) break;
          if (!e.kitFinisher || e.kitMotion) spawnFloat('chain', `${e.kitShot}!`, { chain3: !!e.kitFinisher }); // 마무리 평타 이름은 대사 띠(kit-line)가 크게 — 연출(C.473)이 있으면 대사 띠는 자막이 쓰므로 이름은 여기서
          spawnFloat('attack', `−${n0(e.damage)}`, { size: damageTier(e.damage, myUnit, { chain: e.kitFinisher ? 3 : 1, ult: !!e.kitFinisher }), critical: !!e.crit });
          if (e.kitFinisher) { flash('is-special', 700); shake(); }
          break;
        }
        // 진화체 특수 평타 (C.514 석양홍 「석양」): 이름은 고유 능력 작은 글자, 맞는 순간 숫자를 그 속성으로
        if (e.evoShot) {
          spawnFloat('attack', `−${n0(e.damage)}`, { critical: !!e.crit, element: e.evoShotElement ?? null });
          break;
        }
        // 기본 공격 숫자는 평소 띄우지 않는다(화면이 붐빈다). 치명타만 크게
        if (e.crit) spawnFloat('attack', `−${n0(e.damage)}`, { critical: true });
        break;
      case 'block': {
        // 튜토리얼 마무리 체인 (GDD 146장): 피해 숫자·번쩍임은 연출이 닿을 때(script-impact)
        if (heldBlock !== e && e.kitCharge === undefined) blockFloats(e); // 충전 블록(피해 없음)은 숫자 없이 이름만
        // 충전 블록 (GDD 12-4 v6.073): 몸 모션 없이 내 캐릭터 쪽 '담김' 표시만 — 기존 해방 준비 팝(.is-ready-pop) 재사용, 새 색 없음
        if (e.kitCharge !== undefined && !e.landed) replayOnce(libBtn, 'is-ready-pop', 700);
        // 초월자 전용 블록 (GDD 12-4 v6.048): 기술 이름을 크게. 분신(clone) = 몸 그림 반투명 사본이 앞으로 나가 때린다(새 도트 이펙트 없음)
        if (e.kitName) {
          spawnFloat('chain', `${e.kitName}!`, { chain3: e.chain >= top || !!e.kitFinisher || !!e.kitCounter });
          if (e.kitFinisher) { flash('is-special', 700); shake(); }
          if (e.kitFx === 'clone' && !e.landed) kitClone(); // 지연 없는 블록 — 지연 있으면 휘두를 때(swing) 이미 냈다
        }
        break;
      }
      case 'kit-line':
        setText(kitLine.firstElementChild as HTMLElement, e.text);
        kitLine.style.removeProperty('--bha-kitline-ms'); // 연출 자막(C.473)이 바꾼 길이 되돌리기
        replayOnce(kitLine, 'is-on', 2200);
        if (e.tone === 'revive') flash('is-special', 700);
        break;
      // 자세 모드 (GDD 12-4 천년혈전, C.460): 자세 이름·패링·자세 무너짐 — 기존 떠오르는 글자·번쩍임만
      case 'kit-stance':
        spawnFloat('chain', e.name);
        break;
      case 'kit-parry':
        if (e.ok) {
          spawnFloat('chain', `${stanceOf(s)?.parry?.name ?? labels.role.guard}!`, { chain3: true });
          flash('is-guard', 600);
        } else spawnFloat('guard', '빗나감');
        break;
      case 'kit-break':
        spawnFloat('void', '자세 무너짐');
        flash('is-cast', 500);
        break;
      case 'script-impact':
        if (heldBlock) {
          blockFloats({ ...heldBlock, damage: e.damage });
          const c = cueOf(heldBlock, top);
          if (c) cues.push(c);
        }
        heldBlock = null;
        break;
      case 'ability':
        // 진화체 특성 발동 글자 (GDD 39장 5번): 연타! / 되갚기! / 다시 일어남! / 연쇄!
        spawnFloat('chain', abilityProcText(e.effect, bf.id), { chain3: e.effect !== 'chainHaste' });
        if (e.effect === 'thorns') spawnFloat('attack', `−${n0(e.damage)}`, { size: 'big' });
        break;
      case 'evo-proc':
        // 진화체 고유 능력 발동 작은 글자 (GDD 8-7 1차, C.499): 백련! / 노도! / 처형! — 추가 피해가 있으면 숫자도
        spawnFloat('chain', e.text);
        if (e.damage > 0) spawnFloat('attack', `−${n0(e.damage)}`);
        break;
      case 'evo-rest':
        // 진화체 '쉼' (C.643 아라포 지침): 빈사 모션 + 헉헉 글자 — 쉬는 동안 몸이 주저앉는다(drawTray 가 is-rest 를 끈다)
        hero.root.classList.add('is-rest');
        spawnFloat('chain', '헉헉…');
        break;
      case 'evo-fx':
        // 진화체 고유 능력 발동 연출 (C.584 흙 '지각 파열' — 이미 있는 도트 이펙트 임시, 전용 그림은 픽셀FX 담당): 적 발밑에 한 번 + 흔들림
        attack.burst(e.sheet, e.element, 'enemy', 3);
        if (e.shake) {
          shake();
          flash('is-chain3', 400);
        }
        break;
      case 'combo':
        spawnFloat('chain', `콤보! ${comboName(e.comboId, bf.id)}`, { chain3: true });
        flash('is-special', 600);
        break;
      case 'liberate':
        setText(libCut.firstElementChild as HTMLElement, e.name ?? labels.liberation.cutin); // 두 번째 해방(무월, GDD 12-4 v6.069)은 그 이름
        // 해방 변신 애니(release)가 있으면 그것이 변신 연출이다 — 공통 컷인은 없을 때만 (GDD 26-3).
        // 종이인형 몸의 해방1 동작(C.461)은 몸동작일 뿐이라 해방 이름 컷인은 그대로 띄운다
        if (!heroAnim?.play('release', { onEnd: () => heroAnim.stop() }) || heroArt.rig) replayOnce(libCut, 'is-on', 1400);
        flash('is-special', 700);
        shake();
        break;
      case 'liberation-end':
        replayOnce(flashVoid, 'is-on', 900);
        if (e.endless) flash('is-special', 600); // 모드 끝 = 원래 모습으로 (번쩍임)
        break;
      case 'kit-risk':
        spawnFloat('void', `${labels.riskGauge} ${e.spent < 0 ? '+' : '−'}${Math.round(Math.abs(e.spent))}`, { iconId: 'i-risk' });
        break;
      case 'enemy-attack':
        if (e.guarded) {
          spawnFloat('guard', labels.role.guard, { iconId: 'i-guard' });
          flash('is-guard');
        } else if (e.damage > 0) {
          replayOnce(flashHit, 'is-on', 600);
          spawnFloat('hurt', `${catWord(e.cat, bf.id)}−${n0(e.damage)}`, { size: damageTier(e.damage, hurtUnit), critical: !!e.crit }); // 물리/특수 (GDD 245장 11)
        }
        break;
      case 'heavy-hit':
        heavyGuarded = e.guarded;
        heavyInFlight = false;
        if (e.guarded) {
          blockedUntil = performance.now() + 1200;
          blockedDamage = e.damage;
          spawnFloat('guard', labels.role.guard, { iconId: 'i-guard' });
          flash('is-guard', 600);
        } else {
          replayOnce(flashHit, 'is-on', 600);
          spawnFloat('hurt', `${catWord(e.cat, bf.id)}−${n0(e.damage)}`, { size: 'big', critical: !!e.crit }); // 물리/특수 (GDD 245장 11)
          shake();
        }
        break;
      case 'heavy-cast':
        flash('is-cast', 600);
        break;
      // 허무 적의 처형 (GDD 8-8 v6.160 ④, C.531): 기존 번쩍임·떠오르는 글자만
      case 'foe-execute':
        flash('is-cast', 600);
        break;
      case 'foe-execute-end':
        if (e.ok) {
          spawnFloat('guard', '처형 막기!', { iconId: 'i-guard' });
          if (e.damage > 0) spawnFloat('hurt', `−${n0(e.damage)}`);
          flash('is-guard', 600);
        } else {
          spawnFloat('void', '처형');
          shake();
        }
        break;
      case 'evade':
        spawnFloat('guard', '회피');
        break;
      case 'counter':
        if (e.guarded) {
          flash('is-guard');
        } else {
          replayOnce(flashHit, 'is-on', 600);
          spawnFloat('hurt', `${catWord(e.cat, bf.id)}−${n0(e.damage)}`, { size: damageTier(e.damage, hurtUnit), critical: !!e.crit }); // 물리/특수 (GDD 245장 11)
        }
        break;
      case 'end':
        flash(e.status === 'won' ? 'is-win' : 'is-lose', 900);
        // 승리: 나는 기뻐하고 적은 쓰러진다 / 패배: 나는 쓰러지고 적이 기뻐한다. 마지막 장을 유지. 동작이 없으면 위 번쩍임만 (GDD 26-3)
        heroAnim?.play(e.status === 'won' ? 'win' : 'lose');
        foeAnim?.play(e.status === 'won' ? 'lose' : 'win');
        break;
      default:
        break;
    }
  };

  // ── 블록 바 그리기 (바뀐 곳만) ──
  /** 누르고 있는 블록: uid 로 추적한다 (그 사이 앞 블록이 쓰여 칸 번호가 바뀌어도 따라간다) */
  let down: { uid: number; id: number } | null = null;
  const indexOfUid = (uid: number) => s.tray.findIndex((b) => b.uid === uid);
  const blockEls = new Map<number, HTMLElement>();
  const placedAt = new Map<number, number>();
  let seeded = false;
  /** 시작 블록 띵·띵·띵 (GDD 7절 v6.320, C.610 — 화면만): 엔진은 시작에 받은 블록을, 바는 startBlockGapSeconds 간격(전투 틱)으로 하나씩 평소 등장 연출(is-popin)로 보인다. uid → 보일 틱 */
  const startReveal = new Map<number, number>();
  if (!s.script && s.tick === 0) {
    const gapTicks = Math.max(1, Math.round((p.startBlockGapSeconds ?? 0) / p.tickSeconds));
    if ((p.startBlockGapSeconds ?? 0) > 0) s.tray.forEach((b, i) => startReveal.set(b.uid, (i + 1) * gapTicks));
  }
  let runSig = '';
  /** 체인 판은 블록이 자리 잡은 뒤에 (GDD 7-7 v6.392 사용자 2026-12-06 "블록 나오고 체인표시 띄워. 나오기도 전부터 체인 떠있노", C.665 — 화면만, 엔진 체인 판정 그대로):
   *  uid → 등장 연출(is-popin)이 끝나는 시각(performance.now ms). 그 전·아직 안 보인 시작 블록은 체인 판 계산에서 단독 취급 */
  const settleUntil = new Map<number, number>();
  let spawnMs = -1;
  const spawnDurMs = (): number => {
    if (spawnMs >= 0) return spawnMs;
    const v = getComputedStyle(tray.root).getPropertyValue('--bha-t-spawn').trim();
    const n = parseFloat(v);
    spawnMs = Number.isFinite(n) ? (v.endsWith('ms') ? n : v.endsWith('s') ? n * 1000 : n) : 240;
    return spawnMs;
  };
  let runEls: { spec: RunSpec; node: HTMLElement }[] = [];
  let cutEls: HTMLElement[] = [];
  let noteKey = '';

  /** 해방 블록 안 그림 (GDD 7-6 v6.385, C.658): 지금 몸의 해방 데이터 blockArt — 없으면 빈 칸 */
  const releaseArt = formRelease(opts.formId ? tryGetForm(opts.formId) : undefined, bf.id)?.blockArt;
  const makeBlock = (b: Block): HTMLElement => {
    const eff = blockEffect(s, b);
    const isBasic = b.kind === 'skill' && (b.traitId === BASIC_SKILL_ID || !b.traitId);
    const visual = blockVisual(b.kind, isBasic, eff?.skill.role ?? null);
    const label = blockName(b, labels, bf.id, s.params);
    // 그림 없는 블록 = 글자 (GDD 7-6 v6.392, C.665): 계열 약어 / 폭주 / 콤보·특수 블록 자기 이름 — 그림이 있으면 blockTileEl 이 글자를 안 쓴다
    const text = blockAbbr(b, labels, bf.id, s.params);
    const weak = eff?.matchup === 'strong';
    // 블록 칸 그림 (GDD 7-6 v6.385, C.658): 색 = 속성(공격) / 역할 고정 색(막기·회복·폭주·콤보·해방), 안 그림 = 사용자 확정 그림만 — 없으면 빈 칸
    if (visual === 'guard') return v2BlockEl({ kind: 'guard', label, text, uid: b.uid, weak });
    if (visual === 'heal') return v2BlockEl({ kind: 'heal', label, text, uid: b.uid, weak });
    if (visual === 'void') return v2BlockEl({ kind: 'void', label, text, uid: b.uid, weak });
    // 해방 블록 = 그 몸의 해방 그림(releases.json blockArt — 니에블라)
    if (b.kind === 'liberation') return v2BlockEl({ kind: 'release', art: releaseArt, label, text, uid: b.uid, weak });
    if (b.kind === 'combo') return v2BlockEl({ kind: 'combo', label, text, uid: b.uid, weak });
    // 진화체 특수 블록 (GDD 8-7 1차, C.499): 해방 색 (처형 블록 = 폭주 색), 속성이 적힌 것(C.515) = 그 속성 색
    const es = evoSpecialOf(s.params, b.traitId);
    if (es?.element) return v2BlockEl({ kind: v2AttackKind(es.element), label, text, uid: b.uid, weak: false });
    if (es) return v2BlockEl({ kind: es.usable === 'execBlock' ? 'void' : 'release', label, text, uid: b.uid, weak: false });
    // 초월자 전용 블록 (GDD 12-4 v6.048): 반격·해방 블록 = 해방 색, 붕옥 블록 = 폭주 색, 그 밖(귀도) = 콤보 색
    const kb = kitBlockOf(s.params, b.traitId);
    if (kb) return v2BlockEl({ kind: kb.voidSlot?.riskGain ? 'void' : kb.counter || kb.releaseOnly ? 'release' : 'combo', label, text, uid: b.uid, weak: false });
    // 블록 색 = 그 블록의 실제 속성 (C.131, GDD 77장 ⑦·79장): 기본 블록은 내 속성이 아니라 노말.
    // 안 그림 = 계열 그림 하나 고정 (GDD 7-6 v6.428 사용자 2026-12-08 "블록 색만 바뀌는거지 안에 그림은 그대로", C.700 — 옛 C.658 기본 블록만): 노멀·속성 상관없이 같은 계열이면 같은 그림(종족 설정 families[].blockArt), 그림 없는 계열(사신 권)은 글자
    const elId = isBasic ? NORMAL_ELEMENT : (b.element ?? blockElementOf(s.params, b));
    const art = b.family ? bf.families.find((f) => f.id === b.family)?.blockArt : undefined;
    return v2BlockEl({ kind: v2AttackKind(elId), art, label, text, uid: b.uid, weak });
  };

  /** 쓰여서 바에서 사라진 블록: 제자리에서 발동 연출(is-fire)을 하고 지운다 (엔진은 바로 뒤 블록을 당긴다 — 화면에서는 왼쪽 블록이 오른쪽으로 온다, C.216) */
  const fireAway = (node: HTMLElement) => {
    const g = elementLocalRect(tray.grid);
    const r = elementLocalRect(node);
    // 반격 창 발광(bha-kitglow)도 뗀다 — 그 무한 애니메이션이 is-fire 를 덮어 블록이 0.7초 공중에 떠 있었다 (C.445 사용자 '경화수월 렉')
    node.classList.remove('is-pressed', 'is-popin', 'is-cue', 'bha-kitglow');
    node.style.cssText = `position:absolute;left:${r.left - g.left}px;top:${r.top - g.top}px;width:${r.width}px;height:${r.height}px;z-index:5;margin:0`;
    tray.grid.append(node);
    node.classList.add('is-fire');
    const done = () => node.remove();
    node.addEventListener('animationend', done);
    window.setTimeout(done, 700);
  };

  const drawTray = () => {
    const count = s.tray.length;
    tutorial?.trayCount(count);
    // 사라진 블록
    const present = new Set(s.tray.map((b) => b.uid));
    const gone: number[] = [];
    for (const [uid, node] of blockEls) {
      if (present.has(uid)) continue;
      gone.push(placedAt.get(uid) ?? -1);
      blockEls.delete(uid);
      placedAt.delete(uid);
      fireAway(node);
    }
    // 체인 묶음 연출: 두 개 이상 한꺼번에 사라졌으면 그 묶음 표시도 발동
    if (gone.length >= 2) {
      const hit = runEls.find((r) => gone.some((i) => i + 1 >= r.spec.start && i + 1 < r.spec.start + r.spec.len));
      if (hit) {
        const ghost = hit.node.cloneNode(true) as HTMLElement;
        ghost.classList.add('is-fire');
        tray.grid.append(ghost);
        const done = () => ghost.remove();
        ghost.addEventListener('animationend', done);
        window.setTimeout(done, 900);
      }
    }
    // 묶음 (GDD 19-2): 같은 계열 덩어리를 앞에서부터 최대 체인 개씩 나눈 발동 묶음 + 덩어리 안 묶음 경계 표시
    const capTop = capNow();
    const link = evoChainLinkOf(s.params); // 섞인 체인 (C.638 벽력화륜)
    // 체인 판 = 자리 잡은 블록끼리만 (C.665): 아직 안 보인 시작 블록·등장 연출 중인 블록은 단독(solo)으로 — 연출이 끝나면 판이 뜬다
    const nowMs = performance.now();
    for (const [uid, t] of settleUntil) if (t <= nowMs || !blockEls.has(uid)) settleUntil.delete(uid);
    const shownTray = s.tray.map((b) => {
      const at = startReveal.get(b.uid);
      return (at !== undefined && s.tick < at) || settleUntil.has(b.uid) || (seeded && !blockEls.has(b.uid)) ? { ...b, solo: true } : b;
    });
    const groups = chainGroupsOf(shownTray, capTop, link);
    const specs = runSpecs(groups, (i) => s.tray[i]?.kind === 'skill', capTop);
    const cuts = groupCuts(runsOf(shownTray, link), groups).filter((i) => s.tray[i]?.kind === 'skill');
    // 굳은 묶음 (C.514 만리장): 그 묶음 체인 표시에 '굳음'
    const hardStarts = hardName ? evoHardenedStarts(s) : [];
    // 체인 판 색 = 묶음 첫 블록의 종류(속성) (GDD 7-6 v6.385, C.658)
    const runKind = (r: RunSpec) => (blockEls.get(s.tray[r.start - 1]?.uid ?? -1)?.dataset.kind ?? 'normal') as V2BlockKind;
    const sig = `${specs.map((r) => `${r.start}:${r.len}:${r.level}:${runKind(r)}`).join('|')}/${cuts.join(',')}/${hardStarts.join(',')}`;
    if (sig !== runSig) {
      runSig = sig;
      for (const r of runEls) r.node.remove();
      for (const c of cutEls) c.remove();
      runEls = specs.map((spec) => ({ spec, node: v2ChainEl({ ...spec, kind: runKind(spec) }, labels.chain, hardStarts.includes(spec.start - 1) ? hardName : undefined) }));
      cutEls = cuts.map(v2CutEl);
      for (const r of runEls) tray.grid.append(r.node);
      for (const c of cutEls) tray.grid.append(c);
    }
    // 칸마다 블록 배치 + 상태 클래스
    const casting = s.enemy.cast !== null;
    const counterOpen = kitCounterOpen(s);
    const lanternOn = !!stanceOf(s)?.lanterns && liberationActive(s);
    const drawUid = s.kit?.draw?.uid ?? null;
    tray.cells.forEach((cell, i) => {
      const at = s.tray[i] ? startReveal.get(s.tray[i]!.uid) : undefined;
      if (at !== undefined && s.tick >= at) startReveal.delete(s.tray[i]!.uid);
      const b = at !== undefined && s.tick < at ? undefined : s.tray[i]; // 아직 안 보일 시작 블록 = 빈 칸 (C.610)
      if (!b) {
        if (cell.firstChild) cell.replaceChildren();
        cell.toggleAttribute('data-dev-off', true);
        return;
      }
      let node = blockEls.get(b.uid);
      if (!node) {
        node = makeBlock(b);
        blockEls.set(b.uid, node);
        if (seeded || at !== undefined) {
          playOnce(node, 'is-popin'); // 시작 블록도 평소 등장 연출 (C.610)
          settleUntil.set(b.uid, performance.now() + spawnDurMs()); // 체인 판은 연출이 끝난 뒤 (C.665)
        }
      }
      placedAt.set(b.uid, i);
      if (node.parentElement !== cell) cell.replaceChildren(node);
      node.classList.toggle('is-cue', casting && node.dataset.kind === 'guard');
      // 보스 기믹 칸 봉인 (GDD 25-3): 글자가 '봉'으로 바뀌고 회색, 누를 수 없다
      // 막기·공허 경직 중(공격 불가)에는 블록을 쓸 수 없다 (GDD 105장 1번): 같은 잠금 표시
      // 진화체 특수 블록이 지금 꺼져 있으면(처형 블록 = 블록 처형선 위·강적·보스, GDD 8-8) 잠긴 모습 (C.499)
      const sealedNow = (b.sealTicks ?? 0) > 0 || combatHalted(s) || evoResting(s); // 진화체 '쉼'(C.643 아라포) 동안도 잠김
      const evoOff = !!evoSpecialOf(p, b.traitId) && !evoSpecialUsable(s, b);
      const locked = sealedNow || evoOff;
      setV2Locked(node, locked, !sealedNow); // 꺼진 특수 블록은 제 글자 그대로 (C.508 — '봉'은 봉인만)
      const offTip = evoOff && !sealedNow ? evoOffNote(b) : '';
      if (offTip) node.title = offTip;
      else node.removeAttribute('title');
      node.setAttribute('aria-disabled', String(locked));
      cell.toggleAttribute('data-dev-off', locked);
      node.classList.toggle('is-pressed', !!down && down.uid === b.uid);
      // 예약한 블록은 바에서 바로 빠진다 (GDD 7절 v6.320, C.610) — 옛 C.603 줄 순서 숫자·is-queued 없음
      // 반격 창 (GDD 12-4 v6.048 경화수월): 적 공격을 받은 뒤 창 동안 반격 블록 테두리 발광 · 천쇄참월 불 켠 블록도 같은 발광 (C.460)
      node.classList.toggle('bha-kitglow', (counterOpen && !!kitBlockOf(p, b.traitId)?.counter) || !!b.lit);
      // 표식 블록 (C.643 카사도르 사냥꾼 블록 — 펫이 바꾼 블록 테두리) · 강화 사냥꾼 블록
      node.classList.toggle('is-mark', !!b.mark);
      node.classList.toggle('is-mark-plus', !!b.markPlus);
      // 천쇄참월 (C.460): 블록은 회색(기존 봉인 회색 .is-sealed) — 누르면 불이 켜진다
      node.classList.toggle('is-sealed', lanternOn && !b.lit);
      if (drawUid !== null) node.classList.toggle('is-pressed', b.uid === drawUid);
    });
    seeded = true;
    hero.root.classList.toggle('is-rest', evoResting(s)); // 진화체 '쉼' (C.643)
    marks.update(statusMarksOf(s, bf.id)); // 스택 네모 (C.471) · 진화체 고유 능력 (C.499)
    drawExecLines(); // 처형선 (C.499): 스택으로 블록선이 오를 때도
    // 자세 모드 (C.460): [자세] 대기 (스택·상태는 체력 막대 위 네모, C.471)
    if (stanceKit && s.kit && stanceBtn) {
      const wait = stanceSwitchWaitOf(s);
      const key = `${s.kit.stance}|${wait > 0 ? wait.toFixed(1) : ''}|${liberationActive(s)}`;
      if (key !== stanceShown) {
        stanceShown = key;
        const ok = canSwitchStance(s);
        const next = stanceKit.stances[(s.kit.stance + 1) % stanceKit.stances.length]!.name;
        stanceBtn.disabled = !ok;
        stanceBtn.classList.toggle('is-disabled', !ok);
        setText(stanceBtn, wait > 0 ? `자세 ${wait.toFixed(1)}` : `→ ${next}`);
        stanceBtn.setAttribute('aria-label', `자세 바꾸기 — ${next}${wait > 0 ? ` (${wait.toFixed(1)}초 뒤)` : ''}`);
      }
    }
    // 안내 줄: 봉인
    const sealed = s.sealTicks > 0;
    tray.root.classList.toggle('is-sealed', sealed);
    let key = '';
    let build: (() => void) | null = null;
    if (sealed) {
      key = 'sealed';
      build = () => trayNote.replaceChildren(wrapNote('i-seal', `봉인 중: 새 ${labels.skillBlock}이(가) 생기지 않습니다. 있는 블록은 쓸 수 있습니다`));
    }
    if (key !== noteKey) {
      noteKey = key;
      if (build) build();
      else trayNote.replaceChildren();
    }
  };
  const wrapNote = (iconId: string, text: string): HTMLElement => {
    const w = el('span');
    w.append(icon(iconId, 'sm'), text);
    return w;
  };

  const meterCache = { enemy: '', player: '', sp: '' };
  /** 같은 값이면 다시 쓰지 않는다 (매 프레임 불리는 drawHud — 속성을 쓰면 스타일 다시 계산) */
  // 범례 줄은 버튼 줄 왼쪽 끝까지만 (버튼 폭이 이름·남은 개수·쿨다운 글자로 바뀌어도 겹치지 않게).
  // C.302: 매 프레임 폭을 읽지 않고(C.293 렉 수정 유지) 버튼 줄·스킬창 크기가 바뀔 때만 잰다
  const placeLegend = (): void => {
    if (!(roles.offsetWidth > 0)) return;
    const legendRight = `${Math.max(0, controls.clientWidth - roles.offsetLeft + 6)}px`;
    if (legendRow.style.right !== legendRight) legendRow.style.right = legendRight;
  };
  if (typeof ResizeObserver !== 'undefined') {
    const legendRo = new ResizeObserver(placeLegend);
    legendRo.observe(roles);
    legendRo.observe(controls);
  }
  const setAttr = (e: Element, k: string, v: string) => { if (e.getAttribute(k) !== v) e.setAttribute(k, v); };
  const setTitle = (e: HTMLElement, v: string) => { if (e.title !== v) e.title = v; };
  const drawHud = () => {
    const now = performance.now();
    // 체력·SP
    const eRatio = `${Math.round(s.enemy.hp * 10)}`;
    if (meterCache.enemy !== eRatio) {
      meterCache.enemy = eRatio;
      drawEnemyHp();
      drawExecLines();
      if (riskChipValue && !riskRel) {
        const rv = String(Math.round((opts.risk ?? 0) + s.riskGained));
        if (riskChipValue.textContent !== rv) riskChipValue.textContent = rv;
      }
    }
    const pRatio = `${Math.round(s.player.hp * 10)}/${Math.round(s.player.maxHp)}`;
    if (meterCache.player !== pRatio) {
      meterCache.player = pRatio;
      setHpBar(playerHp, s.player.hp, shownMaxHp());
      playerHp.root.classList.toggle('is-danger', s.player.hp / shownMaxHp() < 0.3);
    }

    const mn = s.boss?.minion;
    setHidden(minionChip, !mn);
    if (mn) setText(minionText, `졸개 ${hpNumbers(mn.hp, mn.maxHp).now}/${hpNumbers(mn.hp, mn.maxHp).max}`);
    setText(timeNum, String(Math.ceil(timeLeftSeconds(s))));
    timeEl.classList.toggle('is-urgent', timeLeftSeconds(s) <= (opts.timeFail?.warnSeconds ?? 10)); // 무한 모험 = 마지막 30초 경고 (C.767)

    // 머리 위 게이지: 강공격 예고(시전 바)·방어 자세 (적), 봉인·막기 (나). 엔진 상태에서 읽기만 한다
    const cast = s.enemy.cast;
    const wantBlocked = !cast && now < blockedUntil;
    const stanceSec = s.enemy.stance ? s.enemy.stance.ticks * p.tickSeconds : 0;
    const sealSec = s.sealTicks * p.tickSeconds;
    // 공허 경직 (GDD 101장 추가 결정 2번)도 막기처럼 공격·생성이 멈춰 같은 게이지에 보인다
    const stunSec = s.guard.ticks > 0 ? 0 : (s.stunTicks ?? 0) * p.tickSeconds;
    const guardSec = s.guard.ticks * p.tickSeconds + stunSec;
    totals.stance = trackTotal(totals.stance, stanceSec);
    totals.seal = trackTotal(totals.seal, sealSec);
    totals.guard = trackTotal(totals.guard, guardSec);
    // 장비 발동 방패·소모품 각성 (GDD 105장 수정 3·4): 내 머리 위 세 번째 게이지
    const buffSec = (s.gearShieldTicks > 0 ? s.gearShieldTicks : s.hasteTicks) * p.tickSeconds;
    totals.weaken = trackTotal(totals.weaken, buffSec);
    const foeSlots = gaugeSlots([true, stanceSec > 0]);
    const meSlots = gaugeSlots([sealSec > 0, guardSec > 0, buffSec > 0]);
    castGauge.set(
      cast
        ? { on: true, fill: (cast.total - cast.ticks) / cast.total, label: `강공격 예고! ${secondsText(cast.ticks * p.tickSeconds)}`, slot: foeSlots[0]! }
        : wantBlocked
          ? { on: true, fill: 1, label: `막았습니다! 피해 ${Math.round(blockedDamage)}`, slot: foeSlots[0]!, done: true }
          : { on: false, fill: 0, label: '', slot: foeSlots[0]! },
    );
    stanceGauge.set({ on: stanceSec > 0, fill: gaugeFill(stanceSec, totals.stance), label: `방어 자세 ${secondsText(stanceSec)}`, slot: foeSlots[1]! });
    sealGauge.set({ on: sealSec > 0, fill: gaugeFill(sealSec, totals.seal), label: `봉인 ${secondsText(sealSec)}`, slot: meSlots[0]! });
    // 막기 대가 (GDD 84장 2번): 막기 동안 내 자동 공격·블록 생성이 멈춘다. 막기 = 강공격 완전 막기 (105장 수정), 시간은 게이지 채움
    const guardLabel = stunSec > 0 ? `경직 ${secondsText(guardSec)} · 공격·생성 멈춤` : `${labels.role.guard} · 강공격 막기`;
    guardGauge.set({ on: guardSec > 0, fill: gaugeFill(guardSec, totals.guard), label: guardLabel, slot: meSlots[1]! });
    const buffLabel = s.gearShieldTicks > 0 && p.activeGear?.effect === 'shield' ? `받는 피해 −${Math.round(p.activeGear.reduction * 100)}% ${secondsText(buffSec)}` : `블록 생성 ↑ ${secondsText(buffSec)}`;
    weakenGauge.set({ on: buffSec > 0, fill: gaugeFill(buffSec, totals.weaken), label: buffLabel, slot: meSlots[2]! });
    foe.classList.toggle('is-casting', cast !== null);
    foe.classList.toggle('is-guard', s.enemy.stance !== null);
    app.classList.toggle('is-guarding', s.guard.ticks > 0);

    // 상태 칩
    setHidden(voidChip.root, s.voidUsed <= 0);
    if (s.voidUsed > 0) setText(voidChip.value, `${s.voidUsed}회`);
    // 블록 생성 게이지 (GDD 178장 1·2): 엔진 값을 읽기만 한다
    const sg = spawnGaugeOf(s);
    spawnFill.style.width = `${Math.round(sg.fill * 100)}%`;
    if (spawnPill.dataset.state !== sg.state) spawnPill.dataset.state = sg.state;
    setText(spawnMeta, sg.state === 'sealed' ? secondsText(s.sealTicks * p.tickSeconds) : '');
    const spawnLabel = sg.state === 'sealed' ? `봉인 — 새 ${labels.skillBlock} 생성 정지 ${secondsText(s.sealTicks * p.tickSeconds)} (있는 블록은 쓸 수 있습니다)`
      : sg.state === 'full' ? `블록 바가 가득 차 생성 정지`
        : sg.state === 'paused' ? `${labels.role.guard}·경직 중 생성 정지`
          : sg.state === 'off' ? `블록 게이지`
            : `다음 ${labels.skillBlock}까지 ${Math.round(sg.fill * 100)}% · ${sg.intervalSeconds.toFixed(1)}초마다 1개`;
    if (spawnPill.getAttribute('aria-label') !== spawnLabel) {
      spawnPill.setAttribute('aria-label', spawnLabel);
      spawnPill.title = spawnLabel;
    }

    // 막기 게이지·[소모품]·[장비] (GDD 105장 수정): 쓸 수 있으면 강조, 못 쓰면 흐리게 — 자리는 그대로
    const setAct = (btn: { root: HTMLElement }, ready: boolean, label: string) => {
      btn.root.classList.toggle('is-ready', ready);
      btn.root.classList.toggle('is-disabled', !ready);
      setAttr(btn.root, 'aria-disabled', String(!ready));
      if (btn.root.getAttribute('aria-label') !== label) {
        btn.root.setAttribute('aria-label', label);
        btn.root.title = label;
      }
    };
    // 폰 폭(루트 논리 폭 760 아래)이면 소모품·장비는 아이콘만 (GDD 105장 수정 6)
    const compact = Number(app.style.getPropertyValue('--v2-w') || 640) < 760;
    if (roles.classList.contains('is-compact') !== compact) roles.classList.toggle('is-compact', compact);
    const gPct = Math.round(Math.min(1, s.guardGauge) * 100);
    guardFill.style.width = `${gPct}%`;
    guardBtn.root.classList.toggle('is-full', s.guardGauge >= 1);
    // 패링 (GDD 12-4 천년혈전 대도, C.460): 막기 버튼 이름·설명이 패링으로
    const parry = stanceOf(s)?.parry;
    const guardName = parry?.name ?? labels.role.guard;
    if (guardNameEl.textContent !== guardName) guardNameEl.textContent = guardName;
    setAct(guardBtn, canGuard(s), s.guard.ticks > 0 ? `${guardName} 중` : s.guardGauge >= 1 ? (parry ? `${guardName} 준비됨 — 강공격이 닿기 직전 ${parry.windowSeconds}초 안에 누르면 성공` : `${labels.role.guard} 준비됨 — 눌러 ${p.guardSeconds}초 강공격 막기`) : `${guardName} 게이지 ${gPct}%`);
    const it = p.battleItem;
    const itemLeft = armedItem && it ? armedItem.count - (s.itemUsed ? 1 : 0) : 0;
    // 모험 전투 (GDD 212장 2): 이번 바퀴에 이미 쓴 칸 = 싣지 않고 '씀' 흐림 + 이유 한 줄(title)
    const lapSpent = opts.lapItem?.spentId ?? null;
    const lapWord = opts.lapItem?.noLaps ? '모험' : '바퀴'; // 스토리 모험은 바퀴가 없다 (C.900)
    const per = opts.lapItem ? `${lapWord}당 1번` : '전투당 1번';
    setText(itemBtn.meta, it ? (s.itemUsed ? '씀' : `×${itemLeft}`) : lapSpent ? '씀' : '');
    itemBtn.root.classList.toggle('is-spent', lapSpent !== null || (it !== null && s.itemUsed));
    setAct(itemBtn, canUseItem(s), !it ? (lapSpent ? (opts.lapItem?.noLaps ? `${consumableName(lapSpent)} — 이번 모험에 썼습니다` : `${consumableName(lapSpent)} — 이번 바퀴에 썼습니다(다음 바퀴에 다시 1번)`) : opts.lapItem ? (opts.lapItem.noLaps ? '소모품 칸이 비었습니다(장비 화면에서 넣습니다)' : '소모품 칸이 비었습니다(바퀴 끝 창에서 끼웁니다)') : opts.pickBattleItem ? '소모품 칸이 비었습니다 — 눌러서 고릅니다' : '소모품 칸이 비었습니다(장비 화면에서 넣습니다)') : s.itemUsed ? `${consumableName(it.id)} — ${opts.lapItem ? `이번 ${lapWord}에 썼습니다` : '이번 전투에 썼습니다'}` : it.effect === 'heal' && p.noHealSpawn ? `${consumableName(it.id)} — ${faction.frenzyName} 중에는 못 씁니다` : `${consumableName(it.id)} — ${battleItemText(it.id)} (${per}, 남은 ${itemLeft}개)`);
    // 빈 칸이면 눌러서 고를 수 있다 (GDD 193장 6) — 모양은 흐린 그대로(C.302 C.281), 누를 수 있다는 것만 알린다
    if (!it && opts.pickBattleItem && !s.script) setAttr(itemBtn.root, 'aria-disabled', 'false');
    // 체력 낮을 때 소모품 알림 (GDD 222장 8): 내 체력 30% 이하 + 끼운 소모품을 지금 쓸 수 있으면 칸 깜빡임(gaugeBlink 박자, 동작 줄이기면 테두리). 자동 사용은 아님
    const urge = it !== null && canUseItem(s) && s.player.hp > 0 && s.player.hp / s.player.maxHp <= ITEM_URGE_HP;
    if (itemBtn.root.classList.contains('is-urge') !== urge) itemBtn.root.classList.toggle('is-urge', urge);
    const cdSec = s.gearCooldown * p.tickSeconds;
    setText(gearBtn.meta, p.activeGear ? (cdSec > 0 ? `${Math.ceil(cdSec)}` : '\u00a0') : ''); // 발동 장비가 있으면 쿨다운이 끝나도 글자 칸 자리 유지 (C.182)
    setAct(gearBtn, canUseGear(s), !p.activeGear ? '발동 장비가 없습니다(발동 효과가 있는 장비를 끼면 쓸 수 있습니다)' : `${gearActiveText(p)}${cdSec > 0 ? ` · ${Math.ceil(cdSec)}초 뒤` : ' · 준비됨'}`);

    // 해방 (GDD 83장): 버튼 = 게이지(해방 중에는 남은 시간), 장면 = 오오라
    const libActive = liberationActive(s);
    const secondOn = kitSecondOn(s);
    // 마무리 평타 연출 자막 (C.473, GDD 12-4 v6.102 최후의 월아천충): 엔진 연출 시작 틱부터 데이터 captions 시각에 대사 띠(.bha-kitline)로, 다음 자막까지 보인다
    const cineData = p.kit?.mastery?.cine;
    const cap = s.kit?.cine && cineData ? cineCaptionAt(cineData.captions, cineData.seconds, (s.tick - s.kit.cine.start) * p.tickSeconds) : null;
    if (cap && cap.index !== cineCaption) {
      cineCaption = cap.index;
      setText(kitLine.firstElementChild as HTMLElement, cap.text);
      kitLine.style.setProperty('--bha-kitline-ms', `${cap.holdMs}ms`);
      window.clearTimeout(cineCapTimer);
      // 다시 틀기: 이미 켜져 있으면 CSS 애니를 처음으로(매 프레임 HUD 에서 레이아웃을 읽지 않게 — GDD 186장 1), 아니면 클래스를 붙인다
      if (kitLine.classList.contains('is-on')) for (const a of kitLine.getAnimations?.() ?? []) { a.currentTime = 0; a.play(); }
      else kitLine.classList.add('is-on');
      cineCapTimer = window.setTimeout(() => kitLine.classList.remove('is-on'), cap.holdMs);
    } else if (!s.kit?.cine) cineCaption = -1;
    // 무월 그림 (C.456). 전투가 끝나면(엔진이 해방을 푼 뒤에도) 그 몸 그대로 — 무월로 지면 무월 인형이 쓰러지고 쓰러짐 숨을 이어 간다 (C.473, 115-A 167)
    const secondShown = s.status === 'playing' ? secondOn : !!heroSecond?.on;
    heroSecond?.set(secondShown);
    if (liveFlame && liveFlame.on !== secondShown) {
      liveFlame.set(secondShown);
      hero.body.classList.toggle('has-liveflame', secondShown);
    }
    app.classList.toggle('is-liberated', libActive);
    app.classList.toggle('is-unique', libActive && labels.liberation.unique);
    setHidden(libChipRoot.root, !libActive || (s.liberation.endless === true && !!kitRelBtn));
    const tip = libActive ? hintDuring : hintFull;
    if (libBtn.title !== tip) libBtn.title = tip;
    const endless = s.liberation.endless === true;
    if (libActive) setText(libChipRoot.value, endless ? '중' : secondsText(s.liberation.ticksLeft * p.tickSeconds));
    // 리스크 소모형 해방 (GDD 12-4 v6.050): 게이지 값은 매 프레임(블록마다 깎임), 모드 중엔 모습(색조) + 게이지 칩 강조 + 버튼 '… 중'
    app.classList.toggle('is-kitmode', libActive && endless);
    if (riskRel && riskChipValue) {
      setText(riskChipValue, String(Math.round(kitRiskOf(s) ?? 0)));
      riskChipRoot?.classList.toggle('is-focus', libActive && endless);
    }
    // 게이지 소모형 (GDD 12-4 v6.069): 호로화 ↔ 무월수련, 해방 이름 각호고 ↔ 무월
    const releaseName = p.kit?.mastery && kitNextReleaseIsSecond(s) ? p.kit.mastery.releaseName : stanceOf(s)?.releaseName ?? labels.liberation.name;
    if (riskDrn && riskChipValue) {
      const mOn = kitMasteryOn(s);
      setText(riskChipName, mOn && p.kit?.mastery ? p.kit.mastery.name : labels.riskGauge);
      setText(riskChipExtra, mOn && p.kit?.mastery && p.kit.mastery.damageMult !== 1 ? `· 피해 ×${p.kit.mastery.damageMult}` : ''); // 무월수련 동안 주는 피해 (GDD 12-4 v6.074)
      setText(riskChipValue, String(Math.round(mOn ? s.kit?.mastery ?? 0 : kitRiskOf(s) ?? 0)));
      riskChipRoot?.classList.toggle('is-focus', (libActive && endless) || (mOn && canLiberate(s)));
      if (riskChipRoot) setHidden(riskChipRoot, kitSecondOn(s)); // 무월 중엔 수련 게이지가 쓰이지 않는다 — 그 자리를 최후의 월아천충 칩이 쓴다(범례 줄이 넘침, c454/04)
      setText(libChipName, releaseName);
    }
    if (stanceKit) setText(libChipName, releaseName);
    if (kitRelBtn) {
      const ok = canLiberate(s);
      kitRelBtn.disabled = !ok;
      kitRelBtn.classList.toggle('is-disabled', !ok && !libActive);
      kitRelBtn.classList.toggle('is-focus', libActive);
    }
    if (libOn) {
      const lb = s.liberation;
      const ready = canLiberate(s);
      libBtn.classList.toggle('is-ready', ready);
      bankaiAura?.set(bankaiAuraPhase(libOn, ready, libActive));
      app.classList.toggle('is-lib-ready', ready);
      if (libReadyRose(ready)) {
        setText(libReadyNotice.firstElementChild as HTMLElement, riskRel ? labels.liberation.name : libReadyText(releaseName));
        replayOnce(libReadyNotice, 'is-on', 1200);
        replayOnce(libBtn, 'is-ready-pop', 700);
      }
      libBtn.classList.toggle('is-disabled', !ready);
      libBtn.classList.toggle('is-on', libActive);
      setAttr(libBtn, 'aria-disabled', String(!ready));
      const drainText = !riskDrn || !s.kit ? null : kitSecondOn(s) && p.kit?.mastery ? `${releaseName} — ${p.kit.mastery.finisherName} ${s.kit.finalStack}/${p.kit.mastery.stacks}`
        : kitMasteryOn(s) && p.kit?.mastery ? (ready ? `${releaseName} 준비 — 캐릭터를 누르세요` : `${p.kit.mastery.name} ${Math.round(s.kit.mastery)}/${p.kit.mastery.full}`) : null;
      // 자세 모드 (C.460): 지금 자세 스택으로 그 자세의 만해 — 만해 중엔 남은 스택
      const stNow = stanceKit ? stanceOf(s) : null;
      const stanceText = !stNow ? null : libActive ? `${releaseName} — ${stNow.name} ${kitStanceStackOf(s)}${stNow.clones ? ` · 분신 ${stanceCloneCountOf(s)}` : ''}${stNow.lanterns ? ` · 불 ${stanceLitCountOf(s)}/${stNow.lanterns.max}` : ''}`
        : ready ? `${releaseName} 준비 — 캐릭터를 누르세요` : `${stNow.name} 스택 ${kitStanceStackOf(s)}/${stanceKit!.releaseAt}`;
      const libText = drainText ?? stanceText ?? (libActive ? (endless ? `${labels.liberation.name} — ${labels.riskGauge} ${Math.round(kitRiskOf(s) ?? 0)}` : `해방 중 ${secondsText(lb.ticksLeft * p.tickSeconds)}`) : ready ? (riskRel ? labels.liberation.name : `${labels.liberation.name} 준비 — 캐릭터를 누르세요`) : riskRel ? `${labels.riskGauge} ${Math.round(kitRiskOf(s) ?? 0)}/${riskRel.minRisk}` : `게이지 ${Math.floor((lb.gauge / LIBERATION_GAUGE_MAX) * 100)}%`);
      setText(libTime, libActive && !endless ? secondsText(lb.ticksLeft * p.tickSeconds) : '');
      setTitle(libBtn, libText);
      setAttr(libBtn, 'aria-label', `${releaseName}, ${libText}`);
    }
  };

  // ── 입력: 포인터 이벤트(터치·마우스 공통). 클릭 = 같은 블록 위에서 누르고 뗀 것. 시간·거리 제한은 없다 ──
  const queue: CombatInput[] = [];
  // 칸 찾기는 기기 안 좌표(가로 방향)로: 세로 폰에서는 기기를 돌려 놓았으므로 화면 좌표를 바꿔 쓴다 (GDD 16-6)
  const slotOf = (e: { clientX: number; clientY: number }) => {
    const r = elementLocalRect(tray.grid);
    return trayIndexAtScreen(slotAt(pointerLocal(e).x, r.left, r.width, cap), cap, trayFlip); // 칸 1 = 맨 오른쪽 (C.216, GDD 138장 2 — 블록 바 rtl) · 반전 설정이면 맨 왼쪽 (C.541)
  };
  // 해방 버튼: 블록과 같은 판정 (버튼 위에서 누르고 버튼 위에서 떼면 사용 — 옛 저장 필살기 버튼 판정)
  let libDown: number | null = null;
  const overLib = (e: PointerEvent) => {
    const r = libBtn.getBoundingClientRect();
    return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  };
  libBtn.addEventListener('pointerdown', (e) => {
    if (libDown !== null || s.status !== 'playing') return;
    libBtn.setPointerCapture(e.pointerId);
    libDown = e.pointerId;
    libBtn.classList.add('is-pressed');
  });
  libBtn.addEventListener('pointercancel', () => {
    libDown = null;
    libBtn.classList.remove('is-pressed');
  });
  libBtn.addEventListener('pointerup', (e) => {
    if (libDown !== e.pointerId) return;
    libDown = null;
    libBtn.classList.remove('is-pressed');
    if (overLib(e) && canLiberate(s) && !halted()) queue.push({ type: 'liberate' });
  });
  // 기기 ✓·키보드(detail 0 = 포인터가 아닌 누름): 손가락 판정은 위 pointerup 이 한다 (C.197)
  libBtn.addEventListener('click', (e) => {
    if (e.detail === 0 && app.isConnected && !stopped && canLiberate(s) && !halted()) queue.push({ type: 'liberate' });
  });
  // 막기·소모품·장비: 누르면 바로 (엔진이 게이지·쿨다운·잠김을 판정)
  const canAct = { guard: canGuard, item: canUseItem, gear: canUseGear } as const;
  const pressAct = (kind: 'guard' | 'item' | 'gear'): boolean => {
    if (!app.isConnected || stopped || s.status !== 'playing' || halted() || !canAct[kind](s)) return false;
    queue.push({ type: kind });
    return true;
  };
  for (const [kind, btn] of [['guard', guardBtn], ['item', itemBtn], ['gear', gearBtn]] as const) btn.root.addEventListener('click', () => void (pressAct(kind) || (kind === 'item' && pickItem())));
  // [자세] (GDD 12-4 천년혈전, C.460): 엔진이 대기·만해 중 잠김을 판정
  stanceBtn?.addEventListener('click', () => {
    if (app.isConnected && !stopped && s.status === 'playing' && canSwitchStance(s)) queue.push({ type: 'stance' });
  });
  /** 빈 소모품 칸 고르기 (GDD 193장 6): 칸이 비었을 때 [소모품]을 누르면 고르기 창 — 열려 있는 동안 전투가 멈춘다(도움말과 같이). 버튼 모양은 그대로(C.302 C.281) */
  function pickItem(): boolean {
    const pk = opts.pickBattleItem;
    if (!pk || s.params.battleItem || s.script || !app.isConnected || stopped || s.status !== 'playing' || halted()) return false;
    const options = pk.options();
    // 0개여도 고르기 창은 연다 — 안에서 '없음' (C.823, 사용자 2026-12-10 "소모품 없다고 장비에 소모품 탭 없애지마")
    overlayOpen = true;
    pickDialog({
      title: '소모품 고르기', body: options.length === 0 ? '넣을 전투 소모품이 없습니다.' : '소모품 칸에 넣고 이 전투에서 바로 쓸 수 있습니다(전투당 1번).',
      options: options.map((o) => ({ key: o.id, label: o.label, onPick: () => { armedItem = pk.pick(o.id); } })),
      onClose: () => { overlayOpen = false; },
      cls: options.length > 3 ? 'bha-shoppick--two' : undefined,
    });
    return true;
  }
  const endPress = () => {
    down = null;
    drawTray();
  };
  // 처형 막기 (GDD 8-8 v6.160 ④, C.531): 누르는 순간(pointerdown) 입력 — 판정은 엔진(원이 닿는 틱 ± 판정). 기기 ✓·키보드는 click(detail 0)
  const pressExecRing = (): void => {
    if (!app.isConnected || stopped || s.status !== 'playing' || halted() || !foeExecuteRingOf(s)) return;
    if (!queue.some((q) => q.type === 'execute-guard')) queue.push({ type: 'execute-guard' });
  };
  execRing.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    pressExecRing();
  });
  execRing.addEventListener('click', (e) => {
    if (e.detail === 0) pressExecRing();
  });
  /** 처형 원 그리기: 원 테두리 배율 = 1(표식 테두리) + 남은 시간 비율 × (시작 배율 − 1). 판정 안이면 is-now(막기 색) */
  const EXEC_RING_START = 2.4;
  const drawExecRing = (): void => {
    const ring = s.status === 'playing' ? foeExecuteRingOf(s) : null;
    execRing.hidden = !ring;
    if (!ring) return;
    const total = Math.max(1, ring.hitTick - ring.startTick);
    const left = ring.hitTick - (s.tick + Math.min(1, execAcc() / (s.params.tickSeconds * 1000)));
    const k = Math.max(-0.15, Math.min(1, left / total));
    execRing.style.setProperty('--bha-execring-scale', (1 + k * (EXEC_RING_START - 1)).toFixed(3));
    execRing.classList.toggle('is-now', Math.abs(s.tick + 1 - ring.hitTick) <= ring.windowTicks);
  };
  /** 꺼진 진화체 특수 블록을 누르면 왜 꺼졌는지·켜는 법 한 줄 (C.508 점검C 8 — 공화 허무 블록, 블록 처형선 0) */
  let offToldAt = 0;
  const tellEvoOff = (uid: number) => {
    const b = s.tray.find((x) => x.uid === uid);
    if (!b || !evoSpecialOf(p, b.traitId) || evoSpecialUsable(s, b)) return;
    const note = evoOffNote(b);
    if (!note || Date.now() - offToldAt < 2500) return;
    offToldAt = Date.now();
    showToast({ eyebrow: `${blockName(b, labels, bf.id, p)} 꺼짐${evoSpecialOffReason(s, b) === 'line0' ? ' · 처형선 0%' : ''}`, title: note }, 0, 3200);
  };
  // 발도 충전 (GDD 12-4 천년혈전 대도, C.460): 지금 자세 블록을 누르는 순간 충전 시작, 떼면(어디서든) 쓰인다 — 엔진이 평타 시각을 넘겼는지 판정
  let drawPtr: number | null = null;
  const isDrawBlock = (b: Block | undefined): boolean => {
    const st = stanceOf(s);
    return !!b && !!st?.draw && !liberationActive(s) && kitBlockOf(p, b.traitId)?.id === st.block;
  };
  const endDraw = () => {
    if (drawPtr === null) return;
    drawPtr = null;
    if (s.kit?.draw) queue.push({ type: 'draw-release' });
  };
  tray.root.addEventListener('pointerdown', (e) => {
    if (down || drawPtr !== null || s.status !== 'playing' || halted() || combatHalted(s)) return;
    const cell = slotOf(e);
    const b = s.tray[cell];
    if (!b) return;
    tray.root.setPointerCapture(e.pointerId);
    if (isDrawBlock(b)) {
      drawPtr = e.pointerId;
      queue.push({ type: 'draw', cell });
      return;
    }
    down = { uid: b.uid, id: e.pointerId };
    drawTray();
  });
  tray.root.addEventListener('pointercancel', () => {
    endDraw();
    endPress();
  });
  tray.root.addEventListener('pointerup', (e) => {
    if (drawPtr !== null && e.pointerId === drawPtr) {
      endDraw();
      return;
    }
    if (!down || e.pointerId !== down.id) return;
    tellEvoOff(down.uid);
    const input = releaseUse(down.uid, slotOf(e), s.tray);
    if (input && s.status === 'playing' && !halted()) queue.push(input);
    endPress();
  });
  // 기기 ✓ (C.197, GDD 122장 3): 커서가 있는 칸의 블록을 누른 것과 같다 (클릭·숫자키와 같은 판정)
  tray.cells.forEach((c, i) => c.addEventListener('bha-press', () => {
    const blk = s.tray[i];
    if (!app.isConnected || stopped || !blk || s.status !== 'playing' || halted() || combatHalted(s)) return;
    const input = releaseUse(blk.uid, i, s.tray);
    if (input) queue.push(input);
  }));
  // PC 단축키 (GDD 18-5): 숫자 N = N번 칸 블록, R = 해방 (저장 필살기 Q 는 C.134 에 삭제). 클릭과 같은 판정(releaseUse)을 쓴다
  const offKeys = registerShortcutHandlers({
    ...Object.fromEntries(Array.from({ length: p.trayCapacity }, (_, i) => [`block.${i + 1}`, () => {
      const blk = s.tray[i];
      if (!app.isConnected || stopped || !blk || s.status !== 'playing' || halted()) return false;
      const input = releaseUse(blk.uid, i, s.tray);
      if (input) queue.push(input);
      return !!input;
    }])),
    liberate: () => {
      if (!app.isConnected || stopped || !canLiberate(s) || halted()) return false;
      queue.push({ type: 'liberate' });
      return true;
    },
    guard: () => pressAct('guard'),
    item: () => pressAct('item') || pickItem(),
    gear: () => pressAct('gear'),
  });
  void offKeys;
  // 키보드: 블록에 초점을 두고 Enter/Space = 사용 (PC 모드의 Space 는 일시정지 단축키라 Enter 만)
  tray.root.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && !(e.key === ' ' && !currentViewState().pc)) return;
    const uid = Number((e.target as HTMLElement).dataset.uid);
    const from = Number.isFinite(uid) ? indexOfUid(uid) : -1;
    if (from < 0 || s.status !== 'playing' || halted()) return;
    e.preventDefault();
    queue.push({ type: 'use', cell: from, uid });
  });

  // ── 끝: 결과 오버레이 (버튼을 누르면 다음 화면) ──
  let ended = false;
  const showResult = () => {
    const finish = () => {
      if (ended) return;
      ended = true;
      window.clearTimeout(autoResultTimer);
      releaseAutoLock();
      opts.onEnd(s);
    };
    const inner = el('div', s.status === 'won' ? 'bha-battle-ov bha-battle-ov--win' : 'bha-battle-ov bha-battle-ov--lose');
    const actions = el('div', 'bha-battle-ov__actions');
    if (s.status === 'won') {
      const canAbsorb = opts.absorb === true && absorbReasons(s).length > 0;
      // 버튼 글자는 상태가 아니라 행동으로 (GDD 100장 #42)
      const go = asBack(button({ label: canAbsorb ? `${faction.absorbActionName}하러 가기` : '계속', variant: 'primary', size: 'lg', icon: canAbsorb ? 'i-absorb' : undefined, onClick: finish })); // 뒤로 = 이 버튼 (GDD 14-4 결과 = [확인]류, C.666)
      go.append(icon('i-chevron-right'));
      actions.append(go);
      inner.append(
        ovMark('i-flag-win'),
        el('span', 'bha-battle-ov__eyebrow', `${Math.round(elapsedSeconds(s))}초`),
        el('h2', 'bha-battle-ov__title', '승리'),
        el('p', 'bha-battle-ov__sub', `${enemyName}을(를) 쓰러뜨렸습니다.`),
        ...(opts.winRewards?.length ? [(() => {
          const row = rewardGrid(opts.winRewards, { label: '얻은 것' });
          row.dataset.battle = 'win-rewards';
          return row;
        })()] : []),
        actions,
      );
    } else {
      const timeout = s.lossReason === 'timeout';
      const go = asBack(button({ label: '결과 보기', size: 'lg', onClick: finish })); // 뒤로 = 이 버튼 (C.666)
      go.append(icon('i-chevron-right'));
      actions.append(go);
      const failRun = timeout && !!opts.timeFail; // 무한 모험 시간 초과 = 모험 실패 (C.767)
      const sub = el('p', 'bha-battle-ov__sub', failRun ? '이번 모험 보상은 하나도 받지 못합니다. 체력은 그대로 돌아갑니다.' : timeout ? `남은 시간 안에 쓰러뜨리지 못했습니다. 적 체력 ${hpNumbers(s.enemy.hp, s.enemy.maxHp).now} / ${hpNumbers(s.enemy.hp, s.enemy.maxHp).max}` : s.lossReason === 'executed' ? '처형을 막지 못했습니다.' : '체력이 0이 되었습니다.'); // 처형 = 허무 적 (GDD 8-8 v6.160 ④, C.531)
      inner.append(
        ovMark(timeout ? 'i-timer' : 'i-broken', timeout ? 'var(--bha-warn)' : 'var(--bha-danger)'),
        el('span', 'bha-battle-ov__eyebrow', failRun ? '시간 초과 — 모험 실패' : timeout ? '시간 초과 패배' : s.lossReason === 'executed' ? '처형 패배' : '패배'),
        el('h2', 'bha-battle-ov__title', timeout ? '시간이 다 됐습니다' : labels.defeatState),
        sub,
        actions,
      );
    }
    showOverlay(inner);
    if (s.status === 'won') playCosmeticFx('win', inner.parentElement ?? inner); // 승리 연출 꾸밈 (GDD 25-11)
    actions.querySelector<HTMLElement>('button')?.focus();
    // 자동 진행 (C.732): 결과 창을 잠깐 보인 뒤 저절로 다음(흡수·정산) — [중지]를 누르면 타이머를 지우고 사람이 누른다
    if (autoOn) autoResultTimer = window.setTimeout(() => { if (autoOn) finish(); }, AUTO_RESULT_MS);
  };

  // ── 실시간 루프: 화면 프레임마다 쌓인 시간만큼 엔진 틱을 돌린다 (1x/2x) ──
  const tickMs = p.tickSeconds * 1000;
  // 테스트 모드(?test=1)에서만: 캡처 proof 스크립트가 상태(봉인·해방 게이지)를 만들 수 있게 전투 상태를 건넨다 (C.261). 평소에는 아무것도 없다
  if (isTestMode()) (window as unknown as { __bhaCombat?: unknown }).__bhaCombat = s;
  let acc = 0;
  execAcc = () => acc;
  let fxHalted = false;
  let last = performance.now();
  const frame = (now: number) => {
    if (!app.isConnected) stop(); // 화면을 떠난 전투는 루프도 멈춘다 (C.489 — 떠난 뒤에도 돌던 루프)
    if (stopped) return;
    const dt = Math.min(250, now - last);
    last = now;
    if (s.status === 'playing') {
      const frozen = halted() || scriptHold(); // 각본 전투가 기다리는 동안도 시간이 흐르지 않는다 (C.199)
      if (frozen !== fxHalted) attack.setPaused((fxHalted = frozen));
      // 각본이 막기·블록을 기다리면 틱 없이 그 입력만 받는다
      // 각본 행동 단계 (GDD 129-2 1): 카드 닫힘 → 약 0.5초 빈 화면 → 블록 모션·적 피해 (막기도 같은 순서)
      if (scriptHold() && !halted()) {
        if (queue.length || scriptPending) pumpScriptInput(now);
      }
      const resumed = scriptResumed > 0;
      if (resumed) scriptResumed--;
      if (resumed && !(halted() || scriptHold()) && fxHalted) attack.setPaused((fxHalted = false));
      // 각본 대기에서 풀린 두 프레임은 엔진 시간을 흘리지 않는다(새 연출이 다음 프레임부터 흐르므로, C.367). 단 강공격 빔이 날아가는 중(막기 안내 동안 같이 멈춰 있던 연출)이면
      // 그 연출은 풀린 프레임부터 바로 흐르므로 엔진도 멈추기 전 몫(acc)과 이번 프레임 시간을 그대로 이어 쓴다 — 빔이 닿는 프레임 = 판정 (GDD 245장 3)
      const keep = !resumed || heavyInFlight;
      const f = frameTicks(keep ? acc : 0, keep ? dt : 0, testSpeedMul(), tickMs, halted() || scriptHold()); // 1배 고정 (GDD 62장, C.118) × 테스트 모드 속도 배율 (GDD 38-4, 평소 1)
      acc = f.acc;
      for (let n = 0; n < f.ticks && s.status === 'playing' && !scriptHold(); n++) {
        const usedBefore = s.itemUsed;
        // 자동 진행 (C.731): 이 틱의 자동 입력을 사람 입력 뒤에 — 같은 엔진 입력이라 체인 보상·게이지가 똑같다
        const auto = opts.autoPilot && !halted() ? opts.autoPilot(s) : null;
        if (auto) queue.push(...(Array.isArray(auto) ? auto : [auto]));
        if (s.script) scriptStep(s, queue.splice(0, queue.length));
        else step(s, queue.splice(0, queue.length));
        // 소모품을 썼으면 보관 개수 −1 (GDD 108장 3번, 부르는 쪽이 세이브에 반영)
        if (!usedBefore && s.itemUsed) armedItem?.onUse();
      }
    }
    if (halted()) queue.length = 0;
    for (const ev of drainCombatEvents(s)) {
      const line = eventLine(ev, s, labels, bf.id);
      if (line) say(line);
      react(ev);
      if (ev.kind === 'boss-phase') {
        setText(phaseChip.lastElementChild as HTMLElement, phaseText());
        app.classList.add('is-boss-phase');
        playOnce(phaseChip, 'is-flash');
      }
      if (ev.kind === 'boss-element') {
        fillFoeElDot();
        playOnce(foeElDot, 'is-flash');
        showElementBand();
      }
      if (ev.kind === 'boss-summon') playOnce(minionChip, 'is-flash');
    }
    if (cues.length) {
      const c = strongestCue(cues);
      cues.length = 0;
      if (c) emitFeedback(c, fx);
    }
    drawHud();
    drawTray();
    drawExecRing();
    syncScript();
    if (s.status !== 'playing') {
      stop();
      opts.onDecided?.(s); // 결과 저장은 판정 순간 (C.510: [결과 보기] 전에 다시 켜서 패배를 무르는 구멍)
      scriptCard?.dismiss();
      scriptCard = null;
      if (scripted && s.status === 'won') {
        opts.tutorial?.onDone(); // 각본 전투를 끝냈으면 첫 전투 튜토리얼을 본 것으로 (GDD 123장 5)
        // 처치 연출 (GDD 129장 3): 슬로우 + 적이 사라진 뒤 결과 창 없이 바로 다음(흡수) 화면
        say({ role: 'cast', icon: 'i-flag-win', text: `${enemyName}을(를) 쓰러뜨렸습니다.` });
        const slow = BALANCE.provisional.tutorialScript.killSlowSeconds;
        for (const a of app.getAnimations({ subtree: true })) a.playbackRate = 0.3;
        app.classList.add('is-tutkill');
        app.style.setProperty('--bha-tutkill', `${slow}s`);
        foe.classList.add('is-vanish');
        endPress();
        window.setTimeout(() => opts.onEnd(s), slow * 1000 + 200);
        return;
      }
      if (s.status === 'lost') say({ role: 'cast', icon: 'i-broken', text: s.lossReason === 'timeout' ? '시간 제한을 넘겼습니다.' : s.lossReason === 'executed' ? '처형당했습니다.' : `${labels.defeatState}.` });
      endPress();
      if (opts.autoEnd) {
        // 테스트 모드 연속 전투 (C.457): 결과 창 없이 — 적이 사라진 뒤 바로 다음(적 설정 창)
        if (s.status === 'won') {
          app.classList.add('is-tutkill'); // 각본 처치와 같은 사라짐 (짧게)
          app.style.setProperty('--bha-tutkill', '0.6s');
          foe.classList.add('is-vanish');
        }
        window.setTimeout(() => opts.onEnd(s), 800);
        return;
      }
      if (tutorialOpen) tutorial?.close(); // 직접 해 보기 중에 끝나면 튜토리얼도 마무리
      window.setTimeout(showResult, 700);
      return;
    }
    requestAnimationFrame(frame);
  };

  drawHud();
  drawTray();
  say({ role: 'cast', icon: 'i-cast', text: `${enemyName} — 블록을 눌러 쓰고, 붙여 놓아 ${labels.chain}!` }); // 로그 첫 줄('조우!' 삭제, C.750)
  requestAnimationFrame(frame);

  // 조우 연출 (전투 시간은 멈춰 있다): 눌러서 넘기거나 잠시 뒤 사라진 다음 튜토리얼이 있으면 시작한다
  const encounter = el('div', `bha-battle-ov bha-battle-ov--encounter${opts.boss ? ' bha-battle-ov--boss' : ''}`);
  const stats = el('div', 'bha-battle-ov__stats');
  if (opts.boss) stats.append(tag('보스', 'elite'));
  else if (enemy.class === 'elite') stats.append(tag('강적', 'elite'));
  stats.append(elementChip());
  if (patternView) {
    const pc = el('span', 'bha-chip bha-chip--pattern');
    pc.append(icon(patternView.icon), patternView.label);
    stats.append(pc);
  }
  encounter.append(
    el('span', 'bha-battle-ov__eyebrow', opts.boss ? `${opts.boss.eyebrow} · ${opts.banner ?? ''}` : opts.banner ?? '전투 연습'),
    el('span', 'bha-battle-ov__line'),
    el('h2', 'bha-battle-ov__title', enemyName), // 옛 '이름 + 조우' 제목 삭제 (C.750, 사용자 2026-12-09) — 보스·일반 모두 이름만
    el('span', 'bha-battle-ov__line'),
    stats,
  );
  // 보스 속성이 바뀔 때 이름 띠 (GDD 35장): 보스 이름 + 새 속성 칩. 잠시 전투 시간이 멈춘다
  function showElementBand(): void {
    if (overlayOpen || overlayEl || s.status !== 'playing') return;
    const band = el('div', 'bha-battle-ov bha-battle-ov--encounter bha-battle-ov--boss');
    const row = el('div', 'bha-battle-ov__stats');
    row.append(tag('속성 변화', 'elite'), elementChip());
    band.append(el('span', 'bha-battle-ov__eyebrow', `페이즈 ${s.boss?.phase ?? 1}`), el('span', 'bha-battle-ov__line'), el('h2', 'bha-battle-ov__title', enemyName), el('span', 'bha-battle-ov__line'), row);
    overlayOpen = true;
    const ov = showOverlay(band);
    let done = false;
    let offBand = (): void => undefined;
    const close = () => {
      if (done) return;
      done = true;
      offBand();
      if (overlayEl === ov) hideOverlay();
      overlayOpen = false;
    };
    ov.addEventListener('pointerdown', close);
    offBand = registerLayer(ov, close); // 뒤로 = 띠 닫기 (C.666 — 옛: 등록 안 돼 뒤로가 안내 띠만 띄웠다)
    window.setTimeout(close, 1400);
  }

  overlayOpen = true;
  const encounterOverlay = showOverlay(encounter);
  let encounterDone = false;
  // 뒤로(◀·Esc·폰 뒤로) = 조우 연출 넘기기 — 누름과 같다 (C.666, GDD 14-4 '연출 = 넘기기'. 옛: 등록 안 돼 뒤로가 안내 띠만 띄웠다)
  const offEncounter = registerLayer(encounterOverlay, () => endEncounter());
  const endEncounter = () => {
    if (encounterDone) return;
    encounterDone = true;
    offEncounter();
    hideOverlay();
    overlayOpen = false;
    if (scripted) {
      scriptReady = true;
      syncScript();
    } else if (opts.tutorial) startTutorial(true);
  };
  encounterOverlay.addEventListener('pointerdown', endEncounter);
  window.setTimeout(endEncounter, opts.boss ? 2600 : 1500); // 보스 이름 띠는 조금 더 오래

  // ── 자동 진행 잠금 (GDD 6-17 자동, C.732) ──
  // 전투 화면 전체를 덮는 투명 덮개(누름을 삼킨다) + 스킬창 위 '자동 진행 중' [중지]. 스킬창·머리 버튼·내 쪽(해방 버튼)은 inert + 흐림.
  // 기기 버튼(▲▼✓◀)·PC 단축키는 맨 위 레이어(이 덮개) 안에서만 움직이므로 [중지] 하나만 고를 수 있고, 뒤로(◀)는 아무것도 안 한다
  if (opts.autoRun) {
    const onStop = opts.autoRun.onStop;
    const lock = el('div', 'bha-battle-autolock');
    lock.dataset.autoRun = 'battle';
    // C.864 (사용자 2026-12-14 "걸을때랑 전투때 자동 진행중 창을 바꾸지 말고, 그냥 걸을 때 보여주는 자동 진행중 그거 그대로"): 걷기와 같은 창(autoRunVeil) — 어두운 막 + 가운데 창
    const blocksOf = opts.autoRun.blocks ?? (() => true);
    const veil = autoRunVeil({
      blocks: blocksOf,
      onBlocks: (on) => opts.autoRun?.onBlocks?.(on),
      onStop: () => {
        if (!autoOn) return;
        releaseAutoLock();
        window.clearTimeout(autoResultTimer);
        onStop();
        overlayEl?.querySelector<HTMLElement>('.bha-battle-ov__actions button')?.focus(); // 결과 창이 떠 있으면 사람이 누른다
      },
    });
    const stopBtn = veil.stopBtn;
    stopBtn.dataset.devStart = 'auto-run';
    lock.append(veil.root);
    const locked: HTMLElement[] = [controls, bar, units];
    for (const n of locked) n.inert = true;
    app.classList.add('is-autorun');
    app.append(lock);
    const offLock = registerLayer(lock, () => {}); // 뒤로 = 아무것도 안 함 (잠금은 [중지]로만 푼다)
    releaseAutoLock = () => {
      releaseAutoLock = () => undefined;
      autoOn = false;
      offLock();
      lock.remove();
      app.classList.remove('is-autorun');
      for (const n of locked) n.inert = false;
    };
  }
}
