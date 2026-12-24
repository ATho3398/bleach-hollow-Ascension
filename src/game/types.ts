// 세이브 데이터 구조 — SaveData·TrackData·SharedState 등 타입과 트랙 필드 목록

import type { IdleLost } from '../engine/idle';
import type { BuildState } from '../engine/absorb';
import type { NestState } from '../engine/nest';
import type { ExpeditionSnapshot } from '../engine/expedition';
import type { EvolutionState } from '../engine/evolution';
import type { RunLog, SlotLog } from '../engine/runLog';
import type { RankState } from '../engine/rank';
import type { HogyokuCost } from '../engine/transcend';
import type { HelpState } from '../engine/tutorial';
import type { TraitBag } from '../engine/traitShop';
import type { TitleCounts, UnlockedTitle } from '../engine/titles';
import type { FoodStock } from '../engine/food';
import type { Gender } from '../engine/gender';
import type { EndlessState } from '../engine/endless';
import type { AdventureState } from '../engine/adventure';
import type { RebirthState } from '../engine/rebirth';
import type { TrainingState } from '../engine/training';
import type { DexSortState } from '../engine/dexSort';
import type { EnemyDex } from '../engine/enemyDex';
import type { SpecialDungeonState, SpecialTickets } from '../engine/specialDungeon';
import type { WearCategory } from '../data/shop';
import type { WandererState } from '../engine/wanderer';
import type { AutoAbsorbOptions } from '../engine/absorb/auto';
import type { WeaponState } from '../engine/weapon';
import type { GearRoll, GearState } from '../engine/gear';
import type { UnlockState } from '../engine/unlocks';
import type { PetState } from '../engine/pet';
import type { TilePreset } from '../tilePresets';

/** 이어하기가 바로 열 화면 키 (GDD 19-3, 형식 13). 원정 중이면 'expedition'(전투 중이었으면 14-1 대로 전투 직전), 아니면 'room' */
export type ScreenKey = 'room' | 'expedition';
export const SCREEN_KEYS: readonly ScreenKey[] = ['room', 'expedition'];

export interface SaveMeta {
  format: number;
  balanceVersion: number;
  /** 세이브를 시작한 패치 (docs/dev-log.md 소절) */
  startPatch: string;
}

/** 슬롯 설정 값 (C.178): 항목 id → 참/거짓·0~100. 어떤 항목이 있는지는 화면(settingsScope.ts)이 정한다 */
export type SlotSettingsData = Record<string, boolean | number>;

/** 못 읽은 쉬는 트랙: 그때 세이브 형식 + 원문 */
export interface StrandedTrack {
  format: number;
  track: Record<string, unknown>;
}

