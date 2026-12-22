// 뽑기 특성 16개(티어 4개)와 가라퐁 구슬 색 (GDD 5-3·5-6, 사용자 2026-12-22)
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { GACHA_BALL_TILE_GROUPS } from '../src/data/shop';
import { ENEMIES } from '../src/data/enemies';
import { createCombat, drainCombatEvents, playCombatBot, step, type CombatParams, type CombatState } from '../src/engine/combat';
import { hasOwnBlock } from '../src/engine/combat/combat';
import { compileUnique } from '../src/engine/combat/legendUnique';
import { buildCombatParams, newBuild } from '../src/engine/absorb';
import { applyEvolutionToParams, newEvolution } from '../src/engine/evolution';
import { applyDetachedTraits } from '../src/engine/evolution/evolution';
import { FORM_TABLE } from '../src/data/evolution';
import { getGearLegend } from '../src/data/gear';
import { getFaction } from '../src/data/factions';
import { DETACH_TIERS, DETACH_TRAITS, detachEffectText, getDetachTrait, rollDetachTrait, traitTierOdds } from '../src/engine/traitShop';
import { newSaveData } from '../src/game';
import { gachaBall, gachaBallOf, gachaOdds } from '../src/gachaDraw';
import { bulkGradeKeys, sellRows } from '../src/sell';
import { buyShopItem, tileDrawGroup, traitDrawPool } from '../src/shop';
import { garaponSheet } from '../src/ui/gachaFx';

const H = getFaction('hollow');
const N = BALANCE.provisional.traitShop;
const normal = ENEMIES.find((e) => e.class === 'normal' && !e.testOnly)!;
const elite = ENEMIES.find((e) => e.class === 'elite' && !e.testOnly)!;
/** 특성만 다른 전투: 적은 가만히 오래 버틴다 */
const fight = (ids: string[], extra: Partial<CombatParams> = {}, o: { enemy?: typeof normal; seed?: number; hp?: number } = {}): CombatState => {
  const params: Partial<CombatParams> = { critChance: 0, blockCritChance: 0, blockPlayCrit: 0, enemyCritChance: 0, motion: undefined, startBlocks: 0, ...extra };
  applyDetachedTraits(params, ids);
  return createCombat(o.seed ?? 5, { enemy: { ...(o.enemy ?? normal), hpInAttacks: o.hp ?? 1e6 }, params });
};
/** 바를 같은 블록 n개로 채운다 */
const fill = (s: CombatState, n: number, mark: object = {}): void => {
  s.tray = Array.from({ length: n }, () => ({ uid: s.nextUid++, kind: 'skill' as const, traitId: 'basic-attack', family: 'jo', element: null, ...mark }));
};
/** 진화체 몸의 전투 값 */
const ownParamsOf = (f: { id: string; tier: number }): CombatParams => {
  const e = newEvolution(1);
  e.tierIndex = f.tier - 1; e.formId = f.id; e.formHistory = [f.id];
  const p = buildCombatParams(newBuild(), 'hollow');
  try { applyEvolutionToParams(p, e, 'hollow'); } catch { /* 이 트랙에 없는 몸 */ }
  return createCombat(1, { enemy: normal, params: p }).params;
};
const idOfBasic = (): string => { const s = fight([], { startBlocks: 3 }); return s.tray.find((b) => b.kind === 'skill')!.traitId!; };
const famOfBasic = (): string | null => { const s = fight([], { startBlocks: 3 }); return s.tray.find((b) => b.kind === 'skill')!.family ?? null; };
const BASIC = idOfBasic(); const FAM = famOfBasic();
const put = (s: CombatState, n: number, mark: object = {}): void => { fill(s, n, { traitId: BASIC, family: FAM, ...mark }); };
const use = (s: CombatState): number => {
  drainCombatEvents(s);
  expect(step(s, { type: 'use', cell: 0 })).toEqual([true]);
  const ev = drainCombatEvents(s).map((e) => (e.kind === 'swing' ? e.hit : e)).find((e) => e.kind === 'block');
  return (ev as { damage: number }).damage;
};

