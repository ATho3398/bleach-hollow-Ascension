// 데이터 파일(src/data/**) 구조. 내용은 아직 비어 있다. 임시 데이터에는 provisional: true 를 붙인다 (GDD 12장).


/** 종족별로 달라지는 표시 텍스트: 종족 id → 문자열. 엔진 로직은 id 만 쓰고 텍스트는 여기서 읽는다 */
/** 키 '*' 는 모든 종족 공통 값(해당 종족 키가 없을 때 쓴다) */
export type PerFaction<T> = Record<string, T>;

/** 종족 키 → '*' → (둘 다 없으면) 처음 적힌 값. 새 종족 json 만 넣고 표시 글을 아직 안 쓴 상태에서도 앱이 멈추지 않게 한다 (GDD 2-1) —
 *  지금 있는 종족의 빠진 글은 tests/review1222-core.test.ts 가 잡는다 */
export function pickFaction<T>(map: PerFaction<T>, factionId: string): T {
  const v = map[factionId] ?? map['*'] ?? Object.values(map)[0];
  if (v === undefined) throw new Error(`종족 ${factionId} 의 표시 텍스트가 없다`);
  return v;
}

export interface EnemyDef {
  id: string;
  name: PerFaction<string>;
  class: 'normal' | 'elite';
  /** 종족 (GDD 6-7, src/data/enemies/races.json): 사신·퀸시·호로·인간. 필수. 내 종족에 따라 이름이 바뀌는 적(번호 보유자)은 종족별 표. 상성 없음 */
  race: string | PerFaction<string>;
  /** 체력: 절대값이 아니라 "플레이어 기본 공격 N회 분량" (CLAUDE.md 규칙 3, GDD 3-5) */
  hpInAttacks: number;
  /** 기본 공격 1회 피해: "플레이어 기본 공격 N회 분량" (절대값 금지, CLAUDE.md 규칙 3) */
  attackInAttacks: number;
  /** 속성 (GDD 20-2, src/data/elements): 상성·흡수 조건·흡수 특성 후보·속성 노력치가 이것으로 정해진다 (C.47: 옛 약점 계통·흡수 계통을 대체) */
  element: string;
  /** 공격 분류 (GDD 20-1): 적의 공격(기본·강공격·반격)이 내 방어(물리)·정신력(특수)·둘의 평균(혼합) 중 무엇에 막히는가 */
  category: AttackCategory;
  /** 일반 공격(·반격)의 분류 (GDD v6 7-10, 임시·provisional): 없으면 category 를 물려받는다. mixed = 공격마다 physicalShare 비율로 물리/특수를 굴림 */
  attackCategory?: AttackCategory;
  /** 굴림(mixed)일 때 물리로 나갈 비율 0~1 (없으면 balance combat.mixedPhysicalShare). 나머지는 특수 */
  physicalShare?: number;
  /** 능력치 성향 (GDD 20-3): 그 단계 기준 능력치에 곱하는 배율. 없는 능력치는 1. 방어·정신력 차이가 내 공격 분류 선택을 의미 있게 한다. 임시 */
  statBias?: Partial<Record<StatId, number>>;
  /** 흡수하면 오르는 노력치 (GDD 20-4, 임시): 능력치 → 점수 */
  ev: Partial<Record<StatId, number>>;
  /** 행동 패턴 (GDD 3-5, 14-5). 없으면 기본형(기본 공격만). 수치 전부 임시 */
  pattern?: EnemyPattern;
  /** true 면 원정 출현 풀에 들어가지 않는다 (테스트·연습용 고정 적) */
  testOnly?: boolean;
  /** 미니 얼굴 자르기 기준점 (사용자 2026-12-08 "샌드트랩 미니 페이스온 뭐야. 사진 바꿔 얼굴쪽으로"): 적 도감 그림 칸과 같은 화면(배율 적용 뒤)에서 얼굴 가운데 x·y(0~1) · 확대 zoom(1 = 그림 전체).
   *  없으면 FACE_CROP_DEFAULT(그림 위쪽 가운데). 미니 얼굴(모험 자주 나오는 적 바둑판·흡수 화면 상대 초상)이 같은 함수(ui/enemyFace)로 읽는다 */
  faceCrop?: { x: number; y: number; zoom?: number };
  /** 등급 (GDD 198장): 강적·보스만, src/data/enemies/grades.json 의 id. 도감에서만 보인다 */
  grade?: string;
  provisional?: boolean;
}

