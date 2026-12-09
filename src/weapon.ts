// 고유 무기 세이브 동작 (GDD 9-1 v6.269, C.583 → v6.297 부위 4개 C.595): 부위 강화(골드 + 제련석) · 각인석 박기/빼기 · 제련석·각인석 얻기 · 전투에 싣는 장비 + 무기 합계.
// 계산은 engine/weapon.ts, 이름은 종족 설정(weaponName·refineStoneName), 수치는 balance.ts provisional.weapon. 런 로그 weapon.
import { BALANCE } from './config/balance';
import { GEAR_GRADE_NAMES, GEAR_SLOTS } from './data/gear';
import type { FactionConfig } from './engine/faction';
import { carryOfItems, findGear, type CarrySource, type GearCarry, type GearItem } from './engine/gear';
import type { WeaponRecord } from './engine/runLog';
import { engraveSlotsAt, engraveValue, parseEngraveId, weaponCarryItems, weaponCostBetween, weaponEnhanceCost, weaponPartStats, WEAPON_PARTS, type WeaponPart, type WeaponStatLine } from './engine/weapon';
import type { SaveData } from './game';
import { statName } from './data/elements';
import { featureUnlocked } from './engine/unlocks';

type WeaponSave = Pick<SaveData, 'shared' | 'weapon' | 'evolution' | 'factionId' | 'runLog' | 'activeExpedition'>;

function log(save: Pick<SaveData, 'runLog' | 'factionId'>, rec: Omit<WeaponRecord, 'at' | 'factionId'>, nowMs: number): void {
  (save.runLog.weapon ??= []).push({ at: nowMs, factionId: save.factionId, ...rec });
}

/** 고유 무기 몫만 (능력치 줄·각인석) — 장비 화면 능력치 합계용 */
export function weaponCarryOf(save: Pick<SaveData, 'shared' | 'weapon' | 'evolution' | 'factionId'>): CarrySource[] {
  return save.weapon && featureUnlocked(save, 'weapon') ? weaponCarryItems(save.weapon, save.evolution, save.factionId) : [];
}

/** 전투에 싣는 합계 = 낀 장비 + 고유 무기(능력치 줄·각인석 — 무기가 열린 뒤만, GDD 9-1 v6.298 4단계). 아무것도 없으면 null (gearCarry 자리를 대신한다) */
export function loadoutCarry(save: Pick<SaveData, 'shared' | 'weapon' | 'evolution' | 'factionId'>): GearCarry | null {
  const g = save.shared.gear;
  const items: CarrySource[] = GEAR_SLOTS.map((s) => g.equipped[s]).filter((u): u is string => u !== null)
    .map((u) => findGear(g, u)).filter((i): i is GearItem => i !== undefined);
  items.push(...weaponCarryOf(save));
  return items.length > 0 ? carryOfItems(items) : null;
}

export type WeaponEnhanceResult = { ok: true; part: WeaponPart; level: number; gold: number; stones: number } | { ok: false; reason: 'max' | 'gold' | 'stones' | 'expedition' };