export interface SaveData {
  meta: SaveMeta;
  /** 선택한 종족 id (src/data/factions). 게임 시작 때 고른다 (GDD 12장) */
  factionId: string;
  /** 초월자 트랙이면 그 초월자 id, 호로·사신 같은 캐릭터 트랙이면 null (GDD 12-4 v6.028, 형식 82). 트랙이 무엇을 하는지는 trackRulesOf(트랙 종류 설정)로만 읽는다 */
  transcendentId: string | null;
  /** 둥지 상태: 허기·컨디션 (GDD 7장) */
  nest: NestState;
  /** 흡수 빌드: 가진 특성과 슬롯·장착 순서 (GDD 4장). 속성·특성은 임시 데이터 */
  build: BuildState;
  /** 진화 상태 (GDD 20-5, 형식 14): 단계·진화 경로·이 단계 걸음/흡수 속성/행동 기록·노력치·고유 특성. 수치·데이터는 임시 */
  evolution: EvolutionState;
  /** 진화체 도감 해금 목록 (진화체 id). 한 번 진화한 진화체가 해금된다 (C.11) */
  formDex: string[];
  /** 모델 단위 진화체 도감 발견 (GDD 8-5 v6.096, C.470 — 형식 91): '<모델 id>@<진화체 id>'(예 'wyrm@t3:water' = 거미형 물 색). 종족 설정 tierLooks[단계].lookUnit 단계만. 옛 세이브엔 없음 = [] */
  lookDex?: string[];
  /** 보유 타일 수량과 원정에 가져갈 덱 (GDD 6장). 시작 구성은 임시 */
  tiles: TileStock;
  /** 히든 조건용 영구 기록 */
  runLog: RunLog;
  /** 칭호 해금 목록 (C.14, 형식 8): 한 번 해금하면 영구. 해금 시각·시점·스냅샷 포함 */
  titles: UnlockedTitle[];
  /** 단 칭호 id (GDD 11-3, 형식 143 — 슬롯 공유). 안 달았으면 칸 없음. 규칙은 titleWear.ts */
  titleWorn?: string;
  /** 합체로 비워진 캐릭터 기록에서 센 칭호 조건 값 (GDD 11-3): 종족 id → 조건 열쇠(leafKey) → 값. 합체해도 누계가 이어진다 */
  titleCounts: Record<string, TitleCounts>;
  /** 원정 중간 저장 (GDD 14-1, C.13). 완료된 런 로그와 섞이지 않는 별도 영역. 원정이 끝나면(귀환·패배) 비운다 */
  activeExpedition: ExpeditionSnapshot | null;
  /** 도움말 플래그 (C.19, 형식 11): 첫 플레이 튜토리얼을 봤는가. 이전 세이브는 false 로 올려 한 번 보여 준다 */
  help: HelpState;
  /** 슬롯 설정 (GDD 103장 5, C.178, 형식 46): 이 슬롯에서만 공통 설정보다 우선하는 항목(src/ui/settingsScope.ts SLOT_SETTING_KEYS). null = 공통을 따름. 트랙과 무관(슬롯 하나에 하나) */
  settings: SlotSettingsData | null;
  /** 성별 (GDD 114장, C.188, 형식 52): 슬롯(캐릭터)마다 하나, 기본 남성. 설정 [이 슬롯]에서 바꾼다. 외형이 갈리는 단계는 종족 설정 genderLookFromTier */
  gender: Gender;
  /** 캐릭터 이름 (GDD 199장 6~8, C.326, 형식 63): 슬롯(캐릭터)마다 하나, 두 트랙 공용. 규칙 = engine/playerName.ts. null = 아직 안 정함(옛 세이브) — 이어할 때 한 번 이름·성별 창 */
  name: string | null;
  /** 마지막으로 보던 화면 키 (GDD 19-3, 형식 13). 화면 키만 저장하고 화면 상태는 저장하지 않는다(원정 지점은 activeExpedition 이 갖고 있다) */
  lastScreen: ScreenKey;
  /** 등급전 상태 (GDD 21장, 형식 15): 번호 사다리·재도전 대기·전적 + 등급 이력(history, 환생해도 유지할 자리 — 22-2 해방 자격) */
  rank: RankState;
  /** 슬롯 공유 자원 (GDD 22-3, 형식 15·16·17): 두 트랙이 함께 쓰는 재화 — 영혼 결정, 먹이(23-1), 골드(23-4)·영옥(25-1), 튜토리얼 보상 수령 기록(23-3), 도감 보상 수령 기록(24-3) */
  shared: SharedState;
  /** 마지막 접속 시각(ms, GDD 24-1, 형식 17): 저장할 때마다 갱신. 다시 열 때 이 시각부터 꺼 둔 시간만큼 허기가 오른다. 시계를 되돌려도 줄지 않는다 */
  lastSeenAt: number;
  /** 대기 모드 받을 보상 (GDD 92장 3번, C.147, 형식 43): 꺼 둔 시간을 쌓아 두었다가 [받기] 때 한 번에 지급. 받기 전에 또 꺼 두면 시간을 더하고 합계 최대 maxHours. null = 쌓인 것 없음 */
  idlePending: IdlePending | null;
  /** 대기 보상 남긴 장비 수 (GDD 3-8 v6.505, C.777, 형식 131): [받기] 때 가방이 차서 못 받은 장비 — 자동 판매하지 않고 남겨 두었다가 다음 [받기] 때 가방 빈 칸만큼 받는다(등급·★ 은 받을 때 굴림). 24시간 한도·새로 쌓이는 보상과 상관없다 */
  idleGearHeld: number;
  /** 해방 수련 (GDD 22-4·22-5, 형식 18): 수련치·수련권(이 트랙의 원정 귀환으로만)·종목별 승리 수·완료 여부. 완료는 등급 이력처럼 환생해도 유지할 자리 */
  training: TrainingState;
  /** 입고 있는 스킨 id (GDD 25-1·26-5, 형식 19). null = 진화체 그림 그대로. 이 종족이 입을 수 있는 스킨이 아니면 null 로 고친다 */
  skin: string | null;
  /** 무기 스킨 (GDD 5-2 '무기 스킨', 형식 147): 손에 든 무기 겉모습 = 뼈대 무기 목록 id(예 branch), null = 지금 몸의 무기 그대로. 능력과 무관. 트랙마다 — 무기를 못 바꾸는 몸이면 기억만 한다 */
  weaponSkin: string | null;
  /** 환생 (GDD 22-1·22-7, 형식 20): 환생 횟수·누적 계승 노력치. 환생해도 남는다 */
  rebirth: RebirthState;
  /** 착용한 꾸밈 (GDD 25-9, 형식 24): 분류(오라·색조·발밑·공격 이펙트 색·블록 바·기기 껍데기·이름표 테)마다 품목 id 하나. 스킨은 skin. 보유(shared.cosmetics)한 것만 */
  wear: WearState;
  /** 원정 난이도 (GDD 32-1, 형식 29): 연 ★ 최대(n단계에 처음 닿으면 ★n, 영구 — 환생해도 유지)·마지막으로 고른 ★. 트랙마다 */
  difficulty: DifficultyState;
  /** 일반 모험 진행 (GDD 6-1·6-9 v6.405, C.678 — 형식 118): 스테이지마다 깬 난이도·영옥 받은 난이도·마지막 고른 스테이지·챕터 맵에서 본 챕터. 트랙마다, 환생해도 유지 */
  adventure: AdventureState;
  /** 무한 모험 기록 (C.738, 형식 126 — GDD 6-18): 열린 최고 난이도 · 난이도별 최고 바퀴·보스 처치 */
  endless: EndlessState;
  /** 도전의 탑 (GDD 36장 9번, 형식 30): 깬 최고 층. 트랙마다, 환생해도 유지(기록) */
  tower: TowerState;
  /** 고유 무기 (GDD 9-1 v6.269, C.583 — 형식 104): 그 트랙 캐릭터의 무기 강화 단계·각인 칸. 진화·환생에도 남는다(트랙마다, 임시) */
  weapon: WeaponState;
  /** 초월자 트랙만 (GDD 12-4 v6.668): 이 트랙 종족(factionId) 말고 다른 키웠던 캐릭터의 무기 — 종족 id → 무기. weapon 칸 = 이 트랙 종족의 것. 고르는 규칙은 src/weapon.ts */
  otherWeapons?: Record<string, WeaponState>;
  /** 자동 흡수 옵션 (GDD 6-17 v6.294 ③, C.600 — 형식 105): 흡수할 속성·능력치. 트랙마다, 기본 = 전부 */
  autoAbsorb: AutoAbsorbOptions;
  /** 자동 블록 (GDD 6-17 자동 진행 ②, C.731 — 형식 123): 자동 진행 전투에서 블록을 자동으로 쓰나. 트랙마다, 기본 켜기 */
  autoBlocks: boolean;
  /** 고정 던전 기억 (GDD 6-17 ⑪·⑫, C.609 — 형식 108): 던전 id → 이미 간 칸('x,y', 지도에 보임)·체크포인트에서 귀환했으면 그 칸(다음에 거기서 이어 감). 무작위 던전은 안 남김 */
  mazeMemory: Record<string, MazeMemory>;
  /** 보스 도감 (GDD 25-3, 형식 22): 보스 id → 처치 수·첫 처치 시각. 세이브 하나에 하나(도감처럼 트랙 구분 없음) */
  bossDex: Record<string, BossDexEntry>;
  /** 적 도감 (GDD 200장, C.330, 형식 64): 적 id → 만난 수·잡은 수·처음 만난 곳. 슬롯 하나에 하나(두 트랙 공용), 환생해도 그대로. 구조 = engine/enemyDex.ts */
  enemyDex: EnemyDex;
  /** 도감 정렬 기준 (GDD 220장 2, C.363, 형식 68): 진화체 도감·적 도감 정렬 버튼에서 고른 기준. 슬롯 하나에 하나. 구조 = engine/dexSort.ts */
  dexSort: DexSortState;
  /** 지금 키우지 않는 캐릭터 트랙 (GDD 22-3, 형식 23). 슬롯 = 캐릭터 트랙 최대 2(지금 트랙은 위 평평한 필드 TRACK_KEYS, 나머지는 여기) + 공유 + 붕옥 + 초월자 도감.
   *  트랙 전환은 둘을 맞바꾼다(switchTrack). 형식을 올릴 때 트랙 필드를 바꾸면 여기 트랙도 같이 올린다(forEachTrack) */
  otherTracks: TrackData[];
  /** 투트랙 개방 알림 (형식 23): 새로 열린 트랙 종족 id — 방에 들어가면 한 번 알리고 비운다 */
  trackNotice: string | null;
  /** 붕옥 (GDD 22-3, 형식 23): 탭 개방·1단계 게이지·해방·2단계 게이지 */
  hogyoku: HogyokuState;
  /** 초월자 도감 (GDD 22-3, 형식 23): 합체로 얻은 초월자(전시). 슬롯 단위, 합체해도 남는다 */
  transcendentDex: TranscendentEntry[];
  /** 지금 앱이 못 읽는 쉬는 트랙 원문 (없으면 필드 없음). 버리지 않고 두었다가 같은 형식에서 읽히면 되돌린다 */
  stranded?: StrandedTrack[];
  /** 슬롯 단위 런 로그 (GDD 9장·22-3, 형식 23): 합체·트랙 개방 기록 */
  slotLog: SlotLog;
  /** 기기 기록 (GDD 27장, 형식 25): 다마고치 모드 뒷면 기록 판 — 세이브를 만든 시각(처음 시작한 날·제조 번호)·켜 두고 논 시간. 슬롯 단위 */
  machine: MachineRecord;
}

