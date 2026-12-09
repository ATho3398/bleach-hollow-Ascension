// C.584 흙 속성 강화 (GDD 8-7 v6.273, 사용자 2026-11-30 "흙이 좀 간지가 안나잖아 보호막도 좀 짜치고. 그만큼 좀만 더쎄게 해봐" — provisional):
// ① 흙 진화체의 '쌓은 걸 공격으로 돌려주는' 수치 +40~50% ② 흙 공통 '지각 파열'(uniques.json elementCommon.earth — 방어막이 깨지거나 시간 보호막이 끝나면
// 그 양 × quakeMult 흙 피해 + 적 경직 quakeStun 초) ③ 새 효과 stun · 규칙 fx(evo-fx 사건) ④ 도감 상세에도 고유 능력 줄
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { useImmediateHits } from './helpers/hitDelay';
import { BALANCE } from '../src/config/balance';
import { getEnemy } from '../src/data/enemies';
import { FORM_TABLE, getForm } from '../src/data/evolution';
import { EVO_ACTIONS, evoFormEntry, evoKnown, evoNumsOf, validateEvoUniques, withElementCommon, type EvoFile } from '../src/data/evolution/uniques';
import raw from '../src/data/evolution/uniques.json';
import { BASIC_SKILL_ID, applyInput, createCombat, drainCombatEvents, step, ticksOf, type Block, type CombatEvent, type CombatParams, type CombatState } from '../src/engine/combat';
import { evoParamsOf } from '../src/engine/evolution';
import { evoUniqueLines } from '../src/ui/evolutionPanel';
useImmediateHits();

const EU = BALANCE.provisional.evoUniques;
const EARTH = ['t4:earth:physical', 't4:earth:mixed', 't4:earth:special'] as const;
const FACS = ['hollow', 'shinigami'] as const;
const evo = (id: string, fac: string) => evoParamsOf(getForm(id), fac)!;
const foe = getEnemy('test-a');
const STILL: Partial<CombatParams> = { critChance: 0, blockCritChance: 0, enemyCritChance: 0, enemyDamageVariance: 0, voidChance: 0, enemyPassive: true, enemyImmortal: true };
let uid = 97000;
const blk = (over: Partial<Block> = {}): Block => ({ uid: uid++, kind: 'skill', traitId: BASIC_SKILL_ID, family: 'family-a', ...over });
const mk = (extra: Partial<CombatParams>, seed = 7): CombatState => createCombat(seed, { enemy: foe, params: { ...STILL, trayCapacity: 0, ...extra } });
const tick = (s: CombatState, n = 1): CombatEvent[] => {
  const out: CombatEvent[] = [];
  for (let i = 0; i < n && s.status === 'playing'; i++) {
    step(s);
    out.push(...drainCombatEvents(s));
  }
  return out;
};
const useChain = (s: CombatState, chain: number) => {
  const at = s.tray.length;
  for (let k = 0; k < chain; k++) s.tray.push(blk());
  applyInput(s, { type: 'use', cell: at });
  return drainCombatEvents(s);
};
const procs = (evs: CombatEvent[], text: string) => evs.filter((e): e is Extract<CombatEvent, { kind: 'evo-proc' }> => e.kind === 'evo-proc' && e.text === text);
// C.638 (마스터AU 12-03, 사용자 "지각파열이란 공통특성은 없잖아"): 공통 특성 이름으로 보이지 않는다 — 발동 글자 '파열!', 설명은 각 흙 진화체 고유 능력 안의 한 줄(동작·수치 그대로)
const QUAKE = '파열!';

