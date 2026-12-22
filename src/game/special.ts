// 특수던전(요일던전·레이드·보스 러시) 입장·정산

import { checkTitles, wornTitleRec } from './records';
import { BALANCE } from '../config/balance';
import { HOGYOKU_TRACK_IDS, type HogyokuTrackId } from '../engine/transcend';
import { buildBattleRecord, elapsedSeconds, evadeTotalOf, type CombatState } from '../engine/combat';
import { MAX_DIFFICULTY } from '../engine/difficulty';
import { noteEnemyBattle, WHERE_TOWER } from '../engine/enemyDex';
import { bossKey, bossRushEntry, bossRushOpen, bossRushReward, bossRushDiffRA, raidDiffRA, dailyRewardGearStar, raidEntry, raidKey, raidOpen, raidReward, dailyFeature, dailyKey, dailyOpenToday, dailyReward, isDailyDungeon, newSpecialState, newTickets, refillTickets, spendTicket, ticketOf, type DailyDungeonId, type SpecialDungeonState, type SpecialMode, type SpecialRunning } from '../engine/specialDungeon';
import { contentDiffOf, dailyLevelRA, type ContentDiff } from '../engine/contentLevels';
import { createRng, nextFloat } from '../engine/rng';
import { gainHogyokuMaterial } from '../engine/hogyokuMaterials';
import { gainRefine } from '../weapon';
import { grantGear, rollGear, rollGrade, sellGold } from '../engine/gear';
import { GEAR_ITEM_KINDS, type GearKind, type GearGrade } from '../data/gear';
import { featureUnlocked } from '../engine/unlocks';
import { MATERIAL_IDS } from '../data/materials';
import { rollEvBook } from '../engine/evItems';
import type { SaveData } from './types';
import { gearUnlocked, weaponUnlocked } from './unlocks';
import { dieIfDyingLost } from './care';

// ── 특수던전 요일던전·보스전 (GDD 6-16 v6.017 → v6.246, C.427·C.564) ──

/** 특수던전 상태 (슬롯 공유 최고 ★·이긴 수) + 지금 트랙 입장권을 날·주에 맞춰 채운다 */
export function specialState(save: SaveData, nowMs: number = Date.now()): SpecialDungeonState {
  save.shared.special ??= newSpecialState();
  save.tower.tickets ??= newTickets();
  refillTickets(save.tower.tickets, nowMs);
  return save.shared.special;
}

/** 기록 칸 키: 'daily:<던전 id>' · 'boss:<보스 칸 id>' */
export function specialKeyOf(mode: SpecialMode, target: string): string {
  return mode === 'daily' ? dailyKey(target as DailyDungeonId) : mode === 'raid' ? raidKey(target) : bossKey(target);
}

/** 요일던전이 지금 열렸나 (C.564): 오늘 요일(05:00 KST 기준)에 열리는 던전 + 그 기능 해금(장비 던전 = 장비, 장신구 던전 = 장신구 칸) */
export function dailyAvailable(save: SaveData, id: string, nowMs: number = Date.now()): boolean {
  if (!isDailyDungeon(id) || !dailyOpenToday(id, nowMs)) return false;
  const f = dailyFeature(id);
  return !f || featureUnlocked(save, f);
}

/** 입장: 그 종류 입장권 1장 차감 (없거나 오늘 닫힌 요일던전이면 false). 실패·중간 나가기도 돌려주지 않는다. 연습은 이 함수를 부르지 않는다 */
export function enterSpecial(save: SaveData, mode: SpecialMode, target: string, nowMs: number = Date.now(), star = 1): boolean {
  if (mode === 'daily' && !dailyAvailable(save, target, nowMs)) return false;
  specialState(save, nowMs);
  if (mode === 'boss') { // C.565: 보스전 보스(앞 보스를 이긴 뒤 열림)만
    const e = bossRushEntry(target);
    if (!e || !bossRushOpen(e, save.shared.special.clears)) return false;
  }
  if (mode === 'raid') { // C.566: 끝 보스를 보스전에서 이긴 작전만
    const e = raidEntry(target);
    if (!e || !raidOpen(e, save.shared.special.clears)) return false;
  }
  if (!spendTicket(save.tower.tickets, ticketOf(mode), nowMs)) return false;
  save.shared.special.running = { mode, target, star };
  return true;
}

/** 요일던전·보스전·토벌전 도중 앱이 꺼져 정산하지 못한 입장을 그만두기로 남긴다 (GDD 6-16 — 입장권은 쓴 것, 보상 없음). 돌려주는 값 = 그 입장(없으면 null) */
export function settleLeftSpecial(save: SaveData, nowMs: number = Date.now()): SpecialRunning | null {
  const run = save.shared.special.running;
  if (!run) return null;
  settleSpecialRun(save, { ...run, battles: [], total: 1, quit: true }, nowMs);
  return run;
}

