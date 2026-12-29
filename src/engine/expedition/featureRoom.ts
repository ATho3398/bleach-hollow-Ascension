// 특수 방 타일 (GDD 6-4, C.995): 도박판·대장간·저주·샛길·블록 분출구·석상·세 문·광맥·봉인 — 내용 만들기·고른 뒤 처리·이 모험에 남는 효과(roomFx).
// 종족 무관 순수 로직 — 이름은 타일 표(data/tiles), 수치는 BALANCE.provisional.tileVariants.events (모두 provisional, [바탕, 상위]).
import { BALANCE } from '../../config/balance';
import type { EnemyDef, StatId, TileEvent } from '../../data/schema';
import { STAT_IDS } from '../../data/schema';
import { getTile } from '../../data/tiles';
import { MATERIAL_IDS } from '../../data/materials';
import { numText } from '../../numText';
import type { CombatParams } from '../combat';
import { addEv } from '../evolution';
import type { GearCarry } from '../gear';
import { nextFloat, nextInt, type Rng } from '../rng';
import type { ExpeditionState } from './expedition';
import type { EventPending } from './variants';

const E = BALANCE.provisional.tileVariants.events;
export const FEATURE_EVENTS = ['gamble', 'forge', 'curse', 'shortcut', 'blockspring', 'statue', 'riddle', 'ore', 'seal'] as const;
export type FeatureEvent = (typeof FEATURE_EVENTS)[number];
export const isFeatureEvent = (e: TileEvent): e is FeatureEvent => (FEATURE_EVENTS as readonly string[]).includes(e);

/** 세 문 뒤의 것 */
export type RiddleDoor = 'gold' | 'heal' | 'trap';

/** 특수 방이 이 모험에 남긴 효과 (없으면 아무것도 안 바뀐다. 옛 중간 저장엔 없음) */
export interface RoomFx {
  /** 저주: 주는 피해 + 비율 */
  power?: number;
  /** 대장간: 착용 장비·무기 능력치 + 비율 */
  gear?: number;
  /** 샛길: 싸우지 않고 지나갈 일반 전투 수 */
  skip?: number;
  /** 분출구: 다음 전투 시작 블록 + */
  blocks?: number;
  /** 봉인: 남은 전투 수 · 줄어든 블록 칸 · 골드 배율 */
  seal?: { left: number; tray: number; gold: number };
}

/** 상위("+") 방이면 둘째 값 */
export const roomValue = (pair: readonly [number, number], tileId: string): number => pair[getTile(tileId).upgradeOf ? 1 : 0];

/** 방 내용 (밟는 순간 굴려 둔다 — 새로고침해도 같다) */
export function rollFeature(rng: Rng, p: EventPending, o: { gearDrops?: boolean; tutorial?: boolean }): void {
  if (p.event === 'gamble') p.win = nextFloat(rng) < roomValue(E.gamble.win, p.tileId);
  else if (p.event === 'riddle') {
    const doors: RiddleDoor[] = ['gold', 'heal', 'trap'];
    for (let i = doors.length - 1; i > 0; i--) {
      const j = nextInt(rng, i + 1);
      [doors[i], doors[j]] = [doors[j]!, doors[i]!];
    }
    p.doors = doors;
  } else if (p.event === 'ore' && o.gearDrops && !o.tutorial && MATERIAL_IDS.length > 0) {
    p.mats = {};
    for (let i = roomValue(E.ore.count, p.tileId); i > 0; i--) {
      const id = MATERIAL_IDS[nextInt(rng, MATERIAL_IDS.length)]!;
      p.mats[id] = (p.mats[id] ?? 0) + 1;
    }
  }
}

/** 도박판에 거는 골드 (base = 그 챕터 갈림길 골드) */
export const gambleStake = (base: number): number => Math.round(base * E.gamble.stakeRate);

/** 자동 진행·봇의 선택: 손해가 될 수 있는 방은 체력이 넉넉할 때만, 골드는 걸지 않는다 */
export function autoFeatureChoice(exp: Pick<ExpeditionState, 'hpFraction' | 'evolution'>, event: FeatureEvent): number | null {
  const hp = exp.hpFraction ?? 1;
  if (event === 'gamble') return null;
  if (event === 'curse' || event === 'seal') return hp >= E.autoHp ? 0 : null;
  if (event === 'shortcut') return hp < E.autoHp ? 0 : null; // 넉넉하면 싸워서 보상을 얻는다
  if (event === 'statue') return STAT_IDS.reduce((best, s, i) => (exp.evolution.ev[s] < exp.evolution.ev[STAT_IDS[best]!] ? i : best), 0);
  return 0;
}