describe('흙 공통 지각 파열 — 데이터', () => {
  it('데이터 검사 통과 · 새 효과 stun', () => {
    expect(validateEvoUniques()).toEqual([]);
    expect(EVO_ACTIONS).toContain('stun');
  });
  it('흙 진화체 6칸(호로·사신 × 물리·혼합·특수)에만 붙는다 — shieldBreak 는 모두, shieldEnd 는 시간 보호막 진화체만(무랄라·토르투가)', () => {
    for (const id of EARTH) for (const fac of FACS) {
      const rules = evoFormEntry(id, fac)!.ability!.rules!.filter((r) => r.proc === QUAKE);
      const timed = evoFormEntry(id, fac)!.ability!.rules!.some((r) => r.do.some((x) => x.act === 'shield' && x.seconds !== undefined));
      expect(rules.map((r) => r.on).sort(), `${id}/${fac}`).toEqual(timed ? ['shieldBreak', 'shieldEnd'] : ['shieldBreak']);
      expect(timed, `${id}/${fac}`).toBe(fac === 'hollow' && id !== 't4:earth:physical');
      const n = evoNumsOf(id, fac);
      expect(n.quakeMult, `${id}/${fac}`).toBeGreaterThan(0);
      expect(n.quakeStun, `${id}/${fac}`).toBeGreaterThan(0);
      expect(n.quakeStun, '경직은 짧게').toBeLessThanOrEqual(1);
    }
    for (const id of Object.keys((raw as unknown as EvoFile).forms).filter((x) => !x.includes('earth'))) {
      for (const fac of FACS) expect(evoFormEntry(id, fac)?.ability?.rules?.some((r) => r.proc === QUAKE) ?? false, `${id}/${fac}`).toBe(false);
    }
  });
  it('원소 공통 병합: 그 속성 진화체에만 규칙·설명이 붙고, 원본 JSON 은 그대로', () => {
    const d = raw as unknown as EvoFile;
    const merged = withElementCommon(d, (id) => FORM_TABLE.find((f) => f.id === id)?.label.elements ?? []);
    expect(merged.forms['t4:water:special']).toBe(d.forms['t4:water:special']);
    expect((d.forms['t4:earth:mixed']!.shinigami as { ability: { rules: unknown[] } }).ability.rules.length + 1).toBe(merged.forms['t4:earth:mixed']!.shinigami!.ability!.rules!.length);
    // 모르는 속성 키는 검사가 잡는다
    const bad = { ...d, elementCommon: { ...d.elementCommon, mud: d.elementCommon!.earth! } } as EvoFile;
    expect(validateEvoUniques(withElementCommon(bad, () => []), undefined, evoKnown()).some((e) => e.includes('mud'))).toBe(true);
  });
  it('연출 시트(이미 있는 흙 색 충격 이펙트)가 public/fx 에 있다', () => {
    for (const r of (raw as unknown as EvoFile).elementCommon!.earth!.rules) {
      expect(r.fx).toBeTruthy();
      expect(existsSync(`public/fx/${r.fx!.sheet}-${r.fx!.element}.json`), r.fx!.sheet).toBe(true);
    }
  });
});

// C.590 (GDD 8-7 v6.284 사용자 '느리지만 안 지는' — 처치 시간 +0~15%): 늘 붙는 공격 몫(반석 perShield·에스카라바호 basicBonus·태산압정 extra·토르투가 reflect·무랄라 endMult)은
// 다시 내림 → 목록에서 뺌(새 값은 tests/c590). 남은 칸 = 긴 판·해방에서만 터지는 몫(만해·레스렉시온·굳음·갑각 반격)
describe('흙 강화 수치 (쌓은 걸 공격으로 돌려주는 몫 +40~50% — C.590 뒤 남은 칸)', () => {
  const ratio = (now: number, old: number) => now / old;
  const OLD: [string, string, string, number, boolean][] = [
    // [진화체, 종족, 키, 옛 값, 해방 값인가]
    ['t4:earth:physical', 'shinigami', 'storedMult', 1, false],
    ['t4:earth:physical', 'hollow', 'breakMult', 1, false],
    ['t4:earth:mixed', 'shinigami', 'extra', 0.3, true],
    ['t4:earth:mixed', 'hollow', 'reflect', 2, true],
    ['t4:earth:special', 'shinigami', 'hardBonus', 0.4, false],
    ['t4:earth:special', 'shinigami', 'hardBonus', 0.7, true],
    ['t4:earth:special', 'hollow', 'endMult', 6, true],
  ];
  it.each(OLD)('%s %s %s (옛 %s)', (id, fac, key, old, rel) => {
    const n = evoNumsOf(id, fac);
    const now = rel ? n.release![key]! : n[key]!;
    expect(ratio(now, old)).toBeGreaterThanOrEqual(1.3);
    expect(ratio(now, old)).toBeLessThanOrEqual(1.5 + 1e-9);
  });
  it('3단계 흙 특성 되갚기 되돌림 0.6 → 늘어남 (C.590: 0.85 → 1.2 — 3단계 처치 시간 +0~15%, 옛 기대 ×1.3~1.5)', () => {
    const r = BALANCE.provisional.abilities.element.earth!.thornsReturn! / 0.6;
    expect(r).toBeGreaterThanOrEqual(1.3);
  });
  it('토르투가 해방 기울기: 다 키운 해방 = 다 키운 평소 ×2 그대로 (C.527 원칙)', () => {
    const n = EU.forms['t4:earth:mixed']!.hollow as Record<string, number> & { release: Record<string, number> };
    const fullBase = n.reflect! * (1 + n.reflectGrow!);
    const fullRel = n.release.reflect! * (1 + n.release.reflectGrow!);
    expect(fullRel / fullBase).toBeCloseTo(2, 6);
  });
});