/** 특수던전 전투 한 판을 런 로그·적 도감에 남긴다 (리스크·배부름·컨디션은 그대로 — 탑과 같다) */
export function recordSpecialBattle(save: SaveData, s: CombatState, nowMs: number = Date.now()): void {
  const battle = buildBattleRecord(s, { factionId: save.factionId, tierIndex: save.evolution.tierIndex });
  battle.enemyClass = 'tower'; // 강적 처치 수(칭호·히든)에 섞이지 않게 (탑과 같은 분류)
  save.runLog.battles.push(battle);
  noteEnemyBattle((save.enemyDex ??= {}), s.boss?.setup.id ?? s.enemy.def.id, s.status === 'won', WHERE_TOWER, nowMs);
}

export interface SpecialOutcome {
  won: boolean;
  gold: number;
  /** 받은 붕옥 재료 (트랙 id → 개수) */
  materials: Partial<Record<HogyokuTrackId, number>>;
  /** 받은 장비 (C.564 장비·장신구 던전). 보관함이 가득이면 sold = 바로 판 골드 */
  gear: { kind: string; grade: string; star: number; sold: number; legend?: string }[];
  /** 받은 보관함 물건 (C.564 장비 재료 던전: 재료 id → 개수 — C.583 부터 장비 재료 던전은 제련석이라 비어 있다) */
  items: Record<string, number>;
  /** 받은 제련석 (C.583, GDD 9-1 v6.269): 장비 재료 던전·보스전·토벌전 */
  refine: number;
}

/** 챕터 보스 어려움 첫 클리어 장신구 (C.712): 등급·종류 = balance adventure.hardBossFirstGear, ★ = 장비 ★(gearStarOf 없이 — 장비 표 맨 위 ★4), 옵션 1줄 무작위(시드). 가득이면 바로 판 골드 */
export function grantStageGear(save: SaveData, seed: number, nowMs: number): { kind: GearKind; grade: string; opt?: string; sold: number } {
  const G = BALANCE.provisional.adventure.hardBossFirstGear;
  const rng = createRng((seed ^ 0x2545f491) >>> 0);
  const roll = rollGear({ kind: G.kind as GearKind, grade: G.grade as GearGrade, star: MAX_DIFFICULTY, epicAccessory: true }, () => nextFloat(rng));
  const base = { at: nowMs, factionId: save.factionId, gearKind: roll.kind, grade: roll.grade, star: roll.star, source: 'stage' as const };
  const it = grantGear(save.shared.gear, roll, nowMs);
  if (it) {
    save.runLog.gear.push({ ...base, kind: 'get', uid: it.uid });
    return { kind: roll.kind, grade: roll.grade, ...(roll.opt ? { opt: roll.opt } : {}), sold: 0 };
  }
  const gold = sellGold(roll);
  save.shared.tradeCoins += gold;
  save.runLog.gear.push({ ...base, kind: 'autoSell', gold });
  return { kind: roll.kind, grade: roll.grade, ...(roll.opt ? { opt: roll.opt } : {}), sold: gold };
}

/** 요일던전 장비 1개 지급 (등급 = gear.dropGrades[grades] 표, ★ = 고른 ★). 가득이면 바로 판 골드 — 런 로그 gear source 'special' */
function grantSpecialGear(save: SaveData, kinds: readonly GearKind[], grades: string, star: number, rand: () => number, nowMs: number): SpecialOutcome['gear'][number] {
  const GX = BALANCE.provisional.gear;
  const kind = kinds[Math.min(kinds.length - 1, Math.floor(rand() * kinds.length))]!;
  const roll = rollGear({ kind, grade: rollGrade(GX.dropGrades[grades] ?? GX.dropGrades.elite!, rand), star }, rand);
  const lg = roll.legend ? { legend: roll.legend } : {};
  const base = { at: nowMs, factionId: save.factionId, gearKind: roll.kind, grade: roll.grade, star: roll.star, ...lg, source: 'special' as const };
  const it = grantGear(save.shared.gear, roll, nowMs);
  if (it) {
    save.runLog.gear.push({ ...base, kind: 'get', uid: it.uid });
    return { kind: roll.kind, grade: roll.grade, star: roll.star, sold: 0, ...lg };
  }
  const gold = sellGold(roll);
  save.shared.tradeCoins += gold;
  save.runLog.gear.push({ ...base, kind: 'autoSell', gold });
  return { kind: roll.kind, grade: roll.grade, star: roll.star, sold: gold, ...lg };
}

