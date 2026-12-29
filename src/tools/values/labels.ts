// 칸 이름 (C.976, GDD 17-5): 게임 데이터의 이름 → 밸런스 주석에서 뽑은 이름 → 낱말 사전 순서로 찾는다. 못 찾으면 null — 화면은 '고급'으로 접는다.
// 사전은 '낱말'만 담는다(물건 목록이 아니다). 코드 이름은 화면에 내지 않는다.
import comments from 'virtual:bha-balance-labels';
import { pathOf } from '../../config/patch/core';
import { FACTIONS } from '../../data/factions';
import { STAT_IDS } from '../../data/schema';
import { ELEMENTS, elementName, statName } from '../../data/elements';
import { GEAR_GRADES, GEAR_GRADE_NAMES } from '../../data/gear';
import type { Leaf } from './leaves';

/** 'a:가|b:나' → 표 */
const table = (s: string): Record<string, string> => Object.fromEntries(s.split(/[|\n]/).map((x) => x.trim()).filter(Boolean).map((x) => { const i = x.indexOf(':'); return [x.slice(0, i), x.slice(i + 1)]; }));

const KEYS = table(`
name:이름|name4:4단계 이름|short:짧은 이름|abbr:줄임말|title:제목|body:본문|text:글|description:설명|releaseDescription:해방 설명|proc:발동 글자|label:이름표|tagline:소개 글|desc:설명
A:적 공격|R:적 세기|R1:첫 스테이지 적 세기|price:가격|prices:가격|gold:골드|jade:영옥|amount:양|value:수치|value2:둘째 수치|pct:수치(%)|weight:나올 비중|weights:나올 비중|chance:확률|count:개수|n:횟수|max:최대|min:최소|cap:상한|step:단계마다|cost:드는 값|base:기본|add:더하기|mult:배율|multiplier:배율|scale:배율|power:위력|bonus:추가|amount:양|reward:보상|rate:비율|ratio:비율|fraction:비율|share:몫
every:몇 번마다|everySeconds:몇 초마다|seconds:지속 시간(초)|secs:시간(초)|duration:지속 시간(초)|hits:타격 수|per:1개당|need:필요 개수|perStack:1스택당|perHit:1대 피격 시마다|each:1대 위력|cells:칸 수|size:크기|slots:칸 수|level:단계|tier:티어|tiers:티어|grade:등급|grades:등급|points:점수
hpInAttacks:체력(기본 공격 몇 대분)|attackInAttacks:공격(기본 공격 몇 대분)|powerInAttacks:위력(기본 공격 몇 대분)|heavyInAttacks:강공격(기본 공격 몇 대분)|counterInAttacks:반격(기본 공격 몇 대분)|enemyHpInAttacks:적 체력(기본 공격 몇 대분)|attackSeconds:공격 간격(초)|castSeconds:준비 시간(초)|followCastSeconds:이어지는 준비 시간(초)|sealSeconds:봉인 시간(초)|stanceSeconds:자세 시간(초)|maxChain:최대 체인|belowHpFraction:체력 이 비율 아래부터|attackSecondsMult:공격 간격 배율|blockDamageMultiplier:블록 피해 배율|atLeast:이만큼 이상|below:이보다 낮으면|above:이보다 높으면|belowHp:체력 이 비율 아래|physicalShare:물리 비중|statBias:능력치 치우침|ev:노력치|evs:노력치|stats:능력치|pattern:패턴|phases:단계 변화|patterns:패턴
hard:어려움|easy:쉬움|normal:일반|rare:레어|epic:영웅|legendary:전설|elite:강적|boss:보스|bosses:보스|basic:일반 공격|block:블록|blocks:블록|attack:공격|guard:막기|heal:회복|special:특수|physical:물리|mixed:혼합|crit:치명타 확률|critDmg:치명 피해|critDamage:치명 피해|dodge:회피|shield:보호막|taken:받는 피해|dealt:주는 피해|allStat:모든 능력치|allElem:모든 속성 피해|elem:속성 피해|both:둘 다|release:해방 중|passives:늘 받는 효과|ability:고유 능력|trait:특성|rules:규칙|stacks:스택|specials:특수 블록|mark:표시|condition:컨디션|hunger:배부름|fullness:배부름|risk:리스크|bond:유대|affinity:친밀도|sell:파는 값|hidden:숨김|free:무료|pool:얻을 수 있음|noBasic:일반 공격 없음
prices:가격|goldPrices:상점 가격(골드)|cosmeticPrices:꾸밈 가격(영옥)|medicinePrices:약 가격|shopPrice:상점 가격|traitDrawPrice:특성 뽑기 1회 가격|sellLegendary:전설 파는 값|shopRate:파는 값 비율|jadeToGold:영옥 1개의 골드 값|confirmAt:이 골드부터 확인 창|dupGold:중복 펫 골드|priceRate:가격 배율|costBase:첫 강화 값|costStep:강화마다 오르는 값|gradeMult:등급별 배율|stones:제련석|costTotal:끝까지 드는 값|cuts:감소
meetChance:만날 확률|meetChanceFromLap3:3바퀴부터 만날 확률|meetFromLap:몇 바퀴부터|stayMinutes:머무는 시간(분)|stockSize:진열 개수|dropChance:떨어질 확률|lapDropChance:바퀴마다 떨어질 확률|normalDropChance:일반 적 드롭 확률|eliteExtraChance:강적 추가 드롭 확률|normalTable:일반 적 드롭|eliteTable:강적 드롭|foodTable:먹이 드롭|drops:드롭|dropGrades:드롭 등급|matDrop:재료 드롭|engraveDrop:각인석 드롭|gearMat:장비 재료|goldByChapter:챕터별 골드|goldMult:골드 배율|hiddenChance:숨은 특성 확률|hiddenCellChance:숨은 칸 확률|specialChance:특별 확률|specialEnemyChance:특수 속성 적 확률|foodChance:먹이 확률|foodMult:먹이 배율|foodChanceBonus:먹이 추가 확률
dailyMax:하루 최대|perLevel:1강마다|maxLevel:최고 강화|maxPlus:최고 강화|enhanceCost:강화 값|enhanceBase:첫 강화 값|enhanceStep:강화마다 오르는 값|enhanceSame:같은 특성 필요 수|enhanceMats:강화 재료|plusStep:강화마다|plusPer:강화마다|upStep:강화마다|maxUp:최고 강화|speedPerLevel:1강마다 공격속도|blockSharePerLevel:1강마다 장착 블록 몫|damagePerLevel:1강마다 피해|minSeconds:최소 간격(초)|speedStep:강화마다 빨라짐|refLevel:기준 강화
growth:성장|tierTotals:단계별 능력치 합|stepsNeeded:진화에 필요한 걸음|evGainByTier:흡수 때 얻는 노력치|statMax:능력치 최대|coolDown:다시 쓰기(초)|gearCooldownSeconds:다시 쓰기(초)|timeLimitSeconds:시간 제한(초)|warnSeconds:경고 시간(초)|telegraphSeconds:예고 시간(초)|travelSeconds:날아오는 시간(초)|gapSeconds:사이 시간(초)|showSeconds:보이는 시간(초)|spawnSeconds:생기는 간격(초)|sweepSeconds:훑는 시간(초)|windowSeconds:누를 수 있는 시간(초)|stunSeconds:경직 시간(초)|takenReduction:받는 피해 감소|perChain:1체인당|charges:사용 횟수|maxOnBar:바 최대 개수|chainBonus:체인 보너스|voidSlot:허 칸
spd:속도|atk:힘|uniq:고유 효과|line:기준선|eliteMult:강적 배율|weakLine:약한 기준선|weakEliteMult:약한 강적 배율|evScale:노력치 배율|evoStepScale:진화 걸음 배율|fightRewardScale:전투 보상 배율|rewardMult:보상 배율|enemyAttackMult:적 공격 배율|enemyHpMult:적 체력 배율|enemyHpByKind:종류별 적 체력|rankHp:번호별 체력 배율|rankAttack:번호별 공격 배율|hpMult:체력 배율|attackMult:공격 배율|bossScaleByFloor:층별 보스 배율|accessoryFloors:장신구 주는 층|hpClassScale:등급별 체력 배율|enemyScale:적 세기 배율|bossScale:보스 배율|chapterByLevel:단계별 챕터|laps:바퀴 수|star:별|stars:별|streak:연속|diffs:난이도|stage:스테이지|stages:스테이지|chapters:챕터|chapter:챕터|hardStages:어려움 스테이지|floors:층 수|raids:토벌전|raid:토벌전|daily:요일던전|tower:탑|rank:등급전|cells:칸|first:처음|second:둘째|later:그 뒤|start:시작|goal:목표|from:부터|to:까지|top:최고|all:전체|test:테스트
elixir:비약|hungry:배고픔|happy:기분 좋음|tired:지침|weak:쇠약|dying:빈사|collapsed:탈진|sleep:잠|idle:평소|picky:편식|foodLike:좋아하는 먹이|foodDislike:싫어하는 먹이|foodCheap:싸구려 먹이|bondShy:서먹함|bondClose:친함|bondBest:단짝|askPet:쓰다듬어 달라|askSleep:재워 달라|refusePet:쓰다듬기 거절|refuseSleep:재우기 거절|heavy:강공격|counter:반격|liberation:해방|pet:펫|rest:휴식|treasure:보물|supply:보급|gift:선물|full:배부름|feed:먹이기|training:수련|talk:대사|talkPacks:대사 묶음|command:명령|happy:기쁨
tierNames:단계 이름|rankNames:등급 이름|duelRuleNames:상대 규칙 이름|petNames:펫 이름|randomNames:무작위 이름|gearSlotNames:장비 칸 이름|evBookNames:노력치 책 이름|deathReasons:사망 이유|weaponParts:무기 부위 이름|weaponName:무기 이름|refineStoneName:제련석 이름|traitKindNames:특성 종류 이름|roleNames:블록 역할 이름|absorbModeNames:흡수 방식 이름|storyNames:챕터 이름|huntingGrounds:사냥터 이름|huntingGroundName:사냥터 부르는 말|nestName:둥지 이름|riskGaugeName:리스크 이름|slotName:칸 이름|chainName:체인 이름|skillBlockName:스킬 블록 이름|voidBlockName:허 블록 이름|frenzyName:폭주 이름|fullnessName:배부름 이름|defeatStateName:패배 상태 이름|basicSkillName:기본 스킬 이름|absorbActionName:흡수 이름|appearanceChange:외형 변화 이름|foodGroupName:먹이 부르는 말|unrankedName:등급 없음 이름|rankUnitName:등급 단위|rankBattleName:등급전 이름|rankWinText:등급전 이긴 글|rankLoseText:등급전 진 글|pickNote:고르기 안내|nestActions:둥지 행동 이름|nestActionsShort:둥지 행동 짧은 이름|lineageBonusName:계승 이름|breakthroughText:돌파 글|matchupText:상성 글|evolutionNearText:진화 임박 글|slotLocation:칸 자리 이름|baseStats:시작 능력치|families:블록 계열|specialDungeon:특수던전|cosmetics:꾸밈|room:방|market:시장|worldmap:월드맵|ascension:각성|props:물건|tickets:입장권|difficulty:난이도|skinGroups:스킨 묶음|gearScreen:장비 화면|rungNames:권장 이름|regions:지역|names:이름|variants:종류|games:종목|smith:대장장이|labels:이름|tabs:탭|buttons:단추|screens:화면|guides:안내|lines:대사|terms:용어|homeIntro:첫 안내|scenes:장면|script:각본|recover:회복 안내|dungeons:던전|hall:전당|reviveEvLoss:부활 때 노력치 손실|careFullnessCost:돌보기에 드는 배부름
traits:특성|forms:진화체|elementCommon:속성 공통|conds:조건|fx:효과|unique:고유 효과|legends:전설 장비|materials:재료|engrave:각인석|engravePlus:각인석 강화|physBlocks:고유 블록|abilities:능력|elementAbilities:속성 능력|uniqueAbilities:전용 능력|kindSlots:종류별 칸|items:물건|item:물건|food:먹이|foods:먹이|categories:분류|devices:기기 모양|milestones:도감 보상|goals:목표|holders:번호 주인|synergies:시너지|mutations:변이|tiles:타일|grounds:사냥터|marks:상태 표시|cosmeticPrices:꾸밈 가격|kinds:종류|armorTypes:방어구 종류|starter:시작 장비|named:이름 있는 장비|specials:특수 효과|common:공통|tileGroups:타일 묶음|gearGrade:장비 등급|gearNoun:장비 부르는 말|where:어디에 쓰나|stances:자세|kit:전용 기술|effects:효과|mastery:숙련|spec:특화|elements:속성|element:속성|resets:초기화권|timed:시간제 효과|boostByKind:종류별 보정|poolKinds:종류|buffs:강화 효과|streaks:연속|strength:세기|captions:자막|voids:허|modes:방식|speed:속도|sturdy:튼튼함|swift:재빠름|completeText:완료 글|humanSkins:인간형 스킨|releaseName:해방 이름|liberationName:해방 이름|finisherName:필살기 이름|lockedReason:잠긴 이유|region:지역
penalty:벌칙|yes:예 단추|noWalk:걷는 중 아니오 단추|noBattle:전투 중 아니오 단추|resultTitle:결과 제목|greet:인사|resultHere:머무는 중 결과 글|resultGone:떠난 뒤 결과 글|chipLabel:표시 이름|order:순서|tutorial:튜토리얼|story:스토리|endless:무한 모험|midReturn:중간에 돌아가기|canGiveUp:그만두기 가능|giveUpPenalty:그만두면 벌칙|fusion:합체|revive:부활|rebirth:환생|evolution:진화|devolution:퇴화|timeDecay:시간에 따라 줄어듦|careRequests:돌봄 요청|allDifficulties:모든 난이도 열림|maxTracks:캐릭터 수|armor:방어구|accessory:장신구|weapon:무기|craft:제작|refine:제련|flat:고정 능력치|range:범위|target:목표|toWin:이기는 데 필요한 수|rounds:판 수|misses:실수 허용|autoHits:자동 타격 수
final:마지막 해방 이름|do:효과|force:힘|gift:선물|shake:흔들림|critBreak:치명 연동|botSequence:자동 순서|kitName:기술 이름|stackName:스택 이름|gaugeName:게이지 이름|drawName:뽑기 동작 이름|parryName:받아치기 이름|afterMotion:동작 뒤|zoom:확대|recommend:권장|recommended:권장|locked:잠김|peak:최고|peakFoe:최고 상대|exhausted:탈진|abandoned:방치|unknown:알 수 없음|skill:스킬|passive:패시브|part:부위|strong:강함|format:형식|solitude:고독|aging:늙음|sacrifice:희생|emptiness:허무|despair:절망|destruction:파괴|intoxication:도취|madness:광기|greed:탐욕|wrath:분노|none:없음|finalBossName:마지막 보스 이름|adventureName:모험 이름|spaName:온천 이름|book:책|chest:상자|outside:바깥|cutin:컷인 글|baseName:시작 이름|baseCutin:시작 컷인 글|baseEndText:시작 해방 끝 글|endText:해방 끝 글|practiceDesc:연습 설명|trainDesc:수련 설명|ascendDesc:각성 설명|prey:먹이|t1:1단계|t2:2단계|t3:3단계|t4:4단계|ascended:각성|rankLow:낮은 번호|rankMid:중간 번호|rankHigh:높은 번호|transcend:초월|matEach:재료 1종당 개수|hardened:굳힌 상태|foodOffers:먹이 진열 수|bossRush:보스전|flatPer:1개당 고정 능력치|elementWeight:속성 비중|fakeChance:속임 동작 확률|vessel:그릇|keep:남는 양|drink:마시기|fixed:고정|mainWeight:주 능력치 비중|refill:하루 다시 채움|entries:하루 입장 수
bossJade:보스 영옥|finalJade:마지막 층 영옥|firstJade:첫 처치 영옥|tutorialJade:튜토리얼 영옥|recordJade:신기록 영옥|jadePerLevel:단계마다 영옥|maxJade:영옥 최대|lapReward:바퀴 보상|clearLaps:깨는 바퀴 수|maxLaps:최대 바퀴 수|minLap:최소 바퀴|deckSize:덱 크기|coolSeconds:쉬는 시간(초)
engraveFx:각인석 발동 값|openerSeconds:초반 피해 시간(초)|hitHealPct:타격 회복량(%)|shieldChain:보호막 체인 수|shieldSeconds:보호막 시간(초)|lowTakenAt:위기 체력(%)|startBlock:시작 블록|opener:초반 피해|hitHeal:타격 회복|critNext:치명 연계|alternate:교차 강화|chainShield:체인 보호막|hurtBlock:피격 블록|lowTaken:위기 방어|voidGauge:폭주 게이지|releaseHeal:해방 회복|winCondition:승리 컨디션|goldGain:모험 골드|gamble:도박판|forge:대장간|curse:저주|shortcut:샛길|blockspring:분출구|statue:석상|riddle:수수께끼 문|seal:봉인|mirror:거울 방|feature:특수 방|autoHp:자동 선택 체력|hpFloor:체력 바닥|stakeRate:거는 골드 배율|win:이길 확률|biasRange:배분 한계|skip:지나갈 전투 수|goldRate:골드 배율|trap:함정|fights:전투 수|tray:블록 칸
`);
/** 붙여 쓴 이름을 풀 때 쓰는 낱말 */
const WORDS = table(`
hp:체력|atk:힘|int:지능|def:방어|spr:정신력|aspd:공격속도|bspd:블록속도|crit:치명|dmg:피해|damage:피해|power:위력|pierce:방어 무시|shield:보호막|heal:회복|burn:화상|fire:불|water:물|earth:흙|thunder:뇌|blood:혈|poison:독|void:허무|venom:맹독|dot:지속 피해|slow:느려짐|haste:가속|stun:경직|spawn:블록 생성|block:블록|blocks:블록|basic:일반 공격|basics:일반 공격|chain:체인|stack:스택|stacks:스택|hit:타격|hits:타격 수|shot:발사|bolt:번개|blade:칼날|blades:칼날|moon:달|mud:진흙|plum:매화|fox:여우불|glow:빛|beacon:봉화|field:장판|storm:폭풍|wing:날개|counter:반격|reflect:반사|thorns:되갚기|return:돌려줌|guard:막기|harden:굳히기|hard:굳히기|cut:감소|bonus:추가|mult:배율|multiplier:배율|scale:배율|rate:비율|ratio:비율|share:몫|fraction:비율|chance:확률|max:최대|min:최소|cap:상한|floor:하한|grow:노력치 성장|growth:성장|seconds:시간(초)|hours:시간|minutes:시간(분)|ms:시간(0.001초)|every:간격|cost:드는 값|price:가격|gold:골드|jade:영옥|food:먹이|hunger:배부름|fullness:배부름|condition:컨디션|risk:리스크|bond:유대|pet:펫|level:단계|levels:단계|tier:티어|slot:칸|slots:칸 수|count:개수|elite:강적|boss:보스|enemy:적|foe:적|normal:일반|special:특수|physical:물리|rare:레어|start:시작|end:끝|low:낮은|high:높은|full:가득|weak:약한|tired:지침|taken:받는 피해|dealt:주는 피해|lost:잃은|calm:평온|petal:꽃잎|mark:표식|marks:표식|light:등불|perfect:완벽|extra:추가|double:두 번|first:첫|next:다음|last:마지막|draw:뽑기|drop:드롭|reward:보상|sell:파는 값|training:수련|ticket:입장권|tickets:입장권|tile:칸|tiles:칸|lap:바퀴|laps:바퀴|loss:손실|gain:획득|ev:노력치|stat:능력치|attack:공격|magic:특수 피해|store:모으기|stored:모은|critical:치명|release:해방|finisher:필살기|clear:처치|clears:처치|star:별|rebirth:환생|size:크기|width:폭|speed:속도|interval:간격|evade:회피|dodge:회피|silence:침묵|line:기준선|total:합계|unlock:해금|step:단계|event:사건|treasure:보물|altar:제단|rest:휴식|battle:전투|gauge:게이지|limit:제한|warn:경고|idle:대기|sleep:잠|care:돌보기|day:하루|daily:하루|weekly:한 주|voids:허|merchant:상인|candidate:후보|absorb:흡수|absorbs:흡수|shield2:보호막|mix:혼합|use:사용|main:주력|own:자기|time:시간|combo:조합|element:속성|family:계열|material:재료|mat:재료|stone:제련석|stones:제련석|gear:장비|weapon:무기|liberation:해방|player:내|base:기본|base2:기본|value:수치|amount:양|move:움직임|extend:연장|perfectly:완벽|switch:전환|corrode:부식|ramp:점점|desperate:궁지|bloodlust:피의 갈증|hollow:호로|breakthrough:돌파|frenzy:폭주|room:방|recover:회복|restore:회복|points:점수|wins:승리|starts:시작|penalty:벌칙|decay:감소|pack:묶음|snack:간식|fail:실패|collapse:탈진|dying:빈사|defeat:패배|touch:터치|streak:연속|chapter:챕터|stage:스테이지|floors:층|difficulty:난이도|physicals:물리|cooldown:다시 쓰기|window:누를 시간|gap:사이|combat:전투
`);