/** 체력 비율을 바꾼다 (쓰러지지는 않는다) */
function shiftHp(exp: ExpeditionState, d: number): void {
  const now = exp.hpFraction ?? 1;
  exp.hpFraction = d >= 0 ? Math.min(1, now + d) : Math.min(now, Math.max(E.hpFloor, now + d));
}
const pct = (v: number): number => Math.round(v * 100);

/** 고른 것을 처리한다. ctx: lap = 지금 바퀴 · gold = 쓸 수 있는 골드 · base = 그 챕터 갈림길 골드 */
export function resolveFeature(exp: ExpeditionState, ev: EventPending, choice: number | null, ctx: { lap: number; gold: number; base: number }): { ok: true; log: string; text: string } | { ok: false; reason: string } {
  const v = (pair: readonly [number, number]): number => roomValue(pair, ev.tileId);
  const done = (log: string, text: string) => ({ ok: true as const, log, text });
  const addGold = (amount: number): void => { exp.goldLoot.push({ amount, lap: ctx.lap }); };
  const fx = (exp.roomFx ??= {});
  switch (ev.event) {
    case 'gamble': {
      if (choice === null) return done('leave', '걸지 않고 지나갔습니다');
      const stake = gambleStake(ctx.base);
      if (ctx.gold < stake) return { ok: false, reason: '골드가 모자랍니다' };
      addGold(ev.win ? stake : -stake);
      return ev.win ? done('win', `이겼습니다 · 골드 +${numText(stake)}`) : done('lose', `졌습니다 · 골드 −${numText(stake)}`);
    }
    case 'forge': {
      if (!exp.gear) {
        addGold(ctx.base);
        return done('scrap', `착용한 장비가 없어 고철을 팔았습니다 · 골드 +${numText(ctx.base)}`);
      }
      fx.gear = Math.max(fx.gear ?? 0, v(E.forge.gear));
      return done('forge', `장비 능력치 +${pct(fx.gear)}% (이번 모험)`);
    }
    case 'curse': {
      if (choice === null) return done('leave', '저주를 피해 지나갔습니다');
      shiftHp(exp, -v(E.curse.hp));
      fx.power = Math.min(E.curse.max, (fx.power ?? 0) + v(E.curse.power));
      return done('take', `피해 +${pct(fx.power)}% (이번 모험)`);
    }
    case 'shortcut': {
      if (choice === null) return done('leave', '원래 길로 갔습니다');
      fx.skip = Math.max(fx.skip ?? 0, v(E.shortcut.skip));
      return done('take', `다음 일반 전투 ${fx.skip}번을 지나갑니다`);
    }
    case 'blockspring':
      fx.blocks = Math.max(fx.blocks ?? 0, v(E.blockspring.blocks));
      return done('take', `다음 전투 시작 블록 +${fx.blocks}`);
    case 'statue': {
      const stat = choice === null ? undefined : STAT_IDS[choice];
      if (!stat) return { ok: false, reason: '능력치를 골라야 합니다' };
      const got = addEv(exp.evolution, { [stat]: v(E.statue.ev) }, (exp.evBlocked ??= {}))[stat] ?? 0;
      exp.events.push({ kind: 'tile-ev', stat, amount: got });
      return done(`ev:${stat}`, got > 0 ? `노력치 +${numText(got)}` : '노력치가 이미 가득합니다');
    }
    case 'riddle': {
      const door = choice === null ? undefined : (ev.doors ?? [])[choice];
      if (!door) return { ok: false, reason: '문을 골라야 합니다' };
      if (door === 'gold') {
        const g = Math.round(ctx.base * v(E.riddle.goldRate));
        addGold(g);
        return done('gold', `골드 +${numText(g)}`);
      }
      shiftHp(exp, door === 'heal' ? v(E.riddle.heal) : -v(E.riddle.trap));
      return door === 'heal' ? done('heal', `체력 ${pct(v(E.riddle.heal))}% 회복`) : done('trap', `함정 · 체력 −${pct(v(E.riddle.trap))}%`);
    }
    case 'ore': {
      if (!ev.mats) {
        addGold(ctx.base);
        return done('gold', `골드 +${numText(ctx.base)}`);
      }
      const n = Object.values(ev.mats).reduce((a, x) => a + x, 0);
      (exp.matFinds ??= []).push({ mats: { ...ev.mats }, lap: ctx.lap, from: 'normal' });
      return done(`mats:${n}`, `장비 재료 ${n}개`);
    }
    case 'seal':
      if (choice === null) return done('leave', '봉인을 두고 지나갔습니다');
      fx.seal = { left: E.seal.fights, tray: E.seal.tray, gold: Math.max(fx.seal?.gold ?? 1, v(E.seal.gold)) };
      return done('take', `다음 전투 ${E.seal.fights}번 블록 칸 −${E.seal.tray} · 골드 ×${fx.seal.gold}`);
    default: return { ok: false, reason: '모르는 방입니다' };
  }
}