/** 가방이 차서 남긴 소급 장비 한 개 = 굴린 값 + 어디 보상인지 */
export type OwedGear = GearRoll & { source: 'tower' | 'stage' };

export interface DifficultyState {
  /** 연 난이도 최대 (1~MAX_EXPEDITION_DIFFICULTY). 최고 도달 단계 번호와 같고, 마지막 단계면 '다 키운 몸' ★ 까지 (GDD 6-8 v6.367) */
  unlocked: number;
  /** 마지막으로 고른 난이도 (기록용·표시용; 기본 선택은 내 단계 = 권장) */
  last: number;
  /** 연속 클리어 (GDD 32-1 10번): 어느 ★를 몇 번 연속으로 클리어(귀환)했나. 지거나 다른 ★로 떠나면 0. 스토리 화는 세지 않는다 */
  streak: { star: number; count: number };
}

export interface TowerState {
  /** 깬 최고 층 (0 = 아직 없음, 1~TOWER_FLOORS) */
  best: number;
  /** 특수던전 입장권 (C.564, GDD 6-16 v6.248 — 트랙마다, 환생해도 유지): 요일던전권·보스전권·토벌전권 + 채운 날·주 */
  tickets: SpecialTickets;
}

export interface MachineRecord {
  /** 세이브를 만든 시각(ms). 형식 25 이전 세이브는 기록에 남은 가장 이른 시각 */
  createdAt: number;
  /** 화면을 켜 두고 논 시간(ms). 형식 25 이전은 0부터 센다 */
  playMs: number;
}