/** 데이터에 이름이 있는 id 전부: { id, name } 꼴과 이름표({ id: '이름' }) */
const ID_NAMES = new Map<string, string>();
const plain = (n: unknown): string | null => {
  if (typeof n === 'string') return n || null;
  if (!n || typeof n !== 'object') return null;
  const all = [...new Set(Object.values(n).filter((x): x is string => typeof x === 'string' && !!x))];
  return all.length ? all.join(' / ') : null;
};
export function learnNames(trees: ReadonlyMap<string, unknown>): void {
  ID_NAMES.clear();
  const go = (o: unknown): void => {
    if (!o || typeof o !== 'object') return;
    const r = o as Record<string, unknown>;
    if (typeof r.id === 'string' && !ID_NAMES.has(r.id)) {
      const n = plain(r.name) ?? plain(r.label);
      if (n && /[가-힣]/.test(n)) ID_NAMES.set(r.id, n);
    }
    for (const [k, x] of Object.entries(r)) {
      if (x && typeof x === 'object' && !Array.isArray(x)) {
        const n = plain((x as Record<string, unknown>).name);
        if (n && /[가-힣]/.test(n) && !ID_NAMES.has(k) && !KEYS[k]) ID_NAMES.set(k, n);
      }
      go(x);
    }
  };
  for (const [id, t] of trees) if (id.startsWith('data/')) go(t);
  for (const f of FACTIONS) {
    ID_NAMES.set(f.id, f.name);
    for (const [k, v] of Object.entries({ ...f.petNames, ...f.gearSlotNames })) if (typeof v === 'string') ID_NAMES.set(k, ID_NAMES.has(k) && ID_NAMES.get(k) !== v ? `${ID_NAMES.get(k)!.split(' / ')[0]} / ${v}` : v);
    for (const [k, v] of Object.entries(f.foodNames)) if (typeof v === 'string') { ID_NAMES.set(k, v); ID_NAMES.set(`food-${k}`, v); }
  }
  const f0 = FACTIONS[0]!.id;
  for (const s of STAT_IDS) ID_NAMES.set(s, statName(s, f0));
  for (const e of ELEMENTS) if (e.id !== 'normal') ID_NAMES.set(e.id, elementName(e.id, f0));
  for (const g of GEAR_GRADES) ID_NAMES.set(g, GEAR_GRADE_NAMES[g]);
}
/** 물건 id 의 이름을 더한다 (게임 함수가 지어 주는 이름 — 진화체·소모품 등) */
export const nameId = (id: string, name: string): void => void ID_NAMES.set(id, name);
export const idName = (id: string): string | null => ID_NAMES.get(id) ?? null;

