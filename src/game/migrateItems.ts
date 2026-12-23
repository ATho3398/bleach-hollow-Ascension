// 형식 변환: 음식·스킨·무기·각인·장비·펫

import { BALANCE } from '../config/balance';
import { LEGACY_PET_SPLIT, REMOVED_PET_IDS } from '../data/pets';
import { FACTIONS, getFaction } from '../data/factions';
import { skinItemId } from '../data/shop';
import { createRng, nextFloat } from '../engine/rng';
import { newWeaponState, legacyWeapon, oldEngraveGrade, rollEngrave, weaponCostTo, ENGRAVE_SLOTS } from '../engine/weapon';
import { applyRoll, convertOldLegendary, legendOptPool, legendOptsLines, legendRoll, midStatsOf, rollGear, sellGold } from '../engine/gear';
import { GEAR_SLOT_KIND, GEAR_SLOTS, getGearLegend, isGearGrade, isGearItemKind, isGearKind } from '../data/gear';
import { petUpsFrom } from '../engine/pet';
import type { SaveData } from './types';
import { isRec, nonNegInt } from './util';
import { forEachTrack } from './tracks';

/** 형식 141 → 142 (C.919): 없어진 먹이 id(from)를 다른 먹이(to)로 옮긴다. { from: n } 개수는 to 에 더하고, [from, n] 짝·문자열 from 은 to 로 바꾼다.
 *  개수가 아닌 from 키(같은 먹이 기록 등)는 지운다. 런 로그(runLog)는 지난 기록이라 그대로 둔다 */
export function replaceRemovedFood(node: unknown, from: string, to: string): void {
  if (Array.isArray(node)) {
    for (let i = 0; i < node.length; i++) {
      const v = node[i];
      if (v === from) node[i] = to;
      else replaceRemovedFood(v, from, to);
    }
    return;
  }
  if (!isRec(node)) return;
  const r = node as Record<string, unknown>;
  for (const k of Object.keys(r)) {
    if (k === 'runLog' || k === 'name') continue; // 지은 이름은 먹이 id 가 아니다 (S13, C.936)
    const v = r[k];
    if (k === from) {
      if (typeof v === 'number' && Number.isFinite(v)) r[to] = (typeof r[to] === 'number' && Number.isFinite(r[to] as number) ? (r[to] as number) : 0) + v;
      delete r[k];
      continue;
    }
    if (v === from) r[k] = to;
    else replaceRemovedFood(v, from, to);
  }
}

/** 형식 136 → 137 (C.850, GDD 15절 '시작 모습·속성 스킨'): 캐릭터 트랙마다 진화 상태 lifeElementAbsorbs = 런 로그 흡수 기록(흡수함·속성 있음·능력치만 아님)의 속성별 수와
 *  지금 단계 elementAbsorbs 중 큰 값. 종족 설정 startSkin 이 있는 트랙이면 그 스킨을 슬롯 공유 보유 목록에 넣는다(장착은 안 한다 — 지금 모습 그대로) */
export function migrateSkinUnlocks(save: SaveData): void {
  const owned = (save.shared as unknown as Record<string, unknown> | undefined)?.cosmetics;
  forEachTrack(save, (t) => {
    const evo = (t as unknown as Record<string, unknown>).evolution;
    if (!isRec(evo)) return;
    const life: Record<string, number> = {};
    const log = (t as unknown as Record<string, unknown>).runLog;
    const absorbs = isRec(log) && Array.isArray(log.absorbs) ? log.absorbs : [];
    for (const a of absorbs) {
      if (!isRec(a) || a.absorbed !== true || typeof a.element !== 'string' || a.mode === 'stat') continue;
      life[a.element] = (life[a.element] ?? 0) + 1;
    }
    if (isRec(evo.elementAbsorbs)) for (const [k, v] of Object.entries(evo.elementAbsorbs)) if (typeof v === 'number' && v > (life[k] ?? 0)) life[k] = v;
    evo.lifeElementAbsorbs = life;
    const start = FACTIONS.find((f) => f.id === t.factionId)?.startSkin;
    if (start && !t.transcendentId && Array.isArray(owned) && !owned.includes(skinItemId(start))) owned.push(skinItemId(start));
  });
}

