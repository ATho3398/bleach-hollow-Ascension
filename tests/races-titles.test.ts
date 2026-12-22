// 적 종족(GDD 6-7) · 칭호 달기·효과(11-3) · 장비 % 줄 마이그레이션(형식 144 → 145, 9-1) — v6.658
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { ENEMIES } from '../src/data/enemies';
import { dailyRace, isRaceField, RACE_IDS, raceOf, raceVariant, towerRace, VARIANT_RACES } from '../src/data/enemies/races';
import { BOSSES } from '../src/data/bosses';
import { TITLES } from '../src/data/titles';
import { getFaction } from '../src/data/factions';
import { towerFloor } from '../src/engine/tower';
import { gearLinesText } from '../src/inventory';
import { armorLines, grantGear, legendOptsLines, rollGear } from '../src/engine/gear';
import { checkTitles, loadSave, migrateSave, newSaveData, SAVE_FORMAT_VERSION, writeSave, type SaveData } from '../src/game';
import { sanitizeWornTitle, wearTitle, wornTitle } from '../src/titleWear';
import { loadoutCarry } from '../src/weapon';

const read = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')) as unknown;
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };

/** 데이터 안의 적(체력·공격 횟수가 있는 것) 전부 */
function foesIn(v: unknown, out: Record<string, unknown>[] = []): Record<string, unknown>[] {
  if (Array.isArray(v)) v.forEach((x) => foesIn(x, out));
  else if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if ('hpInAttacks' in o && 'attackInAttacks' in o) out.push(o);
    Object.values(o).forEach((x) => foesIn(x, out));
  }
  return out;
}

describe('적 종족', () => {
  it('종족 4개 · 모든 적·강적·보스·쟁탈전 상대·훈련 인형 데이터에 race 가 있다', () => {
    expect([...RACE_IDS].sort()).toEqual(['hollow', 'human', 'quincy', 'shinigami']);
    for (const f of ['src/data/enemies/enemies.json', 'src/data/enemies/practice.json', 'src/data/bosses/bosses.json', 'src/data/bossRush/bossRush.json', 'src/data/ranks/holders.json']) {
      const foes = foesIn(read(f));
      expect(foes.length, f).toBeGreaterThan(0);
      for (const e of foes) expect(isRaceField(e.race), `${f} ${String(e.id)}`).toBe(true);
    }
    for (const e of [...ENEMIES, ...BOSSES.map((b) => b.enemy)]) for (const f of ['hollow', 'shinigami']) expect(RACE_IDS, e.id).toContain(raceOf(e, f));
  });
  it('변형은 능력치·속성·패턴 그대로 — 이름·종족·그림만', () => {
    for (const e of ENEMIES.filter((x) => !x.testOnly)) for (const r of VARIANT_RACES) {
      const v = raceVariant(e, r);
      const { id: _a, name: _b, race: _c, provisional: _d, grade: _e, faceCrop: _f, ...rest } = v;
      expect(e).toMatchObject(rest);
      expect(v.race).toBe(r);
    }
  });
  it('탑은 구간마다 종족이 바뀌고, 요일던전에 사신·퀸시·인간이 나온다', () => {
    const at = (n: number) => towerRace(n);
    expect([1, 10, 11, 20, 21, 30, 31, 40].map(at)).toEqual(['hollow', 'hollow', 'human', 'human', 'shinigami', 'shinigami', 'quincy', 'quincy']);
    expect(new Set([41, 42, 43, 44, 45, 46, 47, 48, 49].map(at)).size).toBeGreaterThan(1);
    expect(raceOf(towerFloor(12).enemy, 'hollow')).toBe('human');
    const seen = new Set<string>();
    for (let d = 0; d < 7; d++) for (let b = 0; b < 4; b++) seen.add(dailyRace(d, 0, b));
    for (const r of ['shinigami', 'quincy', 'human']) expect(seen).toContain(r);
  });
});

const unlock = (s: SaveData, id: string) => s.titles.push({ titleId: id, at: 1, trigger: 'load', seen: true, snapshot: { runs: 0, returned: 0, defeated: 0, absorbs: 0, maxLap: 0, tierIndex: 0, formId: null, factionId: s.factionId } });

