// 전투에 넣는 값의 구조 — CombatParams·블록·키트·자세·몸동작·패시브 타입

import { type DetachCombat } from '../detachFx';
import type { AttackCategory, ChainBonus, SkillRole, StatId, Stats } from '../../../data/schema';
import type { PhysAbilityEffect, PhysBlockEffect } from '../../../data/evolution/physBlocks';
import type { PetBuffSpec, PetTraitSum } from '../../pet';
import type { UniqueParams } from '../legendUnique';
import type { Trait4Params } from '../trait4';
import type { EvoParams } from '../evoUnique';

/** 블록 풀 수치 (GDD 44장, BALANCE.provisional.blockPool) */
export interface BlockPoolParams {
  basicGuardRatio: number;
  basicHealRatio: number;
  basicRoleBlocks: { guard: { powerInAttacks: number; chainBonus: ChainBonus }; heal: { powerInAttacks: number; chainBonus: ChainBonus } };
  /** 찬 칸 0개(노멀 블록만)일 때 블록 하나가 나오는 간격(초) */
  basicSpawnSeconds: number;
  /** 찬 칸(메인·끼운 블록·착용 불가 자리)이 n개일 때 간격(초) = 표[n-1], 표보다 많으면 마지막 값. 칸끼리 몫은 같다 (GDD 7-6) */
  filledSpawnSeconds: readonly number[];
  /** 메인 블록 등장 확률 보너스를 다 합친 상한 (견성겸 포함, GDD 7-6) */
  mainShareMax: number;
  /** 옵션을 더하기 전 메인 블록 몫 (GDD 7-6): 서브 3칸이 다 보일 때 · 노멀 진화체(서브 2칸)일 때. 빈 블록으로 막은 칸의 몫은 메인으로 */
  mainShare: number;
  mainShareNormal: number;
  temperament: Record<string, { attack?: number; guard?: number; heal?: number; absorbedSpawn?: number }>;
  /** 출현표의 기본 막기·회복 고정 몫 (GDD 84장 6·7번, C.136): 장착 칸 수와 무관. 성향 보정 = × 막기/회복 배율 ÷ 공격 배율 */
  /** 막기·회복이 블록에서 빠지며(GDD 105장) 공격 블록에 돌려준 몫: 공격 블록 생성 속도 × 1 / (1 − 이 값) */
  freedRoleShare: number;
}

/** 기본 블록 풀의 한 칸: 기본 타이머가 블록을 낼 때 이 생성원·계열이 뽑힐 확률 (합 1) */
export interface PoolEntry {
  source: CombatSkill;
  family: string | null;
  chance: number;
}

/** 전투에 가져온 블록 생성원 하나 (장착 skill 특성, 또는 기본 블록) */
export interface CombatSkill {
  id: string;
  /** 속성 id (GDD 20-2). 기본 블록은 null(속성 없음 = 상성·자기 속성 보정 없음) */
  element: string | null;
  /** 공격 분류 (GDD 20-1): 계열이 정한다. 계열 없는 블록(막기·회복·기본)은 혼합 */
  category: AttackCategory;
  role: SkillRole;
  /** 공격 계열 id (GDD 17-3, 종족 설정 families). 막기·회복·기본 블록은 null */
  family?: string | null;
  /** 블록 위력: 플레이어 기본 공격 N회 분량의 피해 */
  powerInAttacks: number;
  chainBonus: ChainBonus | null;
  /** 위력 배율(속성 보너스 등). 피해·막기 지속·회복량에 모두 곱한다. 1 = 없음 */
  powerMultiplier: number;
  /** 적 체력 구간 강화 (GDD 8-8 v6.162 진화 전 허무 블록, C.531): 적 체력 비율이 above 초과인 첫 구간의 mult 를 위력에 곱한다(위에서부터). 없으면 배율 없음 */
  foeHpBands?: readonly { above: number; mult: number }[];
  /** 쓰는 순간 속성이 바뀌는 블록 (C.808 히든 완성형 고유 블록): 속성 = 진화체 고유 능력 ability.prism (evoPrismElement) */
  prism?: true;
  /** 가운데 메인 칸의 블록 (진화체 고유 블록) */
  main?: true;
}

/** 허무 적의 처형 수치 (GDD 8-8 v6.160 ④, balance provisional.foeExecute) */
export interface FoeExecuteParams {
  hpLine: { normal: number; elite: number; boss: number };
  everySeconds: number;
  ringSeconds: number;
  windowSeconds: number;
  blockedDamage: number;
  stunSeconds: number;
  stunTakenMult: number;
}

/** 계열 한 개의 단계별 효과 (GDD 17-3, 종족 설정 families 에서 옮긴다). tiers[k] = (k+1)단계 */
export interface FamilyCombat {
  tiers: { multiplier: number; bonus?: ChainBonus }[];
}

/** 켜져 있는 콤보 규칙 하나 (GDD 17-3, 데이터는 src/data/evolution/combos.json): 같은 계열의 minChain 단계 이상 체인을 사이에 다른 블록 사용 없이 repeat 번 연속 쓰면 콤보 블록이 생긴다 */
export interface ComboRule {
  id: string;
  family: string;
  minChain: number;
  repeat: number;
  /** 콤보 블록 피해: 기본 공격 N회 분량 */
  powerInAttacks: number;
}

