// 고유 무기 세이브 동작 (GDD 9-1 v6.269, C.583 → v6.297 부위 4개 C.595): 부위 강화(골드 + 제련석) · 각인석 장착/빼기 · 제련석·각인석 얻기 · 전투에 싣는 장비 + 무기 합계.
// 계산은 engine/weapon.ts, 이름은 종족 설정(weaponName·refineStoneName), 수치는 balance.ts provisional.weapon. 런 로그 weapon.
import { BALANCE } from './config/balance';
import { GEAR_GRADES, GEAR_GRADE_NAMES, GEAR_SLOTS } from './data/gear';
import { FACTIONS } from './data/factions';
import type { FactionConfig } from './engine/faction';
import { addUniqueFx, carryOfItems, findGear, type CarrySource, type GearCarry, type GearItem } from './engine/gear';
import type { WeaponRecord } from './engine/runLog';
import { ENGRAVE_SLOTS, engraveFuseGrade, engraveFuseInfo, engravePlusCost, engravePlusNext, engraveValue, parseEngraveId, rollEngraveFuse, weaponCarryItems, weaponCostBetween, weaponEnhanceCost, weaponPartStats, WEAPON_PARTS, type WeaponPart, type WeaponState, type WeaponStatLine, type EngraveEffect } from './engine/weapon';
import type { SaveData } from './game';
import { statName } from './data/elements';
import { numText } from './numText';
import { featureUnlocked } from './engine/unlocks';
import { wornTitleEffects } from './titleWear';
import { extraFxOf } from './data/extraFx';
import { getFaction } from './data/factions';
import { combatEvolutionOf, kitActive } from './engine/evolution/evolution';
import { petAllowed } from './engine/pet';
import type { UniqueFx } from './data/uniqueFx';

type WeaponsOf = Pick<SaveData, 'weapon' | 'factionId' | 'evolution'> & Partial<Pick<SaveData, 'transcendentId' | 'otherWeapons'>>;
type WeaponSave = Partial<Pick<SaveData, 'otherWeapons'>> & Pick<SaveData, 'shared' | 'weapon' | 'evolution' | 'factionId' | 'runLog' | 'activeExpedition'>;

function log(save: Pick<SaveData, 'runLog' | 'factionId'>, rec: Omit<WeaponRecord, 'at' | 'factionId'>, nowMs: number): void {
  (save.runLog.weapon ??= []).push({ at: nowMs, factionId: save.factionId, ...rec });
}

// ── 초월자의 무기 둘 (GDD 12-4 v6.668): 키웠던 캐릭터마다 하나 — weapon = 트랙 종족 것, otherWeapons = 나머지 ──

/** 이 트랙이 가진 무기들의 종족 id (종족 설정 순서). 캐릭터 트랙 = 자기 것 하나 */
export function weaponKeysOf(save: WeaponsOf): string[] {
  return FACTIONS.map((f) => f.id).filter((id) => id === save.factionId || save.otherWeapons?.[id] !== undefined);
}

/** 그 종족의 무기 (없으면 트랙 종족 것) */
export function weaponOfKey(save: Pick<WeaponsOf, 'weapon' | 'factionId' | 'otherWeapons'>, key: string = save.factionId): WeaponState {
  return key === save.factionId ? save.weapon : save.otherWeapons?.[key] ?? save.weapon;
}

/** 전투에 쓰는 무기: 전투 기반이 키웠던 캐릭터 = 그 무기. '초월자' 기반 = 부위마다 높은 단계 + 세 부위 합이 높은 쪽의 각인석(같으면 종족 설정에서 앞쪽) — 저장하지 않고 그때 계산 */
export function combatWeaponOf(save: WeaponsOf): WeaponState {
  const keys = weaponKeysOf(save);
  if (keys.length < 2) return save.weapon;
  const cur = save.evolution.basis?.current;
  if (cur !== undefined && keys.includes(cur)) return weaponOfKey(save, cur);
  const all = keys.map((k) => weaponOfKey(save, k));
  const top = all.reduce((a, w) => (weaponLevelSum(w) > weaponLevelSum(a) ? w : a));
  return { parts: Object.fromEntries(WEAPON_PARTS.map((p) => [p, Math.max(...all.map((w) => w.parts[p]))])) as Record<WeaponPart, number>, engraves: [...top.engraves] };
}

