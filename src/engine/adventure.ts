// 모험 진행 (GDD 6-2·6-9 v6.423, C.680 → C.695): 일반 모험·어려움 모험 두 갈래, 같은 56스테이지. 클리어 기록·해금·영옥. 종족 무관.
//  - 일반: 다음 스테이지 = 지금 스테이지 일반 첫 클리어 (챕터 끝 = 다음 챕터) — 진화 단계 조건 없음
//  - 어려움: n챕터 = 일반 n챕터 마지막(보스) 스테이지 클리어로 열림, 그 안은 앞 스테이지 어려움 클리어로 차례로
//  - 영옥: 스테이지마다 일반 첫 클리어 +1 · 어려움 첫 클리어 +1 (한 번만 — 5-1 원칙)
//  - 트랙(캐릭터)마다, 환생해도 유지. 연속 클리어는 없다. 세이브 비트 = 옛 노멀 2 → 일반 · 옛 어려움 4 → 어려움 (옛 쉬움 1 은 무시)
import { BALANCE } from '../config/balance';
import { CHAPTERS, FIRST_STAGE_ID, getStage, isStageId, STAGES, stageOrder, type StageDef } from '../data/adventure';
import { stageStar, type StageDiff } from './difficulty';

export const STAGE_DIFFS: readonly StageDiff[] = ['normal', 'hard'];
/** 클리어 비트: 일반 2 · 어려움 4 (1 = 옛 쉬움, 안 씀) */
export const DIFF_BIT: Readonly<Record<StageDiff, number>> = { normal: 2, hard: 4 };

export interface AdventureState {
  /** 스테이지 id → 깬 난이도 비트 */
  cleared: Record<string, number>;
  /** 스테이지 id → 영옥을 받은 난이도 비트 (노멀 2 · 어려움 4) */
  jadeTaken: Record<string, number>;
  /** 마지막으로 고른 스테이지·난이도 */
  last: { stage: string; diff: StageDiff };
  /** 챕터 맵에서 마지막으로 본 챕터 (1부터) */
  chapterView: number;
  /** 모험 기억 (GDD 6-2 v6.516, C.792 — 사용자 2026-12-10 "마지막으로 한 모험이나 챕터 기억해서 다음에 킬 떄도 그거로 켜지게 해. 마지막에 무한모드 돌았으면, 모험 다시 켰을 때 무한모험으로 켜지게."):
   *  마지막으로 출발한 모드 · 무한 모험 난이도(없으면 null = 추천) · 가져간 타일 구성. 스테이지·갈래·챕터는 last·chapterView 가 맡는다 */
  memory: AdventureMemory;
}

export type AdventureMode = 'story' | 'endless';
export interface AdventureMemory {
  mode: AdventureMode;
  level: number | null;
  tiles: string[];
}

export function newAdventureMemory(): AdventureMemory {
  return { mode: 'story', level: null, tiles: [] };
}

/** 모험 기억 보정 (없거나 깨진 값 = 지금 기본 동작: 스토리 · 추천 난이도 · 타일 없음) */
export function sanitizeAdventureMemory(raw: unknown): AdventureMemory {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<AdventureMemory>;
  const lv = typeof r.level === 'number' && Number.isInteger(r.level) && r.level >= 1 && r.level <= BALANCE.provisional.endless.levels ? r.level : null;
  const tiles = Array.isArray(r.tiles) ? r.tiles.filter((x): x is string => typeof x === 'string').slice(0, BALANCE.provisional.maze.picksMax) : [];
  return { mode: r.mode === 'endless' ? 'endless' : 'story', level: lv, tiles };
}

/** 출발 때 기억 (순수): 모드 · 무한 난이도(스토리 출발이면 이전 값 그대로) · 가져간 타일 */
export function rememberDepart(a: Pick<AdventureState, 'memory'>, o: { mode: AdventureMode; level?: number | null; tiles: readonly string[] }): void {
  a.memory = { mode: o.mode, level: o.mode === 'endless' && o.level != null ? o.level : a.memory.level, tiles: [...o.tiles].slice(0, BALANCE.provisional.maze.picksMax) };
}

/** 기억한 타일 중 지금 가진 것만 (순수): 종류마다 가진 장수까지 */
export function rememberedTiles(tiles: readonly string[], deck: readonly string[]): string[] {
  const left = [...deck];
  const out: string[] = [];
  for (const id of tiles) {
    const i = left.indexOf(id);
    if (i < 0) continue;
    left.splice(i, 1);
    out.push(id);
  }
  return out;
}

