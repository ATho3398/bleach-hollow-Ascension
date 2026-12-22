// 형식 변환: 블록·진화·초월자·능력치·원정 저장

import { convertRetiredKindTraits, dropEnemyOnlyTraits, type BuildState } from '../engine/absorb';
import { abortExpedition, restoreExpedition } from '../engine/expedition';
import { capTierOf, evCaps, evTotal, zeroStats, cloneBasisBuild, TRANSCENDENT_BASIS, type CombatBasisBuild, type EvolutionState } from '../engine/evolution';
import { tryGetForm } from '../data/evolution';
import { isEnemyOnlyElement } from '../data/elements';
import { cloneLoadout, newAbilityLoadout } from '../engine/evolution';
import type { FusionRecord } from '../engine/runLog';
import { FACTIONS } from '../data/factions';
import { tryGetTranscendent } from '../data/transcendents';
import { STAT_IDS } from '../data/schema';
import { getTrait, isPlayerTrait, mergedTraitId, retiredKindElement, TRAITS } from '../data/traits';
import { legacyEvCapBonus, statSum } from '../engine/rebirth';
import { newTickets } from '../engine/specialDungeon';
import type { SaveData, TrackData, TrackKey } from './types';
import { cloneBuildOf, isRec, nonNegInt } from './util';
import { allTracks, forEachTrack } from './tracks';
import { inheritTranscendentTrack } from './fusion';
import { recordExpedition } from './expedition';
import { restoreBattleEntry } from './activeExpedition';
import { isTrackShape } from './sanitize';

/** 형식 128 → 129 (C.755, GDD 8-3 v6.485 — 사용자 2026-12-09 "블록 시발뭔데 이게"): 패시브·외형 파츠 특성(t-<속성>-passive·part)은 C.220 부터 흡수 후보에 안 나와 정상 경로가 없었고
 *  옛 세이브·테스트 패널에만 남았다. 트랙 빌드·전투 기반별 빌드·원정 중간 저장(빌드·한 바퀴 시작 칸·얻은 블록·흡수 후보·제단 강화)에서 뺀다. 빌드마다 하나당 그 속성 강화 +1(상한 100).
 *  런 로그 옛 기록(absorbs.traitId 등)은 그대로 둔다(traitName 이 '○ 강화(옛 기록)'으로 읽는다). 종족·속성 분기 없음 */
export function migrateRetiredKindBlocks(save: SaveData): void {
  const gone = (id: unknown): boolean => typeof id === 'string' && retiredKindElement(id) !== null;
  const fix = (b: unknown): void => {
    if (isRec(b) && Array.isArray(b.owned) && Array.isArray(b.slots)) convertRetiredKindTraits(b as unknown as BuildState);
  };
  forEachTrack(save, (t) => {
    fix(t.build);
    const basis = isRec(t.evolution) ? (t.evolution as EvolutionState).basis : undefined;
    if (isRec(basis) && isRec(basis.builds)) for (const v of Object.values(basis.builds)) if (isRec(v)) fix(v.build);
    const exp = isRec(t.activeExpedition) && isRec(t.activeExpedition.exp) ? t.activeExpedition.exp as unknown as Record<string, unknown> : null;
    if (!exp) return;
    fix(exp.build);
    if (Array.isArray(exp.lapStartSlots)) exp.lapStartSlots = exp.lapStartSlots.map((id: unknown) => (gone(id) ? null : id));
    if (Array.isArray(exp.acquiredTraits)) exp.acquiredTraits = exp.acquiredTraits.filter((a: unknown) => !(isRec(a) && gone((a as { traitId?: unknown }).traitId)));
    if (isRec(exp.traitBoosts)) for (const id of Object.keys(exp.traitBoosts)) if (gone(id)) delete (exp.traitBoosts as Record<string, unknown>)[id];
    const o = exp.absorbOffer;
    if (isRec(o) && Array.isArray(o.candidates)) o.candidates = o.candidates.filter((id: unknown) => !gone(id));
  });
}