/** 고른 무기 하나를 그 캐릭터의 무기처럼 다루는 세이브 (무기 탭 — 강화·각인·표시 함수가 그대로 쓰인다). 재화·기록은 원래 세이브에 쓰인다 */
export function withWeapon(save: SaveData, key: string): SaveData {
  const e = save.evolution;
  const view = Object.create(save) as SaveData;
  const own = (k: keyof SaveData, value: unknown) => Object.defineProperty(view, k, { value, enumerable: true });
  own('weapon', weaponOfKey(save, key));
  own('factionId', key);
  if (e.basis?.builds[key]) own('evolution', { ...e, basis: { ...e.basis, current: key } });
  return view;
}

/** 고유 무기 몫만 (능력치 줄·각인석) — 장비 화면 능력치 합계용 */
export function weaponCarryOf(save: Pick<SaveData, 'shared'> & WeaponsOf): CarrySource[] {
  return save.weapon && featureUnlocked(save, 'weapon') ? weaponCarryItems(combatWeaponOf(save), save.evolution, save.factionId) : [];
}

type CarrySave = Partial<Pick<SaveData, 'otherWeapons'>> & Pick<SaveData, 'shared' | 'weapon' | 'evolution' | 'factionId' | 'nest' | 'titles' | 'titleWorn'>;

/** 지금 몸·펫의 추가 효과 (C.1003, 기본 빈 목록): 진화체 = 지금 전투에 쓰는 진화체(초월자 전용 몸이면 없음) · 펫 = 1번째 칸 펫(고유·공통 특성과 같은 칸) */
function bodyExtraFx(save: CarrySave, pet: boolean): readonly UniqueFx[] {
  const form = save.evolution && !kitActive(save.evolution) ? extraFxOf('forms', combatEvolutionOf(save.evolution).formId) : [];
  const id = pet ? save.shared.pets?.active : null;
  const petFx = extraFxOf('pets', id);
  return petFx.length && featureUnlocked(save, 'pet') && petAllowed(id, getFaction(save.factionId).pets) ? [...form, ...petFx] : form;
}

/** 장비 목록 + 고유 무기 + 단 칭호 효과 + 진화체·펫 추가 효과 = 전투에 싣는 합계. 아무것도 없으면 null (비교 창은 칸을 바꾼 목록으로 부른다). pet = 펫을 데려가는 전투인가 */
export function carryWith(save: CarrySave, gear: readonly GearItem[], pet = true): GearCarry | null {
  const items: CarrySource[] = [...gear, ...weaponCarryOf(save)];
  const own = [...wornTitleEffects(save), ...bodyExtraFx(save, pet)];
  if (items.length === 0 && own.length === 0) return null;
  const c = carryOfItems(items);
  addUniqueFx(c, own);
  c.factionId = save.factionId;
  c.risk = save.nest?.risk ?? 0;
  return c;
}

/** 전투에 싣는 합계 = 낀 장비 + 고유 무기(능력치 줄·각인석 — 무기가 열린 뒤만, GDD 9-1 v6.298 4단계) + 단 칭호 효과 + 진화체·펫 추가 효과. 아무것도 없으면 null (gearCarry 자리를 대신한다) */
export function loadoutCarry(save: CarrySave, pet = true): GearCarry | null {
  const g = save.shared.gear;
  return carryWith(save, GEAR_SLOTS.map((s) => g.equipped[s]).filter((u): u is string => u !== null)
    .map((u) => findGear(g, u)).filter((i): i is GearItem => i !== undefined), pet);
}

export type WeaponEnhanceResult = { ok: true; part: WeaponPart; level: number; gold: number; stones: number } | { ok: false; reason: 'max' | 'gold' | 'stones' | 'expedition' };

