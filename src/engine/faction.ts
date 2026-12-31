// 종족 설정(faction config) 타입과 검증. 종족 차이는 전부 이 설정에서 읽는다 (CLAUDE.md 규칙 2).
// 3번째 종족은 src/data/factions/<id>.json 하나로 추가된다.

import { tryGetRoom } from '../data/rooms';
import type { StoryNames } from '../data/adventure';
import { ATTACK_CATEGORIES, STAT_IDS, type AttackCategory, type StatId, type Stats } from '../data/schema';
import foodNamesRaw from '../data/foods/names.json';
import BLOCK_ART from '../data/blockArt.json';
import { RANK_COUNT as RANK_NAME_COUNT } from '../data/ranks';
import { PET_IDS } from '../data/pets';
import { GEAR_SLOTS, type GearSlot } from '../data/gear';

/** 스킬 블록 역할 (GDD 3-5). 이름(표시)은 종족 설정이, 효과(로직)는 엔진이 정한다 */
export const BLOCK_ROLES = ['attack', 'guard', 'heal'] as const;
export type BlockRole = (typeof BLOCK_ROLES)[number];

/** 체인 단계 수 = 계열 기술 단계 수 (GDD 17-3: 같은 계열 연속 1·2·3개). BALANCE chainMultipliers 길이와 같다 */
export const FAMILY_TIERS = 3;

/** 계열 공격 연출 종류 (GDD 19-2): 화면은 종족이 아니라 이 id 별로 효과를 그린다. 새 계열은 이 중 하나를 고르거나 종류를 추가한다 */
export const ATTACK_FX_KINDS = ['claw', 'bite', 'shot', 'slash', 'impact', 'beam'] as const;
export type AttackFxKind = (typeof ATTACK_FX_KINDS)[number];

/** 계열 블록의 캐릭터 몸동작 (GDD 118장 2): strike = 맨손 타격(주먹·발차기) / slash = 칼 휘두르기 / cast = 손에서 쏘기(귀도). 없으면 특수 동작(skill) 그대로 */
export const FAMILY_MOTION_KINDS = ['strike', 'slash', 'cast', 'punch', 'headbutt'] as const;
export type FamilyMotionKind = (typeof FAMILY_MOTION_KINDS)[number];

/** 체인 묶음 상한 기본값 (GDD 19-2): 종족 설정 maxChain 이 없을 때 */
export const DEFAULT_MAX_CHAIN = 3;

/** 계열의 한 단계 기술 (GDD 17-3, 이름·수치 provisional). multiplier 는 위력 배율(기존 체인 ×1.0/×2.2/×3.6 을 이어받음), bonus 는 그 단계에 붙는 추가 효과 */
/** 색 고르는 기본 스킨 (C.875) */
export interface SkinColorsDef {
  /** 묶음 id (스킨 look.group) */
  group: string;
  /** 카드 이름 */
  name: string;
  /** 진화체 단계 (1부터 — 스킨 창 중분류) */
  tier: number;
  colors: { id: string; skin: string; name: string; element?: string; rig: string }[];
  /** 이 카드가 대신하는 옛 외형 스킨 id (GDD 15절, C.884): 목록·추첨·상점에서 빠지고(retired) 옛 세이브에서 입고 있었으면 첫 색(colors[0].skin)으로 보인다. 그 단계의 단계 모델(테스트 모드 'n단계' 카드)도 이 카드가 대신한다 */
  replaces?: string[];
}

export interface FamilySkillConfig {
  name: string;
  /** 이 단계만 다른 연출 종류 (C.63, GDD 28장 13번 — 예: 호로 탄 3단계 세로 오스큐라스 = 빔). 없으면 계열 fx */
  fx?: AttackFxKind;
  /** 이 단계 고유 모양·색 (C.63): CSS 클래스 bha-afx--look-<id>, 색은 전용 토큰. 공격 이펙트 색 꾸밈을 입어도 유지 */
  fxLook?: string;
  /** 이 단계 종이인형 동작 고정 (GDD 181장, 사용자 2026-11-04 03:1x): 있으면 그 동작 하나만(계열 몸동작 묶음·무작위 대신). 없으면 계열 motion 묶음, 그것도 없으면 게임 동작 그대로. 종이인형이 아닌 그림은 무시 */
  rigMotion?: string;
  multiplier: number;
}

/** 계열 블록의 도트 이펙트 (이펙트 배치 도구에서 사용자가 확정한 값, scripts/pixelfx/tool). 표시만 — 피해·규칙은 엔진 그대로.
 *  시트 = public/fx/<fx 의 / → -><-속성 id (color element 일 때)> */
export interface PixelFxLayer {
  /** pixelfx 이펙트 id (분류/이름, 직접 만든 것은 custom/…) */
  fx: string;
  /** element = 블록 속성 8색, original = 원래 색 */
  color: 'element' | 'original';
  /** target = 맞는 몸 가운데, attacker = 치는 몸 가운데 */
  anchor: 'target' | 'attacker';
  /** 나오는 타격 (0부터) */
  on: number[];
  delay: number;
  dx: number;
  dy: number;
  scale: number;
  angle: number;
  rate: number;
  altFlip: boolean;
  /** fly = 치는 쪽에서 맞는 쪽까지 날아감(travel ms, arc 곡선, 도착 tx·ty, 사라지는 곳 = 도착 + ex·ey, face = 방향 돌림) */
  move: 'stay' | 'fly';
  travel: number;
  arc: number;
  tx: number;
  ty: number;
  ex: number;
  ey: number;
  face: boolean;
  /** arrive = 이 블록 첫 투사체가 (같은 타격에) 도착할 때 시작 */
  sync: 'hit' | 'arrive';
  /** 겹침 순서 1~5 (클수록 앞) */
  z: number;
  /** 불투명도 0~1 (없으면 1). 강적 강공격 세로 0.7 (GDD 227장) */
  opacity?: number;
  /** 타격마다 따로 바꾼 값 (타격 번호 → 바꾼 칸) */
  perHit?: Record<string, Partial<Pick<PixelFxLayer, 'dx' | 'dy' | 'scale' | 'angle' | 'delay' | 'rate' | 'z' | 'travel' | 'arc' | 'tx' | 'ty' | 'ex' | 'ey'>>>;
}
/** 치는 쪽 연결 동작: chain 차례로(동작 id = 종이인형 motions.json / 프레임 그림 동작, rate = 빠르기), 첫 동작은 첫 타격 기준 bodyAt ms 에 시작, bodyFromHit = 타격 프레임부터 */
export interface PixelFxBody {
  chain: { id: string; rate: number }[];
  bodyAt: number;
  bodyFromHit: boolean;
}
/** 한 블록(체인 단계) 공격: 타격 수·사이 간격·시전 속도, 이펙트들, 몸동작(성별마다: male·female = 종이인형, frames = 프레임 그림 캐릭터. 빈 chain = 옛 계열 몸동작) */
export interface PixelFxStage {
  hits: number;
  gaps: number[];
  speed: number;
  layers: PixelFxLayer[];
  bodies: { male?: PixelFxBody; female?: PixelFxBody; frames?: PixelFxBody };
}
export interface FamilyPixelFx {
  /** 1·2·3블록 (사람형 몸 공통) */
  stages: PixelFxStage[];
  /** 몸마다 따로 (GDD 230장, 사용자 2026-11-11 "인간형이야 같은곳에서 때리지만 얘네는 모션마다 이펙트 출발 위치가 다른데"):
   *  '<뼈대 id>/<몸 id>'(humanoid/hb 덩치 · humanoid/hd 길리안 · serpent/ref 뱀 · beast/ref 짐승) → 그 몸의 1·2·3블록. 없으면 stages */
  byBody?: Record<string, { stages: PixelFxStage[] }>;
}

/** 공격 계열 (GDD 17-3): 호로 조·교·탄 / 사신 참·권·귀. 특성의 family 가 이 id 를 가리킨다 */
export interface FamilyConfig {
  id: string;
  /** 계열 이름 (예 "조") */
  name: string;
  /** 블록 위에 쓰는 한 글자 */
  abbr: string;
  /** 공격 연출 종류 (GDD 19-2): 조=claw·교=bite·탄=shot / 참=slash·권=impact·귀=beam(단계별 tiers[].fx 로 바뀔 수 있다) */
  fx: AttackFxKind;
  /** 캐릭터 몸동작 (GDD 118장 2): 사신 권=strike·참=slash·귀=cast. 없으면 특수 동작 그대로(호로) */
  motion?: FamilyMotionKind;
  /** 블록 도트 이펙트·연결 동작 (이펙트 배치 도구 확정 값). 없으면 옛 연출(SVG 자국·계열 몸동작) */
  pixelFx?: FamilyPixelFx;
  /** 기본 블록 안 그림 키 (GDD 7-6 v6.385, C.658 — src/data/blockArt.json place 의 키, public/art/block-<키>.webp) — 배정표 blockArtMap.json 에 없는 블록이 쓴다. 없으면 글자 */
  blockArt?: string;
  /** 공격 분류 (GDD 20-1·118장 2): 물리(조·권) / 특수(탄·귀) / 혼합(교·참). 피해 계산에 쓰는 능력치를 정한다 */
  category: AttackCategory;
  /** 1·2·3단계 기술 */
  tiers: [FamilySkillConfig, FamilySkillConfig, FamilySkillConfig];
  provisional?: boolean;
}

/** 둥지 행동 종류. 이름은 종족 설정이, 효과는 엔진(nest.ts)이 정한다 */
export const NEST_ACTIONS = ['feed', 'sleep', 'pet'] as const;
export type NestAction = (typeof NEST_ACTIONS)[number];

/** 먹이 공통 이름 15종 (GDD 4절 — C.708 특식도 두 종족 공통, 사용자 2026-12-08 "사신 음식으로 사신 호로 맞추자") */
const COMMON_FOOD_NAMES = (foodNamesRaw as { common: Record<string, string> }).common;

/** 먹이 종류 12종 (GDD 235장, C.387 — 옛 18-2 5종): 일반 6(속성 묶음 노멀·물·불·흙·뇌·특수) · 특식 4 · 싸구려 2 순서(방 먹이 줄·가방 순서).
 *  유형·수치는 BALANCE.provisional.nest.foods. 이름: 모두 두 종족 공통(src/data/foods/names.json, C.708), 종족 설정 foodNames 는 있으면 덮어쓰기(선택) — parseFactionConfig 가 합친다 */
export const FOOD_IDS = ['basic', 'sushi', 'roast', 'hearty', 'fizz', 'mushroom', 'tonic', 'flesh', 'elixir', 'purify', 'relic', 'snack', 'scrap', 'instant', 'driedfish', 'orihime', 'tutorial'] as const; // C.391 특식 6종 (GDD 239장 3) · tutorial = 튜토리얼 회복 안내 전용 먹이(GDD 241-B 5 — 상점·드롭 없음)
export type FoodId = (typeof FOOD_IDS)[number];

/** 슬롯 위치: 호로=본체(body), 사신=참백도(zanpakuto) (GDD 4장) */
export type SlotLocation = 'body' | 'zanpakuto';

/** 메인 방 화면의 물건 (GDD 16-1 4번, 18-3 훈련 인형). 이름은 종족 설정이 정한다 */
/** shop = 상점 (C.63, GDD 28장 9번: 더보기에서 방 물건으로 옮김, 이름은 종족 설정) */
/** outside = 월드맵 물건 (GDD 130장 1, C.204 · 158장 2 이름 '월드맵'): 누르면 월드맵. 옛 모험 문·장터 물건은 폐기 (GDD 137장 3, C.215) */
/** altar = 수련장 (GDD 241-C 3, C.394): 다시 방 물건 — 옛 진급 시험 물건 자리. (158장 1·165장 1 의 '월드맵 장소'는 번호 쟁탈전과 자리를 바꿨다) */
/** rank = 번호 쟁탈전·진급 시험(등급전) 이름만 (GDD 241-C 3): 방에는 서지 않고 월드맵 장소 rank 의 이름으로 쓴다. 이름 = 종족 설정 rankBattleName(room.props.rank 로 덮을 수 있다), 그림 키 prop.rank */
/** hogyoku = 붕옥 아이콘 (GDD 242장 2, C.399): 붕옥이 등장한 뒤(세이브 hogyoku.tabOpen)에만 서고, 그 전에는 안 보인다(잠금 아이콘 아님). 누르면 붕옥 탭 */
export const ROOM_PROPS = ['altar', 'book', 'chest', 'outside', 'rank', 'hogyoku'] as const;
export type RoomProp = (typeof ROOM_PROPS)[number];
/** 월드맵 장소 (GDD 130장 2·139장 1): 홈(방)·시장·수련장(158장 1)·모험(출발 준비 화면)·탑(도전의 탑 화면)·온천(153장 1). ▲▼ 순서도 이 순서 */
/** rank = 번호 쟁탈전·진급 시험 (GDD 241-C 3·241-E 3, C.394): 옛 수련장(training) 자리 — 수련장은 방 물건(altar)으로 */
/** 숨은 모습 1종 (GDD 241-C 4): toTierIndex = 이 단계가 되는 진화에서(1 = 2단계), minBondCare = 그 전 단계 동안 교감한 수(쓰다듬기 응답·눌러서 말 걸기) 이 이상, look = 스킨 id,
 *  bonusEv = 모든 능력치에 주는 상한 밖 노력치(능력치 +n, 노력치 상한은 그만큼(n × 6) 넓어진다) — 세이브 전체에서 처음 1번만 */
export interface SpecialLookDef {
  id: string;
  name: string;
  toTierIndex: number;
  minBondCare: number;
  look: string;
  bonusEv: number;
}