/** 형식 135 → 136 (C.840, GDD 10-2 v6.555): 트랙마다 원정 중간 저장(activeExpedition.exp)에 weaponDrops — 옛 gearDrops 가 켜졌고 슬롯 공유 해금에 무기가 있으면 true */
export function migrateWeaponDrops(save: SaveData): void {
  const unlocks = (save.shared as unknown as Record<string, unknown> | undefined)?.unlocks;
  const open = isRec(unlocks) && unlocks.weapon !== undefined;
  forEachTrack(save, (t) => {
    const a = (t as unknown as Record<string, unknown>).activeExpedition;
    const e = isRec(a) ? a.exp : null;
    if (!isRec(e)) return;
    if (open && e.gearDrops === true) e.weaponDrops = true;
    else delete e.weaponDrops;
  });
}

/** 형식 134 → 135 (C.820, GDD 9-4 v6.538): 펫 강화 옛 두 축(uval 고유 특성 수치·uspd 고유 특성 속도) → 한 축 uniq = 둘 중 큰 단계.
 *  슬롯 공유 펫 owned.up · 트랙마다 원정 중간 저장(activeExpedition.exp.pet·pet2).up */
export function migratePetUps(save: SaveData): void {
  const fix = (up: unknown) => {
    if (!isRec(up)) return;
    const u = petUpsFrom(up);
    delete up.uval; delete up.uspd;
    Object.assign(up, u);
  };
  const pets = (save.shared as unknown as Record<string, unknown>).pets;
  if (isRec(pets) && isRec(pets.owned)) for (const o of Object.values(pets.owned)) if (isRec(o)) fix(o.up);
  forEachTrack(save, (t) => {
    const ae = (t as unknown as Record<string, unknown>).activeExpedition;
    const exp = isRec(ae) ? ae.exp : null;
    if (isRec(exp)) for (const k of ['pet', 'pet2']) { const p = exp[k]; if (isRec(p)) fix(p.up); }
  });
}

/** 형식 132 → 133 (C.796): 각인 부위 강화 삭제 — 쓴 재화 환급 + 각인 칸 3칸 고정 */
export function migrateEngraveTrack(save: SaveData): void {
  const sh = save.shared as unknown as Record<string, unknown>;
  forEachTrack(save, (t) => {
    const w = (t as unknown as Record<string, unknown>).weapon;
    if (!isRec(w)) return;
    if (isRec(w.parts) && typeof w.parts.engrave === 'number' && Number.isFinite(w.parts.engrave)) {
      const back = weaponCostTo(w.parts.engrave);
      if (isRec(sh)) {
        sh.tradeCoins = (typeof sh.tradeCoins === 'number' ? sh.tradeCoins : 0) + back.gold;
        sh.refineStones = (typeof sh.refineStones === 'number' ? sh.refineStones : 0) + back.stones;
      }
    }
    if (isRec(w.parts)) delete w.parts.engrave;
    const src = Array.isArray(w.engraves) ? w.engraves : [];
    w.engraves = Array.from({ length: ENGRAVE_SLOTS }, (_, i) => src[i] ?? null);
  });
}