/** 한 입장을 끝낸다 (연습이면 결과만 — 아무것도 주지 않는다): 다 이기면 보상(요일던전 = 던전마다 — 붕옥 재료 + 골드 / 골드 / 장비 / 장신구 / 장비 재료, 보스전 = 재료 세 종 + 골드)·최고 ★·이긴 수, 보스전은 보스 도감 처치 +1(첫 처치 보상·칭호·특성 없음).
 *  런 로그 specialRuns 에 입장·판마다 결과·보상. 빈사로 지면 탑처럼 사망 규칙. 빈사면 골드 절반 */
/** 보스전·토벌전 승리 보상의 노력치 책 (GDD 8-1 v6.266 '보스전·토벌전 승리 보상에서 가끔', C.582 — 확률 provisional evItems.drops, 능력치 무작위):
 *  붙으면 가방(shared.items) + 결과 items + 런 로그 evItems 'gain' */
function grantSpecialEvBook(save: SaveData, out: SpecialOutcome, source: 'bossRush' | 'raid', rand: () => number, nowMs: number): void {
  const id = rollEvBook(source, rand);
  if (!id) return;
  save.shared.items[id] = (save.shared.items[id] ?? 0) + 1;
  out.items[id] = (out.items[id] ?? 0) + 1;
  (save.runLog.evItems ??= []).push({ at: nowMs, factionId: save.factionId, kind: 'gain', itemId: id, source, count: 1 });
}

/** 특수던전 입장의 R·A·난이도 (런 로그, 코딩 F — GDD 6-16 v6.445): 요일던전 = 단계 R·A, 보스전·토벌전 = 난이도 R·A + 난이도 이름 */
export function specialRunRA(mode: SpecialMode, target: string, n: number): { R?: number; A?: number; diff?: ContentDiff } {
  const round = (ra: { R: number; A: number }) => ({ R: Math.round(ra.R * 10) / 10, A: Math.round(ra.A * 1000) / 1000 });
  if (mode === 'daily') return round(dailyLevelRA(n));
  if (mode === 'boss') { const e = bossRushEntry(target); return e ? { ...round(bossRushDiffRA(e, n)), diff: contentDiffOf(n) } : {}; }
  const e = raidEntry(target);
  return e ? { ...round(raidDiffRA(e, n)), diff: contentDiffOf(n) } : {};
}