/** 형식 107 → 108 (C.609, GDD 6-17 사각 미로): 진행 중이던 옛 갈래 지도 원정(지금 칸 null·'층:줄')은 새 미로로 이어 갈 수 없다 —
 *  지금 트랙은 걷기 중 귀환과 같이 정산(얻은 것 지킴, 진화 연출은 방에서), 다른 트랙에 남은 것은 정산할 수 없어 지운다(드묾). 이렇게 이해했다(마스터AT '끝내고 귀환 처리') */
export function settleOldBranchExpedition(save: SaveData): void {
  const old = (raw: unknown): boolean => {
    if (!isRec(raw) || !isRec(raw.exp) || !isRec(raw.exp.branch)) return false;
    const at = raw.exp.branch.at;
    return !(typeof at === 'string' && /^\d+,\d+$/.test(at));
  };
  for (const t of Array.isArray(save.otherTracks) ? save.otherTracks : []) if (old(t.activeExpedition)) t.activeExpedition = null;
  const raw = save.activeExpedition as unknown;
  if (!old(raw)) return;
  delete ((raw as Record<string, Record<string, unknown>>).exp)!.branch;
  const r = restoreExpedition(raw);
  if (!r.ok) {
    save.activeExpedition = null;
    return;
  }
  const exp = r.exp;
  if (exp.phase !== 'ended') {
    restoreBattleEntry(save, exp);
    exp.phase = 'moving';
    exp.pending = null;
    exp.absorbOffer = null;
    exp.eventPending = null;
    if (exp.tutorial) {
      save.activeExpedition = null;
      return;
    }
    abortExpedition(exp, { migration: true });
  }
  recordExpedition(save, exp, Date.now(), { holdEvolution: true });
}

/** 형식 100 → 101 (C.568, GDD 8-5 v6.254): 트랙마다 진화 상태 deferrals → cancels(지움), choice(숫자 셋이 맞으면) → pending(터치 취소 가능한 보통 연출), 런 로그 tiers.cancels = [].
 *  옛 미루기 기록 tiers.deferrals 는 기록으로 남긴다 */
export function migrateEvolutionCancel(save: SaveData): void {
  forEachTrack(save, (t) => {
    if (isRec(t.evolution)) {
      const e = t.evolution as EvolutionState & { deferrals?: unknown; choice?: unknown };
      e.cancels = nonNegInt(e.cancels) + nonNegInt(e.deferrals);
      delete e.deferrals;
      const c = e.choice;
      if (isRec(c) && [c.hunger, c.condition, c.runId].every((v) => typeof v === 'number' && Number.isFinite(v))) e.pending = { hunger: c.hunger as number, condition: c.condition as number, runId: c.runId as number };
      delete e.choice;
    }
    if (isRec(t.runLog) && isRec(t.runLog.tiers) && !Array.isArray(t.runLog.tiers.cancels)) t.runLog.tiers.cancels = [];
  });
}

/** 형식 99 → 100 (C.564, GDD 6-16 v6.248): 옛 주간던전·보스전 주 횟수(shared.special.weekStart·used) → 트랙마다 입장권 tower.tickets(채운 날·주 0 = 처음 열 때 가득).
 *  옛 주간던전 키(weekly:<트랙>)의 최고 ★·이긴 수는 요일던전 키(daily:<트랙>)로 옮긴다 */
export function migrateDailyDungeon(save: SaveData): void {
  const sh = (save as unknown as { shared?: unknown }).shared;
  if (isRec(sh) && isRec(sh.special)) {
    const sp = sh.special;
    delete sp.weekStart;
    delete sp.used;
    for (const k of ['best', 'clears'] as const) {
      const m = sp[k];
      if (!isRec(m)) continue;
      for (const key of Object.keys(m)) {
        if (!key.startsWith('weekly:')) continue;
        const v = m[key];
        delete m[key];
        m[`daily:${key.slice('weekly:'.length)}`] = v;
      }
    }
  }
  const tracks: unknown[] = [save, ...(Array.isArray((save as unknown as { otherTracks?: unknown }).otherTracks) ? save.otherTracks : [])];
  for (const t of tracks) if (isRec(t) && isRec(t.tower)) t.tower.tickets = newTickets();
}