/** 형식 112 → 113 (C.657, GDD 9-1 v6.384 장비 개편 1차 — 기획 초안 gear-plan-1205 '옛 세이브' 추천안, 마스터AV 지시):
 *  보관함(shared.gear.items) — 신발(낡은 신발 포함) = 등급 판매가 + 쓴 강화 골드를 돌려주고 지움(옛 전설 신발 은밀기동 각반·향전의 발톱은 데이터의 지금 종류(각반 = 방어구, 발톱 = 장신구)로 옮김 — 강화 유지,
 *  비염각의 장화는 판매가 골드) · 노말~영웅 = 쓴 강화 골드 전액 환급 + 단계 0 + 줄을 새 규칙으로 다시 굴림(종류·등급·★·이름 그대로) · 전설 = 강화 유지 + 기본·랜덤 옵션 다시 굴림.
 *  장신구는 일반·영웅·전설(레어 없음 — 사용자 2026-12-05): 옛 노말·레어 장신구 → 일반, 영웅 → 영웅 유지(줄 다시 굴림). 착용 칸 shoes 삭제. 원정 중간 저장(트랙마다 activeExpedition)의 아직 안 받은 드롭(gearFinds[].roll)도 새 규칙으로(신발 → 같은 등급 방어구).
 *  난수 = uid(드롭은 순번) 바탕 고정 시드 — 같은 세이브는 같은 결과. 지운 신발은 런 로그 gear 'sell'(골드) 한 줄씩 */
export function migrateGearRework(save: SaveData, nowMs: number = Date.now()): void {
  const GX = BALANCE.provisional.gear;
  const seedOf = (key: string): number => {
    let h = 0x9e3779b9;
    for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193) >>> 0;
    return h >>> 0;
  };
  const randOf = (key: string): (() => number) => {
    const rng = createRng(seedOf(`gear113:${key}`));
    return () => nextFloat(rng);
  };
  const enhanceRefund = (grade: string, plus: number): number => (GX.oldEnhanceCost[grade] ?? 0) * ((plus * (plus + 1)) / 2);
  const starOf = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(1, Math.floor(v)) : 1);
  /** 새 규칙으로 다시 굴린 값을 rec 에 덮어쓴다. 지울 것이면 false */
  const reroll = (rec: Record<string, unknown>, key: string): boolean => {
    const grade = isGearGrade(rec.grade) ? rec.grade : 'normal';
    const star = starOf(rec.star);
    const rand = randOf(key);
    if (grade === 'legendary') {
      const def = typeof rec.legend === 'string' ? getGearLegend(rec.legend) : undefined;
      if (!def) return false;
      applyRoll(rec, legendRoll(def, star, rand));
      return true;
    }
    if (!isGearKind(rec.kind) || !isGearItemKind(rec.kind)) return false;
    applyRoll(rec, rollGear({ kind: rec.kind, grade, star, epicAccessory: true }, rand)); // 장신구: 노말·레어 → 일반, 영웅 유지
    return true;
  };
  const sh = save.shared as unknown;
  if (isRec(sh) && isRec(sh.gear) && Array.isArray(sh.gear.items)) {
    const keep: unknown[] = [];
    let gold = 0;
    for (const it of sh.gear.items) {
      if (!isRec(it)) continue;
      const uid = typeof it.uid === 'string' ? it.uid : 'g?';
      const grade = isGearGrade(it.grade) ? it.grade : 'normal';
      const plus = nonNegInt(it.plus);
      if (it.kind === 'weapon') { keep.push(it); continue; } // 옛 무기 아이템은 형식 103 → 104 가 이미 정리 — sanitizeGear 가 버린다
      if (grade !== 'legendary') {
        // 노말~영웅 강화 삭제: 쓴 골드 전액 환급, 단계 0
        gold += enhanceRefund(grade, plus);
        it.plus = 0;
      }
      if (it.kind === 'shoes' && !(grade === 'legendary' && typeof it.legend === 'string' && getGearLegend(it.legend))) {
        // 신발(전설 신발 중 비염각의 장화 포함) = 판매가 골드로 지움 (전설 신발의 강화 골드도 돌려줌)
        const g = sellGold({ grade }) + (grade === 'legendary' ? enhanceRefund(grade, plus) : 0);
        gold += g;
        save.runLog.gear.push({ at: nowMs, factionId: save.factionId, kind: 'sell', uid, gearKind: 'shoes', grade, star: starOf(it.star), gold: sellGold({ grade }), plus, ...(typeof it.legend === 'string' ? { legend: it.legend } : {}) });
        continue;
      }
      if (reroll(it, uid)) keep.push(it);
      else gold += sellGold({ grade }); // 데이터에 없는 전설 등 — 판매가 골드
    }
    sh.gear.items = keep;
    if (isRec(sh.gear.equipped)) {
      const eq = sh.gear.equipped;
      // 옛 신발 칸에 끼던 회피형 전설 방어구: 방어구 칸이 비어 있으면 그리로
      const shoeUid = eq.shoes;
      if (typeof shoeUid === 'string' && eq.armor == null && keep.some((x) => isRec(x) && x.uid === shoeUid && x.kind === 'armor')) eq.armor = shoeUid;
      delete eq.shoes;
    }
    if (gold > 0) sh.tradeCoins = nonNegInt(sh.tradeCoins) + gold;
  }
  forEachTrack(save, (t) => {
    const ae = (t as { activeExpedition?: unknown }).activeExpedition;
    const exp = isRec(ae) && isRec(ae.exp) ? ae.exp : isRec(ae) ? ae : null;
    if (!exp || !Array.isArray(exp.gearFinds)) return;
    exp.gearFinds = exp.gearFinds.filter((f, i) => {
      if (!isRec(f) || !isRec(f.roll)) return false;
      const r = f.roll;
      if (r.kind === 'shoes') {
        const lg = r.grade === 'legendary' && typeof r.legend === 'string' ? getGearLegend(r.legend) : undefined;
        if (!lg) {
          r.kind = 'armor';
          if (r.grade === 'legendary') r.grade = 'epic';
          delete r.legend;
        }
      }
      return reroll(r, `find:${i}`);
    });
  });
}

