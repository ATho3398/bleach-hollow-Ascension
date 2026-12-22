// 도움말·튜토리얼 텍스트 데이터 (GDD 14-2, C.19). 본문은 템플릿이고 {자리표시자}는 종족 설정(FactionConfig)·밸런스 값으로 치환한다.
// 종족 id 분기 없이 종족별 표시 이름이 들어간다. 텍스트는 모두 provisional(임시) — 기획 확정 전 문구다.
import { riskText, riskZones, zoneLines } from './riskText';
import { MINUS, normalSlotNote } from './textFormat';
import { BALANCE } from '../../config/balance';
import { BLOCK_WORDS, marketOf, type FactionConfig } from '../../engine/faction';
import { fixParticles } from '../../engine/josa';
import glossaryJson from './glossary.json';
import screensJson from './screens.json';
import tutorialJson from './tutorial.json';
import guidesJson from './guides.json';
import speakerJson from './speaker.json';
import { numberedCards, withLines } from '../tutorial';
import { synergyName, tileName } from '../tiles';
import { statName } from '../elements';
import { GOLD_ITEMS } from '../shop';
import { STAT_IDS } from '../schema';
import type { TextGuideId } from '../../engine/tutorial';
import { unlockTierName } from '../../engine/unlocks';

/** 튜토리얼 장면: targets = 전투 화면의 data-help 요소 id (비면 하이라이트 없이 가운데 카드) */
export interface TutorialScene {
  id: string;
  targets: string[];
  title: string;
  body: string;
  /** 카드 안에 보여 줄 샘플 블록 역할 (attack·guard·heal) */
  sample?: string[];
  /** 직접 해 보기 장면: 전투가 다시 흐르고, 블록을 하나 쓰면 done 문구로 바뀐다 */
  practice?: boolean;
  done?: string;
  /** 직접 해 보기에서 [다음]이 열리려면 블록 바에 이만큼 모여야 한다 (다음 체인 설명에 보여 줄 블록, GDD 100장 #40) */
  minBlocks?: number;
  /**
   * 한 카드 안의 여러 번 누름 (GDD 132장 1, C.208): 지금 화면에 보이는 마지막 단계가 '지금 누를 것'이다 — 강조 테두리·문구·카드 자리·기기 초점이 그 단계를 따라간다.
   * 사용자가 창을 닫거나 뒤로 가 앞 단계 대상만 남으면 저절로 그 단계로 되돌아간다
   */
  stages?: TutorialStage[];
  /** 카드가 가리면 안 되는 것 (단계가 없는 카드 — 예: 강공격 카드의 적 예고 게이지, GDD 157장 2) */
  avoid?: string[];
  /** 절대 가리지 않는 것 (C.508 점검C 10): avoid(되도록)와 달리 눌러야 할 버튼처럼 다룬다 — 대상 옆이 다 막히면 모서리로. 예: 첫 포식 카드가 갈래 버튼·적 카드를 덮지 않게 */
  keepClear?: string[];
  /** 앞 카드와 같은 자리(가로 화면): 같은 줄 버튼을 하나씩 설명하는 카드들이 옆으로 밀리지 않게 — 꼬리만 대상을 가리킨다 (C.696, 사용자 2026-12-08 "4번째도 1~3번 설명하는 위치에 맞춰서 배치") */
  stickPrev?: boolean;
  /** 따라 하기 장 (GDD 13-6 v6.568, C.854): done 선택자('@' + CSS)가 화면에 보이면 '했다' — [다음] 없이 다음 장으로. 길은 stages 가 가리킨다 (해금·타일 안내 = actGuide.ts) */
  act?: { done: string };
}

export interface TutorialStage {
  /** 지금 누를 대상 ('@' + CSS 선택자, 쉼표 없이 하나씩) */
  targets: string[];
  /** 이 단계 문구 (없으면 카드 본문) */
  body?: string;
  /** 카드가 가리면 안 되는 열린 창 (예: 아이템 상세 창·먹이 목록) */
  avoid?: string[];
  /** 실제 조작 단계에서 안내 창 없이 강조 테두리만 (GDD 13-5 v6.200 — 구급상자 상세 창이 열리면 '사용해 보자' 창을 없앤다) */
  noCard?: boolean;
}

export interface GlossaryTerm {
  id: string;
  title: string;
  body: string;
}

export interface ScreenHelp {
  id: string;
  title: string;
  body: string;
}