export const WORLD_PLACES = ['home', 'market', 'rank', 'adventure', 'tower', 'spa'] as const;
export type WorldPlace = (typeof WORLD_PLACES)[number];
/** 장터 안 자리 (GDD 127장 2): 온천·상점 + 우라하라(와 있을 때만 서 있다) */
/** 시장 자리 (GDD 127장 2·150장 2·153장 2): 상점 4곳(shop = 소모품 상점)·대장장이(뒷줄 왼 → 오) · 우라하라(앞줄) — 순서 = 기기 ▲▼ 순서. spa 는 이름(props.spa)만 — 온천은 월드맵 장소 (153장 1) */
export const MARKET_SPOTS = ['shop', 'gearShop', 'skinShop', 'traitShop', 'smith', 'spa', 'wanderer'] as const;
export type MarketSpot = (typeof MARKET_SPOTS)[number];
/** hungry = 꺼 둔 동안 배고파졌을 때 다시 열면 한 번 하는 말 (GDD 24-1) */
/** 방 말풍선 키. askPet·askSleep = 돌봄 요청, refusePet·refuseSleep = 요청 없이 눌렀을 때 거절 (GDD 82장, C.133) */
/** 방 말풍선 키. collapsed = 쓰러짐, bondShy·bondClose·bondBest = 교감 단계 대사 (GDD 102-6 ④, C.175) */
export const ROOM_TALK = ['idle', 'tired', 'risk', 'weak', 'collapsed', 'happy', 'hungry', 'bondShy', 'bondClose', 'bondBest', 'askPet', 'askSleep', 'refusePet', 'refuseSleep', 'spit', 'picky', 'full', 'foodLike', 'foodDislike', 'foodCheap'] as const;
export type RoomTalk = (typeof ROOM_TALK)[number];

/** 해방 수련 종목 id (GDD 22-4, engine/training 의 TRAINING_GAMES 와 같은 순서) */
export const TRAINING_GAME_IDS = ['duel', 'dodge', 'clash', 'chain'] as const;

/** 해방 (GDD 83장 → 126장 3): 버튼·블록·연출 문구. 아란칼화 / 만해 구상화 전 = base*(양 종족 "영력 해방"), 깬 뒤 = 호로 "레스렉시온" / 사신 "만해" */
export interface LiberationConfig {
  /** 고유 해방 전 이름·컷인·풀릴 때 문구 */
  baseName: string;
  baseCutin: string;
  baseEndText: string;
  /** 아란칼화 / 만해 구상화를 깬 뒤 버튼·상태 이름 */
  name: string;
  /** 해방하는 순간 짧은 컷인 한 줄 */
  cutin: string;
  /** 풀릴 때 로그 한 줄 (리스크 상승) */
  endText: string;
  /** 진화체 해방 이름 칸 (GDD 198장): 고유 해방(깬 뒤)에 쓰는 진화체 release 의 칸('name' = 레스렉시온 이름, 'final' = 만해 이름).
   *  지금 진화체에 이 칸이 없으면 깨도 고유 해방이 없다(사신 둔도 — base 그대로). 없으면 진화체와 상관없이 고유 해방 */
  formKey?: 'name' | 'final';
  /** 고유 해방 컷인 틀 (GDD 198장): {name}·{command}·{final} 을 진화체 release 값으로 채운다. 채울 값이 없으면 cutin */
  formCutin?: string;
  /** 진화체 표시 이름 칸 (GDD 220장 3): 진화체 release 의 이 칸이 있으면 언제나 그 이름이 진화체 이름(호로 = 레스렉시온 이름, 사신 = 참백도 이름 — 둘 다 'name').
   *  없으면 손으로 쓴 이름 / 자리 표시 그대로 */
  formNameKey?: 'name' | 'final';
}

/** 아란칼화 / 만해 구상화 (GDD 126장 3, C.220): 4단계부터 수련장에서 도전 — 필드의 대상 중 진짜를 찾아 이긴다(C.1008). 깨면 레스렉시온/만해 해금.
 *  lookChange = 깨는 순간 외형이 바뀌는가(호로 true, 사신 false) — artTier = 그때 쓰는 그림 단계 번호(1부터, 그림 키 char.<종족>.<n>·formLooks·genderLookFromTier 와 같은 수) */
export interface AscensionConfig {
  name: string;
  desc: string;
  /** 상대 이름 (전투 머리글) */
  foe: string;
  cutin: string;
  /** 깼을 때 두 줄 */
  completeText: [string, string];
  /** 고유 해방(레스렉시온/만해)이 없는 진화체일 때 desc·completeText 대신 쓰는 글 (C.1007 — 판정은 진화체 데이터, evolution hasUniqueLiberation) */
  noRelease: { desc: string; completeText: [string, string] };
  /** 도전 내용 (GDD 8-5, C.1008): 필드에서 진짜 찾기 — 규칙은 engine/ascensionTrial.ts, 여기는 글과 그림만 */
  trial: AscensionTrialConfig;
  lookChange: boolean;
  artTier?: number;
  /** 깬 뒤 그림 단계(artTier)의 단계 이름 (GDD 15절·17절 v6.036: 호로 5단계 = '아란칼') — 모델 고르기 목록의 'n단계 이름'. 없으면 ascension.name */
  lookName?: string;
  /** 깬 뒤 진화체 표시 이름을 진화체 release 의 이 칸으로 (GDD 198장: 호로 = 'name' 레스렉시온 이름). 없으면 표시 이름 그대로 */
  formNameKey?: 'name' | 'final';
}

/** 필드의 칼 한 자루: art = 칼 그림 키(모양·손잡이 색) · blade = 칼날 색(data/art/swordBlades.json) · weapon = 상대가 들 모델용 무기 id(뼈대 weapons — 없으면 기본 칼) */
export interface TrialSword {
  art: string;
  blade: string;
  weapon?: string;
  /** 땅에 묻히는 길이(칼 전체 길이 비율) — 없으면 plant.bury */
  bury?: number;
  /** 휜 칼을 바로 세우는 기울기(도, 좌우 뒤집으면 반대로) — 날이 땅에 비스듬히 눕지 않게 */
  lean?: number;
}

/** 칼이 꽂힌 모습 (GDD 8-5, C.1010): bury = 묻히는 길이 비율 · mark = 흙 자국(배경 땅 그림에서 오려 쓰는 자리 [x, y, 폭, 높이] = 그림 크기 비율 0~1, 보이는 폭 px) */
export interface TrialPlant { bury: number; mark?: { box: [number, number, number, number]; width: number } }

/** 아란칼화 / 만해 구상화 필드의 글·그림 (GDD 8-5, C.1008) */
export interface AscensionTrialConfig {
  /** 필드·전투 배경 (data/art/backgrounds.json 장면 id) */
  scene: string;
  /** 대상의 발·꽂힌 자리가 놓이는 바닥 [가장 뒤, 가장 앞] — 필드 아래에서 % (배경 그림의 바닥 안) */
  ground: [number, number];
  /** 상대 그림 = 적 그림 키(enemy.<foeLook>). swords 가 없으면 필드에 서 있는 모습도 이것 */
  foeLook: string;
  /** 필드에 꽂힌 칼 — 있으면 대상 = 칼. 손잡이 색(그림 키)·칼날 색이 서로 다 달라야 한다(tests/c1008) */
  swords?: TrialSword[];
  /** 칼이 꽂힌 모습 (swords 가 있으면 필수) */
  plant?: TrialPlant;
  /** 대상 하나의 이름 (읽어 주는 이름) */
  spot: string;
  /** 설명 창 첫 줄. {n} = 대상 수 */
  intro: string;
  /** 고른 대상에서 느껴지는 것: 구별 전 / 구별 뒤 진짜 / 구별 뒤 가짜 */
  same: string;
  real: string;
  fake: string;
  /** 구별되기 시작할 때 한 번 뜨는 안내 */
  hint: string;
  /** 가짜를 이겼을 때 짧은 알림 */
  beaten: string;
}

/** 환생 (GDD 22-1·22-7): 버튼·확인·연출 문구 */
export interface RebirthConfig {
  /** 버튼·화면 이름. 연출·확인·결과 문구는 종족 무관 src/data/rebirthCopy.json (C.866 — 옛 cutin·rebornText '1단계 호로부터 다시 시작' 폐기) */
  name: string;
}

/** 해방 수련 (GDD 22-4·22-5): 화면 제목·상대 이름·완료 문구·종목별 이름과 설명 (사신판 먹이사슬 = 영자 모으기·대허 피하기) */
export interface TrainingConfig {
  /** 수련장 카드 화면 한 줄 (GDD 8-9 v6.205 C.542 → v6.242 C.561 카드 3장): 훈련 인형 · 수련 · 아란칼화. 없으면 화면 기본 문구 */
  hall?: { practiceDesc: string; trainDesc: string; /** 수련장 카드 화면 아란칼화(구상화) 카드 한 줄 (GDD 8-9 v6.242, C.561) */ ascendDesc?: string };
  title: string;
  /** 본능(정령) 대결의 상대 */
  foe: string;
  completeText: string;
  /** 옛 미니게임 4종목 — 테스트 화면에서만 */
  games: Record<(typeof TRAINING_GAME_IDS)[number], { name: string; desc: string; shot?: string; prey?: string; predator?: string }>;
}

/** 장면 안 물건 자리 = 발 기준점(장면 %)·크기 배율. hidden = 숨김 (UI 배치 도구 GDD 175장: 지우기 대신 숨겨 둔다) */
export interface PropSpot { x: number; y: number; scale?: number; hidden?: boolean }

/** 새 물건 (UI 배치 도구 GDD 175장 3): 이름·아이콘(또는 그림 키)만 있고 기능은 없다 — 누르면 '준비 중'. 기능은 사용자가 설명하면 코딩 세션이 붙인다 */
export interface ExtraProp extends PropSpot {
  /** 장면 안에서 겹치지 않는 id (영문·숫자·-) */
  id: string;
  name: string;
  /** 자리표시 아이콘 (스프라이트 id, 예 i-special) */
  icon: string;
  /** 그림 키 (src/data/art/manifest.ts, 예 prop.extra-well). 없거나 그림이 없으면 아이콘 */
  art?: string;
}

/** 배경 보기 (UI 배치 도구 GDD 175장, C.275): cover 크기에 zoom 배(1 이상)를 곱하고, 남는 만큼을 x·y %(CSS background-position 과 같은 뜻, 50 = 가운데)로 민다 */
export interface SceneView { zoom: number; x: number; y: number }

/** 바닥 다각형: 좌표는 배경 그림 크기 대비 0~1(왼쪽 위 = 0,0), aspect = 그림 가로÷세로 (장면은 cover 로 깔려 그림 일부가 잘린다).
 *  view = 배경 확대·위치(없으면 cover·가운데) — 바닥은 그림 위의 영역이라 같이 움직인다 */
export interface RoomFloorConfig {
  aspect: number;
  poly: [number, number][];
  view?: SceneView;
}

/** 배경 보기 값 검사 (zoom 1~4, x·y 0~100) */
export const SCENE_VIEW_ZOOM = { min: 1, max: 4 } as const;
export function sceneViewOk(v: unknown): boolean {
  if (v === undefined) return true;
  const o = (v ?? {}) as Record<string, unknown>;
  return typeof o.zoom === 'number' && o.zoom >= SCENE_VIEW_ZOOM.min && o.zoom <= SCENE_VIEW_ZOOM.max
    && typeof o.x === 'number' && o.x >= 0 && o.x <= 100 && typeof o.y === 'number' && o.y >= 0 && o.y <= 100;
}

/** 메인 방 화면 설정 (GDD 16장). 모두 선택 항목이라 비워도 기본값(DEFAULT_ROOM)이 쓰인다 */
export interface RoomConfig {
  /** 방 모양: bha-room--<shape> 클래스 (CSS 가 모양을 정한다. 예 cave / room) */
  shape: string;
  /** 그림 키 (src/data/art/manifest.ts) */
  sceneArt: string;
  characterArt: string;
  /** 소품 표시 이름 */
  props: Record<RoomProp, string>;
  /** 바닥(걷는 면) 범위 (GDD 95장 A1): 방 배경 그림 안의 다각형. 모든 물건·캐릭터·펫의 발 기준점은 이 안으로만 놓인다 */
  floor: RoomFloorConfig;
  /** 소품 위치 = 발 기준점(물건 그림 아래 가운데): 장면 가로 %·세로 %, scale = 크기 배율 (기본 1, GDD 34-6·95장). 이름표는 발 아래에 붙는다. 바닥 밖이면 바닥 안으로 끌어 놓는다 */
  layout: Record<RoomProp, PropSpot>;
  /** 새 물건 (GDD 175장, 아이콘만·기능 없음) */
  extras?: ExtraProp[];
  /** 캐릭터 발 기준점 (장면 %, 기본 가운데 아래) */
  characterFoot: { x: number; y: number };
  /** 캐릭터 반응 말풍선 문구 (상태별 여러 개 중 무작위) */
  talk: Record<RoomTalk, string[]>;
}

