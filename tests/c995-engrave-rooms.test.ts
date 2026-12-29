// C.995 (GDD 9-1·6-4): 새 각인석 12종 · 특수 방 타일 10종 — 종류마다 하는 일이 다르고(수치만 다른 것 없음), 실제로 일어난다
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { ENEMIES } from '../src/data/enemies';
import { FACTIONS } from '../src/data/factions';
import { GEAR_GRADES } from '../src/data/gear';
import { STAT_IDS } from '../src/data/schema';
import { deckTilesFor, getTile, TERRAIN_TILES, tileName, upgradeIdOf } from '../src/data/tiles';
import { goldGainMultOf, winConditionOf } from '../src/data/uniqueFx';
import { createCombat, playCombatBot, step, type CombatParams, type CombatState } from '../src/engine/combat';
import { compileUnique, uniqueBlockEnd, uniqueBlockStart, uniqueLowTakenNow, uniqueOpenerNow, uniqueVoidGauge } from '../src/engine/combat/legendUnique';
import { advance, botEventChoice, createExpedition, resolveEvent, restoreExpedition, roomWeights, serializeExpedition, startBattle, type ExpeditionState } from '../src/engine/expedition';
import { FEATURE_EVENTS, applyRoomFx, forgedCarry, mirrorEnemy, takeShortcut, validRoomFx } from '../src/engine/expedition/featureRoom';
import { makeEvent } from '../src/engine/expedition/variants';
import { createRng } from '../src/engine/rng';
import { ENGRAVE_EFFECTS, engraveFx, engraveId, engraveValue, newWeaponState, sanitizeWeapon, weaponCarryItems } from '../src/engine/weapon';
import { carryOfItems } from '../src/engine/gear';
import { engraveFxLines } from '../src/ui/uniqueText';
import { tileHint } from '../src/ui/labels';
import { getFaction } from '../src/data/factions';

const E = BALANCE.provisional.tileVariants.events;
const NEW = ENGRAVE_EFFECTS.slice(6);
const normal = ENEMIES.find((e) => e.class === 'normal' && !e.testOnly)!;
/** 각인석 하나(같은 것 n개)만 다른 전투. 난수 치명은 끈다 */
const fight = (ids: string[], extra: Partial<CombatParams> = {}, hp = 1e6): CombatState => {
  const params: Partial<CombatParams> = { critChance: 0, blockCritChance: 0, blockPlayCrit: 0, enemyCritChance: 0, startBlocks: 0, ...extra };
  const unique = compileUnique(ids.map((i) => engraveFx(i)!), { factionId: 'hollow', risk: 0 });
  if (unique) params.unique = unique;
  return createCombat(5, { enemy: { ...normal, hpInAttacks: hp }, params });
};
const leg = (e: string, n = 1): string[] => Array.from({ length: n }, () => engraveId(e as never, 'legendary'));
/** 봇이 끝까지(최대 12000틱) 싸운 뒤의 흔적 */
const trail = (s: CombatState): string => { for (let i = 0; i < 1500 && s.status === 'playing'; i++) step(s); return JSON.stringify([s.tick, Math.round(s.player.hp), Math.round(s.enemy.hp), s.tray.length]); };

