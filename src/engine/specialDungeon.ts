// 특수던전 요일던전·보스전 (GDD 6-16 v6.017 → v6.248, C.427·C.564): 종족 무관 엔진. 이름·그림 키는 종족 설정 specialDungeon, 수치는 BALANCE.provisional.specialDungeon(전부 provisional).
//  - 입장권 3종(C.564, GDD 6-16 v6.248 — 던전·보스마다 세던 하루·주 횟수 대체, 트랙마다 tower.tickets): 요일던전권 = 매일 05:00 KST 에 n장까지 채움, 보스전권·토벌전권 = 매주 월요일 05:00 KST 에 n장까지 채움.
//    채움은 '그 수까지'(쌓이지 않음), 상점에서 산 것은 상한 없이 쌓인다. 입장 1번 = 그 종류 1장(지거나 그만둬도 돌려주지 않음)
//  - 요일던전(C.564, 옛 주간던전): 던전 7개(붕옥 재료 3 + 골드·장비·장신구·장비 재료), 요일표(일요일 = 전부, 월~토 3개씩), 한 입장 = 전투 3판 연속(일반·일반·강적, 체력 이어감)
//  - 보스전(C.565): 블리치 캐릭터 6명(data/bossRush) — 앞 보스를 이기면 다음이 열림, ★ = 권장 이하
//  - 토벌전(C.566): 작전 5개(data/raids) — 모험 엔진 고정 길 1바퀴(expedition raid 옵션), 열림 = 보스전에서 끝 보스를 이긴 뒤, 보상 = 보스전 × 1.5 + 장비 1개
//  - 연습 모드(C.564): 입장권 없이 같은 적·같은 ★ — 보상·도감·열림 진행·기록 없음(런 로그에 연습 표시만)
//  - 적 세기 (GDD 6-16 v6.445, 레벨 디자인 v3 코딩 F): 스테이지와 같은 축 R·A(contentLevels) × enemyScale — 요일던전 = 8단계(단계마다 스테이지 R·A),
//    보스전·토벌전 = 쉬움·노멀·어려움(노멀 = 권장 스테이지 R·A, 쉬움 R×0.85 · 어려움 R×1.2, 보상 ×0.7/1/1.5). 적은 '그 R 권장 몸 일반 공격 N회분'(hpInAttacks)
import { dayTurn, keepDay, sanitizeDays } from './dayStamp';
import { BALANCE } from '../config/balance';
import { scaleEnemy } from '../data/enemies';
import { dailyRace, raceVariant } from '../data/enemies/races';
import { applyBossWall, applyFoeLeaning, bossRushLeaning } from './foeLeaning';
import { BOSS_RUSH, getBossRush, type BossRushDef } from '../data/bossRush';
import { RAIDS, type RaidDef } from '../data/raids';
import type { EnemyDef } from '../data/schema';
import { createCombat, type CombatParams, type CombatState } from './combat';
import { clampDifficulty } from './difficulty';
import { bossRushRA, clampDailyLevel, contentDiffOf, contentRewardMult, DAILY_LEVELS, dailyGearStar, dailyLevelRA, dailyLevelStage, raEnemyScale, raidRA, type ContentDiff, type RA } from './contentLevels';
import { enemyPool, pickFromPool } from './enemyPool';
import { bossSetupFrom, bossSetupOf } from './expedition';
import { createRng } from './rng';
import { HOGYOKU_TRACK_IDS, type HogyokuTrackId } from './transcend';
import type { FeatureId } from './unlocks';

const SX = BALANCE.provisional.specialDungeon;
const DAY = 86_400_000;
const KST = 9 * 3_600_000;

/** 특수던전 탭 (C.564: 옛 'weekly' 주간던전 → 'daily' 요일던전 · C.566: 'raid' 토벌전) */
export const SPECIAL_TABS = ['tower', 'daily', 'boss', 'raid'] as const;
export type SpecialTab = (typeof SPECIAL_TABS)[number];
/** 입장 종류 (런 로그 mode — 옛 기록의 'weekly' 는 주간던전) */
export type SpecialMode = 'daily' | 'boss' | 'raid';

