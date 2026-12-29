// 전설 고유 효과 17개 · 칭호 효과 (GDD 9-1·11-3 v6.658): 효과마다 켜짐·꺼짐, 되풀이·재발동·한 번만 규칙
import { describe, expect, it } from 'vitest';
import { useImmediateHits } from './helpers/hitDelay';
import { BALANCE } from '../src/config/balance';
import { getEnemy } from '../src/data/enemies';
import { GEAR_LEGENDS, getGearLegend } from '../src/data/gear';
import type { EnemyDef } from '../src/data/schema';
import { TITLES } from '../src/data/titles';
import { parseUniqueFx, type UniqueFx } from '../src/data/uniqueFx';
import { changeRisk, type RiskState } from '../src/engine/absorb/risk';
import { applyInput, BASIC_SKILL_ID, createCombat, defaultCombatParams, drainCombatEvents, step, type Block, type CombatEvent, type CombatParams, type CombatState } from '../src/engine/combat';
import { hasOwnBlock, spawnTableOf } from '../src/engine/combat/combat';
import { playerHitMultiplier } from '../src/engine/combat/core/damage';
import { compileUnique, uniqueContext, uniqueDealtMult, uniqueHurtNow, uniqueInvulnerable, uniqueNextNow, uniquePowerNow, uniqueRiskMult } from '../src/engine/combat/legendUnique';
import { playCombatBot } from '../src/engine/combat/bot';
import { statusMarksOf } from '../src/engine/combat/statusMarks';
import { combatPower } from '../src/engine/combatPower';
import { applyEvolutionToParams, newEvolution } from '../src/engine/evolution';
import { FORM_TABLE } from '../src/data/evolution';
import { applyGearToParams, carryOfItems, carryStatBonus } from '../src/engine/gear';
import { buildCombatParams, newBuild } from '../src/engine/absorb';
import { getFaction } from '../src/data/factions';
import { uniqueFxLines } from '../src/ui/uniqueText';

useImmediateHits();
const H = getFaction('hollow');
const STILL: Partial<CombatParams> = { critChance: 0, blockCritChance: 0, enemyCritChance: 0, enemyDamageVariance: 0, voidChance: 0, enemyPassive: true, enemyImmortal: true, motion: undefined, trayCapacity: 0 };
const foe = (race = 'hollow', more: Partial<EnemyDef> = {}): EnemyDef => ({ ...getEnemy('test-a'), race, ...more });
const fxOf = (id: string): readonly UniqueFx[] => getGearLegend(id)!.unique;
const uq = (fx: readonly UniqueFx[], risk = 80) => compileUnique(fx, { factionId: 'hollow', risk });
const mk = (fx: readonly UniqueFx[], p: Partial<CombatParams> = {}, enemy = foe(), risk = 80): CombatState => {
  const u = uq(fx, risk);
  return createCombat(7, { enemy, params: { ...STILL, ...(u ? { unique: u } : {}), ...p } });
};
const tick = (s: CombatState, n = 1): CombatEvent[] => {
  const out: CombatEvent[] = [];
  for (let i = 0; i < n && s.status === 'playing'; i++) { step(s); out.push(...drainCombatEvents(s)); }
  return out;
};
let uid = 91000;
const use = (s: CombatState, chain = 1): number => {
  const at = s.tray.length;
  for (let i = 0; i < chain; i++) s.tray.push({ uid: uid++, kind: 'skill', traitId: BASIC_SKILL_ID, family: 'family-a' } as Block);
  applyInput(s, { type: 'use', cell: at });
  return drainCombatEvents(s).filter((e): e is Extract<CombatEvent, { kind: 'block' }> => e.kind === 'block').reduce((a, e) => a + e.damage, 0);
};
/** 같은 상황에서 효과 있음 ÷ 없음 */
const ratio = (fx: readonly UniqueFx[], enemy = foe(), set: (s: CombatState) => void = () => {}, risk = 80, p: Partial<CombatParams> = {}): number => {
  const a = mk(fx, p, enemy, risk), b = mk([], p, enemy, risk);
  set(a); set(b);
  return use(a) / use(b);
};
const hurtBy = (s: CombatState, ticks = 4000): number => {
  const hp0 = s.player.hp;
  for (let i = 0; i < ticks && s.player.hp === hp0 && s.status === 'playing'; i++) step(s);
  return hp0 - s.player.hp;
};
const AWAKE: Partial<CombatParams> = { enemyPassive: false, evadeChance: 0 };