/** 형식 98 → 99 (C.549): shared.wanderer.lapsSince 삭제, 와 있던 방문의 at = nowMs (떠나는 시각 = nowMs + 15분). 슬롯 공유라 트랙과 상관없이 한 번 */
export function migrateWandererStay(save: SaveData, nowMs: number): void {
  const sh = (save as unknown as { shared?: unknown }).shared;
  if (!isRec(sh) || !isRec(sh.wanderer)) return;
  delete sh.wanderer.lapsSince;
  if (isRec(sh.wanderer.visit)) sh.wanderer.visit.at = nowMs;
}

/** 형식 96 → 97 (C.532): 진화 상태 collapsedReturns 를 채운다(트랙 + 원정 중간 저장의 진화 사본 — 귀환 정산이 사본으로 덮어쓰므로 같이). 0 이면 칸을 만들지 않는다(없음 = 0).
 *  빈사 귀환 수 = 지금 단계에 들어선 진화(런 로그 마지막 진화 기록의 toTier = 지금 단계) 뒤의 패배 빈사 기록(vitals collapse·defeat) 수 — 그 진화 기록이 없으면(1단계·환생 직후·옛 기록) 0.
 *  빈사로 떠나 빈사로 돌아온 원정은 옛 기록에 남지 않아 못 센다. 지속 피해 처치 dotKills 는 만들지 않는다(= 0 — 옛 전투 기록의 dot 마무리는 독인지 알 수 없다) */
export function migrateSpecialPathCounters(save: SaveData): void {
  forEachTrack(save, (t) => {
    if (!isRec(t.evolution)) return;
    const evo = t.evolution as unknown as EvolutionState;
    const log = isRec(t.runLog) ? t.runLog : null;
    const evolutions = log && isRec(log.tiers) && Array.isArray(log.tiers.evolutions) ? (log.tiers.evolutions as unknown[]) : [];
    const last = evolutions[evolutions.length - 1];
    const since = isRec(last) && last.toTier === evo.tierIndex && typeof last.at === 'number' ? last.at : null;
    const vitals = log && Array.isArray(log.vitals) ? (log.vitals as unknown[]) : [];
    const returns = since === null ? 0 : vitals.filter((v) => isRec(v) && v.kind === 'collapse' && v.cause === 'defeat' && typeof v.at === 'number' && v.at >= since).length;
    const set = (e: unknown): void => {
      if (isRec(e) && returns > 0 && typeof e.collapsedReturns !== 'number') e.collapsedReturns = returns;
    };
    set(evo);
    if (isRec(t.activeExpedition) && isRec(t.activeExpedition.exp)) set(t.activeExpedition.exp.evolution);
  });
}

/** 형식 95 → 96 (C.531 허무) · 97 → 98 (C.533 혈·독): 계열 없는 1종으로 합친 블록의 옛 id(mergedTraitId — 허무·혈·독 조·탄·교 → 허무·혈·독 블록)를 지금 id 로. 트랙 빌드·전투 기반별 빌드·원정 중간 저장(빌드·얻은 블록·흡수 후보).
 *  같은 블록이 여럿이 되면 하나만 남긴다(슬롯은 앞 칸, 뒤 칸은 비움). 흡수 화면이 '블록 없음'(blockless, C.516)인데 그 속성이 이제 적 전용이 아니면 그 속성 블록 후보를 돌려준다. 종족·속성 분기 없음 */