export type EnemyAction = 'heavy' | 'seal';

/** 적 행동 패턴 종류 (GDD 14-5). 엔진은 이 식별자로만 분기한다 (적 id 분기 금지).
 *  일반 적: basic(기본) / swift(속공: 공격 간격 짧고 한 방은 약함) / sturdy(단단: 체력 많고 느림).
 *  강적: heavy-seal(강공격↔봉인 번갈아) / heavy-chain(연속 강공격) / stance(방어 자세 구간 + 반격) */
export type EnemyPatternKind = 'basic' | 'swift' | 'sturdy' | 'heavy-seal' | 'heavy-chain' | 'stance';

export const ENEMY_PATTERN_KINDS: readonly EnemyPatternKind[] = ['basic', 'swift', 'sturdy', 'heavy-seal', 'heavy-chain', 'stance'];

interface PatternBase {
  provisional?: boolean;
}

/** 일반 적 강공격 칸 (GDD 7-10 v6.614, C.901) */
interface NormalHeavyPart {
  heavyCategories?: AttackCategory[];
  everySeconds: number;
  castSeconds: number;
  heavyInAttacks: number;
  /** 예고 중에도 일반 공격 타이머가 흐른다(밀린 일반 공격은 착탄 뒤 바로) — 막은 강공격이 일반 공격 한 대를 지우지 않게 (C.901) */
  keepAttackTimer?: boolean;
}

export type EnemyPattern =
  | (PatternBase & { kind: 'basic' })
  /** 기본 공격 간격(초)을 데이터로 바꾼다. 속공 = 짧게, 단단 = 길게 (한 방 세기는 enemy.attackInAttacks) */
  | (PatternBase & { kind: 'swift'; attackSeconds: number })
  | (PatternBase & { kind: 'sturdy'; attackSeconds: number })
  /** 일반 적 강공격 (GDD 7-10 v6.614, C.901): 일반 패턴 + 엔진 강공격. 데이터 파일에는 쓰지 않고 전투 시작 때 balance combat.normalHeavy 로 붙인다(withNormalHeavy) */
  | (PatternBase & NormalHeavyPart & { kind: 'basic' })
  | (PatternBase & NormalHeavyPart & { kind: 'swift' | 'sturdy'; attackSeconds: number })
  | (PatternBase & {
      kind: 'heavy-seal';
      /** 강공격 순번(한 주기 안 1번째·2번째…)별 분류 (GDD v6 7-10, 임시·provisional). 없거나 모자라면 그 적 category, mixed = 굴림 */
      heavyCategories?: AttackCategory[];
      /** 특수 행동 간격(초): 직전 행동이 끝난 뒤 이만큼 지나면 다음 행동 */
      everySeconds: number;
      /** 행동 순서 (끝나면 처음부터 반복) */
      sequence: EnemyAction[];
      /** 강공격 시전(예고) 시간(초). 시전 중에는 기본 공격을 하지 않는다 */
      castSeconds: number;
      /** 강공격 피해: 플레이어 기본 공격 N회 분량 */
      heavyInAttacks: number;
      /** 봉인: 이 시간(초) 동안 스킬 블록 생성 정지 */
      sealSeconds: number;
    })
  | (PatternBase & {
      kind: 'heavy-chain';
      /** 강공격 순번(한 주기 안 1번째·2번째…)별 분류 (GDD v6 7-10, 임시·provisional). 없거나 모자라면 그 적 category, mixed = 굴림 */
      heavyCategories?: AttackCategory[];
      everySeconds: number;
      /** 첫 강공격 시전 시간(초) */
      castSeconds: number;
      /** 강공격 한 방의 피해: 기본 공격 N회 분량 */
      heavyInAttacks: number;
      /** 한 번의 연속 강공격에서 연달아 치는 횟수 */
      hits: number;
      /** 둘째 방부터의 시전 시간(초): 막기 판단이 빨라진다 */
      followCastSeconds: number;
    })
  | (PatternBase & {
      kind: 'stance';
      everySeconds: number;
      /** 방어 자세 지속 시간(초) */
      stanceSeconds: number;
      /** 자세 중 내 블록 피해 배율 (<1) */
      blockDamageMultiplier: number;
      /** 자세 중 블록을 쓸 때마다 받는 반격: 기본 공격 N회 분량 (막기 상태면 경감) */
      counterInAttacks: number;
    });