describe('데이터', () => {
  it('전설 17개 모두 고유 효과가 있고 설명 글이 있다 · 모르는 종류·종족은 오류', () => {
    expect(GEAR_LEGENDS).toHaveLength(17);
    for (const l of GEAR_LEGENDS) {
      expect(l.unique.length, l.id).toBeGreaterThan(0);
      for (const t of uniqueFxLines(l.unique, H)) expect(t, l.id).not.toMatch(/undefined|NaN/);
    }
    expect(() => parseUniqueFx([{ kind: 'nope' }], 'x')).toThrow();
    expect(() => parseUniqueFx([{ kind: 'raceDealt', race: 'dragon', pct: 1 }], 'x')).toThrow();
  });
  it('효과 없는 전투는 예전과 같다 (상태 칸 없음)', () => {
    const s = mk([]);
    expect(s.ufx).toBeUndefined();
    expect(uniqueDealtMult(s, true)).toBe(1);
  });
  it('능력치 효과는 장비 % 합에 (왕건 방어 +25% · 영왕의 신체 모두 +5%), 같은 전설 둘은 고유 효과 한 번', () => {
    const base = { hp: 100, atk: 100, int: 100, def: 100, spr: 100, aspd: 100, bspd: 100 };
    const of = (...ids: string[]) => carryStatBonus(carryOfItems(ids.map((legend) => ({ stats: {}, plus: 0, legend }))), base);
    expect(of('lg-ouken')).toEqual({ def: 25 });
    expect(of('lg-soul-king-body')).toEqual({ hp: 5, atk: 5, int: 5, def: 5, spr: 5, aspd: 5, bspd: 5 });
    expect(of('lg-super-armband', 'lg-super-armband')).toEqual({ atk: 25 });
    expect(of('lg-vandenreich-cloak')).toEqual({ spr: 20 });
    expect(of('lg-odd-dogi')).toEqual({ hp: 25 });
    expect(of('lg-kenseikan')).toEqual({ spr: 15 });
    expect(of('lg-ginpaku')).toEqual({ int: 15 });
    expect(of('lg-gikongan')).toEqual({ hp: 15 });
    expect(of('lg-hair-bells')).toEqual({ atk: 10 });
  });
});