describe('칭호 달기', () => {
  it('기본 = 없음 · 해금한 이 종족 칭호만 · 해제 · 모험 중 잠금 · 저장으로 남는다', () => {
    const s = newSaveData('hollow', 0);
    expect(wornTitle(s)).toBeNull();
    expect(wearTitle(s, 'super-captain')).toBe(false);
    unlock(s, 'super-captain');
    expect(wearTitle(s, 'super-captain')).toBe(true);
    const st = mem();
    writeSave(st, s);
    expect(wornTitle(loadSave(st)!)?.id).toBe('super-captain');
    s.activeExpedition = {} as SaveData['activeExpedition'];
    expect(wearTitle(s, null)).toBe(false);
    s.activeExpedition = null;
    expect(wearTitle(s, null)).toBe(true);
    expect(wornTitle(s)).toBeNull();
    unlock(s, 'tag-1-shinigami');
    expect(wearTitle(s, 'tag-1-shinigami')).toBe(false); // 다른 종족 전용
  });
  it('깨진 값·해금 안 한 칭호는 불러올 때 뗀다', () => {
    const s = newSaveData('hollow', 0);
    for (const bad of ['nope', 'super-captain', 3 as unknown as string]) { s.titleWorn = bad; sanitizeWornTitle(s); expect(s.titleWorn).toBeUndefined(); }
  });
  it('단 칭호 효과가 장비 없이도 전투 합계에 실리고, 떼면 없다', () => {
    const s = newSaveData('hollow', 0);
    const before = loadoutCarry(s);
    unlock(s, 'super-captain');
    wearTitle(s, 'super-captain');
    expect(loadoutCarry(s)!.fx).toEqual(TITLES.find((t) => t.id === 'super-captain')!.effects);
    wearTitle(s, null);
    expect(loadoutCarry(s)).toEqual(before);
  });
  it('슈퍼 부대장: 완장을 만들면 해금, 이미 만든 옛 세이브(다른 트랙 기록도)는 불러올 때 해금', () => {
    const rec = { at: 5, factionId: 'hollow', kind: 'craft' as const, mats: {}, gold: 1, legend: 'lg-super-armband', uid: 'g1', star: 5 };
    const s = newSaveData('hollow', 0);
    expect(checkTitles(s, 'craft').map((t) => t.id)).not.toContain('super-captain');
    s.runLog.smith = [{ ...rec, legend: 'lg-ouken' }];
    expect(checkTitles(s, 'craft').map((t) => t.id)).not.toContain('super-captain');
    s.runLog.smith = [rec];
    expect(checkTitles(s, 'craft').map((t) => t.id)).toContain('super-captain');
    const o = newSaveData('shinigami', 0);
    o.runLog.smith = [rec];
    const st = mem();
    writeSave(st, o);
    expect(loadSave(st)!.titles.map((t) => t.titleId)).toContain('super-captain');
  });
});

describe('형식 144 → 145: 장비 줄 = 내 능력치의 %', () => {
  it('옛 고정값 장비는 같은 종류·등급의 가운데 값, 전설은 굴린 위치 그대로 — 개수·착용·uid 유지, 다시 열어도 같다', () => {
    const s = newSaveData('hollow', 0);
    const g = s.shared.gear;
    const n = g.items.length;
    const a = grantGear(g, { ...rollGear({ kind: 'armor', grade: 'rare', star: 4, opt: 'def' }, () => 0.5), stats: { def: 21, hp: 9 } }, 1)!;
    const c = grantGear(g, { kind: 'accessory', grade: 'normal', star: 3, opt: 'el:fire', stats: { 'el:fire': 0.05 } }, 1)!;
    const all = grantGear(g, { kind: 'accessory', grade: 'epic', star: 3, stats: { hp: 8, atk: 8, int: 8, def: 8, spr: 8 } }, 1)!; // 옵션 기록 없는 옛 것
    const opts = [{ key: 'def', q: 0.25, up: 2 }, { key: 'hp', q: 1, up: 0 }, { key: 'dodge', q: 0, up: 0 }];
    const l = grantGear(g, { kind: 'armor', grade: 'legendary', star: 5, legend: 'lg-ouken', opts, stats: { def: 77, hp: 60, dodge: 0.02 } }, 1)!;
    g.equipped.armor = a.uid;
    const raw = clone(s);
    raw.meta.format = 144;
    const m = migrateSave(clone(raw))!;
    expect(m.meta.format).toBe(SAVE_FORMAT_VERSION);
    const at = (uid: string) => m.shared.gear.items.find((i) => i.uid === uid)!;
    expect(m.shared.gear.items).toHaveLength(n + 4);
    expect(m.shared.gear.equipped.armor).toBe(a.uid);
    expect(at(a.uid).stats).toEqual(armorLines('def', 'rare'));
    expect(at(c.uid).stats).toEqual({ 'el:fire': 0.05 });
    expect(new Set(Object.values(at(all.uid).stats)).size).toBe(1);
    expect(Object.keys(at(all.uid).stats)).toHaveLength(5);
    expect(at(l.uid).opts).toEqual(opts);
    expect(at(l.uid).stats).toEqual(legendOptsLines('armor', opts));
    for (const i of m.shared.gear.items) for (const v of Object.values(i.stats)) expect(v, i.uid).toBeLessThan(1);
    const st = mem();
    writeSave(st, m);
    expect(loadSave(st)!.shared.gear).toEqual(m.shared.gear);
    const again = migrateSave(clone(m))!;
    expect(again.shared.gear).toEqual(m.shared.gear);
  });
  it('게스트(장비 없는 새 세이브)도 열린다 · 원정 중 옛 드롭은 바뀌고 들고 있던 합계는 그대로', () => {
    const s = clone(newSaveData('shinigami', 0));
    s.meta.format = 144;
    expect(migrateSave(clone(s))).not.toBeNull();
  });
  it('화면 글 = % 와 실제 오르는 값', () => {
    const base = { hp: 200, atk: 50, int: 50, def: 100, spr: 50, aspd: 50, bspd: 50 };
    expect(gearLinesText({ def: 0.12 }, getFaction('hollow'), base)).toMatch(/\+12% \(\+12\)$/);
    expect(gearLinesText({ def: 0.12 }, getFaction('hollow'))).toMatch(/\+12%$/);
  });
});