/** 트랙 하나의 꾸밈 착용 (GDD 25-9): 분류 → 품목 id. 없는 분류 = 기본 */
export type WearState = Partial<Record<WearCategory, string>>;

/** 캐릭터 트랙 하나가 가진 것 (GDD 22-3): 키우기(진화·특성·등급·환생·원정·수련)는 각자. 나머지 SaveData 필드는 슬롯 공유 */
export const TRACK_KEYS = ['factionId', 'transcendentId', 'nest', 'build', 'evolution', 'runLog', 'activeExpedition', 'lastScreen', 'rank', 'training', 'skin', 'weaponSkin', 'rebirth', 'wear', 'difficulty', 'adventure', 'endless', 'tower', 'weapon', 'otherWeapons', 'autoAbsorb', 'autoBlocks', 'mazeMemory'] as const;

/** 고정 던전 하나의 기억 (GDD 6-17 ⑫·⑪) */
export interface MazeMemory {
  known: string[];
  checkpoint: string | null;
}
export type TrackKey = (typeof TRACK_KEYS)[number];
export type TrackData = Pick<SaveData, TrackKey> & {
  /** 이 트랙에서 떠난 시각(ms): 돌아오면 그동안의 허기가 오른다 (GDD 24-1 과 같은 계산) */
  parkedAt: number;
};