describe('지각 파열 — 전투', () => {
  it('시간 보호막이 끝나면(호로 흙·혼합 토르투가): 남은 양 × quakeMult 피해 + 적 경직 + 연출 사건', () => {
    const s = mk({ evo: evo('t4:earth:mixed', 'hollow') });
    const n = evoNumsOf('t4:earth:mixed', 'hollow');
    useChain(s, 2);
    const left = s.player.shield!;
    expect(left).toBeGreaterThan(0);
    let evs: CombatEvent[] = [];
    for (let i = 0; i < ticksOf(s.params, n.shieldSeconds!) + 2 && procs(evs, QUAKE).length === 0; i++) evs = evs.concat(tick(s));
    const p = procs(evs, QUAKE);
    expect(p.length).toBe(1);
    expect(p[0]!.damage).toBeCloseTo(left * n.quakeMult!, 4);
    expect(s.knockbackTicks ?? 0).toBeGreaterThanOrEqual(ticksOf(s.params, n.quakeStun!) - 1);
    const fx = evs.find((e): e is Extract<CombatEvent, { kind: 'evo-fx' }> => e.kind === 'evo-fx');
    expect(fx).toMatchObject({ sheet: 'impacts-crit-hit', element: 'earth', shake: true });
  });
  it('방어막이 깨지면(사신 흙·혼합 태산압정): 그 방어막이 막은 합 × quakeMult · 경직 동안 적 공격 시계가 멈춘다', () => {
    const s = mk({ evo: evo('t4:earth:mixed', 'shinigami'), enemyPassive: false });
    const n = evoNumsOf('t4:earth:mixed', 'shinigami');
    useChain(s, 1);
    const full = s.player.shield!;
    expect(full / s.player.maxHp).toBeCloseTo(n.perChain!, 6);
    let evs: CombatEvent[] = [];
    for (let i = 0; i < 20000 && procs(evs, QUAKE).length === 0; i++) evs = evs.concat(tick(s));
    const p = procs(evs, QUAKE);
    expect(p.length).toBe(1);
    expect(p[0]!.damage).toBeCloseTo(full * n.quakeMult!, 4);
    expect(s.player.shield ?? 0).toBe(0);
    // 경직: 적 공격 시계가 멈춘다 (넉백과 같은 장치)
    const timer = s.enemy.attackTimer;
    const stun = s.knockbackTicks ?? 0;
    expect(stun).toBeGreaterThan(0);
    tick(s, Math.max(1, stun - 1));
    expect(s.enemy.attackTimer).toBe(timer);
  });
  it('흙이 아닌 진화체(호로 물·혼합 바라쿠다)는 지각 파열 없음', () => {
    const s = mk({ evo: evo('t4:water:mixed', 'hollow'), enemyPassive: false });
    s.player.shield = s.player.maxHp * 0.05;
    const evs = tick(s, 4000);
    expect(procs(evs, QUAKE).length).toBe(0);
  });
});

describe('능력 문구 (상세 창·도감)', () => {
  it('흙 진화체 고유 능력 줄 끝에 방어막 파열 한 줄(공통 특성 이름 없이) · 수치가 채워짐', () => {
    for (const id of EARTH) for (const fac of FACS) {
      const lines = evoUniqueLines(id, fac, '해방');
      const t = lines.find((l) => l.label === '고유 능력')!.text;
      expect(t, `${id}/${fac}`).toContain('방어막이 깨지거나 시간이 다 돼 사라질 때'); // C.753 (옛 기대 '방어막이 깨지거나 사라지면')
      expect(t, `${id}/${fac}`).not.toContain('지각 파열');
      expect(t, `${id}/${fac}`).not.toMatch(/\{quake/);
      expect(t).toContain(`×${evoNumsOf(id, fac).quakeMult}`);
    }
    expect(evoUniqueLines('t4:water:mixed', 'hollow', '해방')[0]!.text).not.toContain('방어막이 깨지거나 시간이 다 돼 사라질 때'); // C.753 (옛 기대 '방어막이 깨지거나 사라지면')
  });
  it('호로 흙·물리 레스렉시온 갑각 반격 배율 문구', () => {
    const rel = evoUniqueLines('t4:earth:physical', 'hollow', '레스렉시온').find((l) => l.label === '레스렉시온')!.text;
    expect(rel).toContain(`×${evoNumsOf('t4:earth:physical', 'hollow').breakMult}`);
  });
});
