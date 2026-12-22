// 밸런스 점검 (npm run balance, CI 는 --check 로 회귀 가드 판정)
// 시스템별 지표를 여기에 더한다. 가드를 어기면 --check 일 때 종료 코드 1.

import { BALANCE, BALANCE_VERSION } from '../src/config/balance';
import { ENEMIES, enemyPatternKind, POOL_CONFIG, scaleEnemy } from '../src/data/enemies';
import { ENEMY_PATTERN_KINDS } from '../src/data/schema';
import { createCombat, elapsedSeconds, playCombatBot, playCombatHuman, liberationStartGaugeOf, type CombatParams, type CombatState } from '../src/engine/combat';
import { enemyPool } from '../src/engine/enemyPool';
import { branchMapOf, createExpedition, enemyScale, lapRewardMult, mutationMods, playExpedition, summarize, type ExpeditionState } from '../src/engine/expedition';
import { applyGearToParams, carryOfItems, legendOptsLines, referenceLoadout, type GearCarry } from '../src/engine/gear';
import { getGearLegend } from '../src/data/gear';
import { engraveId, weaponCarryItems } from '../src/engine/weapon';
import { addEnhance, buildCombatParams, canAbsorb, gainTrait, isBasicBlockTrait, newBuild, type BuildState } from '../src/engine/absorb';
import { FORM_TABLE, formName, formsOfTier, PHYS_ABILITY_EFFECTS, PHYS_ELEMENT_IDS } from '../src/data/evolution';
import { ELEMENT_IDS, NORMAL_ELEMENT, NORMAL_FORM_ELEMENT_IDS as PLAYER_ELEMENT_IDS, SPECIAL_ELEMENT_IDS } from '../src/data/elements';
import { ATTACK_CATEGORIES, type EnemyDef, type StatId } from '../src/data/schema';
import { abilityEffectsOf, abilityFor, analyzeTree, applyEvolutionToParams, comboRulesOf, currentStats, formAbilitiesOf, isFailLine, MAX_TIER_INDEX, newEvolution, TIER_COUNT, worldRefStat, zeroStats } from '../src/engine/evolution';
import { newSaveData, nextRunId, performRebirth, recordExpedition, sanitizeDeck, referenceTileStock, type SaveData } from '../src/game';
import { buyShopItem } from '../src/shop';
import { getFaction } from '../src/data/factions';
import { TRAITS } from '../src/data/traits';
import { createRng, nextFloat } from '../src/engine/rng';
import { RANK_HOLDERS } from '../src/data/ranks';
import { GROUNDS } from '../src/data/grounds';
import { BOSSES, getBoss, groundBossId } from '../src/data/bosses';
import { TRANSCENDENTS } from '../src/data/transcendents';
import { trackCostSum } from '../src/engine/transcend';
const TRANSCENDENTS_COUNT = TRANSCENDENTS.length;
import { bossSetupOf } from '../src/engine/expedition';
import { compareTimes, timeBandIssues, timeCmpLine } from './lib/elementTimes';
import { maxEvAllocation, measurePeak, PEAK_CATEGORIES, PEAK_CATEGORY_NAMES, PEAK_CONTENTS, PEAK_SEEDS } from './lib/peakDifficulty';
import { EVO_BAL_KNOWN, EVO_BAL_NOTE, EVO_BAL_RULE, EVO_BAL_SEEDS, evoBalKey, evoBalTargets, evoContribution, judgeEvoBal, measureEvoBal, type EvoBalRow } from './lib/evoUniqueBalance';
import { createTowerCombat, towerFloor } from '../src/engine/tower';
import { bossRushDiffRA, bossRushEnemy, bossRushEntries, createSpecialCombat, DAILY_DUNGEONS, dailyEnemies, dailyRA, dayStartOf, hpFractionAfter, raidDiffRA, raidEntries } from '../src/engine/specialDungeon';
import { DAILY_LEVELS, raEnemyScale, stageEquivOf, towerFloorRA } from '../src/engine/contentLevels';
import { holderRA } from '../src/engine/rank';
import { cellSecs, cellWin, measureFoe, measureStage, rungBodies, rungForR, RUNGS, type Rung, measureHolder, rungForHolder } from './lib/ladder';
import { stageRA } from '../src/engine/difficulty';
import { applyBossWall, applyFoeLeaning, LEANING_STAT, raidLeaning } from '../src/engine/foeLeaning';
import { cloneEvolution, evCapsOf } from '../src/engine/evolution';
import { applyDifficultyToParams, difficultyEnemyScale, enemyAtDifficulty, recommendedDifficulty, MAX_DIFFICULTY, PEAK_DIFFICULTY } from '../src/engine/difficulty';
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { writeFileSync } from 'node:fs';
import { CHAPTERS } from '../src/data/adventure';
import { DIFF_BIT } from '../src/engine/adventure';
import { classifyAll, evoProfileTargets, judgeProfileGoal, measureEvoProfile, profileDistribution, profileGoalHeld, profileLine, profileMarkdown, shapeGroupOf, typeGap } from './lib/evoProfile';

/** 봇의 보상 타일 목록 (C.140: 게임은 덱이 없어졌다 — GDD 85장 11번. 점검 기준을 바꾸지 않으려고 봇만 옛 '덱' 규칙(8장, 뽑은 타일 추가)을 들고 다닌다) */
const botDecks = new WeakMap<object, string[]>();
const botDeck = (tiles: SaveData['tiles'], fid: string): string[] => sanitizeDeck({ collection: tiles.collection, deck: botDecks.get(tiles) ?? [] }, fid);

const check = process.argv.includes('--check');
/** 사람형 봇의 이어하기 판단 (GDD 121장 8, C.195): 둥지 칸에서 이어 온 체력이 이 비율 아래면 4바퀴 전이라도 귀환 — 사냥 힐이 줄어(4바퀴부터 0) 사람도 체력을 보고 이어 간다.
 *  리스크·흡수 점검 봇은 fullHp(체력 이어 가기 끔)로 다른 계통만 재고, 끝까지 이어 도는 위험은 '이어하기' 가드가 본다 */