export const DEFAULT_ROOM: RoomConfig = {
  shape: 'room',
  sceneArt: 'scene.room',
  characterArt: 'char.hollow',
  props: { altar: '수련장', book: '책장', chest: '상자', outside: '월드맵', rank: '진급 시험', hogyoku: '붕옥' },
  floor: { aspect: 2, poly: [[0, 0.46], [1, 0.46], [1, 1], [0, 1]] },
  layout: {
    book: { x: 76, y: 60, scale: 0.54 }, altar: { x: 76, y: 90, scale: 0.81 }, // 수련장 = 책장 바로 아래 (옛 진급 시험 자리, GDD 241-C 3)
    chest: { x: 26, y: 90, scale: 0.81 }, outside: { x: 9, y: 78, scale: 1 },
    hogyoku: { x: 37, y: 58, scale: 0.6 }, // 붕옥 아이콘 자리 (GDD 242장 2, provisional): 월드맵 물건과 캐릭터 사이 뒤쪽 — UI 배치 도구로 옮긴다
    rank: { x: 90, y: 70, scale: 0.81 }, // 방에 서지 않는다 (GDD 241-C 3: 수련장과 자리를 바꿔 값만 남김 — 옛 수련장 자리)
  },
  characterFoot: { x: 50, y: 80 },
  talk: {
    idle: ['…'], tired: ['피곤하다…'], risk: ['머리가 아프다…'], weak: ['아직 몸이 무겁다…'], collapsed: ['…일어설 수가 없다.'], happy: ['좋아!'], bondShy: ['…'], bondClose: ['또 와 줬구나.'], bondBest: ['기다리고 있었어.'], hungry: ['배고파하고 있었다.'],
    askPet: ['교감하고 싶어.'], askSleep: ['졸려…'], refusePet: ['건드리지 마.'], refuseSleep: ['자고 싶지 않다.'],
    spit: ['더는 못 먹어…', '퉤! …더는 못 먹어.'], // 먹이 뱉음 (GDD 109장 6, C.181)
    picky: ['같은 건 연달아 안 먹어.', '또 그거야? …다른 걸 줘.'], // 같은 먹이 거절 (GDD 234장 3, C.387)
    full: ['배부르다. 더는 안 들어가.', '지금은 배가 가득해.'], // 배부름 가득 — 먹이 그대로 (GDD 243장 6, C.411)
    foodLike: ['이거 좋아!', '맛있다!'], foodDislike: ['…이건 별로야.', '으, 싫은 맛이다.'], foodCheap: ['맛없어… 배고프니까 먹는 거야.', '…억지로 삼켰다.'], // 먹이 반응 (GDD 235장 2·3, C.387)
  },
};

/** 종족 설정의 room 에 빠진 값을 기본값으로 채운다. talkPack = 입은 말풍선 팩 id(GDD 25-11): 팩이 가진 키만 혼잣말 문구를 덮고, 없는 키는 기본 문구 */
export function roomOf(f: Pick<FactionConfig, 'room'> & Partial<Pick<FactionConfig, 'cosmetics' | 'rankBattleName'>>, talkPack?: string | null, roomKey?: string | null): RoomConfig {
  // 방 키 (GDD 12-4 v6.032, C.432 — 초월자마다 자기 방): 방 목록(src/data/rooms)의 배경·자리가 종족 방 위에 덮인다. 빈 칸은 종족 방 그대로
  const own = tryGetRoom(roomKey);
  const fr = f.room ?? {};
  const r = own ? { ...fr, sceneArt: own.sceneArt, ...(own.shape ? { shape: own.shape } : {}), layout: { ...fr.layout, ...own.layout }, ...(own.floor ? { floor: own.floor } : {}), ...(own.characterFoot ? { characterFoot: own.characterFoot } : {}), ...(own.extras ? { extras: own.extras } : {}) } : fr;
  const pack = talkPack ? f.cosmetics?.talkPacks?.[talkPack] : undefined;
  return {
    ...DEFAULT_ROOM,
    ...r,
    // 진급 시험 물건 이름 = 종족 설정 rankBattleName (GDD 174장 2) — room.props.rank 를 적었으면 그것
    props: { ...DEFAULT_ROOM.props, ...(f.rankBattleName ? { rank: f.rankBattleName } : {}), ...r.props },
    floor: r.floor ?? DEFAULT_ROOM.floor,
    layout: { ...DEFAULT_ROOM.layout, ...r.layout },
    characterFoot: r.characterFoot ?? DEFAULT_ROOM.characterFoot,
    talk: { ...DEFAULT_ROOM.talk, ...r.talk, ...pack },
  };
}

/** 시장 화면 설정 (GDD 130장 3, 옛 127장 장터): 월드맵 → 시장. 이름 = market.name (두 종족 모두 '시장') */
export interface MarketConfig {
  /** 시장 이름 (GDD 130장 3) */
  name: string;
  /** 장면 모양: bha-room--<shape> 클래스 (CSS 가 임시 배경 모양을 정한다) */
  shape: string;
  /** 배경 그림 키 (비어 있으면 임시 배경, 그림은 사용자 대기) */
  sceneArt: string;
  /** 자리 표시 이름 */
  props: Record<MarketSpot, string>;
  /** 상점 4곳을 함께 부르는 이름 — 방 [상점] 버튼·고르는 창 제목 (GDD 150장 2) */
  shopsLabel: string;
  /** 바닥(걷는 면) 범위 — 방과 같은 규칙 */
  floor: RoomFloorConfig;
  /** 자리 발 기준점 (장면 %) */
  layout: Record<MarketSpot, PropSpot>;
  /** 새 물건 (GDD 175장, 아이콘만·기능 없음) */
  extras?: ExtraProp[];
  /** 월드맵 물건 발 기준점 (GDD 158장 3): 방의 월드맵 물건(room.props.outside)과 같은 물건 — 누르면 월드맵으로 나간다 */
  exit: PropSpot;
}

export const DEFAULT_MARKET: MarketConfig = {
  name: '시장',
  shopsLabel: '상점',
  shape: 'market',
  sceneArt: 'scene.market',
  props: { spa: '온천', shop: '소모품 상점', gearShop: '장비 상점', skinShop: '영옥 상점', traitShop: '뽑기 상점' /* 사용자 2026-12-22: 옛 스킨 상점 → 영옥 상점, 옛 영옥(가챠) 상점 → 뽑기 상점 */, smith: '대장장이', wanderer: '우라하라' },
  // 바닥 = 장면 30% 아래 전부 (GDD 155장 1 — 화면 전체를 쓰게 옛 50% 에서 올림)
  floor: { aspect: 2, poly: [[0, 0.3], [1, 0.3], [1, 1], [0, 1]] },
  // 방처럼 장면 곳곳에 (GDD 158장 3): 뒤(위)는 작게, 앞(아래)은 크게 — 앞뒤 깊이로 화면 전체를 쓴다. 왼쪽 앞 = 월드맵 물건(exit, 방과 같은 자리).
  // 온천(spa)은 장터에 안 서고 이름만 쓴다 (153장 1). 우라하라는 와 있을 때만 가운데
  layout: {
    shop: { x: 40.3, y: 79, scale: 0.9 }, gearShop: { x: 54.7, y: 39.5, scale: 0.88 }, skinShop: { x: 80.8, y: 41.6, scale: 1.01 },
    // 사용자 2026-11-03: 특성 상점 ×0.8 · 우라하라 ×1.2 · 대장장이 '너무 왼쪽' → 가운데쯤 (C.254)
    traitShop: { x: 88.2, y: 85.2, scale: 1.15 }, smith: { x: 64.9, y: 84.1, scale: 1.23 },
    spa: { x: 22, y: 92, scale: 0.7 }, wanderer: { x: 19.8, y: 45.5, scale: 1.05 }, // 자리·크기 = 사용자가 UI 배치 도구로 호로 기준 잡은 값, 두 종족 공통 (2026-11-03 11:02, C.263)
  },
  exit: { x: 7.5, y: 83.1, scale: 0.64 },
};

/** 종족 설정의 market 에 빠진 값을 기본값으로 채운다 */
export function marketOf(f: Pick<FactionConfig, 'market'>): MarketConfig {
  const m = f.market ?? {};
  return {
    ...DEFAULT_MARKET,
    ...m,
    props: { ...DEFAULT_MARKET.props, ...m.props },
    floor: m.floor ?? DEFAULT_MARKET.floor,
    layout: { ...DEFAULT_MARKET.layout, ...m.layout },
    exit: m.exit ?? DEFAULT_MARKET.exit,
  };
}

/** 월드맵 설정 (GDD 130장 2, C.204): 하이앵글 지도 한 장 + 장소 3개. 이름 = 종족 설정 worldmap.name (호로 '웨코문도' / 사신 '소울 소사이어티') */
export interface WorldMapConfig {
  name: string;
  /** 장면 모양: bha-room--<shape> (그림 없을 때 임시 배경) */
  shape: string;
  /** 배경 그림 키 (비어 있으면 임시 배경, 그림은 사용자 대기) */
  sceneArt: string;
  floor: RoomFloorConfig;
  /** 장소 발 기준점 (장면 %) */
  layout: Record<WorldPlace, PropSpot>;
  /** 새 물건 (GDD 175장, 아이콘만·기능 없음) */
  extras?: ExtraProp[];
  /** 캐릭터 발 기준점 (처음 = 홈 옆) */
  characterFoot: { x: number; y: number };
  /** 모험 장소 이름 (옛 방 모험 문 이름 room.props.door 를 옮김, GDD 137장 3) */
  adventureName: string;
  /** 온천 장소 이름 (GDD 153장 1: 시장 안 칸 → 월드맵 장소) */
  spaName: string;
  /** 모험 첫 화면 [무한 모험] 카드 장면 그림 키 (GDD 6-2) */
  endlessArt: string;
}

export const DEFAULT_WORLDMAP: WorldMapConfig = {
  name: '월드맵',
  shape: 'worldmap',
  sceneArt: 'scene.worldmap',
  // 땅 = 화면 전체 (GDD 155장 1). 맨 위 띠(장면 16%)는 [둥지로]·지도 이름이 겹치는 자리라 장소를 두지 않는다
  // 장소 6곳 (158장 1 수련장 추가): 위 줄 온천·시장·탑, 아래 줄 홈·수련장·모험 — 서로 겹치지 않게 펼침
  floor: { aspect: 2, poly: [[0, 0.16], [1, 0.16], [1, 1], [0, 1]] },
  layout: {
    // 사용자 2026-11-03: 홈(대원실 그림)·탑·온천 ×1.2 (C.254)
    // 자리·크기 = 사용자가 UI 배치 도구로 잡은 호로 값 (C.263 → C.264 모험·탑 → C.270 홈 → C.278 배경과 함께 전부, 2026-11-04 03:31). 사신은 shinigami.json worldmap.layout 으로 따로 (2026-11-04 00:19)
    home: { x: 47.2, y: 65.4, scale: 1.61 }, market: { x: 65, y: 39.6, scale: 0.98 }, rank: { x: 67.6, y: 86.4, scale: 0.86 }, // rank = 옛 수련장 자리 (GDD 241-C 3)
    adventure: { x: 19.1, y: 89.7, scale: 0.9 }, tower: { x: 22.1, y: 44.3, scale: 1.28 }, spa: { x: 85.6, y: 58.9, scale: 1.41 },
  },
  characterFoot: { x: 32, y: 90 },
  adventureName: '모험',
  spaName: '온천',
  endlessArt: 'dangai',
};

/** 종족 설정의 worldmap 에 빠진 값을 기본값으로 + 장소 이름 (홈 = nestName, 시장 = 시장 이름, 번호 쟁탈전·진급 시험 = room.props.rank(rankBattleName), 모험 = worldmap.adventureName, 탑 자리 = 특수던전 이름 specialDungeonLabels(GDD 6-16 v6.017), 온천 = worldmap.spaName) */
export function worldMapOf(f: Pick<FactionConfig, 'market' | 'worldmap' | 'nestName' | 'tower' | 'room' | 'specialDungeon'>): WorldMapConfig & { places: Record<WorldPlace, string> } {
  const w = f.worldmap ?? {};
  return {
    ...DEFAULT_WORLDMAP,
    ...w,
    floor: w.floor ?? DEFAULT_WORLDMAP.floor,
    layout: { ...DEFAULT_WORLDMAP.layout, ...w.layout },
    characterFoot: w.characterFoot ?? DEFAULT_WORLDMAP.characterFoot,
    places: { home: f.nestName, market: marketOf(f).name, rank: roomOf(f).props.rank, adventure: w.adventureName ?? DEFAULT_WORLDMAP.adventureName, tower: specialDungeonLabels(f).name, spa: w.spaName ?? DEFAULT_WORLDMAP.spaName },
  };
}

/** 첫 시작 탄생 연출 단계 (GDD 74장): 공통 단계 재생기가 아는 효과 낱말. 종족은 이 낱말을 순서대로 나열할 뿐이다 */
export const BIRTH_FX_KINDS = ['orb', 'flicker', 'chain', 'burn', 'flash', 'flames', 'reveal'] as const;
export type BirthFxKind = (typeof BIRTH_FX_KINDS)[number];
/** 연출에 쓰는 색 역할 → 디자인 토큰 이름(--bha-…) */
export const BIRTH_FX_COLORS = ['orb', 'glow', 'chain', 'ember', 'flame', 'flameEdge', 'flash'] as const;
export type BirthFxColor = (typeof BIRTH_FX_COLORS)[number];
export interface BirthFxStep {
  fx: BirthFxKind;
  /** 이 단계 길이(ms) */
  ms: number;
  /** flicker = 깜빡임 횟수, chain/burn = 고리 수 (없으면 기본값) */
  count?: number;
}
export interface BirthFx {
  steps: BirthFxStep[];
  colors: Partial<Record<BirthFxColor, string>>;
  /** 도트 탄생 연출 (사용자 2026-11-23 "픽셀fx 기반으로 다시 만들어줄래?"): 있으면 public/fx/<fx> 시트 한 장을 화면 가득 재생하고,
   *  시트를 못 받았거나 움직임 줄이기면 위 steps(CSS)로. revealMs = 캐릭터가 드러나기 시작하는 때.
   *  screen 'self' = 시트가 연출 화면 바탕을 직접 칠하고 구멍을 내 걷는다(연출 층 바탕 투명), 'layer' = 연출 층 바탕 위에 재생. fadeOutMs = 끝에 연출 층 전체를 이만큼 페이드아웃 */
  pixel?: BirthPixelFx;
}
export interface BirthPixelFx {
  fx: string;
  revealMs: number;
  screen: 'self' | 'layer';
  fadeOutMs?: number;
}
/** 도트 진화 연출 (사용자 2026-11-25 "진화 연출은 기존 진화체였다가 이펙트 나오고 임팩트 나오는 타이밍 맞춰서 다음 진화체 모델이 나오게"):
 *  public/fx/<fx> 시트를 진화체 몸 가운데(무기 빼고)에 맞춰 재생. swapMs 에 지금 진화체 → 다음 진화체로 바뀐다.
 *  whiten = [하얘지기 시작, 다 하얘짐, 바뀐 뒤 원래 색으로 돌아오는 시간] ms (사신: 몸이 점점 하얘지다 다음 진화체로) */
