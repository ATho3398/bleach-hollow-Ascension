// 세이브 읽기 전체 과정 migrateSave — 형식 변환 뒤 보정, 거절 사유

import { syncDetachPlus } from '../engine/traitShop';
import { BALANCE } from '../config/balance';
import { newBuild } from '../engine/absorb';
import { newNest } from '../engine/nest';
import { newEvolution } from '../engine/evolution';
import { tryGetForm } from '../data/evolution';
import { migrateBuild, migrateEvolution } from '../saveLegacy';
import { emptyLegacyMatches, emptySlotLog, type RunLog } from '../engine/runLog';
import { newRankState } from '../engine/rank';
import { TRANSCENDENTS, tryGetTranscendent } from '../data/transcendents';
import { newHelpState, sanitizeHelpState } from '../engine/tutorial';
import { encodeSave, parseSaveText } from '../saveCodec';
import { DEFAULT_GROUND_ID } from '../data/grounds';
import { parseGender } from '../engine/gender';
import { parseName } from '../engine/playerName';
import { canWear, getSkin } from '../data/skins';
import { newRebirthState } from '../engine/rebirth';
import { newTrainingState } from '../engine/training';
import { sanitizeDexSort } from '../engine/dexSort';
import { sanitizeEnemyDex } from '../engine/enemyDex';
import { newTickets } from '../engine/specialDungeon';
import { FREE_COSMETICS, skinItemId, type WearCategory } from '../data/shop';
import { LEGACY_MIGRATION_FLOOR, SAVE_FORMAT_VERSION, SAVE_KEY, saveFormatGate } from './version';
import { ownsTraitBlock, tidySlots, type BuildState } from '../engine/absorb';
import type { SaveData, StrandedTrack, TrackData, WearState } from './types';
import { isRec } from './util';
import { earliestStamp, freeCosmeticIds, newHogyokuState, newSharedState, sanitizeBossDex, sanitizeMachine, sanitizeShared } from './account';
import { allTracks, forEachTrack, sanitizeDifficulty, trackIdOf, trackRulesOf } from './tracks';
import { newTileStock } from './create';
import { checkUnlocks, syncPetSlots } from './unlocks';
import { sanitizeIdlePending } from './idle';
import { hasBlankBlock } from './blankBlock';
import { syncTrackFormMain } from './kit';
import { checkTrackOpen } from './hogyoku';
import { checkTitles } from './records';
import { isTrackShape, repairBuild, repairCore, repairRunLog, refundArtlessSkins, sanitizeHogyoku, sanitizeIdentities, sanitizeSlotSettings, sanitizeTrackFields, sanitizeTranscendentDex, sanitizeTranscendentId, trackShapeProblem } from './sanitize';
import { migrateFormLooks, migrateSpecialVasto, migrateTierLooks } from './migrateLooks';
import { runSaveMigrations } from './migrations';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

/** 마지막 migrateSave 가 형식 문턱 뒤(변환 단계·값 검사)에서 null 을 돌려준 까닭 (saveRejectReason 이 읽는다, C.522 점검D TOP 7) */
let migrateRejectDetail: string | null = null;