describe('각인석 18종', () => {
  it('새 12종은 효과 kind 가 모두 다르고, 등급이 오르면 수치가 커지고, 설명이 있다', () => {
    expect(NEW.length).toBe(12);
    const kinds = NEW.map((e) => engraveFx(engraveId(e, 'legendary'))!.kind);
    expect(new Set(kinds).size).toBe(12);
    for (const e of NEW) {
      const v = GEAR_GRADES.map((g) => engraveValue(engraveId(e, g)));
      expect(v.every((x, i) => i === 0 || x > v[i - 1]!), e).toBe(true);
      expect(engraveValue(engraveId(e, 'normal', 3)), e).toBeGreaterThan(v[0]!);
      for (const f of FACTIONS) expect(engraveFxLines(engraveId(e, 'legendary'), f).join(''), e).not.toBe('');
    }
    expect(new Set(NEW.map((e) => engraveFxLines(engraveId(e, 'legendary'), getFaction('hollow'))[0])).size).toBe(12);
  });
  it('옛 6종은 고유 효과가 없다 = 전투에 새 장치가 안 붙는다', () => {
    for (const e of ENGRAVE_EFFECTS.slice(0, 6)) expect(engraveFx(engraveId(e, 'legendary')), e).toBeNull();
    expect(fight([]).ufx ?? null).toBeNull();
  });
  it('전투형: 시작 블록 · 피격 블록 · 타격 회복 · 위기 방어 · 초반 피해가 실제로 다르게 흐른다', () => {
    expect(fight(leg('startBlock')).tray.length).toBeGreaterThan(fight([]).tray.length);
    const base = trail(fight([]));
    for (const e of ['lowTaken']) expect(trail(fight(leg(e, 3))), e).not.toBe(base);
    const heal = (ids: string[]): number => { const s = fight(ids); s.player.hp = s.player.maxHp * 0.5; let up = 0, last = s.player.hp; for (let i = 0; i < 1500 && s.status === 'playing'; i++) { step(s); up += Math.max(0, s.player.hp - last); last = s.player.hp; } return up; };
    expect(heal(leg('hitHeal', 3))).toBeGreaterThan(heal([]));
  });
  it('봇 실전: 전투용 새 각인석 10종이 저마다 실제로 터진다 (발동 횟수 · 맞은 값)', () => {
    const run = (e: string, extra: Partial<CombatParams> = {}): CombatState => playCombatBot(fight(leg(e, 3), { critChance: 0.5, blockCritChance: 0.5, ...extra }, 200));
    for (const [e, k] of [['startBlock', 'startBlock'], ['hitHeal', 'hitHeal'], ['hurtBlock', 'hurtBlock'], ['critNext', 'next'], ['chainShield', 'chainShield']] as const)
      expect(run(e).ufx!.procs[k], e).toBeGreaterThan(0);
    // 교차 강화: 앞과 다른 블록이면 강해지고, 같은 블록이 이어지면 그대로
    const alt = (fams: string[]): number => {
      const s = fight(leg('alternate'), { startBlocks: 3 });
      const b0 = s.tray.find((b) => b.kind === 'skill')!;
      for (const f of fams) { uniqueBlockStart(s, { ...b0, family: f }); uniqueBlockEnd(s, s.events.length); }
      return s.ufx!.procs.alternate;
    };
    expect([alt(['a', 'a', 'a']), alt(['a', 'b', 'a'])]).toEqual([0, 2]);
    // 초반 피해: 8초 안에만 · 위기 방어: 체력이 낮을 때만 · 폭주 게이지·해방 회복: 값이 실린다
    const o = fight(leg('opener'));
    expect(uniqueOpenerNow(o)).toBeCloseTo(engraveValue(leg('opener')[0]!) / 100);
    o.tick = Math.ceil(BALANCE.provisional.weapon.engraveFx.openerSeconds / o.params.tickSeconds);
    expect(uniqueOpenerNow(o)).toBe(0);
    const l = fight(leg('lowTaken'));
    expect(uniqueLowTakenNow(l)).toBe(0);
    l.player.hp = l.player.maxHp * 0.3;
    expect(uniqueLowTakenNow(l)).toBeCloseTo(engraveValue(leg('lowTaken')[0]!) / 100);
    expect(uniqueVoidGauge(fight(leg('voidGauge')))).toBe(engraveValue(leg('voidGauge')[0]!));
    const r = fight(leg('releaseHeal'));
    r.player.hp = r.player.maxHp * 0.5;
    r.liberation.uses++;
    step(r);
    expect(r.ufx!.procs.releaseHeal).toBe(1);
  });
  it('모험용: 승리 컨디션 · 모험 골드는 전투 밖 값으로만 나간다 (같은 것은 더함)', () => {
    const fx = (ids: string[]) => carryOfItems(weaponCarryItems({ ...newWeaponState(), engraves: ids } as never, { tierIndex: 3, formId: null }, 'hollow')).fx;
    expect(winConditionOf(fx(leg('winCondition', 2)))).toBe(engraveValue(leg('winCondition')[0]!) * 2);
    expect(goldGainMultOf(fx(leg('goldGain', 2)))).toBeCloseTo(1 + (engraveValue(leg('goldGain')[0]!) * 2) / 100);
    expect(goldGainMultOf(fx([]))).toBe(1);
    for (const e of ['winCondition', 'goldGain']) expect(compileUnique([engraveFx(leg(e)[0]!)!], { factionId: 'hollow', risk: 0 }), e).toBeNull();
  });
  it('옛 세이브의 각인석 id 는 그대로 남는다', () => {
    const w = { ...newWeaponState(), engraves: ['eg:atk:legendary:2', 'eg:bspd:rare', null] };
    expect(sanitizeWeapon(JSON.parse(JSON.stringify(w))).engraves).toEqual(w.engraves);
  });
});