export function migrateMergedBlocks(save: SaveData): void {
  const now = (id: unknown): unknown => (typeof id === 'string' ? mergedTraitId(id) ?? id : id);
  const uniq = <T,>(list: T[]): T[] => list.filter((x, i) => x === null || list.indexOf(x) === i);
  const fix = (b: unknown): void => {
    if (!isRec(b) || !Array.isArray(b.owned) || !Array.isArray(b.slots)) return;
    b.owned = uniq(b.owned.map(now));
    const slots = b.slots.map(now);
    b.slots = slots.map((id, i) => (id !== null && slots.indexOf(id) !== i ? null : id));
    if (Array.isArray(b.equipOrder)) {
      const order = b.equipOrder.map(now);
      b.equipOrder = order.filter((id, i) => order.lastIndexOf(id) === i); // 가장 최근 장착 순번을 남긴다
    }
  };
  forEachTrack(save, (t) => {
    fix(t.build);
    const basis = isRec(t.evolution) ? (t.evolution as EvolutionState).basis : undefined;
    if (isRec(basis) && isRec(basis.builds)) for (const v of Object.values(basis.builds)) if (isRec(v)) fix(v.build);
    const exp = isRec(t.activeExpedition) && isRec(t.activeExpedition.exp) ? t.activeExpedition.exp : null;
    if (!exp) return;
    fix(exp.build);
    if (Array.isArray(exp.acquiredTraits)) for (const a of exp.acquiredTraits as unknown[]) if (isRec(a)) a.traitId = now(a.traitId);
    const offer = isRec(exp.absorbOffer) ? exp.absorbOffer : null;
    if (!offer || !Array.isArray(offer.candidates)) return;
    offer.candidates = uniq((offer.candidates as unknown[]).map(now)) as typeof offer.candidates;
    if (offer.blockless === true && typeof offer.element === 'string' && !isEnemyOnlyElement(offer.element)) {
      delete offer.blockless;
      offer.candidates = TRAITS.filter((x) => !x.boss && !x.formOnly && x.kind === 'skill' && x.element === offer.element).map((x) => x.id);
    }
  });
}

/** 형식 94 → 95 (C.516): 트랙 빌드·전투 기반별 빌드·원정 중간 저장(빌드·흡수 화면)에서 적 전용 속성 블록을 뺀다. 종족 분기 없음 — 속성 데이터 enemyOnly 만 본다.
 *  C.531 (GDD 8-8 v6.160): 허무가 적 전용이 아니게 돼 지금은 아무것도 빼지 않는다 — 옛 허무 블록은 다음 단계(95 → 96 migrateMergedBlocks)가 허무 블록 하나로 합친다 */
export function migrateEnemyOnlyBlocks(save: SaveData): void {
  const fix = (b: unknown): void => {
    if (isRec(b) && Array.isArray(b.owned) && Array.isArray(b.slots)) dropEnemyOnlyTraits(b as unknown as BuildState);
  };
  forEachTrack(save, (t) => {
    fix(t.build);
    const basis = isRec(t.evolution) ? (t.evolution as EvolutionState).basis : undefined;
    if (isRec(basis) && isRec(basis.builds)) for (const v of Object.values(basis.builds)) if (isRec(v)) fix(v.build);
    const exp = isRec(t.activeExpedition) && isRec(t.activeExpedition.exp) ? t.activeExpedition.exp : null;
    if (!exp) return;
    fix(exp.build);
    const offer = isRec(exp.absorbOffer) ? exp.absorbOffer : null;
    if (offer && Array.isArray(offer.candidates)) {
      if (typeof offer.element === 'string' && isEnemyOnlyElement(offer.element)) {
        offer.candidates = [];
        offer.blockless = true;
      } else offer.candidates = offer.candidates.filter((id) => typeof id !== 'string' || !TRAITS.some((t) => t.id === id) || isPlayerTrait(getTrait(id)));
    }
  });
}

/** 형식 86 → 87 시험용 변환: 세이브 안의 모든 능력치 칸에서 숫자 spd → aspd, 능력치 7칸 꼴(hp·atk 숫자)이면 빠진 bspd = 0 */
export function renameSpeedStat(node: unknown, depth = 0): void {
  if (depth > 40 || node === null || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const x of node) renameSpeedStat(x, depth + 1);
    return;
  }
  const o = node as Record<string, unknown>;
  if (typeof o.spd === 'number' && o.aspd === undefined) {
    o.aspd = o.spd;
    delete o.spd;
  }
  if (typeof o.hp === 'number' && typeof o.atk === 'number' && typeof o.aspd === 'number' && o.bspd === undefined) o.bspd = 0;
  for (const v of Object.values(o)) renameSpeedStat(v, depth + 1);
}

