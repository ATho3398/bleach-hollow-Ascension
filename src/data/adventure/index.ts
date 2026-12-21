// 일반 모험 챕터·스테이지 (GDD 6-1·6-8 v6.405, C.678 — 레벨 디자인 v3 ③·⑤장). 종족 무관 데이터 — 엔진은 챕터 번호·스테이지 id 만 다룬다(종족 분기 없음).
// 스테이지 수치(R·A·종류)는 balance provisional.adventure.stages — 여기 데이터와 id·순서가 같아야 한다(불러올 때 검사).
import { BALANCE } from '../../config/balance';
import { isElement } from '../elements';
import { isGroundId } from '../grounds';
import raw from './chapters.json';
import { ENEMIES } from '../enemies';
import { stageMapData, stageMaze, stageLine } from './maps';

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
  /** 고정 맵 시드 (GDD 6-17 v6.613 — 한 스테이지 = 외길 한 번, 바퀴 없음): 굳힌 맵(maps/ch<N>.json, stageMaze)의 시드 — 원정 branch.seed 에 실린다 */
  mapSeed: number;
  /** 걸음 수 (출발 → 보스방) */
  steps: number;
  /** 나오는 고정 적 id (전투·강적 칸 순서대로 — 보스·이벤트 칸 방 적 제외) */
  foes: readonly string[];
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
  const r = raw as unknown as { regions: RegionDef[]; chapters: (Omit<ChapterDef, 'stages'> & { stages: { id: string; rec: string; x?: number; y?: number }[] })[] };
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
      // 고정 맵·고정 적 검사 (v6.613): 맵이 있고, 전투·강적 칸 수 = 적 수, 칸 종류와 적 등급이 맞고, 이벤트 칸이 있으면 방 전투 적(일반·강적)이 있다
      const md = stageMapData(s.id);
      let mapSeed = 0;
      let steps = 0;
      if (!md) errors.push(`스테이지 ${s.id}: 맵(maps/ch${c.no}.json)이 없다`);
      else {
        try {
          const m = stageMaze(s.id)!;
          const line = stageLine(s.id);
          mapSeed = m.seed >>> 0;
          steps = line.length - 1;
          const fights = line.filter((id) => m.cells[id]!.kind === 'battle' || m.cells[id]!.kind === 'elite');
          if (fights.length !== md.enemies.length) errors.push(`스테이지 ${s.id}: 전투 칸 ${fights.length} ≠ 적 ${md.enemies.length}`);
          fights.forEach((id, i) => {
            const e = ENEMIES.find((x) => x.id === md.enemies[i] && !x.testOnly);
            if (!e || e.class !== (m.cells[id]!.kind === 'elite' ? 'elite' : 'normal')) errors.push(`스테이지 ${s.id}: ${i + 1}번째 적 ${md.enemies[i]}`);
          });
          const hasEvent = line.some((id) => m.cells[id]!.kind === 'event');
          for (const cls of ['normal', 'elite'] as const) {
            const rid = md.roomEnemies?.[cls];
            if (hasEvent && !rid) errors.push(`스테이지 ${s.id}: roomEnemies.${cls} 가 없다`);
            if (rid && ENEMIES.find((x) => x.id === rid && !x.testOnly)?.class !== cls) errors.push(`스테이지 ${s.id}: roomEnemies.${cls} ${rid}`);
          }
          // 보스방 강적 (C.909): 있으면 강적 id
          if (md.boss !== undefined && ENEMIES.find((x) => x.id === md.boss && !x.testOnly)?.class !== 'elite') errors.push(`스테이지 ${s.id}: boss ${md.boss} (강적 id)`);
        } catch (err) {
          errors.push(String((err as Error).message));
        }
      }
      return { id: s.id, chapter: c.no, index: si + 1, R: b?.R ?? 50, A: b?.A ?? 1, kind: b?.kind ?? 'normal', rec: s.rec as StageRung, x: typeof s.x === 'number' ? s.x : auto.x, y: typeof s.y === 'number' ? s.y : auto.y, mapSeed, steps, foes: md ? [...md.enemies] : [] };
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
/** 종족별 스토리 이름 덮어쓰기 (GDD 6-2 v6.648, C.930 — 검수504 결정 D): 종족 설정 storyNames. 없는 키 = 공용 chapters.json 이름. 종족 분기 없음(데이터만) */
export interface StoryNames {
  /** 지역 id → 이름 */
  regions?: Readonly<Record<string, string>>;
  /** 챕터 번호('1'~) → 이름 */
  chapters?: Readonly<Record<string, string>>;
  /** 임시 이름 표시 (18절) */
  provisional?: boolean;
}
export function regionOf(c: ChapterDef, names?: StoryNames | null): RegionDef {
  const r = REGIONS.find((x) => x.id === c.region) ?? REGIONS[0]!;
  const n = names?.regions?.[r.id];
  return n ? { id: r.id, name: n } : r;
}
/** 챕터 이름 (종족 덮어쓰기 → 공용) */
export function chapterName(c: Pick<ChapterDef, 'no' | 'name'>, names?: StoryNames | null): string {
  return names?.chapters?.[String(c.no)] ?? c.name;
}
/** 모험 무대 한 줄 (C.909 검수490 9번 — 상태 화면 머리 줄): 마지막으로 간 스토리 스테이지의 챕터(없으면 1챕터)를 챕터 지도 띠와 같은 꼴로 '웨코문도 1 · 사막숲' */
export function storyPlaceLabel(lastStageId: string | null | undefined, names?: StoryNames | null): string {
  const c = (lastStageId ? chapterOfStage(lastStageId) : null) ?? getChapter(1);
  return c ? `${regionOf(c, names).name} ${c.no} · ${chapterName(c, names)}` : '';
}
/** 종족 storyNames 검사 오류 (faction 검사에서 부른다): 알 수 없는 지역 id·챕터 번호·빈 이름 */
export function storyNamesErrors(v: unknown): string[] {
  if (v === undefined) return [];
  const isRec = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
  if (!isRec(v)) return ['storyNames: 객체여야 한다'];
  const errors: string[] = [];
  const okName = (x: unknown) => typeof x === 'string' && x.trim().length > 0;
  if (v.regions !== undefined) {
    if (!isRec(v.regions)) errors.push('storyNames.regions: 객체여야 한다');
    else for (const [k, n] of Object.entries(v.regions)) if ((!REGIONS.some((r) => r.id === k) || !okName(n))) errors.push(`storyNames.regions.${k}: 알 수 없는 지역이거나 빈 이름`);
  }
  if (v.chapters !== undefined) {
    if (!isRec(v.chapters)) errors.push('storyNames.chapters: 객체여야 한다');
    else for (const [k, n] of Object.entries(v.chapters)) if (!getChapter(Number(k)) || !okName(n)) errors.push(`storyNames.chapters.${k}: 알 수 없는 챕터이거나 빈 이름`);
  }
  return errors;
}
/** 해방·장비 권장 안내 (GDD 6-8 v6.648, C.930 — 검수504 결정 C): balance adventure.gearHintFromChapter 챕터부터 스테이지 창 권장 줄에 한 줄. {ascended} = 종족 해방 이름. 이전 챕터면 null */
export function gearHintText(chapterNo: number, ascendedName: string): string | null {
  if (chapterNo < BALANCE.provisional.adventure.gearHintFromChapter) return null;
  return ((raw as unknown as { gearHint: string }).gearHint).replace('{ascended}', ascendedName);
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
export interface AdventureModeRule { /** 바퀴 개념이 있는가 (v6.613, C.900 — 스토리·튜토리얼 = 없음: 처음부터 보스까지 한 번. 화면의 바퀴 표기·바퀴 끝 규칙은 이 값으로 가른다) */ laps: boolean; midReturn: boolean; /** 걷기·전투 일시정지 [포기] (C.862) — midReturn 없는 모험의 끝내는 길 */ canGiveUp: boolean; /** [포기] 컨디션 패널티를 거는가 (C.878 — 튜토리얼 없음) */ giveUpPenalty: boolean }
export const ADVENTURE_MODES: Readonly<Record<AdventureKind, AdventureModeRule>> = modesRaw as unknown as Record<AdventureKind, AdventureModeRule>;
for (const k of ['story', 'tutorial', 'endless', 'raid', 'free'] as const) {
  if (typeof ADVENTURE_MODES[k]?.laps !== 'boolean') throw new Error(`modes.json: ${k}.laps 가 없다`);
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