export interface CombatParams {
  tickSeconds: number;
  playerAttackSeconds: number;
  enemyAttackSeconds: number;
  playerAttackDamage: number;
  hpAttackScale: number;
  growthMultiplier: number;
  playerMaxHp: number;
  timeLimitSeconds: number;
  enemyDamageVariance: number;
  /** 블록 바 칸 수 (일자 8칸, GDD 3-5 v0.8) */
  trayCapacity: number;
  /** 전투 시작 블록 수 (GDD 7절 v6.295, C.603): 출현표 평소 뽑기로 이만큼(칸 수 상한) 받고 시작, 생성 타이머는 0부터 */
  startBlocks: number;
  /** 시작 블록 보이는 간격(초, GDD 7절 v6.320 '시작 순간 띵·띵·띵 하나씩', C.610 — 화면만): 엔진은 시작에 한꺼번에 받고, 화면 블록 바가 이 간격으로 하나씩 평소 등장 연출로 보인다 */
  startBlockGapSeconds?: number;
  /** 연속 사용 줄 세우기 (GDD 7절 v6.295, C.603): 블록 시간줄 중에 누른 블록은 줄을 선다. false = 누르면 바로(옛 동작) */
  useQueue: boolean;
  /** 같은 계열 공격 블록이 여럿이면 그 계열 블록 몫을 (같은 계열 수 − 1)당 이 비율만큼 늘린다 (C.34) */
  familySpawnSlowdown: number;
  /** 블록 풀 가중 (GDD 44장) */
  blockPool: BlockPoolParams;
  /** 성향 특성 (GDD 39장 ①, 진화 때 정한 노력치 최고 능력치 — 실패형은 2개): 블록 풀 가중 보정에 쓴다. 비면 보정 없음 */
  dispositions: StatId[];
  chainMultipliers: readonly number[];
  /** 한 번에 묶이는 최대 블록 수 (GDD 19-2): 진화체 데이터 → 종족 설정 기본값에서 온다. 없으면 chainMultipliers 길이(3). 단계 기술·배율이 있는 만큼(chainMultipliers 길이)까지만 쓰인다 */
  maxChain?: number;
  chainBonusFromChain: number;
  /** 계열 id → 단계별 위력 배율·추가 효과 (종족 설정에서 옮김, GDD 17-3). 없는 계열·기본/막기/회복 블록은 chainMultipliers·skill.chainBonus 를 쓴다 */
  families: Record<string, FamilyCombat>;
  /** 전투 시간 배율 (GDD 62장, C.118): 적·졸개 최대 체력에 곱한다. 0.5 = 한 전투가 약 절반 (내 체력은 playerHpScale) */
  hpScale: number;
  /** 내 최대 체력 배율 (C.118): 적 0.5 보다 덜 줄인다(0.7) — 강공격 한 방의 체력 대비 변동이 커지는 것을 눌러 강적·원정 패배율을 C.115 수준으로 유지 */
  playerHpScale: number;
  /** 화면 체력 최대치 배율 (GDD 3절 v6.320 '빈사 중 체력 표시 = 지금 / 원래 최대', 화면만): 빈사는 엔진 최대 체력을 상한(10%)으로 줄이므로 화면은 최대 × 이 값(= 1 ÷ 상한)을
   *  원래 최대로 보이고, 그 위는 막힌 구간. 엔진 계산(회복·비율 판정)은 그대로. 없으면 1 */
  playerHpShown?: number;
  /** 적 기본 공격 피해 배율 (C.306, GDD 193장 1): 적 등급(class)별로 기본 공격 한 대에 곱한다 — 체력 배율로 짧아진 전투의 피해 총량 보정. 강공격·반격·졸개는 그대로(105장 수정 5 '강공격 = 최대 체력 약 20%'). 표에 없는 등급은 1 */
  attackScale: Record<string, number>;
  /** 적 등급별 체력 배율 (GDD 7-15 전투 시간 목표 — 전투 시작 블록 3개 보정). 없으면 1 */
  hpClassScale?: Record<string, number>;
  basicBlockPowerInAttacks: number;
  basicBlockChainBonus: ChainBonus | null;
  /** 상성 (GDD 20-2): 강 / 약 배율, 자기 속성 보정 (진화체 stab 이 있으면 그 값) */
  strongMultiplier: number;
  weakMultiplier: number;
  stabMultiplier: number;
  /** 특수 속성 효과 (BALANCE.provisional.elements) */
  drainFraction: number;
  /** 한 전투 흡혈 회복 합계 상한 (최대 체력 비율, C.53) */
  drainCapFraction: number;
  poisonFraction: number;
  poisonSeconds: number;
  /** 적 기준 능력치 (GDD 20-3·32-1): 적 능력치 = 이 값 × 적 성향. 원정 난이도 ★n 의 기준 능력치(= n단계 기준, 기본 ★1) — src/engine/difficulty.ts 가 채운다 */
  refStat: number;
  /** 내 쪽 세계 기준 능력치 (GDD 32-1, C.75): 내 체력·평타 간격은 이 고정값(1단계 기준 능력치)에 대한 비로 환산한다 — 진화·노력치가 그대로 강해짐 */
  playerRefStat: number;
  /** 내 능력치 (종족값 + 노력치). 없으면 모두 playerRefStat (= 1단계 기준 몸) */
  playerStats?: Stats;
  /** 속도 옵션 (GDD v6.055 8절 — 사용자 '공격속도 간격 0.1 감소 이런 식'): 아이템·특성의 '간격 −n초' 합. 곡선 값(0.01초 반올림) 뒤에 빼고 상한 아래로는 안 간다. 지금 이 옵션을 가진 데이터는 없다 */
  attackSecondsCut?: number;
  spawnSecondsCut?: number;
  /** 내 캐릭터 속성 (1단계 노멀, 융합은 2개). 적의 공격 상성과 내 기본 공격 상성, 자기 속성 보정에 쓴다 */
  playerElements: string[];
  /** 고유 특성·패시브: 블록 생성 속도 배율(클수록 빠름), 분류별 내 피해 배율, 분류별 받는 피해 배율 */
  blockSpawnMultiplier: number;
  categoryPower: Record<AttackCategory, number>;
  categoryTaken: Record<AttackCategory, number>;
  /** 막기 (GDD 105장 수정 v5.233): 게이지가 0 → 100% 차는 시간(초, 성향·강화 보정은 속도), 누르면 이 시간(초) 동안 강공격 완전 막기(일반 공격 경감 없음) */
  guardGaugeSeconds: number;
  guardSeconds: number;
  /** 상대 규칙 (GDD 11-2): everySeconds 마다 블록 생성 간격 + step 비율, 최대 + max. 없으면 그대로 */
  spawnSlow?: { everySeconds: number; step: number; max: number } | null;
  /** 전투 [소모품] (GDD 105장 수정 3·108장 3번): 장비 화면 소모품 칸에 든 전투용 소모품 효과. 없으면 버튼 비활성. 전투당 1회 */
  battleItem: BattleItemEffect | null;
  /** 전투 [장비] (GDD 105장 수정 4): 낀 장비의 '발동' 효과 하나. 없으면 버튼 비활성. 쿨다운 gearCooldownSeconds, 전투 시작 때 × gearStartCooldown */
  activeGear: ActiveGearEffect | null;
  /** 펫 공격 (GDD 241-D 4, C.397 provisional): 데리고 간 펫이 seconds 마다 기본 공격 1회 × fraction 피해. 없으면 펫 공격 없음 (튜토리얼·각본 전투는 쉼) */
  petAttack?: { petId: string; seconds: number; fraction: number; skin?: string } | null;
  /** 2번째 칸 펫 공격 (GDD 8-7 1차 추성 펫 칸 +1, C.506): 같은 방식, fraction 에 그 칸 피해 배율(70%)이 이미 곱해져 있다 */
  petAttack2?: { petId: string; seconds: number; fraction: number; skin?: string } | null;
  /** 펫 고유 특성 전투 버프 (GDD 9-4 v6.377, C.650): first 초 뒤 처음, every 초마다 duration 초 동안 (heal 은 그때 회복). 각본 전투는 쉼 */
  petBuff?: PetBuffSpec | null;
  /** 펫 공통 특성 합 (C.650): 속성 피해 +·회복력 +·받는 피해 −·부활·회복 소모품 추가 수 (능력치 +% 는 applyPetsToParams 가 playerStats 에 이미 곱함) */
  petTraits?: PetTraitSum | null;
  /** 이 전투에서 소모품을 쓸 수 있는 횟수 (원정 바퀴·미로 남은 횟수로 부르는 쪽이 줄인다). 없으면 1 + 회복 소모품이면 petTraits.healItems */
  battleItemUses?: number;
  gearCooldownSeconds: number;
  gearStartCooldown: number;
  /** 강공격 배율: heavyInAttacks × 이 값 (101장 추가 결정 5번). 연속 강공격은 한 타마다 heavyChainHitMultiplier */
  heavyHitMultiplier: number;
  heavyChainHitMultiplier: number;
  /** 일반 적 강공격 (GDD 7-10 v6.614, C.901): 일반 적 패턴 종류 → 간격·예고·한 방(그 적 일반 공격 × heavyPerAttack). 없으면 일반 적 강공격 없음 */
  normalHeavy?: Readonly<Record<string, { everySeconds: number; castSeconds: number; heavyPerAttack: number }>>;
  /** 공허 블록을 쓰면 이 시간(초) 동안 기본 공격·블록 생성 멈춤 (101장 추가 결정 2번, 히든 진화체 0) */
  voidStunSeconds: number;
  /** 회복 잠김 (101장 추가 결정 2 2번 → 105장 수정 — 폭주 중 회복 소모품 못 씀) */
  noHealSpawn?: boolean;
  voidChance: number;
  voidChanceMax: number;
  voidPowerInAttacks: number;
  /** 폭주(리스크 돌파) 중 공허 블록 위력 상한 (C.643 — 4단계 히든 진화체 몸만, applyEvolutionToParams 가 채운다). 없으면 상한 없음 */
  voidPowerFrenzyCap?: number | null;
  /** 켜져 있는 콤보 규칙 (진화 단계마다 열림, applyEvolutionToParams 가 채운다). 비면 콤보 없음 */
  combos: ComboRule[];
  /** 공허 블록 1개 사용 → 리스크 게이지 상승량 (BALANCE.provisional.risk.perVoidBlock) */
  riskPerVoidBlock: number;
  /** 전투 시작 때 리스크 게이지 값 (원정 리스크 — 게이지 모드 해방 kit.riskRelease 만 쓴다, GDD 12-4 v6.054 붕옥 감응도 = 리스크 그 자체. 없으면 floor) */
  riskStart?: number;
  /** 전투 시작 때 수련 게이지 값 (게이지 소모형 kit.riskDrain + mastery 만 — GDD 12-4 v6.069 이치고 무월수련, 원정 값이 이어진다. 없으면 0) */
  masteryStart?: number;
  /** 장착 흡수 skill 특성 블록 생성원(슬롯 순서). 기본 블록 5종은 이것과 상관없이 늘 풀에 있다 (GDD 44장) */
  skills: CombatSkill[];
  /** 비어 있어 노멀 블록이 나오는 자리의 계열 (GDD 7-6·8-3, 빌드가 정한다). 없으면 종족 계열 전부 */
  basicFamilies?: readonly string[];
  /** 찬 칸 수(메인·끼운 블록·착용 불가 자리) = 생성 간격 표의 열. 없으면 skills 수 */
  filledSlots?: number;
  /** 끼울 수 있는 서브 칸 수 (착용 불가 빼고, 빈 블록 칸은 넣고) — 서브 한 칸 몫의 기준 (GDD 7-6). 없으면 보이는 서브 칸 수 */
  subSeats?: number;
  /** passive: 기본 공격 위력·속도 배율 */
  attackPowerMultiplier: number;
  attackSpeedMultiplier: number;
  /** 장비가 더한 공격속도·블록속도 능력치 (applyGearToParams). 속도 두 단계(GDD 7절 v6.373)에서 몸 능력치 몫 = playerStats − 이 값 — 장비 몫은 노력치 밖. 없으면 0 */
  gearSpeedStats?: { aspd: number; bspd: number };
  /** passive·환경(결계): 받는 피해 배율 */
  damageTakenMultiplier: number;
  /** 환경(황무지): 내 공격 위력 전체 배율 */
  playerPowerMultiplier: number;
  /** 가운데 메인 블록 등장 확률 +n (GDD 7-6 — 코등이·각인석·장신구 합산, %p): 서브 몫에서 비율대로 뗀다. 메인이 없으면 효과 없음. 상한 blockPool.mainShareMax */
  mainBlockShareBonus: number;
  /** 블록 관련 피해(블록·체인·필살·저장·콤보·해방 — playerHit 의 block 길) 배율. 실패형 줄기 0.5 (GDD 49-8, C.106), 그 밖 1 */
  blockDamageMultiplier: number;
  /** 기본 막기·회복 블록 위력 배율 (GDD 84장 7·8번, C.136): 속성 강화 단계 합에서 (buildCombatParams). 1 = 없음 */
  guardHealEnhance: number;
  /** 기본 공격 블록 위력 배율 (GDD 94장 B, C.147): 노멀 속성 강화 — 노멀은 기본 블록을 가진 것으로 보므로 노멀 흡수의 강화가 (속성 없는) 기본 공격 블록에 붙는다 (buildCombatParams).
   *  물공 특수 블록(그 속성 블록이 된 기본 공격)에는 붙지 않는다(코드 판단 — 물공 표 배율이 따로 있다). 1 = 없음 */
  basicAttackEnhance?: number;
  /** 블록 플레이 보정 (GDD 84장 3번, C.136): 블록 공격 피해 배율·치명 확률 가산 — 블록을 다 쓰는 플레이가 평타 자동전투보다 조금 세게 */
  blockPlayDamage: number;
  blockPlayCrit: number;
  /** 환경(안개): 이 간격(초)마다 블록 바의 순서가 섞인다. 0 = 없음 */
  trayShuffleSeconds: number;
  /** 리스크 게이지 비율(C.513, 옛 컨디션)·환경(폐가)·5바퀴 이후·폭주(호로화): 공허 블록 생성 확률 가산 */
  voidChanceBonus: number;
  /** 적 공격 한 번을 통째로 피할 확률 (GDD 101장 4번 — 폭주 중 risk.frenzyEvadeChance). 0 = 없음 */
  evadeChance: number;
  /** 해방 (GDD 83장, C.134 — 옛 저장형 필살기 자리): 이 전투에서 해방할 수 있는가. false 면 게이지도 차지 않는다 (튜토리얼·연습 등 부르는 쪽이 정한다) */
  liberationEnabled: boolean;
  /** 해방 게이지: 블록 1개 사용당, 체인 단계별 보너스(사용 한 번), 전투 시작 게이지(고정값, liberationStartGaugeOf — C.391) */
  liberationGaugePerBlock: number;
  liberationChainBonus: readonly number[];
  liberationStartGauge: number;
  /** C.154 (GDD 95장 B2): 피해로도 찬다 — 적 최대 체력만큼 주면 +liberationGaugePerDealt, 내 최대 체력만큼 받으면 +liberationGaugePerTaken (평타형·블록 안 쓰는 자동전투도 해방) */
  liberationGaugePerDealt: number;
  liberationGaugePerTaken: number;
  /** 해방 수치 (BALANCE.provisional.liberation): 지속, 해방 중 블록 생성 속도 배율(모든 생성 타이머가 이만큼 빨리 돈다), 해방 블록 위력(기본 공격 N회분), 끝날 때 리스크 */
  liberationSeconds: number;
  liberationSpawnSpeed: number;
  liberationPowerInAttacks: number;
  liberationRisk: number;
  /** 고유 효과 (레스렉시온/만해, 5단계~): 켜졌는가, 공격 속도·해방 블록 생성 배율, 전 능력치 배율 (수련 완료면 더 큼 — 부르는 쪽이 정한다) */
  liberationUnique: boolean;
  liberationAttackSpeed: number;
  liberationChainSpeed: number;
  liberationStatMultiplier: number;
  /** 원정 이벤트·시너지 (GDD 25-5, C.57): 전투 시작 체력 비율(함정), 시작 보호막 = 최대 체력 × 비율(성역·갈림길 — 받는 피해를 먼저 막는다), 적이 먼저 공격(매복) */
  playerStartHpFraction: number;
  startShieldFraction: number;
  enemyFirstStrike: boolean;
  /** 적 기본 공격 묶음 (GDD 123장 1, C.198): 기본 공격 간격 × 이 값, 한 대 피해 × 이 값 — 초당 피해는 같고 한 대가 굵어진다(강공격·졸개는 그대로). 1 = 그대로 */
  enemyHitPacing: number;
  /** 치명타 (C.63, GDD 28장 5번): 내 확률(기본 + 특성 critChance 합, 상한 critChanceMax), 치명 피해 배율, 적 확률. 공허 블록·반사·독 지속 피해 제외 */
  critChance: number;
  critMultiplier: number;
  enemyCritChance: number;
  critChanceMax: number;
  /** 블록 치명 (GDD 126-1 확정 ②, C.220): 블록 공격의 치명 확률·상한. 옛 상태(없음)는 평타 값 */
  blockCritChance: number;
  blockCritChanceMax: number;
  /** 진화체 특성 효과 (C.89, GDD 39장): 진화체 label 에서 계산한 효과 종류별 값 (src/engine/evolution/formAbilities.ts). 비면 효과 없음 */
  abilityEffects: AbilityEffects;
  /** 속성 피해 (C.101, GDD 48장): 속성 id(노멀 + 기본 원소) → %. 없는 칸은 0. 값은 elementDamageOf(출처 합)가 정한다 */
  elementDamage: Record<string, number>;
  /** 추가 데미지 (GDD 7-3 v6.399, C.672 — 던파식 '추가 데미지'): 비율. 내 일반 공격(basic)·블록(block) 1타가 닿으면 그 타 피해 × 값이 같은 순간 별도 피해로 한 번 더.
   *  추가 데미지는 다시 추가 데미지·흡혈·독·되갚기 같은 맞힌 뒤 효과를 부르지 않는다(provisional). 없으면 balance combat.extraDamage(0) */
  extraDamage?: { basic: number; block: number };
  /** 붕옥 데미지 (GDD 12-3 v6.406, C.679 — 사용자 "붕옥 부위 강화별 1%씩 올려서 총 150%" · "다름거 적용 안된 기본 뎀에서 … 붕옥뎀 증가된 만큼만"): 비율(1.5 = +150%).
   *  내 일반 공격·블록 1타마다 1차 피해(위력 × 기본 공격 1회분 × 공격 능력치 ÷ 적 방어 능력치 × 분류 배율 — 상성·속성·치명·증가 데미지·버프 전) × 비율을 최종 피해에 더한다(한 숫자). 펫·반사·추가 데미지는 없음. 없으면 0 */
  hogyokuDamage?: number;
  /** 전설 고유 효과·칭호 효과 합 (GDD 9-1·11-3 — legendUnique.ts). 없으면 상태·난수·결과가 예전과 같다 */
  unique?: UniqueParams | null;
  /** 물공 특수 블록 (GDD 49장, C.103): 물공 진화체의 기술(효과)·몸 보정(평타형 대가). C.757 (GDD 8-7 v6.487 진화체 고유 블록): 바뀌는 블록은 formBlock 하나뿐 — 옛 '기본 공격 블록 3계열 전부 + 자기 타이머' 폐지 */
  physBlock: PhysBlock | null;
  /** 진화체 고유 블록 (GDD 8-7 v6.487, C.757): 지금 진화체에서 이름·기술이 바뀌는 블록 = element 속성 흡수 블록(null = 기본 공격 블록)의 family 계열(null = 계열 무관).
   *  그 블록의 칸·강화·출현표 몫은 그대로. 없으면 null (초월자 kit 몸·데이터 없는 진화체) */
  formBlock?: { element: string | null; family: string | null; name?: string } | null;
  /** 물공 블록 생성원 타이머 간격(초) (GDD 49-11, C.105): 물공 몸은 기본 블록 몫에서 공격이 빠지고 이 타이머 하나가 물공 블록을 낸다. 블록 가속 배율은 나눈다 */
  physBlockSpawnSeconds: number;
  /** 타격 지연 (GDD 214장, C.357): 공격 주기는 그대로, 피해만 이 초 뒤 틱에 들어간다 = 그 공격 모션이 닿는 순간. 기본값 balance, 화면이 실제 동작 데이터로 바꾼다 */
  hitDelay: HitDelayParams;
  /** 몸동작 길이 (GDD 7-2 '빠른 간격의 모션'·'모션 중엔 평타 없음'·'블록 연속 사용 = 절충안', C.448): 없으면 옛 동작(평타 타이머는 블록 모션과 무관·빨리 감기 없음) */
  motion?: MotionParams;
  /** 초월자 전용 블록 (GDD 12-4 v6.048, C.441): 있으면 일반 블록(기본·흡수·물공) 대신 이 블록만 나온다. 없으면(null) 보통 블록 */
  kit?: CombatKit | null;
  /** 허무 적의 처형 수치 (GDD 8-8 v6.160 ④, C.531 — balance provisional.foeExecute). 없으면 처형 없음(옛 상태·테스트) */
  foeExecute?: FoeExecuteParams;
  /** 테스트 모드 적 설정 (GDD 17-4 v6.083, C.457): true = 적이 일반 공격·특수 행동·졸개 공격을 하지 않는다. 진짜 게임은 늘 없음 */
  enemyPassive?: boolean;
  /** 테스트 모드 적 설정 (GDD 17-4 v6.083, C.457): 적 일반 공격 간격(초)을 이 값으로 고정 (패턴·배율 무시). 진짜 게임은 늘 없음 */
  enemyAttackSecondsFixed?: number;
  /** 테스트 모드 적 설정 (GDD 17-4 v6.083, C.457): true = 적이 쓰러지지 않는다 — 체력이 0 에 닿으면 가득으로 되돌린다(허수아비). 진짜 게임은 늘 없음 */
  enemyImmortal?: boolean;
  /** 4단계 진화체 고유 능력·특수 블록·해방 변형 (GDD 8-7 1차, C.499): 규칙 데이터(evoUnique.ts). 없으면 없음 */
  evo?: EvoParams | null;
  /** 4단계 특성 풀 시뮬레이션 (trait-sim-1204, 초안 — 게임에는 아직 없음): 효과 목록·전투 밖 조건. 없으면 없음 */
  trait4?: Trait4Params | null;
  /** 뽑기 상점 탈착 특성의 조건부 효과 (GDD 5-6, detachFx.ts). 없으면 옛 전투 그대로 */
  detach?: DetachCombat | null;
}