/** 능력치 7종 (GDD v6 8절, C.446 — 옛 6종의 속도를 공격속도·블록속도로 나눔): 체력·힘·지능·방어·정신력·공격속도·블록속도. 이름은 src/data/elements/stats.json */
export const STAT_IDS = ['hp', 'atk', 'int', 'def', 'spr', 'aspd', 'bspd'] as const;
export type StatId = (typeof STAT_IDS)[number];
export type Stats = Record<StatId, number>;

/** 공격 분류 3종 (GDD 20-1): 물리 = 힘 vs 방어, 특수 = 지능 vs 정신력, 혼합 = 둘의 평균. 종족 설정 계열(families[].category)이 정한다 */
export const ATTACK_CATEGORIES = ['physical', 'special', 'mixed'] as const;
export type AttackCategory = (typeof ATTACK_CATEGORIES)[number];

/** 속성 종류 (GDD 20-2): 노멀(상성 없음) / 원소(순환 상성) / 특수(상성 대신 효과) */
export type ElementKind = 'normal' | 'elemental' | 'special';
/** 특수 속성 효과 (수치는 BALANCE.provisional.elements): drain = 준 피해 일부 흡혈, poison = 지속 피해. 허는 공격 효과 없음 (GDD 45장 5번 "허 방무 없애" — 허의 개성은 속성 특성 '연쇄') */
export type ElementEffect = 'drain' | 'poison';

export interface ElementDef {
  id: string;
  kind: ElementKind;
  /** 원소만: 이 속성이 강하게 치는 속성 1개 (순환: 물 → 불 → 흙 → 뇌 → 물) */
  beats?: string;
  /** 특수만: 효과 종류 */
  effect?: ElementEffect;
  name: PerFaction<string>;
  /** 칩에 쓰는 약어 (보통 한 글자, 허무는 두 글자 — 동그라미 대신 알약) */
  abbr: PerFaction<string>;
  /** 표시 색: 기존 디자인 토큰 이름 (`--bha-…`). 새 색은 만들지 않는다 (CLAUDE.md 7번) */
  color: string;
  /** 적 전용 속성 장치 (C.516 GDD v6.154 — 옛 허무): 이 속성 블록(특성)은 플레이어가 얻지 못하고(흡수·보스 보상·상점·지급 전부),
   *  이 속성 적의 흡수 = 능력치만·놓아주기만. 특수 속성만. **지금 켠 속성 없음** — 허무는 GDD 8-8 v6.160(사용자 2026-11-23 "허무도 흡수 가능해")로 되돌림(C.531) */
  enemyOnly?: boolean;
  /** 이 속성 4단계 일반 진화체는 없다 — 히든만 (GDD 8-5·8-7 '허무 일반 진화체는 없다', C.531): 생성기가 그 속성 4단계 일반을 retired 로 만든다(옛 세이브 호환용 데이터). 특수 속성만 */
  hiddenFormOnly?: boolean;
  /** 이 속성 적은 나를 처형할 수 있다 (GDD 8-8 v6.160 ④, C.531): 내 체력이 적 등급별 선 이하인 동안 주기마다 처형 시도 — 수치는 balance provisional.foeExecute. 특수 속성만 */
  foeExecute?: boolean;
  /** 혈·독·허무 블록의 '블록 특성' 1개 자리 (GDD 8-2 — 내용 **[미정]**, C.531): 지금은 null 만(효과 없음, 화면에 안 보임). 정해지면 이 칸에 효과 데이터를 넣는다 */
  blockTrait?: null;
}

export const TRAIT_KINDS = ['skill', 'passive', 'part'] as const;
export type TraitKind = (typeof TRAIT_KINDS)[number];

/** 스킬 블록 역할: 공격 / 막기 / 회복 (GDD 3-5) */
export const SKILL_ROLES = ['attack', 'guard', 'heal'] as const;
export type SkillRole = (typeof SKILL_ROLES)[number];