/** 세이브 shared.special (형식 81 → 100 → 122, 슬롯 공유): 던전/보스마다 이긴 최고 단계·이긴 수. C.564 에 옛 주·하루 횟수 칸(weekStart·used)은 입장권으로 대체되어 없어짐 */
export interface SpecialDungeonState {
  /** 이긴 최고 단계 (형식 122 — GDD 6-16 v6.445): 'daily:<던전 id>' = 요일던전 단계 1~8 · 'boss:<id>'·'raid:<id>' = 난이도 1 쉬움 · 2 노멀 · 3 어려움 (영구 — 다음 단계·어려움 열림) */
  best: Record<string, number>;
  /** 이긴 횟수 (같은 키, 영구) */
  clears: Record<string, number>;
  /** 입장권을 쓰고 들어가 아직 정산하지 않은 입장. 앱이 꺼져 정산을 못 했으면 다음에 열 때 그만두기로 남기고 알린다 (game.ts settleLeftSpecial) */
  running?: SpecialRunning;
}
export interface SpecialRunning { mode: SpecialMode; target: string; star: number }

export function newSpecialState(): SpecialDungeonState {
  return { best: {}, clears: {} };
}

const posIntMap = (raw: unknown): Record<string, number> => {
  const out: Record<string, number> = {};
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) if (typeof v === 'number' && Number.isFinite(v) && v > 0) out[k] = Math.floor(v);
  return out;
};
const nonNegNum = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);

/** 형식 121 → 122 (GDD 6-16 v6.445, 코딩 F): 옛 이긴 최고 ★ → 새 단계·난이도.
 *  요일던전 = 그 ★ 기준 능력치 이하인 가장 높은 단계(★1~3 → 1단계 · ★4 → 2단계 — R 이 같은 축), 보스전·토벌전 = 권장 ★ 이상을 이겼으면 노멀(2, 어려움이 열림), 아니면 쉬움(1). 이긴 수는 그대로 */
export function migrateSpecialBest(best: Record<string, number>, starR: (star: number) => number): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(best)) {
    if (!(typeof v === 'number' && v > 0)) continue;
    if (k.startsWith('daily:')) {
      const r = starR(v) * (1 + 1e-9);
      let lv = 1;
      for (let n = 1; n <= DAILY_LEVELS; n++) if (dailyLevelRA(n).R <= r) lv = n;
      out[k] = lv;
    } else if (k.startsWith('boss:')) {
      const def = getBossRush(k.slice('boss:'.length));
      out[k] = def ? (v >= def.star ? 2 : 1) : v; // 모르는 보스(옛 스토리 보스 칸 등)는 그대로
    } else if (k.startsWith('raid:')) {
      const raid = RAIDS.find((x) => x.id === k.slice('raid:'.length));
      const def = raid ? getBossRush(raid.boss) : undefined;
      out[k] = def ? (v >= def.star ? 2 : 1) : v;
    } else out[k] = v;
  }
  return out;
}

export function sanitizeSpecial(raw: unknown): SpecialDungeonState {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const run = r.running as Partial<SpecialRunning> | undefined;
  const ok = typeof run === 'object' && run !== null && (run.mode === 'daily' || run.mode === 'boss' || run.mode === 'raid') && typeof run.target === 'string' && typeof run.star === 'number' && Number.isFinite(run.star);
  return { best: posIntMap(r.best), clears: posIntMap(r.clears), ...(ok ? { running: { mode: run.mode!, target: run.target!, star: run.star! } } : {}) };
}

// ── 시계: 날 바뀜 = 매일 05:00 KST, 주 바뀜 = 월요일 05:00 KST ──

