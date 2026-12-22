// 칭호 데이터 (GDD 11-3). 조건은 titles.json, 값은 전부 provisional.
import { FORM_KINDS, pickFaction, type TitleCondition, type TitleDef } from '../schema';
import { isElement } from '../elements';
import { tryGetForm } from '../evolution';
import raw from './titles.json';
import { isBossId } from '../bosses';
import { BOSS_RUSH, getBossRush } from '../bossRush';
import { getGearLegend } from '../gear';
import { RANK_COUNT } from '../ranks';
import { parseUniqueFx } from '../uniqueFx';
import { CHAPTERS } from '../adventure';
import { BALANCE } from '../../config/balance';

const TOWER_FLOORS = BALANCE.provisional.tower.floors;

/** 조건 트리의 오류 목록 (속성·진화체 id 가 실제로 있는지, min 이 양수인지) */
export function validateCondition(c: TitleCondition): string[] {
  switch (c.type) {
    case 'and':
      return c.all.length === 0 ? ['and 가 비었다'] : c.all.flatMap(validateCondition);
    case 'or':
      return c.any.length === 0 ? ['or 가 비었다'] : c.any.flatMap(validateCondition);
    case 'passedForm':
      return tryGetForm(c.formId) ? [] : [`알 수 없는 진화체 ${c.formId}`];
    case 'absorbCount': {
      const e = c.min > 0 ? [] : ['min 은 1 이상'];
      return c.element && !isElement(c.element) ? [...e, `알 수 없는 속성 ${c.element}`] : e;
    }
    case 'rankReached':
      return Number.isInteger(c.rank) && c.rank >= 1 && c.rank <= 10 ? [] : [`rankReached: rank 는 1~10`];
    case 'bossDefeated':
      return isBossId(c.bossId) ? [] : [`알 수 없는 보스 ${c.bossId}`];
    case 'legendCrafted':
      return getGearLegend(c.legendId) ? [] : [`알 수 없는 전설 ${c.legendId}`];
    case 'towerFloorCleared':
      return Number.isInteger(c.floor) && c.floor >= 1 && c.floor <= TOWER_FLOORS ? [] : [`towerFloorCleared: floor 는 1~${TOWER_FLOORS}`];
    case 'lineageStatTotal': {
      const tiers = BALANCE.provisional.stats.tierTotals.length;
      const e: string[] = (FORM_KINDS as readonly string[]).includes(c.lineageKind) ? [] : [`알 수 없는 진화체 종류 ${c.lineageKind}`];
      if (!(Number.isInteger(c.minTier) && c.minTier >= 1 && c.minTier <= tiers)) e.push(`lineageStatTotal: minTier 는 1~${tiers}`);
      if (!(Number.isInteger(c.totalOfTier) && c.totalOfTier >= 1 && c.totalOfTier <= tiers)) e.push(`lineageStatTotal: totalOfTier 는 1~${tiers}`);
      return e;
    }
    case 'chapterBossCleared':
      return CHAPTERS.some((x) => x.no === c.chapter) ? [] : [`알 수 없는 챕터 ${c.chapter}`];
    case 'rankNumberWon':
      return [
        ...(Number.isInteger(c.number) && c.number >= 1 && c.number <= RANK_COUNT ? [] : [`rankNumberWon: number 는 1~${RANK_COUNT}`]),
        ...(c.min > 0 ? [] : ['rankNumberWon: min 은 1 이상']),
      ];
    case 'bossRushWon':
      return [...(getBossRush(c.bossId) ? [] : [`알 수 없는 보스전 보스 ${c.bossId}`]), ...(c.min > 0 ? [] : ['bossRushWon: min 은 1 이상'])];
    case 'bossRushSwift':
      return c.min > 0 && c.maxSeconds > 0 && c.minEvade >= 0 && c.minEvade < 1 && (c.minBossOrder === undefined || (Number.isInteger(c.minBossOrder) && c.minBossOrder >= 1 && c.minBossOrder <= BOSS_RUSH.length))
        ? [] : ['bossRushSwift: min·maxSeconds 는 0 초과, minEvade 는 0~1, minBossOrder 는 보스전 순번'];
    case 'chainUses':
      return [1, 2, 3].includes(c.chain) && c.min > 0 ? [] : ['chainUses: chain 1~3, min 1 이상'];
    case 'evolvedAfter':
      return [c.from, c.to].filter((k) => !(FORM_KINDS as readonly string[]).includes(k)).map((k) => `알 수 없는 진화체 종류 ${k}`);
    case 'evCapFilled':
      return Number.isInteger(c.minTier) && c.minTier >= 1 && c.minTier <= BALANCE.provisional.stats.evCapTotal.length ? [] : ['evCapFilled: minTier 가 단계 밖'];
    case 'gearWorn':
      return getGearLegend(c.legend) ? [] : [`알 수 없는 전설 장비 ${c.legend}`];
    case 'liberationsAfterBoss':
      return [...(c.bossId === null || isBossId(c.bossId) || getBossRush(c.bossId) ? [] : [`알 수 없는 보스 ${c.bossId}`]), ...(c.min > 0 ? [] : ['liberationsAfterBoss: min 은 1 이상'])];
    default:
      return 'min' in c && !(c.min > 0) ? [`${c.type}: min 은 1 이상`] : [];
  }
}