describe('방어구 고유 효과', () => {
  it('왕건: 적 강공격 피해만 −50%, 보통 공격은 그대로', () => {
    const heavyFoe = () => ({ ...getEnemy('normal-heavy-seal'), race: 'hollow' });
    const hits = (fx: readonly UniqueFx[]) => {
      const s = mk(fx, { ...AWAKE, playerMaxHp: 1e6 }, heavyFoe());
      const got = { heavy: 0, basic: 0 };
      for (let i = 0; i < 6000 && !(got.heavy && got.basic); i++) for (const e of tick(s)) {
        if (e.kind === 'heavy-hit' && !got.heavy) got.heavy = e.damage;
        if (e.kind === 'enemy-attack' && !got.basic) got.basic = e.damage;
      }
      return got;
    };
    const a = hits(fxOf('lg-ouken')), b = hits([]);
    expect(b.heavy).toBeGreaterThan(0);
    expect(a.heavy / b.heavy).toBeCloseTo(0.5, 1);
    if (b.basic) expect(a.basic).toBe(b.basic);
  });
  it('대장 하오리: 호로에게 받는 피해 −25%·추가 데미지 5% — 다른 종족이면 없음', () => {
    const fx = fxOf('lg-captain-haori');
    const t = (race: string, f: readonly UniqueFx[]) => hurtBy(mk(f, { ...AWAKE, playerMaxHp: 1e5 }, foe(race)));
    expect(t('hollow', fx) / t('hollow', [])).toBeCloseTo(0.75, 1);
    expect(t('quincy', fx)).toBe(t('quincy', []));
    const extra = (race: string) => { const s = mk(fx, {}, foe(race)); const at = s.tray.length; s.tray.push({ uid: uid++, kind: 'skill', traitId: BASIC_SKILL_ID, family: 'family-a' } as Block); applyInput(s, { type: 'use', cell: at }); tick(s, 40); return { hp: s.enemy.maxHp - s.enemy.hp }; };
    expect(extra('hollow').hp).toBeGreaterThan(extra('human').hp);
  });
  it('영압차단 외투: 리스크 오름 −40% (내림은 그대로) · 30 이하면 피해 +15%', () => {
    const fx = fxOf('lg-reiatsu-cloak');
    const rs = (f?: UniqueFx[]): RiskState => ({ lap: 1, pos: 0, risk: 10, riskPeak: 10, breakthrough: null, events: [], ...(f ? { gear: { fx: f } } : {}) });
    const a = rs([...fx]), b = rs();
    changeRisk(a, 10, 'absorb'); changeRisk(b, 10, 'absorb');
    expect([a.risk, b.risk]).toEqual([16, 20]);
    changeRisk(a, -5, 'rest');
    expect(a.risk).toBe(11);
    expect(uniqueRiskMult(uq(fx))).toBeCloseTo(0.6);
    expect(ratio(fx, foe(), undefined, 30)).toBeCloseTo(1.15, 1);
    expect(ratio(fx, foe(), undefined, 31)).toBe(1);
  });
  it('에스파다 백의: 사신에게 받는 피해 −40%', () => {
    const fx = fxOf('lg-espada-robe');
    const t = (race: string, f: readonly UniqueFx[]) => hurtBy(mk(f, { ...AWAKE, playerMaxHp: 1e5 }, foe(race)));
    expect(t('shinigami', fx) / t('shinigami', [])).toBeCloseTo(0.6, 1);
    expect(t('hollow', fx)).toBe(t('hollow', []));
  });
  it('반덴라이히 망토: 3체인을 쓰면 다음 블록만 +40%, 2체인은 안 켜짐', () => {
    const fx = fxOf('lg-vandenreich-cloak');
    const s = mk(fx), b = mk([]);
    use(s, 2); use(b, 2);
    expect(uniqueNextNow(s)).toBe(0);
    use(s, 3); use(b, 3);
    expect(uniqueNextNow(s)).toBeCloseTo(0.4);
    expect(statusMarksOf(s).some((m) => m.kind === 'uniqueNext' && m.value === '+40')).toBe(true);
    expect(use(s) / use(b)).toBeCloseTo(1.4, 1);
    expect(use(s)).toBe(use(b));
  });
  describe('은밀기동 각반: 회피 시 1.5초간 힘 + (v6.700)', () => {
    const fx = fxOf('lg-onmitsu-gaiters');
    const ep = fx.find((f): f is Extract<UniqueFx, { kind: 'evadePower' }> => f.kind === 'evadePower')!;
    const secs = (s: CombatState, sec: number) => Math.round(sec / s.params.tickSeconds);
    const evade = (s: CombatState) => { s.evades = (s.evades ?? 0) + 1; tick(s); };
    const basicMult = (s: CombatState) => playerHitMultiplier(s, [], 'physical').mult;

    it('회피율 +10%p (장비 회피 상한 밖) · 문구', () => {
      const p: Partial<CombatParams> = { evadeChance: 0 };
      applyGearToParams(p, carryOfItems([{ stats: { dodge: 0.5 }, plus: 0, legend: 'lg-onmitsu-gaiters' }]));
      expect(p.evadeChance).toBeCloseTo(BALANCE.provisional.gear.dodgeCap + 0.1);
      expect(ep.seconds).toBe(1.5);
      expect(uniqueFxLines(fx, H)).toContain(`회피 시 1.5초간 힘 +${ep.pct}%`);
    });
    it('실제로 회피하면 켜지고 일반 공격 피해가 힘만큼 오른다 · 상태 표시', () => {
      const s = mk(fx, { ...AWAKE, evadeChance: 1, playerMaxHp: 1e5 });
      expect(uniquePowerNow(s)).toBe(0);
      const before = basicMult(s);
      for (let i = 0; i < 4000 && !(s.evades ?? 0); i++) tick(s);
      tick(s);
      expect(uniquePowerNow(s)).toBeCloseTo(ep.pct / 100);
      expect(basicMult(s) / before).toBeCloseTo(1 + ep.pct / 100);
      expect(statusMarksOf(s).some((m) => m.kind === 'uniquePower' && m.value === `+${ep.pct}`)).toBe(true);
    });
    it('일반 공격 사건의 피해도 그만큼 크다', () => {
      const hit = (on: boolean) => {
        const s = mk(fx);
        s.player.attackTimer = 2;
        if (on) evade(s); else tick(s);
        const e = tick(s, 3).find((x) => x.kind === 'player-attack') as { damage: number } | undefined;
        return e!.damage;
      };
      expect(hit(true) / hit(false)).toBeCloseTo(1 + ep.pct / 100);
    });
    it('1.5초 뒤 꺼진다', () => {
      const s = mk(fx);
      evade(s);
      tick(s, secs(s, 1.5) - 1);
      expect(uniquePowerNow(s)).toBeGreaterThan(0);
      tick(s);
      expect(uniquePowerNow(s)).toBe(0);
      expect(statusMarksOf(s).some((m) => m.kind === 'uniquePower')).toBe(false);
    });
    it('지속 중 다시 회피하면 1.5초로 새로 셈 · 안 겹침', () => {
      const s = mk(fx);
      evade(s);
      tick(s, secs(s, 1));
      evade(s);
      expect(uniquePowerNow(s)).toBeCloseTo(ep.pct / 100);
      tick(s, secs(s, 1.5) - 1);
      expect(uniquePowerNow(s)).toBeCloseTo(ep.pct / 100);
      tick(s);
      expect(uniquePowerNow(s)).toBe(0);
    });
    it('블록 피해에는 영향 없음', () => {
      const s = mk(fx), b = mk([]);
      evade(s); evade(b);
      expect(uniquePowerNow(s)).toBeGreaterThan(0);
      expect(uniqueNextNow(s)).toBe(0);
      expect(use(s)).toBe(use(b));
    });
  });
  it('어딘가 이상한 도복: 맞을 때마다 +3%, 10번까지', () => {
    const fx = fxOf('lg-odd-dogi');
    const s = mk(fx, { ...AWAKE, playerMaxHp: 1e7 });
    expect(uniqueHurtNow(s)).toBe(0);
    hurtBy(s);
    expect(uniqueHurtNow(s)).toBeCloseTo(0.03);
    for (let i = 0; i < 40; i++) hurtBy(s);
    expect(uniqueHurtNow(s)).toBeCloseTo(0.3);
  });
});