/** 초월자 전용 블록 하나 (GDD 12-4 v6.048, C.441 — src/engine/transcendKit.ts 가 데이터 + 수치 + 강화로 만든다). 엔진은 장치만 본다:
 *  solo 체인 안 됨 · maxOnRail 레일 최대 개수 · counter 반격 창 · stack 최대 체인마다 스택 → 가득이면 마무리 기술 · releaseSwap 해방 중 대신 나오는 블록 · releaseOnly 해방 중에만 */
export interface CombatKitBlock {
  id: string;
  name: string;
  short: string;
  fx: string;
  /** 체인 n 의 기술 이름 */
  tierNames: string[];
  /** 출현 몫 (해방 밖 = releaseOnly 아닌 블록끼리, 해방 중 = releaseSwap 를 적용한 뒤 블록끼리 나눈다) */
  weight: number;
  maxOnRail?: number;
  /** 피해 = power × tiers[체인−1] × mult × 기본 공격 1회분 × 능력치 비 */
  power: number;
  tiers: number[];
  /** 강화 배율 (1 + 강 × perLevel) — 피해·회복에 */
  mult: number;
  solo?: boolean;
  releaseOnly?: boolean;
  releaseSwap?: string;
  /** 허 공식 몫 장치 (GDD 12-4 v6.052 붕옥 → v6.066 경화수월도): 블록이 나올 때마다 허 공식 × voidScale 확률로 따로 굴린다(order 작은 것부터, 먼저 걸린 것이 나옴 — 다 안 걸리면 weight 블록).
   *  riskGain 이 있으면(붕옥) 허 블록 자리(허 각인)·게이지 가득이면 안 나옴·쓰면 패널티 없이 게이지 +riskGain */
  voidSlot?: { base?: number; voidScale: number; riskGain?: number; order: number };
  /** 융합 중 쓰면 1블록마다 게이지 −riskCost (GDD 12-4 v6.052 프라고르) */
  riskCost?: number;
  /** 충전 평타 장치 (GDD 12-4 v6.069 이치고 월아천충): 쓰면 피해 없이 '다음 평타 = 충전 평타' 를 체인 수만큼 쌓는다. 충전 평타 = 기본 공격 × power, 이름 name */
  chargeShot?: { power: number; name: string };
  /** 몸동작 없음 (GDD 12-4 v6.073 월아천충): 블록 몸동작 줄(C.448)에 서지 않는다 — 모션 길이 0, 평타가 안 멈춘다 */
  noMotion?: boolean;
  /** 체인별 게이지 소모 (GDD 12-4 v6.069 — 1·2·3체인 −10/−15/−19): 해방 밖에서 쓰면 리스크 게이지(kit.riskDrain) −[체인−1]. 해방 중엔 안 깎인다 */
  chainRiskCost?: number[];
  /** 체인별 해방 게이지 (GDD 12-4 v6.069 — +12/18/23): 블록 1개당 기본 적립(gaugePerBlock·체인 보너스) 대신 이 값 */
  chainGauge?: number[];
  counter?: { windowSeconds: number; damageMult: number; critBonus: number; healLostFraction: number; line: string };
  stack?: { cutPerStack: number; maxCut: number; full: number; finisherName: string; finisherPower: number; enemyStunSeconds: number };
}