/** '초기화 시각'을 그날 0시로 옮기는 값 (KST − 05시) */
const SHIFT = KST - SX.resetHourKst * 3_600_000;
/** 게임 날 번호 (1970-01-01 = 0, 날 바뀜 = 05:00 KST) */
const gameDay = (nowMs: number): number => Math.floor((nowMs + SHIFT) / DAY);

/** 이 시각이 든 게임 날의 시작 = 그날(또는 전날) 05:00 KST 의 ms (C.564) */
export function dayStartOf(nowMs: number): number {
  return gameDay(nowMs) * DAY - SHIFT;
}

/** 게임 날의 요일 (0 = 일요일, 05:00 KST 에 바뀜 — 월요일 04:59 는 아직 일요일) */
export function gameWeekday(nowMs: number): number {
  return (((gameDay(nowMs) + 4) % 7) + 7) % 7; // 1970-01-01 = 목요일(요일 4)
}

/** 이 시각이 든 주의 시작 = 직전(또는 같은) 월요일 05:00 KST 의 ms */
export function weekStartOf(nowMs: number): number {
  const back = (((gameWeekday(nowMs) - SX.resetWeekday) % 7) + 7) % 7;
  return (gameDay(nowMs) - back) * DAY - SHIFT;
}

/** 다음 주 초기화 시각 */
export function nextResetAt(nowMs: number): number {
  return weekStartOf(nowMs) + 7 * DAY;
}

/** 다음 날 바뀜 시각 (C.564) */
export function nextDayAt(nowMs: number): number {
  return dayStartOf(nowMs) + DAY;
}

// ── 입장권 (C.564, GDD 6-16 v6.248) ──

export const TICKET_KINDS = ['daily', 'boss', 'raid'] as const;
export type TicketKind = (typeof TICKET_KINDS)[number];
/** 하루마다 채우는 입장권인가 (요일던전권) — 나머지는 주마다 */
export const isDailyTicket = (k: TicketKind): boolean => k === 'daily';

/** 트랙 칸 tower.tickets (형식 100): 종류별 장수 + 마지막으로 채운 날·주 시작 */
export interface SpecialTickets {
  daily: number;
  boss: number;
  raid: number;
  /** 요일던전권을 채운 날의 시작(ms) — 오늘과 다르면 채운다 */
  dayStart: number;
  /** 보스전권·토벌전권을 채운 주의 시작(ms) */
  weekStart: number;
  /** 지나온 날·주의 시작 (dayStamp.ts — 시계를 되돌려도 다시 차지 않게) */
  days?: number[];
  weeks?: number[];
}

/** 새 칸: 채운 날·주가 0 이라 처음 볼 때 가득 채운다 */
export function newTickets(): SpecialTickets {
  return { daily: 0, boss: 0, raid: 0, dayStart: 0, weekStart: 0 };
}

export function sanitizeTickets(raw: unknown): SpecialTickets {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const n = (v: unknown) => Math.floor(nonNegNum(v));
  const days = sanitizeDays<number>(r.days, 'number');
  const weeks = sanitizeDays<number>(r.weeks, 'number');
  return { daily: n(r.daily), boss: n(r.boss), raid: n(r.raid), dayStart: nonNegNum(r.dayStart), weekStart: nonNegNum(r.weekStart), ...(days ? { days } : {}), ...(weeks ? { weeks } : {}) };
}

