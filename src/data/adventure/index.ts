// 일반 모험 챕터·스테이지 (GDD 6-1·6-8 v6.405, C.678 — 레벨 디자인 v3 ③·⑤장). 종족 무관 데이터 — 엔진은 챕터 번호·스테이지 id 만 다룬다(종족 분기 없음).
// 스테이지 수치(R·A·종류)는 balance provisional.adventure.stages — 여기 데이터와 id·순서가 같아야 한다(불러올 때 검사).
import { BALANCE } from '../../config/balance';
import { isElement } from '../elements';
import { isGroundId } from '../grounds';
import raw from './chapters.json';
import { encodedStageMaps } from './maps';

export type StageKind = 'normal' | 'elite' | 'boss';
/** 권장 칸 키 (이름은 종족 설정 adventure.rungs) */
export type StageRung = 't1' | 't2' | 't3' | 't4' | 'ascended' | 'rankLow' | 'rankMid' | 'rankHigh' | 'evMax' | 'hogyoku' | 'transcend';
/** 권장 칸 이름 (단계·해방은 종족 설정 이름을 쓴다 — chapterMapView.rungName). 종족 무관 */
export const RUNG_NAMES: Readonly<Record<StageRung, string>> = (raw as unknown as { rungNames: Record<StageRung, string> }).rungNames;
export const STAGE_RUNGS: readonly StageRung[] = ['t1', 't2', 't3', 't4', 'ascended', 'rankLow', 'rankMid', 'rankHigh', 'evMax', 'hogyoku', 'transcend'];

export interface StageDef {
  /** '3-5' */
  id: string;
  /** 챕터 번호 (1부터) · 챕터 안 순서 (1부터) */
  chapter: number;
  index: number;
  /** 적 기준 능력치 R · 공격 지수 A · 종류 (balance) */
  R: number;
  A: number;
  kind: StageKind;
  rec: StageRung;
  /** 맵 그림 위 좌표 % (0~100) — 데이터에 없으면 자동 지그재그 */
  x: number;
  y: number;
  /** 바퀴 수 (GDD 6-17 v6.466 바퀴 수 표, 1~5 — chapters.json laps 확정값): 마지막 바퀴 끝방 = 보스 확정 */
  laps: number;
  /** 바퀴별 맵 (v6.466 — 맵 고정): [n-1] = n바퀴 미로. 굳힌 맵(maps/ch<N>.json, stageLapMaze)의 시드 — 원정 branch.seed 에 실린다 */
  maps: StageLapMap[];
}

/** 스테이지 한 바퀴의 맵: 굳힌 맵 시드 (굳힌 맵이 아직 없으면 스테이지 id·바퀴 고정 시드 — 맵 만드는 도구가 처음 돌 때만) */
export interface StageLapMap {
  seed: number;
}