/** 무기 부위 하나 강화 +1 (실패 없음, GDD 9-1 v6.297 ③): 골드·제련석을 쓰고 그 부위 단계 +1. 원정 중에는 못 한다. 런 로그 weapon enhance(part) */
export function enhanceWeapon(save: WeaponSave, part: WeaponPart, nowMs: number = Date.now()): WeaponEnhanceResult {
  if (save.activeExpedition != null) return { ok: false, reason: 'expedition' };
  const cost = weaponEnhanceCost(save.weapon.parts[part]);
  if (!cost) return { ok: false, reason: 'max' };
  if (save.shared.tradeCoins < cost.gold) return { ok: false, reason: 'gold' };
  if (save.shared.refineStones < cost.stones) return { ok: false, reason: 'stones' };
  save.shared.tradeCoins -= cost.gold;
  save.shared.refineStones -= cost.stones;
  const level = ++save.weapon.parts[part];
  log(save, { kind: 'enhance', part, level, gold: cost.gold, stones: cost.stones }, nowMs);
  return { ok: true, part, level, gold: cost.gold, stones: cost.stones };
}

export type WeaponEnhanceToResult = { ok: true; part: WeaponPart; from: number; level: number; gold: number; stones: number } | { ok: false; reason: 'max' | 'gold' | 'stones' | 'expedition' | 'target' };

/** 일괄 강화 (GDD 9-1 v6.504, 사용자 2026-12-09 "무기 강화 각 부위별로에 일괄강화도 넣어. 내가 몇강할지 선택할 수 있고(내 재료랑 재화 한도까지만 올릴 수 있음)"):
 *  target 까지 한 번에 — 실패 없는 강화라 +1 을 (target − 지금)번 한 것과 결과·비용·런 로그가 같다. 모자라면 아무것도 안 바뀐다(전부 아니면 없음) */
export function enhanceWeaponTo(save: WeaponSave, part: WeaponPart, target: number, nowMs: number = Date.now()): WeaponEnhanceToResult {
  if (save.activeExpedition != null) return { ok: false, reason: 'expedition' };
  const from = save.weapon.parts[part];
  if (from >= BALANCE.provisional.weapon.maxLevel) return { ok: false, reason: 'max' };
  if (!Number.isInteger(target) || target <= from || target > BALANCE.provisional.weapon.maxLevel) return { ok: false, reason: 'target' };
  const need = weaponCostBetween(from, target);
  if (save.shared.tradeCoins < need.gold) return { ok: false, reason: 'gold' };
  if (save.shared.refineStones < need.stones) return { ok: false, reason: 'stones' };
  let gold = 0, stones = 0;
  while (save.weapon.parts[part] < target) {
    const r = enhanceWeapon(save, part, nowMs);
    if (!r.ok) return { ok: false, reason: r.reason }; // 위에서 합계를 확인했으니 닿지 않는다
    gold += r.gold;
    stones += r.stones;
  }
  return { ok: true, part, from, level: save.weapon.parts[part], gold, stones };
}

/** 네 부위 강화 단계 합 (무기 '+n' 표시 대신 쓰는 요약) */
export function weaponLevelSum(w: Pick<SaveData['weapon'], 'parts'>): number {
  return WEAPON_PARTS.reduce((a, p) => a + w.parts[p], 0);
}

/** 각인 칸에 각인석 장착 (빈 칸이면 그냥, 차 있으면 있던 것은 가방으로 돌아오고 바꿈 — 임시·provisional). stone = null 이면 빼기. 성공 여부 */
export function setEngrave(save: WeaponSave, slot: number, stone: string | null, nowMs: number = Date.now()): boolean {
  if (save.activeExpedition != null) return false;
  const w = save.weapon;
  if (!Number.isInteger(slot) || slot < 0 || slot >= w.engraves.length) return false;
  const cur = w.engraves[slot] ?? null;
  if (stone !== null) {
    if (!parseEngraveId(stone) || (save.shared.engraves[stone] ?? 0) <= 0 || cur === stone) return false;
    save.shared.engraves[stone]! -= 1;
    if (save.shared.engraves[stone] === 0) delete save.shared.engraves[stone];
  } else if (cur === null) return false;
  if (cur) {
    save.shared.engraves[cur] = (save.shared.engraves[cur] ?? 0) + 1;
    log(save, { kind: 'unengrave', slot, stone: cur }, nowMs);
  }
  w.engraves[slot] = stone;
  if (stone) log(save, { kind: 'engrave', slot, stone }, nowMs);
  return true;
}