export function settleSpecialRun(
  save: SaveData,
  run: { mode: SpecialMode; target: string; bossId?: string; star: number; battles: CombatState[]; total: number; quit: boolean; practice?: boolean },
  nowMs: number = Date.now(),
): SpecialOutcome {
  const st = specialState(save, nowMs);
  const won = !run.quit && run.battles.length >= run.total && run.battles.every((b) => b.status === 'won');
  const out: SpecialOutcome = { won, gold: 0, materials: {}, gear: [], items: {}, refine: 0 };
  if (run.practice) {
    // 연습 (C.564, GDD 6-16 v6.248): 보상·도감·열림 진행·기록 없음 — 런 로그에는 연습 표시만, 빈사 사망 규칙도 없음
    save.runLog.specialRuns.push({ at: nowMs, factionId: save.factionId, mode: run.mode, target: run.target, star: run.star, ...specialRunRA(run.mode, run.target, run.star), won, quit: run.quit, practice: true, battles: [], gold: 0, materials: {}, tierIndex: save.evolution.tierIndex, formId: save.evolution.formId });
    return out;
  }
  delete st.running;
  const half = save.nest.collapsed ? BALANCE.provisional.nest.care.dying.rewardMult : 1; // 빈사 골드 절반 (탑과 같다)
  if (won) {
    const key = specialKeyOf(run.mode, run.target);
    st.best[key] = Math.max(st.best[key] ?? 0, run.star);
    st.clears[key] = (st.clears[key] ?? 0) + 1;
    if (run.mode === 'daily' && isDailyDungeon(run.target)) {
      const r = dailyReward(run.target, run.star);
      const rng = createRng(((nowMs >>> 0) ^ 0x2545f491) >>> 0);
      const rand = () => nextFloat(rng);
      out.gold = Math.floor(r.gold * half);
      if (r.hogyoku) out.materials[r.hogyoku.track] = gainHogyokuMaterial(save, r.hogyoku.track, r.hogyoku.amount, 'daily', nowMs);
      if (r.gear && gearUnlocked(save)) out.gear.push(grantSpecialGear(save, r.gear.kinds, r.gear.grades, dailyRewardGearStar(run.star), rand, nowMs)); // 장비 ★ = 단계 → 1~4 (코딩 F)
      // 장비 재료 던전 = 제련석 n개 (GDD 9-1 v6.269, C.583) + 재료 22종 중 무작위 n개 (GDD 6-16 v6.289, C.589 — 쓰임은 U-21 [미정] 그대로, 가방 기타). 런 로그 = specialRuns items·weapon refine
      if (r.gearMats > 0 && weaponUnlocked(save)) out.refine = gainRefine(save, r.gearMats, 'daily', nowMs);
      for (let i = 0; i < r.materials && MATERIAL_IDS.length > 0; i++) {
        const id = MATERIAL_IDS[Math.min(MATERIAL_IDS.length - 1, Math.floor(rand() * MATERIAL_IDS.length))]!;
        out.items[id] = (out.items[id] ?? 0) + 1;
      }
      for (const [id, n] of Object.entries(out.items)) save.shared.items[id] = (save.shared.items[id] ?? 0) + n;
    } else if (run.mode === 'raid') {
      // 토벌전 (C.566): 보스전 보상 × 1.5 + 장비 1개, 끝 보스 도감 처치 +1
      const re = raidEntry(run.target);
      const r = re ? raidReward(re, run.star) : { each: 0, gold: 0, refine: 0, gear: { grades: BALANCE.provisional.specialDungeon.raid.gearGrades, star: 1 } };
      out.gold = Math.floor(r.gold * half);
      for (const t of HOGYOKU_TRACK_IDS) out.materials[t] = gainHogyokuMaterial(save, t, r.each, 'raid', nowMs);
      const rng = createRng(((nowMs >>> 0) ^ 0x6c8e9cf5) >>> 0);
      if (gearUnlocked(save)) out.gear.push(grantSpecialGear(save, GEAR_ITEM_KINDS, r.gear.grades, r.gear.star, () => nextFloat(rng), nowMs)); // 무기는 아이템이 아님 (C.583)
      grantSpecialEvBook(save, out, 'raid', () => nextFloat(rng), nowMs); // 노력치 책 가끔 (GDD 8-1 v6.266, C.582)
      if (weaponUnlocked(save)) out.refine = gainRefine(save, r.refine, 'raid', nowMs); // 무기 해금 전 = 제련석 없음 (C.840)
      if (run.bossId) {
        const dex = save.bossDex[run.bossId];
        save.bossDex[run.bossId] = { kills: (dex?.kills ?? 0) + 1, firstAt: dex?.firstAt ?? nowMs };
      }
    } else if (run.mode === 'boss') {
      const be = bossRushEntry(run.target);
      const r = be ? bossRushReward(be, run.star) : { each: 0, gold: 0, refine: 0 };
      out.gold = Math.floor(r.gold * half);
      for (const t of HOGYOKU_TRACK_IDS) out.materials[t] = gainHogyokuMaterial(save, t, r.each, 'bossRush', nowMs);
      if (weaponUnlocked(save)) out.refine = gainRefine(save, r.refine, 'boss', nowMs); // 제련석 (C.583) — 무기 해금 전 없음 (C.840)
      const rng = createRng(((nowMs >>> 0) ^ 0x3b1f5e27) >>> 0);
      grantSpecialEvBook(save, out, 'bossRush', () => nextFloat(rng), nowMs); // 노력치 책 가끔 (GDD 8-1 v6.266, C.582)
      if (run.bossId) {
        const dex = save.bossDex[run.bossId];
        save.bossDex[run.bossId] = { kills: (dex?.kills ?? 0) + 1, firstAt: dex?.firstAt ?? nowMs };
      }
    }
    save.shared.tradeCoins += out.gold;
  }
  save.runLog.specialRuns.push({
    at: nowMs, factionId: save.factionId, mode: run.mode, target: run.target, star: run.star, ...specialRunRA(run.mode, run.target, run.star), won, quit: run.quit,
    battles: run.battles.map((b) => ({ enemyId: b.boss?.setup.id ?? b.enemy.def.id, won: b.status === 'won', durationSeconds: Math.round(elapsedSeconds(b) * 10) / 10, startHp: Math.round(b.params.playerStartHpFraction * 1000) / 1000 })),
    gold: out.gold, materials: { ...out.materials } as Record<string, number>, tierIndex: save.evolution.tierIndex, formId: save.evolution.formId,
    ...(out.gear.length > 0 ? { gear: out.gear.map((g) => ({ ...g })) } : {}),
    ...(Object.keys(out.items).length > 0 ? { items: { ...out.items } } : {}),
    ...(out.refine > 0 ? { refine: out.refine } : {}),
    ...(run.mode === 'boss' ? { ...wornTitleRec(save), evade: run.battles[0] ? Math.round(evadeTotalOf(run.battles[0].params) * 1000) / 1000 : 0 } : {}),
  });
  if (!won && !run.quit) dieIfDyingLost(save, false, nowMs, 'tower');
  checkTitles(save, 'special', nowMs);
  return out;
}