/** 날·주가 바뀌었으면 그 종류를 채움 장수'까지' 채운다(산 것으로 이미 넘으면 그대로). 날·주마다 한 번만 — 시계를 되돌려도 안 찬다. 바뀌었으면 true */
export function refillTickets(t: SpecialTickets, nowMs: number): boolean {
  let changed = false;
  const ds = dayStartOf(nowMs);
  if (t.dayStart !== ds) {
    if (dayTurn(t.dayStart, ds, t.days) === 'fresh') t.daily = Math.max(t.daily, SX.tickets.daily.refill);
    const days = keepDay(t.days, t.dayStart);
    if (days) t.days = days;
    t.dayStart = ds;
    changed = true;
  }
  const ws = weekStartOf(nowMs);
  if (t.weekStart !== ws) {
    if (dayTurn(t.weekStart, ws, t.weeks) === 'fresh') {
      t.boss = Math.max(t.boss, SX.tickets.boss.refill);
      t.raid = Math.max(t.raid, SX.tickets.raid.refill);
    }
    const weeks = keepDay(t.weeks, t.weekStart);
    if (weeks) t.weeks = weeks;
    t.weekStart = ws;
    changed = true;
  }
  return changed;
}

/** 지금 장수 (날·주가 바뀌었으면 채운 뒤 값 — 상태는 바꾸지 않음) */
export function ticketsLeft(t: SpecialTickets, kind: TicketKind, nowMs: number): number {
  const c = { ...t };
  refillTickets(c, nowMs);
  return c[kind];
}

/** 입장권 1장 쓰기 (없으면 false). 지거나 그만둬도 돌려주지 않는다 */
export function spendTicket(t: SpecialTickets, kind: TicketKind, nowMs: number): boolean {
  refillTickets(t, nowMs);
  if (t[kind] <= 0) return false;
  t[kind] -= 1;
  return true;
}

/** 입장 종류 → 입장권 종류 */
export const ticketOf = (mode: SpecialMode): TicketKind => mode;

export const dailyKey = (id: DailyDungeonId): string => `daily:${id}`;
export const raidKey = (id: string): string => `raid:${id}`;
export const bossKey = (bossId: string): string => `boss:${bossId}`;

// ── 요일던전 (C.564) ──

/** 요일던전 id: 붕옥 재료 던전 3개(트랙 id) + 골드·장비·장신구·장비 재료 */
export const DAILY_DUNGEONS = [...HOGYOKU_TRACK_IDS, 'gold', 'gear', 'accessory', 'gearMat'] as const;
export type DailyDungeonId = (typeof DAILY_DUNGEONS)[number];
export const isDailyDungeon = (id: string): id is DailyDungeonId => (DAILY_DUNGEONS as readonly string[]).includes(id);
/** 붕옥 재료 던전인가 (요일에만 열림) */
export const isHogyokuDungeon = (id: string): id is HogyokuTrackId => (HOGYOKU_TRACK_IDS as readonly string[]).includes(id);

/** 이 던전이 열리는 요일 (0 = 일요일) — 요일표 SX.daily.days (일요일 = 전부, 월~토 3개씩) */
export function dailyOpenDays(id: DailyDungeonId): number[] {
  return [0, 1, 2, 3, 4, 5, 6].filter((d) => (SX.daily.days[d] ?? []).includes(id));
}

/** 오늘(05:00 KST 기준) 열렸나 */
export function dailyOpenToday(id: DailyDungeonId, nowMs: number): boolean {
  return dailyOpenDays(id).includes(gameWeekday(nowMs));
}

/** 오늘 열린 던전 (목록 순서) */
export function dailyOpenList(nowMs: number): DailyDungeonId[] {
  return DAILY_DUNGEONS.filter((id) => dailyOpenToday(id, nowMs));
}

const WEEKDAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'] as const;
/** 닫힌 날 한 줄: "월·목 플레이 가능" (사용자 2026-12-05 "월·수·금 플레이 가능 이런식으로", 일요일은 다 열려 따로 적지 않는다) */
export function dailyOpenText(id: DailyDungeonId): string {
  const days = dailyOpenDays(id).filter((d) => d !== 0);
  return `${days.map((d) => WEEKDAY_NAMES[d]).join('·')} 플레이 가능`;
}

/** 이 던전을 여는 기능 해금 (장비 던전 = 장비, 장신구 던전 = 장신구 칸). 없으면 null */
export function dailyFeature(id: DailyDungeonId): FeatureId | null {
  return id === 'gear' ? 'gear' : id === 'accessory' ? 'accessory' : null;
}