export interface CombatKit {
  id: string;
  liberationName: string;
  stackName: string;
  blocks: CombatKitBlock[];
  evadeChance: number;
  revive?: { hpFraction: number; line: string };
  /** 회피 성공 뒤 치명 버프 (GDD 12-4 v6.066): seconds 동안 내 치명 확률 +critChance(평타·블록, 상한 그대로)·치명 피해 배율 +critDamage. 다시 회피하면 새로 셈 */
  evadeBuff?: { seconds: number; critChance: number; critDamage: number };
  /** 해방 = 게이지 모드 체인지 (GDD 12-4 v6.052 붕옥 융합 · v6.054): 게이지(붕옥 감응도) = 원정 리스크 그 자체 — params.riskStart 로 시작, floor 밑으로 안 감, limit 최대,
   *  전투가 끝나면 원정이 끝 값으로 맞춘다. 게이지 ≥ minRisk 면 언제든 해방(지속 시간 없음), 해방 중 minRisk 밑으로 떨어지면 풀림. 게이지는 voidSlot 블록으로 오르고 riskCost 블록으로 깎인다 */
  riskRelease?: { floor: number; minRisk: number; limit: number };
  /** 해방 중엔 기본 장치가 꺼진다 (GDD 12-4 v6.052 융합 중): 회피 0 · 되살아나기 없음 · 스택 없음(해방하면 0) */
  releaseBare?: boolean;
  /** 리스크 패널티 없음 (GDD 12-4 v6.050): 원정이 돌파(폭주)를 만들지 않는다 — 전투 엔진은 표시만 */
  riskPenaltyFree?: boolean;
  /** 게이지 소모형 리스크 (GDD 12-4 v6.069 이치고 호로화): 게이지 = 원정 리스크(params.riskStart, 원정이 출발·보스전마다 limit 로 채움), 전투 안에서는 깎이기만 한다.
   *  공허 블록 없음. 해방 = 보통 해방 게이지로(지속 시간 없음) — 해방 중엔 블록이 게이지를 안 깎고 충전 평타마다 −shotCost, 게이지 0 이면 해방이 풀린다 */
  riskDrain?: { limit: number; shotCost: number; tickSeconds: number; tickCost: number };
  /** 평타 n대마다 전용 블록 1개 추가 생성 (GDD 12-4 v6.070 이치고 — 출현표에서, 생성 타이머·주기와 무관, 바가 가득이면 없음) */
  bonusBlockEvery?: number;
  /** 수련 → 두 번째 해방 (GDD 12-4 v6.069 이치고 무월수련·무월, riskDrain 과 같이): 게이지가 0 이면 수련 게이지(평타 +perBasic · 블록 1개 +perBlock, full 이면 가득)로 바뀐다.
   *  가득이면 해방 버튼이 releaseName — 수동 해방(만해 수치, 지속 시간 없음). 그 동안 평타 1대마다 스택 +1, stacks 면 다음 평타 = finisherName
   *  (기본 공격 × finisherPower + 바의 충전 블록 1개당 × finisherPerBlock, 그 블록들 소모) → 해방이 풀리고 게이지 limit · 수련 0.
   *  수련 게이지 모드 동안(두 번째 해방 전) 주는 피해 × damageMult (v6.074). 첫 해방 중엔 tickSeconds 마다 게이지 −tickCost (v6.070) */
  mastery?: { name: string; releaseName: string; finisherName: string; perBasic: number; perBlock: number; full: number; damageMult: number; stacks: number; finisherPower: number; finisherPerBlock: number; cine?: KitFinisherCine };
  /** 전투 모드 id (GDD 12-4 이치고 기본/천년혈전, C.460 — 런 로그). 모드가 없는 kit 은 없음 */
  mode?: string;
  /** 자세 모드 (GDD 12-4 천년혈전, C.460): 있으면 해방 = 지금 자세 스택으로 그 자세의 만해, 출현 = 지금 자세 블록만 */
  stance?: CombatStanceKit;
}