export function newAdventureState(): AdventureState {
  return { cleared: {}, jadeTaken: {}, last: { stage: FIRST_STAGE_ID, diff: 'normal' }, chapterView: 1, memory: newAdventureMemory() };
}

export function isStageDiff(v: unknown): v is StageDiff {
  return v === 'normal' || v === 'hard';
}

function bitsOf(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (typeof raw !== 'object' || raw === null) return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!isStageId(k) || typeof v !== 'number' || !Number.isInteger(v)) continue;
    const b = v & 6; // 옛 쉬움 비트(1) 버림 (v6.423)
    if (b) out[k] = b;
  }
  return out;
}

/** 세이브 보정 (없거나 깨진 값 = 새 상태) */
export function sanitizeAdventure(raw: unknown): AdventureState {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<AdventureState>;
  const last = (typeof r.last === 'object' && r.last !== null ? r.last : {}) as Partial<AdventureState['last']>;
  const ch = typeof r.chapterView === 'number' && Number.isInteger(r.chapterView) ? Math.min(CHAPTERS.length, Math.max(1, r.chapterView)) : 1;
  const a: AdventureState = {
    cleared: bitsOf(r.cleared),
    jadeTaken: bitsOf(r.jadeTaken),
    last: { stage: isStageId(last.stage) ? last.stage : FIRST_STAGE_ID, diff: isStageDiff(last.diff) ? last.diff : 'normal' },
    chapterView: ch,
    memory: sanitizeAdventureMemory(r.memory),
  };
  for (const k of Object.keys(a.jadeTaken)) a.jadeTaken[k]! &= 6;
  // 옛 모험 사이 회차 칸 runs (형식 121~123) 는 v6.463 에 폐지 — 읽지 않고 버린다
  return a;
}

export function isCleared(a: Pick<AdventureState, 'cleared'>, id: string, diff: StageDiff = 'normal'): boolean {
  return ((a.cleared[id] ?? 0) & DIFF_BIT[diff]) !== 0;
}

/** 스테이지가 열렸나 (갈래마다): 일반 = 첫 스테이지 · 앞 스테이지 일반 클리어 / 어려움 = 그 챕터 일반 보스 클리어 + (챕터 첫 스테이지 · 앞 스테이지 어려움 클리어) */
export function isStageOpen(a: Pick<AdventureState, 'cleared'>, id: string, mode: StageDiff = 'normal'): boolean {
  const i = stageOrder(id);
  if (i < 0) return false;
  if (mode === 'normal') return i === 0 || isCleared(a, STAGES[i - 1]!.id, 'normal');
  const st = STAGES[i]!;
  const c = CHAPTERS[st.chapter - 1]!;
  if (!isCleared(a, c.stages[c.stages.length - 1]!.id, 'normal')) return false;
  return st.index === 1 || isCleared(a, STAGES[i - 1]!.id, 'hard');
}

/** 그 갈래로 들어갈 수 있나 (= isStageOpen, 옛 이름) */
export function isDiffOpen(a: Pick<AdventureState, 'cleared'>, id: string, diff: StageDiff): boolean {
  return isStageOpen(a, id, diff);
}

/** 챕터가 열렸나 (그 갈래 첫 스테이지가 열렸나) */
export function isChapterOpen(a: Pick<AdventureState, 'cleared'>, no: number, mode: StageDiff = 'normal'): boolean {
  const c = CHAPTERS[no - 1];
  return !!c && isStageOpen(a, c.stages[0]!.id, mode);
}

/** 스토리 모험 n챕터 마지막(보스) 스테이지를 그 갈래로 깼나 = 챕터 보스 첫 처치 (C.734, GDD 6-1 — 옛 스토리 장 클리어 조건을 옮김).
 *  특수던전 열림(1챕터)·붕옥 등장·두 번째 종족 트랙·공명(3챕터)이 이것 하나만 본다. 종족 무관 */
export function chapterBossClearedIn(a: Pick<AdventureState, 'cleared'>, no: number, mode: StageDiff = 'normal'): boolean {
  const c = CHAPTERS[no - 1];
  const last = c?.stages[c.stages.length - 1];
  return !!last && isCleared(a, last.id, mode);
}