export function parseTitle(r: unknown): TitleDef {
  const t = (r ?? {}) as Partial<TitleDef>;
  if (typeof t.id !== 'string' || !t.id || typeof t.name !== 'object' || t.name === null) throw new Error(`칭호 데이터 오류 (${String(t.id ?? '?')}): id, name`);
  if (t.factions !== undefined) {
    if (!Array.isArray(t.factions) || t.factions.length === 0) throw new Error(`칭호 데이터 오류 (${t.id}): factions 는 비지 않은 목록`);
    for (const f of t.factions) if (typeof (t.name as Record<string, unknown>)[f] !== 'string' && typeof (t.name as Record<string, unknown>)['*'] !== 'string') throw new Error(`칭호 데이터 오류 (${t.id}): 종족 ${f} 이름이 없다`);
  }
  if (t.condition) {
    if (t.provisional !== true) throw new Error(`칭호 데이터 오류 (${t.id}): 조건이 있으면 provisional: true (11-7 미정)`);
    const errors = validateCondition(t.condition);
    if (errors.length > 0) throw new Error(`칭호 데이터 오류 (${t.id}): ${errors.join(', ')}`);
  }
  parseUniqueFx(t.effects, `칭호 ${t.id}`);
  return { ...(t as TitleDef), condition: t.condition ?? null };
}

export const TITLES: readonly TitleDef[] = (raw as unknown[]).map(parseTitle);

/** 조건이 '그때 단 칭호'로 가리키는 칭호 id 들 */
function wornTitleIds(c: TitleCondition): string[] {
  if (c.type === 'and') return c.all.flatMap(wornTitleIds);
  if (c.type === 'or') return c.any.flatMap(wornTitleIds);
  return 'title' in c && c.title !== undefined ? [c.title] : [];
}
for (const t of TITLES) for (const id of t.condition ? wornTitleIds(t.condition) : []) if (!TITLES.some((x) => x.id === id)) throw new Error(`칭호 데이터 오류 (${t.id}): 알 수 없는 칭호 ${id}`);

/** 이 종족 트랙의 칭호인가 (factions 가 없으면 모두) */
export function titleForFaction(t: Pick<TitleDef, 'factions'>, factionId: string): boolean {
  return t.factions === undefined || t.factions.includes(factionId);
}

/** 이 종족에게 보이는 칭호 목록 (도감·개수) */
export function titlesForFaction(factionId: string, defs: readonly TitleDef[] = TITLES): TitleDef[] {
  return defs.filter((d) => titleForFaction(d, factionId));
}

/** 종족별 이름. 다른 종족 전용 칭호(그 종족 트랙에서 받은 것)는 그 종족 이름으로 */
export function titleName(t: TitleDef, factionId: string): string {
  return pickFaction(t.name, titleForFaction(t, factionId) ? factionId : t.factions![0]!);
}

/** 해금한 칭호의 조건 한 줄 (GDD 11-3 — 해금 전에는 부르지 않는다). 없으면 null */
export function titleConditionText(t: TitleDef, factionId: string): string | null {
  return t.conditionText ? pickFaction(t.conditionText, titleForFaction(t, factionId) ? factionId : t.factions![0]!) : null;
}

/** 종족별로 나뉜 칭호: 그 종족 칭호가 아니면 갈라져 나온(splitFrom) 그 종족 칭호 id 로. 없으면 그대로 */
export function splitTitleId(id: string, factionId: string): string {
  const def = TITLES.find((d) => d.id === id);
  if (!def || titleForFaction(def, factionId)) return id;
  return TITLES.find((d) => d.splitFrom?.includes(id) && titleForFaction(d, factionId))?.id ?? id;
}