describe('향전의 발톱 · 견성겸 (고유 블록)', () => {
  const form = FORM_TABLE.find((f) => {
    if (f.tier < 3 || f.retired) return false;
    const e = newEvolution(1);
    e.tierIndex = f.tier - 1; e.formId = f.id; e.formHistory = [f.id];
    const p = buildCombatParams(newBuild(), 'hollow');
    try { applyEvolutionToParams(p, e, 'hollow'); } catch { return false; }
    return hasOwnBlock(createCombat(1, { enemy: foe(), params: p }).params);
  })!;
  const body = (): Partial<CombatParams> => {
    const e = newEvolution(1);
    e.tierIndex = form.tier - 1; e.formId = form.id; e.formHistory = [form.id];
    const p = buildCombatParams(newBuild(), 'hollow');
    applyEvolutionToParams(p, e, 'hollow');
    return p;
  };
  it('발톱: 치명이 터지면 고유 블록 1개, 4초에 1번 — 치명이 늘 터져도 무한히 돌지 않는다', () => {
    expect(form).toBeTruthy();
    const run = (crit: number) => {
      const s = createCombat(3, { enemy: foe(), params: { ...body(), ...STILL, trayCapacity: 9, critChance: crit, critChanceMax: 1, blockCritChance: crit, blockCritChanceMax: 1, unique: uq(fxOf('lg-sonido-claws')) } });
      const n = Math.round(20 / s.params.tickSeconds);
      for (let i = 0; i < n; i++) { step(s); s.tray.length = Math.min(s.tray.length, 2); }
      return s.ufx!.procs.spawn;
    };
    expect(run(0)).toBe(0);
    const n = run(1);
    expect(n).toBeGreaterThanOrEqual(3);
    expect(n).toBeLessThanOrEqual(6);
  });
  it('발톱: 바가 가득이면 안 생기고, 고유 블록이 없는 몸이면 쉰다', () => {
    const s = createCombat(3, { enemy: foe(), params: { ...STILL, trayCapacity: 9, critChance: 1, critChanceMax: 1, unique: uq(fxOf('lg-sonido-claws')) } });
    expect(hasOwnBlock(s.params)).toBe(false);
    tick(s, 600);
    expect(s.ufx!.procs.spawn).toBe(0);
    expect(uniqueFxLines(fxOf('lg-sonido-claws'), H, false).join()).toContain('고유 블록이 생기면 작동');
  });
  it('견성겸: 고유 아닌 블록 몫 −35% 가 고유 블록으로, 합 1·폭주 몫 그대로 / 고유 블록 없으면 그대로', () => {
    const p0 = createCombat(1, { enemy: foe(), params: { ...body(), voidChance: 0.1 } }).params;
    const a = spawnTableOf(p0).entries, b = spawnTableOf({ ...p0, unique: uq(fxOf('lg-kenseikan')) }).entries;
    const sum = (l: typeof a) => l.reduce((x, e) => x + e.chance, 0);
    expect(sum(b)).toBeCloseTo(sum(a), 6);
    expect(b.find((e) => e.kind === 'void')?.chance).toBe(a.find((e) => e.kind === 'void')?.chance);
    expect(b.filter((e, i) => e.kind === 'skill' && Math.abs(e.chance - a[i]!.chance * 0.65) < 1e-9).length).toBeGreaterThan(0);
    expect(b.some((e, i) => e.chance > a[i]!.chance)).toBe(true);
    const q = createCombat(1, { enemy: foe(), params: {} }).params;
    expect(spawnTableOf({ ...q, unique: uq(fxOf('lg-kenseikan')) })).toEqual(spawnTableOf(q));
  });
});