/** 형식 114 → 115 (C.661, 사용자 2026-12-05 "무기 각인도 만들자. 일단 공속, 블속, 깡 힘, 깡 지능, 깡 속성, 내 블록 확률 증가 만들어." — 마스터AV '같은 등급 새 각인석 무작위'):
 *  옛 각인석 id('eg:<옛 장비 특수 효과>:<등급>') → rollEngrave(같은 등급). 가방 shared.engraves(개수마다 따로 굴림) · 트랙마다 무기 각인 칸 · 원정 중간 저장 engraveFinds. 런 로그 weapon 기록은 옛 기록 그대로 */
export function migrateEngraveEffects(save: SaveData, rand: () => number): void {
  const conv = (id: unknown): unknown => { const g = oldEngraveGrade(id); return g ? rollEngrave(g, rand) : id; };
  const sh = save.shared as unknown;
  if (isRec(sh) && isRec(sh.engraves)) {
    const out: Record<string, number> = {};
    for (const [id, raw] of Object.entries(sh.engraves)) {
      const n = nonNegInt(raw);
      if (oldEngraveGrade(id)) for (let i = 0; i < n; i++) { const k = conv(id) as string; out[k] = (out[k] ?? 0) + 1; }
      else if (n > 0) out[id] = (out[id] ?? 0) + n;
    }
    sh.engraves = out;
  }
  forEachTrack(save, (t) => {
    const tr = t as unknown as Record<string, unknown>;
    if (isRec(tr.weapon) && Array.isArray(tr.weapon.engraves)) tr.weapon.engraves = tr.weapon.engraves.map(conv);
    const snap = tr.activeExpedition as unknown;
    const e = isRec(snap) && isRec((snap as { exp?: unknown }).exp) ? (snap as { exp: Record<string, unknown> }).exp : null;
    if (e && Array.isArray(e.engraveFinds)) e.engraveFinds = e.engraveFinds.map((f: unknown) => (isRec(f) ? { ...f, stone: conv(f.stone) } : f));
  });
}