export interface EvolvePixelFx {
  fx: string;
  swapMs: number;
  whiten?: [number, number, number];
  /** 진화체 종류(form.label.kind)별 특수 진화 연출 (사용자 2026-11-30 "진화체별 진화 애니 … 바스트로데 특수 진화만 적용 · 일단 허무랑 사냥꾼부터"):
   *  있으면 그 종류로 진화할 때 이 시트를 화면 가득(모델 없이) 틀고, 끝나면 새 진화체가 나온다. 없는 종류 = 위 일반 연출 */
  byKind?: Record<string, { fx: string }>;
  /** 진화체 id 별 특수 진화 연출 (사용자 2026-11-30 "혈은, 그 일본식 문 …") — 종류(kind)로 못 가르는 진화체(4단계 혈 등). byKind 보다 먼저 */
  byForm?: Record<string, { fx: string }>;
}

export interface FactionConfig {
  id: string;
  /** 튜토리얼 각본 전투 (GDD 13절 v6.243 '튜토리얼 각본 전투의 블록 = 호로 탄 / 사신 참', C.562): blockFamily = ④ 위기 블록·⑧ 체인 블록의 계열 id(families 안). 없으면 엔진 옛 규칙(출현표 기본 블록 계열) */
  tutorial?: { blockFamily?: string };
  /** 화면 표시 이름 */
  name: string;
  /** UI 테마 이름: 루트 data-bha-theme 값 (src/ui/bha/design-system/theme-<이름>.css 가 정의). 종족 id 로 분기하지 않고 이 값을 쓴다 */
  theme: string;
  /** 종족 고르기 화면의 큰 아이콘 (GDD 19-4): 이모티콘 한 개. 비우면 이름 첫 글자 */
  emblem?: string;
  /** 종족 로고 그림 키 (GDD 50): public/art/<키>.png|webp, 단색 투명 그림 — 알파만 쓰고 테마 글자색으로 칠한다. 없으면 로고 자리를 비운다 */
  logo?: string;
  /** 첫 시작 탄생 연출 (GDD 74장, C.126): 단계 목록 + 색 토큰. 없으면 연출 없음 */
  birthFx?: BirthFx;
  /** 도트 진화 연출 (EvolvePixelFx). 없으면 옛 진화 연출(빛 속에서 드러남)만 */
  evolveFx?: EvolvePixelFx;
  /** 새 세이브 시작 외형 후보 (GDD 51): 스킨 id 목록. 기본 외형과 함께 균등 추첨한다. 없거나 비면 기본 외형만 */
  startLooks?: string[];
  /** 시작 스킨 (GDD 15절 '시작 모습', C.850): null·없음 = 없음. 있으면 새 세이브는 추첨(startLooks) 없이 이 스킨을 보유·장착하고 시작한다. 없으면 startLooks 추첨(없으면 기본 외형) */
  startSkin?: string | null;
  /** 단계 외형 표 (GDD 53): 단계 번호(문자열) → 진화 순간 노력치 순위로 고르는 스킨 id. stat = 1위 능력치별, pairs = 1·2위 쌍(순서 무관, 먼저 판정). 없으면 기존 단계 그림 */
  /** 진화체 외형 표 (GDD 54): 진화체 id → 스킨 id 목록(둘 이상이면 진화 때 하나를 뽑아 look 에 고정). tierLooks 보다 먼저 본다. 없으면 tierLooks → 기존 단계 그림 */
  formLooks?: Record<string, string[]>;
  /** 성별 외형이 갈리는 첫 단계 번호 (GDD 114장 2, 1부터): 이 단계부터 여성은 여성 그림(그림 키 + `.f`)을 찾는다. 그 전 단계는 남녀 같은 그림. 없으면 외형이 갈리지 않는다 */
  genderLookFromTier?: number;
  /** forms = 진화체 id → 외형(능력치보다 먼저 — 히든 진화체), elementSuffix = 이 속성의 진화체는 외형 id 뒤에 속성 id 를 붙인다(속성 색, GDD 240장 — 예 wyrmwater) */
  /** 숨은 모습 (GDD 241-C 4, C.406): 그 단계로 진화하는 순간 조건을 채웠으면 단계 외형 대신 이 외형 + 보너스(세이브 전체에서 처음 1번만). 없는 종족은 비운다 — 엔진에 종족 분기 없음 */
  specialLooks?: SpecialLookDef[];
  /** 캐릭터 스킨 진화체 중분류 (GDD 5절 '캐릭터 스킨 분류' v6.044): 이름 + 묶는 단계(1부터). 없으면 단계 이름(tierNames + 깬 뒤 그림 단계 ascension.lookName)마다 한 칸.
   *  진화체별로 외형이 같은 종족(사신)은 여기에 적는다. 초월자 칸은 엔진이 끝에 붙인다 */
  skinGroups?: { id: string; name: string; tiers: number[] }[];
  /** 그림이 같은 단계 스킨 묶음 (GDD 5-2): 이 단계들의 스킨 카드를 하나로 합치고 이름을 name 으로. 어느 한 단계만 되어 봤어도 가진 것. 단계 그림이 갈리면 이 줄만 지우면 다시 나뉜다 */
  tierSkinMerge?: { name: string; tiers: number[] }[];
  /** 색 고르는 기본 스킨 (GDD 15절 '시작 모습·색 고르기', C.875): 스킨 창에 카드 하나(name) — 누르면 색 칩 줄. colors 하나 = 스킨 하나(skin id, 그림 rig).
   *  element 가 있는 색은 그 속성 누적 흡수(lifeElementAbsorbs)가 기준(BALANCE.provisional.skinUnlock)에 닿아야 열린다(잠긴 칩). 없으면 처음부터 열림(시작 스킨). null = 이 묶음 없음 */
  skinColors?: SkinColorsDef | null;
  /** lookUnit (GDD 8-5 v6.096, C.470) = 이 단계 진화체의 정체성·도감 칸 = 외형 모델(속성은 그 모델의 색 변형). name = 이름 틀({model} 모델 이름 · {tier} 단계 이름).
   *  능력치 모델 칸(stat·pairs)에만 이름 틀을 쓰고, forms 로 정한 칸(히든)은 진화체 이름 그대로. 없으면 지금처럼 진화체 id 단위 */
  tierLooks?: Record<string, { stat: Partial<Record<StatId, string>>; pairs?: { stats: [StatId, StatId]; look: string }[]; forms?: Record<string, string>; elementSuffix?: string[]; lookUnit?: { name: string } }>;
  /** 육성 4단계 이름 (GDD 126장 확정 1, C.220) */
  tierNames: [string, string, string, string];
  /** 등급 번호 1~10 의 표시 이름 (GDD 21-1, [0] = 1번). 엔진은 번호만 다룬다 */
  rankNames: string[];
  /** 번호가 없는 상태의 표시 이름 (GDD 21-1 v4.4, 호로 "무번호") */
  unrankedName: string;
  /** 등급 한 칸을 부르는 낱말 (호로 번호 / 사신 석차) — 도움말 등 공용 문구용 (C.74) */
  rankUnitName: string;
  /** 등급전 이름과 결과 문구 ({rank} = 얻은 번호의 표시 이름). 오르는 방식은 양쪽 동일, 차이는 문구뿐 (GDD 21-1) */
  rankBattleName: string;
  rankWinText: string;
  rankLoseText: string;
  /** 번호 쟁탈전·진급 시험 상대 규칙의 표시 이름 (GDD 11-2, 규칙 id → 이름, 사신 이름은 provisional). 규칙 내용 = data/ranks/rules.json */
  duelRuleNames: Record<string, string>;
  /** 전투 v2 블록 표시 이름 (GDD 3-5, v0.6 에서 tileNames 를 대체): 스킬 블록 / 공허 블록. SP 필살 블록 이름(specialBlockName)·SP 게이지 이름(spName)은 C.118 에 삭제 (GDD 66장) */
  skillBlockName: string;
  voidBlockName: string;
  /** 체인 표기 (예: "체인") */
  chainName: string;
  /** 스킬 블록 역할 → 종족별 표시 이름 (공격 / 막기 / 회복) */
  roleNames: Record<BlockRole, string>;
  /** 리스크 게이지 이름 (GDD 5장) */
  riskGaugeName: string;
  /** 흡수 행위 이름 (GDD 4장) */
  absorbActionName: string;
  /** 흡수 갈래 버튼 이름 (GDD 158장 6): both = 특성 + 노력치, trait = 특성만, stat = 노력치만, none = 놓아주기. 호로 포식/속성 포식/능력치 포식/놓아주기 · 사신 정화 흡수/속성 흡수/능력치 흡수/놓아주기 */
  absorbModeNames: Record<'both' | 'trait' | 'stat' | 'none', string>;
  slotLocation: SlotLocation;
  /** 흡수로 본체 외형이 변하는가 (호로 true, 사신 false) */
  appearanceChange: boolean;
  /** 패배 상태 이름 (GDD 1장) */
  defeatStateName: string;
  /** 육성 1단계부터 쓰는 기본 기술 이름: 호로=본체 능력, 사신=시해 (GDD 4장). 슬롯에 skill 특성이 없을 때 나오는 기본 블록 이름 */
  basicSkillName: string;
  /** 배부름 게이지 이름 (C.63, GDD 28장 10번): 화면은 허기를 뒤집어 "가득 → 줄어듦"으로 보인다 */
  fullnessName: string;
  /** 흡수 특성 슬롯 이름 (슬롯 위치 slotLocation 과 짝): 본체 슬롯 / 참백도 슬롯 */
  slotName: string;
  /** 계통 보너스 표기: 호로 계열 기술 강화 / 사신 참백도 속성 확정 (GDD 4장, 효과 수치는 엔진 공통) */
  lineageBonusName: string;
  /** 특성 종류 표기 (GDD 4장): 기술·시해 능력 / 패시브 / 외형·참백도 파츠 */
  traitKindNames: Record<'skill' | 'passive' | 'part', string>;
  /** 리스크 폭주(호로화) 연출 문구 */
  breakthroughText: string;
  /** 폭주(호로화) = 폭주 상태 이름 (GDD 23-2): 호로 "폭주", 사신 "호로화" (GDD 102-5). 원정·전투 화면 상태 칩과 결과 화면에 쓴다 */
  frenzyName: string;
  /** 사냥터 이름 (GDD 6장) */
  huntingGroundName: string;
  /** 사냥터별 이름·한 줄 설명 (GDD 24-2, 자리 표시): 사냥터 id(src/data/grounds) → 표시. 없는 사냥터는 huntingGroundName + 번호 */
  huntingGrounds?: Record<string, { name: string; desc?: string; bg?: string }>;
  /** 스토리 모험 지역·챕터 이름 덮어쓰기 (GDD 6-2 v6.648, C.930 — 없으면 공용 adventure/chapters.json 이름). 검사 = data/factions collectFactions */
  storyNames?: StoryNames;
  /** 등급전·보스전 무대 배경 장면 id (GDD 34-1, src/data/art/backgrounds.json). 없으면 그 사냥터 배경 / 임시 배경 */
  arenaBg?: string;
  /** 원정 난이도 표시 문구 (GDD 32-1 9번, C.75): 이름·★ 글자·"권장" 표시·잠김 문구({tier} = 열리는 단계 번호). 없으면 기본 문구 (difficultyLabels) */
  difficulty?: { name?: string; star?: string; recommended?: string; locked?: string; peak?: string; peakFoe?: string };
  /** 도전의 탑 문구 (GDD 36장, C.85): 이름·층 표시({n})·꼭대기 보스 이름·잠김 문구·한 줄 설명. 없으면 기본 문구 (towerLabels) */
  tower?: Partial<TowerLabels> & { starGrounds?: Record<string, string> };
  /** 특수던전 (GDD 6-16 v6.017 → v6.246, C.427·C.564): 월드맵 장소 이름·한 줄 설명·탭 이름·요일던전(던전 id → 이름·그림 장면 id)·보스전 그림(보스 칸 id → 장면 id). 없으면 기본 (specialDungeonLabels) */
  specialDungeon?: Partial<Omit<SpecialDungeonLabels, 'tabs' | 'daily' | 'bossArt' | 'tickets' | 'raids'>> & { tabs?: Partial<SpecialDungeonLabels['tabs']>; daily?: Record<string, { name?: string; art?: string }>; bossArt?: Record<string, string>; tickets?: Partial<SpecialDungeonLabels['tickets']>; raids?: Record<string, { name?: string; desc?: string; art?: string }> };
  /** 원정 걷기 애니메이션 이름 슬롯 (GDD 17-1): 화면이 bha-walker--<이름> 클래스를 붙이고 CSS 가 모양을 정한다. 비우면 'plain' */
  walkAnim?: string;
  /** 공격 계열 목록과 단계별 기술 (GDD 17-3). 특성 family 가 가리키는 계열은 모두 여기 있어야 한다 */
  families: FamilyConfig[];
  /** 1단계(진화 전) 체인 묶음 상한 (GDD 19-2). 비우면 DEFAULT_MAX_CHAIN. 진화체 maxChain 이 있으면 그쪽이 우선 */
  maxChain?: number;
  /** 1단계(진화 전) 종족값 (GDD 20-4). 합계는 BALANCE.provisional.stats.tierTotals[0] */
  baseStats: Stats;
  /** 상성 표시 문구 (GDD 20-2): 강할 때 / 약할 때 */
  matchupText: { strong: string; weak: string };
  /** 진화 임박 알림 문구 (GDD 20-5 v4.1): 남은 걸음 20% / 10% 순간 한 번씩 */
  evolutionNearText: [string, string];
  /** 둥지 / 대원실 (GDD 7장) */
  nestName: string;
  /** 둥지 행동 이름 (GDD 7장): 먹이 / 재우기 / 교감(참백도 손질) */
  nestActions: Record<NestAction, string>;
  /** 이름 칸을 비우고 시작할 때 고르는 무작위 이름 (GDD 13절 v6.414, 사용자 2026-12-07 "이름 없이 시작하면 걍 랜덤이름으로 … 호로는 스페인식 사신은 일본식"): 30개, 이름 규칙(playerName) 안. 원작 고유명 제외 */
  randomNames?: string[];
  /** 홈 독 버튼에 쓰는 짧은 이름 (GDD 100장 #14, 4글자 안팎). 없는 행동은 nestActions */
  nestActionsShort?: Partial<Record<NestAction, string>>;
  /** 먹이 묶음 이름 (GDD 176장 3): 결과 '얻은 …'·가진 것 '…:' 등 화면 글자 — 호로 '먹이' / 사신 '식량' */
  foodGroupName: string;
  /** 종족 선택 카드 아래 한 줄 소개 (GDD 100장 #6 → 129장 2 에서 뺐다가 193장 10 C.304 에서 다시 보임). 없으면 생략 */
  tagline?: string;
  /** 종족 고르기 확인 창 본문 (GDD 193장 10, C.304): 이 종족이 무엇을 하는지 2문장. 자리표시자 = 도움말 helpVars. 없으면 본문 없음 */
  pickNote?: string;
  /** 먹이 종류 이름 (GDD 18-2, 임시) */
  foodNames: Record<FoodId, string>;
  /** 이 종족이 쓰는 펫 id 목록 (GDD 9-4 v6.256, C.569 — 모델 없는 펫 삭제: 사신은 pet-seek 없음). 얻는 길·보유 목록·데리고 가기는 이 안에서만 */
  pets: string[];
  /** 펫 이름 (GDD 90장, 가칭): 펫 id → 이름 (pets 의 펫마다) */
  petNames: Record<string, string>;
  /** 노력치 책 이름 (GDD 8-1 v6.266, C.582, 가칭): 능력치 id → 책 이름 ('생명의 서' 등 — 종족마다 다른 이름은 여기서) */
  evBookNames: Record<StatId, string>;
  /** 펫 그림 키 바꿔치기 (GDD 9-4, C.477): 펫 id → 그림 키. 없으면 펫 데이터의 art. 같은 펫이 종족마다 다른 동물이라 그림도 종족 설정에서 정한다 */
  petArt?: Record<string, string>;
  /** 장비 칸 이름 (GDD 91장 1번, 가칭): 무기·방어구·장신구 1·2·3 → 이름 (신발 삭제 — GDD 9-1 v6.384). 장비 종류 이름은 그 종류의 첫 칸 이름 */
  gearSlotNames: Record<GearSlot, string>;
  /** 고유 무기 이름 (GDD 9-1 v6.269, C.583 · C.763 확정 — 사신 참백도(가칭) · 호로 레스렉시온(사용자 2026-12-09)): 가방 무기 탭·무기 능력 창 제목·문구 (C.595 — 옛 장비 무기 칸) (사신 참백도·호로 레스렉시온) */
  weaponName: string;
  /** 무기 강화 재화 이름 (GDD 9-1 v6.269 제련석 — 가칭, 종족별 이름은 종족 설정) */
  refineStoneName: string;
  /** 무기 부위 이름 (GDD 9-1 v6.297, C.595): 엔진 키 handle·guard·blade·engrave → 표시 이름. 두 종족 같은 이름 손잡이·코등이·칼날·각인 (v6.298 사용자 확정 — 호로도 4단계부터 칼) */
  weaponParts: Record<'handle' | 'guard' | 'blade' | 'engrave', string>;
  /** 무기 부위 그림 키 바꿔치기 (GDD 9-1, C.761): 부위 → 그림 키. 없으면 공용 키 weapon.<부위>. 종족마다 다른 칼날 그림(사신 먹색 · 호로 흰 칼날)을 종족 설정에서 정한다 */
  weaponPartArt?: Partial<Record<'handle' | 'guard' | 'blade' | 'engrave', string>>;
  /** 무기 탭 메인 칼 그림 키 (GDD 9-1, C.761): 카타나 도트 그림(옆모습 212×32 — 손잡이·코등이 옆면·하바키·칼날). 없으면 칼 실루엣 */
  weaponArt?: string;
  /** 진화체 전용 칼 그림 (GDD 9-1, C.922 — 사용자 2026-12-17 "이 칼날들은 특정 진화체만 가지고 있는거임"): 진화체 id → { katana: 메인 칼 그림 키, blade: 칼날 부위 그림 키 }.
   *  지금 전투 진화체(combatEvolutionOf)가 여기 있으면 weaponArt·weaponPartArt 대신 이 그림. 칼 색 = 종족(사신 먹색 · 호로 흰색). 배정은 임시(provisional).
   *  C.990 (사용자 2026-12-29 "모든 칼의 코등이는 달라야해 … 손잡이는 색만"): 진화체마다 guard = 코등이 확대 그림, handle = 손잡이(끈 색) 확대 그림 — blade 는 전용 칼날이 있는 진화체만 */
  weaponFormArt?: Record<string, { katana: string; blade?: string; guard?: string; handle?: string }>;
  /** 장비 화면 문구 (GDD 108장 6번): 화면·방 버튼 이름(title), 소모품 칸 이름(battleSlot). 없으면 '장비'·'소모품' */
  gearScreen?: { title?: string; battleSlot?: string };
  /** 사망 이유 문장 (GDD 3-6 v6.605, C.894 provisional): 부활 확인 창 첫 줄. 이유는 런 로그에서 읽는다(deathReasonOf) — unknown = 기록 없음(옛 세이브) */
  deathReasons: Record<DeathReason | 'unknown', string>;
  /** 해방 (GDD 22-5): 이름·컷인·풀릴 때 문구 */
  liberation: LiberationConfig;
  ascension: AscensionConfig;
  /** 해방 수련 (GDD 22-5): 제단 화면·4종목 문구 */
  training: TrainingConfig;
  /** 환생 (GDD 22-7): 버튼 이름·연출 문구 */
  rebirth: RebirthConfig;
  /** 상점 꾸밈의 종족 표시 이름·말풍선 팩 문구 (GDD 25-11): names = 품목 id → 표시 이름(방 테마·말풍선 팩·키링), talkPacks = 팩 id → 방 혼잣말 키별 문구(없는 키는 기본 문구),
   *  keyringShapes = 키링 품목 id → 그림 모양 키(GDD 27장, 없으면 품목의 look) */
  cosmetics?: { names?: Record<string, string>; talkPacks?: Record<string, Partial<Record<RoomTalk, string[]>>>; keyringShapes?: Record<string, string> };
  /** 메인 방 화면: 방 모양·소품 이름·위치·그림 키·반응 문구 (GDD 16장). 없으면 기본값 */
  room?: Partial<Omit<RoomConfig, 'props' | 'layout' | 'talk'>> & { props?: Partial<RoomConfig['props']>; layout?: Partial<RoomConfig['layout']>; talk?: Partial<RoomConfig['talk']> };
  /** 장터 화면 (GDD 127장 2): 비우면 기본값(DEFAULT_MARKET) */
  market?: Partial<Omit<MarketConfig, 'props' | 'layout'>> & { props?: Partial<MarketConfig['props']>; layout?: Partial<MarketConfig['layout']> };
  /** 월드맵 (GDD 130장 2): 비우면 기본값(DEFAULT_WORLDMAP) */
  worldmap?: Partial<Omit<WorldMapConfig, 'layout'>> & { layout?: Partial<WorldMapConfig['layout']> };
}