/** 붙여 쓴 이름 풀기: critPerMark → '1표식당 치명'. 한 낱말이라도 모르면 null */
export function wordName(key: string): string | null {
  const [head, ...rest] = key.replace(/\d+$/, '').split(/(?<=[a-z])Per(?=[A-Z])|^per(?=[A-Z])/);
  const say = (s: string): string | null => {
    const w = s.split(/(?=[A-Z])/).filter(Boolean).map((x) => WORDS[x.toLowerCase()]);
    return w.length && w.every(Boolean) ? w.join(' ') : null;
  };
  if (rest.length === 0) return say(head!);
  const unit = say(rest.join(''));
  const what = head ? say(head) : '';
  return unit === null || what === null ? null : `1${unit}당${what ? ` ${what}` : ''}`;
}

/** 주석·낱말보다 먼저 보는 이름: [경로, 칸 이름]. 같은 낱말이 자리마다 다른 뜻인 곳만 */
const EXACT: [RegExp, string][] = [
  [/#gear\/armorLines$/, '방어구 능력치'], [/#gear\/oldEnhanceCost$/, '예전 강화 값'], [/#gear\/dropGrades$/, '드롭 비중'],
  [/#gear\/(dropGrades|dropChance)\/normal$|#weapon\/engraveDrop\/normal$/, '일반 적'], [/#gear\/(dropGrades|dropChance)\/elite$|#weapon\/engraveDrop\/elite$/, '강적'],
  [/#battleItems\/[^/]+\/daily$/, '하루 판매 수'], [/#battleItems\/[^/]+\/fraction$/, '회복량(최대 체력의 몫)'], [/#battleItems\/[^/]+\/spawnMult$/, '블록 생성 배율'],
  [/#adventure\/stages$/, '보통'], [/#adventure\/hardStages$/, '어려움'], [/#traits\/[^/]+\/kind$/, '종류'],
  [/^data\/items\/descs#[^/]+$/, '설명'], [/^data\/shop\/blurbs#[^/]+$/, '효과 설명'], [/^data\/foods\/names#[^/]+$/, '이름'],
];

const FACTION_IDS = new Set(FACTIONS.map((f) => f.id));
const STAGE_ID = /^\d+-\d+$/;

/** 순서 칸(0·1·2 …)의 이름: 둘짜리 오름차순 = 최소·최대, 등급 네 칸 = 등급 이름, 나머지 = n번째 */
function indexName(i: number, segs: readonly string[], size: number, pair: boolean): string {
  const near = segs.slice(0, -1).reverse().find((s) => !/^\d+$/.test(s)) ?? '';
  if (size === 2 && near !== 'gold' && (segs.includes('events') || near === 'goldMult')) return i === 0 ? '바탕 타일' : '상위 타일'; // 특수 방 짝 값 (C.995)
  if (size === 2 && pair) return i === 0 ? '최소' : '최대';
  if (size === 4 && segs[0] === 'weapon') return GEAR_GRADE_NAMES[GEAR_GRADES[i]!];
  if (/ByTier|tierTotals|evCapTotal|affinity|Level/i.test(near)) return `${i + 1}단계`;
  return `${i + 1}번째`;
}

/** 칸 하나의 이름. unknown = 사전에 없음 */
export function segName(leaf: Leaf, i: number, sizeOf: (path: string) => { size: number; pair: boolean }): { text: string; unknown?: boolean } {
  const raw = leaf.segs[i]!;
  const s = raw.replace(/^@/, '');
  if (s === '*') return { text: '' };
  if (/^\d+$/.test(raw)) {
    const { size, pair } = sizeOf(pathOf(leaf.tree, leaf.segs.slice(0, i)) || '');
    return { text: size === 1 ? '' : indexName(Number(raw), leaf.segs.slice(0, i + 1), size, pair) };
  }
  if (STAGE_ID.test(s)) return { text: s };
  if (raw.startsWith('@') || FACTION_IDS.has(s)) return { text: idName(s) ?? '', unknown: idName(s) === null };
  const here = pathOf(leaf.tree, leaf.segs.slice(0, i + 1));
  const exact = EXACT.find(([re]) => re.test(here));
  if (exact) return { text: exact[1] };
  const parent = leaf.segs[i - 1] ?? '';
  // 등급·능력치·먹이·진화체처럼 id 로 나뉜 칸이 주석보다 정확하다
  const fromId = idName(s);
  if (fromId && (!KEYS[s] || /grade|lines|table|weights|prices|items|unique|forms|fx|foods?$|Mult|Drop|tiers/i.test(parent))) return { text: fromId };
  const c = (comments as Record<string, string>)[here];
  const t = c ?? KEYS[s] ?? fromId ?? wordName(s);
  return t ? { text: t } : { text: '', unknown: true };
}
