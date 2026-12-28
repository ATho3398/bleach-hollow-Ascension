// 스토리 모험 이어 깨기 봇 (GDD 6-8·7-16): 새 세이브 하나를 1-1 부터 8-12 까지 실제 게임 함수로 키우며(흡수·진화·해방·장비 드롭·무기 강화·뽑기 특성)
// 스테이지마다 '처음 도전하는 몸'을 저장본으로 남긴다. 그 몸으로 스테이지 전체(한 판이 아니라 출발 → 보스방 끝까지, 체력 이어짐)를 다시 재는 것도 여기.
// 종족·진화체 분기 없음. 쓰는 곳 = scripts/story-sweep.ts
import { BALANCE } from '../../src/config/balance';
import { STAGES } from '../../src/data/adventure';
import { FACTIONS, getFaction } from '../../src/data/factions';
import { FORM_TABLE } from '../../src/data/evolution';
import { formCategoryOf } from '../../src/data/schema';
import { PETS } from '../../src/data/pets';
import { playCombatHuman, type CombatState } from '../../src/engine/combat';
import type { StageDiff } from '../../src/engine/difficulty';
import { DIFF_BIT } from '../../src/engine/adventure';
import { equipGear, grantGear, rollGear, type GearCarry } from '../../src/engine/gear';
import { GEAR_LEGENDS } from '../../src/data/gear';
import { createExpedition, playExpedition, type ExpeditionState } from '../../src/engine/expedition';
import { createRng, nextFloat } from '../../src/engine/rng';
import { featureUnlocked } from '../../src/engine/unlocks';
import { setForm } from '../../src/engine/testMode';
import { getTrait } from '../../src/data/traits';
import { equipRecency, setSlot, slotKind } from '../../src/engine/absorb';
import { equipDetach, getDetachTrait, ownedTraits, syncDetachPlus, unequipDetach } from '../../src/engine/traitShop';
import { newSaveData, nextRunId, recordExpedition, statBonusOf, type SaveData } from '../../src/game';
import { checkUnlocks, gearUnlocked, tilesUnlocked, weaponUnlocked } from '../../src/game/unlocks';
import { hogyokuDamageOfSave } from '../../src/game/hogyoku';
import { autoEquipPlan } from '../../src/autoEquip';
import { combatPowerOfSave } from '../../src/home';
import { buyShopItem } from '../../src/shop';
import { enhanceWeapon, loadoutCarry } from '../../src/weapon';

export const CATEGORIES = ['physical', 'special', 'mixed'] as const;
export type Category = (typeof CATEGORIES)[number];
export const FACTION_IDS: readonly string[] = FACTIONS.map((f) => f.id);

/** 판마다 켜고 끄는 도움: 전투 소모품(회복 한 종류, 한 모험 itemCharges 번) · 펫(기준 펫 1마리) */
export interface Aid { item?: boolean; pet?: boolean }
/** 회복 소모품 효과 (전투 회복 물약 — 최대 체력 비율은 실제 품목 값) */
export const HEAL_ITEM = { id: 'w-battle-potion', effect: 'heal' as const, fraction: 0.25 };
export const AID_PET = { id: PETS[0]!.id, level: 10 };

/** 스테이지 하나를 처음부터 끝까지 (게임의 모험 만들기와 같은 재료 — src/ui/app/adventure.ts buildAdventure). 체력 가득 출발, 흡수함 */
export function runStage(s: SaveData, id: string, seed: number, diff: StageDiff = 'normal', aid: Aid = {}, absorb = true, gear: GearCarry | null = loadoutCarry(s), play: (c: CombatState, exp: ExpeditionState) => unknown = (c) => playCombatHuman(c)): ExpeditionState {
  const exp = createExpedition({
    factionId: s.factionId, seed, runId: nextRunId(s), hunger: 0, condition: 100, bond: s.nest.bond, rebirths: s.rebirth.count, deck: [],
    build: s.build, evolution: s.evolution, stage: { id, diff }, statBonus: statBonusOf(s).total, hogyokuDamage: hogyokuDamageOfSave(s),
    tilesLocked: !tilesUnlocked(s), gear, gearDrops: gearUnlocked(s), gearArmorOnly: !featureUnlocked(s, 'accessory'), weaponDrops: weaponUnlocked(s),
    pet: aid.pet ? AID_PET : null, branch: { auto: true },
  });
  const playBattle = (c: CombatState): void => {
    if (aid.item && exp.branch && exp.branch.itemCharges > 0) c.params.battleItem = { ...HEAL_ITEM };
    play(c, exp);
    if (c.itemUsed && exp.branch) exp.branch.itemCharges--;
  };
  return playExpedition(exp, { returnAfterLap: 1, absorb: absorb ? 'absorb' : 'release', playBattle } as Parameters<typeof playExpedition>[1]);
}
/** 보통 진행도 (provisional 측정 가정): 스테이지 데이터만으로 안 들어오는 몫 — 대기 보상·골드 던전 골드(스테이지마다), 우라하라 영웅 장신구, 대장장이 전설, 무기 강화 목표.
 *  gold·weapon = 챕터 번호 → 값, epicAcc·legend = 그 스테이지에 처음 닿을 때 가진 수 */