/** 자세 하나 (C.460): 장치만 — 엔진은 자세·블록 id 로 분기하지 않는다.
 *  block 이 자세에서만 나오는 블록 · speedPerStack 스택 1당 공격속도 · powerPerStack 스택 1당 평타 피해 · clones 만해 중 바의 이 자세 블록 perChain 개마다 분신(평타마다 같은 피해) ·
 *  fixed 평타 간격 고정(만해 중 releaseAttackSeconds — 빠른 몫 = 추가 피해) · hold 유지 1초마다 평타 피해 + · draw 블록 누르기 → 떼면 발도 충전, 넘기면 자세 무너짐 ·
 *  parry 막기 버튼 = 패링 · lanterns 만해 중 블록 = 회색(불 켜기) */
export interface CombatStance {
  id: string;
  name: string;
  block: string;
  releaseName: string;
  /** 스택 표시 아이콘 (GDD 7-13, C.471 — 데이터 stances[].icon, 화면만 읽음) */
  icon?: string;
  speedPerStack?: number;
  powerPerStack?: number;
  clones?: { perChain: number; max: number };
  fixed?: { attackSeconds: number; releaseAttackSeconds: number };
  hold?: { perSecond: number; max: number };
  draw?: { name: string; maxPower: number; fullSeconds: number; stackEverySeconds: number; stacks: number; breakSeconds: number; breakTaken: number };
  parry?: { name: string; windowSeconds: number; stacks: number; power: number; ignoreDefense: number; stunSeconds: number };
  lanterns?: { basicPower: number; max: number; perStacks: number; perPower: number; perStun: number; perTaken: number };
}