/** 어려움 모험이 하나라도 열렸나 (일반 1챕터 끝) */
export function hardModeOpen(a: Pick<AdventureState, 'cleared'>): boolean {
  return isChapterOpen(a, 1, 'hard');
}

/** 지금 도전할 스테이지 = 그 갈래에서 열렸고 아직 못 깬 첫 스테이지 (없으면 그 갈래의 열린 마지막 · 일반은 마지막 스테이지) */
export function frontierStage(a: Pick<AdventureState, 'cleared'>, mode: StageDiff = 'normal'): StageDef {
  const open = STAGES.filter((s) => isStageOpen(a, s.id, mode));
  return open.find((s) => !isCleared(a, s.id, mode)) ?? open[open.length - 1] ?? STAGES[mode === 'normal' ? STAGES.length - 1 : 0]!;
}

/** 그 갈래로 깬 스테이지 중 가장 높은 곳(스테이지 순서). 하나도 없으면 null — 대기 보상 기준 (C.915, GDD 3-8 v6.631) */
export function highestClearedStage(a: Pick<AdventureState, 'cleared'>, mode: StageDiff = 'normal'): StageDef | null {
  for (let i = STAGES.length - 1; i >= 0; i--) if (isCleared(a, STAGES[i]!.id, mode)) return STAGES[i]!;
  return null;
}

/** 챕터에서 그 갈래로 깬 스테이지 수 */
export function chapterClearCount(a: Pick<AdventureState, 'cleared'>, no: number, mode: StageDiff = 'normal'): number {
  return (CHAPTERS[no - 1]?.stages ?? []).filter((s) => isCleared(a, s.id, mode)).length;
}

export interface StageSettlement {
  stage: string;
  diff: StageDiff;
  /** 이 난이도 첫 클리어 */
  firstClear: boolean;
  /** 받은 영옥 (C.840: 클리어마다 perClear — 챕터 보스 영옥 chapterJade 는 표가 비어 0) */
  jade: number;
  /** 그중 챕터 보스 첫 처치 영옥 (C.735 — 옛 스토리 장 첫 완주 영옥을 옮김, 일반 갈래 1·2·3챕터 마지막 스테이지 5·5·15, 트랙마다 한 번). 없으면 생략 */
  chapterJade?: number;
  /** 이번 클리어로 새로 열린 스테이지 (없으면 null) */
  opened: string | null;
  /** 챕터 보스 어려움 첫 클리어 장신구 (C.712 — 정산이 채운다, 가득이면 sold = 판 골드) */
  gear?: { kind: string; grade: string; opt?: string; sold: number };
}

/** 스테이지 클리어 정산 (귀환 = 목적지 보스 처치): 클리어 비트·영옥(한 번만)·해금. 영옥은 돌려준 값을 부르는 쪽이 지갑에 더한다 */
export function settleStageClear(a: AdventureState, id: string, diff: StageDiff): StageSettlement | null {
  const st = getStage(id);
  if (!st || !isDiffOpen(a, id, diff)) return null;
  const bit = DIFF_BIT[diff];
  const before = a.cleared[id] ?? 0;
  const firstClear = (before & bit) === 0;
  const nextBefore = STAGES[stageOrder(id) + 1];
  const wasOpen = nextBefore ? isStageOpen(a, nextBefore.id, diff) : true;
  a.cleared[id] = before | bit;
  // 영옥 (C.840, GDD 6-1 v6.555): 클리어마다 perClear 개 — 노멀·어려움 같고 다시 깨도 준다(provisional). jadeTaken = 한 번이라도 받았나(기록·화면용)
  const firstJade = ((a.jadeTaken[id] ?? 0) & bit) === 0;
  const jade = Math.max(0, BALANCE.provisional.adventure.jade.perClear);
  if (jade > 0) a.jadeTaken[id] = (a.jadeTaken[id] ?? 0) | bit;
  // 챕터 보스 첫 처치 영옥 (C.735, GDD 6-2 v6.465): 일반 갈래 · 챕터 마지막 스테이지 · 이 스테이지 일반 첫 클리어(영옥 받은 비트가 이번에 새로 켜진 때 = 트랙마다 한 번)
  const chapter = CHAPTERS[st.chapter - 1];
  const isLast = chapter?.stages[chapter.stages.length - 1]?.id === id;
  const chapterJade = diff === 'normal' && isLast && firstJade && jade > 0 ? BALANCE.provisional.adventure.chapterBossJade[st.chapter] ?? 0 : 0;
  const opened = nextBefore && !wasOpen && isStageOpen(a, nextBefore.id, diff) ? nextBefore.id : null;
  return { stage: id, diff, firstClear, jade: jade + chapterJade, opened, ...(chapterJade > 0 ? { chapterJade } : {}) };
}