/** 체인 추가 효과 종류(엔진): reflect = 그 막기로 막은 피해의 value배 반사, cleanse = 봉인 해제 + 저장형 필살기 게이지 +value (C.118 전에는 SP +value) */
export const CHAIN_BONUS_KINDS = ['reflect', 'cleanse'] as const; // 옛 stagger(적 행동 지연) 삭제 (C.705, 사용자 2026-12-08 "없애")
export type ChainBonusKind = (typeof CHAIN_BONUS_KINDS)[number];
export interface ChainBonus {
  kind: ChainBonusKind;
  value: number;
}

/** passive 특성이 바꾸는 값: 기본 공격 위력, 기본 공격 속도, 받는 피해, 블록 생성 속도(GDD 20-3 v3.6: 블록 생성은 패시브·고유 특성으로만 빨라진다) */
export const PASSIVE_STATS = ['attackPower', 'attackSpeed', 'damageTaken', 'blockSpawn'] as const;
export type PassiveStat = (typeof PASSIVE_STATS)[number];

export interface TraitDef {
  id: string;
  /** 속성 id (GDD 20-2, C.47: 옛 계통을 대체). 블록 색·상성·자기 속성 보정·속성 보너스(같은 속성 3개)·바스트로데 진화 속성을 정한다 */
  element: string;
  kind: TraitKind;
  name: PerFaction<string>;
  /** 블록 위에 쓰는 약어: 2줄 × 2~4자 (UI 디자인 HANDOFF 5-1, GDD 15-2). 없으면 이름 앞 4글자로 대체한다 */
  abbr?: PerFaction<string>;
  /** 설명: 종족별 텍스트(키 '*' 는 공통) */
  description: PerFaction<string>;
  /** 보스 특성 (GDD 25-3, C.58): 그 보스를 이긴 흡수 화면에서만 확정 후보로 나온다(일반 흡수 후보에 안 섞인다). 희귀 특성은 C.213 에 삭제(GDD 136장 1) */
  boss?: boolean;
  /** skill: 블록 역할 (GDD 3-5). 계통과 역할은 별개다 */
  role?: SkillRole;
  /** skill: 블록 위력 = 플레이어 기본 공격 N회 분량의 피해 (guard·heal 도 작은 피해를 준다) */
  powerInAttacks?: number;
  /** skill 공격 블록: 계열 id (GDD 17-3). 같은 계열 공격 블록이 바에서 연속이면 체인이 된다. 계열 목록·단계별 기술은 종족 설정(families)이 정한다. 막기·회복은 계열 없음.
   *  특수 속성(혈·독·허무) 블록은 계열 없는 1종일 수 있다 (GDD 8-2 v6.161, C.531 허무 블록) — 같은 블록끼리 체인, 단계 배율 = 공용 체인 배율 */
  family?: string;
  /** skill 막기·회복: 체인3(chainBonusFromChain) 이상으로 쓰면 붙는 추가 효과 1개. 공격은 계열 단계 기술(종족 설정)이 정하므로 없다 */
  chainBonus?: ChainBonus;
  /** passive: 자동 적용 배율 (기본 공격 위력·속도, 받는 피해, 블록 생성 속도) */
  /** C.447 (GDD v6.055 8절 사용자 '옵션 = 간격 −n초'): 속도(attackSpeed·blockSpawn)는 multiplier 대신 secondsCut(간격 −초, 0.01 단위) */
  passive?: { stat: PassiveStat; multiplier?: number; secondsCut?: number };
  /** 치명타 확률 가산 (C.63 `critChance` 효과 키, 0~1): 슬롯에 장착하면 내 치명타 확률에 더한다(종류 무관, 여럿이면 합) */
  critChance?: number;
  /** skill 공격 블록: 적 체력 구간 강화 (GDD 8-8 v6.162 진화 전 허무 블록, C.531) — 적 체력이 낮을수록 세다. 구간·배율은 balance provisional.combat.foeHpBands */
  foeHpBands?: boolean;
  /** 진화체 전용 블록 (C.808, GDD 8-7 v6.531 히든 완성형(속성 없음+혼합) 고유 블록): 흡수 후보·테스트 지급·상점에 안 나오고 그 진화체가 되면 1번 칸에 지급된다. 진화체가 바뀌면 사라진다 */
  formOnly?: boolean;
  /** 쓰는 순간 속성이 바뀌는 블록 (C.808): 속성 = 진화체 고유 능력 데이터 ability.prism 이 정한다(element 는 화면 기본값), 강화 = enhanceFrom 속성 강화 단계의 평균 */
  prism?: { enhanceFrom: string[] };
  provisional?: boolean;
}