/** 스테이지 id·바퀴 → 고정 미로 시드 (FNV-1a) — 굳힌 맵을 만들 때 첫 시드 */
export function stageMapSeed(id: string, lap: number, salt = 'stage'): number {
  let h = 0x811c9dc5;
  for (const ch of `${salt}:${id}:${lap}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return h >>> 0;
}

export interface ChapterDef {
  no: number;
  region: string;
  name: string;
  groundId: string;
  /** 배경 그림 키 (scene.chapter.<n> — 그림 대기, 없으면 토큰 단색) */
  bg: string;
  /** 자주 나오는 속성 덮어쓰기 (없으면 사냥터 값) */
  elements?: string[];
  stages: StageDef[];
}

export interface RegionDef { id: string; name: string }

/** 자동 노드 좌표: 왼쪽 → 오른쪽 지그재그 (그림 오기 전 임시 — ⑤장) */
export function autoNodePos(i: number, n: number): { x: number; y: number } {
  const x = n <= 1 ? 50 : 10 + (80 * i) / (n - 1);
  const y = i % 2 === 0 ? 62 : 38;
  return { x: Math.round(x * 10) / 10, y };
}

function parse(): { regions: RegionDef[]; chapters: ChapterDef[] } {
  const r = raw as unknown as { regions: RegionDef[]; chapters: (Omit<ChapterDef, 'stages'> & { stages: { id: string; rec: string; x?: number; y?: number; laps?: number }[] })[] };
  const bal = BALANCE.provisional.adventure.stages;
  const errors: string[] = [];
  let k = 0;
  const regionIds = new Set(r.regions.map((x) => x.id));
  const chapters = r.chapters.map((c, ci) => {
    if (c.no !== ci + 1) errors.push(`챕터 번호 ${c.no} (순서 ${ci + 1})`);
    if (!regionIds.has(c.region)) errors.push(`챕터 ${c.no} 지역 ${c.region}`);
    if (!isGroundId(c.groundId)) errors.push(`챕터 ${c.no} 사냥터 ${c.groundId}`);
    if (c.elements && (c.elements.length < 2 || c.elements.length > 3 || !c.elements.every(isElement))) errors.push(`챕터 ${c.no} elements`);
    const stages: StageDef[] = c.stages.map((s, si) => {
      const b = bal[k++];
      if (!b || b.id !== s.id) errors.push(`스테이지 ${s.id}: balance adventure.stages 와 순서가 다르다 (${b?.id ?? '없음'})`);
      if (s.id !== `${c.no}-${si + 1}`) errors.push(`스테이지 id ${s.id}`);
      if (!(STAGE_RUNGS as readonly string[]).includes(s.rec)) errors.push(`스테이지 ${s.id} rec ${s.rec}`);
      const auto = autoNodePos(si, c.stages.length);
      const laps = typeof s.laps === 'number' ? s.laps : 0;
      if (!Number.isInteger(laps) || laps < 1 || laps > 5) errors.push(`스테이지 ${s.id} laps ${s.laps}`);
      const fixed = encodedStageMaps(s.id);
      const maps = Array.from({ length: laps }, (_, i) => ({ seed: fixed[i] ? fixed[i]!.seed >>> 0 : stageMapSeed(s.id, i + 1) }));
      return { id: s.id, chapter: c.no, index: si + 1, R: b?.R ?? 50, A: b?.A ?? 1, kind: b?.kind ?? 'normal', rec: s.rec as StageRung, x: typeof s.x === 'number' ? s.x : auto.x, y: typeof s.y === 'number' ? s.y : auto.y, laps, maps };
    });
    return { no: c.no, region: c.region, name: c.name, groundId: c.groundId, bg: c.bg, ...(c.elements ? { elements: [...c.elements] } : {}), stages };
  });
  if (k !== bal.length) errors.push(`스테이지 수 ${k} ≠ balance ${bal.length}`);
  if (errors.length) throw new Error(`모험 챕터 데이터 오류: ${errors.join(', ')}`);
  return { regions: r.regions, chapters };
}

const DATA = parse();
export const REGIONS: readonly RegionDef[] = DATA.regions;
export const CHAPTERS: readonly ChapterDef[] = DATA.chapters;
/** 모든 스테이지 (진행 순서) */
export const STAGES: readonly StageDef[] = CHAPTERS.flatMap((c) => c.stages);
export const FIRST_STAGE_ID: string = STAGES[0]!.id;

export function getStage(id: string | undefined | null): StageDef | null {
  return (id && STAGES.find((s) => s.id === id)) || null;
}
export function isStageId(id: unknown): id is string {
  return typeof id === 'string' && STAGES.some((s) => s.id === id);
}
export function getChapter(no: number): ChapterDef | null {
  return CHAPTERS[no - 1] ?? null;
}
export function chapterOfStage(id: string): ChapterDef | null {
  const s = getStage(id);
  return s ? getChapter(s.chapter) : null;
}
export function regionOf(c: ChapterDef): RegionDef {
  return REGIONS.find((r) => r.id === c.region) ?? REGIONS[0]!;
}
/** 진행 순서 번호 (0부터, 없으면 −1) */
export function stageOrder(id: string): number {
  return STAGES.findIndex((s) => s.id === id);
}
/** 다음 스테이지 (마지막이면 null) */
export function nextStage(id: string): StageDef | null {
  const i = stageOrder(id);
  return i >= 0 ? STAGES[i + 1] ?? null : null;
}
/** 챕터 마지막(보스) 스테이지 */
export function chapterBossStage(no: number): StageDef | null {
  const c = getChapter(no);
  return c ? c.stages[c.stages.length - 1]! : null;
}

// 모험 종류별 규칙 (GDD 6-17 v6.569, C.856): 도중에 스스로 끝내는 길(midReturn)이 있는가 — 스토리·튜토리얼 = 없음(끝까지), 무한 = 있음. 종족 무관 데이터
import modesRaw from './modes.json';
export type AdventureKind = 'story' | 'tutorial' | 'endless' | 'raid' | 'free';
export interface AdventureModeRule { midReturn: boolean; /** 걷기·전투 일시정지 [포기] (C.862) — midReturn 없는 모험의 끝내는 길 */ canGiveUp: boolean; /** [포기] 컨디션 패널티를 거는가 (C.878 — 튜토리얼 없음) */ giveUpPenalty: boolean }
export const ADVENTURE_MODES: Readonly<Record<AdventureKind, AdventureModeRule>> = modesRaw as unknown as Record<AdventureKind, AdventureModeRule>;
for (const k of ['story', 'tutorial', 'endless', 'raid', 'free'] as const) {
  if (typeof ADVENTURE_MODES[k]?.midReturn !== 'boolean') throw new Error(`modes.json: ${k}.midReturn 이 없다`);
  if (typeof ADVENTURE_MODES[k]?.canGiveUp !== 'boolean') throw new Error(`modes.json: ${k}.canGiveUp 이 없다`);
  if (typeof ADVENTURE_MODES[k]?.giveUpPenalty !== 'boolean') throw new Error(`modes.json: ${k}.giveUpPenalty 가 없다`);
}

// 모험 [포기] 문구 (GDD 6-11 v6.591, C.878): 확인 창·결과 카드 — 종족 무관 데이터, provisional
import giveUpRaw from './giveUp.json';
export interface GiveUpText { title: string; body: string; penalty: string; yes: string; noWalk: string; noBattle: string; resultTitle: string }
export const GIVE_UP_TEXT: Readonly<GiveUpText> = giveUpRaw as GiveUpText;
for (const k of ['title', 'body', 'penalty', 'yes', 'noWalk', 'noBattle', 'resultTitle'] as const) {
  if (typeof GIVE_UP_TEXT[k] !== 'string' || !GIVE_UP_TEXT[k]) throw new Error(`giveUp.json: ${k} 가 없다`);
}
/** '컨디션 −n' 한 줄 — 패널티가 0 이면 null (튜토리얼) */
export function giveUpPenaltyText(n: number): string | null {
  return n > 0 ? GIVE_UP_TEXT.penalty.replace('{n}', String(n)) : null;
}