/** 요일던전 보상 (★마다): 붕옥 재료 던전 = 재료 + 골드 · 골드 = 골드 · 장비/장신구 = 1개(등급표 키) · 장비 재료 = 재료 n개 */
export interface DailyReward {
  id: DailyDungeonId;
  gold: number;
  /** 붕옥 재료 (붕옥 재료 던전만) */
  hogyoku: { track: HogyokuTrackId; amount: number } | null;
  /** 장비 1개: 종류 후보·등급표 키 (장비·장신구 던전만) */
  gear: { kinds: readonly ('armor' | 'accessory')[]; grades: string } | null;
  /** 장비 재료 개수 (장비 재료 던전만) */
  gearMats: number;
  /** 재료 22종 중 무작위 개수 (장비 재료 던전만 — C.589, GDD 6-16 v6.289: 제련석과 같이) */
  materials: number;
}

const byStar = (list: readonly number[], s: number): number => list[s - 1] ?? list[list.length - 1] ?? 0;

/** 요일던전 보상 (단계 1~8마다 — GDD 6-16 v6.445): 재료·제련석 수 = 단계 표, 골드 = 단계 × goldPerStar */
export function dailyReward(id: DailyDungeonId, level: number): DailyReward {
  const s = clampDailyLevel(level);
  const out: DailyReward = { id, gold: 0, hogyoku: null, gear: null, gearMats: 0, materials: 0 };
  if (isHogyokuDungeon(id)) {
    out.hogyoku = { track: id, amount: byStar(SX.daily.material, s) };
    out.gold = SX.daily.goldPerStar * s;
  } else if (id === 'gold') out.gold = SX.daily.gold.goldPerStar * s;
  else if (id === 'gear') out.gear = { kinds: SX.daily.gear.kinds, grades: SX.daily.gear.grades };
  else if (id === 'accessory') out.gear = { kinds: ['accessory'], grades: SX.daily.accessory.grades };
  else {
    out.gearMats = byStar(SX.daily.gearMat.count, s);
    out.materials = byStar(SX.daily.gearMat.materials, s);
  }
  return out;
}

/** 요일던전 장비 보상 ★ (단계 → 1~단계 수) */
export const dailyRewardGearStar = dailyGearStar;

/** 요일던전 단계의 적 기준 능력치 R·A */
export const dailyRA = dailyLevelRA;

/** 한 입장의 전투 n판 적 (단계 R·A 배율 입힘). 같은 날·던전·단계 = 같은 적 (오늘 시작 시각 시드) */
export function dailyEnemies(id: DailyDungeonId, level: number, dayStart: number): EnemyDef[] {
  const s = clampDailyLevel(level);
  const ra = dailyLevelRA(s);
  const ti = Math.max(0, DAILY_DUNGEONS.indexOf(id));
  const rng = createRng((Math.floor(dayStart / DAY) * 131 + ti * 977 + s * 53 + 7) >>> 0);
  const m = SX.daily.enemyScale * (SX.daily.levelScale[s - 1] ?? 1); // 단계마다 배율 (코딩 F 사다리 가드 — 3판 연속이라)
  const am = m * (SX.daily.levelAttack[s - 1] ?? 1);
  const day = Math.floor(dayStart / DAY);
  return SX.daily.battles.map((cls, i) => {
    const k = raEnemyScale(ra, cls);
    return scaleEnemy(raceVariant(pickFromPool(rng, enemyPool(cls, Number.MAX_SAFE_INTEGER)), dailyRace(day, ti, i)), { hp: k.hp * m, attack: k.attack * am });
  });
}