/** 형식 82 → 83 (C.435, GDD 12-4 v6.037): 초월자 트랙마다 전투 기반을 만든다. 합체 순간 두 캐릭터 빌드가 저장돼 있지 않으므로 (마스터 추천안)
 *  '초월자' = 지금 빌드(C.429 합친 빌드), 키웠던 캐릭터 기반 = 지금 빌드 복사 + 진화체는 슬롯 합체 기록의 그 캐릭터 진화체(있고 아는 것이면, 없으면 지금 진화체).
 *  키웠던 종족 = 합체 기록 → 런 로그 transcendence.from → 바탕 종족 순서로 찾는다. 처음 기반 = 초월자. 초월자 id 는 조합과 안 맞아도 그대로 */
export function migrateCombatBasis(save: SaveData): void {
  const fusions = Array.isArray(save.slotLog?.fusions) ? save.slotLog.fusions : [];
  forEachTrack(save, (t) => {
    if (!isRec(t) || !isRec(t.evolution) || typeof t.transcendentId !== 'string' || !t.transcendentId || !isRec(t.build)) return;
    const e = t.evolution;
    const merged: CombatBasisBuild = { factionId: t.factionId, formId: e.formId ?? null, formHistory: Array.isArray(e.formHistory) ? [...e.formHistory] : [], ...(e.ascended ? { ascended: true } : {}), build: cloneBuildOf(t.build), abilities: e.abilities ? cloneLoadout(e.abilities) : newAbilityLoadout() };
    const rec = fusions.find((f) => isRec(f) && f.transcendentId === t.transcendentId);
    const recChars = rec && Array.isArray(rec.characters) ? rec.characters.filter((c) => isRec(c) && typeof c.factionId === 'string') : [];
    const from = recChars.length > 0 ? recChars.map((c) => c.factionId) : Array.isArray(t.runLog?.transcendence?.from) ? t.runLog.transcendence.from : [t.factionId];
    const builds: Record<string, CombatBasisBuild> = { [TRANSCENDENT_BASIS]: merged };
    for (const fid of from) {
      if (typeof fid !== 'string' || fid in builds || !FACTIONS.some((f) => f.id === fid)) continue;
      const form = recChars.find((c) => c.factionId === fid)?.formId;
      const useForm = typeof form === 'string' && tryGetForm(form) ? form : null;
      builds[fid] = { ...cloneBasisBuild(merged), factionId: fid, ...(useForm ? { formId: useForm, formHistory: [useForm] } : {}) };
      if (useForm) delete builds[fid]!.ascended;
    }
    e.basis = { current: TRANSCENDENT_BASIS, builds };
  });
}

/** 형식 81 → 82 (C.429, GDD 12-4 v6.028): 모든 트랙 transcendentId = null(캐릭터), 이미 얻은 초월자마다 초월자 트랙을 만든다 (쉬는 트랙으로, 지금 트랙은 그대로).
 *  합체 순간 두 캐릭터 데이터가 없으므로 (마스터 추천안) 지금 캐릭터들로 합체와 같은 이어받기를 하고, 슬롯 합체 기록(slotLog.fusions)의 그때 캐릭터가 더 높은 단계였으면
 *  그 진화체·단계·노력치 합(능력치마다 고르게, 상한 안)·환생 수로 올린다. 런 로그 transcendence.migrated = true. 만들 수 없는 트랙(깨진 데이터)은 건너뛴다 */
export function migrateTranscendentTracks(save: SaveData, nowMs: number): void {
  if (!Array.isArray(save.otherTracks)) save.otherTracks = [];
  forEachTrack(save, (t) => { if (isRec(t)) (t as { transcendentId: string | null }).transcendentId = null; });
  const dex = Array.isArray(save.transcendentDex) ? save.transcendentDex : [];
  const fusions = Array.isArray(save.slotLog?.fusions) ? save.slotLog.fusions : [];
  for (const entry of dex) {
    const def = isRec(entry) && typeof entry.id === 'string' ? tryGetTranscendent(entry.id) : undefined;
    if (!def) continue;
    try {
      const chars = allTracks(save).filter((t) => isTrackShape(t) && t.transcendentId === null);
      const track = inheritTranscendentTrack(chars, def, entry.fusionIndex, nowMs, true);
      const rec = fusions.find((f) => isRec(f) && f.transcendentId === def.id);
      if (rec) raiseFromFusionRecord(track, rec);
      save.otherTracks.push({ ...track, parkedAt: nowMs });
    } catch {
      // 깨진 트랙 데이터 — 이 초월자 트랙은 만들지 않는다 (도감·보너스는 그대로)
    }
  }
}