/** 환경 타일이 바꾸는 전투 조건 종류 (효과 수치는 BALANCE.provisional.tiles). 이름만 종족 스킨 (GDD 6장) */
/** training (C.124, GDD 65장): 전투 조건은 그대로, 이 칸 전투에 이기면 노력치 +1 (BALANCE.provisional.tiles.training) */
export type EnvironmentPreset = 'reshuffle' | 'power' | 'shield' | 'void' | 'training';

/** 이벤트 타일 종류 (GDD 25-5 ③, 드래프트로만 얻고 한 번 밟으면 사라진다). 수치는 BALANCE.provisional.tileVariants.events */
export const TILE_EVENTS = ['merchant', 'altar', 'treasure', 'trap', 'crossroads'] as const;
export type TileEvent = (typeof TILE_EVENTS)[number];

export type TileEffect =
  /** hunter (C.124, GDD 65장): 강적보다 센 사냥꾼 — 강적 바퀴 상한에 밀리지 않고, 이기면 흡수 후보 수 배율 (BALANCE.provisional.tiles.hunter) */
  | { type: 'spawn'; enemyClass: 'normal' | 'elite'; hunter?: boolean }
  | { type: 'environment'; preset: EnvironmentPreset }
  /** spring (C.124, GDD 65장): 회복 없이 리스크만 크게 깎는 휴식 (BALANCE.provisional.tiles.spring) */
  | { type: 'rest'; spring?: boolean }
  | { type: 'event'; event: TileEvent }
  /** 메아리 (C.124, GDD 65장): 바로 앞 칸 타일의 효과를 한 번 더. 메아리끼리는 이어지지 않는다 */
  | { type: 'echo' };

export interface TerrainTileDef {
  id: string;
  kind: 'prey-nest' | 'elite-den' | 'environment' | 'rest' | 'combo' | 'event' | 'special';
  /** 종족별 스킨 이름. 해당 종족 키(또는 '*')가 없으면 그 종족은 이 타일을 쓰지 않는다 */
  name: PerFaction<string>;
  effect: TileEffect;
  /** 같은 값이 인접 3칸이면 조합 효과(임시: 강적 1마리 확정). GDD 6장 "둥지 3개" */
  comboGroup?: string;
  /** 상위 타일 (GDD 25-5 ⑤ 합성 "+"): 바탕 타일 id. 효과 강화 수치는 BALANCE.provisional.tileVariants.upgrade[종류]. 상위 타일은 다시 합성하지 않는다 */
  upgradeOf?: string;
  provisional?: boolean;
}

/** story = 스토리 모험 챕터 보스·보스 첫 처치 칭호 (GDD 25-3, C.58 → C.734 옛 스토리 장 클리어를 스토리 모험 챕터 보스로) */
export type TitleKind = 'rank' | 'hidden-rank' | 'tag' | 'story' | 'tower';

/**
 * 칭호 조건 어휘 (GDD 14-7, 임시). 런 로그와 진화 기록을 읽는 조건식이며 and/or 로 조합한다.
 * 모든 min 은 "이상"이다. 어떤 값도 종족 id 를 쓰지 않는다(종족 차이는 데이터 텍스트뿐).
 */