export interface HogyokuState {
  /** 붕옥이 등장했나 = 붕옥 탭·방 붕옥 아이콘이 열렸나 (GDD 243장 1: 어느 종족이든 스토리 모험 3챕터 보스를 처음 잡으면(C.734), 영구) */
  tabOpen: boolean;
  /** 등장했다는 알림을 아직 안 보였나 (등장 컷은 안내 카드 hogyoku-appear) */
  tabNotice: boolean;
  /** 등장한 시각(ms). 옛 세이브에서 이미 열린 것은 0, 아직이면 null */
  appearedAt: number | null;
  /** 붕옥 강화 트랙 (GDD 12-3 v6.014, 형식 80): 재료 id → 지금 강(0~trackMax). 1~trackHalf강 = 반각성(등장)부터, 그 위 = 공명부터.
   *  개발 % = 세 트랙 평균 ÷ trackMax. 합체하면 트랙마다 afterFusionLevel(30강)로 (31~50강 진행만 0, GDD 12-4 v6.017) */
  tracks: HogyokuCost;
  /** 지금까지 올린 강 수 합 (영구 능력치 +0.1%씩 — 합체로 트랙이 내려가도 줄지 않는다). 형식 80 변환 = 옛 단계 1개 = 10강 몫(1%)으로 보존 */
  developed: number;
  /** 공명 (GDD 244장 2): 두 종족 모두 스토리 모험 3챕터 보스를 잡았다(C.734) — 6~10단계·합체가 열린다. 처음 한 번, 영구 */
  resonance: boolean;
  /** 공명한 시각. 옛 세이브에서 이미 공명한 것으로 친 경우 0, 아직이면 null */
  resonatedAt: number | null;
}

export interface TranscendentEntry {
  id: string;
  at: number;
  /** 몇 번째 합체로 얻었나 */
  fusionIndex: number;
}

export interface BossDexEntry {
  kills: number;
  firstAt: number;
}

/** 튜토리얼 보상 수령 1건 (GDD 23-3) */
export interface TutorialClaim {
  goalId: string;
  at: number;
}