describe('특성 16개 · 티어 4개', () => {
  it('티어마다 4개, 옛 4개 id 는 그대로 1티어, 글에 빈 줄 없음', () => {
    expect(DETACH_TIERS.map((t) => DETACH_TRAITS.filter((x) => x.tier === t).length)).toEqual([4, 4, 4, 4]);
    expect(DETACH_TRAITS.slice(0, 4).map((t) => t.id)).toEqual(['sharpen', 'shell', 'tough', 'focus']);
    for (const t of DETACH_TRAITS) expect(detachEffectText(t), t.id).not.toBe('');
    expect(new Set(DETACH_TRAITS.map((t) => t.name)).size).toBe(16);
  });
  it('확률 60/27/11/2, 다 모은 티어의 몫은 남은 티어에 비율대로', () => {
    const all = DETACH_TRAITS.map((t) => t.id);
    expect(traitTierOdds(all)).toEqual({ 1: 0.6, 2: 0.27, 3: 0.11, 4: 0.02 });
    const no1 = traitTierOdds(all.filter((id) => getDetachTrait(id)!.tier !== 1));
    expect(no1[1]).toBeUndefined();
    expect(no1[2]).toBeCloseTo(0.27 / 0.4, 9);
    expect(no1[4]).toBeCloseTo(0.02 / 0.4, 9);
    expect(traitTierOdds([])).toEqual({});
    expect(rollDetachTrait([], () => 0)).toBeNull();
  });
  it('실제 뽑기가 표와 같다 (남은 특성 기준) · 상세 확률 합 100%, 가진 것 0%', () => {
    const s = newSaveData('hollow', 1);
    s.shared.traits = ['sharpen', 'shell', 'tough', 'focus', 'vital'];
    const parts = gachaOdds(s, 'gacha-trait');
    const rows = parts.flatMap((p) => p.rows);
    expect(rows.reduce((a, r) => a + r.p, 0)).toBeCloseTo(1, 9);
    expect(rows.filter((r) => r.name.includes('(보유)')).map((r) => r.p)).toEqual([0, 0, 0, 0, 0]);
    let seed = 11; const rand = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const pool = traitDrawPool(s); const n = 40000; const got: Record<string, number> = {};
    for (let i = 0; i < n; i++) { const id = rollDetachTrait(pool, rand)!; got[id] = (got[id] ?? 0) + 1; }
    for (const t of DETACH_TRAITS) expect(Math.abs((got[t.id] ?? 0) / n - rows.find((r) => r.name.startsWith(`${t.name} ·`))!.p), t.id).toBeLessThan(0.01);
  });
  it('일괄 판매 등급 체크칸은 장비만 — 특성은 등급 색만 있고 같이 골라지지 않는다', () => {
    const s = newSaveData('hollow', 1);
    s.shared.traits = ['brink'];
    const rows = sellRows(s, H);
    expect(rows.find((r) => r.key === 'trait-brink')!.grade).toBe('legendary');
    expect(bulkGradeKeys(rows, new Set(['legendary']))).toEqual([]);
  });
});

describe('전투 효과', () => {
  it('특성이 없으면 전투가 옛 것과 같다 (상태·난수 그대로)', () => {
    const p: Partial<CombatParams> = {};
    applyDetachedTraits(p, []);
    expect(p).toEqual({});
    expect(fight([]).detach).toBeUndefined();
  });
  it('빠른 손·빠른 흐름: 간격 ÷ (1 + 값)', () => {
    const p: Partial<CombatParams> = {};
    applyDetachedTraits(p, ['quickhand', 'quickflow']);
    expect([p.attackSpeedMultiplier, p.blockSpawnMultiplier]).toEqual([1 + N.quickhand!.aspd!, 1 + N.quickflow!.bspd!]);
  });
  it('큰 사냥감 = 강적·보스만 · 선제공격 = 처음 몇 초만', () => {
    const dmg = (ids: string[], enemy = normal, tick = 0): number => { const s = fight(ids, {}, { enemy }); s.tick = tick; put(s, 1); return use(s); };
    expect(dmg(['biggame'], elite) / dmg([], elite)).toBeCloseTo(1 + N.biggame!.strong!, 6);
    expect(dmg(['biggame'])).toBeCloseTo(dmg([]), 9);
    const O = N.opener!.opener!;
    const per = fight([]).params.tickSeconds;
    expect(dmg(['opener']) / dmg([])).toBeCloseTo(1 + O.dealt, 6);
    expect(dmg(['opener'], normal, Math.ceil(O.seconds / per) + 1)).toBeCloseTo(dmg([]), 9);
  });
  it('연쇄 = 3체인만 · 급소 = 치명 피해 배율에 더함', () => {
    const dmg = (ids: string[], n: number, extra: Partial<CombatParams> = {}): number => { const s = fight(ids, extra); put(s, n); return use(s); };
    expect(dmg(['chainup'], 3) / dmg([], 3)).toBeCloseTo(1 + N.chainup!.chain3!, 6);
    expect(dmg(['chainup'], 2)).toBeCloseTo(dmg([], 2), 9);
    const sure = { blockCritChance: 1, blockCritChanceMax: 1 };
    const m = fight([]).params.critMultiplier;
    expect(dmg(['vital'], 1, sure) / dmg([], 1, sure)).toBeCloseTo((m + N.vital!.critDmg!) / m, 6);
  });
  it('첫 일격 = 피해가 있는 첫 블록 한 번만 치명 + 배율', () => {
    const s = fight(['firststrike']); const o = fight([]);
    put(s, 1); put(o, 1);
    const base = use(o);
    expect(use(s) / base).toBeCloseTo(N.firststrike!.first!.mult * s.params.critMultiplier, 6);
    expect([s.crits, s.detach!.procs.first]).toEqual([1, 1]);
    put(s, 1);
    expect(use(s)).toBeCloseTo(base, 6);
  });
  it('버티기 = 체력이 문턱 이하일 때만 덜 받는다 · 잔걸음 = 폭주·장비 회피와 더한다', () => {
    const L = N.holdout!.lowTaken!;
    const taken = (ids: string[], hp: number): number => {
      const s = fight(ids, { playerMaxHp: 1e6 }); s.player.hp = s.player.maxHp * hp;
      const before = s.player.hp; for (let i = 0; i < 400 && s.player.hp === before; i++) step(s);
      return before - s.player.hp;
    };
    expect(taken(['holdout'], L.below - 0.01) / taken([], L.below - 0.01)).toBeCloseTo(1 - L.cut, 6);
    expect(taken(['holdout'], 0.9)).toBeCloseTo(taken([], 0.9), 9);
    const evades = (ids: string[], evadeChance: number): number => {
      const s = fight(ids, { evadeChance, playerMaxHp: 1e9, timeLimitSeconds: 1e6 }); for (let i = 0; i < 60000; i++) { step(s); s.events.length = 0; }
      return s.evades ?? 0;
    };
    const a = evades([], 0.1); const b = evades(['sidestep'], 0.1);
    expect(b / a).toBeCloseTo((0.1 + N.sidestep!.evade!) / 0.1, 0);
  });
  it('벼랑 끝 = 문턱 이하가 된 첫 순간 바가 가득, 전투당 1번 · 봉인 중엔 기다린다', () => {
    const s = fight(['brink']); const cap = s.params.trayCapacity;
    s.tray = []; step(s); expect(s.tray.length).toBeLessThan(cap);
    s.player.hp = s.player.maxHp * N.brink!.brink!.below; s.sealTicks = 3;
    step(s); expect(s.tray.length).toBeLessThan(cap);
    for (let i = 0; i < 4; i++) step(s);
    expect(s.tray.length).toBe(cap);
    s.tray = []; step(s); expect(s.tray.length).toBeLessThan(cap);
    expect(s.detach!.procs.brink).toBe(1);
  });
});