export const PROGRESS = {
  gold: { 1: 0, 2: 3000, 3: 3000, 4: 6000, 5: 6000, 6: 10000, 7: 10000, 8: 10000 } as Record<number, number>,
  weapon: { 4: 10, 5: 20, 6: 30, 7: 40, 8: 50 } as Record<number, number>,
  epicAcc: ['6-1', '7-1', '8-1'] as readonly string[],
  legend: ['8-9', '8-11'] as readonly string[],
};
export const cleared = (e: ExpeditionState): boolean => e.endReason === 'map-clear';

/** 봇마다 마지막으로 [자동 착용]을 누른 가방 (새 장비가 없고 몸도 그대로면 다시 안 누른다 — 점검 시간 절약) */
const lastBag = new WeakMap<SaveData, string>();
/** 돌아온 뒤 손질: 게임 [자동 착용](src/autoEquip.ts) 그대로 · 무기 세 부위 고르게 강화 · 골드가 되면 특성 뽑기(높은 티어부터 빈 칸에) */
function tidy(s: SaveData, seed: number, chapter: number): void {
  const rng = createRng(seed >>> 0);
  const rand = () => nextFloat(rng);
  const g = s.shared.gear, bag = `${g.items.length}:${g.items.at(-1)?.uid}:${s.evolution.formId}`;
  if (gearUnlocked(s) && lastBag.get(s) !== bag) { for (const [slot, uid] of autoEquipPlan(s)) equipGear(g, uid, slot); lastBag.set(s, bag); }
  if (weaponUnlocked(s)) {
    for (let g = 0; g < 300; g++) {
      const part = (['blade', 'handle', 'guard'] as const).reduce((m, p) => (s.weapon.parts[p] < s.weapon.parts[m] ? p : m));
      if (s.weapon.parts[part] >= (PROGRESS.weapon[chapter] ?? 0)) break;
      s.shared.refineStones += 5; // 제련석은 요일던전 몫 — 막지 않는다(골드가 막는다)
      if (!enhanceWeapon(s, part, 0).ok) break;
    }
  }
  const l = s.evolution.abilities;
  if (l) {
    const fac = getFaction(s.factionId);
    for (let g = 0; g < 20 && s.shared.tradeCoins >= BALANCE.provisional.gacha.traitDrawPrice; g++) if (!buyShopItem(s, fac, 'gacha-trait', 0, rand).ok) break;
    const own = ownedTraits(s.shared.traits).sort((a, b) => getDetachTrait(b)!.tier - getDetachTrait(a)!.tier);
    for (const id of [...(l.detached ?? [])]) unequipDetach(l, id);
    for (const id of own) equipDetach(l, own, id);
    syncDetachPlus(l, s.shared.traits);
  }
}

/** 사람이 하는 장착: 가방에 있는 '지금 진화체 속성' 블록을 먼저 끼운다(1번 칸 = 메인 블록은 그대로, 가장 오래전에 끼운 다른 속성 블록과 교체). 속성 없는 진화체는 그대로 */
export function equipOwnElement(s: SaveData): void {
  const b = s.build;
  const els = FORM_TABLE.find((f) => f.id === s.evolution.formId)?.elements ?? [];
  const own = (id: string | null): boolean => !!id && els.includes(getTrait(id).element);
  if (!els.length) return;
  for (const id of b.owned) {
    if (!own(id) || b.slots.includes(id)) continue;
    const others = b.slots.map((x, i) => ({ x, i })).filter((c) => ['basic', 'block'].includes(slotKind(b, c.i)) && !own(c.x));
    if (!others.length) return;
    const worst = others.sort((p, q) => (p.x === null ? -1 : equipRecency(b, p.x)) - (q.x === null ? -1 : equipRecency(b, q.x)))[0]!;
    setSlot(b, worst.i, id);
  }
}

/** 4단계 진화체를 그 타입(물리·특수·혼합) 것으로 — 고정 적이라 자연 진화는 한쪽으로 쏠린다. 해방은 4단계가 된 뒤 바로 깬 것으로 */
function steer(s: SaveData, cat: Category, pick: number): void {
  const forms = FORM_TABLE.filter((f) => f.tier === 4 && !f.retired && !f.hidden && !f.id.includes('fail') && formCategoryOf(f, s.factionId) === cat);
  const cur = FORM_TABLE.find((f) => f.id === s.evolution.formId);
  if (cur && !cur.id.includes('fail') && formCategoryOf(cur, s.factionId) === cat && pick === 0) return;
  if (forms.length) setForm(s, forms[pick % forms.length]!.id, 0);
}