/** 형식 110 → 111 (C.648, 사용자 2026-12-05 "다시뽑기권 아예 없애." — 환급 = 마스터 결정 '상점가 120 × 개수 골드'): shared.rerollTickets 를 골드(tradeCoins)로 바꾸고 지운다.
 *  원정 중간 저장의 흡수 후보 rerolled 표시는 남아도 읽지 않는다(엔진 필드 삭제). 런 로그 흡수 기록 rerolled 는 옛 기록 그대로 */
export function migrateRemovedReroll(save: SaveData): void {
  const sh = save.shared as unknown;
  if (!isRec(sh)) return;
  const n = nonNegInt(sh.rerollTickets);
  if (n > 0) sh.tradeCoins = nonNegInt(sh.tradeCoins) + n * BALANCE.shop.rerollRefundGold;
  delete sh.rerollTickets;
}

/** 형식 104 → 105 (C.595, GDD 9-1 v6.297 ④): 트랙마다 옛 무기(강화 단계 하나 + 각인 칸)를 부위 4개로 — 옛 강화 단계 = 칼날 단계, 박혀 있던 각인석 = 각인 부위 칸(앞부터),
 *  각인 부위 단계 = 박힌 수만큼 칸을 여는 최소 단계(+1·+5·+10), 칸보다 많으면 남는 각인석은 가방(shared.engraves). 손잡이·코등이 0. 이미 새 모양이면 그대로 */
export function migrateWeaponParts(save: SaveData): void {
  const sh = save.shared as unknown as Record<string, unknown>;
  if (!isRec(sh.engraves)) sh.engraves = {};
  const bag = sh.engraves as Record<string, number>;
  forEachTrack(save, (t) => {
    const tr = t as unknown as Record<string, unknown>;
    const w = tr.weapon;
    if (!isRec(w) || isRec(w.parts)) {
      if (!isRec(w)) tr.weapon = newWeaponState();
      return;
    }
    const { weapon, overflow } = legacyWeapon(w);
    for (const id of overflow) bag[id] = (typeof bag[id] === 'number' ? bag[id] : 0) + 1;
    tr.weapon = weapon;
  });
}

/** 형식 103 → 104 (C.583, GDD 9-1 v6.269): 무기는 장비 아이템이 아니라 그 캐릭터의 고유 무기. 보관함의 무기 아이템을 팔아 판매가(sellGold, 강화와 무관)를 골드로 주고 지운다 —
 *  무기 칸은 비운다. 트랙마다 weapon = 단계 0(옛 무기 강화는 옮기지 않는다, 임시)·runLog.weapon = []. shared.refineStones 0·engraves {}. 원정 중간 저장의 아직 안 받은 무기 드롭은 귀환 정산(settleGear)이 골드로 */
export function migrateUniqueWeapon(save: SaveData): void {
  const sh = save.shared as unknown;
  if (isRec(sh)) {
    if (isRec(sh.gear) && Array.isArray(sh.gear.items)) {
      let gold = 0;
      sh.gear.items = sh.gear.items.filter((it) => {
        if (!isRec(it) || it.kind !== 'weapon') return true;
        gold += isGearGrade(it.grade) ? sellGold({ grade: it.grade }) : 0;
        return false;
      });
      if (isRec(sh.gear.equipped)) sh.gear.equipped.weapon = null;
      sh.tradeCoins = nonNegInt(sh.tradeCoins) + gold;
    }
    sh.refineStones = nonNegInt(sh.refineStones);
    if (!isRec(sh.engraves)) sh.engraves = {};
  }
  forEachTrack(save, (t) => {
    const tr = t as unknown as Record<string, unknown>;
    if (!isRec(tr.weapon)) tr.weapon = newWeaponState();
    if (isRec(tr.runLog) && !Array.isArray(tr.runLog.weapon)) tr.runLog.weapon = [];
  });
}