/** 이전 형식 세이브를 현재 형식으로 올린다. 알 수 없는 데이터는 null */
export function migrateSave(raw: unknown, min: number = saveFormatGate.min): SaveData | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as { meta?: { format?: number }; factionId?: unknown; runLog?: RunLog };
  if (typeof r.factionId !== 'string' || !r.runLog || typeof r.meta?.format !== 'number') return null;
  const save = r as SaveData;
  if (save.meta.format > SAVE_FORMAT_VERSION) return null;
  // 형식 번호가 정수가 아니면(NaN 등) 어느 단계도 타지 않고 다음 저장 때 null 로 써져 세이브를 잃는다 → 읽지 않는다 (C.70)
  if (!Number.isInteger(save.meta.format) || save.meta.format < 1) return null;
  if (save.meta.format < min) return null; // 문턱보다 옛 세이브는 열지 않는다 (GDD 61장)
  repairRunLog(save.runLog);
  if (save.meta.format < 2) {
    // 형식 1 → 2: BattleRecord 에 enemyId, factionId, seed, riskGained, absorbGained, lossReason 추가
    save.runLog.battles = save.runLog.battles.map((b) => ({
      ...b,
      enemyId: b.enemyId ?? 'unknown',
      factionId: b.factionId ?? save.factionId,
      seed: b.seed ?? 0,
      riskGained: b.riskGained ?? 0,
      absorbGained: b.absorbGained ?? 0,
      lossReason: b.lossReason ?? null,
    }));
    save.meta.format = 2;
  }
  if (save.meta.format < 3) {
    // 형식 2 → 3: 둥지 상태·타일 보유 추가, RunRecord 에 endReason/seed/factionId 추가
    save.nest = newNest(Date.now());
    save.tiles = newTileStock();
    save.runLog.runs = (save.runLog.runs ?? []).map((r) => ({
      ...r,
      endReason: r.endReason ?? (r.outcome === 'returned' ? 'returned' : 'battle-lost'),
      seed: r.seed ?? 0,
      factionId: r.factionId ?? save.factionId,
    }));
    save.meta.format = 3;
  }
  if (save.meta.format < 4) {
    // 형식 3 → 4 (P3): 둥지에 리스크 게이지·안정 수치, 흡수 빌드 추가, AbsorbRecord·RunRecord 필드 추가
    save.nest = { ...save.nest, risk: save.nest.risk ?? 0 }; // 옛 안정 수치는 형식 72(C.391)에서 지운다
    save.build = save.build ?? newBuild();
    save.runLog.absorbs = (save.runLog.absorbs ?? []).map((a) => ({ ...a, traitId: a.traitId ?? null, lap: a.lap ?? 0 }));
    save.runLog.runs = save.runLog.runs.map((r) => ({
      ...r,
      gainedTraits: r.gainedTraits ?? [],
      lostTraits: r.lostTraits ?? [],
      riskPeak: r.riskPeak ?? 0,
      breakthrough: r.breakthrough ?? false,
    }));
    save.meta.format = 4;
  }
  if (save.meta.format < 5) {
    // 형식 4 → 5 (C.6 전투 v2): BattleRecord 에 전투 시간·블록 사용·체인3·막기·공허·필살·마무리 일격·흡수 조건 필드 추가.
    // 매치3 시절 기록은 그 값이 없으므로 0/빈 값으로 채운다 (기존 필드는 그대로)
    save.runLog.battles = save.runLog.battles.map((b) => ({
      ...b,
      matchesByRole: { ...emptyLegacyMatches(), ...(b.matchesByRole ?? {}) },
      durationSeconds: b.durationSeconds ?? 0,
      blocksByTrait: b.blocksByTrait ?? {},
      blocksByChain: b.blocksByChain ?? [0, 0, 0],
      chain3Count: b.chain3Count ?? 0,
      guardSuccesses: b.guardSuccesses ?? 0,
      voidUsed: b.voidUsed ?? 0,
      specialUsed: b.specialUsed ?? false,
      finisherKind: b.finisherKind ?? null,
      finisherTraitId: b.finisherTraitId ?? null,
      finisherLineageId: b.finisherLineageId ?? null,
      absorbable: b.absorbable ?? false,
    }));
    save.meta.format = 5;
  }
  if (save.meta.format < 6) {
    // 형식 5 → 6 (C.9 조합 진화): 진화 상태 추가(1단계), RunLog.tiers.evolutions 추가. (옛 계통 누적 옮기기는 형식 14 에서 버리므로 생략)
    save.evolution = newEvolution();
    save.runLog.tiers = { ...save.runLog.tiers, evolutions: save.runLog.tiers?.evolutions ?? [] };
    save.meta.format = 6;
  }
  if (save.meta.format < 7) {
    // 형식 6 → 7 (C.11 단계별 진화체 테이블): 현재 단계만 유지 (진화 경로는 형식 14 가 옛 진화체 id 를 읽어 새 트리로 만든다)
    save.evolution = save.evolution ?? newEvolution();
    save.formDex = [];
    save.meta.format = 7;
  }
  if (save.meta.format < 8) {
    // 형식 7 → 8 (C.14 칭호 도감): 해금 목록 추가. 지금까지의 런 로그로 충족된 칭호는 로드 때 평가되어 해금된다
    save.titles = [];
    save.meta.format = 8;
  }
  save.titles = save.titles ?? [];
  if (save.meta.format < 9) {
    // 형식 8 → 9 (C.13 원정 중간 저장): 원정 중 저장 영역 추가. 이전 세이브는 중간 저장이 없다
    save.activeExpedition = null;
    save.meta.format = 9;
  }
  if (save.meta.format < 10) {
    // 형식 9 → 10 (C.17 저장형 필살기): BattleRecord 에 저장 필살 사용 횟수·충전 낭비 추가 (옛 기록은 0)
    save.runLog.battles = save.runLog.battles.map((b) => ({ ...b, storedUsed: b.storedUsed ?? 0, storedWasted: b.storedWasted ?? 0 }));
    save.meta.format = 10;
  }
  if (save.meta.format < 11) {
    // 형식 10 → 11 (C.19 튜토리얼): 도움말 플래그 추가. 이전 세이브는 '이미 봄'으로 두지 않고 한 번 보여 준다
    save.help = newHelpState();
    save.meta.format = 11;
  }
  if (save.meta.format < 12) {
    // 형식 11 → 12 (C.34 체인 계열 개편): BattleRecord 에 계열별 체인·콤보 횟수 추가 (옛 기록은 빈 객체/0).
    // 장착 특성은 id 만 저장하고 계열은 데이터(특성 family)에서 읽으므로 빌드·슬롯은 그대로 열린다
    save.runLog.battles = save.runLog.battles.map((b) => ({ ...b, chainsByFamily: b.chainsByFamily ?? {}, combosTriggered: b.combosTriggered ?? 0, comboBlocksUsed: b.comboBlocksUsed ?? 0 }));
    save.meta.format = 12;
  }
  if (save.meta.format < 13) {
    // 형식 12 → 13 (C.46 이어하기): 마지막 화면 키 추가. 원정 중간 저장이 있으면 원정, 없으면 방
    save.lastScreen = save.activeExpedition != null ? 'expedition' : 'room';
    save.meta.format = 13;
  }
  if (save.meta.format < 14) {
    // 형식 13 → 14 (C.47 속성·능력치·진화 간략화, GDD 20장): 옛 특성 id → 속성 특성, 진화 경로 → 새 트리의 대응 형태(단계 유지), 계통 누적은 버림, 걸음 0부터.
    // 도감은 새 경로로 다시 채운다. 원정 중간 저장은 옛 전투·빌드 구조라 이어할 수 없어 비운다(빌드는 원정 출발 전 세이브 값이 남아 있다).
    // 런 로그 옛 기록은 그대로 두고 새 필드(흡수 속성·마무리 속성)는 null 로 채운다
    save.build = migrateBuild(save.build, save.build?.slots?.length ?? BALANCE.absorb.slotCount);
    save.evolution = migrateEvolution(save.evolution, save.build, save.factionId, save.runLog.runs?.length ?? 0);
    save.formDex = [...save.evolution.formHistory];
    save.activeExpedition = null;
    if (save.lastScreen === 'expedition') save.lastScreen = 'room';
    save.runLog.absorbs = (save.runLog.absorbs ?? []).map((a) => ({ ...a, element: a.element ?? null }));
    save.runLog.battles = save.runLog.battles.map((b) => ({ ...b, finisherElement: b.finisherElement ?? null }));
    save.meta.format = 14;
  }
  if (save.meta.format < 15) {
    // 형식 14 → 15 (C.49 등급전, GDD 21장·22-3): 등급전 상태(무번호에서 시작, 등급 이력 없음)·슬롯 공유 자원(영혼 결정 0부터)·등급전 기록 추가.
    // 지난 강적 처치로 영혼 결정을 소급하지 않는다(연습 전투 기록과 섞여 있어 원정 처치만 가려낼 수 없다)
    save.rank = newRankState();
    save.shared = newSharedState();
    save.runLog.rankBattles = [];
    save.meta.format = 15;
  }
  if (save.meta.format < 16) {
    // 형식 15 → 16 (C.52, GDD 23장): 먹이 개수제(시작 지급량 간식 5·보통 3으로 채움)·거래 재화(지금 골드) 0·튜토리얼 보상 기록(빈 기록 —
    // 이미 이룬 목표는 처음 저장할 때 claimTutorialGoals 가 한꺼번에 지급한다)
    save.shared = { ...newSharedState(), soulCrystals: save.shared?.soulCrystals ?? 0 };
    save.meta.format = 16;
  }
  if (save.meta.format < 17) {
    // 형식 16 → 17 (C.53, GDD 24장·25-1): 꾸밈 재화 영옥 0·마지막 접속 시각(옛 둥지 방치 시각으로, 미래 값이면 지금)·도감 보상 기록(빈 기록 — 이미 닿은 이정표는 처음 저장 때
    // claimDexRewards 가 한꺼번에 지급)·원정 기록의 사냥터(옛 기록은 기본 사냥터)
    const t = save.nest?.lastTickMs;
    save.lastSeenAt = typeof t === 'number' && Number.isFinite(t) && t >= 0 ? Math.min(t, Date.now()) : Date.now();
    save.shared = { ...(save.shared ?? newSharedState()), jade: 0, dexRewards: [] };
    save.runLog.runs = (save.runLog.runs ?? []).map((r) => ({ ...r, groundId: r.groundId ?? DEFAULT_GROUND_ID }));
    save.meta.format = 17;
  }
  if (save.meta.format < 18) {
    // 형식 17 → 18 (C.54, GDD 22-5): 해방 수련 상태(수련치 0·수련권 0·미완료), 수련 기록(빈 목록), 전투 기록의 해방 사용(옛 기록은 안 씀)
    save.training = newTrainingState();
    save.runLog.trainings = [];
    save.runLog.battles = save.runLog.battles.map((b) => ({ ...b, liberationUsed: b.liberationUsed ?? false, liberationAt: b.liberationAt ?? null }));
    save.meta.format = 18;
  }
  if (save.meta.format < 19) {
    // 형식 18 → 19 (C.55, GDD 26-5): 입고 있는 스킨 (옛 세이브는 진화체 그림 그대로)
    save.skin = null;
    save.meta.format = 19;
  }
  if (save.meta.format < 20) {
    // 형식 19 → 20 (C.56, GDD 22-7): 환생 상태(0회·계승 없음)·환생 기록(빈 목록). 진화 상태의 계승 노력치는 없음(0)
    save.rebirth = newRebirthState();
    save.runLog.rebirths = [];
    save.meta.format = 20;
  }
  if (save.meta.format < 21) {
    // 형식 20 → 21 (C.57, GDD 25-5 타일 변수): 원정 기록에 발동한 시너지·바퀴 변이·이벤트 선택·드래프트·골드(옛 기록은 빈 목록·0).
    // 상위 타일은 보유 수량(tiles.collection)에 id 로 들어가므로 따로 옮길 것이 없다. 원정 중간 저장은 형식 5 가 아니면 이어하지 않는다(readActiveExpedition)
    save.runLog.runs = (save.runLog.runs ?? []).map((r) => ({ ...r, synergies: r.synergies ?? [], mutations: r.mutations ?? [], events: r.events ?? [], drafts: r.drafts ?? [], gold: r.gold ?? 0 }));
    save.meta.format = 21;
  }
  if (save.meta.format < 22) {
    // 형식 21 → 22 (C.58, GDD 25-3·25-4): 보스 도감(빈 도감)·보스전·스토리 화 기록(빈 목록). 원정 중간 저장은 형식 6 이 아니면 이어하지 않는다 (옛 스토리 진행 칸은 C.734 에 삭제)
    save.bossDex = {};
    save.runLog.bossBattles = [];
    save.runLog.storyRuns = [];
    save.meta.format = 22;
  }
  if (save.meta.format < 23) {
    // 형식 22 → 23 (C.59, GDD 22-3 투트랙·붕옥): 지금 세이브 = 트랙 1개(위 평평한 필드 그대로 — 데이터 손실 없음), 쉬는 트랙 없음, 붕옥 처음 상태,
    // 초월자 도감·합체 기록 빈 값. 이미 5단계에 닿은 세이브는 로드 때 checkTrackOpen 이 다른 종족 트랙을 연다
    save.otherTracks = [];
    save.trackNotice = null;
    save.hogyoku = newHogyokuState();
    save.transcendentDex = [];
    save.slotLog = emptySlotLog();
    save.meta.format = 23;
  }
  if (save.meta.format < 24) {
    // 형식 23 → 24 (C.60, GDD 25-9 상점): 꾸밈 착용 없음·상점 구매 기록 빈 목록(트랙마다), 다시 뽑기권 0·덱 칸 +0·보유 꾸밈 —
    // 지금 스킨을 입고 있는 트랙이 있으면 그 스킨을 보유로 넣는다(입은 옷을 벗기지 않는다). 튜토리얼 목표 영옥 +1 은 이미 받은 목표만큼 소급
    const owned: string[] = [];
    let claimed = 0;
    forEachTrack(save, (t) => {
      t.wear = {};
      if (isRec(t.runLog)) t.runLog.shopPurchases = [];
      if (typeof t.skin === 'string' && canWear(t.factionId, t.skin) && !owned.includes(skinItemId(t.skin))) owned.push(skinItemId(t.skin));
    });
    const tut = save.shared?.tutorials;
    if (tut && typeof tut === 'object') for (const list of Object.values(tut)) if (Array.isArray(list)) claimed += list.length;
    save.shared = { ...(save.shared ?? newSharedState()), deckSlots: 0, cosmetics: owned };
    save.shared.jade = (typeof save.shared.jade === 'number' ? save.shared.jade : 0) + claimed * BALANCE.shop.tutorialJade;
    save.meta.format = 24;
  }
  if (save.meta.format < 25) {
    // 형식 24 → 25 (C.62, GDD 27장 다마고치 모드 뒷면): 기기 기록 — 처음 시작한 날은 기록에 남은 가장 이른 시각(없으면 지금), 논 시간은 0부터
    if (!isRec(save.machine)) save.machine = { createdAt: earliestStamp(save) ?? Date.now(), playMs: 0 };
    save.meta.format = 25;
  }
  if (save.meta.format < 26) {
    // 형식 25 → 26 (C.64, GDD 29장 기본 키링): 기본 꾸밈(영옥 구슬)을 보유로 주고, 같은 분류를 입은 것이 없는 트랙은 한 번 입힌다(그 뒤 해제는 그대로 둔다)
    save.shared = { ...(save.shared ?? newSharedState()), cosmetics: [...new Set([...freeCosmeticIds(), ...(Array.isArray(save.shared?.cosmetics) ? save.shared.cosmetics : [])])] };
    forEachTrack(save, (t) => {
      const w: WearState = isRec(t.wear) ? t.wear : {};
      for (const c of FREE_COSMETICS) if (w[c.category as WearCategory] === undefined) w[c.category as WearCategory] = c.id;
      t.wear = w;
    });
    save.meta.format = 26;
  }
  if (save.meta.format < 27) {
    // 형식 26 → 27 (C.65, GDD 30장 기본 기기 디자인 사신대행증): 기본 제공 기기 디자인을 보유로 주고, 기기 디자인을 입은 것이 없는 트랙(쉬는 트랙 포함)은 한 번 입힌다.
    // 키링은 형식 26 에서 이미 한 번 입혔으므로 건드리지 않는다(해제한 것을 다시 입히지 않음). 이 뒤 [기본형]으로 바꾸면 그대로 둔다
    const defaults = FREE_COSMETICS.filter((c) => c.category === 'device');
    save.shared = { ...(save.shared ?? newSharedState()), cosmetics: [...new Set([...freeCosmeticIds(), ...(Array.isArray(save.shared?.cosmetics) ? save.shared.cosmetics : [])])] };
    forEachTrack(save, (t) => {
      const w: WearState = isRec(t.wear) ? t.wear : {};
      for (const c of defaults) if (w[c.category as WearCategory] === undefined) w[c.category as WearCategory] = c.id;
      t.wear = w;
    });
    save.meta.format = 27;
  }
  if (save.meta.format < 28) {
    // 형식 27 → 28 (C.72, GDD 24-5 저장 압축): 세이브 구조는 그대로. 저장할 때 긴 런 로그 목록을 덩어리로 압축하고(saveCodec), 읽을 때 풀어서 여기로 온다.
    // 옛 비압축 세이브는 그대로 열리고 다음 저장부터 압축된다
    save.meta.format = 28;
  }
  if (save.meta.format < 29) {
    // 형식 28 → 29 (C.75, GDD 32-1 8번 원정 난이도): 트랙마다 difficulty — 연 ★ = 최고 도달 단계(지금 단계·진화 기록·환생), 마지막 선택 = 권장 ★.
    // 옛 원정 기록의 difficulty 는 채우지 않는다(그때는 적이 내 단계 기준이었다). 원정 중간 저장은 형식 7 이 아니면 이어하지 않는다
    forEachTrack(save, (t) => { t.difficulty = sanitizeDifficulty({ ...t, difficulty: undefined }); });
    save.meta.format = 29;
  }
  if (save.meta.format < 30) {
    // 형식 29 → 30 (C.85, GDD 36장 9번 도전의 탑): 트랙마다 tower { best: 0 }, 런 로그 towerBattles 빈 목록(repairRunLog 가 채운다)
    forEachTrack(save, (t) => { t.tower = { best: 0, tickets: newTickets() }; });
    save.meta.format = 30;
  }
  if (save.meta.format < 31) {
    // 형식 30 → 31 (UI담당자A, 기본 제공 기기 디자인 11번대 추가): 새 기본 제공 꾸밈을 보유로 더한다. 착용은 건드리지 않는다(입던 기기 그대로)
    save.shared = { ...(save.shared ?? newSharedState()), cosmetics: [...new Set([...freeCosmeticIds(), ...(Array.isArray(save.shared?.cosmetics) ? save.shared.cosmetics : [])])] };
    save.meta.format = 31;
  }
  if (save.meta.format < 32) {
    // 형식 31 → 32 (C.106, GDD 49-7 ②·49-8): 4단계 일반 특수 속성 진화체(t4:blood·poison·kyo)가 없어져 같은 속성 히든 특수형(h4:special:*)으로 옮긴다.
    // 진화 상태·진화 기록·환생/등급전/탑 기록·진화체 도감. 특별 태그 tag-1 의 사신 몫(은밀기동대장)은 사신 전용 태그 tag-1-shinigami 로
    migrateSpecialVasto(save);
    save.meta.format = 32;
  }
  if (save.meta.format < 33) {
    // 형식 32 → 33 (C.109, GDD 53): 진화 상태에 단계 외형 `look` 이 생겼다. 지금 그 단계에 있는 트랙(아쥬커스)은 지금 노력치 순위로 정해 준다(진화 순간 값은 남아 있지 않다)
    migrateTierLooks(save);
    save.meta.format = 33;
  }
  if (save.meta.format < 34) {
    // 형식 33 → 34 (C.108, GDD 52): 진화 상태 `bias`(시작 외형 스탯 편향, 새 세이브만)·흡수 기록 `mode`(흡수 갈래)가 생겼다. 옛 세이브는 편향 없음·옛 흡수 기록은 둘 다 흡수로 본다 — 값을 채우지 않는다
    save.meta.format = 34;
  }
  if (save.meta.format < 35) {
    // 형식 34 → 35 (C.110, GDD 54): 진화체 외형 표(formLooks)가 생겼다. 이미 아란칼(5단계)인 트랙은 지금 진화체로 외형을 채운다(같은 분류에 칸이 둘이면 그 단계 시드로 하나 고정)
    migrateFormLooks(save);
    save.meta.format = 35;
  }
  if (save.meta.format < 36) {
    // 형식 35 → 36 (C.112, GDD 56 4번): 기본 기기는 [기본형]이다. 옛 기본값(사신대행증)이 자꾸 입혀져 있던 트랙은 벗긴다(다른 디자인을 고른 것은 그대로)
    forEachTrack(save, (t) => {
      if (isRec(t.wear) && t.wear.device === 'device-badge') delete t.wear.device;
    });
    save.meta.format = 36;
  }
  // 형식 37~54 (C.120~C.195) 는 마이그레이션을 만들지 않았다 (GDD 61장): 게임은 54 미만을 위 문턱에서 이미 거절한다.
  // 테스트가 옛 마이그레이션 코드를 시험하려고 문턱을 내렸을 때만 끝까지 올라간 옛 세이브를 54 로 찍는다(그사이 새 필드는 아래 보정의 기본값)
  if (min < LEGACY_MIGRATION_FLOOR && save.meta.format < LEGACY_MIGRATION_FLOOR) save.meta.format = LEGACY_MIGRATION_FLOOR;
  // 형식 54 부터는 한 단계씩 (GDD 123장 6, C.198)
  if (!runSaveMigrations(save)) {
    migrateRejectDetail = `형식 ${save.meta.format} → ${save.meta.format + 1} 변환 단계가 없습니다`;
    return null;
  }
  if (!repairCore(save)) {
    migrateRejectDetail = `값 검사 실패: ${trackShapeProblem(save) ?? '트랙 구조'}`;
    return null;
  }
  syncTrackFormMain(save); // 1번 칸 메인 블록 (C.798) — 깨진 값·테스트 편집도 여기서 맞춘다
  // 트랙 = 캐릭터 최대 twoTrack.maxTracks + 초월자 최대 초월자 종 수 (GDD 12-4 v6.028). 모르는 초월자 id 는 캐릭터 트랙으로 읽힌다(겹치면 버림)
  save.transcendentId = sanitizeTranscendentId(save.transcendentId);
  const activeId = trackIdOf(save);
  // 쉬는 트랙도 거르기 전에 지금 트랙처럼 고친다. 그래도 못 읽는 트랙은 버리지 않고 stranded 에 원문 그대로 둔다 — 다음에 열 때 다시 읽어 본다
  const tracksIn: TrackData[] = [];
  const stranded: StrandedTrack[] = [];
  const takeTrack = (t: unknown): t is TrackData => {
    if (!isRec(t)) return false;
    const tid = t.transcendentId;
    if (typeof tid === 'string' && !tryGetTranscendent(tid)) return false; // 이 앱이 모르는 초월자
    if (isRec(t.build) && Array.isArray(t.build.owned) && Array.isArray(t.build.slots)) {
      const b = t.build as unknown as BuildState;
      repairBuild(b);
      b.slots = b.slots.map((id) => (id === null || id === b.main || ownsTraitBlock(b, id) ? id : null));
      tidySlots(b);
    }
    return isTrackShape(t);
  };
  for (const t of Array.isArray(save.otherTracks) ? (save.otherTracks as unknown[]) : []) {
    if (takeTrack(t)) tracksIn.push(t);
    else if (isRec(t)) stranded.push({ format: SAVE_FORMAT_VERSION, track: t });
  }
  for (const x of Array.isArray(save.stranded) ? (save.stranded as unknown[]) : []) {
    if (!isRec(x) || !isRec(x.track)) continue;
    const t: unknown = x.track;
    const fits = x.format === SAVE_FORMAT_VERSION && takeTrack(t) && trackIdOf(t) !== activeId && !tracksIn.some((y) => trackIdOf(y) === trackIdOf(t));
    if (fits) tracksIn.push(t as TrackData);
    else stranded.push(x as unknown as StrandedTrack);
  }
  if (stranded.length > 0) save.stranded = stranded;
  else delete save.stranded;
  for (const t of tracksIn) t.transcendentId = sanitizeTranscendentId(t.transcendentId);
  const uniq = tracksIn.filter((t, i, a) => trackIdOf(t) !== activeId && a.findIndex((x) => trackIdOf(x) === trackIdOf(t)) === i);
  const charRoom = BALANCE.provisional.twoTrack.maxTracks - (trackRulesOf(save).fusion ? 1 : 0);
  const trRoom = TRANSCENDENTS.length - (trackRulesOf(save).fusion ? 0 : 1);
  save.otherTracks = [...uniq.filter((t) => trackRulesOf(t).fusion).slice(0, charRoom), ...uniq.filter((t) => !trackRulesOf(t).fusion).slice(0, trRoom)];
  for (const t of save.otherTracks) if (typeof t.parkedAt !== 'number' || !Number.isFinite(t.parkedAt)) t.parkedAt = Date.now();
  save.trackNotice = typeof save.trackNotice === 'string' && allTracks(save).some((t) => trackIdOf(t) === save.trackNotice) ? save.trackNotice : null;
  save.hogyoku = sanitizeHogyoku(save.hogyoku);
  save.transcendentDex = sanitizeTranscendentDex(save.transcendentDex);
  save.slotLog = {
    fusions: Array.isArray(save.slotLog?.fusions) ? save.slotLog.fusions : [], trackOpens: Array.isArray(save.slotLog?.trackOpens) ? save.slotLog.trackOpens : [], identities: sanitizeIdentities(save.slotLog?.identities),
    hogyokuDev: Array.isArray(save.slotLog?.hogyokuDev) ? save.slotLog.hogyokuDev : [], hogyokuMaterials: Array.isArray(save.slotLog?.hogyokuMaterials) ? save.slotLog.hogyokuMaterials : [],
  };
  save.shared = sanitizeShared(save.shared);
  if (!hasBlankBlock(save)) forEachTrack(save, (t) => { delete t.build.blank; }); // 안 가진 빈 블록은 못 낀다
  // 처음 시작한 날이 멀쩡하면 런 로그 전체를 훑는 earliestStamp 를 건너뛴다 (C.72: 1000판 세이브 로드가 CPU 4배 감속에서 수백 ms 걸렸다)
  const mc = (isRec(save.machine) ? save.machine.createdAt : undefined) as unknown;
  save.machine = sanitizeMachine(save.machine, typeof mc === 'number' && Number.isFinite(mc) && mc >= 0 ? mc : earliestStamp(save) ?? Date.now());
  refundArtlessSkins(save);
  // 없앤 외형(종족 설정 skinColors.replaces, C.884)을 입고 있었으면 그 색 카드의 첫 색(보라)으로 — 환급 없음, 형식 변화 없음
  forEachTrack(save, (t) => {
    const to = typeof t.skin === 'string' ? getSkin(t.skin)?.replacedBy : undefined;
    if (!to) return;
    t.skin = to;
    if (!save.shared.cosmetics.includes(skinItemId(to))) save.shared.cosmetics.push(skinItemId(to));
  });
  forEachTrack(save, (t) => sanitizeTrackFields(t, save.shared.cosmetics));
  // 시작 외형 스탯 편향 삭제 (GDD 78, C.132): C.108~C.131 세이브의 진화 상태 bias 는 형식 그대로 두고 불러올 때 버린다
  forEachTrack(save, (t) => { delete (t.evolution as { bias?: unknown }).bias; });
  // 끼운 탈착 특성은 보유한 것만 (GDD 150장 3)
  forEachTrack(save, (t) => {
    const ab = t.evolution.abilities;
    if (!ab?.detached) return;
    ab.detached = ab.detached.filter((id) => save.shared.traits[id] !== undefined);
    if (ab.detached.length === 0) delete ab.detached;
    syncDetachPlus(ab, save.shared.traits);
  });
  delete (save as unknown as Record<string, unknown>).story; // 옛 스토리 진행 (C.734 삭제 — 형식 125 변환이 지운다, 혹시 남았으면)
  save.bossDex = sanitizeBossDex(save.bossDex);
  save.enemyDex = sanitizeEnemyDex(save.enemyDex);
  save.dexSort = sanitizeDexSort(save.dexSort);
  if (typeof save.lastSeenAt !== 'number' || !Number.isFinite(save.lastSeenAt)) save.lastSeenAt = Date.now();
  save.idlePending = sanitizeIdlePending(save.idlePending);
  save.idleGearHeld = typeof save.idleGearHeld === 'number' && Number.isFinite(save.idleGearHeld) && save.idleGearHeld > 0 ? Math.floor(save.idleGearHeld) : 0;
  save.formDex = (save.formDex ?? []).filter((id) => tryGetForm(id) !== undefined);
  save.help = sanitizeHelpState(save.help);
  // 해금 (GDD 241-0): 타일을 이미 받은 슬롯은 타일이 열린 것, 그리고 조건을 이미 채운 기능은 여기서 연다(안내 카드 대기)
  if (save.tiles.unlocked && save.shared.unlocks.tiles === undefined) save.shared.unlocks.tiles = 0;
  checkUnlocks(save);
  save.settings = sanitizeSlotSettings(save.settings);
  save.gender = parseGender(save.gender);
  save.name = parseName(save.name);
  return save;
}