describe('끝없는 흐름 — 끝없이 돌지 않는다', () => {
  const every = N.endless!.flow!.every;
  /** 생성 타이머를 끈 바: 특성이 준 블록만 남는다 */
  const still = (ids: string[]): CombatState => fight(ids, { blockSpawnSeconds: 1e9 });
  /** 고유 블록을 가진 몸 */
  const form = FORM_TABLE.find((f) => f.tier === 4 && !f.retired && hasOwnBlock(ownParamsOf(f)))!;
  const ownBody = (ids: string[], extra: Partial<CombatParams>): CombatState => fight(ids, { ...ownParamsOf(form), trayCapacity: 9, blockSpawnSeconds: 1e9, enemyPassive: true, enemyImmortal: true, ...extra });
  const press = (s: CombatState): void => { step(s, { type: 'use', cell: 0 }); s.events.length = 0; };
  it('블록 every개마다 1개, 체인은 쓴 개수만큼 센다', () => {
    const s = still(['endless']); s.spawnTimer = 1e9;
    let used = 0;
    while (used < every) { const n = Math.min(3, every - used); put(s, n); press(s); used += n; if (used < every) expect(s.tray.length).toBe(0); }
    expect(s.tray.map((b) => b.flow)).toEqual([true]);
    expect(s.detach!.procs.flow).toBe(1);
  });
  it('만든 블록은 세지 않는다: 만든 블록만 계속 눌러도 더 생기지 않고 바가 빈다', () => {
    const s = still(['endless']); s.spawnTimer = 1e9;
    put(s, 8, {}); let made = 0;
    for (let i = 0; i < 200 && s.tray.length > 0; i++) press(s);
    made = s.detach!.procs.flow;
    expect(s.tray.length).toBe(0);
    expect(made).toBe(Math.floor(8 / every));
    put(s, 8, { flow: true });
    const at = s.detach!.used;
    for (let i = 0; i < 50 && s.tray.length > 0; i++) press(s);
    expect([s.tray.length, s.detach!.used, s.detach!.procs.flow]).toEqual([0, at, made]);
  });
  it('다른 효과가 블록을 돌려줘도(쓸 때마다 50%로 1개) 멈춘다', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = still(['endless']); s.spawnTimer = 1e9; put(s, 8);
      let r = seed * 7919; const rand = () => (r = (r * 48271) % 2147483647) / 2147483647;
      let presses = 0;
      while (s.tray.length > 0 && presses < 2000) {
        const before = s.tray.length; press(s); presses++;
        const gone = Math.max(1, before - s.tray.length);
        for (let k = 0; k < gone; k++) if (rand() < 0.5 && s.tray.length < s.params.trayCapacity) s.tray.push({ uid: s.nextUid++, kind: 'skill', traitId: BASIC, family: FAM, element: null });
      }
      expect(presses).toBeLessThan(2000);
    }
  });
  it('실제 전설(향전의 발톱 · 견성겸 · 은백풍화사)과 겹쳐도 멈춘다: 블록은 발톱의 2초 1번 몫 안에서만 생긴다', () => {
    const fx = ['lg-sonido-claws', 'lg-kenseikan', 'lg-ginpaku'].flatMap((id) => [...getGearLegend(id)!.unique]);
    const s = ownBody(['endless'], { critChance: 1, critChanceMax: 1, blockCritChance: 1, blockCritChanceMax: 1, unique: compileUnique(fx, { factionId: 'hollow', risk: 0 }) });
    expect(hasOwnBlock(s.params)).toBe(true);
    s.spawnTimer = 1e9; put(s, 6);
    const seconds = 60; let used = 0;
    for (let i = 0; i < seconds / s.params.tickSeconds; i++) {
      const n = s.tray.length;
      step(s, n ? { type: 'use', cell: 0 } : undefined); s.events.length = 0;
      used += Math.max(0, n - s.tray.length);
    }
    const claws = s.ufx!.procs.spawn;
    expect(claws).toBeGreaterThan(5);
    expect(claws).toBeLessThanOrEqual(seconds / 2 + 1);
    expect(s.detach!.procs.flow).toBeGreaterThan(0);
    expect(s.detach!.procs.flow).toBeLessThanOrEqual(Math.floor((6 + claws) / every));
    expect(used).toBeLessThanOrEqual(6 + claws + s.detach!.procs.flow);
  });
  it('한 번 누를 때 만드는 수는 쓴 수 ÷ every 를 넘지 않는다 · 봇 전투가 끝난다', () => {
    const s = fight(['endless'], {}, { hp: 60 });
    const end = playCombatBot(s);
    expect(end.status).not.toBe('playing');
    expect(end.detach!.procs.flow).toBeLessThanOrEqual(Math.floor(end.skillsUsed.length / every) + 1);
  });
});