/** 형식 142 → 143: 보관함과 원정 중간 저장(트랙마다)의 아직 안 받은 드롭을 % 줄로. 원정이 들고 있는 장비 합계(exp.gear)는 옛 고정값 그대로 끝까지 쓴다 */
export function migratePercentGear(save: SaveData): void {
  const conv = (v: unknown): void => {
    if (!isRec(v) || (v.kind !== 'armor' && v.kind !== 'accessory') || v.grade === 'legendary') return;
    const { extra: _x, ...rest } = v; // 옛 랜덤 옵션 줄(지금은 없음)도 새 줄로 합쳐진다
    v.stats = midStatsOf({ ...rest, stats: isRec(v.stats) ? v.stats : {} } as unknown as Parameters<typeof midStatsOf>[0]);
    delete v.extra;
  };
  const g = isRec(save.shared as unknown) ? (save.shared as unknown as Record<string, unknown>).gear : null;
  if (isRec(g) && Array.isArray(g.items)) g.items.forEach(conv);
  forEachTrack(save, (t) => {
    const ae = (t as { activeExpedition?: unknown }).activeExpedition;
    const exp = isRec(ae) && isRec(ae.exp) ? ae.exp : isRec(ae) ? ae : null;
    if (!exp || !Array.isArray(exp.gearFinds)) return;
    for (const f of exp.gearFinds) {
      if (!isRec(f) || !isRec(f.roll)) continue;
      conv(f.roll);
      const r = f.roll;
      if (r.grade === 'legendary' && Array.isArray(r.opts) && (r.kind === 'armor' || r.kind === 'accessory')) r.stats = legendOptsLines(r.kind, r.opts as Parameters<typeof legendOptsLines>[1]);
    }
  });
}

/** 형식 154 → 155 (GDD 9-1, 사용자 2026-12-23 "향전의 발톱은 장신구야"): 종류가 바뀐 전설(기록의 종류 ≠ 데이터의 종류)을 데이터의 종류로 옮긴다 — 장비 id 로 갈라지지 않는다.
 *  공통 효과 3줄 = 굴림 위치 q·강화 up 그대로, 새 종류 풀에도 있는 효과는 그대로 두고 없는 효과만 겹치지 않는 다른 효과로(uid 고정 시드 — 같은 세이브는 같은 결과).
 *  맞지 않는 칸에 끼고 있던 것은 그 칸만 비운다 — 장비는 보관함(items)에 이미 들어 있어 가득 차도 잃지 않는다. 원정 중간 저장의 드롭(gearFinds[].roll)도 같이. 런 로그 옛 기록은 그대로 */
export function migrateLegendKinds(save: SaveData): void {
  const conv = (v: unknown, key: string): void => {
    if (!isRec(v) || v.grade !== 'legendary' || typeof v.legend !== 'string') return;
    const def = getGearLegend(v.legend);
    if (!def || def.kind === v.kind) return;
    v.kind = def.kind;
    if (!Array.isArray(v.opts)) return; // 줄이 없던 옛 전설 = sanitizeGear 가 새 종류로 채운다
    let seed = 0x811c9dc5;
    for (const ch of `gear155:${key}`) seed = Math.imul(seed ^ ch.charCodeAt(0), 0x01000193) >>> 0;
    const rng = createRng(seed);
    const pool = legendOptPool(def.kind);
    const opts = v.opts.filter(isRec);
    const used = new Set(opts.map((o) => o.key).filter((k) => typeof k === 'string' && pool.includes(k)));
    for (const o of opts) {
      if (typeof o.key === 'string' && pool.includes(o.key)) continue;
      const left = pool.filter((k) => !used.has(k));
      o.key = left[Math.min(left.length - 1, Math.floor(nextFloat(rng) * left.length))];
      used.add(o.key);
    }
    v.opts = opts;
    v.stats = legendOptsLines(def.kind, opts as unknown as Parameters<typeof legendOptsLines>[1]);
  };
  const g = isRec(save.shared as unknown) ? (save.shared as unknown as Record<string, unknown>).gear : null;
  if (isRec(g) && Array.isArray(g.items)) {
    g.items.forEach((it, i) => conv(it, isRec(it) && typeof it.uid === 'string' ? it.uid : `i${i}`));
    if (isRec(g.equipped)) {
      const eq = g.equipped;
      for (const s of GEAR_SLOTS) {
        const it = g.items.find((x) => isRec(x) && x.uid === eq[s]);
        if (isRec(it) && it.kind !== GEAR_SLOT_KIND[s]) eq[s] = null;
      }
    }
  }
  forEachTrack(save, (t) => {
    const ae = (t as { activeExpedition?: unknown }).activeExpedition;
    const exp = isRec(ae) && isRec(ae.exp) ? ae.exp : isRec(ae) ? ae : null;
    if (exp && Array.isArray(exp.gearFinds)) exp.gearFinds.forEach((f, i) => { if (isRec(f)) conv(f.roll, `find:${i}`); });
  });
}