export type TitleCondition =
  | { type: 'and'; all: TitleCondition[] }
  | { type: 'or'; any: TitleCondition[] }
  /** 흡수한 횟수(놓아준 것 제외). element 가 없으면 전체 속성, rareOnly 면 희귀 개체만(희귀 개체는 C.213 에 삭제 — 옛 기록만 센다) */
  | { type: 'absorbCount'; min: number; element?: string; rareOnly?: boolean }
  /** 진화 기록에 이 진화체 id 가 있다(진화한 진화체 또는 진화 전 진화체 = 경로 포함) */
  | { type: 'passedForm'; formId: string }
  /** 리스크 폭주(호로화) 횟수 */
  | { type: 'breakthroughs'; min: number }
  /** 폭주(호로화) 후 귀환한 횟수 */
  | { type: 'survivedBreakthroughs'; min: number }
  /** 체인3 발동 누계 */
  | { type: 'chain3Total'; min: number }
  /** 막기 성공 누계 */
  | { type: 'guardTotal'; min: number }
  /** 강적(class elite) 처치 수 */
  | { type: 'elitesDefeated'; min: number }
  /** 귀환한 원정 수 */
  | { type: 'runsReturned'; min: number }
  /** 패배한 원정 수 */
  | { type: 'runsDefeated'; min: number }
  /** 도달한 최대 바퀴 */
  | { type: 'maxLap'; min: number }
  /** 특정 단계(0부터)에 머문 채 격파한 적 수. enemyClass 가 없으면 모든 등급 */
  | { type: 'defeatedAtTier'; tier: number; min: number; enemyClass?: string }
  /** 해방 수련을 완료한 적이 있다 (GDD 22-5, C.54) */
  | { type: 'trainingCompleted' }
  /** 이 전설 장비를 대장장이에서 만든 적이 있다 (GDD 11-3 v6.658) */
  | { type: 'legendCrafted'; legendId: string }
  /** 등급전으로 이 번호 이상(숫자가 같거나 작음)에 오른 적이 있다 (GDD 21장, C.49) */
  | { type: 'rankReached'; rank: number }
  /** 이 보스를 처치한 적이 있다 (GDD 25-3, C.58) */
  | { type: 'bossDefeated'; bossId: string }
  /** 스토리 모험 n챕터 마지막 스테이지 보스를 일반으로 처음 잡았다 (C.734 — 옛 storyChapterCleared '스토리 장 화 모두 깸'을 옮김) */
  | { type: 'chapterBossCleared'; chapter: number }
  /** 도전의 탑 이 층(이상)을 깬 적이 있다 (GDD 36장, C.85) */
  | { type: 'towerFloorCleared'; floor: number }
  /** 초월자를 이만큼 모았다 (GDD 22-3, C.59 — 슬롯 단위 합체 기록) */
  | { type: 'transcendentsCollected'; min: number }
  /** 진화 줄기 능력치 (GDD 49-8 3번, C.106): 거친 진화체 중 label.kind 가 lineageKind 인 것이 있고(그 줄기), 지금 단계가 minTier(1부터) 이상이며,
   *  지금 능력치 6종 합계(종족값+노력치+계승, 슬롯 보너스 포함)가 tierTotals[totalOfTier − 1] 이상. 런 로그가 아니라 지금 상태를 읽는다 */
  | { type: 'lineageStatTotal'; lineageKind: string; minTier: number; totalOfTier: number }
  // ── 히든 칭호 정식 조건 (GDD 11-3 v6.652, 사용자 2026-12-22) — 종족 무관. title = 그 판을 끝낼 때 달고 있던 칭호 id ──
  /** 번호 number 쟁탈전을 이긴 수 (재도전 포함). minRebirths = 그 판 전에 환생한 횟수 */
  | { type: 'rankNumberWon'; number: number; min: number; minRebirths?: number; title?: string }
  /** 막기·소모품·해방 없이 이긴 번호 쟁탈전 수 (재도전 포함) */
  | { type: 'rankCleanWins'; min: number }
  /** 보스전(특수던전)에서 이 보스를 이긴 수 */
  | { type: 'bossRushWon'; bossId: string; min: number; title?: string }
  /** 보스전을 회피 minEvade 이상으로 maxSeconds 초 안에 이긴 수 (난이도 무관). minBossOrder = 보스전 목록에서 이 순번(1부터)부터 센다, 없으면 모두 */
  | { type: 'bossRushSwift'; minEvade: number; maxSeconds: number; minBossOrder?: number; min: number }
  /** 무한 모험 한 번에서 끝까지 돈 바퀴 수의 최고 */
  | { type: 'endlessLapsCleared'; min: number; title?: string }
  /** 그 체인 단계로 쓴 블록 누계 (블록 종류 무관) */
  | { type: 'chainUses'; chain: 1 | 2 | 3; min: number }
  /** 대장간에서 전설 장비를 만든 수 */
  | { type: 'legendCrafts'; min: number }
  /** 종류 from 진화체를 거친 뒤 종류 to 진화체로 진화했다 */
  | { type: 'evolvedAfter'; from: string; to: string }
  /** 이 종류의 칭호(이 종족에게 보이는 것)를 전부 가졌다 */
  | { type: 'titlesOwned'; kind: TitleKind }
  /** 지금 단계가 minTier(1부터) 이상이고 그때의 총 노력치 상한을 다 채웠다 */
  | { type: 'evCapFilled'; minTier: number }
  /** 이 이름 장비(전설)를 끼고 있다 */
  | { type: 'gearWorn'; legend: string }
  /** 붕옥이 열렸다 */
  | { type: 'hogyokuOpen' }
  /** 이 보스를 이긴 뒤 해방한 횟수. bossId null = 보스가 아직 없어 잠김(id 를 넣으면 켜진다) */
  | { type: 'liberationsAfterBoss'; bossId: string | null; min: number };