/** 마지막 loadSave 가 세이브를 못 연 이유 (한 줄, 열었거나 비어 있으면 null) — 시작 화면 안내에 붙인다 (C.509, 점검B 9) */
let lastLoadError: string | null = null;
export function lastLoadSaveError(): string | null {
  return lastLoadError;
}

/** migrateSave 가 null 을 돌려준 까닭 (같은 순서로 본다) */
export function saveRejectReason(raw: unknown, min: number = saveFormatGate.min): string {
  if (typeof raw !== 'object' || raw === null) return '세이브 내용이 객체가 아닙니다';
  const r = raw as { meta?: { format?: unknown }; factionId?: unknown; runLog?: unknown };
  if (typeof r.factionId !== 'string' || !r.runLog || typeof r.meta?.format !== 'number') return '세이브에 종족·런 로그·형식 번호가 없습니다';
  const f = r.meta.format;
  if (f > SAVE_FORMAT_VERSION) return `더 새 버전의 세이브(형식 ${f})입니다`;
  if (!Number.isInteger(f) || f < 1) return `형식 번호가 이상합니다(${String(f)})`;
  if (f < min) return `옛 형식(${f})이라 이 버전에서 열지 않습니다(형식 ${min}부터)`;
  // 형식 문턱은 지났다 → 변환 단계·값 검사(모르는 블록 id 등)에서 걸린 것. 사본으로 한 번 더 돌려 처음 걸린 까닭을 읽는다 (C.522 점검D TOP 7)
  let copy: unknown;
  try {
    copy = JSON.parse(JSON.stringify(raw));
  } catch {
    return '알 수 없는 이유';
  }
  migrateRejectDetail = null;
  if (migrateSave(copy, min)) return '알 수 없는 이유';
  return migrateRejectDetail ?? '알 수 없는 이유';
}