describe('장신구 고유 효과', () => {
  it('은백풍화사: 확률로 한 번 더 — 다시 나간 블록은 또 발동하지 않는다', () => {
    const s = mk([{ kind: 'blockRepeat', pct: 100 }]);
    const b = mk([]);
    s.tray.push({ uid: uid++, kind: 'skill', traitId: BASIC_SKILL_ID, family: 'family-a' } as Block);
    applyInput(s, { type: 'use', cell: 0 });
    const evs = [...drainCombatEvents(s), ...tick(s, 200)].filter((e) => e.kind === 'block');
    const one = use(b);
    expect(evs).toHaveLength(2);
    expect(evs.map((e) => (e as { damage: number }).damage)).toEqual([one, one]);
    expect(s.ufx!.procs.repeat).toBe(1);
    const real = mk(fxOf('lg-ginpaku'));
    for (let i = 0; i < 600; i++) { use(real); tick(real); }
    expect(real.ufx!.procs.repeat / 600).toBeGreaterThan(0.1);
    expect(real.ufx!.procs.repeat / 600).toBeLessThan(0.2);
  });
  it('의혼환: 쓰러질 공격을 한 번만 버티고 3초 무적 · 탑·번호 쟁탈전에서는 꺼짐', () => {
    const die = (off?: 'tower' | 'rank') => {
      const params: Partial<CombatParams> = { ...STILL, ...AWAKE, unique: uq(fxOf('lg-gikongan')) };
      if (off) uniqueContext(params, off);
      const s = createCombat(7, { enemy: foe(), params });
      s.player.hp = 0.01;
      let at = -1, moved = -1;
      for (let i = 0; i < 20000 && s.status === 'playing'; i++) {
        step(s);
        if (at < 0 && s.ufx?.survived) { at = s.tick; expect(s.player.hp).toBe(1); expect(uniqueInvulnerable(s)).toBe(true); expect(statusMarksOf(s).some((m) => m.kind === 'uniqueGuard')).toBe(true); }
      }
      moved = s.tick;
      return { s, at, gone: moved };
    };
    const r = die();
    expect(r.at).toBeGreaterThan(0);
    expect(r.s.status).toBe('lost');
    expect(r.s.ufx!.procs.survive).toBe(1);
    expect((r.gone - r.at) * r.s.params.tickSeconds).toBeGreaterThanOrEqual(3);
    for (const w of ['tower', 'rank'] as const) expect(die(w).at).toBe(-1);
  });
  it('메달리온: 주는 피해만 불리 ×0.95 · 유리 ×1.35', () => {
    const fx = fxOf('lg-medallion');
    const dealt = (playerElements: string[], f: readonly UniqueFx[]) => {
      const s = mk(f, { playerElements }, foe('hollow', { element: 'fire' }));
      for (let i = 0; i < 5000; i++) { const e = tick(s).find((x) => x.kind === 'player-attack'); if (e) return { d: (e as { damage: number }).damage, p: s.params }; }
      throw new Error('평타 없음');
    };
    const rs = ['water', 'fire', 'earth', 'thunder'].map((el) => { const a = dealt([el], fx), b = dealt([el], []); return a.d / b.d; });
    const P = BALANCE.provisional.combat as unknown as { strongMultiplier?: number };
    expect(P).toBeTruthy();
    expect(Math.max(...rs)).toBeGreaterThan(1.08);
    expect(rs.some((x) => x === 1)).toBe(true);
    expect(rs.every((x) => x >= 1)).toBe(true);
  });
  it('사신대행증·침영약: 그 종족에게만 피해 +40% · 해방 +3초 · 폭주 확률 2배', () => {
    const near = (id: string, race: string) => ratio(fxOf(id), foe(race));
    expect(near('lg-substitute-badge', 'human')).toBeCloseTo(1.4, 1);
    expect(near('lg-substitute-badge', 'hollow')).toBe(1);
    expect(near('lg-chinei-yaku', 'quincy')).toBeCloseTo(1.4, 1);
    expect(near('lg-chinei-yaku', 'human')).toBe(1);
    const lib = (fx: readonly UniqueFx[]) => { const s = mk(fx, { liberationStartGauge: BALANCE.provisional.liberation.gaugeMax }); applyInput(s, { type: 'liberate' }); return s.liberation.ticksLeft * s.params.tickSeconds; };
    expect(lib([])).toBeGreaterThan(0);
    expect(lib(fxOf('lg-substitute-badge')) - lib([])).toBeCloseTo(3, 1);
    const v = (fx: readonly UniqueFx[]) => spawnTableOf(mk(fx, { voidChance: 0.05, voidChanceMax: 1 }).params).entries.find((e) => e.kind === 'void')!.chance;
    expect(v(fxOf('lg-chinei-yaku')) / v([])).toBeCloseTo(2, 1);
  });
  it('머리 방울: 체력이 낮을수록 최대 +30%', () => {
    const fx = fxOf('lg-hair-bells');
    expect(ratio(fx)).toBe(1);
    expect(ratio(fx, foe(), (s) => { s.player.hp = s.player.maxHp / 2; })).toBeCloseTo(1.15, 1);
  });
});