/** 형식 102 → 103 (C.578, GDD 9-1 v6.268): 보관함(shared.gear.items)의 옛 전설(이름 없는 '전설 + 종류')을 convertOldLegendary 로 — 같은 종류 이름 장비 중 무작위
 *  (★·강화·uid·착용 칸 그대로, 능력치 줄은 그 이름 장비 것으로, 특수 효과 없음), 같은 종류 이름 장비가 없으면(무기) 같은 종류 영웅으로 다시 굴림.
 *  원정 중간 저장(트랙마다 activeExpedition)의 아직 안 받은 드롭(gearFinds[].roll)도 같이. 난수 = uid(드롭은 순번) 바탕 고정 시드 — 같은 세이브는 같은 결과. 런 로그 옛 기록은 그대로 */
export function migrateLegendGear(save: SaveData): void {
  const seedOf = (key: string): number => {
    let h = 0x811c9dc5;
    for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193) >>> 0;
    return h >>> 0;
  };
  const conv = (rec: unknown, key: string): void => {
    if (!isRec(rec)) return;
    const rng = createRng(seedOf(key));
    convertOldLegendary(rec, () => nextFloat(rng));
  };
  const sh = save.shared as unknown;
  if (isRec(sh) && isRec(sh.gear) && Array.isArray(sh.gear.items)) for (const it of sh.gear.items) conv(it, isRec(it) && typeof it.uid === 'string' ? it.uid : 'g?');
  forEachTrack(save, (t) => {
    const ae = (t as { activeExpedition?: unknown }).activeExpedition;
    const exp = isRec(ae) && isRec(ae.exp) ? ae.exp : isRec(ae) ? ae : null;
    if (!exp || !Array.isArray(exp.gearFinds)) return;
    exp.gearFinds.forEach((f, i) => { if (isRec(f)) conv(f.roll, `find:${i}`); });
  });
}

/** 형식 101 → 102 (C.569, GDD 9-4 v6.256): 삭제 펫(REMOVED_PET_IDS)과, 슬롯의 어느 트랙 종족 설정 pets 에도 없는 펫(사신만 있는 슬롯의 pet-seek)을
 *  shared.pets 보유에서 지우고 데리고 가던 칸은 빈 칸. 원정 중간 저장(트랙마다 activeExpedition)의 펫 칸도 그 트랙 종족이 못 쓰는 펫이면 빈 칸. 보상·런 로그 없음(옛 기록은 그대로) */