/** 자세 모드 공통 (C.460): 재사용 대기 · 스택 지속 · 상한 · 만해 가능 스택 */
export interface CombatStanceKit {
  stances: CombatStance[];
  switchSeconds: number;
  stackSeconds: number;
  stackMax: number;
  releaseAt: number;
}

/**
 * 마무리 평타 연출 (GDD 12-4 v6.102 최후의 월아천충 연출, C.473 — 데이터 kit.mastery.finisherCine): 쏘는 순간부터 seconds 동안 내 캐릭터 무적(받는 피해 0)·
 * 적 행동·내 평타·블록 생성·블록 사용이 멈추고, 피해는 hitSeconds 뒤(몸 동작 motion 의 타격 시각)에 들어간다. 연출이 끝나야 두 번째 해방이 풀린다.
 * captions = [초, 자막] — 화면이 이 시각에 자막 띠를 띄운다(엔진은 안 씀)
 */
export interface KitFinisherCine {
  motion: string;
  seconds: number;
  hitSeconds: number;
  captions: [number, string][];
}

/** 타격 지연(초) — 종족 무관, 숫자만. basic 내 평타 / block 블록 공격 기본값 / blockBy 계열·단계별(`계열:단계`)·'combo'·'liberation' / enemy 적 기본 공격 / heavy 강공격 착탄 / counter 반격 */
export interface HitDelayParams {
  basic: number;
  block: number;
  blockBy?: Record<string, number>;
  enemy: number;
  heavy: number;
  counter: number;
}

/** 한 몸동작의 길이 (GDD 7-2, C.448): 1배 초. 몸동작만(이펙트 시간줄은 따로 — '모션과 이펙트는 따로 계산'). total = 전체, hit = 첫 타격 시각(앞 자르기는 여기까지 = 준비 동작) */
export interface MotionSpec {
  total: number;
  hit: number;
}