// 대사(제목·본문·단계 문구)는 src/data/tutorial/lines.json 이 원본 (C.918) — 여기 JSON 은 배치(대상·단계·순서)만
const lined = (prefix: string, arr: readonly { id: string }[]): TutorialScene[] => arr.map((x) => withLines(`${prefix}.${x.id}`, x) as unknown as TutorialScene);
export const TUTORIAL_SCENES: readonly TutorialScene[] = lined('battle', tutorialJson.scenes);
/** 첫 원정 첫 전투 각본의 설명 카드 (GDD 123장 5, C.199): 각본 단계 id(engine/combat/script) → 장면 */
export const SCRIPT_SCENES: Readonly<Record<string, TutorialScene>> = Object.fromEntries(lined('battle-script', tutorialJson.script).map((x) => [x.id, x]));
/** 튜토리얼 원정 뒤 회복 안내 카드 (GDD 123장 5 수정 v5.280, C.199): 순서 그대로. 대상 '@선택자' = CSS 선택자 */
export const RECOVER_SCENES: readonly TutorialScene[] = lined('recover', tutorialJson.recover);
/** 첫 흡수 뒤 치명상 카드 (GDD 13-4, C.211 → C.918 옛 종족 설정 tutorialWound): 1~2장, 종족 차이는 자리표시자로 */
export const TUTORIAL_WOUND: readonly { title: string; body: string }[] = numberedCards('wound');
export const GLOSSARY: readonly GlossaryTerm[] = glossaryJson.terms;
export const SCREEN_HELPS: readonly ScreenHelp[] = screensJson.screens;
/** 저장 상태 없이 그 화면 위에 뜨는 안내: 튜토리얼 흡수 화면(first-absorb) · 튜토리얼 미로 갈림길(first-junction — GDD 13-2 v6.333, C.617) */
export type SceneGuideId = 'first-absorb' | 'first-junction';
/** 한 번만 뜨는 안내 (C.120, GDD 64·67장): 안내 id → 장면 (SceneGuideId 는 저장 상태 없음) */
export const GUIDES: Readonly<Record<TextGuideId | SceneGuideId, readonly TutorialScene[]>> = Object.fromEntries(
  Object.entries(guidesJson.guides).map(([k, v]) => [k, lined(k, v)]),
) as unknown as Record<TextGuideId | SceneGuideId, readonly TutorialScene[]>;
/** 처음 켰을 때 홈 안내 (GDD 131장, C.207 → 193장 8 C.304 3장): 첫 카드(방·상태·체력) · 돌보기 카드(방에 있을 때만) · 마지막 첫 모험 카드.
 *  welcome = 맨 앞 네루 환영 인사 (GDD 13-2, C.918 — 새 세이브 첫 진입 때만, 다시 보기엔 없음) */
export const HOME_INTRO: { welcome: Omit<TutorialScene, 'id'>; intro: Omit<TutorialScene, 'id'>; items: readonly TutorialScene[]; last: Omit<TutorialScene, 'targets'> } = {
  welcome: withLines('welcome', { targets: [] as string[] }) as Omit<TutorialScene, 'id'>,
  intro: withLines('home.intro', guidesJson.homeIntro.intro) as Omit<TutorialScene, 'id'>,
  items: lined('home', guidesJson.homeIntro.items),
  last: withLines(`home.${guidesJson.homeIntro.last.id}`, guidesJson.homeIntro.last) as unknown as Omit<TutorialScene, 'targets'>,
};

/** 안내 본문 자리표시자 (종족 설정 helpVars 에 더함): 시작 타일 이름·조합 예시·튜토리얼 수치 */
export function guideVars(f: FactionConfig): Record<string, string> {
  const [prey, elite, rest] = BALANCE.provisional.expedition.starterTiles;
  return {
    'tile.prey': tileName(prey!, f.id), 'tile.elite': tileName(elite!, f.id), 'tile.rest': tileName(rest!, f.id),
    // C.124 (GDD 65장): 뽑기 전용 새 타일 4종
    'tile.training': tileName('env-training', f.id), 'tile.hunter': tileName('hunter-den', f.id), 'tile.spring': tileName('rest-spring', f.id), 'tile.echo': tileName('echo', f.id),
    comboExample: synergyName('oasis', f.id),
    starterCount: String(BALANCE.provisional.expedition.starterTiles.length),
    statEv: String(BALANCE.provisional.tutorialRun.statEv),
    tutorialCell: String(BALANCE.provisional.tutorialRun.cell),
    deckSize: String(BALANCE.provisional.expedition.deckSize),
    // 해금 안내 (GDD 241-0, C.394): 2단계 이름·합성 장수·장비 화면 이름
    // C.518: 전투 소모품 칸이 열리는 단계 이름 = 해금 표(BALANCE.provisional.unlocks.battleItem) 그대로 — 단계 숫자를 문구에 박지 않는다
    battleItemTier: unlockTierName(f, 'battleItem'),
    // 우라하라 첫 마주침 안내 (GDD 5-5 v6.333, C.618): 이름·시장 이름 = 종족 설정(시장 기본값), 머무는 분 = provisional.wanderer.stayMinutes
    wanderer: marketOf(f).props.wanderer, smith: marketOf(f).props.smith, marketName: marketOf(f).name, wandererMinutes: String(BALANCE.provisional.wanderer.stayMinutes), // smith = 대장장이 해금 안내 (C.663)
    tier2: f.tierNames[1] ?? '', battleSlotName: f.gearScreen?.battleSlot ?? '전투 소모품', synthCost: String(BALANCE.provisional.tileVariants.synthCost), gearTitle: f.gearScreen?.title ?? '장비',
  };
}