export function loadSave(storage: StorageLike, key: string = SAVE_KEY): SaveData | null {
  lastLoadError = null;
  try {
    const text = storage.getItem(key);
    const parsed = text ? parseSaveText(text, false, storage) : null;
    const save = text ? migrateSave(parsed) : null;
    if (text && !save) {
      lastLoadError = saveRejectReason(parsed);
      console.warn(`[세이브] ${key} 를 열지 않았다: ${lastLoadError}`);
    }
    if (save) {
      checkTitles(save, 'load');
      checkTrackOpen(save); // 이미 스토리 모험 3챕터 보스를 잡은 세이브는 여기서 붕옥이 등장하고 두 번째 트랙이 열린다 (C.734)
      syncPetSlots(save);
    }
    return save;
  } catch (e) {
    // 깨진 JSON·마이그레이션 중 예외: 이유를 남기고 null (백업 복구·시작 화면 안내는 부른 쪽이 한다)
    const msg = e instanceof Error ? e.message : String(e);
    lastLoadError = `읽다가 오류: ${msg.split('\n')[0]!.slice(0, 80)}`;
    console.warn(`[세이브] ${key} 를 읽다가 오류`, e);
    return null;
  }
}

/** 저장. 긴 런 로그는 덩어리 키에 압축해 두고 본문엔 해시만 (C.72, saveCodec).
 *  쓰기가 막히면(시크릿 모드·저장 공간 가득) false — 공간 확보·알림은 슬롯 쪽(writeSlotSave)이 한다 */
export function writeSave(storage: StorageLike, save: SaveData, key: string = SAVE_KEY): boolean {
  try {
    storage.setItem(key, encodeSave(save, storage));
    return true;
  } catch {
    return false;
  }
}