/** 몸동작 표 (GDD 7-2, C.448) — 종족 무관, 숫자만. fastMax 최대 빨리 감기 배율 · basic 일반 공격 · block 블록 기본값 · blockBy 블록 키(blockHitKey·'combo'·'liberation')별.
 *  기본값은 balance(화면 없을 때 — 봇·시뮬), 화면이 실제 동작 데이터로 바꿔 넣는다(attackFx motionsOf) */
export interface MotionParams {
  fastMax: number;
  basic: MotionSpec;
  block: MotionSpec;
  blockBy?: Record<string, MotionSpec>;
  /** 블록 모션 기준 길이 (GDD 7절 v6.106 '같은 진화 단계 = 블록 모션 길이 통일', C.476 → v6.226 진화 단계별, C.552): 줄 = [1체인, 2체인, 3체인] 초(값이 하나면 체인 무관).
   *  ascended(아란칼화/만해 구상화를 깬 몸) → byTier[진화 단계(tierIndex)] → default 순으로 고른다.
   *  있으면 블록 몸동작(위 표의 실제 동작 길이)을 이 길이로 늘이거나 줄인다 — 타격 시각은 같은 배율. 없으면 실제 동작 길이 그대로(옛 동작) */
  blockLength?: { default: readonly number[]; byTier?: Readonly<Record<string, readonly number[]>>; ascended?: readonly number[] };
  /** 블록 모션 시간 −비율 (0~1, 장비 '모션 시간' — applyGearToParams 가 상한까지 넣는다): 블록 몸동작 길이·타격 시각 × (1 − 값). 평타·적·마무리 평타 연출(finisherCine)은 그대로 */
  blockCut?: number;
  /** 이 몸의 진화 단계 (blockLength.byTier 키 — applyEvolutionToParams 가 넣는다) */
  tier?: number;
  /** 이 몸이 아란칼화/만해 구상화를 깼다 (blockLength.ascended — applyEvolutionToParams 가 넣는다, C.552) */
  ascended?: boolean;
  /** 짧은 블록 동작의 준비 동작(타격 앞) 최대 늘임 배 (GDD 7절 v6.320, C.610): 남는 시간은 타격 자세 멈춤. 없으면 2 */
  windupStretchMax?: number;
  /** 블록 타격 시각 = 총 길이 × 이 값, 모든 계열·체인·몸 같음 (GDD 7절 v6.699, C.985). 없으면 그림마다의 타격 시각(옛 동작) */
  blockHitRatio?: number;
  /** 실제 길이가 이 초 이상인 동작 = 긴 연출(무월 등) — 타격 시각을 맞추지 않는다 */
  cineMinSeconds?: number;
}

/** 간격에 맞춘 몸동작 (GDD 7-2 '빠른 간격의 모션'): rate 재생 배율 · trim 앞에서 자른 길이(1배 초) · length 실제 재생 길이(초) · hitIn 시작부터 타격까지(초) */
export interface MotionFit {
  rate: number;
  trim: number;
  length: number;
  hitIn: number;
}

/** 전투용 소모품 효과 (GDD 105장 수정 3, provisional): heal = 최대 체력 × fraction 회복(성향·강화 회복 보정 곱), haste = seconds 동안 블록 생성 × spawnMult */
export type BattleItemEffect =
  | { id: string; effect: 'heal'; fraction: number }
  | { id: string; effect: 'haste'; seconds: number; spawnMult: number };

/** 장비 발동 효과 (GDD 105장 수정 4, provisional): shield = seconds 동안 받는 피해 −reduction, burst = 기본 공격 powerInAttacks 회분 피해 */
export type ActiveGearEffect =
  | { id: string; effect: 'shield'; seconds: number; reduction: number }
  | { id: string; effect: 'burst'; powerInAttacks: number };

/** 물공 특수 블록 (GDD 49장·49-1 2번): 계열은 블록마다 그대로, 이름·속성·효과만 바뀐다. 수치는 BALANCE.provisional.physBlocks 에서 formAbilities 가 채운다 */
/** damage = 평타형 대가 (GDD 84장 3번, C.142): 물공 몸이 주는 피해 배율(없으면 1) — 블록을 다 쓰는 블록형 몸이 조금 더 세게 */
export type PhysBlock = { element: string; power: number; damage?: number } & (
  /** 흙: 사용 후 seconds 동안 받는 피해 −takenReduction, 그동안 맞을 때마다 다음 평타 +perHit(최대 max, 평타 한 번에 다 씀) */
  | { effect: 'stoneStance'; seconds: number; takenReduction: number; perHit: number; max: number }
  /** 혈: 다음 평타 hits 회 +bonus, 적이 seconds 동안 공격·행동 못 함 */
  | { effect: 'knockback'; hits: number; bonus: number; seconds: number }
  /** 불: 약한 불 공격 블록 (쌓아 두는 용, 특성 emberStack 이 센다) */
  | { effect: 'ember' }
  /** 물: 사용 후 seconds 동안 평타 간격 −haste */
  | { effect: 'wave'; seconds: number; haste: number }
  /** 뇌: 다음 평타 hits 회는 두 번 때림(각 each) */
  | { effect: 'flash'; hits: number; each: number }
  /** 노멀: 쓰는 순간 평타 1회가 바로 나가고 평타 타이머는 처음부터 */
  | { effect: 'shout' });

/** 이 공격에 붙은 속성 피해: 받은 칸(속성 id들, 융합이면 2개)·합친 % (전투 로그 표시용) */
export interface ElemHit {
  ids: string[];
  pct: number;
}