export interface TitleDef {
  /** 달았을 때 효과 (GDD 11-3, 데이터 uniqueFx — 장비 고유 효과와 같은 종류). 없으면 이름만 */
  effects?: readonly import('./uniqueFx').UniqueFx[];
  id: string;
  kind: TitleKind;
  /** 숨김 항목은 달성 전까지 도감에 물음표로 보인다 (GDD 8-3, 8-4) */
  hidden: boolean;
  name: PerFaction<string>;
  /** 획득 조건. 11-6, 11-7 미정이므로 대부분 null(해금 불가). 있으면 provisional 임시 조건이다 */
  condition: TitleCondition | null;
  /** 해금한 뒤 보여 주는 조건 한 줄 (GDD 11-3). 해금 전에는 어디에도 보이지 않는다 */
  conditionText?: PerFaction<string>;
  /** 이 조건은 임시(확정 아님). 조건이 있으면 반드시 true (GDD 12장, 14-7) */
  provisional?: boolean;
  /** 이 종족들만의 칭호 (GDD 49-8 정정, C.106 — 특별 태그는 종족별로 따로). 없으면 모든 종족. 다른 종족 트랙에서는 평가·도감에 안 나온다 */
  factions?: string[];
  /** 이 칭호가 갈라져 나온 옛 칭호 id (세이브 마이그레이션이 옛 해금을 이 칭호로 옮긴다, C.106) */
  splitFrom?: string[];
}

/**
 * 콤보 규칙 (GDD 17-3): "같은 계열의 minChain 단계 이상 체인을, 사이에 다른 블록 사용 없이 repeat 번 연속(시간 제한 없음) 쓰면" 특수 블록(콤보 블록)이 바 맨 오른쪽에 생기고,
 * 쓰면 powerInAttacks 회분의 큰 피해를 준다. 진화 단계(tier)마다 열린다 — 그 단계 이상이면 규칙이 켜진다. 이름·수치는 전부 provisional.
 * 계열 id 는 종족 중립(family-a/b/c)이고, 콤보 블록 이름만 종족별이다.
 */
export interface ComboDef {
  id: string;
  /** 열리는 육성 단계 (1~5, 1-based) */
  tier: number;
  /** 규칙의 계열 id (종족 설정 families) */
  family: string;
  /** 이 단계 이상의 체인만 센다 (1~3) */
  minChain: number;
  /** 연속 횟수 (2 이상) */
  repeat: number;
  /** 콤보 블록 피해: 플레이어 기본 공격 N회 분량 (약점·체인 배율 없이 방어 자세 배율만 받는다) */
  powerInAttacks: number;
  name: PerFaction<string>;
  provisional?: boolean;
}

/**
 * 진화체 종류 (GDD 126장, C.220 4단계 개편): 일반 = 2단계 base, 3단계 element(노멀·원소 5), 4단계 arrancar(속성 × 공격 타입 15 + 혈 물리·독 특수·허 혼합 3 = 18).
 * 히든: 3단계 fail(망한 진화체) · passage(히든 통로) / 4단계 fusion 2 · complete(4속성형) · fail(실패형) · awakened(각성형) · frenzy(폭주형) · restraint(절제형) · stable(안정형) · hunter(사냥꾼) · void(허무형).
 * 'arrancar' 는 옛 5단계 이름에서 온 데이터 키일 뿐(속성 + 공격 타입 진화체) — 화면 이름은 종족 설정 단계 이름.
 */