export interface SharedState {
  /** 고순도 윤활제(세공 재료, 옛 키 이름 = 영혼 결정). 사냥 드롭·우라하라 (GDD 12-3 v6.015). 슬롯 공유 */
  soulCrystals: number;
  /** 혼백 여과기(정제 재료, 옛 키 이름 = 붕옥 파편). 사냥 드롭·우라하라. 슬롯 공유 */
  hogyokuShards: number;
  /** 영압 결정(주입 재료, 옛 키 이름 = 공명의 정수). 사냥 드롭·우라하라. 슬롯 공유 */
  resonanceEssence: number;
  /** 초월 조각 (GDD 12-4 v6.048, C.441 — 형식 85): 초월자 트랙이 이긴 전투마다 얻는 재료(일반 1·강적 3·보스 8, provisional). 초월자 전용 블록 강화에 쓴다. 슬롯 공유 */
  transcendShards: number;
  /** 제련석 (GDD 9-1 v6.269, C.583 — 형식 104): 고유 무기 강화 재화(골드와 같이). 이름은 종족 설정 refineStoneName. 요일던전 장비 재료 던전·보스전·토벌전 보상. 슬롯 공유 */
  refineStones: number;
  /** 각인석 (GDD 9-1 v6.269, C.583 — 형식 104): 각인석 id('eg:<특수 효과>:<등급>') → 개수. 고유 무기 각인 칸에 박아 쓴다(박은 것은 여기서 빠짐). 강적·보스 드롭·우라하라. 슬롯 공유 */
  engraves: Record<string, number>;
  /** 먹이 종류별 보유 개수 (GDD 23-1, 형식 16). 상한 9, 시작 간식 5·보통 3 */
  food: FoodStock;
  /** 일반 재화 '골드' (GDD 23-4, 형식 16, v5.11 옛 이름 영전 — 키는 그대로): 원정 전투 승리·보물·갈림길로 얻고 원정 상인에게 쓴다(C.57, GDD 25-5). 상점은 준비 중 */
  tradeCoins: number;
  /** 꾸밈 재화 '영옥' (GDD 25-1 v5.11, 형식 17): 한 번만 받는 달성 보상(도감 이정표 등)에서만 */
  jade: number;
  /** 튜토리얼 보상 수령 기록 (GDD 23-3, 형식 16): 트랙(종족 id)마다 받은 목표 */
  tutorials: Record<string, TutorialClaim[]>;
  /** 도감 보상 수령 기록 (GDD 24-3, 형식 17): 받은 이정표 id. 도감은 세이브 하나에 하나라 트랙 구분 없음 */
  dexRewards: TutorialClaim[];
  /** 산 타일 덱 칸 (형식 24): 0~2, 영구. 원정 덱 = 기본 8 + 이 값 */
  deckSlots: number;
  /** 보유한 꾸밈 품목 id (형식 24, 스킨 = skin-<id>). 두 트랙이 같이 쓴다 — 착용은 트랙마다(wear·skin) */
  cosmetics: string[];
  /** 보관함 소모품 (GDD 86장 4번, 형식 41): 품목 id → 개수. 상점 정화제·각성제와 상인 소모품은 사면 여기 쌓이고 보관함에서 쓴다(inventory.ts) */
  items: Record<string, number>;
  /** 우라하라 (GDD 85장 5번, 형식 41): 지난 방문 뒤 바퀴 수·지금 와 있는 상인(숨은 티어·품목). 슬롯 공유 */
  wanderer: WandererState;
  /** 펫 (GDD 90장, 형식 42): 가진 펫·친밀도 바퀴·데리고 다니는 펫·첫 진화 선물. 슬롯 공유(진화·환생·트랙 바꿈에도 그대로) */
  pets: PetState;
  /** 장비 (GDD 91장, 형식 44): 가진 장비·강화·장착 5칸. 슬롯 공유(진화·환생·트랙 바꿈에도 그대로) */
  gear: GearState;
  /** 장비 화면 소모품 칸 (GDD 108장 3번, 형식 48): 전투용 소모품 품목 id(없으면 null). 전투 [소모품 사용]이 이것을 쓴다. 개수가 0 이어도 칸에 남는다 */
  battleItem: string | null;
  /** 상점 회복 물건 하루 판매 (GDD 145장 4, 형식 57): 기기 날짜(dayKey) · 그날 품목별 산 수. 날짜가 바뀌면 새로 센다 */
  shopDaily: ShopDaily;
  /** 뽑은 탈착 특성 (GDD 5-6): 종류 → 가진 수·본체 강화, 두 트랙이 같이 가진다. 끼운 칸은 트랙의 evolution.abilities.detached */
  traits: TraitBag;
  /** 출정품 칸 (GDD 241-D 5, 형식 74): 칸마다 품목 id(없으면 null). 모험 출발 때 칸마다 1개 소모 → 그 원정 효과. 개수가 0 이어도 칸에 남는다 */
  sortie: (string | null)[];
  /** 숨은 모습 보너스를 받은 기록 (GDD 241-C 4, 형식 77): '<종족 id>:<숨은 모습 id>'. 세이브 전체에서 처음 1번만 주므로 슬롯 공유(환생·두 번째 트랙에도 다시 안 줌) */
  specialLooks: string[];
  /** 기능 해금 (GDD 241-0, 형식 75): 열린 기능 → 열린 시각. 슬롯 공유·한 번 열리면 영구. 판정은 engine/unlocks */
  unlocks: UnlockState;
  /** 잠겨 못 받은 첫 보상을 소급해서 준 기능 (형식 154, 한 번만 — game/retroRewards.ts) */
  retroPaid?: { gear?: boolean; weapon?: boolean };
  /** 가방이 차서 남긴 소급 장비 (형식 154) — 대기 보상 [받기] 때 준다 */
  gearOwed?: OwedGear[];
  /** '등장 안 함' 블록(빈 블록, GDD 8-3)을 얻은 시각. 없으면 아직 못 얻음 — 하나뿐, 환생해도 유지. 낀 칸은 트랙의 build.blank */
  blankBlock?: number;
  /** 특수던전 주간던전·보스전 (GDD 6-16 v6.017, C.427, 형식 81): 이번 주 시작·쓴 입장 수·이긴 최고 ★·이긴 수. 슬롯 공유(재료·골드가 슬롯 공유라 한 주 한도도 슬롯 하나) */
  special: SpecialDungeonState;
}