describe('칭호 효과 · 전투력', () => {
  it('효과 있는 칭호: 히든 3 · 에픽(태그) · 전부 글이 나온다, 일반·스토리·탑은 없음', () => {
    const withFx = TITLES.filter((t) => t.effects?.length);
    expect(withFx.map((t) => t.kind).every((k) => k === 'hidden-rank' || k === 'tag')).toBe(true);
    expect(TITLES.filter((t) => t.kind === 'hidden-rank' || t.kind === 'tag').every((t) => t.effects?.length)).toBe(true);
    for (const t of withFx) for (const l of uniqueFxLines(t.effects!, H)) expect(l).not.toMatch(/undefined|NaN/);
  });
  it.each(TITLES.filter((t) => t.effects?.length).map((t) => [t.id, t.effects!] as const))('%s 효과는 실으면 전투력이 오르고 떼면 그대로', (_id, effects) => {
    const base: Partial<CombatParams> = { ...buildCombatParams(newBuild(), 'hollow') };
    applyEvolutionToParams(base, newEvolution(1), 'hollow');
    const on = structuredClone(base);
    const c = carryOfItems([]);
    for (const f of effects) if (f.kind === 'statAll') c.pct = Object.fromEntries(Object.keys(base.playerStats!).map((k) => [k, f.pct / 100])); else (c.fx ??= []).push(f);
    applyGearToParams(on, c);
    expect(combatPower(on)).toBeGreaterThan(combatPower(base));
  });
  it('전설 17개 모두 전투력에 반영된다 — 침영약만 내려간다(폭주 블록 2배 = 봇 승률 −4%p, C.968)', () => {
    for (const l of GEAR_LEGENDS) {
      const base: Partial<CombatParams> = { ...buildCombatParams(newBuild(), 'hollow') };
      const e = newEvolution(1);
      for (const k of Object.keys(e.ev) as (keyof typeof e.ev)[]) e.ev[k] = 60;
      applyEvolutionToParams(base, e, 'hollow');
      const on = structuredClone(base);
      applyGearToParams(on, carryOfItems([{ stats: {}, plus: 0, legend: l.id }]));
      if (l.id === 'lg-chinei-yaku') expect(combatPower(on)).toBeLessThan(combatPower(base));
      else expect(combatPower(on), l.id).toBeGreaterThan(combatPower(base));
    }
  });
  it('회피 = 덜 맞는 기대값, 원천과 상관없이 한 번만 · 지금 리스크가 바뀌어도 전투력은 그대로 (C.968)', () => {
    const p = defaultCombatParams();
    const base = combatPower(p);
    expect(combatPower({ ...p, evadeChance: 0.1 })).toBe(combatPower({ ...p, damageTakenMultiplier: 0.9 }));
    expect(combatPower({ ...p, evadeChance: 0.1 })).toBeGreaterThan(base);
    const gaiters = [{ kind: 'dodge', pct: 10 }] as UniqueFx[];
    const on: Partial<CombatParams> = { ...p };
    applyGearToParams(on, { ...carryOfItems([]), fx: gaiters });
    expect(combatPower(on)).toBe(combatPower({ ...p, evadeChance: 0.1 })); // 두 번 세지 않는다
    const cloak = (risk: number) => { const q: Partial<CombatParams> = { ...p }; applyGearToParams(q, { ...carryOfItems([]), fx: [{ kind: 'riskLow', at: 30, pct: 15 }] as UniqueFx[], risk }); return combatPower(q); };
    expect(cloak(0)).toBe(cloak(80));
    expect(cloak(80)).toBeGreaterThan(base);
  });
  it('메인 블록 등장 %: 끼운 블록이 있으면 오르고, 메인 몫 상한을 넘은 몫은 그대로 · 0칸이면 그대로 (GDD 7-6)', () => {
    const sk = (id: string): CombatParams['skills'][number] => ({ id, element: 'fire', category: 'mixed', role: 'attack', family: id, powerInAttacks: 2, chainBonus: null, powerMultiplier: 1 });
    const p = { ...defaultCombatParams(), skills: [{ ...sk('a'), main: true as const }, sk('b'), sk('c')] };
    const at = (v: number) => combatPower({ ...p, mainBlockShareBonus: v });
    expect(at(0.05)).toBeGreaterThan(at(0));
    expect(at(0.1)).toBeGreaterThan(at(0.05));
    expect(at(0.9)).toBe(at(0.7)); // 상한 mainShareMax
    expect(combatPower({ ...defaultCombatParams(), mainBlockShareBonus: 0.1 })).toBe(combatPower(defaultCombatParams()));
  });
  it('같은 시드 전투는 결정적이고 끝까지 돈다 (전설마다)', () => {
    for (const l of GEAR_LEGENDS) {
      const run = () => { const s = createCombat(11, { enemy: foe('human'), params: { unique: uq(l.unique) } }); playCombatBot(s); return [s.status, s.tick, s.player.hp]; };
      expect(run(), l.id).toEqual(run());
    }
  });
});