/** 형식 82 변환 보조: 합체 기록의 그때 캐릭터가 지금 이어받은 것보다 높은 단계였으면 그 진화체·단계·노력치 합·환생 수로 올린다 */
export function raiseFromFusionRecord(track: Omit<TrackData, 'parkedAt'>, rec: FusionRecord): void {
  const chars = Array.isArray(rec.characters) ? rec.characters.filter((c) => isRec(c)) : [];
  if (chars.length === 0) return;
  const best = chars.reduce((a, c) => ((c.tierIndex ?? 0) > (a.tierIndex ?? 0) ? c : a), chars[0]!);
  const e = track.evolution;
  if ((best.tierIndex ?? 0) > e.tierIndex && typeof best.formId === 'string' && tryGetForm(best.formId) && FACTIONS.some((f) => f.id === best.factionId)) {
    track.factionId = best.factionId;
    e.tierIndex = best.tierIndex;
    e.formId = best.formId;
    e.formHistory = [best.formId];
    delete e.look;
  }
  const cap = evCaps(capTierOf(e));
  const even = Math.floor(Math.min(cap.total, Math.max(0, ...chars.map((c) => c.evTotal ?? 0))) / STAT_IDS.length);
  for (const k of STAT_IDS) e.ev[k] = Math.max(e.ev[k], Math.min(cap.perStat, even));
  track.rebirth.count = Math.max(track.rebirth.count, ...chars.map((c) => c.rebirths ?? 0));
  if (isRec(track.rebirth) && !isRec((track.rebirth as unknown as Record<string, unknown>).evCapBonus)) track.rebirth.evCapBonus = legacyEvCapBonus(track.rebirth.count);
  e.evCapBonus = statSum(track.rebirth.evCapBonus);
  if (track.runLog.transcendence) Object.assign(track.runLog.transcendence, { baseFactionId: track.factionId, tierIndex: e.tierIndex, formId: e.formId, evTotal: evTotal(e.ev) });
}

/** 형식 67: 트랙 하나의 튜토리얼 노력치를 상한 밖 몫으로 (SAVE_MIGRATIONS[66]) */
export function migrateEvFree(t: Partial<Pick<SaveData, TrackKey>>): void {
  const log = t.runLog, e = t.evolution;
  if (!isRec(log) || !isRec(e) || !isRec(e.ev)) return;
  if (isRec(t.rebirth) && (t.rebirth.count ?? 0) > 0) return;
  const rewards = Array.isArray(log.tutorialRewards) ? log.tutorialRewards.filter((r) => isRec(r) && isRec(r.ev)) : [];
  const r = rewards[rewards.length - 1];
  if (!r) return;
  const free = zeroStats();
  for (const k of STAT_IDS) free[k] = typeof r.ev[k] === 'number' && Number.isFinite(r.ev[k]) ? Math.max(0, r.ev[k]!) : 0;
  const vitals = Array.isArray(log.vitals) ? log.vitals : [];
  for (const v of vitals) {
    if (!isRec(v) || v.kind !== 'revive' || !(v.at >= r.at)) continue;
    const loss = typeof v.evLoss === 'number' ? v.evLoss : 0;
    for (const k of STAT_IDS) free[k] = Math.floor(free[k] * (1 - loss));
  }
  const apply = (ev: EvolutionState): void => {
    const out = zeroStats();
    for (const k of STAT_IDS) out[k] = Math.max(0, Math.min(free[k], typeof ev.ev[k] === 'number' ? ev.ev[k] : 0));
    if (STAT_IDS.some((k) => out[k] > 0)) ev.evFree = out;
    else delete ev.evFree;
  };
  apply(e);
  const ax = (t.activeExpedition as { exp?: { evolution?: EvolutionState } } | null | undefined)?.exp;
  if (isRec(ax) && isRec(ax.evolution) && isRec(ax.evolution.ev)) apply(ax.evolution);
}