export const FORM_KINDS = ['base', 'element', 'arrancar', 'fusion', 'complete', 'fail', 'passage', 'awakened', 'frenzy', 'restraint', 'stable', 'hunter', 'void'] as const;
export type FormKind = (typeof FORM_KINDS)[number];

export interface FormLabel {
  kind: FormKind;
  /** 이름 자리 표시·힌트에 쓰는 속성 (융합은 2개, 없으면 빈 목록) */
  elements: string[];
  /** 4단계(속성 + 공격 타입) 진화체·타입이 정해진 히든의 공격 분류 */
  category?: AttackCategory;
}

/** 진화체 (GDD 20-5). 데이터는 src/data/evolution/forms.json (생성기 generate.ts 결과를 커밋, 손으로 고칠 수 있다) */
export interface FormDef {
  /** 예 "t3:fire", "t4:fire:physical", "h4:fusion:water+earth" */
  id: string;
  /** 진화해서 도달하는 단계 (2~5, 1-based) */
  tier: number;
  /** 손으로 쓴 정식 이름(종족별). 없으면 label 에서 "불 바스트로데" 같은 자리 표시를 만든다 */
  name?: PerFaction<string>;
  label: FormLabel;
  /** 히든 진화체 (도감에서 달성 전에는 ?) */
  hidden?: boolean;
  /** 내 캐릭터 속성 (GDD 20-2 v3.5). 없으면 직전 진화체의 속성을 잇는다 (아란칼 행동 히든). 융합은 2개 */
  elements?: string[];
  /** 종족값 (GDD 20-4): 같은 단계는 합계 동일(완전체는 높게, 실패형은 낮게) */
  stats: Stats;
  /** 자기 속성 보정 배율 (없으면 BALANCE.elements.stab). 노멀 순수형이 크게 갖는다 */
  stab?: number;
  /** 체인 묶음 상한 (GDD 19-2). 없으면 종족 설정 maxChain → 3 */
  maxChain?: number;
  /** 해방 이름 (GDD 198장, 4단계만): 종족별 { name: 레스렉시온·참백도 이름, command: 언령, final: 만해 이름 }.
   *  어느 칸을 쓰는지는 종족 설정(ascension.formNameKey · liberation.formKey · liberation.formCutin)이 정한다 */
  release?: PerFaction<FormRelease>;
  /** 종족마다 다른 공격 타입 (GDD 8-8 허무형 사신 특수·호로 물리, C.497 — factionCategories.json 에서 로더가 붙인다). 그 종족 키가 없으면 label.category */
  categoryByFaction?: PerFaction<AttackCategory>;
  /** 더 이상 진화 판정에 나오지 않는 진화체 (GDD 8-5 v6.154 — 4단계 일반 허 t4:kyo:mixed 삭제). 옛 세이브의 몸·도감 기록을 읽으려고 데이터만 남긴다.
   *  판정·진화 트리 점검·도감 목록에서 빠진다(이미 도감에 있으면 보인다) */
  retired?: boolean;
  provisional?: boolean;
}

/** 이 종족에서 진화체의 공격 타입 (GDD 8-8): categoryByFaction → label.category → 없으면 undefined (종족 분기 없음 — 데이터만 본다) */
export function formCategoryOf(form: Pick<FormDef, 'label' | 'categoryByFaction'>, factionId: string): AttackCategory | undefined {
  return form.categoryByFaction?.[factionId] ?? form.label.category;
}

/** 진화체 해방 이름 한 종족 몫 (GDD 198장). final 이 없으면 그 종족 설정이 final 을 쓰는 경우 고유 해방이 없다(사신 둔도) */
export interface FormRelease {
  name: string;
  command?: string;
  final?: string;
  /** 해방 블록 안 그림 키 (GDD 7-6 v6.385, C.658 — src/data/blockArt.json place 의 키). 사용자가 이름을 붙여 준 그림만(니에블라) */
  blockArt?: string;
}
