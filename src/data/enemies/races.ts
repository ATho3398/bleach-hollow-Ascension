// 적 종족 (GDD 6-7): 사신 · 퀸시 · 호로 · 인간. 상성은 없다 — 종족별 피해 효과(전설 고유 효과·칭호)만 이 값을 읽는다.
// 도전의 탑·요일던전은 적 테이블의 적을 능력치 그대로 다른 종족으로 바꿔 쓴다(raceVariant). 표 = races.json, 코드에 종족 id 분기 없음
import { pickFaction, type EnemyDef, type EnemyPatternKind, type PerFaction } from '../schema';
import raw from './races.json';

export type RaceId = string;

interface RaceTable {
  order: RaceId[];
  names: Record<RaceId, string>;
  variants: Record<RaceId, { look: string; names: Record<EnemyPatternKind, string> }>;
  lookScale: number;
  lookFieldScale: number;
  /** 임시 외형(사람형 종이인형)의 얼굴 위치 — 미니 얼굴 칸 (faceCrop 과 같은 기준) */
  lookFace: { x: number; y: number; zoom: number };
  tower: { from: number; to: number; races: RaceId[] }[];
  daily: RaceId[];
}
const TABLE = raw as unknown as RaceTable;

export const RACE_IDS: readonly RaceId[] = TABLE.order;
/** 종족 변형이 있는 종족 (도감 카드 순서) */
export const VARIANT_RACES: readonly RaceId[] = RACE_IDS.filter((r) => TABLE.variants[r]);

export const isRace = (v: unknown): v is RaceId => typeof v === 'string' && RACE_IDS.includes(v);

/** race 칸 검증: 종족 하나, 또는 내 종족별 표({ '*': …, shinigami: … } — 번호 보유자처럼 이름이 내 종족에 따라 바뀌는 적) */
export function isRaceField(v: unknown): v is EnemyDef['race'] {
  if (isRace(v)) return true;
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false;
  const o = v as Record<string, unknown>;
  return isRace(o['*']) && Object.values(o).every(isRace);
}

/** 이 적의 종족 (내 종족 id 로 고름) */
export function raceOf(def: Pick<EnemyDef, 'race'>, factionId: string): RaceId {
  return typeof def.race === 'string' ? def.race : pickFaction(def.race as PerFaction<RaceId>, factionId);
}

export const raceName = (race: RaceId): string => TABLE.names[race] ?? race;
/** 화면 글자: 이 적의 종족 이름 */
export const enemyRaceName = (def: Pick<EnemyDef, 'race'>, factionId: string): string => raceName(raceOf(def, factionId));

const SEP = '@';

/** 적 id 가 종족 변형이면 원래 적 id 와 종족, 아니면 null */
export function parseVariantId(id: string): { base: string; race: RaceId } | null {
  if (typeof id !== 'string') return null; // 옛 기록엔 적 id 가 없을 수 있다
  const i = id.lastIndexOf(SEP);
  if (i <= 0) return null;
  const race = id.slice(i + 1);
  return TABLE.variants[race] ? { base: id.slice(0, i), race } : null;
}

/** 종족만 바꾼 적: 능력치·속성·패턴은 그대로, 이름·그림·종족만 다르다. 변형이 없는 종족(호로)이면 그대로 돌려준다 */
export function raceVariant(def: EnemyDef, race: RaceId): EnemyDef {
  const v = TABLE.variants[race];
  if (!v || def.race === race) return def;
  const { grade: _g, faceCrop: _f, ...rest } = def; // 등급(길리안·아쥬커스)·얼굴 위치는 원래 적 것이라 뺀다
  return { ...rest, id: `${def.id}${SEP}${race}`, race, name: { '*': v.names[def.pattern?.kind ?? 'basic'] }, provisional: true };
}

/** 종족 변형의 임시 그림(종이인형 외형) — 변형이 아니면 null */
export function variantLook(id: string): { rig: string; scale: number; fieldScale: number; face: { x: number; y: number; zoom: number } } | null {
  const v = parseVariantId(id);
  return v ? { rig: TABLE.variants[v.race]!.look, scale: TABLE.lookScale, fieldScale: TABLE.lookFieldScale, face: TABLE.lookFace } : null;
}

/** 사람형 종이인형의 얼굴 자리 (미니 얼굴 칸) */
export const HUMANOID_FACE = TABLE.lookFace;

const atOf = (list: readonly RaceId[], i: number): RaceId => list[((i % list.length) + list.length) % list.length]!;

/** 도전의 탑 이 층의 종족 (층 구간 표) */
export function towerRace(floor: number): RaceId {
  const seg = TABLE.tower.find((t) => floor >= t.from && floor <= t.to) ?? TABLE.tower[TABLE.tower.length - 1]!;
  return atOf(seg.races, floor - seg.from);
}

/** 요일던전 전투의 종족: 날·던전·몇 번째 판으로 돌아간다 (난수를 쓰지 않는다 — 같은 날 같은 적) */
export function dailyRace(day: number, dungeon: number, battle: number): RaceId {
  return atOf(TABLE.daily, day + dungeon + battle);
}