/** 튜토리얼 장면 targets 가 가리킬 수 있는 전투 화면 요소 id (battleView 가 data-help 로 단다) */
export const BATTLE_HELP_TARGETS = ['battle.stage', 'battle.tray', 'battle.runrow', 'battle.cast', 'battle.liberation', 'battle.guard', 'battle.hp', 'battle.hero'] as const; // battle.guard·battle.hp = 각본 전투 카드(C.199), battle.hero = '일반 공격은 자동' 카드(C.367) // battle.legend(블록 역할 범례)는 C.867, battle.sp(영력 바)는 C.118, battle.stored(저장 필살기)는 C.134 에 삭제 → battle.liberation

const COMBAT = BALANCE.provisional.combat;
const LIB = BALANCE.provisional.liberation;

/** 본문에서 쓸 수 있는 자리표시자 값: 종족 설정의 문자열 필드(중첩은 a.b)와 밸런스 수치 */
export function helpVars(f: FactionConfig): Record<string, string> {
  const vars: Record<string, string> = {};
  const walk = (prefix: string, value: unknown) => {
    if (typeof value === 'string') vars[prefix] = value;
    else if (value && typeof value === 'object' && !Array.isArray(value)) {
      for (const [k, v] of Object.entries(value)) walk(prefix ? `${prefix}.${k}` : k, v);
    }
  };
  walk('', f);
  // 블록 이름은 전투 화면과 같은 종족 무관 표기 (GDD 20장 v5.4: 옛 '포효'·'응축 일격' 등 금지)
  vars.voidBlockName = `${BLOCK_WORDS.void} 블록`;
  // 공허 블록 (GDD 101장): 블록이 공허로 바뀔 확률·히든 진화체 피해
  vars.voidChancePct = String(Math.round(COMBAT.voidChance * 100));
  vars.voidChanceMaxPct = String(Math.round(COMBAT.voidChanceMax * 100));
  vars.voidHiddenAttacks = String(COMBAT.voidPowerHiddenInAttacks);
  vars.voidStunSeconds = String(COMBAT.voidStunSeconds);
  // 막기 게이지·[소모품]·[장비] (GDD 105장 수정 v5.233)
  vars.guardGaugeSeconds = String(COMBAT.guardGaugeSeconds);
  vars.guardSeconds = String(COMBAT.guardSeconds);
  vars.gearCooldownSeconds = String(COMBAT.gearCooldownSeconds);
  const BI = BALANCE.provisional.battleItems;
  const haste = BI['battle-haste'];
  // 회복 물건 4종 (GDD 144장): 이름·회복량 — 상점 품목 데이터 순서
  const heals = GOLD_ITEMS.filter((g) => BI[g.id]?.effect === 'heal');
  vars.healNames = heals.map((g) => g.name).join('·');
  vars.healPcts = heals.map((g) => { const b = BI[g.id]; return b?.effect === 'heal' ? String(Math.round(b.fraction * 100)) : ''; }).join('·');
  vars.hasteSeconds = haste?.effect === 'haste' ? String(haste.seconds) : '';
  vars.hasteMult = haste?.effect === 'haste' ? String(haste.spawnMult) : '';
  for (const k of Object.keys(vars)) if (k.startsWith('duelRuleNames.')) delete vars[k]; // 상대 규칙 이름(GDD 11-2)은 도움말에 쓰지 않는다 — '허무' 규칙과 '허무' 속성이 섞이지 않게
  delete vars.basicSkillName;
  vars.trayCapacity = String(COMBAT.trayCapacity);
  vars.chainMax = String(COMBAT.chainMultipliers.length);
  vars.familyFirst = f.families[0]?.abbr ?? '';
  vars.liberationBlocks = String(LIB.instantBlocks);
  vars.resumeMinutes = String(BALANCE.provisional.expedition.resumeWindowMinutes);
  vars.familyList = f.families.map((x) => x.abbr).join('·');
  // 해방 (GDD 83장, 옛 저장형 필살기 자리): {liberation.baseName}·{liberation.name} 은 종족 설정에서 그대로, 수치는 BALANCE
  vars.liberationSeconds = String(LIB.seconds);
  vars.liberationRisk = String(LIB.riskOnEnd);
  // 놓아주기 = 리스크 게이지 −releaseRelief (GDD 168장 2): 흡수 설명 칸·확인 창·도움말이 같은 값
  vars.releaseRelief = `${MINUS}${BALANCE.provisional.risk.releaseRelief}`;
  // 진화 단계 이름 (GDD 126장 4단계 설명용): {tier3} = 아쥬커스/평대원, {tier4} = 바스트로데/수석 대원, {ascensionName} = 아란칼화/만해 구상화
  // 능력치 자세한 설명 (C.137, GDD 85장 9): 이름은 종족 설정 표기, 수치는 BALANCE 에서 읽는다 (숫자 하드코딩 없음)
  for (const id of STAT_IDS) vars[`stat.${id}`] = statName(id, f.id);
  vars.statRef = String(BALANCE.provisional.stats.tierTotals[0]! / STAT_IDS.length);
  vars.statMax = String(BALANCE.provisional.stats.statMax);
  vars.evCapLast = String(BALANCE.provisional.stats.evCapTotal[BALANCE.provisional.stats.evCapTotal.length - 1]); // C.575 노력치 총력 (4단계 상한)
  vars.playerMaxHp = String(COMBAT.playerMaxHp);
  vars.playerHpScale = String(COMBAT.playerHpScale);
  vars.playerAttackSeconds = String(COMBAT.playerAttackSeconds);
  // 속도 곡선·상한 (GDD v6.055 8절, C.446)
  vars.speedExponent = String(COMBAT.speedExponent);
  vars.attackSecondsMin = String(COMBAT.attackSecondsMin);
  vars.spawnSecondsMin = String(COMBAT.spawnSecondsMin);
  vars.attackSecondsStatMin = String(COMBAT.attackSecondsStatMin);
  vars.spawnSecondsStatMin = String(COMBAT.spawnSecondsStatMin);
  vars.critChancePct = String(Math.round(COMBAT.critChance * 100));
  vars.critChanceMaxPct = String(Math.round(COMBAT.critChanceMax * 100));
  vars.critMultiplier = String(COMBAT.critMultiplier);
  // 광기·자아 설명 (C.141, GDD 84장 9): 손해를 숫자로 — 수치는 BALANCE, 이름은 종족 설정 (ui/riskText.ts)
  const rt = riskText(f);
  // C.185 (GDD 111장 4): 상태 ⓘ 창과 같은 구조 — 한 줄 요약 → 하는 일 → 구간별 손해 → 오르내림, 줄마다 줄바꿈
  vars.riskLead = rt.riskLead;
  vars.riskDoesText = rt.riskDoes.join('\n');
  vars.riskZoneText = zoneLines(riskZones(f)).join('\n');
  vars.riskMoveText = [...rt.riskUp, ...rt.riskDown].join('\n');
  vars.normalSlotNote = normalSlotNote(f.slotName);
  vars.tier3 = f.tierNames[2];
  vars.tier4 = f.tierNames[3];
  vars.ascensionName = f.ascension.name;
  return vars;
}