const HUMAN_CONTINUE_HP = 0.5;
// ── 구간 선택·병렬 실행 (C.108): 구간은 서로 독립(시드 고정, 공유 상태 없음)이라 --only=이름,… 으로 일부만 돌릴 수 있고,
//    --parallel 이면 이 프로세스가 구간(--only 가 있으면 그 구간만)을 워커 수(--workers=N, 기본 min(4, CPU))만큼 자식(--only)으로 나눠 돌린 뒤 출력을 모은다. 가드 판정·수치는 직렬과 같다.
//    진화 봇 세이브(campaign)가 필요한 구간은 자식마다 캠페인을 다시 만든다(약 60초, 중복 허용). seconds = 로컬 직렬 측정(배분용 추정치) ──
const SECTIONS: { name: string; seconds: number }[] = [
  { name: 'combat', seconds: 230 }, { name: 'expedition', seconds: 5 }, { name: 'absorb', seconds: 25 }, { name: 'variants', seconds: 105 }, { name: 'boss1', seconds: 31 },
  { name: 'boss23', seconds: 107 }, { name: 'rebirth', seconds: 40 }, { name: 'policy', seconds: 211 }, { name: 'tree', seconds: 1 }, { name: 'equiv', seconds: 15 }, { name: 'abilities', seconds: 145 }, { name: 'evoUnique', seconds: 70 }, { name: 'evoProfile', seconds: 140 }, { name: 'peak', seconds: 60 },
  { name: 'phys', seconds: 77 }, { name: 'difficulty', seconds: 44 }, { name: 'laps', seconds: 120 }, { name: 'grounds', seconds: 101 }, { name: 'liberation', seconds: 2 }, { name: 'bosses', seconds: 2 }, { name: 'ladder', seconds: 40 }, { name: 'hogyoku', seconds: 1 },
  { name: 'leanings', seconds: 60 },
  { name: 'branch', seconds: 60 },
];
const CAMPAIGN_SECONDS = 63;
const CAMPAIGN_USERS = ['boss23', 'rebirth', 'phys', 'difficulty', 'laps', 'grounds', 'liberation', 'bosses', 'hogyoku', 'leanings', 'branch'];
const onlyArg = process.argv.find((a) => a.startsWith('--only='));
const ONLY: Set<string> | null = onlyArg ? new Set(onlyArg.slice('--only='.length).split(',').filter(Boolean)) : null;
if (ONLY) for (const s of ONLY) if (!SECTIONS.some((x) => x.name === s) && s !== 'campaign') throw new Error(`모르는 구간 ${s} (${SECTIONS.map((x) => x.name).join(', ')})`);
const want = (s: string): boolean => ONLY === null || ONLY.has(s);
const needCampaign = want('campaign') || CAMPAIGN_USERS.some(want);
if (process.argv.includes('--parallel')) {
  const parSections = ONLY ? SECTIONS.filter((s) => ONLY.has(s.name)) : SECTIONS;
  const wArg = process.argv.find((a) => a.startsWith('--workers='));
  const cpus = typeof os.availableParallelism === 'function' ? os.availableParallelism() : os.cpus().length;
  const workers = Math.max(1, Math.min(SECTIONS.length, wArg ? Number(wArg.slice('--workers='.length)) || 1 : Math.min(4, cpus)));
  // 큰 구간부터 가장 덜 찬 워커에. 캠페인이 필요한 구간이 그 워커에 처음 들어갈 때 캠페인 시간을 더한다
  const bins = Array.from({ length: workers }, () => ({ names: [] as string[], seconds: 0 }));
  for (const s of [...parSections].sort((a, b) => b.seconds - a.seconds)) {
    const bin = bins.reduce((m, b) => (b.seconds < m.seconds ? b : m));
    const extra = CAMPAIGN_USERS.includes(s.name) && !bin.names.some((n) => CAMPAIGN_USERS.includes(n)) ? CAMPAIGN_SECONDS : 0;
    bin.names.push(s.name);
    bin.seconds += s.seconds + extra;
  }
  const jobs = bins.filter((b) => b.names.length > 0);
  const viteNode = path.resolve('node_modules/.bin/vite-node');
  const t0 = Date.now();
  console.log(`병렬 ${jobs.length}워커 (CPU ${cpus}): ${jobs.map((b, i) => `#${i + 1} ${b.names.join(',')} (~${b.seconds}초)`).join(' / ')}`);
  // 자식 stderr(구간 소요 시간·후반 보류 경고)는 바로 흘려보내 진행이 보이게 하고, 끝나면 워커별 stdout 뒤에 다시 모아 적는다
  const results = await Promise.all(jobs.map((b) => new Promise<{ code: number; out: string; err: string }>((resolve) => {
    const child = spawn(viteNode, ['scripts/balance.ts', '--', ...(check ? ['--check'] : []), `--only=${b.names.join(',')}`], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    child.stdout.on('data', (d: Buffer) => { out += d.toString(); });
    child.stderr.on('data', (d: Buffer) => { err += d.toString(); process.stderr.write(d); });
    child.on('error', (e) => resolve({ code: 1, out: `${out}\n워커 실행 실패: ${String(e)}`, err }));
    child.on('close', (code) => resolve({ code: code ?? 1, out, err }));
  })));
  const nl = (s: string) => (s.length === 0 || s.endsWith('\n') ? s : s + '\n');
  results.forEach((r, i) => {
    console.log(`\n======== 워커 #${i + 1}: ${jobs[i]!.names.join(', ')} (종료 코드 ${r.code}) ========`);
    process.stdout.write(nl(r.out));
    if (r.err.trim().length > 0) process.stdout.write(`-- 워커 #${i + 1} stderr --\n${nl(r.err)}`);
  });
  const failed = results.map((r, i) => (r.code === 0 ? null : i + 1)).filter((x): x is number => x !== null);
  console.log(`\n병렬 전체 ${((Date.now() - t0) / 1000).toFixed(0)}초 · ${failed.length === 0 ? '회귀 가드 통과 (전 워커)' : `회귀 가드 실패: 워커 #${failed.join(', #')} (위 출력 참조)`}`);
  process.exit(failed.length === 0 ? 0 : 1);
}

const failures: string[] = [];
/**
 * 후반 보류 (GDD 45장 6번, C.97): 4단계(바스트로데) 이후 블록 효과를 만들기 전까지 4단계 이후 가드는 실패 대신 경고로 남긴다.
 * 4단계 이후 블록 효과를 다 만든 뒤 LATE_HOLD = false 로 되돌리면 전부 다시 가드가 된다 — C.908(2026-12-17) 해제: 4단계 이후 가드도 실패로 센다
 */
const LATE_HOLD = false;
/** 이 tierIndex(0부터) 이상이 후반 = 4단계 */
const LATE_TIER_INDEX = 3;
const lateHeld: string[] = [];
/** 후반 보류 해제(C.908) 뒤 조정해도 남은 4단계 가드 — 실패 대신 '목표 미달(기록)' 한 줄(사다리 ladder.known 과 같은 꼴). 사유 = dev-log C.908·GDD 7-16:
 *  갓 4단계 몸의 권장 ★4 자유 원정(바퀴) — 지는 판이 일반 적(일반 승률 88~89%)이라 ★4 강적 보정 0.88 에도 1바퀴 패배 29 → 27% 그대로, 그 보정은 1~3단계 콘텐츠(탑 15층)를 같이 움직여 되돌림.
 *  '후반 바퀴가 어려운 것은 의도'(GDD 19-4) */
const LATE_KNOWN: readonly string[] = ['이어하기: 4단계 몸 권장 ★4 1바퀴 안 패배', '바퀴 곡선(hollow): ★3 에서 4단계 몸', '바퀴 곡선(hollow): 4단계 권장 ★4', '바퀴 곡선(shinigami): 4단계 권장 ★4'];
const lateKnown: string[] = [];
function lateFail(msg: string): void {
  if (LATE_KNOWN.some((k) => msg.startsWith(k))) { lateKnown.push(msg); return; }
  (LATE_HOLD ? lateHeld : failures).push(msg);
}
/** tierIndex 단계의 가드: 후반이면 lateFail */
function failAt(tierIndex: number, msg: string): void {
  if (tierIndex >= LATE_TIER_INDEX) lateFail(msg);
  else failures.push(msg);
}
const CX = BALANCE.provisional.combat;

console.log(`밸런스 버전 ${BALANCE_VERSION}`);
// 구간 소요 시간 (C.108): 구간 머리글('\n' 으로 시작하는 줄)마다 stderr 에 누적 초를 찍는다. stdout 출력·가드 판정은 그대로
const T0 = Date.now();
const origLog = console.log.bind(console);
console.log = (...a: unknown[]): void => {
  if (typeof a[0] === 'string' && a[0].startsWith('\n')) process.stderr.write(`[${((Date.now() - T0) / 1000).toFixed(0)}s] ${a[0].trim().split('\n')[0]!.slice(0, 60)}\n`);
  origLog(...a);
};

// ── 전투 v2(P4): 블록 봇 N판, 시드 고정 ──
// C.7 (GDD 3-5 v0.7): 승률 목표의 기준 빌드 = skill 특성 1~2개 장착 (공격 1개 / 공격+막기 2개).
// 빈 슬롯(기본 블록만)은 일반 적 승률 90%↑만 가드, 강적은 참고 출력. skill 3개 빌드는 비교용.
const N = 200;
/** 계열 단계 기술 표를 읽을 종족 (두 종족의 계열 수치는 같으므로 하나로 점검한다) */
const BALANCE_FACTION = 'hollow';
const buildOf = (ids: string[]): Partial<CombatParams> => {
  const b = newBuild();
  for (const id of ids) if (!gainTrait(b, id).ok && isBasicBlockTrait(id)) addEnhance(b, NORMAL_ELEMENT); // 노멀 skill 특성 = 기본 블록 (C.184, GDD 111장 1): 고른 것처럼 노멀 강화 +1
  // 점검 봇은 1단계(진화 전)라 켜진 콤보가 없다. 콤보 효과는 아래 참고 빌드로 따로 본다 (GDD 17-3)
  return { ...buildCombatParams(b, BALANCE_FACTION), combos: comboRulesOf(newEvolution()), ...START };
};
/** C.17: 점검 봇의 시작 저장 게이지 = 새 세이브 안정 수치(stabilityStart)에 비례한 값 */
const START = { liberationStartGauge: liberationStartGaugeOf() };
type BuildDef = { name: string; params: Partial<CombatParams>; ref: boolean; /** 사람형 봇 강적 승률 목표 [하한, 상한]. 없으면 참고 출력만 */ elite?: [number, number] };
const builds: BuildDef[] = [
  { name: '빈 슬롯(기본 블록)', params: { ...START }, ref: false },
  // C.47: 특성은 속성 8종 × 8개. 기준 빌드는 원소 공격 특성(적 속성에 따라 강·약·보통이 섞인다)
  { name: 'skill 1개(공격)', params: buildOf(['t-thunder-c']), ref: true, elite: [0.6, 0.85] },
  // C.136 (GDD 84장 7번): 속성 막기 특성이 없어져 공격·막기 빌드 → 다른 계열 공격 2개 (막기는 기본 막기 블록 고정 몫)
  { name: 'skill 2개(다른 계열 공격 2)', params: buildOf(['t-thunder-c', 't-fire-a']), ref: true, elite: [0.6, 0.85] },
  // C.34 (GDD 17-3): 같은 계열 공격 특성 둘은 서로 체인이 된다 — 체인이 쉬워진 빌드
  { name: 'skill 2개(같은 계열 공격 2)', params: buildOf(['t-thunder-c', 't-water-c']), ref: true, elite: [0.6, 0.85] },
  // C.34 ③ (GDD 17-3): 2단계 콤보(탄 계열 체인2 연속 2번 → 콤보 블록)가 켜진 같은 빌드 — 참고 출력만
  { name: 'skill 1개(공격)+콤보(2단계 규칙)', params: { ...buildOf(['t-thunder-c']), combos: comboRulesOf({ ...newEvolution(), tierIndex: 1 }) }, ref: false },
  { name: 'skill 3개(공격 3)', params: buildOf(['t-fire-a', 't-earth-c', 't-thunder-b']), ref: false },
];
// C.16 (GDD 14-4): 완벽형 봇(참고)과 사람형 봇(목표 기준) 둘 다 돌린다.
//  - 완벽형: 0.5초 간격, 반응 지연·실수 없음. 강공격을 다 막고 체인을 다 붙여서 기술 2개부터 100% 로 절벽이 생긴다 → 참고 출력, 일반 적 승률·길이만 가드
//  - 사람형: 입력 간격과 막기 반응 지연 0.5~1.2초 무작위, 막기 성공 70%, 붙이기(체인 정리) 입력당 50%. 승률·길이 목표는 이 봇 기준
const TARGET = {
  // C.118 (GDD 62장): 한 전투 시간 = 옛 목표(일반 45초·강적 90초)의 약 절반
  // C.306 (GDD 193장 1·62장 다시 측정): 적 체력 hpScale 0.5 → 0.35 — 일반 약 16초·강적 약 33초(옛 22·45 의 약 0.73배)
  normal: { seconds: 16, win: 0.9 },
  elite: { seconds: 33 },
  /** 사람형 봇 강적 승률 목표 (C.34: 빈 슬롯은 참고만, skill 1~2개 60~85%, skill 3개 이상은 목표 미달 유지 가능 — 빌드별 elite 필드) */
  eliteWin: { 'skill 1·2개': [0.6, 0.85] } as Record<string, [number, number]>,
};
const BOTS = [
  { key: 'perfect', name: '완벽형 봇', play: (s: CombatState) => playCombatBot(s) },
  { key: 'human', name: '사람형 봇', play: (s: CombatState) => playCombatHuman(s) },
] as const;
console.log(`\n전투 (봇 ${N}판, 시드 1~${N}) — 사람형 봇 목표(GDD 14-4, 임시): 일반 승률 ${TARGET.normal.win * 100}%↑·약 ${TARGET.normal.seconds}초, 강적 약 ${TARGET.elite.seconds}초, 강적 승률 ${Object.entries(TARGET.eliteWin).map(([k, [lo, hi]]) => `${k} ${Math.round(lo * 100)}~${Math.round(hi * 100)}%`).join(' / ')} (빈 슬롯·skill 3개는 참고)`);
// C.15 (GDD 14-5): 적 풀 전체(테스트 고정 적 제외)를 패턴 종류별로 묶어서 본다. 종류마다 적 8종(속성 8, C.47) × N판
const POOL_ENEMIES = ENEMIES.filter((e) => !e.testOnly);
const KINDS = ENEMY_PATTERN_KINDS.filter((k) => POOL_ENEMIES.some((e) => enemyPatternKind(e) === k));
type KindStat = { kind: string; cls: string; games: number; wins: number; secs: number; winSecs: number; timeouts: number; line: string };
function measureKind(play: (s: CombatState) => CombatState, build: BuildDef, kind: string): KindStat {
  const group = POOL_ENEMIES.filter((e) => enemyPatternKind(e) === kind);
  const st = { games: 0, wins: 0, secs: 0, winSecs: 0, timeouts: 0, chain3: 0, guards: 0, voids: 0, absorbable: 0, hpLeft: 0, stored: 0, wasted: 0 };
  for (const enemy of group) {
    for (let seed = 1; seed <= N; seed++) {
      const s = play(createCombat(seed, { enemy, params: build.params }));
      const t = elapsedSeconds(s);
      st.games++;
      st.secs += t;
      if (s.status === 'won') {
        st.wins++;
        st.winSecs += t;
        st.hpLeft += s.player.hp / s.player.maxHp;
      }
      if (s.lossReason === 'timeout') st.timeouts++;
      st.chain3 += s.chain3Count;
      st.guards += s.guardSuccesses;
      st.voids += s.voidUsed;
      st.stored += s.liberation.uses;
      st.wasted += s.liberation.chains;
      if (canAbsorb(s)) st.absorbable++;
    }
  }
  const g = st.games;
  const line = `    ${kind.padEnd(11)} (${group[0]!.class}, 체력 ${group[0]!.hpInAttacks}회분, 적 ${group.length}종): 승률 ${((st.wins / g) * 100).toFixed(0)}% · 평균 ${(st.secs / g).toFixed(1)}초(승리 ${(st.wins ? st.winSecs / st.wins : 0).toFixed(1)}초) · 남은 체력 ${st.wins ? ((st.hpLeft / st.wins) * 100).toFixed(0) : '-'}% · 체인3 ${(st.chain3 / g).toFixed(1)}회 · 막기 성공 ${(st.guards / g).toFixed(1)} · 공허 ${(st.voids / g).toFixed(1)} · 해방 ${(st.stored / g).toFixed(1)}회(해방 중 체인 ${(st.wasted / g).toFixed(1)}) · 흡수 가능 ${((st.absorbable / g) * 100).toFixed(0)}% · 시간 초과 ${st.timeouts}`;
  return { kind, cls: group[0]!.class, games: g, wins: st.wins, secs: st.secs, winSecs: st.winSecs, timeouts: st.timeouts, line };
}
/** 풀 가중치(POOL_CONFIG)로 종류별 결과를 합친 승률·승리 평균 시간 */
function pooled(stats: KindStat[]): { win: number; winSecs: number } {
  const w = (k: KindStat) => POOL_CONFIG.kinds[k.kind as keyof typeof POOL_CONFIG.kinds].weight;
  const tw = stats.reduce((a, k) => a + w(k), 0);
  const win = stats.reduce((a, k) => a + (w(k) * k.wins) / k.games, 0) / tw;
  const winSecs = stats.reduce((a, k) => a + (w(k) * (k.wins ? k.winSecs / k.wins : 0)), 0) / tw;
  return { win, winSecs };
}
const humanElite: Record<string, { win: number; winSecs: number }> = {};
if (want('combat')) for (const bot of BOTS) {
  console.log(`\n  ===== ${bot.name} =====`);
  for (const build of builds) {
    console.log(`  [${build.name}]`);
    const stats = KINDS.map((kind) => measureKind(bot.play, build, kind));
    for (const st of stats) {
      console.log(st.line);
      const winRate = st.wins / st.games;
      const avgWin = st.wins ? st.winSecs / st.wins : 0;
      const tag = `${bot.name}/${st.kind}/${build.name}`;
      if (st.cls === 'normal') {
        // 일반 적: 두 봇 모두 승률 90%↑·길이·시간 초과 가드 (빈 슬롯은 약 22초 근처 — C.118 GDD 62장, 옛 45초·가드 18~75/30~70 의 절반)
        if (winRate < TARGET.normal.win) failures.push(`${tag}: 승률 ${(winRate * 100).toFixed(0)}% < ${TARGET.normal.win * 100}%`);
        if (avgWin < 9 || avgWin > 38) failures.push(`${tag}: 승리 평균 ${avgWin.toFixed(1)}초 (9~38 밖)`);
        if (build.name.startsWith('빈') && (avgWin < 15 || avgWin > 35)) failures.push(`${tag}: 승리 평균 ${avgWin.toFixed(1)}초 (15~35 밖)`);
      }
      if (st.timeouts / st.games > 0.05) failures.push(`${tag}: 시간 초과 패배 ${st.timeouts}/${st.games}`);
    }
    const ns = stats.filter((x) => x.cls === 'normal');
    const es = stats.filter((x) => x.cls === 'elite');
    const pn = pooled(ns);
    const pe = pooled(es);
    console.log(`      → 일반 전체(풀 가중): 승률 ${(pn.win * 100).toFixed(0)}% · 승리 ${pn.winSecs.toFixed(1)}초 / 강적 전체(풀 가중): 승률 ${(pe.win * 100).toFixed(0)}% · 승리 ${pe.winSecs.toFixed(1)}초`);
    if (bot.key === 'human') {
      humanElite[build.name] = pe;
      if (build.elite) {
        const [lo, hi] = build.elite;
        const ok = pe.win >= lo && pe.win <= hi;
        console.log(`      → 강적 승률 목표 ${Math.round(lo * 100)}~${Math.round(hi * 100)}%: ${ok ? '맞음' : '벗어남'}`);
        if (!ok) failures.push(`사람형 봇/${build.name}: 강적 승률 ${(pe.win * 100).toFixed(0)}% (목표 ${Math.round(lo * 100)}~${Math.round(hi * 100)}% 밖)`);
      } else {
        // 빈 슬롯은 참고 값. skill 3개 이상은 강적 남은 체력이 95% 이상일 만큼 압도적이라 강적 패턴·체력·공격만으로는 못 맞춘다 (dev-log C.16 목표 미달 유지)
        console.log(`      → 강적 승률 ${Math.round(pe.win * 100)}% (참고, 목표 없음)`);
      }
      if (build.elite && build.name.startsWith('skill 1') && (pe.winSecs < 27 || pe.winSecs > 39)) failures.push(`사람형 봇/${build.name}: 강적 승리 평균 ${pe.winSecs.toFixed(1)}초 (목표 약 33초, 27~39 밖 — C.118 GDD 62장)`);
    }
  }
}
// ── 분류·속성별 승률 (C.47, GDD 20-1·20-2): 공격 특성 1개 빌드를 분류 3종 × 속성 8종으로 바꿔 사람형 봇으로 돌린다. 일반 적 90%↑ 가드, 강적은 참고 ──
if (want('combat')) {
  const NC = 60;
  const FAM_OF: Record<string, string> = { physical: 'a', special: 'c', mixed: 'b' };
  console.log(`\n분류·속성별 승률 (사람형 봇, 공격 특성 1개, 적 풀 전체 × ${NC}판) — 일반 ${TARGET.normal.win * 100}%↑ 가드`);
  const rowOf = (label: string, traitId: string) => {
    const params = buildOf([traitId]);
    let nw = 0;
    let ng = 0;
    let ew = 0;
    let eg = 0;
    let secs = 0;
    for (const enemy of POOL_ENEMIES) {
      for (let seed = 1; seed <= NC; seed++) {
        const st = playCombatHuman(createCombat(seed, { enemy, params }));
        if (enemy.class === 'normal') {
          ng++;
          if (st.status === 'won') {
            nw++;
            secs += elapsedSeconds(st);
          }
        } else {
          eg++;
          if (st.status === 'won') ew++;
        }
      }
    }
    console.log(`  ${label.padEnd(14)} 일반 ${((nw / ng) * 100).toFixed(0)}% (승리 ${(secs / Math.max(1, nw)).toFixed(1)}초) · 강적 ${((ew / eg) * 100).toFixed(0)}%`);
    if (nw / ng < TARGET.normal.win) failures.push(`분류·속성 ${label}: 일반 승률 ${((nw / ng) * 100).toFixed(0)}% < ${TARGET.normal.win * 100}%`);
  };
  for (const cat of ATTACK_CATEGORIES) rowOf(`분류 ${cat}`, `t-fire-${FAM_OF[cat]}`);
  for (const el of PLAYER_ELEMENT_IDS) rowOf(`속성 ${el}`, `t-${el}-a`); // 일반 진화체가 있는 속성만 (허무 블록 = 계열 없는 1종 t-kyo, C.531)
  console.log(`  (혈 흡혈 ${BALANCE.provisional.elements.drainFraction * 100}% · 한 전투 상한 최대 체력 ${BALANCE.provisional.elements.drainCapFraction * 100}%, C.53)`);
}

if (want('combat')) for (const enemy of POOL_ENEMIES) {
  const ref = CX.enemyHpByKind[enemyPatternKind(enemy)];
  if (Math.abs(enemy.hpInAttacks - ref) > ref * 0.15) failures.push(`${enemy.id}: hpInAttacks ${enemy.hpInAttacks} 가 ${enemyPatternKind(enemy)} 기준 ${ref}(±15%) 밖`);
}

// 개발용: --combat 이면 전투 점검만 하고 끝낸다 (전투 수치를 고칠 때 빠르게 돌려 본다)
if (process.argv.includes('--combat')) {
  console.log(failures.length ? `전투 가드 실패:\n- ${failures.join('\n- ')}` : '전투 가드 통과');
  process.exit(failures.length ? 1 : 0);
}

// ── 원정 루프(P2): 자동 플레이(타일을 앞 슬롯에 채워 놓음, 블록 봇), 시드 고정 ──
const M = 60;
const deck = sanitizeDeck(referenceTileStock(), 'hollow');
/** 허기 가드용: 전투를 바로 이긴 것으로 친다 (허기 시스템만 따로 본다. 전투 승패는 위 전투 점검이 본다) */
const autoWin = (s: CombatState) => {
  s.enemy.hp = 0;
  s.status = 'won';
  s.finisher = { kind: 'basic-attack', traitId: null, element: null };
};
console.log(`\n원정 (자동 플레이 ${M}회, 타일 배치 포함, 시작 허기 20·컨디션 80)`);
if (want('expedition')) for (const [label, playBattle] of [['블록 봇 전투', undefined], ['허기 점검: 전투는 승리 처리', autoWin]] as const) {
  for (const stopLap of [4, 6]) {
    let exhausted = 0;
    let defeated = 0;
    let battles = 0;
    let tiles = 0;
    let hunger = 0;
    const byLap = Array.from({ length: 6 }, () => 0);
    for (let seed = 1; seed <= M; seed++) {
      const e = playExpedition(createExpedition({ factionId: 'hollow', seed, hunger: 20, condition: 80, deck }), { returnAfterLap: stopLap, playBattle });
      if (e.endReason === 'exhausted') exhausted++;
      if (e.outcome === 'defeated') defeated++;
      battles += e.battles.length;
      tiles += e.acquired.length;
      hunger += e.hunger;
      e.battlesByLap.forEach((n, i) => (byLap[i] = (byLap[i] ?? 0) + n));
    }
    console.log(`  [${label}] ${stopLap}바퀴 귀환 계획: 패배 ${defeated}/${M} (탈진 ${exhausted}) · 평균 전투 ${(battles / M).toFixed(1)}회 · 타일 ${(tiles / M).toFixed(1)}장 · 끝 허기 ${(hunger / M).toFixed(0)} · 바퀴별 전투 ${byLap.map((n) => (n / M).toFixed(1)).join('/')}`);
    // 회귀 가드: 기본 4바퀴 런은 허기로 쓰러지지 않아야 하고, 6바퀴 런은 허기 급상승으로 쓰러질 만해야 한다.
    // C.6: 강적 승률 목표가 60~85% 라 전투 패배로 6바퀴 전에 끝나는 런이 많아, 6바퀴 탈진 가드는 전투를 승리 처리한 런으로 본다
    if (stopLap === 4 && exhausted > 0) failures.push(`[${label}] 4바퀴 런에서 탈진 ${exhausted}회`);
    if (playBattle && stopLap === 6 && exhausted < M * 0.5) failures.push(`[${label}] 6바퀴 런 탈진 ${exhausted}/${M} < 50% (허기 급상승이 약하다)`);
  }
}

// ── 적 출현 풀 분포 (C.15, GDD 14-5): 바퀴·출처별 풀 구성과 속성 분포 (C.47: 약점 계통 → 적 속성) ──
if (want('expedition')) {
  const LIDS = [...ELEMENT_IDS];
  const WEAK_MIN = 0.06; // 가드: 속성 하나의 적 비율 하한 (균등이면 1/속성 수 = 12.5%)
  console.log('\n적 출현 풀 (가중치 기준 구성, 속성 분포는 풀 가중치 합산)');
  console.log('  등급   출처         바퀴  풀(종)  패턴 종류 비율                       속성 비율');
  for (const cls of ['normal', 'elite'] as const) {
    for (const source of ['wild', 'environment', 'combo'] as const) {
      if (cls === 'normal' && source === 'combo') continue;
      if (cls === 'elite' && source === 'environment') continue;
      for (const lap of [1, 2, 3, 4, 6]) {
        const pool = enemyPool(cls, lap, source);
        const total = pool.reduce((a, e) => a + e.weight, 0);
        const byKind: Record<string, number> = {};
        const byWeak: Record<string, number> = {};
        for (const e of pool) {
          const k = enemyPatternKind(e.enemy);
          byKind[k] = (byKind[k] ?? 0) + e.weight / total;
          byWeak[e.enemy.element] = (byWeak[e.enemy.element] ?? 0) + e.weight / total;
        }
        const kinds = Object.entries(byKind).map(([k, v]) => `${k} ${(v * 100).toFixed(0)}%`).join(' · ');
        const weak = LIDS.map((l) => `${(((byWeak[l] ?? 0)) * 100).toFixed(0)}%`).join('/');
        console.log(`  ${cls.padEnd(6)} ${source.padEnd(11)} ${String(lap).padStart(3)}  ${String(pool.length).padStart(4)}   ${kinds.padEnd(44)} ${weak}`);
        for (const l of LIDS) {
          if ((byWeak[l] ?? 0) < WEAK_MIN) failures.push(`적 풀(${cls} ${source} ${lap}바퀴): ${l} 속성 적 비율 ${(((byWeak[l] ?? 0)) * 100).toFixed(0)}% < ${WEAK_MIN * 100}%`);
        }
      }
    }
  }
  // 실제 원정에서 만난 적 (전투 승리 처리, 6바퀴까지): 속성·패턴 종류 분포
  // C.129 (GDD 75장): 혈·독·허(특수 속성) 적은 강적·보스·공허의 밤·★3 이상에서만 나온다 → 특수 속성은 '전체 비율 하한' 대신 그 규칙을 검사한다.
  //  ① ★1 원정(바퀴 변이 없음·있음 각 200회): 규칙 밖(★1~2 일반 적, 그 바퀴 변이가 부르지 않음) 혈·독·허 등장 = 0  ② ★1 강적 · ★1 공허의 밤 일반 · ★3 일반 에서는 나온다(하한 SPECIAL_MIN)
  //  일반 속성(특수 제외)은 예전처럼 각 WEAK_MIN 이상 (분포는 변이 없는 ★1 원정 기준)
  const SPECIAL_MIN = { elite: 0.12, voidNight: 0.1, difficulty3: 0.08 }; // 측정(C.129, 혈·독·허 합): ★1 강적 19% · ★1 공허의 밤 일반 19%(247마리) · ★3 일반 14%
  const isSpecial = (el: string) => SPECIAL_ELEMENT_IDS.includes(el);
  const seenWeak: Record<string, number> = {};
  const seenKind: Record<string, number> = {};
  let seen = 0;
  const kindOf = new Map(ENEMIES.map((e) => [e.id, enemyPatternKind(e)]));
  const weakOf = new Map(ENEMIES.map((e) => [e.id, e.element]));
  // 특수 속성 등장 집계: [만난 수, 그중 혈·독·허]
  type Tally = [number, number];
  const sp = { offRule: 0, offRuleIds: new Set<string>(), elite: [0, 0] as Tally, voidNight: [0, 0] as Tally, normal: [0, 0] as Tally, d3normal: [0, 0] as Tally, d3elite: [0, 0] as Tally };
  for (const [difficulty, tileVariants] of [[1, false], [1, true], [3, false]] as const) {
    for (let seed = 1; seed <= 200; seed++) {
      const e = playExpedition(createExpedition({ factionId: 'hollow', seed, hunger: 0, condition: 100, difficulty, tileVariants, deck: sanitizeDeck(referenceTileStock(), 'hollow') }), { returnAfterLap: 6, playBattle: autoWin });
      for (const b of e.battles) {
        const w = weakOf.get(b.enemyId)!;
        const special = isSpecial(w) ? 1 : 0;
        if (difficulty === 3) {
          if (b.enemyClass === 'normal') { sp.d3normal[0]++; sp.d3normal[1] += special; }
          if (b.enemyClass === 'elite') { sp.d3elite[0]++; sp.d3elite[1] += special; }
          continue;
        }
        if (!tileVariants) {
          seen++;
          seenWeak[w] = (seenWeak[w] ?? 0) + 1;
          const k = kindOf.get(b.enemyId)!;
          seenKind[k] = (seenKind[k] ?? 0) + 1;
        }
        if (b.enemyClass === 'elite') { sp.elite[0]++; sp.elite[1] += special; continue; }
        if (b.enemyClass !== 'normal') continue; // 보스는 보스 데이터 고정 적
        const mut = mutationMods(e.variantLog.mutations.find((m) => m.lap === b.lap)?.id);
        if ((mut.specialEnemyChance ?? 0) > 0) { sp.voidNight[0]++; sp.voidNight[1] += special; continue; }
        sp.normal[0]++; sp.normal[1] += special;
        if (special && mut.elementBias !== w) { sp.offRule++; sp.offRuleIds.add(b.enemyId); } // 피의 달은 혈 적을 일부러 부른다 (75장 판단)
      }
    }
  }
  const pct = (a: Tally) => (a[0] ? (a[1] / a[0]) * 100 : 0).toFixed(0);
  console.log(`  실제 원정 200회(★1, 6바퀴까지, 전투 승리 처리)에서 만난 적 ${seen}마리: 속성 ${LIDS.map((l) => `${(((seenWeak[l] ?? 0) / seen) * 100).toFixed(0)}%`).join('/')} · 종류 ${Object.entries(seenKind).map(([k, n]) => `${k} ${((n / seen) * 100).toFixed(0)}%`).join(' · ')}`);
  console.log(`  혈·독·허 적(GDD 75장): ★1 일반(공허의 밤 밖) ${pct(sp.normal)}%(규칙 밖 ${sp.offRule}마리) · ★1 강적 ${pct(sp.elite)}%(${sp.elite[0]}마리) · ★1 공허의 밤 일반 ${pct(sp.voidNight)}%(${sp.voidNight[0]}마리) · ★3 일반 ${pct(sp.d3normal)}%(${sp.d3normal[0]}마리) · ★3 강적 ${pct(sp.d3elite)}%`);
  for (const l of LIDS) {
    if (isSpecial(l)) continue;
    if ((seenWeak[l] ?? 0) / seen < WEAK_MIN) failures.push(`원정에서 만난 적: ${l} 속성 적 비율 ${(((seenWeak[l] ?? 0) / seen) * 100).toFixed(0)}% < ${WEAK_MIN * 100}%`);
  }
  // C.531 (GDD 6-7 v6.161, 사용자 2026-11-23 등장 제한 완화 — ★1~2 일반 칸 0 → 기본 0.1): 옛 가드 '규칙 밖 0마리' → '드물게'(0 초과 10% 이하). 전 0마리(1% = 피의 달 혈) → 후 289마리(5%)
  const offRate = sp.normal[0] ? sp.offRule / sp.normal[0] : 0;
  if (offRate <= 0 || offRate > 0.1) failures.push(`원정에서 만난 적: ★1 일반 칸의 혈·독·허무 적 ${sp.offRule}마리 = ${(offRate * 100).toFixed(1)}% (${[...sp.offRuleIds].join(', ')}) — 가드 0 초과 10% 이하 밖 (GDD 6-7 기본 0.1)`);
  const spMin = (label: string, a: Tally, min: number) => {
    if (!a[0] || a[1] / a[0] < min) failures.push(`원정에서 만난 적: ${label} 혈·독·허 비율 ${pct(a)}%(${a[0]}마리 중) < ${min * 100}% — GDD 75장 강적·★3·공허의 밤에서는 나와야 한다`);
  };
  spMin('★1 강적', sp.elite, SPECIAL_MIN.elite);
  spMin('★1 공허의 밤 일반', sp.voidNight, SPECIAL_MIN.voidNight);
  spMin('★3 일반', sp.d3normal, SPECIAL_MIN.difficulty3);
}

// ── 흡수·리스크(P3, C.6 조건): 흡수 가능 비율, 흡수 자동 플레이(계통 모으기) ──
console.log(`\n흡수 원정 (자동 플레이 ${M}회: 흡수 가능하면 흡수하고 같은 속성을 모음 / 비교: 항상 놓아줌) — 흡수 조건 없음(C.125 GDD 71장: 이기면 언제나)`);
const absorbStats: Record<string, { breakthrough: number; defeated: number; absorbableRate: number; endRisk: number }> = {};
// 섞음 봇 (GDD 23-2 "평범한 원정"): 흡수 화면마다 흡수와 놓아주기를 번갈아 한다
const mixedWanted = (e: ExpeditionState) => e.absorbRecords.filter((a) => a.absorbed).length <= e.absorbRecords.filter((a) => !a.absorbed).length;
const POLICY_NAME = { absorb: '흡수', mixed: '섞음', release: '놓아줌' } as const;
if (want('absorb')) for (const stopLap of [4, 6]) {
  for (const policy of ['absorb', 'mixed', 'release'] as const) {
    let absorbs = 0;
    let releases = 0;
    let bt = 0;
    let defeated = 0;
    let traits = 0;
    let risk = 0;
    let riskRuns = 0;
    let secs = 0;
    let battles = 0;
    let wins = 0;
    let absorbable = 0;
    let voids = 0;
    let food = 0;
    for (let seed = 1; seed <= M; seed++) {
      const e = playExpedition(createExpedition({ factionId: 'hollow', seed, hunger: 20, condition: 80, deck }), { returnAfterLap: stopLap, fullHp: true, absorb: policy === 'release' ? 'release' : 'absorb', ...(policy === 'mixed' ? { absorbWanted: mixedWanted } : {}) });
      absorbs += e.absorbRecords.filter((a) => a.absorbed).length;
      releases += e.absorbRecords.filter((a) => !a.absorbed).length;
      if (e.breakthrough) bt++;
      if (e.outcome === 'defeated') defeated++;
      traits += e.build.owned.length;
      // C.212 (GDD 134장 5): 1단계 몸은 체력 가득 봇도 3~4바퀴 전투에서 지기 시작해(바퀴당 적 공격 +30%) 끝 리스크는 그 바퀴까지 간 원정만 센다 (진 원정은 '4바퀴 끝'이 아님)
      if (e.outcome !== 'defeated') { risk += e.risk; riskRuns++; }
      food += e.foodLoot.length;
      for (const b of e.battles) {
        secs += b.durationSeconds;
        battles++;
        voids += b.voidUsed;
        if (b.won) wins++;
        if (b.absorbable) absorbable++;
      }
    }
    absorbStats[`${stopLap}-${policy}`] = { breakthrough: bt, defeated, absorbableRate: wins ? absorbable / wins : 0, endRisk: risk / Math.max(1, riskRuns) };
    console.log(
      `  ${stopLap}바퀴 ${POLICY_NAME[policy]}: 흡수 ${(absorbs / M).toFixed(1)}회 · 놓아줌 ${(releases / M).toFixed(1)}회 · 승리 중 흡수 가능 ${wins ? ((absorbable / wins) * 100).toFixed(0) : 0}% · 한계 돌파 ${bt}/${M} · 패배 ${defeated}/${M} · 끝 특성 ${(traits / M).toFixed(1)}개 · 끝 리스크 ${(risk / Math.max(1, riskRuns)).toFixed(0)} · 전투당 ${(secs / battles).toFixed(1)}초 · 공허 사용 ${(voids / battles).toFixed(2)}/전투 · 먹이 전리품 ${(food / M).toFixed(1)}개`,
    );
  }
}
// 회귀 가드(흡수 봇은 쉬지도 놓아주지도 않는 극단이다): 기본 4바퀴 흡수 플레이는 절반 이하만 돌파하고, 항상 놓아주면 돌파하지 않으며, 6바퀴 흡수 플레이는 돌파가 의미 있게 생겨야 한다
if (want('absorb')) {
// C.603 (마스터AT 12-01 '4바퀴 흡수 돌파는 새 전투 모델로 기준 갱신'): 50% → 60% — 전투 시작 블록 3개에 폭주 몫이 들어가 흡수 플레이 리스크가 빨리 참(38/60 → perVoidBlock 4.0 뒤 34/60)
if ((absorbStats['4-absorb']?.breakthrough ?? 0) > M * 0.6) failures.push(`4바퀴 흡수 플레이 돌파 ${absorbStats['4-absorb']?.breakthrough}/${M} > 60%`);
if ((absorbStats['6-absorb']?.breakthrough ?? 0) < M * 0.5) failures.push(`6바퀴 흡수 플레이 돌파 ${absorbStats['6-absorb']?.breakthrough}/${M} < 50% (리스크가 약하다)`);
if ((absorbStats['4-release']?.breakthrough ?? 0) > 0) failures.push('4바퀴에서 항상 놓아줘도 한계 돌파가 생긴다');
}
// GDD 23-2 리스크 목표 (C.52): 평범한 4바퀴(흡수·놓아주기 섞음)는 끝 40~60·돌파 10% 이하, 둥지 재우기·쓰다듬기는 한 번에 −20 안팎(−15~−25)
if (want('absorb')) {
  const m4 = absorbStats['4-mixed']!;
  // C.63 (마스터 결정): 끝 리스크 판정은 60판이면 잡음이 ±3 쯤이라 경계(40)에서 흔들린다 → 같은 봇을 시드 1~RISK_M 으로 더 돌린 평균으로 판정한다 (위 60판 줄은 참고)
  const RISK_M = 300;
  let riskSum = 0;
  let riskN = 0;
  for (let seed = 1; seed <= RISK_M; seed++) {
    const e = playExpedition(createExpedition({ factionId: 'hollow', seed, hunger: 20, condition: 80, deck }), { returnAfterLap: 4, fullHp: true, absorb: 'absorb', absorbWanted: mixedWanted });
    if (e.outcome === 'defeated') continue; // C.212: 진 원정은 '4바퀴 끝'이 아니다 (위 60판 줄과 같은 기준)
    riskSum += e.risk;
    riskN++;
  }
  m4.endRisk = riskSum / Math.max(1, riskN);
  console.log(`  리스크 판정 표본: 4바퀴 섞음 ${RISK_M}판(시드 1~${RISK_M}) 중 4바퀴를 마친 ${riskN}판 평균 끝 리스크 ${m4.endRisk.toFixed(1)}`);
  // C.63 (마스터 승인, GDD 28-1): 300판 판정에서 치명타 전(39.40)·후(39.4) 모두 40 바로 아래 — 목표 40~60(23-2, provisional)은 그대로 두고 회귀 가드 하한만 39
  // C.69 (B-1): 놓아주기 −6 → −5 로 41.3 이 되어 가드 하한을 목표대로 40 으로 되돌림
  const RISK_GUARD_MIN = 40;
  console.log(`  리스크 목표(23-2): 4바퀴 섞음 끝 ${m4.endRisk.toFixed(1)} (목표 40~60, 가드 하한 ${RISK_GUARD_MIN} — C.69) · 돌파 ${m4.breakthrough}/${M} (10% 이하) · 6바퀴 흡수 돌파 ${absorbStats['6-absorb']!.breakthrough}/${M} (50% 이상) · 둥지 재우기 ${BALANCE.provisional.risk.nestActions.sleep.risk} · 쓰다듬기 ${BALANCE.provisional.risk.nestActions.pet.risk}`);
  if (m4.endRisk < RISK_GUARD_MIN || m4.endRisk > 60) failures.push(`4바퀴 섞음 원정 끝 리스크 ${m4.endRisk.toFixed(1)} — 가드 ${RISK_GUARD_MIN}~60 (목표 40~60, GDD 23-2·28-1)`);
  if (m4.breakthrough > M * 0.1) failures.push(`4바퀴 섞음 원정 돌파 ${m4.breakthrough}/${M} > 10% (GDD 23-2 "무리해야 돌파")`);
  for (const a of ['sleep', 'pet'] as const) {
    const r = BALANCE.provisional.risk.nestActions[a].risk;
    // C.136 (GDD 84장 10번 "광기 수치 너무 잘 줄어드는듯"): 23-2 의 "한 번에 크게(−20)" → −10 안팎으로 기획 변경 (가드 목표값을 새 기획에 맞춤)
    if (r > -8 || r < -12) failures.push(`둥지 ${a} 리스크 ${r} — 목표 −10 안팎 (GDD 23-2 → 84장 10번)`);
  }
}
// ── 타일 변수 5종 (C.57, GDD 25-5): 4바퀴 섞음 봇으로 타일 변수 끔/켬 비교 (켬 = 드래프트 카드를 시너지 우선으로 골라 바로 놓음, 이벤트는 봇 선택, 바퀴 변이·시너지 발동) ──
// 가드(두 종족 합산 평균): 보상(먹이 개수·번 골드) 증가 +25% 이하, 켬 끝 리스크 40~60, 패배율 +5%p 이하. 종족별 값은 참고 출력
if (want('variants')) {
  const TVN = 1000;
  const tvStat = (fid: string, on: boolean) => {
    const dk = sanitizeDeck(referenceTileStock(), fid);
    let food = 0;
    let gold = 0;
    let def = 0;
    let risk = 0;
    let syn = 0;
    let ev = 0;
    let mut = 0;
    let dr = 0;
    for (let seed = 1; seed <= TVN; seed++) {
      const e = playExpedition(createExpedition({ factionId: fid, seed, hunger: 20, condition: 80, deck: dk, tileVariants: on }), { returnAfterLap: 4, fullHp: true, absorb: 'absorb', absorbWanted: mixedWanted });
      food += e.foodLoot.length;
      gold += e.goldLoot.filter((g) => g.amount > 0).reduce((x, g) => x + g.amount, 0);
      if (e.outcome === 'defeated') def++;
      risk += e.risk;
      syn += e.variantLog.synergies.length;
      ev += e.variantLog.events.length;
      mut += e.variantLog.mutations.length;
      dr += e.variantLog.drafts.length;
    }
    return { food: food / TVN, gold: gold / TVN, def: def / TVN, risk: risk / TVN, syn: syn / TVN, ev: ev / TVN, mut: mut / TVN, dr: dr / TVN };
  };
  console.log(`\n타일 변수 (GDD 25-5, 4바퀴 섞음 봇 ${TVN}회 × 종족, 끔 → 켬)`);
  const sumOff = { food: 0, gold: 0, def: 0, risk: 0 };
  const sumOn = { food: 0, gold: 0, def: 0, risk: 0 };
  for (const fid of (process.env.LAPS_FID ?? 'hollow,shinigami').split(',')) { // LAPS_FID=hollow 로 한 종족만 (조정할 때)
    const off = tvStat(fid, false);
    const on = tvStat(fid, true);
    for (const k of ['food', 'gold', 'def', 'risk'] as const) {
      sumOff[k] += off[k] / 2;
      sumOn[k] += on[k] / 2;
    }
    const pct = (a: number, b: number) => `${b >= a ? '+' : ''}${(((b - a) / a) * 100).toFixed(1)}%`;
    console.log(
      `  ${fid.padEnd(9)} 먹이 ${off.food.toFixed(2)} → ${on.food.toFixed(2)} (${pct(off.food, on.food)}) · 골드 ${off.gold.toFixed(1)} → ${on.gold.toFixed(1)} (${pct(off.gold, on.gold)}) · 패배 ${(off.def * 100).toFixed(1)} → ${(on.def * 100).toFixed(1)}% · 끝 리스크 ${off.risk.toFixed(1)} → ${on.risk.toFixed(1)} · 원정당 시너지 ${on.syn.toFixed(2)}·이벤트 ${on.ev.toFixed(2)}·변이 ${on.mut.toFixed(2)}·드래프트 ${on.dr.toFixed(2)}`,
    );
  }
  const fInc = sumOn.food / sumOff.food - 1;
  const gInc = sumOn.gold / sumOff.gold - 1;
  const dInc = sumOn.def - sumOff.def;
  console.log(`  합산 평균: 먹이 +${(fInc * 100).toFixed(1)}% · 골드 +${(gInc * 100).toFixed(1)}% (가드 +30% 이하) · 켬 끝 리스크 ${sumOn.risk.toFixed(1)} (40~60) · 패배율 ${dInc >= 0 ? '+' : ''}${(dInc * 100).toFixed(1)}%p (가드 +13%p 이하, C.220)`);
  // C.195 (GDD 121장 5): 이어하기 보상 배율로 뒤 바퀴 전투의 보상이 커져(4바퀴 ×1.75), 켬이 더하는 전투(2연전·이벤트)도 그만큼 더 쳐진다 — +25% → +30%
  const VAR_REWARD_MAX = 0.3;
  if (fInc > VAR_REWARD_MAX) failures.push(`타일 변수: 먹이 보상 +${(fInc * 100).toFixed(1)}% > +${VAR_REWARD_MAX * 100}% (GDD 25-5·121장 5)`);
  if (gInc > VAR_REWARD_MAX) failures.push(`타일 변수: 골드 보상 +${(gInc * 100).toFixed(1)}% > +${VAR_REWARD_MAX * 100}% (GDD 25-5·121장 5)`);
  if (sumOn.risk < 40 || sumOn.risk > 60) failures.push(`타일 변수: 4바퀴 섞음 끝 리스크 ${sumOn.risk.toFixed(1)} — 목표 40~60 (GDD 25-5)`);
  // C.177 (GDD 107장 8번 '가드 재조정'): 원정 체력 이어 가기로 전투가 늘어나는 만큼(켬 = 원정당 전투 약 +2.7) 이어 오는 손해가 쌓여 +5%p → +8%p
  // C.220 (GDD 126-1 수정 1 '흡수로는 특성을 얻지 않는다'): 흡수 후보에서 패시브·파츠가 빠져(블록만) 이어 오는 원정이 약해짐 — 켬/끔 차 +5.5 → +11.7%p (패시브를 되살리면 그대로 +5.5).
  //  진화체 밸런스는 2차(142장)라 가드 기준만 +8 → +13%p 로 옮긴다 (provisional)
  const VAR_DEFEAT_MAX = 0.13;
  if (dInc > VAR_DEFEAT_MAX) failures.push(`타일 변수: 패배율 +${(dInc * 100).toFixed(1)}%p > +${VAR_DEFEAT_MAX * 100}%p (GDD 25-5·107장 8번·126-1 수정 1)`);
  // 상점 (GDD 25-9, C.60 · C.591 GDD 5-3 v6.293 상점 먹이 = 눅눅한 건빵만): 원정 1판(4바퀴 섞음, 타일 변수 켬) 평균 골드로 살 수 있는 건빵 수 — 원정 전리품을 대체하지 못하게(옛 보통 먹이 2~5개와 같은 골드 구간)
  const SHX = BALANCE.shop;
  const basicPerRun = sumOn.gold / SHX.goldPrices['food-snack']!;
  // C.195 (GDD 121장 5): 4바퀴 원정은 이어하기 보상 배율 평균(×1.375)만큼 골드·전리품 먹이가 같이 는다 — 가드 범위도 같은 배율 (상점 먹이 ÷ 전리품 먹이 비는 그대로)
  const lapK = [1, 2, 3, 4].reduce((a, l) => a + lapRewardMult(l), 0) / 4;
  const [bLo, bHi] = SHX.snackFoodPerRunGuard.map((x) => Math.round(x * lapK * 100) / 100);
  console.log(`\n상점 (GDD 25-9): 원정 1판 평균 골드 ${sumOn.gold.toFixed(1)} → 상점 건빵(${SHX.goldPrices['food-snack']}골드) ${basicPerRun.toFixed(2)}개 (가드 ${bLo}~${bHi}) · 원정 전리품 먹이 ${sumOn.food.toFixed(2)}개`);
  if (basicPerRun < bLo! || basicPerRun > bHi!) failures.push(`상점: 판당 골드로 살 수 있는 건빵 ${basicPerRun.toFixed(2)}개 (가드 ${bLo}~${bHi} 밖, GDD 25-9)`);
}

// ── 보스 자유 원정 등장 (C.86, GDD 37장): 장 보스가 있는 사냥터마다 4바퀴 섞음 봇(타일 변수 켬, 1단계 새 몸·★1)으로 보스를 이기기 전/후 비교 ──
// 등장 굴림은 따로 난수라 같은 시드 = 보스 칸 전까지 같은 원정(짝 비교). 가드: 두 종족 합산 패배율 +5%p 이하
if (want('boss1')) {
  const FBN = 1000;
  const BF = BALANCE.provisional.boss;
  for (const g of GROUNDS) {
    const bosses = ['hollow', 'shinigami'].map((fid) => groundBossId(fid, g.id));
    if (bosses.every((b) => b === null)) continue;
    // 3·5단계 사냥터(2·3장 보스, C.84)는 그 보스를 스토리에서 이긴 몸만 만난다 — 아래 진화 봇 몸으로 따로 본다
    if (g.unlockTierIndex > 0) continue;
    let defOff = 0;
    let defOn = 0;
    let appeared = 0;
    let bossLost = 0;
    let goldOn = 0;
    let goldOff = 0;
    const runs = FBN * 2;
    ['hollow', 'shinigami'].forEach((fid, i) => {
      const dk = sanitizeDeck(referenceTileStock(), fid);
      const boss = bosses[i];
      for (let seed = 1; seed <= FBN; seed++) {
        const mk = (beaten: string[]) => createExpedition({ factionId: fid, seed, hunger: 20, condition: 80, deck: dk, tileVariants: true, groundId: g.id, bossesBeaten: beaten });
        const off = playExpedition(mk([]), { returnAfterLap: 4, absorb: 'absorb', absorbWanted: mixedWanted });
        const on = playExpedition(mk(boss ? [boss] : []), { returnAfterLap: 4, absorb: 'absorb', absorbWanted: mixedWanted });
        if (off.outcome === 'defeated') defOff++;
        if (on.outcome === 'defeated') defOn++;
        if (on.freeBoss?.appear) appeared++;
        if (on.freeBoss?.result && !on.freeBoss.result.won) bossLost++;
        goldOff += summarize(off).keptGold;
        goldOn += summarize(on).keptGold;
      }
    });
    const dInc = (defOn - defOff) / runs;
    console.log(`\n보스 자유 원정 등장 (GDD 37장, 사냥터 ${g.id} 보스 ${bosses.map((b) => b ?? '-').join('/')}, 4바퀴 섞음 봇 ${FBN}회 × 종족, ${BF.freeFromLap}바퀴째부터 ${Math.round(BF.freeChance * 100)}%)`);
    console.log(`  등장 ${appeared}/${runs}(${((appeared / runs) * 100).toFixed(1)}%) · 보스에게 짐 ${bossLost}/${appeared} · 패배율 ${((defOff / runs) * 100).toFixed(1)} → ${((defOn / runs) * 100).toFixed(1)}% (${dInc >= 0 ? '+' : ''}${(dInc * 100).toFixed(1)}%p, 가드 +8%p 이하) · 골드 ${(goldOff / runs).toFixed(1)} → ${(goldOn / runs).toFixed(1)}`);
    // C.177 (GDD 107장 8번): 보스는 4바퀴째 이어 온 체력으로 만난다 — +5%p → +8%p
    if (dInc > 0.08) failures.push(`보스 자유 원정(${g.id}): 패배율 +${(dInc * 100).toFixed(1)}%p > +8%p (GDD 37장 7번·107장 8번)`);
  }
}
// 흡수 가능 비율: C.125 (GDD 71장) 흡수 조건 삭제 — 이긴 전투는 늘 흡수 가능이어야 한다 (옛 가드 25~85% 대신)
if (want('absorb')) for (const lap of [4, 6]) {
  const ar = absorbStats[`${lap}-absorb`]?.absorbableRate ?? 0;
  if (ar < 1) failures.push(`${lap}바퀴 흡수 플레이: 승리 중 흡수 가능 비율 ${(ar * 100).toFixed(0)}% < 100% (GDD 71장: 이기면 언제나 흡수)`);
}

// ── 진화 (C.47, GDD 20-5): 걸음 수 진화. 흡수 봇이 4바퀴 원정을 반복하고, 둥지에 돌아올 때 걸음이 차 있으면 자동 진화한다 ──
// 목표(provisional, 마스터 레벨 디자인): 단계마다 약 1.5 / 2.5 / 3원정 (C.220 4단계 개편: 옛 4→5 4.5 삭제). 가드는 단계별 평균이 목표의 0.6~1.8배, 마지막 단계 도달 80% 이상(원정 MAX_RUNS 안)
const CAMPAIGNS = 30;
const MAX_RUNS = 40;
const STAGE_TARGET = [1.5, 2.5, 3];
const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
type CampaignStats = { stageRuns: number[][]; /** C.220: 그 단계에서 실패형 줄기(망한 진화체)가 아닌 봇만 — 가드용 */ stageRunsGuard: number[][]; finalRuns: number[]; formCounts: Record<number, Record<string, number>>; stepsPerRun: number[]; hidden: number; evolutions: number; finalDefeats: number[]; saves: SaveData[]; /** 그 단계(tierIndex)에 갓 닿은 순간의 세이브 사본 (사냥터 점검용) */ firstAt: Record<number, SaveData[]> };
/** 봇이 아란칼화 / 참백도 구상화를 깬 것으로 (C.220, GDD 126장 3 — 지금은 보스전 임시라 점검 봇은 결과만): 레스렉시온/만해 (특성 칸은 C.226 151장 2 부터 4단계 진화 때) */
function botAscend(save: SaveData): void {
  const e = save.evolution;
  if (e.ascended) return;
  e.ascended = true;
}
/** 첫 원정 튜토리얼 (C.120, GDD 67장): 새 세이브는 고정 길 1판(약한 적 1마리 → 튜토리얼 흡수 = 모든 능력치 +3)부터 */
function botTutorialRun(save: SaveData, seed: number): void {
  const e = playExpedition(createExpedition({ factionId: save.factionId, seed, runId: nextRunId(save), hunger: save.nest.hunger, condition: save.nest.condition, deck: [], risk: save.nest.risk, build: save.build, evolution: save.evolution, tutorial: true }), { returnAfterLap: 1, absorb: 'absorb' });
  recordExpedition(save, e, 0);
  // C.848 첫 진화 관문(1챕터 보스 클리어): 이 측정들은 자유 원정 진화 곡선이라 1챕터를 깬 몸으로 시작한다 — 관문·1챕터 클리어율은 scripts/c736-story-chain.ts 가 잰다
  const gate = CHAPTERS[BALANCE.provisional.evolution.firstGateChapter - 1];
  const boss = gate?.stages[gate.stages.length - 1];
  if (boss) save.adventure.cleared[boss.id] = (save.adventure.cleared[boss.id] ?? 0) | DIFF_BIT.normal;
}
/** 타일 뽑기 봇 (C.120, GDD 64장 2번): 타일이 열렸으면 골드가 되는 만큼 상점 [타일 뽑기]를 하고, 덱에 빈 칸이 있으면 넣는다. 뽑은 수를 돌려준다 */
const botDraws = { count: 0, goldByTier: [[], [], [], []] as number[][], battleGoldByTier: [[], [], [], []] as number[][] };
function botBuyTiles(save: SaveData, seed: number): number {
  if (!save.tiles.unlocked) return 0;
  const rng = createRng(seed >>> 0);
  const f = getFaction(save.factionId);
  let n = 0;
  for (;;) {
    const r = buyShopItem(save, f, 'tile-draw', 0, () => nextFloat(rng));
    if (!r.ok || !r.tile) break;
    n++;
    const dk = botDecks.get(save.tiles) ?? [];
    if (dk.length < BALANCE.provisional.expedition.deckSize + save.shared.deckSlots) botDecks.set(save.tiles, [...dk, r.tile]);
  }
  botDraws.count += n;
  return n;
}
function campaign(policy: { absorbWanted?: (seed: number) => (exp: ExpeditionState) => boolean; care?: 'good' | 'neglect'; stage?: number; factionId?: string } = {}): CampaignStats {
  const fid = policy.factionId ?? 'hollow';
  const out: CampaignStats = { stageRuns: [[], [], []], stageRunsGuard: [[], [], []], finalRuns: [], formCounts: { 2: {}, 3: {}, 4: {} }, stepsPerRun: [], hidden: 0, evolutions: 0, finalDefeats: [], saves: [], firstAt: {} };
  for (let seed = 1; seed <= CAMPAIGNS; seed++) {
    const save = newSaveData(fid, seed * 7919);
    botTutorialRun(save, seed * 1000);
    botDecks.set(save.tiles, botDeck(save.tiles, fid));
    let stageStart = 0;
    let defeats = 0;
    // 정책은 노리는 단계(stage, tierIndex)에서만 쓴다: 그 전에는 다 흡수해 특성을 모은다 (사람이 노리는 방식)
    const pick = policy.absorbWanted?.(seed);
    const wanted = pick ? (exp: ExpeditionState) => (policy.stage === undefined || exp.evolution.tierIndex === policy.stage ? pick(exp) : true) : undefined;
    for (let run = 1; run <= MAX_RUNS; run++) {
      // 둥지에서 쉬고 먹인다 (패배 쇠약 해소). 돌보지 않는 봇은 허기·컨디션을 그대로 둔다
      if (policy.care !== 'neglect') {
        save.nest.hunger = 20;
        save.nest.condition = 80;
        save.nest.weakened = false;
      }
      const e = playExpedition(
        createExpedition({
          factionId: fid, seed: seed * 1000 + run, runId: nextRunId(save), hunger: save.nest.hunger, condition: save.nest.condition,
          deck: botDeck(save.tiles, fid), risk: save.nest.risk, build: save.build, evolution: save.evolution, tilesLocked: !save.tiles.unlocked,
        }),
        { returnAfterLap: 4, minContinueHp: HUMAN_CONTINUE_HP, absorb: 'absorb', ...(wanted ? { absorbWanted: wanted } : {}) },
      );
      const goldBefore = save.shared.tradeCoins;
      if (save.evolution.tierIndex < MAX_TIER_INDEX) out.stepsPerRun.push(e.evolution.steps - save.evolution.steps); // 마지막 단계는 걸음을 세지 않는다
      if (save.evolution.tierIndex < MAX_TIER_INDEX && e.outcome === 'defeated') defeats++;
      const tier = save.evolution.tierIndex;
      const failLine = isFailLine(save.evolution);
      const r = recordExpedition(save, e, 0);
      botDraws.goldByTier[tier]!.push(save.shared.tradeCoins - goldBefore);
      botDraws.battleGoldByTier[tier]!.push(summarize(e).keptGold);
      botBuyTiles(save, seed * 7 + run);
      if (r?.ok) {
        out.evolutions++;
        out.stageRuns[tier]!.push(run - stageStart);
        if (!failLine) out.stageRunsGuard[tier]!.push(run - stageStart);
        stageStart = run;
        if (tier === MAX_TIER_INDEX - 1) {
          out.finalRuns.push(run);
          out.finalDefeats.push(defeats);
          // C.220 (GDD 126장 3): 마지막 단계에 닿으면 봇은 아란칼화/참백도 구상화를 깬 것으로 — 옛 5단계 몸처럼 레스렉시온/만해·특성 칸 +1 로 뒤 구간(등급전·탑·해방)을 잰다
          botAscend(save);
        }
        out.formCounts[r.form.tier]![r.form.id] = (out.formCounts[r.form.tier]![r.form.id] ?? 0) + 1;
        if (r.form.hidden) out.hidden++;
        (out.firstAt[save.evolution.tierIndex] ??= []).push(structuredClone(save));
      }
    }
    out.saves.push(save);
  }
  return out;
}
const stageNames = ['1→2', '2→3', '3→4'];
let campaignSaves: SaveData[] = [];
let campaignFirstAt: Record<number, SaveData[]> = {};
/** C.220 (GDD 126장 4): 가드에 쓰는 그 단계 몸 — 1~3단계는 실패형 줄기(망한 진화체)를 뺀다(옛 구조에선 4단계부터라 1~3단계 가드에 없던 갈래). 4단계는 옛 구조처럼 전부 */
/** 그 단계에 닿은 봇 수 (실패형 줄기 포함 — 도달 가드용) */
function reachedAt(tier: number): number {
  return (campaignFirstAt[tier] ?? []).length;
}
/** 도달 가드: 1단계(새 몸)는 그 몸 수, 그 밖에는 그 단계에 닿은 봇 수 */
function reachedOr(tier: number, bodies: readonly SaveData[]): number {
  return tier === 0 ? bodies.length : reachedAt(tier);
}
function guardBodies(tier: number): SaveData[] {
  const all = campaignFirstAt[tier] ?? [];
  return tier < MAX_TIER_INDEX ? all.filter((b) => !isFailLine(b.evolution)) : all;
}
let campaignFinalRuns: number[] = [];
let campaignFinalDefeats: number[] = [];
if (needCampaign) {
  const st = campaign();
  campaignSaves = st.saves;
  campaignFirstAt = st.firstAt;
  campaignFinalRuns = st.finalRuns;
  campaignFinalDefeats = st.finalDefeats;
  console.log(`\n진화 (흡수 봇 ${CAMPAIGNS}명 × 4바퀴 원정 최대 ${MAX_RUNS}회, 귀환 때 자동 진화) — 필요 걸음 ${BALANCE.provisional.evolution.stepsNeeded.join('/')}칸 (숨김)`);
  console.log(`  원정 1회 평균 ${avg(st.stepsPerRun).toFixed(1)}칸 (최소 ${Math.min(...st.stepsPerRun)} · 최대 ${Math.max(...st.stepsPerRun)})`);
  // C.120 (GDD 64·67장): 첫 원정 튜토리얼 1판 → 타일 0장 시작 → 첫 진화 3장 → 상점 타일 뽑기(골드가 되는 만큼)
  const TDp = BALANCE.provisional.tileDraw.price;
  const tutOk = st.saves.filter((x) => (x.runLog.tutorialRewards ?? []).length === 1 && x.runLog.runs[0]?.tutorial === true && x.runLog.absorbs.length > 0).length;
  const goldLine = (by: number[][]) => by.map((g, i) => (g.length ? `${i + 1}단계 ${avg(g).toFixed(0)}` : '')).filter(Boolean).join(' · ');
  console.log(`  첫 원정 튜토리얼 통과 ${tutOk}/${st.saves.length} · 타일 뽑기 ${botDraws.count}회(가격 ${TDp})`);
  console.log(`  원정 1회(4바퀴) 골드 = 전투 ${goldLine(botDraws.battleGoldByTier)} / 먹이 넘침 포함 ${goldLine(botDraws.goldByTier)} → 2단계 전투 골드로 뽑기 1회 = 원정 ${(TDp / Math.max(1, avg(botDraws.battleGoldByTier[1]!))).toFixed(1)}회`);
  if (tutOk !== st.saves.length) failures.push(`첫 원정 튜토리얼: 통과 ${tutOk}/${st.saves.length}`);
  const unlockedAll = st.saves.filter((x) => x.evolution.tierIndex >= 1).every((x) => x.tiles.unlocked && (x.tiles.collection['prey-nest-a'] ?? 0) >= 1);
  if (!unlockedAll) failures.push('첫 진화 시작 타일: 진화한 세이브 중 타일이 안 열린 세이브가 있다');
  console.log('  단계(진화)   도달 인원  평균 원정  목표   최소  최대   (그 단계 시작부터 센 원정 수)');
  st.stageRuns.forEach((rs, i) => {
    // C.220 (GDD 126장 4): 망한 진화체(3단계 실패형 줄기)는 일부러 약한 갈래 — 옛 구조에선 4단계부터라 1~3단계 가드에 없었다. 가드는 그 단계가 실패형 줄기가 아닌 봇만(전체는 참고 출력)
    const gs = st.stageRunsGuard[i] ?? rs;
    console.log(`  ${stageNames[i]}단계      ${String(rs.length).padStart(2)}/${CAMPAIGNS}     ${avg(rs).toFixed(1).padStart(5)}   ${String(STAGE_TARGET[i]).padStart(4)}   ${String(rs.length ? Math.min(...rs) : '-').padStart(3)}   ${String(rs.length ? Math.max(...rs) : '-').padStart(3)}   (실패형 줄기 빼면 ${gs.length}명 ${avg(gs).toFixed(1)})`);
    const m = avg(gs);
    if (rs.length < CAMPAIGNS * 0.8) failures.push(`진화: ${stageNames[i]}단계 도달 ${rs.length}/${CAMPAIGNS} < 80% (원정 ${MAX_RUNS}회 안)`);
    else if (m < STAGE_TARGET[i]! * 0.6 || m > STAGE_TARGET[i]! * 1.8) failures.push(`진화: ${stageNames[i]}단계 평균 ${m.toFixed(1)}원정 (실패형 줄기 제외, 목표 ${STAGE_TARGET[i]}의 0.6~1.8배 밖)`);
  });
  console.log(`  ${TIER_COUNT}단계 도달 ${st.finalRuns.length}/${CAMPAIGNS} · 평균 ${avg(st.finalRuns).toFixed(1)}번째 원정 · 히든 ${st.hidden}/${st.evolutions}회`);
  { // C.798 (GDD 8-7): 진화체 메인 블록 = 1번 칸 잠금 — 진화 판정이 가진 블록 전부라도 그 고유 블록을 안 가진 채 진화하면 1개 지급(참고 지표, 가드 없음)
    const recs = st.saves.flatMap((sv) => sv.runLog.tiers.evolutions).filter((r) => r.formMain);
    const granted = recs.filter((r) => r.formMain!.granted).length;
    console.log(`  메인 블록 잠금 ${recs.length}회 중 지급 ${granted}회(${recs.length ? Math.round((granted / recs.length) * 100) : 0}%) — 나머지는 가진 블록을 1번 칸으로`);
  }
  console.log(`  진화체 분포 (총 진화 ${st.evolutions}회)`);
  for (const tier of [2, 3, 4]) {
    const counts = st.formCounts[tier]!;
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    const top = sorted.map(([id, n]) => `${formName(FORM_TABLE.find((f) => f.id === id)!, 'hollow')} ${n}`).slice(0, 8).join(' · ');
    console.log(`    ${tier}단계 ${sorted.length}/${formsOfTier(tier).length}종: ${top}`);
  }
}

// ── 보스 자유 원정 등장 — 2·3장 사냥터 (C.84 측정, C.94 정식 가드, GDD 37장 7번·41장 2번 ④): 그 장 보스를 스토리에서 이긴 몸 = 보스 화의 권장 단계에 갓 닿은 진화 봇 몸, 그 화의 ★.
// 1단계 새 몸은 이 보스를 만날 수 없다(스토리 보스가 4·5단계 권장). 같은 시드로 보스 처치 전/후 짝 비교, 가드 패배율 +5%p 이하 ──
if (want('boss23')) {
  const K = 30;
  const BF = BALANCE.provisional.boss;
  for (const g of GROUNDS.filter((x) => x.unlockTierIndex > 0)) {
    const boss = groundBossId('hollow', g.id);
    if (!boss) continue;
    // 측정 몸·★ = 보스 ★ (옛 스토리 보스 화의 권장 단계·★ 와 같은 값 — C.734 옛 스토리 데이터 삭제로 보스 테이블 difficulty 에서)
    const star = getBoss(boss).difficulty;
    const tier = star - 1;
    const bodies = guardBodies(tier);
    let defOff = 0;
    let defOn = 0;
    let appeared = 0;
    let bossLost = 0;
    let runs = 0;
    bodies.forEach((body, bi) => {
      for (let k = 1; k <= K; k++) {
        const seed = 90000 + bi * 101 + k;
        const mk = (beaten: string[]) => createExpedition({
          factionId: 'hollow', seed, hunger: 20, condition: 80, deck: botDeck(body.tiles, 'hollow'),
          build: body.build, evolution: body.evolution, tileVariants: true, groundId: g.id, difficulty: star, bossesBeaten: beaten,
        });
        const off = playExpedition(mk([]), { returnAfterLap: 4, absorb: 'absorb', absorbWanted: mixedWanted });
        const on = playExpedition(mk([boss]), { returnAfterLap: 4, absorb: 'absorb', absorbWanted: mixedWanted });
        runs++;
        if (off.outcome === 'defeated') defOff++;
        if (on.outcome === 'defeated') defOn++;
        if (on.freeBoss?.appear) appeared++;
        if (on.freeBoss?.result && !on.freeBoss.result.won) bossLost++;
      }
    });
    const dInc = runs ? (defOn - defOff) / runs : 0;
    console.log(`\n보스 자유 원정 등장 (GDD 37장, 사냥터 ${g.id} 보스 ${boss}, ${tier + 1}단계에 갓 닿은 몸 ${bodies.length}명 × ${K}판 ★${star}, ${BF.freeFromLap}바퀴째부터 ${Math.round(BF.freeChance * 100)}%)`);
    console.log(`  등장 ${appeared}/${runs}(${((appeared / Math.max(1, runs)) * 100).toFixed(1)}%) · 보스에게 짐 ${bossLost}/${appeared} · 패배율 ${((defOff / Math.max(1, runs)) * 100).toFixed(1)} → ${((defOn / Math.max(1, runs)) * 100).toFixed(1)}% (${dInc >= 0 ? '+' : ''}${(dInc * 100).toFixed(1)}%p, 가드 +8%p 이하)`);
    if (reachedOr(tier, bodies) < CAMPAIGNS * 0.8) failures.push(`보스 자유 원정(${g.id}): ${tier + 1}단계 몸 ${bodies.length}/${CAMPAIGNS}`);
    // C.177 (GDD 107장 8번): 보스는 4바퀴째 이어 온 체력으로 만난다 — +5%p → +8%p
    if (dInc > 0.08) failAt(tier, `보스 자유 원정(${g.id}): 패배율 +${(dInc * 100).toFixed(1)}%p > +8%p (GDD 37장 7번·107장 8번)`);
  }
}

// ── 환생 (C.56, GDD 22-7): 위 진화 봇 중 5단계에 닿은 세이브(원정 MAX_RUNS 회를 마친 몸)가 환생(장착 첫 특성 계승)하고 같은 방식으로 다시 5단계까지.
// 계승 효과 = 노력치 10% 누적 + 특성 1개. 진화 타이밍은 걸음 수라 원정 수는 패배(걸음이 덜 쌓임)로만 달라진다 — 그 차이와 패배 수를 본다. 가드는 없음(보고용)
if (want('rebirth')) {
  const ready = campaignSaves.filter((s) => s.evolution.tierIndex >= MAX_TIER_INDEX).map((s) => structuredClone(s));
  type LifeStat = { runs: number[]; defeats: number[]; carry: number[]; cap: number[]; reborn: number };
  const lives: LifeStat[] = [];
  // 첫 생: 위 캠페인의 5단계 도달 원정 수·패배 수 (같은 봇·같은 정책)
  ready.forEach((save, i) => {
    for (let life = 1; life <= 3; life++) {
      const st = (lives[life] ??= { runs: [], defeats: [], carry: [], cap: [], reborn: 0 });
      Object.assign(save.nest, { dead: false, collapsed: false }); // 이 봇은 돌봄(빈사·사망)을 안 본다 — 사망하면 환생이 막히므로(GDD 3-6) 치료한 몸으로
      if (!performRebirth(save, 0).ok) break;
      st.carry.push(Object.values(save.evolution.carry ?? {}).reduce((a, b) => a + b, 0));
      st.cap.push(save.evolution.evCapBonus ?? 0);
      let defeats = 0;
      for (let run = 1; run <= MAX_RUNS; run++) {
        save.nest.hunger = 20;
        save.nest.condition = 80;
        save.nest.weakened = false;
        const e = playExpedition(
          createExpedition({
            factionId: 'hollow', seed: (i + 1) * 100003 + life * 1009 + run, runId: nextRunId(save), hunger: save.nest.hunger, condition: save.nest.condition,
            deck: botDeck(save.tiles, 'hollow'), risk: save.nest.risk, build: save.build, evolution: save.evolution,
          }),
          { returnAfterLap: 4, minContinueHp: HUMAN_CONTINUE_HP, absorb: 'absorb' },
        );
        if (e.outcome === 'defeated') defeats++;
        const r = recordExpedition(save, e, 0);
        if (r?.ok && (r.form.id === 'h4:awakened' || r.form.id === 'h4:void')) st.reborn++;
        if (save.evolution.tierIndex >= MAX_TIER_INDEX) {
          botAscend(save);
          st.runs.push(run);
          st.defeats.push(defeats);
          break;
        }
      }
      if (save.evolution.tierIndex < MAX_TIER_INDEX) break;
      // 다음 환생 전 5단계에서 노력치를 채운다 (첫 생 세이브처럼 원정을 더 다닌 몸): 남은 원정만큼 더 다닌다
      for (let run = 1; run <= 6; run++) {
        const e = playExpedition(
          createExpedition({
            factionId: 'hollow', seed: (i + 1) * 7777 + life * 31 + run, runId: nextRunId(save), hunger: 20, condition: 80,
            deck: botDeck(save.tiles, 'hollow'), risk: save.nest.risk, build: save.build, evolution: save.evolution,
          }),
          { returnAfterLap: 4, minContinueHp: HUMAN_CONTINUE_HP, absorb: 'absorb' },
        );
        recordExpedition(save, e, 0);
      }
    }
  });
  const first = campaignFinalRuns;
  const firstDefeats = campaignFinalDefeats;
  console.log(`\n환생 (5단계 세이브 ${ready.length}개가 환생 → 다시 5단계까지, 같은 흡수 봇·4바퀴) — 계승: 노력치 ${BALANCE.provisional.rebirth.evCarryRate * 100}% 누적 + 흡수 블록·속성 강화 전부 · 노력치 상한 = 이번 생 노력치 비례(1회 최대 +${BALANCE.provisional.rebirth.evCapPerRebirth})`);
  console.log(`  첫 생      5단계 평균 ${avg(first).toFixed(2)}번째 원정 · 그때까지 패배 평균 ${avg(firstDefeats).toFixed(2)}회`);
  for (const life of [1, 2, 3]) {
    const st = lives[life];
    if (!st) continue;
    console.log(`  환생 ${life}회 후 5단계 ${st.runs.length}/${ready.length} · 평균 ${avg(st.runs).toFixed(2)}번째 원정 (첫 생 대비 ${(avg(st.runs) - avg(first)).toFixed(2)}) · 패배 평균 ${avg(st.defeats).toFixed(2)}회 · 계승 노력치 합 평균 ${avg(st.carry).toFixed(1)} · 오른 노력치 상한 누적 평균 +${avg(st.cap).toFixed(0)} · 환생 히든 ${st.reborn}`);
  }
}

// ── 정책 봇 (C.47): 한 속성만 / 마주 보는 두 원소만 / 노멀만 흡수, 돌보지 않음, 놓아주기 위주. 히든 도달률을 본다 ──
if (want('policy')) {
  type Policy = { name: string; wanted?: (seed: number) => (exp: ExpeditionState) => boolean; care?: 'good' | 'neglect'; stage?: number; expect?: string };
  const only = (els: string[]) => () => (exp: ExpeditionState) => els.includes(exp.absorbOffer!.element);
  const policies: Policy[] = [
    { name: '물·흙만 흡수', wanted: only(['water', 'earth']), stage: 2, expect: 'h4:fusion:water+earth' },
    { name: '불·뇌만 흡수', wanted: only(['fire', 'thunder']), stage: 2, expect: 'h4:fusion:fire+thunder' },
    // C.220 (GDD 126장): 혈은 4단계 일반(물리 하나) · 노멀 순수형 삭제 · 망한 진화체(3단계) · 절제형은 4단계
    { name: '혈+불만 흡수', wanted: only(['blood', 'fire']), stage: 2, expect: 't4:blood:physical' },
    { name: '물·흙 섞어 흡수', wanted: only(['water', 'earth']), stage: 1, expect: 'h3:passage' },
    { name: '돌보지 않음', care: 'neglect', expect: 'h3:fail' },
    { name: '대부분 놓아줌', wanted: (seed) => (exp) => (exp.absorbRecords.length * 7 + seed) % 4 === 0, stage: 2, expect: 'h4:restraint' },
  ];
  console.log(`\n정책 봇 진화 (봇 ${CAMPAIGNS}명 × 4바퀴 원정 최대 ${MAX_RUNS}회, 정책은 노리는 단계에서만) — 히든 도달 (그 정책이 노리는 히든 / 전체 히든)`);
  for (const pol of policies) {
    const st = campaign({ absorbWanted: pol.wanted, care: pol.care, stage: pol.stage });
    const all = Object.values(st.formCounts).flatMap((c) => Object.entries(c));
    const target = all.filter(([id]) => id === pol.expect).reduce((a, [, n]) => a + n, 0);
    const hiddenTop = all.filter(([id]) => FORM_TABLE.find((f) => f.id === id)?.hidden).sort((a, b) => b[1] - a[1]).map(([id, n]) => `${formName(FORM_TABLE.find((f) => f.id === id)!, 'hollow')} ${n}`).join(' · ');
    console.log(`  ${pol.name.padEnd(10)} 노림 ${pol.expect} ${target}/${CAMPAIGNS} · 히든 ${st.hidden}/${st.evolutions} · 5단계 ${st.finalRuns.length}/${CAMPAIGNS} — ${hiddenTop || '히든 없음'}`);
  }
}

// ── 진화 트리 점검 (GDD 20-5): 모든 진화체(일반 35 + 히든 12)가 무작위 상태에서 실제로 뽑히는가, 단계별 히든 비율 ──
if (want('tree')) {
  const EVC = BALANCE.provisional.evolution;
  const t0 = Date.now();
  const rep = analyzeTree(FORM_TABLE, 'hollow', EVC.analysis.samples, EVC.analysis.seed);
  const normalCount = FORM_TABLE.filter((f) => !f.hidden && !f.retired).length; // C.516 (GDD 8-5 v6.154): 판정에서 빠진 바시오·허곡(t4:kyo:mixed)은 세지 않는다
  const hiddenCount = FORM_TABLE.filter((f) => f.hidden).length;
  console.log(`\n진화 트리 점검 (일반 ${normalCount}+1단계 + 히든 ${hiddenCount}, 단계당 무작위 상태 ${EVC.analysis.samples}개, ${((Date.now() - t0) / 1000).toFixed(1)}초)`);
  for (const [tier, r] of Object.entries(rep.hiddenRate)) console.log(`  ${tier}단계: 히든 ${((r.hidden / r.samples) * 100).toFixed(1)}%`);
  console.log(`  한 번도 안 뽑힌 진화체: ${rep.unreachable.length ? rep.unreachable.join(', ') : '없음'}`);
  if (rep.unreachable.length > 0) failures.push(`진화 트리: 뽑히지 않는 진화체 ${rep.unreachable.join(', ')}`);
  // 기획(GDD 126장, C.220 → 8-5 v6.154 C.516): 일반 = 2단계 1 + 3단계 5 + 4단계 17 = 23(+1단계), 히든 = 3단계 2 + 4단계 10 = 12 (옛 4단계 18 — 허는 적 전용이 되며 삭제)
  if (normalCount !== 23 || hiddenCount !== 12) failures.push(`진화 트리: 일반 진화체 ${normalCount}·히든 ${hiddenCount} (기획 23(+1단계) + 12)`);
}

// ── 권장 단계 등가 점검 (C.75, GDD 32-1 2번): n단계 몸(그 단계 기본 진화체, 노력치 0, skill 1개 빌드)이 ★n 적 풀과 1:1 로 싸우면 1단계 몸 ★1 과 같은 길이·승률이어야 한다 ──
// (내 능력치는 절대값이지만 적 기준 능력치·체력·공격이 ★ 를 따라 같이 오르므로 "권장 단계 = 일반 약 45초·강적 약 90초" 가 단계마다 유지된다.) 가드: 일반 처치 시간이 2~4단계 평균의 0.8~1.30배 (×1.30: C.134 해방 후 1단계 여유, 마스터M), 강적 승률이 평균 ±15%p 안 (★1 은 입문 보정으로 더 쉬움, C.76)
if (want('equiv')) {
  const NM = 40;
  const forms = [null, 't2:base', 't3:normal', 't4:normal:mixed']; // C.220: 4단계
  console.log(`\n권장 단계 등가 (사람형 봇, n단계 기본 몸 + skill 1개 vs ★n 적 풀, 종류마다 ${NM}판) — 체력 배율 (k−1)×${BALANCE.provisional.difficulty.hpGrowth}, 공격 배율 (k−1)×${BALANCE.provisional.difficulty.attackGrowth}`);
  const rows: { nSecs: number; eWin: number; eSecs: number }[] = [];
  for (let tier = 0; tier < MAX_DIFFICULTY; tier++) {
    const star = tier + 1;
    const evo = { ...newEvolution(), tierIndex: tier, formId: forms[tier] ?? null, formHistory: forms.slice(1, tier + 1) as string[] };
    const stat = (cls: 'normal' | 'elite') => {
      let g = 0, w = 0, secs = 0;
      for (const base of POOL_ENEMIES.filter((e) => e.class === cls)) {
        for (let seed = 1; seed <= NM; seed++) {
          const params = { ...buildOf(['t-thunder-c']) } as Partial<CombatParams>;
          applyEvolutionToParams(params, evo, BALANCE_FACTION);
          applyDifficultyToParams(params, star);
          const end = playCombatHuman(createCombat(seed * 31 + star, { enemy: enemyAtDifficulty(base, star), params }));
          g++;
          if (end.status === 'won') { w++; secs += elapsedSeconds(end); }
        }
      }
      return { win: g ? w / g : 0, secs: w ? secs / w : 0 };
    };
    const n = stat('normal');
    const e = stat('elite');
    rows.push({ nSecs: n.secs, eWin: e.win, eSecs: e.secs });
    const st = currentStats(evo, BALANCE_FACTION);
    console.log(`  ${tier + 1}단계 몸 (체력 ${st.hp}·힘 ${st.atk}·공격속도 ${st.aspd}·블록속도 ${st.bspd}, 최대 체력 ${Math.round(CX.playerMaxHp * st.hp / worldRefStat())}) vs ★${star}: 일반 ${(n.win * 100).toFixed(0)}% ${n.secs.toFixed(1)}초 · 강적 ${(e.win * 100).toFixed(0)}% ${e.secs.toFixed(1)}초`);
  }
  // C.76: ★1 강적은 입문 보정(eliteEase)으로 쉬우므로 기준은 2~5단계의 평균. 1단계 줄은 참고(강적 승률이 2단계보다 높아야 한다)
  const rest = rows.slice(1);
  const b = { nSecs: rest.reduce((a, r) => a + r.nSecs, 0) / rest.length, eWin: rest.reduce((a, r) => a + r.eWin, 0) / rest.length };
  rows.forEach((r, i) => {
    if (r.nSecs < b.nSecs * 0.8 || r.nSecs > b.nSecs * 1.3) failAt(i, `권장 단계 등가: ${i + 1}단계 몸 ★${i + 1} 일반 ${r.nSecs.toFixed(1)}초 가 2~4단계 평균 ${b.nSecs.toFixed(1)}초 의 0.8~1.30배 밖`);
    if (i === 0) { if (r.eWin < rows[1]!.eWin) failures.push(`권장 단계 등가: 1단계 몸 ★1 강적 승률 ${(r.eWin * 100).toFixed(0)}% < 2단계 ${(rows[1]!.eWin * 100).toFixed(0)}% (입문 보정이 안 먹었다)`); }
    else if (Math.abs(r.eWin - b.eWin) > 0.15) failAt(i, `권장 단계 등가: ${i + 1}단계 몸 ★${i + 1} 강적 승률 ${(r.eWin * 100).toFixed(0)}% 가 2~4단계 평균 ${(b.eWin * 100).toFixed(0)}% 와 15%p 넘게 다르다`);
  });
}

// ── 진화체 특성 (C.89, GDD 39장 7번): 4·5단계 진화체마다(노력치 0, 성향 = 종족값 최고, skill 1개) 권장 ★ 적 풀과 1:1 — 특성(속성·전용) 켬/끔 ──
// 가드: 특성이 올려 주는 강적 승률(켬 − 끔)이 같은 단계 평균 ±10%p 안, 특성 끔 대비 일반 처치 시간 −15% 이내(너무 쉬워지지 않게). 5단계 히든(속성 잇기)은 4단계 노멀을 이어받은 몸.
// 기획서(39장 7번)는 "강적 승률 차 ±10%p" — 특성 끔 상태에서 이미 진화체 종족값·속성 상성 차로 37~88%(실패형 0%) 벌어져 있어 특성 몫(켬 − 끔)만 가드하고 절대 승률은 참고 출력 (C.89 판단)
if (want('abilities')) {
  const NA = 32;
  // C.220 (4단계 개편): 옛 4단계(속성) → 3단계, 옛 5단계(속성 혼합 + 행동 히든) → 4단계 (혈·독·허는 그 속성 하나뿐인 타입)
  // C.516 (GDD 8-5 v6.154): 허무(적 전용)는 4단계 일반 진화체가 없다 — 플레이어 속성만
  const t4 = [...PLAYER_ELEMENT_IDS.map((el) => FORM_TABLE.find((f) => f.id === `t4:${el}:mixed`) ?? FORM_TABLE.find((f) => f.tier === 4 && !f.hidden && f.label.elements[0] === el)!).map((f) => f.id), 'h4:frenzy', 'h4:restraint', 'h4:hunter', 'h4:awakened'];
  const groups: [number, string[]][] = [[2, formsOfTier(3).filter((f) => !f.hidden).map((f) => f.id)], [3, t4]];
  console.log(`\n진화체 특성 (GDD 39장 7번, 사람형 봇, 진화체 몸 + skill 1개 vs 권장 ★ 적 풀, 종류마다 ${NA}판) — 특성 몫(켬 − 끔) 강적 승률 단계 평균 ±10%p · 일반 처치 시간 −15% 이내`);
  for (const [tier, ids] of groups) {
    const star = recommendedDifficulty(tier);
    const rows = ids.map((id) => {
      const form = FORM_TABLE.find((f) => f.id === id)!;
      const prev = form.tier === 4 && FORM_TABLE.some((f) => f.id === `t3:${form.label.elements[0]}`) ? `t3:${form.label.elements[0]}` : 't3:normal';
      const evo = { ...newEvolution(), tierIndex: tier, formId: id, formHistory: ['t2:base', ...(tier === 3 ? [prev] : []), id], ability: abilityFor(zeroStats(), form) };
      const stat = (cls: 'normal' | 'elite', on: boolean) => {
        let g = 0, w = 0, secs = 0;
        const times: (number | null)[] = []; // C.590 판별 처치 초(진 판 null) — 원소별 같은 판 쌍·p90
        const durations: number[] = []; // C.590 판마다 걸린 초(진 판 포함) — 시간당 클리어(GDD 8-7 v6.285)
        for (const base of POOL_ENEMIES.filter((e) => e.class === cls)) {
          for (let seed = 1; seed <= NA; seed++) {
            const params = { ...buildOf(['t-thunder-c']) } as Partial<CombatParams>;
            applyEvolutionToParams(params, evo, BALANCE_FACTION);
            if (!on) {
              params.critChance = (params.critChance ?? CX.critChance) - abilityEffectsOf(formAbilitiesOf(form, evo.ev, evo.ability)).critChance;
              params.abilityEffects = {};
            }
            applyDifficultyToParams(params, star);
            const end = playCombatHuman(createCombat(seed * 37 + star, { enemy: enemyAtDifficulty(base, star), params }));
            g++;
            if (end.status === 'won') { w++; secs += elapsedSeconds(end); times.push(elapsedSeconds(end)); } else times.push(null);
            durations.push(elapsedSeconds(end));
          }
        }
        return { win: g ? w / g : 0, secs: w ? secs / w : 0, times, durations };
      };
      return { id, on: { n: stat('normal', true), e: stat('elite', true) }, off: { n: stat('normal', false), e: stat('elite', false) } };
    });
    // 원소별 비교 (C.584 흙 속성 강화): 흙 vs 물·불·뇌 (켬) · C.590 처치 시간 범위(평균·p90 +0~15%, 같은 판 쌍 참고) 가드
    {
      const rOf = (el: string) => rows.filter((r) => r.id === `t${tier + 1}:${el}` || r.id === `t${tier + 1}:${el}:mixed`);
      const tOf = (el: string, k: 'e' | 'n') => rOf(el).map((r) => r.on[k].times);
      const dOf = (el: string, k: 'e' | 'n') => rOf(el).map((r) => r.on[k].durations);
      if (tier === 2) for (const [k, name] of [['e', '강적'], ['n', '일반']] as const) {
        const c = compareTimes(tOf('earth', k), ['water', 'fire', 'thunder'].flatMap((el) => tOf(el, k)), { target: dOf('earth', k), others: ['water', 'fire', 'thunder'].flatMap((el) => dOf(el, k)) });
        console.log(`  3단계 ${name} 처치 시간(흙 ÷ 물·불·뇌, C.590): ${timeCmpLine(c)}`);
        const iss = timeBandIssues(`원소별 처치 시간 3단계 ${name}`, c);
        for (const f of iss.failures) failures.push(f);
        for (const w of iss.warnings) console.log(`  △ 경고: ${w}`);
      }
      const of = (el: string) => rows.find((r) => r.id === `t${tier + 1}:${el}` || r.id === `t${tier + 1}:${el}:mixed`);
      const e = of('earth');
      const os = ['water', 'fire', 'thunder'].map(of).filter((r): r is (typeof rows)[number] => !!r);
      if (e && os.length) {
        const m = (f: (r: (typeof rows)[number]) => number) => os.reduce((a, r) => a + f(r), 0) / os.length;
        console.log(`  ${tier + 1}단계 원소별 비교 (C.584): 흙 강적 ${(e.on.e.win * 100).toFixed(0)}% · 일반 ${e.on.n.secs.toFixed(1)}초 / 물·불·뇌 평균 강적 ${(m((r) => r.on.e.win) * 100).toFixed(0)}% · 일반 ${m((r) => r.on.n.secs).toFixed(1)}초 → 흙 강적 승률 ${((e.on.e.win - m((r) => r.on.e.win)) * 100).toFixed(1)}%p · 일반 초 ${((e.on.n.secs / m((r) => r.on.n.secs) - 1) * 100).toFixed(1)}%`);
      }
    }
    const mean = rows.reduce((a, r) => a + r.on.e.win, 0) / rows.length;
    const meanOff = rows.reduce((a, r) => a + r.off.e.win, 0) / rows.length;
    const gain = mean - meanOff;
    console.log(`  ${tier + 1}단계 ★${star}: 강적 승률 평균 켬 ${(mean * 100).toFixed(0)}% / 끔 ${(meanOff * 100).toFixed(0)}% (특성 몫 평균 +${(gain * 100).toFixed(1)}%p)`);
    for (const r of rows) {
      const ratio = r.off.n.secs ? r.on.n.secs / r.off.n.secs : 1;
      console.log(`    ${r.id.padEnd(22)} 일반 ${r.on.n.secs.toFixed(1).padStart(5)}초 (끔 ${r.off.n.secs.toFixed(1).padStart(5)}, ×${ratio.toFixed(2)}) · 강적 ${(r.on.e.win * 100).toFixed(0).padStart(3)}% (끔 ${(r.off.e.win * 100).toFixed(0).padStart(3)}%, 특성 몫 ${((r.on.e.win - r.off.e.win) * 100).toFixed(0).padStart(3)}%p)`);
      const g = r.on.e.win - r.off.e.win;
      if (Math.abs(g - gain) > 0.1) lateFail(`진화체 특성: ${r.id} 특성 몫(강적 승률 켬 − 끔) ${(g * 100).toFixed(0)}%p 가 ${tier + 1}단계 평균 ${(gain * 100).toFixed(1)}%p 와 10%p 넘게 다르다 (GDD 39장 7번)`);
      if (ratio < 0.85) lateFail(`진화체 특성: ${r.id} 일반 처치 시간 ×${ratio.toFixed(2)} (특성 끔 대비 −15% 넘게 빨라짐, GDD 39장 7번)`);
    }
  }
}

// ── 진화체 고유 능력 (C.520, GDD 8-7 · 19-4 사용자 2026-11-23 "진화체는 지금 구현한 애들 밸런스 맞춰놓고, 다음 짤 애들은 이 밸런스에 맞춰서 진행하자") ──
// 구현된 4단계 진화체 × 종족(uniques.json 에 고유 능력이 있는 칸 전부 — 새 진화체가 들어오면 저절로 같은 기준)을 같은 기준 몸(scripts/lib/evoUniqueBalance.ts)에 고유 능력 켬/끔으로 권장 ★ 일반·강적·보스.
// 기준(마스터AR provisional): 고유 능력 기여 = 강적 처치 시간 단축률(1 − 켬 ÷ 끔, 해방 전 몸·레스렉시온/만해 몸 평균 = 해방 구간 포함 전체 전투). 같은 단계 중앙값 ±10%p, 강적 승률(켬) 중앙값 ±15%p.
// 진화체 고유 능력은 4단계지만 사용자 지시로 지금 맞추므로 후반 보류(LATE_HOLD) 밖 — 바로 가드. 목표 미달로 남긴 칸(EVO_BAL_KNOWN)만 경고
if (want('evoUnique')) {
  const targets = evoBalTargets();
  console.log(`\n진화체 고유 능력 (C.520, 사람형 봇, ${targets.length}칸 × 권장 ★ 일반 종류마다 ${EVO_BAL_SEEDS.n}·강적 ${EVO_BAL_SEEDS.e}·보스 ${EVO_BAL_SEEDS.b}판 × 해방 전/레스렉시온·만해 몸 × 켬/끔) — 기여(강적 처치 시간 단축) 단계 중앙값 ±${EVO_BAL_RULE.contribBand * 100}%p · 강적 승률 중앙값 ±${EVO_BAL_RULE.winBand * 100}%p`);
  console.log(`  ${EVO_BAL_NOTE}`);
  const rows: EvoBalRow[] = targets.map((t) => measureEvoBal(t));
  const p0 = (x: number) => `${(x * 100).toFixed(0).padStart(3)}%`;
  console.log('  진화체(종족)            id                   타입      기여   (해방 전 · 해방)   강적 승률 켬/끔   강적 초 켬/끔   일반 초 켬/끔   보스 승률 켬/끔   받은 피해(강적) 켬/끔');
  for (const r of rows) {
    const t = r.target;
    const nm = `${formName(FORM_TABLE.find((f) => f.id === t.formId)!, t.factionId)}(${getFaction(t.factionId).name ?? t.factionId})`;
    console.log(`  ${nm.padEnd(18)} ${t.formId.padEnd(20)} ${t.category.padEnd(8)} ${(evoContribution(r) * 100).toFixed(1).padStart(6)}% (${(evoContribution(r.pre) * 100).toFixed(1).padStart(5)} · ${(evoContribution(r.rel) * 100).toFixed(1).padStart(5)})   ${p0(r.on.e.win)}/${p0(r.off.e.win)}      ${r.on.e.secs.toFixed(1).padStart(5)}/${r.off.e.secs.toFixed(1).padStart(5)}    ${r.on.n.secs.toFixed(1).padStart(5)}/${r.off.n.secs.toFixed(1).padStart(5)}    ${p0(r.on.b.win)}/${p0(r.off.b.win)}      ${p0(r.on.e.taken)}/${p0(r.off.e.taken)}${t.exempt ? `  [측정 제외: ${t.exempt}]` : ''}`);
  }
  for (const v of judgeEvoBal(rows)) {
    const ok = rows.filter((r) => r.target.tier === v.tier && !r.target.exempt);
    const contribs = ok.map(evoContribution).sort((a, b) => a - b);
    console.log(`  → ${v.tier}단계 ${ok.length}칸: 기여 중앙값 ${(v.medContrib * 100).toFixed(1)}% (허용 ${((v.medContrib - EVO_BAL_RULE.contribBand) * 100).toFixed(1)}~${((v.medContrib + EVO_BAL_RULE.contribBand) * 100).toFixed(1)}%, 사분위 ${(contribs[Math.floor(contribs.length / 4)]! * 100).toFixed(1)}~${(contribs[Math.floor((contribs.length * 3) / 4)]! * 100).toFixed(1)}%) · 강적 승률 중앙값 ${(v.medWin * 100).toFixed(1)}% (허용 ${((v.medWin - EVO_BAL_RULE.winBand) * 100).toFixed(1)}~${Math.min(100, (v.medWin + EVO_BAL_RULE.winBand) * 100).toFixed(1)}%)`);
    for (const f of v.failures) failures.push(f);
    for (const f of v.known) console.log(`  △ 목표 미달(경고): ${f}`);
  }
  // 원소별 비교 (C.584, GDD 8-7 v6.273 흙 속성 강화 — 출력만): 같은 타입(물리·혼합·특수)에서 흙 vs 물·불·뇌 고유 능력 켬 평균.
  // 강적 초는 이긴 판 평균이라 승률이 높을수록(다른 원소가 지는 긴 판까지 이김) 불리하게 보인다 — 일반 초(모두 거의 다 이김)를 같이 본다
  console.log('  원소별 비교 (C.584 흙 속성 강화, 고유 능력 켬 평균 · 목표 흙이 다른 원소보다 조금 위) — 타입 · 속성(칸 수): 강적 승률 · 강적 초 · 일반 초 · 보스 승률');
  const EL_CMP = ['earth', 'water', 'fire', 'thunder'] as const;
  for (const cat of ['physical', 'mixed', 'special']) {
    const avg = (el: string) => {
      const rs = rows.filter((r) => r.target.category === cat && r.target.formId.startsWith(`t4:${el}:`));
      const m = (f: (r: EvoBalRow) => number) => (rs.length ? rs.reduce((a, r) => a + f(r), 0) / rs.length : NaN);
      return { n: rs.length, ew: m((r) => r.on.e.win), es: m((r) => r.on.e.secs), ns: m((r) => r.on.n.secs), bw: m((r) => r.on.b.win) };
    };
    const ea = avg('earth');
    const others = EL_CMP.slice(1).map((el) => ({ el, ...avg(el) })).filter((x) => x.n > 0);
    const om = (k: 'ew' | 'es' | 'ns' | 'bw') => others.reduce((a, x) => a + x[k], 0) / Math.max(1, others.length);
    const cell = (x: { n: number; ew: number; es: number; ns: number; bw: number }) => `${(x.ew * 100).toFixed(0).padStart(3)}% · ${x.es.toFixed(1).padStart(4)}초 · ${x.ns.toFixed(1).padStart(4)}초 · ${(x.bw * 100).toFixed(0).padStart(3)}%`;
    console.log(`    ${cat.padEnd(8)} 흙(${ea.n}) ${cell(ea)}  |  ${others.map((x) => `${x.el}(${x.n}) ${cell(x)}`).join('  |  ')}`);
    console.log(`    ${''.padEnd(8)} → 흙 − 물·불·뇌 평균: 강적 승률 ${((ea.ew - om('ew')) * 100).toFixed(1)}%p · 강적 초 ${(((ea.es / om('es')) - 1) * 100).toFixed(1)}% · 일반 초 ${(((ea.ns / om('ns')) - 1) * 100).toFixed(1)}% · 보스 승률 ${((ea.bw - om('bw')) * 100).toFixed(1)}%p`);
    // 처치 시간 범위 (C.590, GDD 8-7 v6.284 사용자 "평균 1분이면 1분 10초 … 2분, 3분걸려서 깨고 그러면 안돼"): 판별 시간을 모아 평균 비 · p90 비 · 같은 판 쌍 비.
    // 가드 = 강적·일반 평균·p90 모두 +0~15%, 흙 승률 ≥ 다른 원소. 보스는 판 수가 적고 다른 원소 승률이 반쯤이라 출력만
    const rowsOf = (el: string) => rows.filter((r) => r.target.category === cat && r.target.formId.startsWith(`t4:${el}:`));
    const timesOf = (el: string, k: 'e' | 'n' | 'b') => rowsOf(el).map((r) => r.on[k].times ?? []);
    const durOf = (el: string, k: 'e' | 'n' | 'b') => rowsOf(el).map((r) => r.on[k].durations ?? []);
    for (const [k, name] of [['e', '강적'], ['n', '일반'], ['b', '보스']] as const) {
      const c = compareTimes(timesOf('earth', k), EL_CMP.slice(1).flatMap((el) => timesOf(el, k)), { target: durOf('earth', k), others: EL_CMP.slice(1).flatMap((el) => durOf(el, k)) });
      console.log(`    ${''.padEnd(8)}   ${name} 처치 시간(흙 ÷ 물·불·뇌): ${timeCmpLine(c)}`);
      // 보스: 처치 시간 범위는 출력만(다른 원소가 지는 긴 판을 흙만 이겨 '이긴 판 평균'이 부푼다 — 같은 판 쌍을 본다), 시간당 클리어 ±10% 만 가드
      const iss = k === 'b' ? timeBandIssues(`원소별 시간당 클리어 4단계 ${cat} ${name}`, { ...c, meanRatio: NaN, p90Ratio: NaN }) : timeBandIssues(`원소별 처치 시간 4단계 ${cat} ${name}`, c);
      for (const f of iss.failures) failures.push(f);
      for (const w of iss.warnings) console.log(`  △ 경고: ${w}`);
    }
  }
  for (const v of judgeEvoBal(rows)) if (v.profiled.length) console.log(`  · ${v.tier}단계 목표 모양이 있어 '진화체 모양' 가드로 넘긴 칸: ${v.profiled.join(', ')}`);
  for (const [k, why] of Object.entries(EVO_BAL_KNOWN)) console.log(`  · 목표 미달 사유 ${k}: ${why}`);
  for (const r of rows.filter((x) => x.target.exempt)) console.log(`  · 측정 제외 ${evoBalKey(r.target)}: ${r.target.exempt}`);
}

// ── 진화체 모양 = 성장 곡선 × 전투 성향 (C.523, GDD 8-7 v6.171, 사용자 2026-11-23 "노력치 작, 블록 작 안해도 강하지만, 작 해도 리턴이 낮은 경우(저점 높고 고점 낮음) / … / 일반 모험은 잘 못하는데, 보스전, 강적 등에는 강함") ──
// 4단계 진화체 × 종족 전부(고유 능력 없는 몸 포함)를 C.520 기준 몸 + 투자 4칸(무투자·노력치만·블록만·둘 다) × 권장 ★ 일반·강적·보스로 재고(scripts/lib/evoProfile.ts),
// 같은 단계 중앙값 대비 모양을 자동 분류(가장 가까운 곡선 · 점수가 가장 큰 성향, 규칙 = BALANCE.provisional.evoProfile). 목표 모양(src/data/evolution/balanceProfiles.json)이 있는 몸만 가드
// (곡선 조건 · 목표 성향 점수 · 가치 총량 ±band). --check 에선 목표가 있는 몸이 든 단계만 잰다(C.524 1차 배정 38칸 → 4단계 54칸 전부 잼, 목표 미달 EVO_PROFILE_KNOWN·측정 제외·능력 없는 몸은 경고). --profile-md=경로 = 문서로 쓰기
if (want('evoProfile')) {
  const all = evoProfileTargets();
  const goalTiers = new Set(all.filter((t) => t.goal).map((t) => t.tier));
  const targets = check ? all.filter((t) => goalTiers.has(t.tier)) : all;
  const S = BALANCE.provisional.evoProfile.seeds;
  console.log(`\n진화체 모양 (C.523, 성장 곡선 × 전투 성향, 사람형 봇, ${targets.length}/${all.length}칸 × 투자 4칸 × 권장 ★ 일반 종류마다 ${S.n}·강적 ${S.e}·보스 ${S.b}판 × 해방 전/레스렉시온·만해 몸) — 목표 모양 ${all.filter((t) => t.goal).length}칸`);
  if (targets.length === 0) console.log('  목표 모양(balanceProfiles.json)이 정해진 몸이 없어 --check 측정 생략 — 표는 npm run balance -- --only=evoProfile');
  else {
    const rows = targets.map((t) => measureEvoProfile(t));
    const cls = classifyAll(rows);
    console.log('  진화체(종족)      id                     타입 능  무투자 일/강/보   노력치만      블록만        둘 다   (100 = 단계·타입 중앙값)   추정 곡선 · 성향   가치 총량');
    for (const r of rows) console.log(profileLine(r, cls.verdicts.find((v) => v.key === evoBalKey(r.target))!, cls.shapeMedians.get(shapeGroupOf(r.target))!));
    for (const g of typeGap(cls)) console.log(`  · 타입 차 ${g.group}: 타입 중앙값 ÷ 단계 중앙값 = 무투자 ${(g.invest.none * 100).toFixed(0)} · 노력치만 ${(g.invest.ev * 100).toFixed(0)} · 블록만 ${(g.invest.blk * 100).toFixed(0)} · 둘 다 ${(g.invest.both * 100).toFixed(0)} (넓이 ${(g.value * 100).toFixed(0)}) — 후반 보류(19-3), 넓이·모양은 같은 타입 기준`);
    const dist = profileDistribution(cls.verdicts);
    console.log(`  → 곡선: ${dist.curves.map((c) => `${c.name} ${c.n}(총량 ${(c.value * 100).toFixed(0)}%)`).join(' · ')}`);
    console.log(`  → 성향: ${dist.leans.map((l) => `${l.name} ${l.n}`).join(' · ')}`);
    for (const r of rows) {
      if (!r.target.goal) continue;
      const held = profileGoalHeld(r.target);
      for (const f of judgeProfileGoal(r.target.goal, cls.verdicts.find((v) => v.key === evoBalKey(r.target))!)) {
        if (held) console.log(`  △ 목표 미달(경고): ${f} — ${held}`);
        else failures.push(f);
      }
    }
    const mdArg = process.argv.find((a) => a.startsWith('--profile-md='));
    if (mdArg && !check) {
      const out = mdArg.slice('--profile-md='.length);
      writeFileSync(out, profileMarkdown(rows, cls, new Date().toISOString().slice(0, 10), BALANCE_VERSION));
      console.log(`  문서 → ${out}`);
    }
  }
}

// ── '다 키운 몸' ★ (C.640 → C.642, GDD 6-8 v6.369 — 사용자 2026-12-03 "다키운거 기준으로도 이제 평소 전투만큼 걸리는 맵 구현해."): 일반 모험 맨 위 ★ ──
// 4단계 진화체 × 종족 전부(진화체 모양 측정과 같은 기준 몸)로 ★4 무투자(갓 4단계 몸 = 권장 ★ 평소 값) · ★4 최대치(지금 맨 위 ★ 의 다 키운 몸) · ★5 최대치(새 ★)를 재고 타입별 중앙값을 비교.
// 최대치 칸(C.642) = 노력치 실제 총 상한 3200(공격·공속·지능 능력치 상한까지 + 남은 몫 체력) + 블록 강화 최대 — 옛 '둘 다'(472) 칸은 진화체 밸런스용, 여기선 참고 줄만
// 가드: ★5 최대치 처치 초 ÷ ★4 무투자 처치 초가 timeRatio 안 · 승률 ≥ winMin — 4단계라 후반 보류(LATE_HOLD) 규칙으로 failAt(3)
if (want('peak')) {
  const PK = BALANCE.provisional.difficulty.peak;
  const pct = (x: number) => `${(x * 100).toFixed(0)}%`;
  const ref = measurePeak(MAX_DIFFICULTY, 'none');
  const top = measurePeak(MAX_DIFFICULTY, 'max');
  const peak = measurePeak(PEAK_DIFFICULTY, 'max');
  const both = measurePeak(PEAK_DIFFICULTY, 'both');
  const ev = maxEvAllocation();
  console.log(`\n'다 키운 몸' ★${PEAK_DIFFICULTY} (C.642, GDD 6-8, 사람형 봇, 4단계 몸 ${evoProfileTargets().length}칸 · 일반 종류마다 ${PEAK_SEEDS.n}·강적 ${PEAK_SEEDS.e}·미로 보스 ${PEAK_SEEDS.b}판 × 해방 전/해방 몸, 타입별 중앙값) — 최대치 칸 노력치 ${Object.entries(ev).map(([k, v]) => `${k} ${v}`).join('·')} · 블록 강화 ${BALANCE.provisional.absorb.enhance.max} · 보정 일반 체력 ×${PK.normal.hp}·공격 ×${PK.normal.attack} · 강적 ×${PK.elite.hp}·×${PK.elite.attack}`);
  console.log('  타입   내용   ★4 무투자(권장 평소)   ★4 최대치(지금 맨 위)  ★5 최대치(다 키운 몸)  ★5 ÷ 권장 평소   (참고) ★5 둘 다(472)');
  const cell = (c: { win: number; secs: number }) => `${pct(c.win).padStart(4)} ${c.secs.toFixed(1).padStart(5)}초`;
  for (let i = 0; i < PEAK_CATEGORIES.length; i++) {
    for (const c of PEAK_CONTENTS) {
      const r = ref[i]!.cells[c], t = top[i]!.cells[c], p = peak[i]!.cells[c], o = both[i]!.cells[c];
      const ratio = r.secs > 0 ? p.secs / r.secs : NaN;
      const name = PEAK_CATEGORY_NAMES[PEAK_CATEGORIES[i]!]!;
      const cname = c === 'n' ? '일반' : c === 'e' ? '강적' : '보스';
      console.log(`  ${name.padEnd(4)} ${cname}   ${cell(r).padEnd(20)} ${cell(t).padEnd(20)} ${cell(p).padEnd(20)} ×${ratio.toFixed(2).padEnd(8)} ${cell(o)}`);
      const [lo, hi] = PK.guard.timeRatio;
      if (!(ratio >= lo && ratio <= hi)) failAt(3, `'다 키운 몸' ★${PEAK_DIFFICULTY} ${name} ${cname}: 최대치 몸 처치 ${p.secs.toFixed(1)}초 = 권장 평소(★${MAX_DIFFICULTY} 무투자 ${r.secs.toFixed(1)}초) ×${ratio.toFixed(2)} — 목표 ×${lo}~×${hi}`);
      if (p.win < (PK.guard.winMin[c] ?? 0)) failAt(3, `'다 키운 몸' ★${PEAK_DIFFICULTY} ${name} ${cname}: 최대치 몸 승률 ${pct(p.win)} < ${pct(PK.guard.winMin[c] ?? 0)}`);
    }
  }
}

// ── 물공 6속성 (C.103 → C.105, GDD 49-1 5번 · 49-9 · 49-11): 5단계에 갓 닿은 몸(위 진화 봇 세이브 30명)의 진화체만 t5:<속성>:physical 로 바꿔 사람형 봇이 ★5 적 풀(일반·강적) · forest-lord 보스 · 탑 41/45/50층.
// 물공 생성원 간격은 속성별(physBlocks.spawnSecondsByElement, 없으면 spawnSeconds — C.105b 혈만 짧게).
// '전' = 같은 몸에서 물공 블록·물공 특성만 뗀 옛 규칙, 특수(탄)·혼합(교)은 옛 규칙 그대로(비교표). 받은 피해 = 판당 최대 체력 대비 %, 버티는 초 = 판 시간 ÷ 받은 피해(체력 전부를 잃기까지).
// 목표(49-9): 흙 = 버티기(버티는 초가 다른 5속성 최대의 1.2배 이상 · 강적 패배율이 가장 낮음, 처치 속도 목표 없음) · 혈 = 일반·강적 처치 시간 6속성 중 가장 빠름(승률 ±10%p 예외) ·
//  혈 뺀 5속성 ★5 강적 승률 서로 ±10%p — 5단계라 후반 보류(45-6) 경고로. 49-1 5번 ②(전 대비 −10~−25%)는 v5.180 에 폐기.
// 84장 3번 (C.142, 가드): 블록형(같은 속성 특수·혼합 평균, 블록 다 쓰는 사람형 봇)이 평타형(물공)보다 일반 처치가 조금 빠르다 — 혈 뺀 5속성 각각 블록형/평타형 시간 비 < 1,
//  5속성 합 비 0.8~0.97 (너무 벌어지지 않게). 혈은 49-11 "물공 중 가장 빠름"이 우선이라 예외(출력만) ──
/** C.757 (마스터AW 결정 B, 2026-12-09): 측정 몸 = 그 진화체의 대응 블록(같은 속성·공격 분류 계열, 계열 없는 혈 블록은 속성만)을 칸에 낀 몸 — 실제로는 그 속성 블록을 흡수해야
 *  그 속성 4단계가 되므로(8-5) 대응 블록이 없는 캠페인 몸은 현실과 다르다. 빈 칸에, 없으면 마지막 칸에. 노멀·속성 없는 진화체는 그대로(고유 블록 = 기본 공격 블록) */
function withFormBlockOf(build: BuildState, formId: string, factionId: string): BuildState {
  const form = FORM_TABLE.find((f) => f.id === formId);
  const el = form?.label.elements[0];
  if (!form || !el || el === 'normal') return build;
  const fam = getFaction(factionId).families.find((f) => f.category === form.label.category)?.id;
  const t = TRAITS.find((x) => x.kind === 'skill' && !x.boss && x.role === 'attack' && x.element === el && (x.family === fam || x.family === undefined));
  if (!t) return build;
  const b: BuildState = { ...build, owned: [...build.owned], slots: [...build.slots], equipOrder: [...(build.equipOrder ?? [])], enhance: { ...(build.enhance ?? {}) } };
  if (b.slots.includes(t.id)) return b;
  if (!b.owned.includes(t.id)) b.owned.push(t.id);
  const i = b.slots.indexOf(null);
  b.slots[i >= 0 ? i : b.slots.length - 1] = t.id;
  return b;
}

if (want('phys')) {
  const bodies = campaignFirstAt[MAX_TIER_INDEX] ?? [];
  const PR = 1;
  const BR = 2;
  const FOREST = BOSSES.find((b) => b.id === 'forest-lord');
  type PhysRow = { nWin: number; nSecs: number; eWin: number; eSecs: number; taken: number; survive: number; physPer: number; boss: number; t41: number; t45: number; t50: number };
  const measure = (formId: string, physOn: boolean, full: boolean): PhysRow => {
    const paramsOf = (body: SaveData): Partial<CombatParams> => {
      const params = buildCombatParams(withFormBlockOf(body.build, formId, 'hollow'), 'hollow');
      // C.220: 진화체만 바꿔 재는 비교라 특성은 칸 대신 그 진화체 특성 전부(옛 규칙 = abilities 없음)
      applyEvolutionToParams(params, { ...body.evolution, formId, abilities: undefined }, 'hollow');
      // C.520 (점검D 1): 물공 블록·속성 비교라 4단계 진화체 고유 능력은 뺀다(테스트 c105b 와 같이 evo = null) — 호로 혈 물리(추파카브라)는 혈 블록 출현 제외가 물공 블록을 지워 측정이 섞였다. 고유 능력 몫은 'evoUnique' 구간
      params.evo = null;
      if (!physOn) {
        params.physBlock = null;
        const fx = { ...params.abilityEffects } as Record<string, unknown>;
        for (const k of PHYS_ABILITY_EFFECTS) delete fx[k];
        params.abilityEffects = fx as CombatParams['abilityEffects'];
      }
      params.liberationStartGauge = liberationStartGaugeOf();
      return params;
    };
    let ng = 0, nw = 0, ns = 0, eg = 0, ew = 0, es = 0, n = 0, taken = 0, secs = 0, phys = 0;
    bodies.forEach((body, bi) => {
      POOL_ENEMIES.forEach((enemy, ei) => {
        for (let k = 0; k < PR; k++) {
          const params = paramsOf(body);
          applyDifficultyToParams(params, MAX_DIFFICULTY);
          const end = playCombatHuman(createCombat(90000 + bi * 131 + k * 17 + ei * 7, { enemy: enemyAtDifficulty(enemy, MAX_DIFFICULTY), params }));
          n++; taken += (end.damageTaken ?? 0) / end.player.maxHp; secs += elapsedSeconds(end); phys += end.physSpawned ?? 0;
          if (enemy.class === 'normal') { ng++; if (end.status === 'won') { nw++; ns += elapsedSeconds(end); } }
          else { eg++; if (end.status === 'won') { ew++; es += elapsedSeconds(end); } }
        }
      });
    });
    const takenAvg = n ? taken / n : 0;
    const row: PhysRow = { nWin: ng ? nw / ng : 0, nSecs: nw ? ns / nw : 0, eWin: eg ? ew / eg : 0, eSecs: ew ? es / ew : 0, taken: takenAvg, survive: takenAvg > 0 ? secs / n / takenAvg : 0, physPer: n ? phys / n : 0, boss: 0, t41: 0, t45: 0, t50: 0 };
    if (!full) return row;
    let bw = 0, bg = 0;
    const tower: Record<number, { w: number; g: number }> = { 41: { w: 0, g: 0 }, 45: { w: 0, g: 0 }, 50: { w: 0, g: 0 } };
    bodies.forEach((body, bi) => {
      for (let k = 0; k < BR; k++) {
        if (FOREST) {
          const params = paramsOf(body);
          applyDifficultyToParams(params, FOREST.difficulty);
          const end = playCombatHuman(createCombat(80000 + bi * 131 + k * 17, { enemy: scaleEnemy(FOREST.enemy, enemyScale(1, 'forest', FOREST.difficulty, 0, 'boss')), params, boss: bossSetupOf(FOREST.id) }));
          bg++; if (end.status === 'won') bw++;
        }
        for (const f of [41, 45, 50]) {
          const end = playCombatHuman(createTowerCombat(towerFloor(f), paramsOf(body), 61000 + f * 1009 + bi * 131 + k * 17));
          tower[f]!.g++; if (end.status === 'won') tower[f]!.w++;
        }
      }
    });
    row.boss = bg ? bw / bg : 0;
    row.t41 = tower[41]!.w / Math.max(1, tower[41]!.g);
    row.t45 = tower[45]!.w / Math.max(1, tower[45]!.g);
    row.t50 = tower[50]!.w / Math.max(1, tower[50]!.g);
    return row;
  };
  const pct = (x: number) => `${(x * 100).toFixed(0).padStart(3)}%`;
  const line = (label: string, r: PhysRow, full = true) => console.log(`  ${label.padEnd(16)} 일반 ${pct(r.nWin)} ${r.nSecs.toFixed(1).padStart(5)}초 · 강적 ${pct(r.eWin)} ${r.eSecs.toFixed(1).padStart(5)}초 · 받은 피해 ${pct(r.taken)} · 버티는 ${r.survive.toFixed(0).padStart(3)}초${full ? ` · 물공 ${r.physPer.toFixed(1)}개/판 · 보스 ${pct(r.boss)} · 탑 41층 ${pct(r.t41)} · 45층 ${pct(r.t45)} · 50층 ${pct(r.t50)}` : ''}`);
  console.log(`\n물공 6속성 (C.105, GDD 49-9·49-11, 사람형 봇, 5단계에 갓 닿은 몸 ${bodies.length}명 × ★${MAX_DIFFICULTY} 적 풀 ${POOL_ENEMIES.length}종 × ${PR}판 · forest-lord·탑 41/45/50층 × ${BR}판, 물공 생성원 ${BALANCE.provisional.physBlocks.spawnSeconds}초${Object.entries(BALANCE.provisional.physBlocks.spawnSecondsByElement).map(([k, v]) => ` · ${k} ${v}초`).join('')}) — 목표 흙 버티기(버티는 초 ≥ 남 최대 ×1.2·강적 패배율 최저) · 혈 처치 시간 최단 · 혈 뺀 5속성 강적 승률 ±10%p (후반 보류) · 블록형 > 평타형(84장 3번, 가드)`);
  if (bodies.length < CAMPAIGNS * 0.8) failAt(MAX_TIER_INDEX, `물공 6속성: ${TIER_COUNT}단계 몸 ${bodies.length}/${CAMPAIGNS}`);
  else {
    // C.220: 4단계 = 옛 5단계 모양. 혈은 물리 하나뿐이라(GDD 126장 6) 특수·혼합 비교 줄은 물공 전 값으로 대신(출력만, 가드는 혈 제외)
    const has = (id: string) => FORM_TABLE.some((f) => f.id === id);
    const rows = PHYS_ELEMENT_IDS.map((el) => {
      const off = measure(`t4:${el}:physical`, false, true);
      return { el, on: measure(`t4:${el}:physical`, true, true), off, special: has(`t4:${el}:special`) ? measure(`t4:${el}:special`, false, false) : off, mixed: has(`t4:${el}:mixed`) ? measure(`t4:${el}:mixed`, false, false) : off };
    });
    const TANK = 'earth', FAST = 'blood';
    const five = rows.filter((r) => r.el !== FAST);
    const mean = five.reduce((a, r) => a + r.on.eWin, 0) / five.length;
    const others = (el: string) => rows.filter((r) => r.el !== el);
    const blockSecsOf = (r: (typeof rows)[number]) => (r.special.nSecs + r.mixed.nSecs) / 2;
    for (const r of rows) {
      line(`${r.el} 물공 후`, r.on);
      line(`${r.el} 물공 전`, r.off);
      line(`${r.el} 특수(옛)`, r.special, false);
      line(`${r.el} 혼합(옛)`, r.mixed, false);
      const ratio = r.off.nSecs ? r.on.nSecs / r.off.nSecs : 1;
      // C.142 (GDD 84장 3번): 블록형 몸(특수·혼합, 블록을 다 쓰는 사람형 봇)이 평타형 몸(물공)보다 조금 빨리 잡는다
      const blockSecs = blockSecsOf(r);
      const bvp = blockSecs / Math.max(0.1, r.on.nSecs);
      console.log(`    → 블록형(특수·혼합 평균) 일반 ${blockSecs.toFixed(1)}초 vs 평타형(물공) ${r.on.nSecs.toFixed(1)}초 (×${bvp.toFixed(2)}, 84장 3번 목표 ×1 미만${r.el === FAST ? ' — 혈은 49-11 속도 우선, 예외' : ''})`);
      if (r.el !== FAST && bvp >= 1) failures.push(`물공 6속성: ${r.el} 블록형 일반 ${blockSecs.toFixed(1)}초 가 평타형(물공) ${r.on.nSecs.toFixed(1)}초 보다 빠르지 않다 (×${bvp.toFixed(2)}, GDD 84장 3번)`);
      console.log(`    → 물공 전 대비 일반 처치 시간 ×${ratio.toFixed(2)} (${((ratio - 1) * 100).toFixed(1)}%, 참고 — 49-1 5번 ② 폐기) · 강적 승률 ${((r.on.eWin - r.off.eWin) * 100).toFixed(0)}%p · 5속성 평균과 차 ${((r.on.eWin - mean) * 100).toFixed(0)}%p · 버티는 초 ${r.off.survive.toFixed(0)} → ${r.on.survive.toFixed(0)}`);
      if (r.el === TANK) {
        const bestOther = Math.max(...others(TANK).map((o) => o.on.survive));
        const lowestLoss = Math.min(...others(TANK).map((o) => 1 - o.on.eWin));
        if (r.on.survive < bestOther * 1.2) failAt(MAX_TIER_INDEX, `물공 6속성: 흙 버티는 초 ${r.on.survive.toFixed(0)} 가 다른 속성 최대 ${bestOther.toFixed(0)} 의 1.2배 미만 (GDD 49-9 흙 버티기)`);
        // C.520 (점검D 2): 표시(정수 %)가 같으면 높다고 하지 않는다 — '0% 이 최저 0% 보다 높다' 반올림 오경고
        if (Math.round((1 - r.on.eWin) * 100) > Math.round(lowestLoss * 100)) failAt(MAX_TIER_INDEX, `물공 6속성: 흙 ★${MAX_DIFFICULTY} 강적 패배율 ${pct(1 - r.on.eWin)} 이 다른 속성 최저 ${pct(lowestLoss)} 보다 높다 (GDD 49-9 흙 버티기)`);
      } else if (r.el === FAST) {
        const fastestN = Math.min(...others(FAST).map((o) => o.on.nSecs));
        const fastestE = Math.min(...others(FAST).map((o) => o.on.eSecs));
        if (r.on.nSecs > fastestN) failAt(MAX_TIER_INDEX, `물공 6속성: 혈 일반 처치 ${r.on.nSecs.toFixed(1)}초 가 가장 빠르지 않다 (다른 속성 최단 ${fastestN.toFixed(1)}초, GDD 49-9 혈 속도)`);
        if (r.on.eSecs > fastestE) failAt(MAX_TIER_INDEX, `물공 6속성: 혈 강적 처치 ${r.on.eSecs.toFixed(1)}초 가 가장 빠르지 않다 (다른 속성 최단 ${fastestE.toFixed(1)}초, GDD 49-9 혈 속도)`);
      } else {
        if (Math.abs(r.on.eWin - mean) > 0.1) failAt(MAX_TIER_INDEX, `물공 6속성: ${r.el} ★${MAX_DIFFICULTY} 강적 승률 ${pct(r.on.eWin)} 이 혈 뺀 5속성 평균 ${pct(mean)} 과 10%p 넘게 다르다 (GDD 49-1 5번 ①·49-9)`);
      }
    }
    const sumBlock = five.reduce((a, r) => a + blockSecsOf(r), 0);
    const sumPhys = five.reduce((a, r) => a + r.on.nSecs, 0);
    const total = sumBlock / Math.max(0.1, sumPhys);
    console.log(`  블록형 vs 평타형 (84장 3번, 혈 뺀 5속성 합): 일반 ${sumBlock.toFixed(1)}초 / ${sumPhys.toFixed(1)}초 = ×${total.toFixed(2)} (가드 0.65~0.97) · 치명 블록형 +${(CX.blockPlayCrit * 100).toFixed(0)}%p · 물공 몸 피해 ×${BALANCE.provisional.physBlocks.damage}${Object.entries(BALANCE.provisional.physBlocks.damageByElement).map(([k, v]) => ` · ${k} ×${v}`).join('')}`);
    // C.446 (GDD v6.055 8절 속도 곡선 — 평타 간격 = 기본 × (50 ÷ 공격속도)^0.35 로 높은 단계 평타가 느려지고 블록은 블록속도만큼 빨라짐, 밸런스 재조정 금지 상시 지시): 비 ×0.78 로 하한만 0.8 → 0.75 (보정 없음, 기준만 갱신)
    // C.448 (GDD v6.062 7절 '모션 중엔 평타 없음' — 블록 모션 동안 평타 타이머가 멈춰 평타형 몸이 더 느려짐, 재조정 금지 지시): 비 ×0.70 로 하한만 0.75 → 0.65 (보정 없음, 기준만 갱신)
    if (total < 0.65 || total > 0.97) failures.push(`물공 6속성: 블록형/평타형 일반 처치 시간 비 ×${total.toFixed(2)} 가 0.65~0.97 밖 (혈 뺀 5속성 합, GDD 84장 3번)`);
    if (!(CX.blockPlayCrit > 0)) failures.push(`블록형 치명 가산 blockPlayCrit ${CX.blockPlayCrit} 이 0 이하 (GDD 84장 3번 "클률 살짝 더 높게")`);
  }
}

// ── 원정 난이도 ★ (C.75, GDD 32-1): 그 단계에 갓 닿은 몸(위 진화 봇 세이브, 1단계는 새 세이브)으로 사람형 봇이 ★ = 단계−1 / 단계(권장) / 단계+1 에서 4바퀴 원정 ──
// 목표(32-1 3번, provisional): 권장 ★ 에서 일반 약 45초·강적 약 90초(원정 안이라 바퀴 강화·빌드 성장이 섞여 전투 구간보다 짧다 — 1단계 권장 값을 기준선으로 삼아 단계별로 ±25% 안),
//  한 단계 위(★ = 단계−1)는 일반이 권장의 약 2/3 길이·강적 승률 상승, 한 단계 아래(★ = 단계+1)는 강적 승률이 크게(15%p 이상) 떨어진다.
// 가드: 권장 ★ 일반 승률 85% 이상, 위·아래 방향이 맞을 것(한 단계 위 강적 승률 ≥ 권장, 한 단계 아래 강적 승률 ≤ 권장 − 10%p)
if (want('difficulty')) {
  const DR = 3;
  console.log(`\n원정 난이도 ★ (GDD 32-1, 사람형 봇, 그 단계에 갓 닿은 몸 × ${DR}원정, 4바퀴 귀환(둥지 칸 체력 ${HUMAN_CONTINUE_HP * 100}% 아래면 먼저)·흡수) — 종족값 합계 ${BALANCE.provisional.stats.tierTotals.join('/')}, ★ 체력 배율 ${Array.from({ length: MAX_DIFFICULTY }, (_, i) => difficultyEnemyScale(i + 1).hp.toFixed(2)).join('/')}`);
  type Row = { win: number; nWin: number; eWin: number; nSecs: number; eSecs: number; defeat: number; n: number; e: number; gold: number; food: number };
  const rows: Record<string, Row> = {};
  const measure = (bodies: SaveData[], star: number, tier: number, streak = 0, gear: GearCarry | null = null, minContinueHp: number | null = HUMAN_CONTINUE_HP): Row => {
    let battles = 0, wins = 0, nW = 0, nG = 0, eW = 0, eG = 0, nS = 0, eS = 0, defeated = 0, runs = 0, gold = 0, food = 0;
    bodies.forEach((body, bi) => {
      for (let k = 0; k < DR; k++) {
        const save = structuredClone(body);
        const e = playExpedition(
          createExpedition({
            factionId: 'hollow', difficulty: star, streak, seed: 50000 + bi * 97 + k * 13 + tier * 7 + star * 1000, runId: nextRunId(save), hunger: 20, condition: 80,
            deck: botDeck(save.tiles, 'hollow'), risk: save.nest.risk, build: save.build, evolution: save.evolution, gear,
          }),
          { returnAfterLap: 4, ...(minContinueHp !== null ? { minContinueHp } : {}), absorb: 'absorb', playBattle: (b) => void playCombatHuman(b) },
        );
        runs++;
        battles += e.battles.length;
        for (const b of e.battles) {
          if (b.won) wins++;
          if (b.enemyClass === 'elite') { eG++; if (b.won) { eW++; eS += b.durationSeconds; } }
          else if (b.enemyClass === 'normal') { nG++; if (b.won) { nW++; nS += b.durationSeconds; } }
        }
        if (e.outcome === 'defeated') defeated++;
        const sm = summarize(e);
        gold += sm.keptGold;
        food += sm.keptFood.length;
      }
    });
    return { win: battles ? wins / battles : 0, nWin: nG ? nW / nG : 0, eWin: eG ? eW / eG : 0, nSecs: nW ? nS / nW : 0, eSecs: eW ? eS / eW : 0, defeat: runs ? defeated / runs : 0, n: nG, e: eG, gold: runs ? gold / runs : 0, food: runs ? food / runs : 0 };
  };
  // 새 몸 = 첫 원정 튜토리얼을 마친 1단계 (C.120: 타일 0장·노력치 6종 +3)
  const freshBodies: SaveData[] = Array.from({ length: CAMPAIGNS }, (_, i) => { const sv = newSaveData('hollow', 777 + i * 31); botTutorialRun(sv, 4242 + i); botDecks.set(sv.tiles, botDeck(sv.tiles, 'hollow')); return sv; });
  const recNormalSecs: number[] = [];
  for (let tier = 0; tier < MAX_DIFFICULTY; tier++) {
    const bodies = tier === 0 ? freshBodies : guardBodies(tier);
    if (reachedOr(tier, bodies) < CAMPAIGNS * 0.8) { failAt(tier, `난이도: ${tier + 1}단계 몸 ${bodies.length}/${CAMPAIGNS}`); continue; }
    const rec = recommendedDifficulty(tier);
    const stars = [rec - 1, rec, rec + 1].filter((st) => st >= 1 && st <= MAX_DIFFICULTY);
    for (const star of stars) {
      const r = (rows[`${tier}/${star}`] = measure(bodies, star, tier));
      const tagTxt = star === rec ? '권장' : star < rec ? '한 단계 위 몸' : '한 단계 아래 몸';
      console.log(`  ${tier + 1}단계 몸 ${String(bodies.length).padStart(2)}명 · ★${star} (${tagTxt.padEnd(7)}) 일반 ${(r.nWin * 100).toFixed(0).padStart(3)}% ${r.nSecs.toFixed(1).padStart(5)}초 (${r.n}판) · 강적 ${(r.eWin * 100).toFixed(0).padStart(3)}% ${r.eSecs.toFixed(1).padStart(5)}초 (${r.e}판) · 원정 패배 ${(r.defeat * 100).toFixed(0)}%`);
    }
    const R = rows[`${tier}/${rec}`]!;
    recNormalSecs.push(R.nSecs);
    if (R.nWin < 0.85) failAt(tier, `난이도: ${tier + 1}단계 몸 권장 ★${rec} 일반 승률 ${(R.nWin * 100).toFixed(0)}% < 85%`);
    // C.76 (마스터G): 새 몸(1단계·특성 없음) ★1 4바퀴 원정 패배 15% 이하 — 새 플레이어 첫 경험.
    // C.195 (GDD 121장 6·8): 4바퀴째 사냥 힐 0 이라 사람처럼 둥지 칸에서 체력 ${HUMAN_CONTINUE_HP * 100}% 아래면 귀환하는 봇으로 잰다 (끝까지 이어 도는 위험은 아래 '이어하기' 표)
    // C.212 (GDD 134장 5): 옛 C.76 '새 몸 ★1 4바퀴 패배 15% 이하'·C.198 '끝까지 4바퀴 패배 25~55%' 가드는 '바퀴 곡선' 구간 가드(1단계 ★1 = 1바퀴 완주·2바퀴 겨우·3바퀴 거의 불가)로 바뀌었다.
    //    이 표의 봇은 사람처럼 둥지 칸에서 체력 ${HUMAN_CONTINUE_HP * 100}% 아래면 귀환한다 (끝까지 이어 돌면 2~3바퀴에서 거의 다 지는 게 목표라)
    if (tier === 0) {
      const F = measure(bodies, rec, tier, 0, null, null);
      console.log(`    참고 — 1단계 몸 ★1 끝까지 4바퀴(귀환 판단 없음): 원정 패배 ${(F.defeat * 100).toFixed(0)}% (134장 5: 3바퀴 완주 10% 미만 → 거의 100%)`);
    }
    const DOWN_GAP = 0.03;
    const up = rows[`${tier}/${rec - 1}`];
    const down = rows[`${tier}/${rec + 1}`];
    // C.120: 1단계 몸은 타일이 없어(GDD 64장) 4바퀴 빈 길에 강적이 나오지 않는다 — 강적 표본이 0판인 쪽은 비교하지 않는다
    const elite = (r: Row | undefined): r is Row => !!r && r.e > 0 && R.e > 0;
    if (elite(up) && up.eWin < R.eWin) failAt(tier, `난이도: ${tier + 1}단계 몸이 ★${rec - 1} 에서 강적 승률 ${(up.eWin * 100).toFixed(0)}% < 권장 ${(R.eWin * 100).toFixed(0)}% (한 단계 위가 더 쉽지 않다)`);
    // C.387 (GDD 235장, 11-09 '가드가 깨지면 보정 말고 기준만 갱신'): 간격 10%p → 3%p. 먹이 3유형 개편으로 드롭·상인 표가 바뀌어 난수 흐름이 달라지며
    //   3단계 몸 ★3 강적 75% → 71%(86판)·★4 64% → 66%(44판)로 간격 11%p → 5%p (표본 44판 흔들림 안). 한 단계 아래가 권장보다 확실히 어렵다는 뜻은 유지
    if (elite(down) && down.eWin > R.eWin - DOWN_GAP) failAt(tier, `난이도: ${tier + 1}단계 몸이 ★${rec + 1} 에서 강적 승률 ${(down.eWin * 100).toFixed(0)}% > 권장 ${(R.eWin * 100).toFixed(0)}% − ${DOWN_GAP * 100}%p (한 단계 아래가 충분히 어렵지 않다)`);
  }
  // 1단계 몸은 특성이 없는 새 세이브, 2단계부터는 흡수 특성 2~4개·노력치가 있는 진화 봇 몸이라 처치 시간은 참고로만 (단계 간 등가는 위 '권장 단계 등가' 표가 가드)
  console.log(`  권장 ★ 일반 처치 시간 단계별: ${recNormalSecs.map((x) => x.toFixed(1)).join(' / ')}초 (참고 — 1단계는 특성 없는 새 몸)`);
  // ── 이어하기 (GDD 121장 8, C.195): 권장 ★ 몸이 최대 바퀴까지 이어 돌 때 바퀴별 누적 패배(탈진 포함) — 사냥 힐 10/6/3/0%·적 +12%/바퀴.
  //    가드: 1바퀴 안 패배 약 10% 이하(단계마다 ≤ 13%, 표본 오차), 3바퀴 이상 이어 가면 위험이 눈에 띄게 오른다(2~5단계 합 4바퀴까지 누적 − 1바퀴 ≥ 15%p) ──
  {
    const ML = BALANCE.expedition.maxLaps;
    const agg = { runs: 0, byLap: Array.from({ length: ML }, () => 0) };
    console.log(`  이어하기 (121장 8, 권장 ★ · 최대 ${ML}바퀴까지 이어 돌기 · 몸마다 ${DR}원정): 바퀴별 누적 패배`);
    for (let tier = 0; tier < MAX_DIFFICULTY; tier++) {
      const bodies = tier === 0 ? freshBodies : guardBodies(tier);
      if (bodies.length === 0) continue;
      const star = recommendedDifficulty(tier);
      const byLap = Array.from({ length: ML }, () => 0);
      let runs = 0;
      bodies.forEach((body, bi) => {
        for (let k = 0; k < DR; k++) {
          const save = structuredClone(body);
          const e = playExpedition(
            createExpedition({
              factionId: 'hollow', difficulty: star, seed: 71000 + bi * 97 + k * 13 + tier * 7, runId: nextRunId(save), hunger: 20, condition: 80,
              deck: botDeck(save.tiles, 'hollow'), risk: save.nest.risk, build: save.build, evolution: save.evolution,
            }),
            { returnAfterLap: ML, absorb: 'absorb', playBattle: (b) => void playCombatHuman(b) },
          );
          runs++;
          if (e.outcome === 'defeated') for (let l = e.lap; l <= ML; l++) byLap[l - 1]!++;
        }
      });
      const cum = byLap.map((n) => n / Math.max(1, runs));
      console.log(`    ${tier + 1}단계 몸 ★${star} ${runs}원정: ${cum.map((x, i) => `${i + 1}바퀴 ${(x * 100).toFixed(0)}%`).join(' · ')}`);
      if (cum[0]! > 0.13) failAt(tier, `이어하기: ${tier + 1}단계 몸 권장 ★${star} 1바퀴 안 패배 ${(cum[0]! * 100).toFixed(0)}% > 13% (121장 8: 약 10% 이하)`);
      if (tier > 0) {
        agg.runs += runs;
        byLap.forEach((n, i) => (agg.byLap[i]! += n));
      }
    }
    const a1 = agg.byLap[0]! / Math.max(1, agg.runs);
    const a4 = agg.byLap[Math.min(3, ML - 1)]! / Math.max(1, agg.runs);
    console.log(`    2~5단계 합: 1바퀴 ${(a1 * 100).toFixed(0)}% → 4바퀴까지 ${(a4 * 100).toFixed(0)}% (가드: 차이 ≥ 15%p)`);
    if (agg.runs > 0 && a4 - a1 < 0.15) failures.push(`이어하기: 2~5단계 권장 ★ 4바퀴까지 누적 패배 ${(a4 * 100).toFixed(0)}% − 1바퀴 ${(a1 * 100).toFixed(0)}% < 15%p (121장 8: 3바퀴 이상 위험이 눈에 띄게 올라야)`);
  }
  // ── 장비 참고 줄 (GDD 91장 7번, C.150): 기준 봇은 장비 없음(위 가드 그대로) — 같은 몸·같은 시드에 '그 단계 평균 장비'(5칸 레어 +2, ★ = 권장)를 끼우면 얼마나 쉬워지나. 가드 아님 ──
  const RL = BALANCE.provisional.gear.refLoadout;
  console.log(`  참고 — 그 단계 평균 장비 (${RL.grade} 방어구 ${RL.armor} + 장신구 ${RL.acc.join('·')} + 무기 부위 +${BALANCE.provisional.weapon.refLevel}, ★ = 권장, 기준 봇과 같은 몸·시드):`);
  for (let tier = 0; tier < MAX_DIFFICULTY; tier++) {
    const bodies = tier === 0 ? freshBodies : guardBodies(tier);
    const rec = recommendedDifficulty(tier);
    const base = rows[`${tier}/${rec}`];
    if (!base || bodies.length === 0) continue;
    const load = referenceLoadout(tier);
    const g = measure(bodies, rec, tier, 0, load);
    const st = [...Object.entries(load.stats).map(([k, v]) => `${k}+${v}`), ...Object.entries(load.pct ?? {}).map(([k, v]) => `${k}+${(v * 100).toFixed(0)}%`), ...(load.elem && Object.keys(load.elem).length ? ['속성'] : []), ...(load.dodge ? [`회피+${(load.dodge * 100).toFixed(0)}%`] : []), ...(load.blockShare ? [`블록+${(load.blockShare * 100).toFixed(0)}%p`] : [])].join(' ');
    console.log(`    ${tier + 1}단계 ★${rec} 장비 [${st} 치명+${(load.crit * 100).toFixed(1)}%] 일반 ${(g.nWin * 100).toFixed(0).padStart(3)}% ${g.nSecs.toFixed(1).padStart(5)}초 (없음 ${base.nSecs.toFixed(1)}초) · 강적 ${(g.eWin * 100).toFixed(0).padStart(3)}% ${g.eSecs.toFixed(1).padStart(5)}초 (없음 ${(base.eWin * 100).toFixed(0)}% ${base.eSecs.toFixed(1)}초) · 원정 패배 ${(g.defeat * 100).toFixed(0)}% (없음 ${(base.defeat * 100).toFixed(0)}%)`);
  }

  // ── 재화 경제 (GDD 32-1 10·11번): 권장 ★ × 연속 0/5/10 의 원정 1판 지킨 골드·먹이. 목표: ★5·10연속 골드 ≤ ★1(새 몸, 연속 0)의 2배 ──
  const DX = BALANCE.provisional.difficulty;
  const SHX = BALANCE.shop;
  console.log(`\n재화 경제 (GDD 32-1 11번, 사람형 봇, 권장 ★ 몸 × ${DR}원정 4바퀴): 골드 ★당 +${DX.goldPerStar * 100}%·연속당 +${DX.streak.goldPerClear * 100}%(최대 +${DX.streak.goldMaxBonus * 100}%), 먹이·노력치 ★당 +${DX.rewardPerStar * 100}%·연속당 +${DX.streak.foodPerClear * 100}%, 적 연속당 +${DX.streak.enemyPerClear * 100}%`);
  const econ: Record<string, Row> = {};
  for (let tier = 0; tier < MAX_DIFFICULTY; tier++) {
    const bodies = tier === 0 ? freshBodies : guardBodies(tier);
    if (reachedOr(tier, bodies) < CAMPAIGNS * 0.8) continue;
    const star = recommendedDifficulty(tier);
    const line: string[] = [];
    for (const streak of [0, 5, DX.streak.maxClears]) {
      const r = (econ[`${star}/${streak}`] = streak === 0 ? rows[`${tier}/${star}`]! : measure(bodies, star, tier, streak));
      line.push(`연속 ${String(streak).padStart(2)}: 골드 ${r.gold.toFixed(0).padStart(4)}·먹이 ${r.food.toFixed(1).padStart(4)}·패배 ${(r.defeat * 100).toFixed(0).padStart(3)}%`);
    }
    console.log(`  ${tier + 1}단계 몸 ★${star}  ${line.join(' | ')}`);
  }
  const g1 = econ['1/0']?.gold ?? 0;
  const g5 = econ[`${MAX_DIFFICULTY}/${DX.streak.maxClears}`]?.gold ?? 0;
  if (g1 > 0 && g5 > 0) {
    console.log(`  ★1 연속 0 골드 ${g1.toFixed(0)} → ★${MAX_DIFFICULTY} 연속 ${DX.streak.maxClears} 골드 ${g5.toFixed(0)} (${(g5 / g1).toFixed(2)}배, 목표 2배 이하) · 상점 건빵(${SHX.goldPrices['food-snack']}골드) ${(g1 / SHX.goldPrices['food-snack']!).toFixed(1)} → ${(g5 / SHX.goldPrices['food-snack']!).toFixed(1)}개/판 · 다시 뽑기권(${SHX.goldPrices.reroll}) ${(SHX.goldPrices.reroll! / g1).toFixed(1)} → ${(SHX.goldPrices.reroll! / g5).toFixed(1)}판 · 덱 칸(${SHX.deckSlotPrices[0]}) ${(SHX.deckSlotPrices[0]! / g1).toFixed(1)} → ${(SHX.deckSlotPrices[0]! / g5).toFixed(1)}판`);
    if (g5 > g1 * 2) lateFail(`재화 경제: ★${MAX_DIFFICULTY} ${DX.streak.maxClears}연속 골드 ${g5.toFixed(0)} > ★1 ${g1.toFixed(0)} 의 2배 (GDD 32-1 11번)`);
  }
}

// ── 바퀴 곡선 (GDD 134장 5, C.212): 그 단계에 갓 닿은 몸(1단계 = 새 몸)이 ★1~권장 ★ 원정을 최대 바퀴까지 끝까지 이어 돌 때(귀환 판단 없음, 사람형 봇)
//    바퀴별 완주율·완주한 몸의 끝 체력·일반 처치 시간. 두 종족 모두 (사신은 같은 흡수 봇 캠페인을 사신 세이브로 따로 돌린다).
//    목표(provisional): 1단계 ★1 = 1바퀴 완주(체력 약 절반)·2바퀴 40~60%·3바퀴 10% 미만·4바퀴 0%. 진화 한 단계마다 같은 원정에서 버티는 바퀴 +1~2, 같은 적 처치 30~40% 짧게.
//    각 단계 권장 ★ 도 비슷한 곡선 ──
if (want('laps')) {
  const LR = 3;
  const ML = BALANCE.expedition.maxLaps;
  type LapRow = { runs: number; done: number[]; hp: number[][]; nSecs: number[] };
  const lapRow = (fid: string, bodies: SaveData[], star: number, tier: number): LapRow => {
    const row: LapRow = { runs: 0, done: Array.from({ length: ML }, () => 0), hp: Array.from({ length: ML }, () => []), nSecs: [] };
    bodies.forEach((body, bi) => {
      for (let k = 0; k < LR; k++) {
        const save = structuredClone(body);
        const e = playExpedition(
          createExpedition({
            factionId: fid, difficulty: star, seed: 83000 + bi * 97 + k * 13 + tier * 7 + star * 1000, runId: nextRunId(save), hunger: 20, condition: 80,
            deck: botDeck(save.tiles, fid), risk: save.nest.risk, build: save.build, evolution: save.evolution,
          }),
          { returnAfterLap: ML, absorb: 'absorb', playBattle: (b) => void playCombatHuman(b), onLapEnd: (x) => void row.hp[x.lap - 1]!.push(x.hpFraction ?? 1) },
        );
        row.runs++;
        for (let l = 1; l <= e.lapsCompleted; l++) row.done[l - 1]!++;
        if (e.outcome !== 'defeated' && e.lapsCompleted === ML) row.hp[ML - 1]!.push(e.hpFraction ?? 1);
        for (const b of e.battles) if (b.enemyClass === 'normal' && b.won && b.lap === 1) row.nSecs.push(b.durationSeconds);
      }
    });
    return row;
  };
  const pct = (x: number) => `${(x * 100).toFixed(0)}%`.padStart(4);
  for (const fid of (process.env.LAPS_FID ?? 'hollow,shinigami').split(',')) { // LAPS_FID=hollow 로 한 종족만 (조정할 때)
    const firstAt = fid === 'hollow' ? campaignFirstAt : campaign({ factionId: fid }).firstAt;
    const fresh: SaveData[] = Array.from({ length: CAMPAIGNS }, (_, i) => { const sv = newSaveData(fid, 777 + i * 31); botTutorialRun(sv, 4242 + i); botDecks.set(sv.tiles, botDeck(sv.tiles, fid)); return sv; });
    console.log(`\n바퀴 곡선 (GDD 134장 5, ${fid}, 사람형 봇 · 그 단계에 갓 닿은 몸 × ${LR}원정 · 최대 ${ML}바퀴 끝까지): 바퀴별 완주율 (완주 몸 끝 체력) · 1바퀴 일반 처치`);
    const curves: Record<string, number[]> = {};
    for (let tier = 0; tier < MAX_DIFFICULTY; tier++) {
      // C.220: 1~3단계는 실패형 줄기(망한 진화체)를 뺀 몸 (guardBodies 와 같은 규칙)
      const bodies = tier === 0 ? fresh : (firstAt[tier] ?? []).filter((b) => tier >= MAX_TIER_INDEX || !isFailLine(b.evolution));
      if (bodies.length === 0) continue;
      for (let star = 1; star <= recommendedDifficulty(tier); star++) {
        if (star < recommendedDifficulty(tier) - 2) continue;
        const r = lapRow(fid, bodies, star, tier);
        const done = r.done.map((n) => n / Math.max(1, r.runs));
        curves[`${tier}/${star}`] = done;
        const cells = done.map((d, i) => `${i + 1}바퀴 ${pct(d)}(${r.hp[i]!.length ? avg(r.hp[i]!).toFixed(2) : ' -  '})`).join(' ');
        console.log(`  ${tier + 1}단계 ${String(bodies.length).padStart(2)}명 ★${star}${star === recommendedDifficulty(tier) ? '권장' : '    '} ${cells} · 일반 ${avg(r.nSecs).toFixed(1)}초`);
      }
    }
    // 가드 (134장 5, 표본 오차 포함): 1단계 ★1 — 1바퀴 ≥ 90%·2바퀴 25~80%(C.531, 옛 25~75%)·3바퀴 ≤ 15%·4바퀴 ≤ 5%.
    //   C.355 (GDD 210장 3 — 휴식 약화·바퀴 임시 타일 70%, 다른 손잡이로 보정 금지): 1단계 ★1 2바퀴 67 → 71% 로 옛 상한 70% 을 넘어 상한만 75% 로(2~5단계와 같은 값).
    //   2~5단계 권장 ★ — 1바퀴 ≥ 90%·2바퀴 15~75%·3바퀴 ≤ 35% (비슷한 곡선). 진화 한 단계 = 같은 ★ 에서 버티는 바퀴(완주율 합) +0.7 이상
    //   C.513 (사용자 2026-11-20 "폭주블록은 광기에 나오는거고" — 폭주 블록 가산이 컨디션 → 리스크 게이지 비율로, 밸런스 보정 금지): 2단계 권장 ★2 2바퀴 33 → 18% 로 옛 하한 25% 밑이라 2~5단계 하한만 15% 로(1단계 ★1 은 25% 그대로)
    const laps = (c: number[]) => c.reduce((a, b) => a + b, 0);
    for (let tier = 0; tier < MAX_DIFFICULTY; tier++) {
      const rec = recommendedDifficulty(tier);
      const c = curves[`${tier}/${rec}`];
      if (!c) continue;
      const bad = tier === 0
        // C.531 (GDD 6-7 v6.161 사용자 2026-11-23 등장 제한 완화 — ★1~2 일반 칸에 혈·독·허무 적 기본 0.1, 다른 손잡이로 보정하지 않음): 1단계 ★1 2바퀴 72 → 77% 로 옛 상한 75% 를 넘어 상한만 80% 로 (C.355 와 같은 처리, 전후 기록 dev-log C.531)
        ? [c[0]! < 0.9 && '1바퀴 < 90%', (c[1]! < 0.25 || c[1]! > 0.8) && '2바퀴 25~80% 밖', c[2]! > 0.15 && '3바퀴 > 15%', c[3]! > 0.05 && '4바퀴 > 5%']
        : [c[0]! < 0.9 && '1바퀴 < 90%', (c[1]! < 0.15 || c[1]! > 0.75) && '2바퀴 15~75% 밖', c[2]! > 0.35 && '3바퀴 > 35%'];
      if (bad.some(Boolean)) failAt(tier, `바퀴 곡선(${fid}): ${tier + 1}단계 권장 ★${rec} ${c.map((x) => pct(x).trim()).join('/')} — ${bad.filter(Boolean).join(', ')} (GDD 134장 5)`);
      const up = curves[`${tier + 1}/${rec}`];
      if (up && laps(up) - laps(c) < 0.7) failAt(tier + 1, `바퀴 곡선(${fid}): ★${rec} 에서 ${tier + 2}단계 몸 ${laps(up).toFixed(1)}바퀴 − ${tier + 1}단계 몸 ${laps(c).toFixed(1)}바퀴 < 0.7 (GDD 134장 5: 진화 한 단계 +1~2바퀴)`);
    }
    console.log(`  버티는 바퀴(완주율 합): ${Object.entries(curves).map(([k, c]) => `${Number(k.split('/')[0]) + 1}단계★${k.split('/')[1]} ${laps(c).toFixed(1)}`).join(' · ')}`);
  }
}

// ── 미로 (GDD 6-17 v6.311~, C.609 — 옛 갈래 지도 C.597 구간 자리): 일반 모험 = 사각 미로 한 판. 그 단계에 갓 닿은 몸(1단계 = 새 몸)이 권장 ★ 미로를
//    봇 카드 고르기(기척 힌트만 봄 — botBranchPick) · 자동(갈림길 무작위)으로 끝까지 — 클리어·패배·귀환(휴식 칸·체크포인트, 체력 < 50%) 비율,
//    한 판 시간(걷기 + 전투), 분당 얻은 골드·먹이·붕옥 재료(일반 승리 × 일반 확률 + 강적 승리 × 강적 개수). 비교 = 같은 몸의 바퀴 원정(4바퀴 귀환 계획, 사람형 봇) —
//    바퀴 1개 시간 = 걸린 시간 ÷ 간 바퀴(끝 바퀴는 칸 비율만큼). 가드(provisional — 사용자 v6.312 '한 판 = 모험 3~4바퀴 도는 시간'):
//    ① 모든 판이 끝남 · 밟은 칸이 이어진 길 ② 봇 고르기 클리어한 판 시간 = 바퀴 n개, 단계 평균 2.8~4.5 ③ 분당 얻은 골드 = 바퀴 원정의 0.6~1.75배(C.644 — 옛 1.6)·붕옥 재료 0.6~1.6배
//    ④ 봇 고르기 패배율 ≤ 같은 몸 바퀴 원정 패배율 + 25%p(C.727 — 옛 20%p) · 클리어 ≤ 97% (C.597 의 절대 클리어 35~95% 대신 — 2단계 몸은 ★2 바퀴 원정에서도 66% 패배라 미로만의 문제가 아님:
//    죽는 칸은 대부분 중간 일반 전투, 보스 아님 — C.609 측정).
//    이렇게 이해했다: '분당'은 얻은 양(패배로 잃기 전) — 패배 확률이 두 방식에서 달라(미로는 휴식·보스 앞까지 이어 가고 바퀴는 바퀴마다 귀환 판단) 지킨 양으로 재면
//    보상 속도가 아니라 생존율 차이를 잰다. 한 판 시간은 끝까지 간(클리어) 판으로 잰다 ──
if (want('branch')) {
  const BR = 3;
  const HD = BALANCE.provisional.hogyokuDrops;
  type BrRow = { runs: number; clear: number; lost: number; back: number; secs: number[]; clearSecs: number[]; laps: number[]; gold: number[]; food: number[]; mats: number[]; battles: number[]; cards: number[]; tilesGot: number[]; tilesUsed: number[]; rooms: number[] };
  const brRow = (bodies: SaveData[], star: number, tier: number, mode: 'pick' | 'auto' | 'laps'): BrRow => {
    const row: BrRow = { runs: 0, clear: 0, lost: 0, back: 0, secs: [], clearSecs: [], laps: [], gold: [], food: [], mats: [], battles: [], cards: [], tilesGot: [], tilesUsed: [], rooms: [] };
    bodies.forEach((body, bi) => {
      for (let k = 0; k < BR; k++) {
        const save = structuredClone(body);
        const e = playExpedition(
          createExpedition({
            factionId: 'hollow', difficulty: star, seed: 91000 + bi * 97 + k * 13 + tier * 7 + star * 1000, runId: nextRunId(save), hunger: 20, condition: 80,
            deck: botDeck(save.tiles, 'hollow'), risk: save.nest.risk, build: save.build, evolution: save.evolution,
            ...(mode === 'laps' ? {} : { branch: { auto: mode === 'auto' } }),
          }),
          { returnAfterLap: 4, minContinueHp: HUMAN_CONTINUE_HP, absorb: 'absorb', playBattle: (b) => void playCombatHuman(b) },
        );
        row.runs++;
        if (e.phase !== 'ended') failures.push(`미로: ${tier + 1}단계 ★${star} ${mode} 판이 끝나지 않음 (${e.phase})`);
        if (e.branch) {
          const m = branchMapOf(e)!;
          const v = e.branch.visited;
          if (v[0] !== m.start || v.some((id, i) => i > 0 && !m.cells[v[i - 1]!]!.next.includes(id))) failures.push(`미로: 밟은 칸이 이어진 길이 아님 (${v.join('>')})`);
          row.cards.push(e.branch.cards.length);
          row.tilesUsed.push(e.branch.picked.length);
          row.rooms.push(e.branch.rooms?.length ?? 0);
        }
        if (e.endReason === 'map-clear') row.clear++;
        else if (e.outcome === 'defeated') row.lost++;
        else row.back++;
        const sec = e.elapsedSeconds + e.battles.reduce((a, b) => a + b.durationSeconds, 0);
        row.secs.push(sec);
        if (e.endReason === 'map-clear') row.clearSecs.push(sec);
        row.laps.push(e.lapsCompleted + (e.lap > e.lapsCompleted ? e.pos / BALANCE.expedition.loopTiles : 0));
        const sm = summarize(e);
        row.gold.push(sm.keptGold + sm.lostGold);
        row.food.push(sm.keptFood.length + sm.lostFood.length);
        const won = (c: string) => e.battles.filter((x) => x.won && (c === 'normal' ? x.enemyClass === 'normal' : x.enemyClass === c)).length;
        row.mats.push(won('normal') * HD.normalChance + won('elite') * HD.eliteCount);
        row.battles.push(e.battles.length);
        row.tilesGot.push(e.outcome === 'defeated' ? 0 : e.acquired.length); // 패배면 이번 판 얻은 것 잃음
      }
    });
    return row;
  };
  const pc = (n: number, d: number) => `${((n / Math.max(1, d)) * 100).toFixed(0)}%`.padStart(4);
  const perMin = (xs: number[], secs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1e-9, secs.reduce((a, b) => a + b, 0) / 60);
  console.log(`\n미로 (GDD 6-17, hollow, 사람형 봇 · 그 단계에 갓 닿은 몸 × ${BR}판 · 권장 ★ · 기본 ${BALANCE.provisional.maze.size.join('×')}): 클리어/패배/귀환 · 한 판 분(= 바퀴 n개) · 분당 얻은 골드·먹이·붕옥 재료(잃기 전) · 전투·카드 수 (비교 = 바퀴 원정 4바퀴 귀환 계획)`);
  const fresh: SaveData[] = Array.from({ length: CAMPAIGNS }, (_, i) => { const sv = newSaveData('hollow', 777 + i * 31); botTutorialRun(sv, 4242 + i); botDecks.set(sv.tiles, botDeck(sv.tiles, 'hollow')); return sv; });
  const lapsEqs: number[] = [];
  for (let tier = 0; tier < MAX_DIFFICULTY - 1; tier++) {
    const bodies = tier === 0 ? fresh : (campaignFirstAt[tier] ?? []).filter((b) => !isFailLine(b.evolution));
    if (bodies.length === 0) continue;
    const star = recommendedDifficulty(tier);
    const laps = brRow(bodies, star, tier, 'laps');
    const lapSec = laps.secs.reduce((a, b) => a + b, 0) / Math.max(1e-9, laps.laps.reduce((a, b) => a + b, 0));
    for (const mode of ['pick', 'auto', 'laps'] as const) {
      const r = mode === 'laps' ? laps : brRow(bodies, star, tier, mode);
      const name = { pick: '미로·봇 고르기', auto: '미로·자동   ', laps: '바퀴 원정   ' }[mode];
      const min = avg(r.secs) / 60;
      const gMin = perMin(r.gold, r.secs);
      const mMin = perMin(r.mats, r.secs);
      console.log(`  ${tier + 1}단계 ${String(bodies.length).padStart(2)}명 ★${star} ${name} ${mode === 'laps' ? '  -  ' : `클리어 ${pc(r.clear, r.runs)}`} 패배 ${pc(r.lost, r.runs)} 귀환 ${pc(r.back, r.runs)} · ${min.toFixed(1)}분(바퀴 ${(avg(r.secs) / lapSec).toFixed(1)}개) · 분당 골드 ${gMin.toFixed(0)}·먹이 ${perMin(r.food, r.secs).toFixed(2)}·재료 ${mMin.toFixed(2)} · 전투 ${avg(r.battles).toFixed(1)}${mode === 'laps' ? ` · 바퀴 1개 ${(lapSec / 60).toFixed(2)}분` : ` · 카드 ${avg(r.cards).toFixed(1)}`}`);
      if (mode !== 'pick') continue;
      const lapsEq = avg(r.clearSecs.length ? r.clearSecs : r.secs) / lapSec;
      lapsEqs.push(lapsEq);
      const gRatio = gMin / Math.max(1e-9, perMin(laps.gold, laps.secs));
      const mRatio = mMin / Math.max(1e-9, perMin(laps.mats, laps.secs));
      // 골드 상한 1.6 → 1.75 (C.644): 첫 갈림길 규칙(forkFrom 1)으로 지도 모양이 바뀌어 1단계 ★1 이 1.58 → 1.66배(10판 측정). 차이 = 지도마다 있는 강적 골드
      //   (★1 바퀴 원정은 강적 0) — 보물·보스·갈림길 골드를 0 까지 내려도 1.65~1.69 로 거의 안 움직여 기준을 올림. 2·3단계는 1.2~1.3배 그대로
      if (gRatio < 0.6 || gRatio > 1.75) failures.push(`미로: ${tier + 1}단계 ★${star} 분당 얻은 골드 바퀴 원정의 ${gRatio.toFixed(2)}배 — 0.6~1.75 밖 (maze.bossGoldScale·weights.treasure)`);
      if (mRatio < 0.6 || mRatio > 1.6) failures.push(`미로: ${tier + 1}단계 ★${star} 분당 얻은 붕옥 재료 바퀴 원정의 ${mRatio.toFixed(2)}배 — 0.6~1.6 밖`);
      // 패배 문턱 +20%p → +25%p (C.727, 기준만 갱신 — automation 3장): 첫 갈림길 3걸음째(forkFrom 1 → 3)로 미로 모양(시드별 지도)이 바뀌어 2단계 ★2 표본 90판이
      //   봇 고르기 81 → 88%·자동 90 → 83% (둘 평균 85.5% 그대로 — 표본 잡음, 옛 값도 자동은 이미 문턱 밖). 바퀴 원정 63% · 전투 수치 그대로
      if (r.lost / r.runs > laps.lost / laps.runs + 0.25) failures.push(`미로: ${tier + 1}단계 권장 ★${star} 봇 고르기 패배 ${pc(r.lost, r.runs).trim()} > 바퀴 원정 ${pc(laps.lost, laps.runs).trim()} + 25%p (maze.restHeal·weights.rest·bossScale)`);
      if (r.clear / r.runs > 0.97) failures.push(`미로: ${tier + 1}단계 권장 ★${star} 봇 고르기 클리어 ${pc(r.clear, r.runs).trim()} > 97% (너무 쉬움)`);
      // 타일 소모품 (GDD 6-17 v6.314, C.611 — 참고·가드 없음): 한 판에 가져가 쓰는 타일 vs 지켜 온 타일(귀환·클리어) · 특수 방 수
      const net = avg(r.tilesGot) - avg(r.tilesUsed);
      console.log(`    → 타일: 쓰는 ${avg(r.tilesUsed).toFixed(1)}장 · 얻는 ${avg(r.tilesGot).toFixed(1)}장(지킨 것) · 한 판 ${net >= 0 ? '+' : ''}${net.toFixed(1)}장 · 특수 방 ${avg(r.rooms).toFixed(1)}번${net < 0 ? ` — 보유 ${BALANCE.provisional.maze.picksMax * 4}장이면 약 ${Math.floor((BALANCE.provisional.maze.picksMax * 4) / -net)}판 뒤 바닥(뽑기·상인 제외)` : ''}`);
      console.log(`    → 봇 고르기: 클리어한 판 = 바퀴 ${lapsEq.toFixed(1)}개 · 분당 얻은 골드 ${gRatio.toFixed(2)}배 · 분당 얻은 재료 ${mRatio.toFixed(2)}배 (바퀴 원정 대비)`);
    }
  }
  const meanLaps = avg(lapsEqs);
  console.log(`  한 판 길이(봇 고르기 클리어한 판, 단계 평균) = 바퀴 ${meanLaps.toFixed(1)}개 (목표 3~4, 가드 2.8~4.5)`);
  if (lapsEqs.length && (meanLaps < 2.8 || meanLaps > 4.5)) failures.push(`미로: 한 판 = 바퀴 ${meanLaps.toFixed(1)}개(단계 평균) — 2.8~4.5 밖 (maze.size·contentChance)`);
}

// ── 사냥터 (C.53, GDD 24-2 → C.75 32-1 6번): 강도는 난이도로 일원화(모두 ×1). 새로 열린 사냥터는 먹이가 기본 사냥터보다 좋은지만 본다 ──
// C.555 (GDD 4-5 v6.232 모험 먹이 = 확률 × foodRate, 상한 없음): 출처별 독립 굴림이 돌아와 사냥터마다 개수가 다시 다르지만 배율 0.15 로 원정당 1~2개라
// 실측 개수 비교(옛 C.53 '개수 > 기본')는 표본 잡음이 커서, 사냥터 표의 기대 먹이(일반 적 확률·강적 1 + 추가 확률) > 기본 과 강적 특식 몫 > 기본(C.550)으로 본다(개수·특식 수는 참고 출력)
const tableFood = (t: { normalDropChance: number; eliteExtraChance: number }): number => t.normalDropChance + (1 + t.eliteExtraChance);
const eliteSpecialShare = (t: { normalTable: Record<string, number>; eliteTable: Record<string, number> }): number => {
  const all = Object.values(t.eliteTable).reduce((a, w) => a + w, 0);
  const sp = Object.entries(t.eliteTable).filter(([id]) => !(id in BALANCE.provisional.food.normalTable)).reduce((a, [, w]) => a + w, 0);
  return all > 0 ? sp / all : 0;
};
if (want('grounds')) {
  const GR = 3;
  console.log(`\n사냥터 (사람형 봇, 그 단계에 갓 닿은 세이브 × ${GR}원정, 권장 ★, 4바퀴 귀환·흡수) — 강도는 ×1(난이도로 일원화), 먹이만 다르다`);
  for (const tier of [...new Set(GROUNDS.map((g) => g.unlockTierIndex))].filter((t) => t > 0)) {
    const bodies = guardBodies(tier);
    const rows: Record<string, { win: number; defeat: number; food: number }> = {};
    for (const g of GROUNDS.filter((x) => x.unlockTierIndex <= tier)) {
      let battles = 0, wins = 0, defeated = 0, food = 0, special = 0, runs = 0;
      bodies.forEach((body, bi) => {
        for (let k = 0; k < GR; k++) {
          const save = structuredClone(body);
          const e = playExpedition(
            createExpedition({
              factionId: 'hollow', groundId: g.id, seed: 50000 + bi * 97 + k * 13 + tier, runId: nextRunId(save), hunger: 20, condition: 80,
              deck: botDeck(save.tiles, 'hollow'), risk: save.nest.risk, build: save.build, evolution: save.evolution,
            }),
            { returnAfterLap: 4, minContinueHp: HUMAN_CONTINUE_HP, absorb: 'absorb', playBattle: (b) => void playCombatHuman(b) },
          );
          runs++;
          battles += e.battles.length;
          wins += e.battles.filter((b) => b.won).length;
          if (e.outcome === 'defeated') defeated++;
          food += e.foodLoot.length;
          special += e.foodLoot.filter((a) => !(a.food in BALANCE.provisional.food.normalTable) && a.food !== 'snack').length;
        }
      });
      rows[g.id] = { win: battles ? wins / battles : 0, defeat: runs ? defeated / runs : 0, food: runs ? food / runs : 0 };
      console.log(`  ${tier + 1}단계 몸 ${String(bodies.length).padStart(2)}명 · ${g.id.padEnd(10)} (주 속성 ${g.elements.join('·')}): 전투 승률 ${(rows[g.id]!.win * 100).toFixed(1)}% · 원정 패배 ${(rows[g.id]!.defeat * 100).toFixed(0)}% · 먹이 ${rows[g.id]!.food.toFixed(1)}개/원정(특식 ${(runs ? special / runs : 0).toFixed(2)}) · 강적 특식 몫 ${(eliteSpecialShare(g.food) * 100).toFixed(1)}%`);
    }
    const base = rows[GROUNDS[0]!.id]!;
    for (const g of GROUNDS.filter((x) => x.unlockTierIndex === tier)) {
      const r = rows[g.id]!;
      if (reachedOr(tier, bodies) < CAMPAIGNS * 0.8) failAt(tier, `사냥터 ${g.id}: ${tier + 1}단계 몸 ${bodies.length}/${CAMPAIGNS}`);
      if (g.strength.hp !== 1 || g.strength.attack !== 1) failAt(tier, `사냥터 ${g.id}: 강도 ×${g.strength.hp}·×${g.strength.attack} — C.75 부터 난이도로 일원화(×1)`);
      // C.212 (GDD 134장 5): 권장 ★ 2바퀴가 고비라 기본 사냥터도 체력 ${HUMAN_CONTINUE_HP * 100}% 봇 패배가 약 60% — 절대 45% 대신 기본 사냥터 + 10%p 와 비교
      // C.915: + 10%p → + 12%p — 먹이 확률 0.15 → 0.07(전투 수치 그대로)로 먹이 굴림 난수 흐름이 바뀌어 3단계 canyon 65%(기본 58%) → 67%(기본 56%) — 경계 흔들림이라 여유만 넓힘
      if (r.defeat > base.defeat + 0.12) failAt(tier, `사냥터 ${g.id}: ${tier + 1}단계 몸 원정 패배 ${(r.defeat * 100).toFixed(0)}% > 기본 사냥터 ${(base.defeat * 100).toFixed(0)}% + 12%p (너무 어렵다)`);
      // 옛 C.53 가드: if (r.food <= base.food) failAt(…'먹이 n개 ≤ 기본 사냥터') — C.555 배율 0.15 로 실측 개수가 작아 표 기대값으로
      if (tableFood(g.food) <= tableFood(GROUNDS[0]!.food)) failAt(tier, `사냥터 ${g.id}: 표 기대 먹이 ${tableFood(g.food).toFixed(2)} ≤ 기본 사냥터 ${tableFood(GROUNDS[0]!.food).toFixed(2)}`);
      if (eliteSpecialShare(g.food) <= eliteSpecialShare(GROUNDS[0]!.food)) failAt(tier, `사냥터 ${g.id}: 강적 특식 몫 ${(eliteSpecialShare(g.food) * 100).toFixed(1)}% ≤ 기본 사냥터 ${(eliteSpecialShare(GROUNDS[0]!.food) * 100).toFixed(1)}%`);
    }
  }
}

// ── 해방 (C.54, GDD 22-5): 5단계에 갓 닿은 몸(위 진화 봇 세이브)이 강적과 싸울 때 해방을 쓰면(봇은 게이지가 차면 바로) 승률이 얼마나 오르나 ──
// 목표(마스터 v5.13, provisional): 해방 사용 시 강적 승률 +10~15%p. 적은 그 단계에 열리는 사냥터(5단계 = 마지막 사냥터) 1~6바퀴(원정 최대) 강화.
// 1~4바퀴만 보면 해방 없이도 약 89% 라 올릴 자리가 11%p 뿐이다(dev-log C.54) — 늦은 바퀴까지 넣어 해방이 필요한 싸움을 함께 본다
if (want('liberation')) {
  const LR = 3;
  const LIB_STREAK = 5;
  const tier = BALANCE.provisional.liberation.minTierIndex;
  const bodies = guardBodies(tier);
  const ground = [...GROUNDS].filter((g) => g.unlockTierIndex <= tier).sort((a, b) => b.unlockTierIndex - a.unlockTierIndex)[0]!;
  const elites = POOL_ENEMIES.filter((e) => e.class === 'elite');
  const rate = (liberation: boolean) => {
    let wins = 0;
    let games = 0;
    let used = 0;
    let usedAt = 0;
    let uses = 0;
    bodies.forEach((body, bi) => {
      for (const base of elites) {
        for (let lap = 1; lap <= BALANCE.expedition.maxLaps; lap++) {
          for (let k = 0; k < LR; k++) {
            const params = buildCombatParams(body.build, 'hollow');
            applyEvolutionToParams(params, body.evolution, 'hollow');
            params.liberationStartGauge = liberationStartGaugeOf();
            params.liberationEnabled = liberation;
            applyDifficultyToParams(params, recommendedDifficulty(tier));
            // C.76: 기준 = 권장 ★ · 연속 LIB_STREAK(적 +25%) — 사냥터 강도 일원화 뒤 "해방이 필요한 싸움"
            const end = playCombatHuman(createCombat(70000 + bi * 1009 + lap * 101 + k * 7 + base.hpInAttacks, { enemy: scaleEnemy(base, enemyScale(lap, ground.id, recommendedDifficulty(tier), LIB_STREAK, 'elite')), params }));
            games++;
            if (end.status === 'won') wins++;
            uses += end.liberation.uses;
            if (end.liberation.usedAtTick !== null) {
              used++;
              usedAt += end.liberation.usedAtTick * end.params.tickSeconds;
            }
          }
        }
      }
    });
    return { win: games ? wins / games : 0, games, used, uses, usedAt: used ? usedAt / used : 0 };
  };
  const off = rate(false);
  const on = rate(true);
  const gain = on.win - off.win;
  const LB = BALANCE.provisional.liberation;
  console.log(`\n해방 (사람형 봇, ${tier + 1}단계 몸 ${bodies.length}명 × 강적 ${elites.length}종 × 1~${BALANCE.expedition.maxLaps}바퀴 × ${LR}판, 사냥터 ${ground.id}, ★${recommendedDifficulty(tier)} 연속 ${LIB_STREAK}) — 목표(임시): 해방 사용 시 강적 승률 +10~15%p`);
  console.log(`  해방 수치(GDD 83장): 게이지 블록당 +${LB.gaugePerBlock}, ${LB.seconds}초 동안 블록 생성 ×${LB.spawnSpeed}(전부 해방 블록), 고유 효과 공속 ×${LB.uniqueAttackSpeed}·체인 속도 ×${LB.uniqueChainSpeed}·능력치 ×${LB.uniqueStatMultiplier}, 끝날 때마다 리스크 +${LB.riskOnEnd} · 평균 사용 ${on.games ? (on.uses / on.games).toFixed(1) : 0}회/전투`);
  console.log(`  해방 없음 ${(off.win * 100).toFixed(1)}% → 해방 사용 ${(on.win * 100).toFixed(1)}% (${gain >= 0 ? '+' : ''}${(gain * 100).toFixed(1)}%p) · 해방 쓴 전투 ${on.used}/${on.games} · 평균 ${on.usedAt.toFixed(1)}초에 사용`);
  if (reachedOr(tier, bodies) < CAMPAIGNS * 0.8) lateFail(`해방: ${tier + 1}단계 몸 ${bodies.length}/${CAMPAIGNS}`);
  // 회귀 가드는 목표보다 넓게(+5~25%p): 다른 수치를 고칠 때 해방이 무의미해지거나 압도적이 되는 것만 막는다
  // C.915: 아래 문턱 +5 → +4%p — 먹이 확률 0.15 → 0.07 로 진화 봇 난수 흐름이 바뀌어 +5.1%p(31.6 → 36.7%) → +4.4%p(34.8 → 39.2%). 전투·해방 수치 그대로(경계 흔들림)
  if (gain < 0.04 || gain > 0.25) lateFail(`해방: 강적 승률 변화 ${(gain * 100).toFixed(1)}%p (가드 +4~25%p 밖)`);
}

// ── 보스전 (C.58, GDD 25-3·25-7): 보스가 나오는 스토리 장의 권장 단계에 갓 닿은 몸(위 진화 봇 세이브)으로 사람형 봇이 보스와 싸운다 ──
// 목표(마스터 25-7, provisional): 승률 50~70%. 가드는 목표보다 넓게(35~85%) — 다른 수치를 고칠 때 보스가 무의미하거나 못 깨는 벽이 되는 것만 막는다
if (want('bosses')) {
  const BR = 4;
  for (const boss of BOSSES) {
    // 측정 몸 = 보스 ★ 단계 · 사냥터 = 보스 테이블 groundId (옛 스토리 보스 화의 권장 단계·장 사냥터와 같은 값 — C.734)
    if (!boss.groundId) continue;
    const tier = boss.difficulty - 1;
    const ground = boss.groundId;
    const bodies = guardBodies(tier);
    let wins = 0;
    let games = 0;
    let secs = 0;
    let timeouts = 0;
    let phase2 = 0;
    let seals = 0;
    let summons = 0;
    let minionKills = 0;
    bodies.forEach((body, bi) => {
      for (let k = 0; k < BR; k++) {
        const params = buildCombatParams(body.build, 'hollow');
        applyEvolutionToParams(params, body.evolution, 'hollow');
        applyDifficultyToParams(params, boss.difficulty);
        params.liberationStartGauge = liberationStartGaugeOf();
        const end = playCombatHuman(createCombat(80000 + bi * 131 + k * 17, { enemy: scaleEnemy(boss.enemy, enemyScale(1, ground, boss.difficulty, 0, 'boss')), params, boss: bossSetupOf(boss.id) }));
        games++;
        if (end.status === 'won') {
          wins++;
          secs += elapsedSeconds(end);
        }
        if (end.lossReason === 'timeout') timeouts++;
        if ((end.boss?.phase ?? 1) >= 2) phase2++;
        seals += end.boss?.seals ?? 0;
        summons += end.boss?.summons ?? 0;
        minionKills += end.boss?.minionKills ?? 0;
      }
    });
    const rate = games ? wins / games : 0;
    const BX = BALANCE.provisional.boss;
    const gimmickText = boss.gimmick === 'seal' ? `seal(${BX.seal.everySeconds}초마다 ${BX.seal.cells}칸 ${BX.seal.seconds}초)`
      : boss.gimmick === 'summon' ? `summon(${BX.summon.everySeconds}초마다 졸개 1, 체력 ${BX.summon.hpInAttacks}회분, ${BX.summon.attackSeconds}초마다 ${BX.summon.attackInAttacks}회분 · 판당 ${(summons / Math.max(1, games)).toFixed(1)}마리 부름/${(minionKills / Math.max(1, games)).toFixed(1)}마리 쓰러뜨림)`
      : boss.gimmick === 'element' ? `element(${[boss.enemy.element, ...(boss.elementShifts ?? [])].join(' → ')})` : boss.gimmick;
    console.log(`\n보스전 (사람형 봇, ${tier + 1}단계에 갓 닿은 몸 ${bodies.length}명 × ${BR}판, 사냥터 ${ground}, 보스 ★${boss.difficulty}) — 목표(임시): 승률 50~70%`);
    console.log(`  ${boss.id}: 체력 ${boss.enemy.hpInAttacks}회분 · 공격 ${boss.enemy.attackInAttacks} · 페이즈 ${boss.phases.map((p) => `${p.belowHpFraction * 100}% 이하 공격 간격 ×${p.attackSecondsMult}`).join(' / ')} · 기믹 ${gimmickText} · 시간 ${BX.timeLimitSeconds}초`);
    console.log(`  승률 ${(rate * 100).toFixed(0)}% · 승리 평균 ${wins ? (secs / wins).toFixed(1) : '-'}초 · 시간 초과 ${timeouts}/${games} · 2페이즈 도달 ${phase2}/${games} · 봉인 ${(seals / Math.max(1, games)).toFixed(1)}칸/판`);
    if (reachedOr(tier, bodies) < CAMPAIGNS * 0.8) failAt(tier, `보스전 ${boss.id}: ${tier + 1}단계 몸 ${bodies.length}/${CAMPAIGNS}`);
    if (rate < 0.35 || rate > 0.85) failAt(tier, `보스전 ${boss.id}: 승률 ${(rate * 100).toFixed(0)}% (가드 35~85% 밖)`);
  }
}

// ── 사다리 가드 (레벨 디자인 v3 코딩 F, GDD 7-16 v6.445 — 옛 측정 scripts/level-ladder-1205.ts → 구간 'ladder'. 옛 '등급전'·'도전의 탑'·'특수던전' 구간(★n = n단계 캠페인 몸)을 대신한다) ──
// 칸마다 대표 몸(scripts/lib/ladder RUNGS) × 그 칸 권장 스테이지 노멀: 일반 처치 초 · 강적 승률 · 챕터 보스 승률(목표 = balance adventure.ladder). 칸 사이 체감 = 앞 칸 스테이지에서
// 다음 칸 몸이 강적 처치 −15% 또는 승률 +15%p. 1~3단계 칸은 실패, 4단계 이후 칸은 후반 보류(LATE_HOLD) 경고. 목표 미달로 기록한 칸(ladder.known)은 '목표 미달' 줄만.
// 같은 몸으로 탑(층 R — 가장 가까운 칸 몸)·요일던전 8단계·보스전/토벌전 끝 보스(쉬움·노멀·어려움)·번호 쟁탈전(No.10 갓 4단계 · No.1 등급 상)을 재는 줄도 같이
if (want('ladder')) {
  const LD = BALANCE.provisional.adventure.ladder;
  const known = new Set<string>(LD.known);
  const pct = (x: number) => `${(x * 100).toFixed(0)}%`;
  const judge = (r: Rung, key: string, ok: boolean, msg: string) => {
    if (ok) return;
    if (known.has(`${r.id}:${key}`)) { console.log(`    목표 미달(기록): ${msg}`); return; }
    failAt(r.tier, `사다리 ${msg}`);
  };
  console.log(`\n사다리 가드 (코딩 F, 사람형 봇 — 칸마다 대표 몸 × 권장 스테이지 노멀, 일반 ${LD.normalSecs[0]}~${LD.normalSecs[1]}초 · 강적 ${pct(LD.elite[0])}~${pct(LD.elite[1])} · 챕터 보스 ${pct(LD.boss[0])}~${pct(LD.boss[1])} · 칸 사이 강적 처치 −${pct(LD.step.time)} 또는 승률 +${pct(LD.step.win)}p)`);
  console.log('  칸                         스테이지(R·A)        일반 승/초      강적 승/초      챕터 보스 승/초      칸 사이(앞 칸 스테이지 강적)');
  let prev: Rung | null = null;
  for (const r of RUNGS) {
    const bodies = rungBodies(r);
    const m = measureStage(bodies, r.stage, r.boss);
    const ra = stageRA(r.stage, 'normal');
    let step = '';
    if (prev) {
      const a = measureStage(rungBodies(prev), prev.stage, null);
      const b = measureStage(bodies, prev.stage, null);
      const dt = cellSecs(a.e) > 0 ? (cellSecs(b.e) - cellSecs(a.e)) / cellSecs(a.e) : 0;
      const dw = cellWin(b.e) - cellWin(a.e);
      step = `${prev.stage} 강적 ${pct(cellWin(a.e))} ${cellSecs(a.e).toFixed(1)}초 → ${pct(cellWin(b.e))} ${cellSecs(b.e).toFixed(1)}초 (${dt <= 0 ? '' : '+'}${pct(dt)} · ${dw >= 0 ? '+' : ''}${pct(dw)}p)`;
      judge(r, 'step', dt <= -LD.step.time || dw >= LD.step.win || cellWin(a.e) >= 0.99, `${prev.id} → ${r.id} 체감: ${prev.stage} 강적 처치 ${pct(dt)} · 승률 ${dw >= 0 ? '+' : ''}${pct(dw)}p (목표 −${pct(LD.step.time)} 또는 +${pct(LD.step.win)}p)`);
    }
    const bossTxt = m.b ? `${r.boss} ${pct(cellWin(m.b))} ${cellSecs(m.b).toFixed(1)}초` : '—';
    console.log(`  ${`${r.id} ${r.name}`.padEnd(26)} ${`${r.stage}(R${ra.R}${ra.A !== 1 ? `·A${ra.A}` : ''})`.padEnd(20)} ${`${pct(cellWin(m.n))} ${cellSecs(m.n).toFixed(1)}초`.padEnd(15)} ${`${pct(cellWin(m.e))} ${cellSecs(m.e).toFixed(1)}초`.padEnd(15)} ${bossTxt.padEnd(20)} ${step}`);
    const ns = cellSecs(m.n);
    judge(r, 'normal', cellWin(m.n) >= 0.95 && ns >= LD.normalSecs[0] && ns <= LD.normalSecs[1], `${r.id} ${r.stage} 일반: ${pct(cellWin(m.n))} ${ns.toFixed(1)}초 (목표 ${LD.normalSecs[0]}~${LD.normalSecs[1]}초)`);
    judge(r, 'elite', cellWin(m.e) >= LD.elite[0] && cellWin(m.e) <= LD.elite[1], `${r.id} ${r.stage} 강적 승률 ${pct(cellWin(m.e))} (목표 ${pct(LD.elite[0])}~${pct(LD.elite[1])})`);
    if (m.b) judge(r, 'boss', cellWin(m.b) >= LD.boss[0] && cellWin(m.b) <= LD.boss[1], `${r.id} ${r.boss} 챕터 보스 승률 ${pct(cellWin(m.b))} (목표 ${pct(LD.boss[0])}~${pct(LD.boss[1])})`);
    prev = r;
  }

  // 탑 (층 R · A, 가장 가까운 칸 몸 — 강적 층 40~97% · 보스 층 20~85% · 구간 첫 층 일반 ≥ 85% 가드, 옛 탑 가드 범위 그대로)
  const TT = BALANCE.provisional.tower;
  console.log(`  탑 (층 = 곡선 ${BALANCE.provisional.adventure.content.tower.R1} × ${BALANCE.provisional.adventure.content.tower.growth}^((층−1)/${TT.floors - 1}) 에 가장 가까운 스테이지 R·A · 강적 층 ×${TT.eliteScale} · 보스 층 ×${TT.bossScale}, 층 R 에 가장 가까운 칸 몸)`);
  const towerLine: string[] = [];
  for (let n = 1; n <= TT.floors; n++) {
    if (n % 10 !== 1 && n % TT.eliteEvery !== 0) continue;
    const f = towerFloor(n);
    const r = rungForR(f.ra.R, n <= 10 ? 1 : 0); // 탑은 스토리 1장 보스(2단계 권장)를 이겨야 열려 1~10층도 2단계 몸
    const c = measureFoe(rungBodies(r), f.ra.R, f.enemy, f.kind === 'normal' ? 1 : 3, 61000 + n * 1009, f.bossId ?? undefined);
    towerLine.push(`${n}층 ${f.kind === 'boss' ? '보스' : f.kind === 'elite' ? '강적' : '일반'}(≈${stageEquivOf(f.ra.R)}${f.ra.A > 1 ? `·A${f.ra.A.toFixed(2)}` : ''}, ${r.id}) ${pct(cellWin(c))} ${cellSecs(c).toFixed(1)}초`);
    const w = cellWin(c);
    if (f.kind === 'normal' && w < 0.85) failAt(r.tier, `탑 ${n}층 일반 승률 ${pct(w)} < 85% (${r.id})`);
    if (n <= 10 && f.kind !== 'normal') continue; // 1~10층 강적·보스 = 한 칸 위 몸이라 참고만 (옛 탑 가드와 같다)
    if (f.kind === 'elite' && (w < 0.4 || w > 0.97)) failAt(r.tier, `탑 ${n}층 강적 승률 ${pct(w)} (가드 40~97% 밖, ${r.id})`);
    if (n === TT.floors && (w < LD.boss[0] || w > LD.boss[1])) failAt(r.tier, `탑 ${n}층 보스 승률 ${pct(w)} (목표 ${pct(LD.boss[0])}~${pct(LD.boss[1])} — 챕터 보스 기준, ${r.id})`);
    else if (f.kind === 'boss' && (w < 0.2 || w > 0.85)) failAt(r.tier, `탑 ${n}층 보스 승률 ${pct(w)} (가드 20~85% 밖, ${r.id})`);
  }
  for (let i = 0; i < towerLine.length; i += 4) console.log(`    ${towerLine.slice(i, i + 4).join(' · ')}`);

  // 요일던전 8단계 (그 단계 기준 스테이지 칸 몸 — 한 입장 = 일반·일반·강적 체력 이어감, 목표 85% · 가드 ≥ 70%)
  const dayStart = dayStartOf(Date.UTC(2026, 10, 30, 3));
  const dline: string[] = [];
  for (let lv = 1; lv <= DAILY_LEVELS; lv++) {
    const R = dailyRA(lv).R;
    const r = rungForR(R);
    let wins = 0, games = 0;
    for (const id of DAILY_DUNGEONS) {
      const enemies = dailyEnemies(id, lv, dayStart);
      rungBodies(r).forEach((body, bi) => {
        let hp = 1, ok = true;
        enemies.forEach((e, ei) => {
          if (!ok) return;
          const end = playCombatHuman(createSpecialCombat(e, R, body.params(R), 71000 + lv * 7919 + DAILY_DUNGEONS.indexOf(id) * 1009 + bi * 131 + ei * 3, hp));
          if (end.status !== 'won') ok = false; else hp = hpFractionAfter(end);
        });
        games++;
        if (ok) wins++;
      });
    }
    const w = games ? wins / games : 0;
    dline.push(`${lv}단계(≈${stageEquivOf(R)}, ${r.id}) ${pct(w)}`);
    if (w < 0.7) failAt(r.tier, `요일던전 ${lv}단계 한 입장 승률 ${pct(w)} < 70% (${r.id}, 목표 85%)`);
  }
  console.log(`  요일던전 8단계 (한 입장 = 3판, 목표 85%): ${dline.join(' · ')}`);

  // 보스전·토벌전 끝 보스 (노멀 권장 스테이지 칸 몸 — 쉬움·노멀·어려움, 참고. 벽(유하바하) = 0% 목표)
  const bline: string[] = [];
  for (const e of bossRushEntries()) {
    const rn = rungForR(bossRushDiffRA(e, 2).R);
    const cells = [1, 2, 3].map((d) => { const ra = bossRushDiffRA(e, d); return measureFoe(rungBodies(rn), ra.R, bossRushEnemy(e, d), 3, 73000 + e.index * 7919 + d * 31, e.id); });
    bline.push(`${e.def.name['*'] ?? e.id}(노멀 ≈${stageEquivOf(bossRushDiffRA(e, 2).R)}, ${rn.id}) ${cells.map((c) => pct(cellWin(c))).join('/')}`);
  }
  console.log(`  보스전 (쉬움/노멀/어려움, 참고): ${bline.join(' · ')}`);
  const rline: string[] = [];
  for (const re of raidEntries()) {
    const rn = rungForR(raidDiffRA(re, 2).R);
    const cells = [1, 2, 3].map((d) => {
      const ra = raidDiffRA(re, d);
      const k = raEnemyScale(ra, 'normal');
      const base = re.boss.scale !== 1 ? scaleEnemy(re.boss.enemy, { hp: re.boss.scale, attack: re.boss.scale }) : re.boss.enemy;
      return measureFoe(rungBodies(rn), ra.R, scaleEnemy(applyBossWall(applyFoeLeaning(base, raidLeaning(re.boss.id)), re.boss.id), k), 3, 75000 + re.index * 7919 + d * 31, re.boss.id);
    });
    rline.push(`${re.id}(노멀 ≈${stageEquivOf(raidDiffRA(re, 2).R)}, ${rn.id}) ${cells.map((c) => pct(cellWin(c))).join('/')}`);
  }
  console.log(`  토벌전 끝 보스 한 판 (쉬움/노멀/어려움, 참고 — 작전 길 전투 빼고): ${rline.join(' · ')}`);

  // 번호 쟁탈전 (No.10 R ${..} → No.1, 그 번호 권장 칸 몸 — No.10 = 갓 4단계 ≥ 60% · No.1 = 등급 상 20~30%, 4단계라 후반 보류 경고)
  const K = BALANCE.provisional.adventure.content.rank;
  const kline: string[] = [];
  let above = 1; // 바로 아래 번호 승률 (번호가 올라갈수록 어려워야 한다)
  for (const h of [...RANK_HOLDERS].reverse()) {
    const ra = holderRA(h);
    const r = rungForHolder(h);
    const c = measureHolder(h, 8, 9000 + h.rank * 100); // 상대 규칙을 켜고 (GDD 11-2) — 자세히는 scripts/rank-rules-check.ts
    if (cellWin(c) > above + 0.02) failAt(3, `번호 쟁탈전 No.${h.rank} 승률 ${pct(cellWin(c))} — 바로 아래 번호(${pct(above)})보다 쉬움`);
    above = cellWin(c);
    kline.push(`No.${h.rank}(R${ra.R.toFixed(0)}·A${ra.A.toFixed(2)}, ${r.id}) ${pct(cellWin(c))}`);
    if (h.rank === 10 && cellWin(c) < 0.6) failAt(3, `번호 쟁탈전 No.10 승률 ${pct(cellWin(c))} < 60% (${r.id})`);
    if (h.rank === 1 && (cellWin(c) < 0.2 || cellWin(c) > 0.3)) failAt(3, `번호 쟁탈전 No.1 승률 ${pct(cellWin(c))} (목표 20~30%, ${r.id})`);
  }
  console.log(`  번호 쟁탈전 (No.10 R${K.bottomR} → No.1 R${K.topR}·A${K.topA}): ${kline.join(' · ')}`);
}

// ── 숨은 피해 성향 (C.576, GDD 8-1 v6.265·v6.266 — 참고 지표, 가드 없음): 보스전 보스·토벌전 끝 보스를 권장 ★ 몸(★1 = 2단계)으로 두 번 싸운다 —
//    '문턱 아래' = 봇 몸 그대로, '문턱 위' = 같은 몸에 성향이 막는 능력치(방어·정신력·체력) 노력치 + 능력치 하나 상한 × investShare(맥스의 절반 안쪽). 같은 화력(힘·지능·블록 그대로).
//    목표 = 아래 약 30% · 위 70% 이상. 성향·문턱은 화면에 없다(엔진만) ──
if (want('leanings')) {
  const FL = BALANCE.provisional.foeLeaning;
  const LR = 4;
  const pct = (x: number) => `${(x * 100).toFixed(0)}%`;
  const paramsOf = (body: SaveData, stat: StatId | null) => {
    const params = buildCombatParams(body.build, 'hollow');
    const e = cloneEvolution(body.evolution);
    if (stat) e.ev[stat] = Math.min(evCapsOf(e).perStatOf[stat], e.ev[stat] + Math.floor(evCapsOf(e).perStatOf[stat] * FL.investShare));
    applyEvolutionToParams(params, e, 'hollow');
    params.liberationStartGauge = liberationStartGaugeOf();
    return params;
  };
  const statOf = (body: SaveData, stat: StatId, up: boolean) => {
    const e = cloneEvolution(body.evolution);
    if (up) e.ev[stat] = Math.min(evCapsOf(e).perStatOf[stat], e.ev[stat] + Math.floor(evCapsOf(e).perStatOf[stat] * FL.investShare));
    return currentStats(e, 'hollow')[stat];
  };
  const play = (label: string, kind: keyof typeof LEANING_STAT, star: number, enemyOf: () => EnemyDef, bossId: string, seed: number, R: number) => {
    const bodies = star === 1 ? guardBodies(1) : guardBodies(star - 1);
    const stat = LEANING_STAT[kind];
    const rate = (up: boolean) => {
      let wins = 0;
      let games = 0;
      bodies.forEach((body, bi) => {
        for (let k = 0; k < LR; k++) {
          const end = playCombatHuman(createSpecialCombat(enemyOf(), R, paramsOf(body, up ? stat : null), seed + bi * 131 + k * 17, 1, bossId));
          games++;
          if (end.status === 'won') wins++;
        }
      });
      return games ? wins / games : 0;
    };
    const avg = (up: boolean) => bodies.reduce((a, b) => a + statOf(b, stat, up), 0) / Math.max(1, bodies.length);
    console.log(`  ${label} ★${star} [${kind} → ${stat}] (${star === 1 ? 2 : star}단계 몸 ${bodies.length}명 × ${LR}판): 아래 ${pct(rate(false))} (${stat} 평균 ${avg(false).toFixed(0)}) · 위 ${pct(rate(true))} (${stat} 평균 ${avg(true).toFixed(0)})`);
  };
  console.log(`\n숨은 피해 성향 (C.576 참고 — 목표 아래 약 30% · 위 70% 이상, 위 = 그 능력치 노력치 + 능력치 하나 상한 × ${FL.investShare})`);
  for (const e of bossRushEntries()) {
    const L = FL.bossRush[e.id];
    if (!L) {
      // 성향 없는 보스 (C.582 후속 — 입문 보스 그랜드 피셔, GDD 8-1 v6.272): 같은 몸 그대로의 승률만
      const star = e.def.star;
      const bodies = star === 1 ? guardBodies(1) : guardBodies(star - 1);
      let wins = 0;
      let games = 0;
      bodies.forEach((body, bi) => {
        for (let k = 0; k < LR; k++) {
          const end = playCombatHuman(createSpecialCombat(bossRushEnemy(e, 2), bossRushDiffRA(e, 2).R, paramsOf(body, null), 91000 + e.index * 7919 + bi * 131 + k * 17, 1, e.id));
          games++;
          if (end.status === 'won') wins++;
        }
      });
      console.log(`  보스전 ${e.def.name['*'] ?? e.id} ★${star} [성향 없음] (${star === 1 ? 2 : star}단계 몸 ${bodies.length}명 × ${LR}판): 승률 ${pct(games ? wins / games : 0)}`);
      continue;
    }
    play(`보스전 ${e.def.name['*'] ?? e.id}`, L.kind, e.def.star, () => bossRushEnemy(e, 2), e.id, 91000 + e.index * 7919, bossRushDiffRA(e, 2).R); // 노멀 (코딩 F)
  }
  for (const r of raidEntries()) {
    const RL = raidLeaning(r.boss.id);
    if (!RL) continue;
    const star = r.boss.star;
    const ra = raidDiffRA(r, 2);
    const k = raEnemyScale(ra, 'normal');
    const base = r.boss.scale !== 1 ? scaleEnemy(r.boss.enemy, { hp: r.boss.scale, attack: r.boss.scale }) : r.boss.enemy;
    play(`토벌전 ${r.id} 끝 보스 ${r.boss.name['*'] ?? r.boss.id}`, RL.kind, star, () => scaleEnemy(applyBossWall(applyFoeLeaning(base, RL), r.boss.id), { hp: k.hp, attack: k.attack }), r.boss.id, 93000 + r.index * 7919, ra.R);
  }
  // 지금 스펙으로는 못 잡는 보스 (GDD 6-16 v6.268, C.576 — 목표 승률 0%): 4단계 몸마다 '최고 스펙' — 노력치 3200 을 여러 배분으로(가장 잘 이긴 배분),
  // 전설 ★4 +5 장비 4칸 + 고유 무기 최대 강화·전설 각인(강적) 3칸(방어구 왕건 기본 + 랜덤 체력 · 장신구 3 = 사신대행증 기본 힘 + 랜덤 치명 — C.657 GDD 9-1 v6.384, 전설 특화 옵션 미구현), 해방 게이지 가득으로 시작. 계승분은 3200 안이라 따로 없다
  const LG = 'legendary' as const;
  const mkGear = (legend: string, keys: string[]) => ({ legend, stats: legendOptsLines(getGearLegend(legend)!.kind, keys.map((key) => ({ key, q: 1, up: BALANCE.provisional.gear.legendOpts.maxUp }))), plus: 0 }); // 전설 = 고유 효과 + 공통 3줄 최고 굴림·최대 강화
  // 무기 = 고유 무기 네 부위 최대 강화(손잡이 속도·코등이 장착 블록 몫·칼날 피해) + 전설 각인석 칸 가득(힘 — C.661 각인석 6종, 옛 강적·보스 피해 각인 삭제)
  const WP = BALANCE.provisional.weapon;
  const bestWeapon = weaponCarryItems({ parts: { handle: WP.maxLevel, guard: WP.maxLevel, blade: WP.maxLevel,  }, engraves: Array.from({ length: WP.engraveSlots }, () => engraveId('atk', LG)) }, { tierIndex: MAX_TIER_INDEX, formId: null }, 'hollow');
  const bestGear = carryOfItems([...bestWeapon, mkGear('lg-ouken', ['hp', 'def', 'spr']), mkGear('lg-soul-king-body', ['atk', 'crit', 'aspd']), mkGear('lg-hair-bells', ['atk', 'crit', 'aspd']), mkGear('lg-medallion', ['atk', 'crit', 'aspd'])]);
  const ALLOC: StatId[][] = [['atk', 'aspd', 'hp', 'def', 'spr', 'int', 'bspd'], ['atk', 'aspd', 'def', 'hp', 'spr', 'int', 'bspd'], ['atk', 'hp', 'aspd', 'spr', 'def', 'int', 'bspd'], ['int', 'bspd', 'hp', 'spr', 'def', 'atk', 'aspd'], ['atk', 'int', 'aspd', 'hp', 'def', 'spr', 'bspd']];
  const maxBody = (body: SaveData, order: StatId[]) => {
    const e = cloneEvolution(body.evolution);
    e.ev = zeroStats();
    delete e.carry;
    const cap = evCapsOf(e);
    let left = cap.total;
    for (const st of order) { const v = Math.min(left, cap.perStatOf[st]); e.ev[st] = v; left -= v; }
    const params = buildCombatParams(body.build, 'hollow');
    applyEvolutionToParams(params, e, 'hollow');
    applyGearToParams(params, bestGear, true);
    params.liberationStartGauge = BALANCE.provisional.liberation.gaugeMax;
    return params;
  };
  // 못 잡는 보스 = 가장 쉬운 난이도(쉬움)로 재도 0% (코딩 F: 보스전·토벌전 쉬움·노멀·어려움)
  const wallTargets: { label: string; star: number; R: number; enemyOf: () => EnemyDef; bossId: string }[] = [];
  for (const e of bossRushEntries()) if (FL.wall[e.id]) wallTargets.push({ label: `보스전 ${e.def.name['*'] ?? e.id} 쉬움`, star: e.def.star, R: bossRushDiffRA(e, 1).R, enemyOf: () => bossRushEnemy(e, 1), bossId: e.id });
  for (const r of raidEntries()) if (FL.wall[r.boss.id]) {
    const ra = raidDiffRA(r, 1);
    const k = raEnemyScale(ra, 'normal');
    const base = r.boss.scale !== 1 ? scaleEnemy(r.boss.enemy, { hp: r.boss.scale, attack: r.boss.scale }) : r.boss.enemy;
    wallTargets.push({ label: `토벌전 ${r.id} 끝 보스 ${r.boss.name['*'] ?? r.boss.id} 쉬움`, star: r.boss.star, R: ra.R, enemyOf: () => scaleEnemy(applyBossWall(applyFoeLeaning(base, raidLeaning(r.boss.id)), r.boss.id), { hp: k.hp, attack: k.attack }), bossId: r.boss.id });
  }
  for (const t of wallTargets) {
    const bodies = guardBodies(MAX_TIER_INDEX);
    const rows = ALLOC.map((order, ai) => {
      let wins = 0;
      let games = 0;
      let left = 0;
      bodies.forEach((body, bi) => {
        for (let k = 0; k < LR; k++) {
          const end = playCombatHuman(createSpecialCombat(t.enemyOf(), t.R, maxBody(body, order), 97000 + ai * 7919 + bi * 131 + k * 17, 1, t.bossId));
          games++;
          if (end.status === 'won') wins++;
          else left += end.enemy.maxHp > 0 ? end.enemy.hp / end.enemy.maxHp : 0;
        }
      });
      return { order: order.slice(0, 3).join('·'), rate: games ? wins / games : 0, left: games - wins > 0 ? left / (games - wins) : 0 };
    });
    console.log(`  [못 잡는 보스] ${t.label} ★${t.star} — 최고 스펙 4단계 몸 ${bodies.length}명 × ${LR}판 × 배분 ${ALLOC.length}: ${rows.map((r) => `${r.order} ${pct(r.rate)}(진 판 적 체력 ${pct(r.left)} 남음)`).join(' · ')} → 가장 높은 승률 ${pct(Math.max(...rows.map((r) => r.rate)))} (목표 0%)`);
  }
  for (const [floorKey, TL] of Object.entries(FL.towerBoss)) {
    const f = towerFloor(Number(floorKey));
    if (!f.bossId || f.star > MAX_DIFFICULTY - 1) continue; // ★5 층(5단계 몸)은 탑 구간이 본다
    play(`탑 ${f.floor}층 ${f.bossId}`, TL.kind, f.star, () => f.enemy, f.bossId, 95000 + f.floor * 131, f.ra.R);
  }
}

// ── 붕옥 재료 공급 · 6번 합체 시간 (C.414 → C.425 → C.426, GDD 12-3 v6.016, 참고 지표 — 가드 없음) ──
// 재료 = 사냥 드롭(모험 전투 승리마다, 귀환 정산) + 우라하라뿐. 캠페인 봇(흡수 봇, 4바퀴 원정)의 원정 1회 일반·강적 승리 수로 드롭 기댓값을 어림한다.
// 원정 1회 시간 = 전투 시간 합 + 바퀴 × 칸 × 칸 이동 초. 필요한 원정 = 재료마다 (필요 ÷ 원정 1회 기댓값) 중 가장 큰 것(완전 개방 = 세 트랙 50강). 우라하라는 계산에서 뺀다(드문 방문 — 모자란 재료를 메우는 몫).
if (want('hogyoku')) {
  const HX = BALANCE.provisional.hogyoku;
  const D = BALANCE.provisional.hogyokuDrops;
  const ids = ['soul', 'shard', 'essence'] as const;
  const name = { soul: '윤활제', shard: '여과기', essence: '영압 결정' } as const;
  const full = Object.fromEntries(ids.map((t) => [t, trackCostSum(t, 0, HX.trackMax)])) as Record<(typeof ids)[number], number>;
  const reopen = Object.fromEntries(ids.map((t) => [t, trackCostSum(t, HX.afterFusionLevel, HX.trackMax)])) as Record<(typeof ids)[number], number>;
  const runs = campaignSaves.flatMap((x) => x.runLog.runs.filter((r) => !r.tutorial));
  const won = (cls: string) => campaignSaves.reduce((n, x) => n + x.runLog.battles.filter((b) => b.won && (cls === 'normal' ? b.enemyClass !== 'elite' && b.enemyClass !== 'boss' : b.enemyClass === cls)).length, 0);
  const battleSec = campaignSaves.reduce((n, x) => n + x.runLog.battles.reduce((m, b) => m + b.durationSeconds, 0), 0);
  const walkSec = runs.reduce((n, r) => n + r.laps * BALANCE.expedition.loopTiles * BALANCE.expedition.secondsPerTile, 0);
  const R = Math.max(1, runs.length);
  const normalPerRun = won('normal') / R;
  const elitePerRun = won('elite') / R;
  const minPerRun = (battleSec + walkSec) / R / 60;
  const dropsPerRun = normalPerRun * D.normalChance + elitePerRun * D.eliteCount;
  const wSum = ids.reduce((x, t) => x + D.weights[t], 0);
  const per = Object.fromEntries(ids.map((t) => [t, (dropsPerRun * D.weights[t]) / wSum])) as Record<(typeof ids)[number], number>;
  const runsFor = (need: Record<(typeof ids)[number], number>) => {
    const each = ids.map((t) => need[t] / Math.max(1e-9, per[t]));
    return { runs: Math.max(...each), worst: ids[each.indexOf(Math.max(...each))]!, each };
  };
  const first = runsFor(full);
  const later = runsFor(reopen);
  const hrs = (n: number) => ((n * minPerRun) / 60).toFixed(1);
  console.log(`
붕옥 재료 공급 (C.426, GDD 12-3 v6.016 — 비용 n강 = n개, 참고·가드 없음) · 트랙 하나 0→${HX.trackMax}강 = ${full.soul}개 · 합체 뒤 ${HX.afterFusionLevel}→${HX.trackMax}강 = ${reopen.soul}개 (세 트랙 같음)`);
  console.log(`  봇 원정 1회: 일반 승리 ${normalPerRun.toFixed(2)} × ${D.normalChance} + 강적 승리 ${elitePerRun.toFixed(2)} × ${D.eliteCount} = 재료 ${dropsPerRun.toFixed(2)}개 (목표 약 10, ${ids.map((t) => `${name[t]} ${per[t].toFixed(2)}`).join(' · ')}) · 약 ${minPerRun.toFixed(1)}분/원정`);
  console.log(`  완전 개방까지 원정 ${first.runs.toFixed(0)}회 ≈ ${hrs(first.runs)}시간 · 합체 뒤 다시 완전 개방 ${later.runs.toFixed(0)}회 ≈ ${hrs(later.runs)}시간 (가장 늦는 재료 ${name[first.worst]})`);
  const total = first.runs + later.runs * (TRANSCENDENTS_COUNT - 1);
  console.log(`    → 6번 합체까지 원정 약 ${total.toFixed(0)}회 ≈ ${hrs(total)}시간 (돌봄·등급전·탑 전투 시간 제외, 우라하라 빼고)`);
}

if (lateKnown.length > 0) console.log(`\n후반 목표 미달(기록, C.908) ${lateKnown.length}건:\n- ${lateKnown.join('\n- ')}`);
if (lateHeld.length > 0) console.warn(`\n후반 보류(45-6) — 4단계 이후 가드 ${lateHeld.length}건, 실패 대신 경고:\n- ${lateHeld.join('\n- ')}`);
else if (LATE_HOLD) console.log('\n후반 보류(45-6): 4단계 이후 가드 경고 없음');
if (check) {
  if (failures.length > 0) {
    console.error(`회귀 가드 실패:\n- ${failures.join('\n- ')}`);
    process.exit(1);
  }
  console.log('\n회귀 가드 통과');
}