export function migrateRemovedPets(save: SaveData): void {
  const factions: string[] = [];
  forEachTrack(save, (t) => {
    const f = (t as { factionId?: unknown }).factionId;
    if (typeof f === 'string' && FACTIONS.some((x) => x.id === f)) factions.push(f);
  });
  const usable = new Set(factions.flatMap((f) => getFaction(f).pets));
  const keep = (id: unknown): boolean => typeof id === 'string' && !REMOVED_PET_IDS.includes(id) && (usable.size === 0 || usable.has(id));
  const sh = save.shared as unknown;
  if (isRec(sh) && isRec(sh.pets)) {
    const ps = sh.pets;
    if (isRec(ps.owned)) for (const id of Object.keys(ps.owned)) if (!keep(id)) delete ps.owned[id];
    for (const k of ['active', 'active2'] as const) if (ps[k] !== null && ps[k] !== undefined && !keep(ps[k])) ps[k] = null;
  }
  forEachTrack(save, (t) => {
    const f = (t as { factionId?: unknown }).factionId;
    const allowed = typeof f === 'string' && FACTIONS.some((x) => x.id === f) ? getFaction(f).pets : null;
    const ae = (t as { activeExpedition?: unknown }).activeExpedition;
    const exp = isRec(ae) && isRec(ae.exp) ? ae.exp : isRec(ae) ? ae : null;
    if (!exp) return;
    for (const k of ['pet', 'pet2'] as const) {
      const c = exp[k];
      if (isRec(c) && (typeof c.id !== 'string' || REMOVED_PET_IDS.includes(c.id) || (allowed && !allowed.includes(c.id)))) exp[k] = null;
    }
  });
}

/** 형식 113 → 114 (C.659, GDD 9-4 v6.386): 옛 pet-gold 는 종족마다 그림이 달랐다(호로 뼈 까마귀 · 사신 지옥나비). 이제 까마귀(pet-gold)·지옥나비(pet-butterfly)는 다른 펫 —
 *  사신 트랙만 있는 슬롯 = pet-gold 기록을 pet-butterfly 로 옮김(데리고 감·스킨·공통 특성 칸 포함) · 두 종족 = 까마귀 그대로 + 지옥나비 하나 더(같은 친밀도, 강화 0) ·
 *  호로만 = 그대로. 그림자 박쥐(pet-seek, 숨김)를 데리고 있으면 빈 칸(가진 기록은 남김). 사신 트랙 원정 중간 저장의 pet-gold 칸 → pet-butterfly */
export function migrateSplitCrowButterfly(save: SaveData): void {
  const { from, to } = LEGACY_PET_SPLIT; // 데이터 (pets.json legacySplit) — 종족 분기 없음
  const factions = new Set<string>();
  forEachTrack(save, (t) => { const f = (t as { factionId?: unknown }).factionId; if (typeof f === 'string') factions.add(f); });
  const targets = [...new Set([...factions].map((f) => to[f]).filter((x): x is string => !!x))];
  const keepsOld = [...factions].some((f) => !to[f]); // 옛 그림 그대로 쓰던 종족 트랙이 있나
  const sh = save.shared as unknown;
  if (isRec(sh) && isRec(sh.pets)) {
    const ps = sh.pets;
    const owned = isRec(ps.owned) ? ps.owned : {};
    const old = owned[from];
    if (isRec(old)) {
      targets.forEach((id, i) => {
        if (owned[id]) return;
        if (!keepsOld && i === 0) {
          owned[id] = old;
          delete owned[from];
          for (const k of ['active', 'active2', 'skin'] as const) if (ps[k] === from) ps[k] = id;
        } else owned[id] = { laps: old.laps, gotAt: old.gotAt };
      });
    }
    for (const k of ['active', 'active2', 'skin'] as const) if (typeof ps[k] === 'string' && !PET_POOL_VISIBLE.has(ps[k] as string)) ps[k] = null;
  }
  forEachTrack(save, (t) => {
    const f = (t as { factionId?: unknown }).factionId;
    const id = typeof f === 'string' ? to[f] : undefined;
    const ae = (t as { activeExpedition?: unknown }).activeExpedition;
    const exp = isRec(ae) && isRec(ae.exp) ? ae.exp : isRec(ae) ? ae : null;
    if (!exp || !id) return;
    for (const k of ['pet', 'pet2'] as const) { const c = exp[k]; if (isRec(c) && c.id === from) c.id = id; }
  });
}
/** 어느 종족 펫 목록에든 든 펫 (숨긴 펫 = 아무 목록에도 없음 — 그림자 박쥐) */
const PET_POOL_VISIBLE: ReadonlySet<string> = new Set(FACTIONS.flatMap((f) => f.pets));