const PLACEHOLDER = /\{([A-Za-z0-9_.]+)\}/g;

/** 템플릿에 들어 있는 자리표시자 이름들 */
export function placeholdersOf(template: string): string[] {
  return [...template.matchAll(PLACEHOLDER)].map((m) => m[1]!);
}

/** 자리표시자를 치환한다. 모르는 이름이면 던진다 (조용히 {…} 가 화면에 남지 않게) */
export function renderHelpText(template: string, vars: Record<string, string>): string {
  const text = template.replace(PLACEHOLDER, (_, name: string) => {
    const v = vars[name];
    if (v === undefined) throw new Error(`도움말 자리표시자 {${name}} 를 채울 값이 없다`);
    return v;
  });
  // 종족 이름과 같은 풀이 괄호는 지운다 ("공격(공격)" → "공격"), 조사는 받침에 맞게 (C.93)
  return fixParticles(text.replace(/([가-힣]+)\(\1\)/g, '$1'));
}

/** 튜토리얼·첫 안내 카드의 말하는 캐릭터 (GDD 14절 C.897): 정보 설명 문구 = 네루 말투. 그림 키 art = public/art/<art>.png (없으면 빈 칸) */
export interface TutorialSpeaker { id: string; name: string; art: string }
export const TUTORIAL_SPEAKER: TutorialSpeaker = { id: speakerJson.id, name: speakerJson.name, art: speakerJson.art };