/** 진화체 특성 효과 종류 (C.89, GDD 39장). 엔진은 진화체·종족을 모르고 효과 종류만 안다. 값은 BALANCE.provisional.abilities × 세기 */
export interface AbilityEffects {
  /** 모든 블록 위력 +비율 (노멀 '균형') */
  blockPower?: number;
  /** 속성 피해 +비율 (4단계 한 줄 특성 elementDamage, C.514 석양홍 '불 피해 +8%') — evolution.ts 가 elementDamage(%) 칸에 더한다 */
  evoElementDamage?: Record<string, number>;
  /** 내 공격(블록·평타·필살 등)이 적 방어·정신력을 이 비율만큼 무시 (불 '작열', GDD 45장 3번) */
  ignoreDefense?: number;
  /** 받은 피해를 쌓아 최대 체력 × threshold 에 닿으면 쌓인 양 × ret 를 적에게 (흙 '되갚기') */
  thorns?: { threshold: number; ret: number };
  /** 기본 공격이 이 확률로 한 번 더 (뇌 '연타', 연타는 다시 연타 안 함) */
  doubleHit?: number;
  /** 평타 피해 +비율 (뇌 '연타' 평타 몫 — 코딩381, GDD 8-6: 연격 6% + 평타 +8%) */
  basicBonus?: number;
  /** 체력 비율이 낮을수록 주는 피해 ↑, fullAt 이하에서 +max (혈 '피의 갈증') */
  bloodlust?: { max: number; fullAt: number };
  /** 전투 everySeconds 마다 주는 피해 +per (최대 +max) — 부식(독)·억눌린 힘(억제) */
  corrode?: { per: number; everySeconds: number; max: number };
  rampUp?: { per: number; everySeconds: number; max: number };
  /** 체인 N 을 쓰면 다음 블록이 생성 간격 × perChain × (N−1) 만큼 빨리 (허 '연쇄') */
  chainHaste?: number;
  /** 상성 불리(내 공격 약함·적 공격 강함)를 ×1 로 (완전형 '완성') */
  noWeak?: boolean;
  /** 체력 below 아래에서 주는 피해 +bonus (한계 '폭주(호로화)') */
  desperate?: { below: number; bonus: number };
  /** 강적·보스에게 주는 피해 +비율 (사냥꾼) */
  eliteSlayer?: number;
  /** 전투마다 1번, 쓰러질 때 최대 체력 × 이 비율로 버틴다 (환생 '다시 일어남') */
  lastStand?: number;
  /** 주는 피해 +dealt · 받는 피해 −taken (히든 통로 '변이의 기운', GDD 149장 2) */
  mutation?: { dealt: number; taken: number };
  // ── 물공 특성 (GDD 49장, C.103) — 모두 평타 쪽 ──
  /** 되갚기가 터지면 다음 평타 hits 회 피해 +bonus (흙 '굳은 주먹') */
  hardFist?: { hits: number; bonus: number };
  /** 넉백 중인 적에게 평타 흡혈 ×이 배율 (혈 '피 냄새') */
  bloodScent?: number;
  /** 블록 바에 쌓인 element 공격 블록 1개당 평타 피해 +per (최대 +max) (불 '불씨 모으기') */
  emberStack?: { element: string; per: number; max: number };
  /** 평타가 연속으로 맞을 때마다 평타 피해 +per (최대 +max), 내가 맞으면 0 (물 '물살') */
  current?: { per: number; max: number };
  /** 평타 이 횟수마다 블록 1개가 바로 생긴다 (뇌 '충전') */
  charge?: number;
  /** 스킬 블록 1개를 쓸 때마다 이번 전투 평타 피해 +per (최대 +max) (노멀 '단련') */
  tempering?: { per: number; max: number };
  // ── 4단계 한 줄 특성 (GDD 8-7 1차, C.499 — uniques.json traits) ──
  /** 공격 속도 + (평타 간격 ÷ (1 + 값)) */
  evoAttackSpeed?: number;
  /** 평타 치명 확률 +(상한도 같이) · 블록 치명 확률 +(상한도 같이) */
  evoCrit?: number;
  evoBlockCrit?: number;
  /** chain 체인 블록 위력 +bonus */
  chainPower?: { chain: number; bonus: number }[];
  /** 피해 계산 능력치 = 공격력·지능 중 높은 쪽 */
  offenseMax?: boolean;
  /** 처형 '소멸선' (GDD 8-8): 적 체력 line 이하에서 평타 = 처형, 강적·보스는 그 아래에서 주는 모든 피해 ×eliteMult */
  execute?: { line: number; eliteMult: number };
  // ── 4단계 한 줄 특성 2차 (GDD 8-7 2차, C.515) ──
  /** 치명 피해 + (평타·블록) */
  evoCritDmg?: number;
  /** 블록 생성 간격 −비율 */
  evoSpawnCut?: number;
  /** 흡혈 + (내 공격 피해의 비율만큼 회복 — 혈 흡혈과 같은 전투 상한) */
  evoDrain?: number;
  /** 내가 거는 독 지속 피해 + */
  evoPoisonDot?: number;
}

/** 화면 글자가 뜨는 특성·물공 블록 발동 (런 로그 abilityProcs 키) */
export type AbilityProc = 'doubleHit' | 'thorns' | 'lastStand' | 'chainHaste' | PhysBlockEffect | PhysAbilityEffect;

/** 보스전 재료 (보스 데이터 + BALANCE.provisional.boss): 엔진은 보스 id 로 분기하지 않고 페이즈 구간·기믹 종류만 읽는다 */
export interface BossSetup {
  id: string;
  /** 2페이즈부터: 적 체력이 최대 체력 × belowHpFraction 이하가 되면 그 페이즈로, 기본 공격 간격 × attackSecondsMult */
  phases: { belowHpFraction: number; attackSecondsMult: number }[];
  /** 기믹 종류: seal·summon·element 를 엔진이 처리한다 (reflect 는 종류 자리) */
  gimmick: 'seal' | 'summon' | 'element' | 'reflect';
  /** seal: 이 간격(초)마다 블록 바의 블록 cells 칸을 seconds 초 동안 봉인 */
  sealEverySeconds: number;
  sealSeconds: number;
  sealCells: number;
  /** summon: everySeconds 마다 졸개 1마리(이미 있으면 건너뜀). 졸개 = 내 피해를 먼저 받는 방패(체력 기본 공격 hpInAttacks 회분), attackSeconds 마다 기본 공격 attackInAttacks 회분 */
  summon?: { everySeconds: number; hpInAttacks: number; attackSeconds: number; attackInAttacks: number };
  /** element: 2페이즈부터 페이즈마다 바뀌는 보스 속성 (phases 와 같은 순서·길이) */
  elementShifts?: string[];
  /** 시간 제한(초): 넘기면 패배 */
  timeLimitSeconds: number;
  /** 상대 규칙(GDD 11-2, duelRule.ts)이 보스 장치만 빌린 전투 = 보스가 아니다: 보스 이름표·보스 처형선을 쓰지 않는다 */
  rule?: boolean;
}

/** 블록 출현표 한 칸 (GDD 84장 6번, C.136): 생성 타이머가 블록을 낼 때 이 확률로 하나를 뽑는다 (합 1).
 *  source = 블록 생성원(공허는 null), family = 블록 계열, phys = 물공 생성원 몫(계열은 뽑을 때 고르게) */
export interface SpawnEntry {
  kind: 'skill' | 'void';
  source: CombatSkill | null;
  family: string | null;
  chance: number;
  phys?: boolean;
}