function isString(v: unknown): v is string {
  return typeof v === 'string' && v.length > 0;
}

function isRec(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isStringTuple(v: unknown, n: number): boolean {
  return Array.isArray(v) && v.length === n && v.every(isString);
}

/** 모르는 JSON 을 종족 설정으로 검증한다. 문제가 있으면 무엇이 틀렸는지 담아 던진다 */
/** 새 물건 목록 검사 (GDD 175장): [{ id, name, icon, art?, x, y, scale?, hidden? }], id 겹침 금지 */
export function extrasErrors(where: string, v: unknown): string[] {
  if (v === undefined) return [];
  if (!Array.isArray(v)) return [`${where}.extras: 목록이어야 한다`];
  const errs: string[] = [];
  const seen = new Set<string>();
  v.forEach((e: unknown, i) => {
    const o = (e ?? {}) as Record<string, unknown>;
    const ok = typeof o.id === 'string' && /^[a-z0-9-]+$/.test(o.id) && typeof o.name === 'string' && o.name.trim() !== '' && typeof o.icon === 'string' && o.icon !== ''
      && (o.art === undefined || typeof o.art === 'string') && typeof o.x === 'number' && typeof o.y === 'number' && o.x >= 0 && o.x <= 100 && o.y >= 0 && o.y <= 100
      && (o.scale === undefined || (typeof o.scale === 'number' && o.scale > 0)) && (o.hidden === undefined || typeof o.hidden === 'boolean');
    if (!ok) errs.push(`${where}.extras[${i}]: { id(영문 소문자·숫자·-), name, icon, art?, x, y(0~100), scale? } 이어야 한다`);
    else if (seen.has(o.id as string)) errs.push(`${where}.extras[${i}]: id 겹침 ${String(o.id)}`);
    else seen.add(o.id as string);
  });
  return errs;
}

/** 사망 이유 (GDD 3-6 v6.605, C.894): time = 빈사 시간이 다 됨 · hp = 빈사 중 전투에서 져 체력 0 · exhausted = 빈사 중 모험에서 배부름이 바닥나 쓰러짐 · abandoned = 빈사 중 이어 하지 못한 모험(패배 정산) */
export const DEATH_REASONS = ['time', 'hp', 'exhausted', 'abandoned'] as const;
export type DeathReason = (typeof DEATH_REASONS)[number];

export function parseFactionConfig(raw: unknown): FactionConfig {
  const errors: string[] = [];
  const r = (raw ?? {}) as Record<string, unknown>;
  for (const k of ['id', 'name', 'theme', 'riskGaugeName', 'absorbActionName', 'defeatStateName', 'huntingGroundName', 'basicSkillName', 'nestName', 'fullnessName', 'foodGroupName', 'slotName', 'lineageBonusName', 'breakthroughText', 'frenzyName', 'skillBlockName', 'voidBlockName', 'chainName', 'unrankedName', 'rankUnitName', 'rankBattleName', 'rankWinText', 'rankLoseText']) {
    if (!isString(r[k])) errors.push(`${k}: 비어 있지 않은 문자열이어야 한다`);
  }
  const amn = (r.absorbModeNames ?? {}) as Record<string, unknown>;
  for (const k of ['both', 'trait', 'stat', 'none']) if (!isString(amn[k])) errors.push(`absorbModeNames.${k}: 비어 있지 않은 문자열이어야 한다`);
  if (!isStringTuple(r.tierNames, 4)) errors.push('tierNames: 문자열 4개여야 한다');
  if (!isStringTuple(r.rankNames, RANK_NAME_COUNT)) errors.push(`rankNames: 문자열 ${RANK_NAME_COUNT}개여야 한다 (번호 1~${RANK_NAME_COUNT})`);
  if (!isRec(r.duelRuleNames) || !Object.values(r.duelRuleNames).every(isString)) errors.push('duelRuleNames: 규칙 id → 이름 표여야 한다');
  const rn = (r.roleNames ?? {}) as Record<string, unknown>;
  for (const role of BLOCK_ROLES) {
    if (!isString(rn[role])) errors.push(`roleNames.${role}: 비어 있지 않은 문자열이어야 한다`);
  }
  const tk = (r.traitKindNames ?? {}) as Record<string, unknown>;
  for (const k of ['skill', 'passive', 'part']) {
    if (!isString(tk[k])) errors.push(`traitKindNames.${k}: 비어 있지 않은 문자열이어야 한다`);
  }
  const na = (r.nestActions ?? {}) as Record<string, unknown>;
  for (const a of NEST_ACTIONS) {
    if (!isString(na[a])) errors.push(`nestActions.${a}: 비어 있지 않은 문자열이어야 한다`);
  }
  // 일반·싸구려 먹이 이름 = 두 종족 공통 (GDD 235장 사용자 추가): 공용 데이터가 이기고, 종족 설정에는 특식 이름만 적는다
  const fn = { ...COMMON_FOOD_NAMES, ...((r.foodNames ?? {}) as Record<string, unknown>) } as Record<string, unknown>; // 공통 이름 + 종족 설정이 있으면 덮음(3번째 종족용)
  (r as Record<string, unknown>).foodNames = fn;
  for (const f of FOOD_IDS) {
    if (!isString(fn[f])) errors.push(`foodNames.${f}: 비어 있지 않은 문자열이어야 한다`);
  }
  const gn = (r.gearSlotNames ?? {}) as Record<string, unknown>;
  for (const id of GEAR_SLOTS) {
    if (!isString(gn[id])) errors.push(`gearSlotNames.${id}: 비어 있지 않은 문자열이어야 한다`);
  }
  for (const k of ['weaponName', 'refineStoneName']) if (!isString(r[k])) errors.push(`${k}: 비어 있지 않은 문자열이어야 한다`);
  const wp = (r.weaponParts ?? {}) as Record<string, unknown>;
  for (const k of ['handle', 'guard', 'blade', 'engrave']) if (!isString(wp[k])) errors.push(`weaponParts.${k}: 비어 있지 않은 문자열이어야 한다`);
  if (r.weaponPartArt !== undefined) {
    const wa = r.weaponPartArt as Record<string, unknown>;
    if (typeof wa !== 'object' || wa === null || Array.isArray(wa)) errors.push('weaponPartArt: { handle?, guard?, blade?, engrave? } 그림 키');
    else for (const [k, v] of Object.entries(wa)) {
      if (!['handle', 'guard', 'blade', 'engrave'].includes(k)) errors.push(`weaponPartArt.${k}: 무기 부위가 아니다`);
      else if (!isString(v)) errors.push(`weaponPartArt.${k}: 비어 있지 않은 그림 키여야 한다`);
    }
  }
  if (r.weaponArt !== undefined && !isString(r.weaponArt)) errors.push('weaponArt: 비어 있지 않은 그림 키여야 한다');
  if (r.weaponFormArt !== undefined) {
    const fa = r.weaponFormArt as Record<string, unknown>;
    if (typeof fa !== 'object' || fa === null || Array.isArray(fa)) errors.push('weaponFormArt: { 진화체 id: { katana, blade?, guard?, handle? } }');
    else for (const [k, v] of Object.entries(fa)) {
      const o = v as Record<string, unknown> | null;
      if (typeof o !== 'object' || o === null || !isString(o.katana) || (['blade', 'guard', 'handle'] as const).some((p) => o[p] !== undefined && !isString(o[p]))) errors.push(`weaponFormArt.${k}: { katana, blade?, guard?, handle? } 그림 키여야 한다`);
    }
  }
  const dr = (r.deathReasons ?? {}) as Record<string, unknown>;
  for (const k of [...DEATH_REASONS, 'unknown']) if (!isString(dr[k])) errors.push(`deathReasons.${k}: 비어 있지 않은 문자열이어야 한다`);
  if (r.gearScreen !== undefined) {
    const gs = r.gearScreen as Record<string, unknown>;
    if (typeof gs !== 'object' || gs === null || Array.isArray(gs)) errors.push('gearScreen: { title?, battleSlot? }');
    else for (const k of ['title', 'battleSlot']) if (gs[k] !== undefined && !isString(gs[k])) errors.push(`gearScreen.${k}: 비어 있지 않은 문자열`);
  }
  if (r.petArt !== undefined) {
    const pa = r.petArt as Record<string, unknown>;
    if (typeof pa !== 'object' || pa === null || Array.isArray(pa)) errors.push('petArt: { 펫 id: 그림 키 }');
    else for (const [id, k] of Object.entries(pa)) if (!PET_IDS.includes(id) || !(Array.isArray(r.pets) && (r.pets as unknown[]).includes(id)) || !isString(k)) errors.push(`petArt.${id}: 이 종족 펫(pets) id → 비어 있지 않은 그림 키`);
  }
  const fp = Array.isArray(r.pets) ? (r.pets as unknown[]) : null;
  if (!fp || fp.length === 0 || fp.some((id) => typeof id !== 'string' || !PET_IDS.includes(id)) || new Set(fp).size !== fp.length) errors.push('pets: 있는 펫 id 목록(중복 없이, 1개 이상)');
  const pn = (r.petNames ?? {}) as Record<string, unknown>;
  for (const id of (fp ?? []).filter((x): x is string => typeof x === 'string')) {
    if (!isString(pn[id])) errors.push(`petNames.${id}: 비어 있지 않은 문자열이어야 한다`);
  }
  const eb = (r.evBookNames ?? {}) as Record<string, unknown>;
  for (const k of STAT_IDS) if (!isString(eb[k])) errors.push(`evBookNames.${k}: 비어 있지 않은 문자열이어야 한다`);
  if (r.difficulty !== undefined) {
    const d = r.difficulty as Record<string, unknown>;
    if (typeof d !== 'object' || d === null || Array.isArray(d)) errors.push('difficulty: { name?, star?, recommended?, locked?, peak?, peakFoe? }');
    else for (const k of ['name', 'star', 'recommended', 'locked', 'peak', 'peakFoe']) if (d[k] !== undefined && !isString(d[k])) errors.push(`difficulty.${k}: 비어 있지 않은 문자열`);
  }
  if (r.tower !== undefined) {
    const t = r.tower as Record<string, unknown>;
    if (typeof t !== 'object' || t === null || Array.isArray(t)) errors.push('tower: { name?, floor?, finalBossName?, locked?, desc? }');
    else {
      for (const k of TOWER_LABEL_KEYS) if (t[k] !== undefined && !isString(t[k])) errors.push(`tower.${k}: 비어 있지 않은 문자열`);
      const sg = t.starGrounds as Record<string, unknown> | undefined;
      if (sg !== undefined && (typeof sg !== 'object' || sg === null || Array.isArray(sg) || Object.values(sg).some((v) => !isString(v)))) errors.push('tower.starGrounds: { ★: 사냥터 id }');
    }
  }
  if (r.specialDungeon !== undefined) {
    const t = r.specialDungeon as Record<string, unknown>;
    if (typeof t !== 'object' || t === null || Array.isArray(t)) errors.push('specialDungeon: { name?, desc?, tabs?, daily?, bossArt? }');
    else {
      for (const k of ['name', 'desc']) if (t[k] !== undefined && !isString(t[k])) errors.push(`specialDungeon.${k}: 비어 있지 않은 문자열`);
      const isMap = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
      if (t.tabs !== undefined && (!isMap(t.tabs) || Object.values(t.tabs).some((v) => !isString(v)))) errors.push('specialDungeon.tabs: { tower?, daily?, boss?, raid? } 문자열');
      if (t.tickets !== undefined && (!isMap(t.tickets) || Object.values(t.tickets).some((v) => !isString(v)))) errors.push('specialDungeon.tickets: { daily?, boss?, raid? } 문자열');
      if (t.raids !== undefined && (!isMap(t.raids) || Object.values(t.raids).some((v) => !isMap(v) || (['name', 'desc', 'art'] as const).some((k) => v[k] !== undefined && !isString(v[k]))))) errors.push('specialDungeon.raids: { 작전 id: { name?, desc?, art? } }');
      if (t.bossArt !== undefined && (!isMap(t.bossArt) || Object.values(t.bossArt).some((v) => !isString(v)))) errors.push('specialDungeon.bossArt: { 보스 칸 id: 장면 id }');
      if (t.daily !== undefined && (!isMap(t.daily) || Object.values(t.daily).some((v) => !isMap(v) || (v.name !== undefined && !isString(v.name)) || (v.art !== undefined && !isString(v.art))))) errors.push('specialDungeon.daily: { 던전 id: { name?, art? } }');
    }
  }
  if (r.huntingGrounds !== undefined) {
    const hg = r.huntingGrounds as Record<string, unknown>;
    if (typeof hg !== 'object' || hg === null || Array.isArray(hg)) errors.push('huntingGrounds: { 사냥터 id: { name, desc? } }');
    else for (const [k, v] of Object.entries(hg)) {
      const x = (v ?? {}) as Record<string, unknown>;
      if (!isString(x.name) || (x.desc !== undefined && typeof x.desc !== 'string') || (x.bg !== undefined && !isString(x.bg))) errors.push(`huntingGrounds.${k}: { name: 문자열, desc?: 문자열, bg?: 배경 장면 id }`);
    }
  }
  if (r.arenaBg !== undefined && !isString(r.arenaBg)) errors.push('arenaBg: 배경 장면 id');
  const fams = r.families;
  if (!Array.isArray(fams) || fams.length === 0) errors.push('families: 계열 1개 이상');
  else {
    const seen = new Set<string>();
    fams.forEach((f: unknown, i: number) => {
      const x = (f ?? {}) as Record<string, unknown>;
      if (!isString(x.id) || seen.has(x.id)) errors.push(`families[${i}].id: 비어 있지 않고 겹치지 않는 문자열`);
      else seen.add(x.id);
      if (!isString(x.name)) errors.push(`families[${i}].name: 비어 있지 않은 문자열`);
      if (!isString(x.abbr) || Array.from(x.abbr).length !== 1) errors.push(`families[${i}].abbr: 한 글자`);
      if (!(ATTACK_FX_KINDS as readonly unknown[]).includes(x.fx)) errors.push(`families[${i}].fx: ${ATTACK_FX_KINDS.join(' | ')}`);
      if (x.blockArt !== undefined && (!isString(x.blockArt) || !Object.prototype.hasOwnProperty.call(BLOCK_ART.place, x.blockArt))) errors.push(`families[${i}].blockArt: blockArt.json place 의 키`);
      if (x.motion !== undefined && !(FAMILY_MOTION_KINDS as readonly unknown[]).includes(x.motion)) errors.push(`families[${i}].motion: ${FAMILY_MOTION_KINDS.join(' | ')}`);
      if (x.pixelFx !== undefined) {
        const st = ((x.pixelFx ?? {}) as Record<string, unknown>).stages;
        const ok = Array.isArray(st) && st.length === FAMILY_TIERS && st.every((g) => {
          const y = (g ?? {}) as Record<string, unknown>;
          return typeof y.hits === 'number' && y.hits >= 1 && Array.isArray(y.gaps) && typeof y.speed === 'number' && y.speed > 0 && Array.isArray(y.layers) && typeof y.bodies === 'object' && y.bodies !== null
            && (y.layers as Record<string, unknown>[]).every((l) => typeof l.fx === 'string' && /^[a-z0-9-]+\/[a-z0-9-]+$/.test(l.fx) && Array.isArray(l.on) && typeof l.scale === 'number' && l.scale > 0);
        });
        const okStage = (g: unknown) => {
          const y = (g ?? {}) as Record<string, unknown>;
          return typeof y.hits === 'number' && y.hits >= 1 && Array.isArray(y.gaps) && typeof y.speed === 'number' && y.speed > 0 && Array.isArray(y.layers) && typeof y.bodies === 'object' && y.bodies !== null
            && (y.layers as Record<string, unknown>[]).every((l) => typeof l.fx === 'string' && /^[a-z0-9-]+\/[a-z0-9-]+$/.test(l.fx) && Array.isArray(l.on) && typeof l.scale === 'number' && l.scale > 0);
        };
        const bb = ((x.pixelFx ?? {}) as Record<string, unknown>).byBody;
        const okBody = bb === undefined || (typeof bb === 'object' && bb !== null && Object.entries(bb).every(([k, v]) => /^[a-z0-9-]+\/[a-z0-9-]+$/.test(k) && Array.isArray((v as { stages?: unknown })?.stages) && (v as { stages: unknown[] }).stages.length === FAMILY_TIERS && (v as { stages: unknown[] }).stages.every(okStage)));
        if (!ok || !okBody) errors.push(`families[${i}].pixelFx: { stages: [블록 ${FAMILY_TIERS}개 { hits, gaps, speed>0, layers[{ fx: 분류/이름, on, scale>0, … }], bodies } ], byBody?: { '<뼈대>/<몸>': { stages } } }`);
      }
      if (!(ATTACK_CATEGORIES as readonly unknown[]).includes(x.category)) errors.push(`families[${i}].category: ${ATTACK_CATEGORIES.join(' | ')}`);
      const tiers = x.tiers;
      if (!Array.isArray(tiers) || tiers.length !== FAMILY_TIERS) errors.push(`families[${i}].tiers: 기술 ${FAMILY_TIERS}개`);
      else {
        tiers.forEach((t: unknown, k: number) => {
          const y = (t ?? {}) as Record<string, unknown>;
          if (!isString(y.name)) errors.push(`families[${i}].tiers[${k}].name: 비어 있지 않은 문자열`);
          if (!(typeof y.multiplier === 'number' && y.multiplier > 0)) errors.push(`families[${i}].tiers[${k}].multiplier: 양수`);
          if (y.fx !== undefined && !(ATTACK_FX_KINDS as readonly unknown[]).includes(y.fx)) errors.push(`families[${i}].tiers[${k}].fx: ${ATTACK_FX_KINDS.join(' | ')}`);
          if (y.fxLook !== undefined && !(typeof y.fxLook === 'string' && /^[a-z0-9-]+$/.test(y.fxLook))) errors.push(`families[${i}].tiers[${k}].fxLook: 소문자·숫자·하이픈 id`);
          if (y.rigMotion !== undefined && !(typeof y.rigMotion === 'string' && /^[A-Za-z0-9]+$/.test(y.rigMotion))) errors.push(`families[${i}].tiers[${k}].rigMotion: 종이인형 동작 id(영문·숫자)`);
          if (y.bonus !== undefined) errors.push(`families[${i}].tiers[${k}].bonus: 없다 — 단계 기술은 위력 배율만 (C.705, 옛 적 행동 지연 삭제)`);
        });
      }
    });
  }
  const bs = (r.baseStats ?? {}) as Record<string, unknown>;
  for (const k of STAT_IDS) if (!(typeof bs[k] === 'number' && (bs[k] as number) > 0)) errors.push(`baseStats.${k}: 양수`);
  const mt = (r.matchupText ?? {}) as Record<string, unknown>;
  if (!isString(mt.strong) || !isString(mt.weak)) errors.push('matchupText: { strong, weak } 문자열');
  if (!isStringTuple(r.evolutionNearText, 2)) errors.push('evolutionNearText: 문자열 2개');
  if (r.tutorialWound !== undefined) errors.push('tutorialWound: 삭제됨 — 치명상 카드 대사는 src/data/tutorial/lines.json wound.N (C.918)');
  if (r.maxChain !== undefined && !(Number.isInteger(r.maxChain) && (r.maxChain as number) >= 1)) errors.push('maxChain: 1 이상 정수');
  if (r.emblem !== undefined && !isString(r.emblem)) errors.push('emblem: 비어 있지 않은 문자열이어야 한다');
  if (r.logo !== undefined && !isString(r.logo)) errors.push('logo: 비어 있지 않은 문자열이어야 한다');
  if (r.birthFx !== undefined) {
    const b = r.birthFx;
    const steps = isRec(b) ? b.steps : null;
    if (!isRec(b) || !Array.isArray(steps) || steps.length === 0) errors.push('birthFx: { steps: [...], colors } 단계가 하나 이상');
    else {
      for (const st of steps) {
        if (!isRec(st) || !(BIRTH_FX_KINDS as readonly string[]).includes(st.fx as string) || !(typeof st.ms === 'number' && st.ms >= 100 && st.ms <= 2500)) errors.push(`birthFx.steps: fx ${BIRTH_FX_KINDS.join('|')} · ms 100~2500`);
        else if (st.count !== undefined && !(Number.isInteger(st.count) && (st.count as number) >= 1 && (st.count as number) <= 20)) errors.push('birthFx.steps: count 1~20 정수');
      }
      const total = steps.reduce((a: number, st) => a + (isRec(st) && typeof st.ms === 'number' ? st.ms : 0), 0);
      if (total > 5000) errors.push('birthFx: 전체 5000ms 이하');
      const cols = b.colors;
      if (!isRec(cols) || !Object.entries(cols).every(([k, v]) => (BIRTH_FX_COLORS as readonly string[]).includes(k) && isString(v) && /^--bha-[a-z0-9-]+$/.test(v))) errors.push('birthFx.colors: 색 역할 → --bha-… 토큰 이름');
      const px = b.pixel;
      if (px !== undefined && !(isRec(px) && isString(px.fx) && typeof px.revealMs === 'number' && px.revealMs >= 0 && px.revealMs <= 6000 && (px.screen === 'self' || px.screen === 'layer') && (px.fadeOutMs === undefined || (typeof px.fadeOutMs === 'number' && px.fadeOutMs >= 0 && px.fadeOutMs <= 2000)))) errors.push('birthFx.pixel: { fx, revealMs 0~6000, screen self|layer, fadeOutMs? 0~2000 }');
    }
  }
  if (r.evolveFx !== undefined) {
    const v = r.evolveFx, w = isRec(v) ? v.whiten : undefined;
    const okW = w === undefined || (Array.isArray(w) && w.length === 3 && w.every((n) => typeof n === 'number' && n >= 0 && n <= 6000));
    if (!(isRec(v) && isString(v.fx) && typeof v.swapMs === 'number' && v.swapMs >= 0 && v.swapMs <= 6000 && okW)) errors.push('evolveFx: { fx, swapMs 0~6000, whiten?: [시작, 다 하얘짐, 돌아옴] ms }');
    const bk = isRec(v) ? v.byKind : undefined;
    if (bk !== undefined && !(isRec(bk) && Object.values(bk).every((x) => isRec(x) && isString(x.fx)))) errors.push('evolveFx.byKind: { 진화체 종류: { fx } }');
    const bf = isRec(v) ? v.byForm : undefined;
    if (bf !== undefined && !(isRec(bf) && Object.values(bf).every((x) => isRec(x) && isString(x.fx)))) errors.push('evolveFx.byForm: { 진화체 id: { fx } }');
  }
  if (r.genderLookFromTier !== undefined && !(typeof r.genderLookFromTier === 'number' && Number.isInteger(r.genderLookFromTier) && r.genderLookFromTier >= 1)) errors.push('genderLookFromTier: 1 이상 정수(단계 번호)');
  if (r.startLooks !== undefined && !(Array.isArray(r.startLooks) && r.startLooks.every((x) => isString(x)))) errors.push('startLooks: 스킨 id 문자열 목록');
  if (r.startSkin !== undefined && r.startSkin !== null && !isString(r.startSkin)) errors.push('startSkin: 스킨 id 문자열 또는 null(없음)');
  if (r.formLooks !== undefined && !(isRec(r.formLooks) && Object.values(r.formLooks).every((v) => Array.isArray(v) && v.length > 0 && v.every((x) => isString(x))))) errors.push('formLooks: { 진화체 id: [스킨 id, …](비어 있지 않게) }');
  if (r.specialLooks !== undefined) {
    const ok = (v: unknown) => isRec(v) && isString(v.id) && isString(v.name) && isString(v.look) && [v.toTierIndex, v.minBondCare, v.bonusEv].every((n) => typeof n === 'number' && Number.isInteger(n) && n >= 0);
    if (!Array.isArray(r.specialLooks) || !r.specialLooks.every(ok)) errors.push('specialLooks: [{ id, name, toTierIndex, minBondCare, look, bonusEv }] (숫자는 0 이상 정수)');
  }
  if (r.tierSkinMerge !== undefined && !(Array.isArray(r.tierSkinMerge) && r.tierSkinMerge.every((g) => isRec(g) && isString(g.name) && Array.isArray(g.tiers) && g.tiers.length > 1 && g.tiers.every((n) => typeof n === 'number' && Number.isInteger(n) && n >= 1)))) errors.push('tierSkinMerge: [{ name, tiers: 단계 번호 2개 이상 }]');
  if (r.skinGroups !== undefined && !(Array.isArray(r.skinGroups) && r.skinGroups.length > 0 && r.skinGroups.every((g) => isRec(g) && isString(g.id) && isString(g.name) && Array.isArray(g.tiers) && g.tiers.every((n) => typeof n === 'number' && Number.isInteger(n) && n >= 1)))) errors.push('skinGroups: [{ id, name, tiers: [단계 번호(1부터)] }] (비어 있지 않게)');
  if (r.skinColors !== undefined && r.skinColors !== null) {
    const c = r.skinColors as Record<string, unknown>;
    const okColor = (v: unknown) => isRec(v) && isString(v.id) && isString(v.skin) && isString(v.name) && isString(v.rig) && (v.element === undefined || isString(v.element));
    if (!(isRec(c) && isString(c.group) && isString(c.name) && typeof c.tier === 'number' && Number.isInteger(c.tier) && c.tier >= 1 && Array.isArray(c.colors) && c.colors.length > 0 && c.colors.every(okColor) && (c.replaces === undefined || (Array.isArray(c.replaces) && c.replaces.every((x) => isString(x)))))) errors.push('skinColors: { group, name, tier, colors: [{ id, skin, name, element?, rig }], replaces?: [스킨 id] }');
  }
  if (r.tierLooks !== undefined) {
    const tl = r.tierLooks;
    const okLook = (v: unknown) => isString(v);
    const okTier = (t: unknown) => {
      if (!isRec(t)) return false;
      const st = (t as Record<string, unknown>).stat;
      const pairs = (t as Record<string, unknown>).pairs;
      const forms = (t as Record<string, unknown>).forms;
      const suffix = (t as Record<string, unknown>).elementSuffix;
      if (forms !== undefined && !(isRec(forms) && Object.values(forms).every((v) => okLook(v)))) return false;
      if (suffix !== undefined && !(Array.isArray(suffix) && suffix.every((x) => isString(x)))) return false;
      const unit = (t as Record<string, unknown>).lookUnit;
      if (unit !== undefined && !(isRec(unit) && isString((unit as Record<string, unknown>).name))) return false;
      return isRec(st) && Object.entries(st).every(([k, v]) => (STAT_IDS as readonly string[]).includes(k) && okLook(v))
        && (pairs === undefined || (Array.isArray(pairs) && pairs.every((p) => isRec(p) && Array.isArray((p as Record<string, unknown>).stats) && ((p as Record<string, unknown>).stats as unknown[]).length === 2 && ((p as Record<string, unknown>).stats as unknown[]).every((s) => (STAT_IDS as readonly string[]).includes(String(s))) && okLook((p as Record<string, unknown>).look))));
    };
    if (!isRec(tl) || !Object.entries(tl).every(([k, v]) => /^[1-9]\d*$/.test(k) && okTier(v))) errors.push('tierLooks: { 단계번호: { stat: {능력치: 스킨 id}, pairs?: [{ stats: [a, b], look }], forms?: {진화체 id: 스킨 id}, elementSuffix?: [속성 id], lookUnit?: { name } } }');
  }
  if (r.walkAnim !== undefined && !isString(r.walkAnim)) errors.push('walkAnim: 비어 있지 않은 문자열이어야 한다');
  if (r.room !== undefined) {
    const rm = r.room as Record<string, unknown>;
    for (const k of ['shape', 'sceneArt', 'characterArt']) if (rm[k] !== undefined && !isString(rm[k])) errors.push(`room.${k}: 비어 있지 않은 문자열이어야 한다`);
    for (const k of Object.keys((rm.props ?? {}) as object)) if (!(ROOM_PROPS as readonly string[]).includes(k) || !isString((rm.props as Record<string, unknown>)[k])) errors.push(`room.props.${k}: 알 수 없는 물건이거나 문자열이 아니다`);
    if (rm.floor !== undefined) {
      const fl = rm.floor as Record<string, unknown>;
      const okPt = (p: unknown) => Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === 'number' && n >= 0 && n <= 1);
      if (!isRec(fl) || typeof fl.aspect !== 'number' || !(fl.aspect > 0) || !Array.isArray(fl.poly) || fl.poly.length < 3 || !fl.poly.every(okPt)) errors.push('room.floor: { aspect: 가로÷세로, poly: [[x, y] ×3 이상, 0~1] } 이어야 한다');
      else if (!sceneViewOk(fl.view)) errors.push('room.floor.view: { zoom: 1~4, x: 0~100, y: 0~100 } 이어야 한다');
    }
    const okPct = (p: unknown) => isRec(p) && typeof p.x === 'number' && typeof p.y === 'number' && p.x >= 0 && p.x <= 100 && p.y >= 0 && p.y <= 100;
    if (rm.characterFoot !== undefined && !okPct(rm.characterFoot)) errors.push('room.characterFoot: { x, y } 장면 % (0~100) 이어야 한다');
    errors.push(...extrasErrors('room', rm.extras));
    for (const [k, v] of Object.entries((rm.talk ?? {}) as Record<string, unknown>)) if (!(ROOM_TALK as readonly string[]).includes(k) || !Array.isArray(v) || v.length === 0 || !v.every(isString)) errors.push(`room.talk.${k}: 비어 있지 않은 문자열 목록이어야 한다`);
  }
  if (r.market !== undefined) {
    const mk = r.market as Record<string, unknown>;
    if (!isRec(mk)) errors.push('market: 객체여야 한다');
    else {
      for (const k of ['name', 'shopsLabel', 'shape', 'sceneArt']) if (mk[k] !== undefined && !isString(mk[k])) errors.push(`market.${k}: 비어 있지 않은 문자열이어야 한다`);
      for (const k of Object.keys((mk.props ?? {}) as object)) if (!(MARKET_SPOTS as readonly string[]).includes(k) || !isString((mk.props as Record<string, unknown>)[k])) errors.push(`market.props.${k}: 알 수 없는 자리이거나 문자열이 아니다`);
      for (const [k, v] of Object.entries((mk.layout ?? {}) as Record<string, unknown>)) {
        const ok = isRec(v) && typeof v.x === 'number' && typeof v.y === 'number' && v.x >= 0 && v.x <= 100 && v.y >= 0 && v.y <= 100;
        if (!(MARKET_SPOTS as readonly string[]).includes(k) || !ok) errors.push(`market.layout.${k}: 알 수 없는 자리이거나 { x, y } 장면 % 가 아니다`);
      }
      errors.push(...extrasErrors('market', mk.extras));
      if (isRec(mk.floor) && !sceneViewOk((mk.floor as Record<string, unknown>).view)) errors.push('market.floor.view: { zoom: 1~4, x: 0~100, y: 0~100 } 이어야 한다');
      const ex = mk.exit as Record<string, unknown> | undefined;
      if (ex !== undefined && !(isRec(ex) && typeof ex.x === 'number' && typeof ex.y === 'number' && ex.x >= 0 && ex.x <= 100 && ex.y >= 0 && ex.y <= 100)) errors.push('market.exit: { x, y } 장면 % (0~100) 이어야 한다');
    }
  }
  if (r.worldmap !== undefined) {
    const wm = r.worldmap as Record<string, unknown>;
    if (!isRec(wm)) errors.push('worldmap: 객체여야 한다');
    else {
      for (const k of ['name', 'shape', 'sceneArt', 'adventureName', 'spaName', 'endlessArt']) if (wm[k] !== undefined && !isString(wm[k])) errors.push(`worldmap.${k}: 비어 있지 않은 문자열이어야 한다`);
      const okPct = (v: unknown) => isRec(v) && typeof v.x === 'number' && typeof v.y === 'number' && v.x >= 0 && v.x <= 100 && v.y >= 0 && v.y <= 100;
      for (const [k, v] of Object.entries((wm.layout ?? {}) as Record<string, unknown>)) if (!(WORLD_PLACES as readonly string[]).includes(k) || !okPct(v)) errors.push(`worldmap.layout.${k}: 알 수 없는 장소이거나 { x, y } 장면 % 가 아니다`);
      if (wm.characterFoot !== undefined && !okPct(wm.characterFoot)) errors.push('worldmap.characterFoot: { x, y } 장면 % (0~100) 이어야 한다');
      errors.push(...extrasErrors('worldmap', wm.extras));
      if (isRec(wm.floor) && !sceneViewOk((wm.floor as Record<string, unknown>).view)) errors.push('worldmap.floor.view: { zoom: 1~4, x: 0~100, y: 0~100 } 이어야 한다');
    }
  }
  if (r.cosmetics !== undefined) {
    const cs = (r.cosmetics ?? {}) as Record<string, unknown>;
    for (const [k, v] of Object.entries((cs.names ?? {}) as Record<string, unknown>)) if (!isString(v)) errors.push(`cosmetics.names.${k}: 비어 있지 않은 문자열이어야 한다`);
    for (const [k, v] of Object.entries((cs.keyringShapes ?? {}) as Record<string, unknown>)) if (!isString(v) || !/^[a-z]+$/.test(v)) errors.push(`cosmetics.keyringShapes.${k}: 영문 소문자 모양 키여야 한다`);
    for (const [pk, pv] of Object.entries((cs.talkPacks ?? {}) as Record<string, unknown>)) {
      for (const [k, v] of Object.entries((pv ?? {}) as Record<string, unknown>)) if (!(ROOM_TALK as readonly string[]).includes(k) || !Array.isArray(v) || v.length === 0 || !v.every(isString)) errors.push(`cosmetics.talkPacks.${pk}.${k}: 알려진 혼잣말 키의 비어 있지 않은 문자열 목록이어야 한다`);
    }
  }
  const asc = (r.ascension ?? {}) as Record<string, unknown>;
  for (const k of ['name', 'desc', 'foe', 'cutin']) if (!isString(asc[k])) errors.push(`ascension.${k}: 비어 있지 않은 문자열이어야 한다`);
  if (!isStringTuple(asc.completeText, 2)) errors.push('ascension.completeText: 문자열 2개여야 한다');
  const nr = (asc.noRelease ?? {}) as Record<string, unknown>;
  if (!isString(nr.desc)) errors.push('ascension.noRelease.desc: 비어 있지 않은 문자열이어야 한다');
  if (!isStringTuple(nr.completeText, 2)) errors.push('ascension.noRelease.completeText: 문자열 2개여야 한다');
  const at = (asc.trial ?? {}) as Record<string, unknown>;
  for (const k of ['scene', 'foeLook', 'spot', 'intro', 'same', 'real', 'fake', 'hint', 'beaten']) if (!isString(at[k])) errors.push(`ascension.trial.${k}: 비어 있지 않은 문자열이어야 한다`);
  if (at.swords !== undefined && !(Array.isArray(at.swords) && at.swords.length > 0 && at.swords.every((w) => isString((w as TrialSword)?.art) && isString((w as TrialSword)?.blade)))) errors.push('ascension.trial.swords: { art, blade, weapon? } 배열');
  if (!(Array.isArray(at.ground) && at.ground.length === 2 && at.ground.every((n) => typeof n === 'number' && n >= 0 && n <= 100) && at.ground[0] >= at.ground[1])) errors.push('ascension.trial.ground: [뒤, 앞] % (뒤 ≥ 앞)');
  if (at.swords !== undefined && !((at.plant as TrialPlant | undefined)?.bury! > 0 && (at.plant as TrialPlant).bury < 1)) errors.push('ascension.trial.plant.bury: 0~1 사이');
  if (typeof asc.lookChange !== 'boolean') errors.push('ascension.lookChange: boolean');
  if (asc.artTier !== undefined && !(Number.isInteger(asc.artTier) && (asc.artTier as number) >= 1)) errors.push('ascension.artTier: 1 이상 정수');
  if (asc.lookName !== undefined && !isString(asc.lookName)) errors.push('ascension.lookName: 비어 있지 않은 문자열');
  const lb = (r.liberation ?? {}) as Record<string, unknown>;
  for (const k of ['baseName', 'baseCutin', 'baseEndText', 'name', 'cutin', 'endText']) if (!isString(lb[k])) errors.push(`liberation.${k}: 비어 있지 않은 문자열이어야 한다`);
  const RELEASE_KEYS = ['name', 'final'];
  if (lb.formKey !== undefined && !RELEASE_KEYS.includes(lb.formKey as string)) errors.push('liberation.formKey: name | final');
  if (lb.formCutin !== undefined && !isString(lb.formCutin)) errors.push('liberation.formCutin: 비어 있지 않은 문자열이어야 한다');
  if (lb.formNameKey !== undefined && !RELEASE_KEYS.includes(lb.formNameKey as string)) errors.push('liberation.formNameKey: name | final');
  if (asc.formNameKey !== undefined && !RELEASE_KEYS.includes(asc.formNameKey as string)) errors.push('ascension.formNameKey: name | final');
  const rb = (r.rebirth ?? {}) as Record<string, unknown>;
  for (const k of ['name']) if (!isString(rb[k])) errors.push(`rebirth.${k}: 비어 있지 않은 문자열이어야 한다`);
  const tr = (r.training ?? {}) as Record<string, unknown>;
  for (const k of ['title', 'foe', 'completeText']) if (!isString(tr[k])) errors.push(`training.${k}: 비어 있지 않은 문자열이어야 한다`);
  const tg = (tr.games ?? {}) as Record<string, unknown>;
  for (const g of TRAINING_GAME_IDS) {
    const x = (tg[g] ?? {}) as Record<string, unknown>;
    if (!isString(x.name) || !isString(x.desc)) errors.push(`training.games.${g}: { name, desc } 문자열`);
  }
  for (const k of ['shot']) if (!isString(((tg.dodge ?? {}) as Record<string, unknown>)[k])) errors.push(`training.games.dodge.${k}: 비어 있지 않은 문자열이어야 한다`);
  for (const k of ['prey', 'predator']) if (!isString(((tg.chain ?? {}) as Record<string, unknown>)[k])) errors.push(`training.games.chain.${k}: 비어 있지 않은 문자열이어야 한다`);
  if (r.slotLocation !== 'body' && r.slotLocation !== 'zanpakuto') errors.push('slotLocation: body | zanpakuto');
  if (typeof r.appearanceChange !== 'boolean') errors.push('appearanceChange: boolean');
  const tut = r.tutorial as Record<string, unknown> | undefined;
  if (tut !== undefined) {
    const famIds = Array.isArray(r.families) ? (r.families as { id?: unknown }[]).map((f) => f.id) : [];
    if (typeof tut !== 'object' || tut === null) errors.push('tutorial: 객체');
    else if (tut.blockFamily !== undefined && !(isString(tut.blockFamily) && famIds.includes(tut.blockFamily))) errors.push('tutorial.blockFamily: families 의 계열 id');
  }
  if (errors.length > 0) throw new Error(`종족 설정 오류 (${String(r.id ?? '?')}):\n- ${errors.join('\n- ')}`);
  return raw as FactionConfig;
}