/** 샛길이 남아 있으면 하나 쓰고 true (일반 전투만 — 강적·보스는 못 지나간다) */
export function takeShortcut(exp: ExpeditionState): boolean {
  const fx = exp.roomFx;
  if (!fx?.skip || fx.skip <= 0) return false;
  fx.skip--;
  return true;
}

/** 대장간: 착용 장비·무기의 능력치 합만 올린 합계 (치명·속성·고유 효과는 그대로) */
export function forgedCarry(gear: GearCarry | null | undefined, k: number | undefined): GearCarry | null | undefined {
  if (!gear || !k) return gear;
  const up = (m: Partial<Record<StatId, number>> | undefined, int: boolean): Partial<Record<StatId, number>> =>
    Object.fromEntries(Object.entries(m ?? {}).map(([s, v]) => [s, int ? Math.round(v * (1 + k)) : v * (1 + k)]));
  return { ...gear, stats: up(gear.stats, true), pct: up(gear.pct, false) };
}

/** 이 전투에 걸리는 특수 방 효과를 싣고(한 번 몫은 쓴 것으로), 골드 배율을 돌려준다 */
export function applyRoomFx(params: Partial<CombatParams>, exp: Pick<ExpeditionState, 'roomFx'>): number {
  const fx = exp.roomFx;
  if (!fx) return 1;
  const CX = BALANCE.provisional.combat;
  if (fx.power) params.playerPowerMultiplier = (params.playerPowerMultiplier ?? 1) * (1 + fx.power);
  if (fx.blocks) {
    params.startBlocks = (params.startBlocks ?? CX.startBlocks) + fx.blocks;
    fx.blocks = 0;
  }
  if (!fx.seal || fx.seal.left <= 0) return 1;
  params.trayCapacity = Math.max(1, (params.trayCapacity ?? CX.trayCapacity) - fx.seal.tray);
  const gold = fx.seal.gold;
  if (--fx.seal.left <= 0) delete fx.seal;
  return gold;
}

/** 거울 방의 적: 종류·속성·체력 배율은 그대로, 능력치 배분만 나를 닮는다 (평균 1, 한쪽 쏠림은 biasRange 안) */
export function mirrorEnemy(enemy: EnemyDef, mine: Partial<Record<StatId, number>> | undefined): EnemyDef {
  const avg = mine ? STAT_IDS.reduce((a, s) => a + (mine[s] ?? 0), 0) / STAT_IDS.length : 0;
  if (!mine || avg <= 0) return enemy;
  const [lo, hi] = BALANCE.provisional.tiles.mirror.biasRange;
  return { ...enemy, statBias: Object.fromEntries(STAT_IDS.map((s) => [s, Math.min(hi, Math.max(lo, (mine[s] ?? 0) / avg))])) };
}

/** 이어하기 검사: 남은 효과가 숫자 모양인가 (없으면 통과) */
export function validRoomFx(v: unknown): boolean {
  if (v === undefined) return true;
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false;
  const o = v as Record<string, unknown>;
  const num = (x: unknown): boolean => x === undefined || (typeof x === 'number' && Number.isFinite(x) && x >= 0);
  if (![o.power, o.gear, o.skip, o.blocks].every(num)) return false;
  if (o.seal === undefined) return true;
  const s = o.seal as Record<string, unknown> | null;
  return typeof s === 'object' && s !== null && [s.left, s.tray, s.gold].every((x) => typeof x === 'number' && num(x));
}