/** 요일던전에서 고를 수 있는 단계 (GDD 6-16 v6.445): 1단계 + 그 던전에서 앞 단계를 이긴 단계 + 기준 스테이지(노멀)를 깬 단계까지 — stageCleared 는 부르는 쪽(트랙 모험 기록) */
export function dailyLevels(best: number, stageCleared: (stageId: string) => boolean): number[] {
  let top = Math.max(1, Math.min(DAILY_LEVELS, Math.floor(best) + 1));
  for (let n = DAILY_LEVELS; n > top; n--) if (stageCleared(dailyLevelStage(n))) { top = n; break; }
  return Array.from({ length: top }, (_, i) => i + 1);
}

// ── 보스전 (C.565, GDD 6-16 v6.246: 블리치 캐릭터 6명 — 옛 스토리 보스 3종·탑의 주인 다시 싸우기는 목록에서 뺌, 스토리·탑에는 그대로) ──

export interface BossRushEntry {
  /** 칸 id = 보스전 보스 id (br-…) */
  id: string;
  /** 싸울 보스 id (= id, 보스 도감·런 로그) */
  bossId: string;
  def: BossRushDef;
  /** 목록 순서 (0 = 그랜드 피셔) */
  index: number;
}

/** 보스전 목록 = data/bossRush 순서 */
export function bossRushEntries(): BossRushEntry[] {
  return BOSS_RUSH.map((def, index) => ({ id: def.id, bossId: def.id, def, index }));
}

export function isBossRushId(id: unknown): boolean {
  return bossRushEntries().some((e) => e.id === id);
}

export function bossRushEntry(id: string): BossRushEntry | undefined {
  return bossRushEntries().find((e) => e.id === id);
}

export interface BossRushReward {
  /** 재료 세 종 각각 */
  each: number;
  gold: number;
  /** 제련석 (C.583, GDD 9-1 v6.269 — provisional) */
  refine: number;
}

/** 보스전 보상 (GDD 6-16 v6.445): 그 보스 권장 ★(def.star) 표 값 × 난이도 보상 배율(쉬움 0.7 · 노멀 1 · 어려움 1.5, 반올림) */
export function bossRushReward(e: Pick<BossRushEntry, 'def'>, diff: number): BossRushReward {
  const s = clampDifficulty(e.def.star);
  const m = contentRewardMult(contentDiffOf(diff));
  return { each: Math.round((SX.boss.materialEach[s - 1] ?? SX.boss.materialEach[SX.boss.materialEach.length - 1] ?? 0) * m), gold: Math.round(SX.boss.goldPerStar * s * m), refine: Math.round(byStar(SX.boss.refineEach, s) * m) };
}

/** 보스전 적 (난이도 R·A 배율 × enemyScale × 보스 scale — 유하바하 1.3). 보스는 강적 입문 보정 없음(탑 보스 층과 같다) */
export function bossRushEnemy(e: Pick<BossRushEntry, 'def'>, diff: number): EnemyDef {
  const k = raEnemyScale(bossRushRA(e.def.id, contentDiffOf(diff)), 'normal');
  const m = SX.boss.enemyScale * e.def.scale * (BALANCE.provisional.adventure.content.bossRushScale[e.def.id] ?? 1); // 보스마다 추가 배율 (코딩 F 사다리 가드)
  return scaleEnemy(applyBossWall(applyFoeLeaning(e.def.enemy, bossRushLeaning(e.def.id)), e.def.id), { hp: k.hp * m, attack: k.attack * m * (BALANCE.provisional.adventure.content.bossRushAttack[e.def.id] ?? 1) }); // 숨은 피해 성향 · 지금 스펙으로 못 잡는 보스 (C.576)
}

/** 보스전 난이도의 적 기준 능력치 R·A */
export function bossRushDiffRA(e: Pick<BossRushEntry, 'def'>, diff: number): RA {
  return bossRushRA(e.def.id, contentDiffOf(diff));
}