/** 무기 부위 하나 강화 +1 (실패 없음, GDD 9-1 v6.297 ③): 골드·제련석을 쓰고 그 부위 단계 +1, 각인 부위면 새로 열린 각인 칸은 빈 칸. 원정 중에는 못 한다. 런 로그 weapon enhance(part) */
export function enhanceWeapon(save: WeaponSave, part: WeaponPart, nowMs: number = Date.now()): WeaponEnhanceResult {
  if (save.activeExpedition != null) return { ok: false, reason: 'expedition' };
  const cost = weaponEnhanceCost(save.weapon.parts[part]);
  if (!cost) return { ok: false, reason: 'max' };
  if (save.shared.tradeCoins < cost.gold) return { ok: false, reason: 'gold' };
  if (save.shared.refineStones < cost.stones) return { ok: false, reason: 'stones' };
  save.shared.tradeCoins -= cost.gold;
  save.shared.refineStones -= cost.stones;
  const level = ++save.weapon.parts[part];
  while (save.weapon.engraves.length < engraveSlotsAt(save.weapon.parts.engrave)) save.weapon.engraves.push(null);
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

/** 각인 칸에 각인석 박기 (빈 칸이면 그냥, 차 있으면 있던 것은 가방으로 돌아오고 바꿈 — 임시·provisional). stone = null 이면 빼기. 성공 여부 */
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

/** 각인석 얻기 (런 로그 weapon stone) */
export function gainEngrave(save: Pick<SaveData, 'shared' | 'runLog' | 'factionId'>, stone: string, source: NonNullable<WeaponRecord['source']>, nowMs: number, extra: Pick<WeaponRecord, 'from' | 'runId'> = {}): void {
  if (!parseEngraveId(stone)) return;
  save.shared.engraves[stone] = (save.shared.engraves[stone] ?? 0) + 1;
  log(save, { kind: 'stone', stone, source, ...extra }, nowMs);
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

/** 각인석 효과 한 줄 (C.661, GDD 9-1 v6.388 — 효과만): "공격속도 +7" · "힘 +5" · "속성 피해 +5%" · "장착 블록 등장 확률 +2%" */
export function engraveEffectText(stone: string, factionId: string): string {
  const p = parseEngraveId(stone);
  if (!p) return '';
  const v = engraveValue(stone);
  if (p.effect === 'element') return `속성 피해 +${v}%`;
  if (p.effect === 'blockShare') return `장착 블록 등장 확률 +${Math.round(v * 10000) / 100}%`;
  return `${statName(p.effect, factionId)} +${v}`;
}

/** 각인석 이름: "각인석 · 공격속도 +7" (등급은 색·테두리로, 상세에는 등급 글자) */
export function engraveName(stone: string, faction: Pick<FactionConfig, 'id'>): string {
  return parseEngraveId(stone) ? `각인석 · ${engraveEffectText(stone, faction.id)}` : stone;
}

/** 각인석 등급 이름 (장비 등급 이름과 같다) */
export function engraveGradeName(stone: string): string {
  const p = parseEngraveId(stone);
  return p ? GEAR_GRADE_NAMES[p.grade] : '';
}

/** 부위 효과 줄 문구 (GDD 9-1 v6.376): 손잡이 "공격속도 +3 · 블록속도 +3" · 코등이 "장착 블록 등장 확률 +3%" · 칼날 "피해 +3%" · 각인 "각인 칸 1/3" (level = 미리보기 단계). 0 단계 = '없음' */
export function weaponPartText(save: Pick<SaveData, 'weapon' | 'evolution' | 'factionId'>, part: WeaponPart, statName: (k: 'aspd' | 'bspd') => string, level: number = save.weapon.parts[part]): string {
  if (part === 'engrave') return `각인 칸 ${engraveSlotsAt(level)}/${BALANCE.provisional.weapon.slotLevels.length}`;
  return weaponStatLineText(weaponPartStats(part, level, save.evolution, save.factionId), statName);
}

const pct = (v: number) => `${Math.round(v * 10000) / 100}%`;
/** 능력치 줄 문구 (장착 블록 확률·피해는 %) */
export function weaponStatLineText(st: WeaponStatLine, statName: (k: 'aspd' | 'bspd') => string): string {
  const parts = (['aspd', 'bspd', 'blockShare', 'damage'] as const).filter((k) => st[k]).map((k) => (k === 'blockShare' ? `장착 블록 등장 확률 +${pct(st[k]!)}` : k === 'damage' ? `피해 +${pct(st[k]!)}` : `${statName(k)} +${st[k]}`));
  return parts.length ? parts.join(' · ') : '없음';
}

/** 부위 최대 단계 */
export const WEAPON_MAX_LEVEL: number = BALANCE.provisional.weapon.maxLevel;