export type EngraveTarget = { from: 'bag'; id: string } | { from: 'slot'; slot: number; weapon?: string }; // weapon = 초월자의 무기 둘 중 어느 것(종족 id, 없으면 트랙 종족 것)
export type EngravePlusResult = { ok: true; stone: string; plus: number; gold: number; stones: number } | { ok: false; reason: 'none' | 'max' | 'gold' | 'stones' | 'expedition' };

/** 강화할 각인석 id (가방 = 그 id 를 1개 이상 가짐 · 칸 = 장착한 것). 없으면 null */
export function engraveTargetId(save: Pick<SaveData, 'shared' | 'weapon' | 'factionId' | 'otherWeapons'>, t: EngraveTarget): string | null {
  if (t.from === 'bag') return parseEngraveId(t.id) && (save.shared.engraves[t.id] ?? 0) > 0 ? t.id : null;
  return weaponOfKey(save, t.weapon).engraves[t.slot] ?? null;
}

/** 각인석 강화 +1 (C.796, GDD 9-1 — 사용자 2026-12-10 "각인석 강화는 단순히 수치 증가고 +3강까지 가능"): 실패 없음, 골드·제련석을 쓰고 그 각인석 하나가 +1 된 것으로 바뀐다.
 *  가방의 것(1개만 바뀜) · 무기에 장착한 것(칸 그대로) 둘 다 된다 — 장착한 것은 원정 중 못 한다(전투 능력치가 바뀌므로). 런 로그 weapon plus */
export function enhanceEngrave(save: WeaponSave, t: EngraveTarget, nowMs: number = Date.now()): EngravePlusResult {
  const id = engraveTargetId(save, t);
  if (!id) return { ok: false, reason: 'none' };
  if (t.from === 'slot' && save.activeExpedition != null) return { ok: false, reason: 'expedition' };
  const cost = engravePlusCost(id);
  const next = engravePlusNext(id);
  if (!cost || !next) return { ok: false, reason: 'max' };
  if (save.shared.tradeCoins < cost.gold) return { ok: false, reason: 'gold' };
  if (save.shared.refineStones < cost.stones) return { ok: false, reason: 'stones' };
  save.shared.tradeCoins -= cost.gold;
  save.shared.refineStones -= cost.stones;
  if (t.from === 'bag') {
    save.shared.engraves[id]! -= 1;
    if (save.shared.engraves[id] === 0) delete save.shared.engraves[id];
    save.shared.engraves[next] = (save.shared.engraves[next] ?? 0) + 1;
  } else weaponOfKey(save, t.weapon).engraves[t.slot] = next;
  const plus = parseEngraveId(next)!.plus;
  log(save, { kind: 'plus', stone: next, level: plus, gold: cost.gold, stones: cost.stones, ...(t.from === 'slot' ? { slot: t.slot } : {}) }, nowMs);
  return { ok: true, stone: next, plus, gold: cost.gold, stones: cost.stones };
}

export type EngraveFuseResult = { ok: true; success: boolean; stone: string; gold: number } | { ok: false; reason: 'mats' | 'gold' };

/** 각인석 합성 (C.796, GDD 9-1 — 사용자 2026-12-10 "아래등급 각인석 3개 합성하면 확률로 윗등급 각인석 뜸"): 가방의 같은 등급 각인석 3개(강화 0, 효과 달라도 됨) + 골드 →
 *  확률로 윗등급 1개(효과 = 재료 중 하나), 실패 = 재료 중 1개만 돌아옴. 재료·골드가 안 맞으면 아무것도 안 바뀐다. 런 로그 weapon fuse */