/** 종족 고르기 화면에 크게 띄울 아이콘: 설정의 이모티콘, 없으면 이름 첫 글자 */
export function emblemOf(f: Pick<FactionConfig, 'emblem' | 'name'>): string {
  return f.emblem ?? Array.from(f.name)[0] ?? '?';
}

/** 체인 묶음 상한 (GDD 19-2, 순수): 진화체 값 > 종족 설정 기본값 > DEFAULT_MAX_CHAIN */
export function resolveMaxChain(f: Pick<FactionConfig, 'maxChain'>, formMaxChain?: number | null): number {
  return formMaxChain ?? f.maxChain ?? DEFAULT_MAX_CHAIN;
}

/** 블록 표시 이름의 고정 낱말 (GDD 20장 v5.4: 종족 무관). 종족 설정의 옛 블록 이름(basicSkillName 등)은 블록 바·전투 로그·연습 결과·도움말에 쓰지 않는다. `special`(필살 블록)은 C.118, `stored`(저장 필살)은 C.134, `combo`(콤보)는 C.990 에 삭제 */
export const BLOCK_WORDS = { void: '폭주', guard: '막기', heal: '회복', liberation: '해방' } as const;

/** 계열 설정 한 개 (없으면 undefined) */
export function familyOf(f: Pick<FactionConfig, 'families'>, familyId: string): FamilyConfig | undefined {
  return f.families.find((x) => x.id === familyId);
}