describe('가라퐁 구슬 = 뽑은 것 중 가장 높은 티어', () => {
  const buy = (r: object) => ({ id: 'x', ...r });
  it('특성 티어 · 각인석 등급 · 타일 묶음 · 못 정하면 빨강', () => {
    expect(DETACH_TRAITS.map((t) => gachaBallOf(buy({ trait: t.id }), 'hollow'))).toEqual(DETACH_TRAITS.map((t) => t.tier));
    for (const f of ['hollow', 'shinigami']) for (const [g, b] of Object.entries(GACHA_BALL_TILE_GROUPS)) for (const id of tileDrawGroup(g, f)) expect(gachaBallOf(buy({ tile: id }), f), `${f} ${id}`).toBe(b);
    expect(Object.keys(GACHA_BALL_TILE_GROUPS).sort()).toEqual(Object.keys(BALANCE.provisional.tileDraw.weights).sort());
    expect(gachaBallOf(buy({}), 'hollow')).toBeNull();
    expect(gachaBallOf({ id: 'gacha-pet-trait' } as never, 'hollow')).toBe(1); // 펫 공통 특성 = 티어 없음 → 흰 구슬
    expect(gachaBall([], 'hollow')).toBeNull();
    expect(gachaBall([buy({ trait: 'sharpen' }), buy({ trait: 'endless' }), buy({ trait: 'vital' })], 'hollow')).toBe(4);
  });
  it('실제 각인석 뽑기 결과에서도 구슬이 정해진다', () => {
    const s = newSaveData('hollow', 1); s.shared.tradeCoins = 1e9; s.evolution.tierIndex = 5;
    const r = buyShopItem(s, H, 'gacha-engrave', 1, () => 0.9999);
    if (r.ok) expect(gachaBallOf(r, 'hollow')).toBe(4);
    else expect(r.reason).toBeTruthy();
  });
  it('구슬 시트 5장이 있고 크기·길이·기준점이 같다', () => {
    const read = (n: string) => JSON.parse(readFileSync(`public/fx/${n}.json`, 'utf8')) as { image: string; frame: number[]; frames: number; pivot: number[]; durations: number[] };
    const red = read(garaponSheet(null));
    for (const b of [1, 2, 3, 4] as const) {
      const s = read(garaponSheet(b));
      expect(existsSync(`public/fx/${s.image}`)).toBe(true);
      expect([s.frame, s.frames, s.pivot, s.durations]).toEqual([red.frame, red.frames, red.pivot, red.durations]);
    }
  });
});