/** 보스전이 열렸나: 첫 보스(그랜드 피셔)는 처음부터, 그 뒤는 앞 보스를 보스전에서 한 번 이긴 뒤(이긴 수 clears — 연습은 세지 않음) */
export function bossRushOpen(e: Pick<BossRushEntry, 'index'>, clears: Record<string, number>): boolean {
  if (e.index <= 0) return true;
  const prev = BOSS_RUSH[e.index - 1];
  return !!prev && (clears[bossKey(prev.id)] ?? 0) > 0;
}

/** 고를 수 있는 난이도 (GDD 6-16 v6.445): 쉬움·노멀 = 늘, 어려움 = 노멀(이상)을 한 번 이긴 뒤 — best = 이긴 최고 난이도 번호 */
export function contentDiffs(best: number): number[] {
  return best >= 2 ? [1, 2, 3] : [1, 2];
}

// ── 토벌전 (C.566, GDD 6-16 v6.246) ──

export interface RaidEntry {
  id: string;
  def: RaidDef;
  /** 끝 보스 (보스전 보스) */
  boss: BossRushDef;
  index: number;
}

/** 토벌전 작전 목록 = data/raids 순서 */
export function raidEntries(): RaidEntry[] {
  return RAIDS.map((def, index) => ({ id: def.id, def, boss: getBossRush(def.boss)!, index }));
}

export function raidEntry(id: string): RaidEntry | undefined {
  return raidEntries().find((e) => e.id === id);
}

/** 열림 = 보스전에서 그 작전 끝 보스를 한 번 이긴 뒤 (연습은 세지 않음) */
export function raidOpen(e: Pick<RaidEntry, 'boss'>, clears: Record<string, number>): boolean {
  return (clears[bossKey(e.boss.id)] ?? 0) > 0;
}

/** 토벌전 보상 (임시): 보스전 보상(끝 보스 권장 ★ · 난이도) × raid.rewardMult(재료 각·골드 반올림) + 장비 1개(등급표 raid.gearGrades, ★ = 끝 보스 권장 ★) */
export function raidReward(e: Pick<RaidEntry, 'boss'>, diff: number): BossRushReward & { gear: { grades: string; star: number } } {
  const b = bossRushReward({ def: e.boss }, diff);
  const m = SX.raid.rewardMult;
  return { each: Math.round(b.each * m), gold: Math.round(b.gold * m), refine: Math.round(b.refine * m), gear: { grades: SX.raid.gearGrades, star: clampDifficulty(e.boss.star) } };
}

/** 토벌전 난이도의 적 기준 능력치 R·A (작전 권장 스테이지 — 끝 보스 권장과 따로) */
export function raidDiffRA(e: Pick<RaidEntry, 'id'>, diff: number): RA {
  return raidRA(e.id, contentDiffOf(diff));
}

/** 작전 한 바퀴의 전투 수 (일반·강적 칸 + 보스) — 다 이겨야 보상 */
export function raidBattleCount(e: Pick<RaidEntry, 'def'>): number {
  return Object.keys(e.def.road).length + 1;
}

// ── 공통 ──

/** 특수던전 전투 하나: 적 기준 능력치(R) + 시작 체력 비율 + (보스면) 보스 재료 — 보스전 보스(br-…)는 data/bossRush, 그 밖은 스토리 보스 테이블 */
export function createSpecialCombat(enemy: EnemyDef, R: number, params: Partial<CombatParams>, seed: number, startHp = 1, bossId?: string): CombatState {
  params.refStat = R;
  params.playerStartHpFraction = Math.min(1, Math.max(0.01, startHp));
  const rush = bossId ? getBossRush(bossId) : undefined;
  return createCombat(seed, { enemy, params, ...(bossId ? { boss: rush ? bossSetupFrom(rush) : bossSetupOf(bossId) } : {}) });
}

/** 전투가 끝난 뒤 체력 비율 (다음 판으로 이어 간다) */
export function hpFractionAfter(s: CombatState): number {
  return s.player.maxHp > 0 ? Math.min(1, Math.max(0, s.player.hp / s.player.maxHp)) : 1;
}