/** 원정 난이도 문구 (GDD 32-1): 종족 설정 difficulty, 빈 곳은 기본 문구 */
export function difficultyLabels(f: Pick<FactionConfig, 'difficulty'>): { name: string; star: string; recommended: string; locked: string; peak: string; peakFoe: string } {
  const d = f.difficulty ?? {};
  // peak·peakFoe = '다 키운 몸' ★ 이름·적 기준 문구({tier} = 마지막 단계 번호, {name} = 그 단계 이름) (GDD 6-8 v6.367, C.640)
  return {
    name: d.name ?? '난이도', star: d.star ?? '★', recommended: d.recommended ?? '권장', locked: d.locked ?? '{tier}단계에 열립니다',
    peak: d.peak ?? '다 키운 몸', peakFoe: d.peakFoe ?? '노력치·블록을 다 키운 {tier}단계({name})',
  };
}

export interface TowerLabels {
  /** 탑 이름 ("도전의 탑") */
  name: string;
  /** 층 표시 ({n} = 층 번호) */
  floor: string;
  /** 꼭대기 층 보스 이름 */
  finalBossName: string;
  /** 잠겼을 때 한 줄 */
  locked: string;
  /** 탑 화면 머리 한 줄 설명 */
  desc: string;
}
const TOWER_LABEL_KEYS: readonly (keyof TowerLabels)[] = ['name', 'floor', 'finalBossName', 'locked', 'desc'];