/** 옛 ★ 개방 → 노멀 클리어 마지막 스테이지 (⑩장 코딩 B: ★1 → 1-2 · ★2 → 2-1 · ★3 → 2-5 · ★4 → 3-1 · ★5 → 3챕터 전부) */
export const STAR_MIGRATION_THROUGH: Readonly<Record<number, string>> = { 1: '1-2', 2: '2-1', 3: '2-5', 4: '3-1', 5: '3-10' };

/** 옛 세이브 마이그레이션 (형식 117 → 118): 옛 연 ★ 까지 노멀 클리어로 옮기고, 옮긴 클리어 영옥은 지급(한 번만). 지급할 영옥 수를 돌려준다 */
export function migrateStarsToAdventure(a: AdventureState, unlockedStar: number): number {
  const s = Math.min(5, Math.max(1, Math.round(Number.isFinite(unlockedStar) ? unlockedStar : 1)));
  const through = stageOrder(STAR_MIGRATION_THROUGH[s]!);
  let jade = 0;
  for (let i = 0; i <= through; i++) {
    const id = STAGES[i]!.id;
    a.cleared[id] = (a.cleared[id] ?? 0) | DIFF_BIT.normal;
    if (((a.jadeTaken[id] ?? 0) & DIFF_BIT.normal) === 0) {
      a.jadeTaken[id] = (a.jadeTaken[id] ?? 0) | DIFF_BIT.normal;
      jade += BALANCE.provisional.adventure.jade.perClear;
    }
  }
  const f = frontierStage(a);
  a.last = { stage: f.id, diff: 'normal' };
  a.chapterView = f.chapter;
  return jade;
}

/** 열린 스테이지 중 R 이 refStat 에 가장 가까운 것 (진행 중 옛 ★ 원정 중간 저장 정산용 — R 로그 거리) */
export function nearestOpenStage(a: Pick<AdventureState, 'cleared'>, refStat: number): StageDef {
  let best = STAGES[0]!;
  for (const s of STAGES) if (isStageOpen(a, s.id) && Math.abs(Math.log(s.R / refStat)) < Math.abs(Math.log(best.R / refStat))) best = s;
  return best;
}

/** 여러 트랙의 진행을 합친다 (초월자 트랙 만들 때 — 클리어·영옥 기록 OR, 마지막·챕터 = 가장 앞선 진행) */
export function mergeAdventure(list: readonly (AdventureState | undefined)[]): AdventureState {
  const a = newAdventureState();
  for (const x of list) {
    if (!x) continue;
    for (const [k, v] of Object.entries(x.cleared)) a.cleared[k] = (a.cleared[k] ?? 0) | v;
    for (const [k, v] of Object.entries(x.jadeTaken)) a.jadeTaken[k] = (a.jadeTaken[k] ?? 0) | v;
  }
  const f = frontierStage(a);
  a.last = { stage: f.id, diff: 'normal' };
  a.chapterView = f.chapter;
  return a;
}

/** 그 ★ 별칭의 가장 높은 열린 스테이지 (챕터 맵 전 임시 연결 — 옛 준비 화면 ★ 버튼, C.680). 없으면 null */
export function stageForStar(a: Pick<AdventureState, 'cleared'>, star: number): { id: string; title: string } | null {
  let best: StageDef | null = null;
  for (const s of STAGES) if (isStageOpen(a, s.id) && stageStar(s.id) === star) best = s;
  if (!best) return null;
  const c = CHAPTERS[best.chapter - 1]!;
  return { id: best.id, title: `${best.id} ${c.name}` };
}

/** 그 바퀴 끝방 보스 확률 (v6.463 — 한 모험 안 n바퀴째, balance adventure.bossChanceByRun) */
export function bossChanceOfRun(run: number): number {
  const t = BALANCE.provisional.adventure.bossChanceByRun;
  const i = Math.max(0, Math.floor(run) - 1);
  return t[Math.min(i, t.length - 1)] ?? 1;
}