export function fuseEngraves(save: Pick<SaveData, 'shared' | 'runLog' | 'factionId'>, mats: readonly string[], rand: () => number = Math.random, nowMs: number = Date.now()): EngraveFuseResult {
  const grade = engraveFuseGrade(mats);
  const info = grade ? engraveFuseInfo(grade) : null;
  if (!grade || !info) return { ok: false, reason: 'mats' };
  const need: Record<string, number> = {};
  for (const m of mats) need[m] = (need[m] ?? 0) + 1;
  if (Object.entries(need).some(([id, n]) => (save.shared.engraves[id] ?? 0) < n)) return { ok: false, reason: 'mats' };
  if (save.shared.tradeCoins < info.gold) return { ok: false, reason: 'gold' };
  const r = rollEngraveFuse(mats, rand);
  if (!r) return { ok: false, reason: 'mats' };
  save.shared.tradeCoins -= info.gold;
  for (const [id, n] of Object.entries(need)) {
    save.shared.engraves[id]! -= n;
    if (save.shared.engraves[id] === 0) delete save.shared.engraves[id];
  }
  save.shared.engraves[r.out] = (save.shared.engraves[r.out] ?? 0) + 1;
  log(save, { kind: 'fuse', stone: r.out, success: r.success, mats: [...mats], gold: info.gold }, nowMs);
  return { ok: true, success: r.success, stone: r.out, gold: info.gold };
}

/** 각인석 얻기 (런 로그 weapon stone) */
export function gainEngrave(save: Pick<SaveData, 'shared' | 'runLog' | 'factionId'>, stone: string, source: NonNullable<WeaponRecord['source']>, nowMs: number, extra: Pick<WeaponRecord, 'from' | 'runId'> = {}): void {
  if (!parseEngraveId(stone)) return;
  save.shared.engraves[stone] = (save.shared.engraves[stone] ?? 0) + 1;
  log(save, { kind: 'stone', stone, source, ...extra }, nowMs);
}

/** 같은 각인석(효과·등급)을 가진 수: 가방 + 무기에 장착한 것, 강화한 것도 센다 */
export function engraveOwned(save: Pick<SaveData, 'shared' | 'weapon' | 'otherWeapons'>, stone: string): number {
  const k = parseEngraveId(stone);
  const same = (id: string | null): boolean => { const p = parseEngraveId(id); return !!k && !!p && p.effect === k.effect && p.grade === k.grade; };
  const bag = Object.entries(save.shared.engraves).reduce((a, [id, n]) => a + (same(id) ? n : 0), 0);
  return bag + [save.weapon, ...Object.values(save.otherWeapons ?? {})].reduce((a, w) => a + w.engraves.filter(same).length, 0);
}

/** 제련석 얻기 (런 로그 weapon refine). 실제로 더한 수 */
export function gainRefine(save: Pick<SaveData, 'shared' | 'runLog' | 'factionId'>, amount: number, source: NonNullable<WeaponRecord['source']>, nowMs: number): number {
  const n = Math.max(0, Math.floor(amount));
  if (n <= 0) return 0;
  save.shared.refineStones += n;
  log(save, { kind: 'refine', amount: n, source }, nowMs);
  return n;
}

// ── 문구 ──

/** 능력치가 아닌 각인석의 짧은 이름 (provisional — 하는 일 설명은 ui/uniqueText) */
const ENGRAVE_NAMES: Record<Exclude<EngraveEffect, 'aspd' | 'bspd' | 'atk' | 'int'>, string> = {
  element: '속성 피해', blockShare: '메인 블록 확률',
  startBlock: '시작 블록',
  opener: '초반 피해',
  hitHeal: '타격 회복',
  critNext: '치명 연계',
  alternate: '교차 강화',
  chainShield: '체인 보호막',
  hurtBlock: '피격 블록',
  lowTaken: '위기 방어',
  voidGauge: '폭주 게이지',
  releaseHeal: '해방 회복',
  winCondition: '승리 컨디션',
  goldGain: '모험 골드',
};
/** 수치에 % 가 없는 각인석 */
const FLAT_ENGRAVES: ReadonlySet<EngraveEffect> = new Set(['aspd', 'bspd', 'atk', 'int', 'voidGauge', 'winCondition']);
/** 각인석 효과 이름만 ('힘' · '타격 회복') */
export const engraveEffectName = (e: EngraveEffect, factionId: string): string => (e === 'aspd' || e === 'bspd' || e === 'atk' || e === 'int' ? statName(e, factionId) : ENGRAVE_NAMES[e]);
/** 각인석 수치 글자 ('7' · '5%' · '2%p') */
export const engraveValueText = (e: EngraveEffect, v: number): string => (e === 'blockShare' ? `${Math.round(v * 10000) / 100}%p` : FLAT_ENGRAVES.has(e) ? numText(v) : `${v}%`);