const mk = (o: Partial<Parameters<typeof createExpedition>[0]> = {}): ExpeditionState =>
  createExpedition({ factionId: 'hollow', seed: 21, runId: 1, hunger: 0, condition: 100, deck: [], branch: true, gearDrops: true, ...o });
/** 그 방에 들어선 상태 */
const enter = (event: string, plus = false, exp = mk()): ExpeditionState => {
  exp.phase = 'event';
  exp.eventPending = makeEvent(exp.varRng, `room-${event}${plus ? '-plus' : ''}`, 1, exp);
  return exp;
};
const goldOf = (e: ExpeditionState): number => e.goldLoot.reduce((a, g) => a + g.amount, 0);
const ROOMS = TERRAIN_TILES.filter((t) => t.kind === 'feature' && !t.upgradeOf);

describe('특수 방 타일 10종', () => {
  it('데이터: 10종 모두 하는 일이 다르고, 두 종족 이름·설명·상위 타일이 있고, 뽑기에 있다 · 기본 방 표엔 없다(가져가야 나옴)', () => {
    expect(ROOMS.length).toBe(10);
    expect(new Set(ROOMS.map((t) => (t.effect.type === 'event' ? t.effect.event : t.effect.type))).size).toBe(10);
    for (const f of ['hollow', 'shinigami']) {
      expect(new Set(ROOMS.map((t) => tileName(t.id, f))).size).toBe(10);
      expect(new Set(ROOMS.map((t) => tileHint(t, f))).size).toBe(10);
      for (const t of ROOMS) expect(deckTilesFor(f).some((x) => x.id === t.id), t.id).toBe(true);
    }
    for (const t of ROOMS) {
      expect(upgradeIdOf(t.id)).toBe(`${t.id}-plus`);
      expect(tileHint(getTile(`${t.id}-plus`), 'hollow'), t.id).not.toBe(tileHint(t, 'hollow'));
      expect(Object.keys(BALANCE.provisional.maze.rooms.base)).not.toContain(t.id);
      expect(BALANCE.provisional.tileDraw.groups.feature).toContain(t.id);
    }
  });
  it('자동 진행: 모든 방·상위 방에서 고른 값이 통해 걷기로 돌아온다, 런 로그에 남는다', () => {
    for (const ev of FEATURE_EVENTS) for (const plus of [false, true]) for (const hp of [1, 0.2]) {
      const exp = enter(ev, plus);
      exp.hpFraction = hp;
      expect(resolveEvent(exp, botEventChoice(exp)), `${ev} ${plus} ${hp}`).toMatchObject({ ok: true });
      expect([exp.phase, exp.eventPending]).toEqual(['moving', null]);
      expect(exp.variantLog.events.at(-1)!.event).toBe(ev);
    }
  });
  it('도박판: 이기면 건 만큼 얻고 지면 잃는다, 모자라면 못 건다', () => {
    const got = new Set<number>();
    for (let seed = 1; seed < 30; seed++) {
      const exp = enter('gamble', false, mk({ seed }));
      expect(resolveEvent(exp, 0).ok).toBe(false);
      exp.goldLoot.push({ amount: 1000, lap: 1 });
      expect(resolveEvent(exp, 0).ok).toBe(true);
      got.add(Math.sign(goldOf(exp) - 1000));
    }
    expect([...got].sort()).toEqual([-1, 1]);
  });
  it('저주 · 분출구 · 봉인은 다음 전투 값에 실린다 (한 번 몫은 사라진다)', () => {
    const exp = mk();
    exp.hpFraction = 1;
    for (const ev of ['curse', 'blockspring', 'seal']) { enter(ev, false, exp); expect(resolveEvent(exp, 0).ok).toBe(true); }
    expect(exp.hpFraction).toBeCloseTo(1 - E.curse.hp[0]);
    const CX = BALANCE.provisional.combat;
    const p: Partial<CombatParams> = {};
    expect(applyRoomFx(p, exp)).toBe(E.seal.gold[0]);
    expect(p).toEqual({ playerPowerMultiplier: 1 + E.curse.power[0], startBlocks: CX.startBlocks + E.blockspring.blocks[0], trayCapacity: CX.trayCapacity - E.seal.tray });
    for (let i = 1; i < E.seal.fights; i++) expect(applyRoomFx({}, exp)).toBe(E.seal.gold[0]);
    const q: Partial<CombatParams> = {};
    expect(applyRoomFx(q, exp)).toBe(1);
    expect(q).toEqual({ playerPowerMultiplier: 1 + E.curse.power[0] });
    expect(applyRoomFx({}, mk())).toBe(1);
  });
  it('대장간: 장비 능력치만 커진다 · 장비가 없으면 골드', () => {
    const gear = carryOfItems(weaponCarryItems({ ...newWeaponState(), engraves: ['eg:atk:legendary', 'eg:goldGain:legendary'] } as never, { tierIndex: 3, formId: null }, 'hollow'));
    gear.stats.atk = 100;
    const up = forgedCarry(gear, E.forge.gear[0])!;
    expect(up.stats.atk).toBe(110);
    expect(up.fx).toEqual(gear.fx);
    expect(forgedCarry(gear, undefined)).toBe(gear);
    const exp = enter('forge');
    exp.gear = null;
    expect(resolveEvent(exp, 0).ok).toBe(true);
    expect(goldOf(exp)).toBeGreaterThan(0);
  });
  it('샛길: 다음 일반 전투를 정한 수만큼 지나간다', () => {
    const exp = enter('shortcut', true);
    resolveEvent(exp, 0);
    expect([takeShortcut(exp), takeShortcut(exp), takeShortcut(exp)]).toEqual([true, true, false]);
  });
  it('석상: 고른 능력치 노력치가 오른다 · 세 문: 골드·회복·함정이 하나씩 · 광맥: 장비 재료', () => {
    const st = enter('statue');
    const i = STAT_IDS.indexOf('def'), before = st.evolution.ev.def;
    resolveEvent(st, i);
    expect(st.evolution.ev.def).toBeGreaterThan(before);
    const logs = new Set<string>();
    for (let c = 0; c < 3; c++) { const e = enter('riddle'); e.hpFraction = 0.5; expect([...e.eventPending!.doors!].sort()).toEqual(['gold', 'heal', 'trap']); resolveEvent(e, c); logs.add(e.variantLog.events.at(-1)!.choice); }
    expect([...logs].sort()).toEqual(['gold', 'heal', 'trap']);
    const ore = enter('ore', true);
    resolveEvent(ore, 0);
    expect(Object.values(ore.matFinds!.at(-1)!.mats).reduce((a, n) => a + n, 0)).toBe(E.ore.count[1]);
  });
  it('거울 방: 적 종류는 그대로, 능력치 배분만 나를 닮는다', () => {
    const m = mirrorEnemy(normal, { hp: 10, atk: 100, int: 10, def: 10, spr: 10 } as never);
    expect({ ...m, statBias: undefined }).toEqual({ ...normal, statBias: undefined });
    expect(m.statBias!.atk).toBe(BALANCE.provisional.tiles.mirror.biasRange[1]);
    expect(mirrorEnemy(normal, undefined)).toBe(normal);
  });
  it('실제 모험에서 나온다: 가져간 거울 방 = 전투, 봉인 방 = 고르기 창', () => {
    for (const event of ['mirror', 'seal'] as const) {
      let seen = 0;
      for (let seed = 1; seed < 60 && !seen; seed++) {
        const exp = mk({ seed });
        exp.branch!.picked = [`room-${event}`];
        exp.branch!.auto = true;
        for (let g = 0; g < 80 && exp.phase === 'moving'; g++) if (advance(exp) === null) break;
        if (!exp.branch!.rooms?.at(-1)?.startsWith(`room-${event}`)) continue;
        seen++;
        if (event === 'mirror') { expect(exp.phase).toBe('battle'); expect(startBattle(exp).enemy).toBeDefined(); }
        else expect([exp.phase, exp.eventPending!.event]).toEqual(['event', 'seal']);
      }
      expect(seen, event).toBe(1);
    }
  });
  it('바탕 타일을 가져가면 바탕 방, 상위("+") 타일을 가져가면 상위 방', () => {
    expect(roomWeights([]).weights.has('room-ore')).toBe(false);
    expect([...roomWeights(['room-ore', 'room-seal-plus']).weights.keys()].filter((k) => k.startsWith('room-'))).toEqual(['room-ore', 'room-seal-plus']);
    expect(roomWeights(['room-ore']).grade.size).toBe(0);
  });
  it('이어하기: 남은 효과가 그대로 살아나고, 옛 저장(없음)도 열리고, 깨진 값은 막는다', () => {
    const exp = enter('seal');
    resolveEvent(exp, 0);
    const r = restoreExpedition(JSON.parse(JSON.stringify(serializeExpedition(exp, 0)))) as { ok: boolean; exp: ExpeditionState };
    expect(r.exp.roomFx).toEqual(exp.roomFx);
    expect(validRoomFx(undefined)).toBe(true);
    expect(validRoomFx({ skip: 'x' })).toBe(false);
    expect(validRoomFx({ seal: { left: 1 } })).toBe(false);
  });
});