export interface EntryBody { player: number; factionId: string; category: Category; stage: string; power: number; ev: number; tier: number; save: SaveData }
export interface ChainRow { stage: string; first: boolean; tries: number; power: number; ev: number; tier: number }
export interface ChainOptions { player: number; factionId: string; category: Category; maxTries?: number; aid?: Aid; onEntry?: (b: EntryBody) => void }

export const evOf = (s: SaveData): number => Object.values(s.evolution.ev).reduce((a, b) => a + b, 0);

/** 한 사람이 1-1 부터 차례로. 스테이지마다 첫 도전 직전 몸을 onEntry 로. maxTries 번 지면 깬 것으로 치고 다음으로 */
export function playChain(o: ChainOptions): { rows: ChainRow[]; save: SaveData } {
  const s = newSaveData(o.factionId, 0);
  const rows: ChainRow[] = [];
  let seed = 1000 + o.player * 77777;
  const gearRng = createRng(0x51ed ^ (o.player * 7919));
  const roll = () => nextFloat(gearRng);
  for (const st of STAGES) {
    s.shared.tradeCoins += PROGRESS.gold[st.chapter] ?? 0;
    if (PROGRESS.epicAcc.includes(st.id)) grantGear(s.shared.gear, rollGear({ kind: 'accessory', grade: 'epic', star: 4, epicAccessory: true }, roll), 0);
    const li = PROGRESS.legend.indexOf(st.id);
    if (li >= 0) { // 첫 전설 = 장신구, 둘째 = 방어구 (사람마다 다른 전설)
      const list = GEAR_LEGENDS.filter((g) => g.kind === (li % 2 ? 'armor' : 'accessory'));
      const it = grantGear(s.shared.gear, rollGear({ grade: 'legendary', star: 4, legend: list[o.player % list.length]!.id }, roll), 0);
      if (it) equipGear(s.shared.gear, it.uid, li % 2 ? 'armor' : 'acc1');
    }
    tidy(s, 7 + o.player * 131 + rows.length, st.chapter);
    const power = combatPowerOfSave(s), ev = evOf(s), tier = s.evolution.tierIndex + 1;
    o.onEntry?.({ player: o.player, factionId: o.factionId, category: o.category, stage: st.id, power, ev, tier, save: structuredClone({ ...s, runLog: newSaveData(o.factionId, 0).runLog }) });
    let first = false, t = 0;
    for (; t < (o.maxTries ?? 6); t++) {
      const before = s.evolution.tierIndex;
      s.nest.hunger = 0; s.nest.condition = 100;
      const exp = runStage(s, st.id, seed++, 'normal', o.aid);
      recordExpedition(s, exp, 0);
      if (before < 3 && s.evolution.tierIndex === 3) steer(s, o.category, Math.floor(o.player / 6));
      else if (s.evolution.tierIndex === 3 && !s.evolution.ascended) { s.evolution.ascended = true; checkUnlocks(s, 0); }
      tidy(s, seed * 31, st.chapter);
      if (cleared(exp)) { if (t === 0) first = true; break; }
    }
    s.adventure.cleared[st.id] = (s.adventure.cleared[st.id] ?? 0) | DIFF_BIT.normal;
    rows.push({ stage: st.id, first, tries: t + 1, power, ev, tier });
  }
  return { rows, save: s };
}

/** 봇 번호 → 종족·타입 (6명마다 한 바퀴) */
export const chainPlayerOf = (p: number): Pick<ChainOptions, 'player' | 'factionId' | 'category'> => ({ player: p, factionId: FACTION_IDS[p % 2]!, category: CATEGORIES[Math.floor(p / 2) % 3]! });

/** 측정에만 덮어쓰는 조정값 (balance 파일 값은 그대로) */
export interface Over { R?: Record<string, number>; A?: Record<string, number>; hardR?: Record<string, number>; hardA?: Record<string, number>; boss?: Record<string, number>; elite?: Record<string, number>; ev?: Record<string, number> }
export function applyOver(o: Over): void {
  const ADV = BALANCE.provisional.adventure;
  for (const st of ADV.stages) { if (o.R?.[st.id] !== undefined) st.R = o.R[st.id]!; if (o.A?.[st.id] !== undefined) st.A = o.A[st.id]!; }
  for (const st of ADV.hardStages) { if (o.hardR?.[st.id] !== undefined) st.R = o.hardR[st.id]!; if (o.hardA?.[st.id] !== undefined) st.A = o.hardA[st.id]!; }
  for (const [k, v] of Object.entries(o.boss ?? {})) ADV.chapterBossScaleBy[Number(k)] = v;
  for (const [k, v] of Object.entries(o.elite ?? {})) ADV.eliteAttackByChapter[Number(k)] = v;
  for (const [k, v] of Object.entries(o.ev ?? {})) (ADV.stageMap.evScale as Record<string, number>)[k] = v;
}