/** 각인석 효과 한 줄 (C.661, GDD 9-1 v6.388 — 효과만): "공격속도 +7" · "힘 +5" · "속성 피해 +5%" · "메인 블록 확률 +2%" */
export function engraveEffectText(stone: string, factionId: string): string {
  const p = parseEngraveId(stone);
  if (!p) return '';
  return `${engraveEffectName(p.effect, factionId)} +${engraveValueText(p.effect, engraveValue(stone))}`;
}

/** 각인석 이름: "각인석 · 공격속도 +7" · 강화한 것 "각인석 +2 · 공격속도 +9" (등급은 색·테두리로, 상세에는 등급 글자) */
export function engraveName(stone: string, faction: Pick<FactionConfig, 'id'>): string {
  const p = parseEngraveId(stone);
  return p ? `각인석${p.plus > 0 ? ` +${p.plus}` : ''} · ${engraveEffectText(stone, faction.id)}` : stone;
}

/** 각인석 등급 이름 (장비 등급 이름과 같다) */
/** 각인석 고르기 순서: 높은 등급 → 강화 높은 것 → 같은 효과끼리 */
export function engraveOrder(a: string, b: string): number {
  const x = parseEngraveId(a), y = parseEngraveId(b);
  if (!x || !y) return a.localeCompare(b);
  return GEAR_GRADES.indexOf(y.grade) - GEAR_GRADES.indexOf(x.grade) || y.plus - x.plus || a.localeCompare(b);
}

export function engraveGradeName(stone: string): string {
  const p = parseEngraveId(stone);
  return p ? GEAR_GRADE_NAMES[p.grade] : '';
}

/** 장착한 각인석 수 / 각인 칸 수 ("2/3") */
export function engraveFillText(w: Pick<SaveData['weapon'], 'engraves'>): string {
  return `${w.engraves.filter((s) => s !== null).length}/${ENGRAVE_SLOTS}`;
}

/** 부위 효과 줄 문구 (GDD 9-1 v6.376): 손잡이 "공격속도 +3 · 블록속도 +3" · 코등이 "메인 블록 확률 +3%" · 칼날 "피해 +3%" (level = 미리보기 단계). 0 단계 = '없음' */
export function weaponPartText(save: Pick<SaveData, 'weapon' | 'evolution' | 'factionId'>, part: WeaponPart, statName: (k: 'aspd' | 'bspd') => string, level: number = save.weapon.parts[part]): string {
  return weaponStatLineText(weaponPartStats(part, level, save.evolution, save.factionId), statName);
}

const pct = (v: number) => `${Math.round(v * 10000) / 100}%`;
/** 능력치 줄 문구 (메인 블록 확률은 %p, 피해는 %) */
export function weaponStatLineText(st: WeaponStatLine, statName: (k: 'aspd' | 'bspd') => string): string {
  const parts = (['aspd', 'bspd', 'blockShare', 'damage'] as const).filter((k) => st[k]).map((k) => (k === 'blockShare' ? `메인 블록 확률 +${pct(st[k]!)}p` : k === 'damage' ? `피해 +${pct(st[k]!)}` : `${statName(k)} +${st[k]}`));
  return parts.length ? parts.join(' · ') : '없음';
}

/** 부위 최대 단계 */
export const WEAPON_MAX_LEVEL: number = BALANCE.provisional.weapon.maxLevel;