/** 도전의 탑 문구 (GDD 36장): 종족 설정 tower, 빈 곳은 기본 문구 */
export function towerLabels(f: Pick<FactionConfig, 'tower'>): TowerLabels {
  const t = f.tower ?? {};
  return {
    name: t.name ?? '도전의 탑', floor: t.floor ?? '{n}층', finalBossName: t.finalBossName ?? '탑의 주인',
    locked: t.locked ?? '스토리 모험 1챕터 보스를 잡으면 열립니다', desc: t.desc ?? '한 층이 한 판이다. 체력 가득으로 시작하고 져도 잃는 것이 없다.',
  };
}

/** 특수던전 문구 (GDD 6-16 v6.017, C.427) */
export interface SpecialDungeonLabels {
  /** 월드맵 장소 이름 ("특수던전") */
  name: string;
  desc: string;
  tabs: { tower: string; daily: string; boss: string; raid: string };
  /** 요일던전(C.564, 옛 주간던전): 던전 id(붕옥 트랙 id·gold·gear·accessory·gearMat) → 이름·그림(장면 id — 그림 파일이 오면 이 키만 바꾼다) */
  daily: Record<string, { name: string; art?: string }>;
  /** 보스전 그림: 보스 칸 id → 장면 id (없으면 arenaBg) */
  bossArt: Record<string, string>;
  /** 토벌전 작전 (C.566): 작전 id → 이름·한 줄 설명·그림 장면 id (이름·문구 = 종족 설정) */
  raids: Record<string, { name: string; desc?: string; art?: string }>;
  /** 입장권 이름 (C.564, GDD 6-16 v6.248): 요일던전권·보스전권·토벌전권 */
  tickets: { daily: string; boss: string; raid: string };
}

/** 특수던전 문구: 종족 설정 specialDungeon, 빈 곳은 기본 (요일던전 이름 기본은 화면이 채운다) */
export function specialDungeonLabels(f: Pick<FactionConfig, 'specialDungeon'>): SpecialDungeonLabels {
  const t = f.specialDungeon ?? {};
  const daily: SpecialDungeonLabels['daily'] = {};
  for (const [k, v] of Object.entries(t.daily ?? {})) if (v.name) daily[k] = { name: v.name, ...(v.art ? { art: v.art } : {}) };
  return {
    name: t.name ?? '특수던전', desc: t.desc ?? '탑을 오르고, 요일마다 열리는 던전과 보스에 도전한다.',
    tabs: { tower: t.tabs?.tower ?? '탑', daily: t.tabs?.daily ?? '요일던전', boss: t.tabs?.boss ?? '보스전', raid: t.tabs?.raid ?? '토벌전' },
    raids: Object.fromEntries(Object.entries(t.raids ?? {}).filter(([, v]) => !!v.name).map(([k, v]) => [k, { name: v.name!, ...(v.desc ? { desc: v.desc } : {}), ...(v.art ? { art: v.art } : {}) }])),
    daily, bossArt: { ...(t.bossArt ?? {}) },
    tickets: { daily: t.tickets?.daily ?? '요일던전 입장권', boss: t.tickets?.boss ?? '보스전 입장권', raid: t.tickets?.raid ?? '토벌전 입장권' },
  };
}

/** "12층" 같은 층 표시 */
export function towerFloorText(f: Pick<FactionConfig, 'tower'>, floor: number): string {
  return towerLabels(f).floor.replace('{n}', String(floor));
}

/** "★3" 같은 난이도 표시 */
export function difficultyText(f: Pick<FactionConfig, 'difficulty'>, star: number): string {
  return `${difficultyLabels(f).star}${star}`;
}

/** 탑 층의 배경 장면 id (GDD 40장, C.92): 보스 층 = arenaBg, 보통 층 = 종족 설정 tower.starGrounds[★] 사냥터의 bg */
export function towerBgId(f: Pick<FactionConfig, 'tower' | 'huntingGrounds' | 'arenaBg'>, floor: { star: number; kind: string }): string | undefined {
  if (floor.kind === 'boss') return f.arenaBg;
  return groundBgId(f, f.tower?.starGrounds?.[String(floor.star)]);
}

/** 사냥터 배경 장면 id (GDD 34-1): 종족 설정 huntingGrounds.<id>.bg. 없으면 undefined (임시 배경) */
export function groundBgId(f: Pick<FactionConfig, 'huntingGrounds'>, groundId: string | undefined): string | undefined {
  return groundId ? f.huntingGrounds?.[groundId]?.bg : undefined;
}

/** 사냥터 표시 이름 (GDD 24-2): 종족 설정 huntingGrounds, 없으면 "사냥터 이름 n" (n = 데이터 순서) */
export function groundName(f: Pick<FactionConfig, 'huntingGroundName' | 'huntingGrounds'>, groundId: string, index = 0): string {
  return f.huntingGrounds?.[groundId]?.name ?? `${f.huntingGroundName} ${index + 1}`;
}