export interface ShopDaily {
  day: string;
  bought: Record<string, number>;
  /** 지나온 날 (engine/dayStamp.ts) */
  days?: string[];
}

export interface TileStock {
  collection: Record<string, number>;
  /** 배치 프리셋 (GDD 85장 11번, 형식 41 — 옛 '가져갈 덱' 대신): 종족 id·이름·칸별 타일. tilePresets.ts */
  presets: TilePreset[];
  /** 타일이 열렸나 (C.120, 형식 37, GDD 64장): 첫 진화 때 시작 타일을 받으면 true. 그 전에는 덱·배치·뽑기가 잠기고 원정은 빈 길 */
  unlocked: boolean;
  /** 상점 타일 뽑기 횟수 (GDD 64장 2번: 첫 뽑기는 환경 확정) */
  draws: number;
}

/** 대기 모드 받을 보상 (GDD 92장 3번): 쌓인 시간만 둔다 — 지급량은 받을 때 activeHours 로 셈(idleYield). from = 처음 쌓기 시작한 시각(마지막 접속) */
export interface IdlePending {
  from: number;
  /** 쌓인 꺼 둔 시간 (합계 최대 maxHours) · 그중 자동 모험이 돈 시간(허기·쇠약 반영, 쌓을 때의 둥지 상태로) */
  hours: number;
  activeHours: number;
  /** 덜 돈 시간의 까닭별 합 (쌓을 때 기록 — 없으면 까닭을 적지 않는다) */
  lost?: IdleLost;
}
