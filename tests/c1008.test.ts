// C.1008 (GDD 8-5): 아란칼화 / 만해 구상화 정식 내용 — 12개 중 진짜 찾기
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { FACTIONS, getFaction } from '../src/data/factions';
import { ART_FILES } from '../src/data/art/files';
import { sceneBg } from '../src/data/art/backgrounds';
import { ASCENSION_FOE, applyTrialCarry, newTrial, parseTrial, trialEnemy, trialHintDue, trialLayout, trialSense } from '../src/engine/ascensionTrial';
import { createCombat, forfeitCombat, type CombatState } from '../src/engine/combat';
import {
  beginTrial, enterTrialBattle, loadSave, newSaveData, quitTrial, recordTrialBattle, resumeTrial, spendTrialItem, trialCarryTo, writeSave, type SaveData,
} from '../src/game';
import { BATTLE_ITEM_IDS } from '../src/inventory';
import { setForm } from '../src/engine/testMode';
import { foeArtOf } from '../src/ui/bha/battle';
import { artSrc } from '../src/ui/bha/artIcon';
import { ascensionIntroLines } from '../src/ui/labels';
import { BLADE_RAMPS, paintBlade, TRIAL_CELL, trialSpotSword, trialSwords } from '../src/ui/ascensionTrialView';

const TX = BALANCE.provisional.ascension.trial;
const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), clear: () => m.clear(), key: (i: number) => [...m.keys()][i] ?? null, get length() { return m.size; } } as Storage; };
const save4 = (f: string): SaveData => { const s = newSaveData(f, 1); setForm(s, 't4:fire:physical'); return s; };
/** 이긴(진) 전투 한 판: 남은 체력 비율·해방 게이지·리스크를 적은 상태 */
const fought = (s: SaveData, won: boolean, hp = 0.5, gauge = 40, risk = 0): CombatState => {
  const params = {};
  trialCarryTo(s, params);
  const c = createCombat(1, { enemy: ASCENSION_FOE, params });
  c.status = won ? 'won' : 'lost';
  c.player.hp = won ? c.player.maxHp * hp : 0;
  c.liberation.gauge = gauge;
  c.riskGained = risk;
  return c;
};
const fake = (s: SaveData): number => { const t = s.evolution.trial!; return Array.from({ length: t.spots }, (_, i) => i).find((i) => i !== t.answer && !t.gone.includes(i))!; };
const beat = (s: SaveData, spot: number, hp = 0.5) => { expect(enterTrialBattle(s, spot, 7)).toBe(true); return recordTrialBattle(s, fought(s, true, hp), 2); };

describe('배치와 정답', () => {
  it('12개 중 진짜는 정확히 1개, 도전마다 자리가 바뀌고 12자리가 다 나온다', () => {
    const seen = new Set<number>();
    for (let seed = 0; seed < 400; seed++) {
      const t = newTrial(seed * 7919, 0, 0);
      expect(t.spots).toBe(12);
      const real = Array.from({ length: 12 }, (_, i) => trialSense({ ...t, fights: 5 }, i)).filter((x) => x === 'real');
      expect(real).toHaveLength(1);
      seen.add(t.answer);
    }
    expect(seen.size).toBe(12);
  });
  it('누르는 범위(84px)가 안 겹치고, 배치·그림은 정답을 모른 채 시드로만 정해진다', () => {
    for (let seed = 0; seed < 200; seed++) {
      const a = trialLayout(seed, 12, 14);
      expect(a).toEqual(trialLayout(seed, 12, 14));
      for (let i = 1; i < a.length; i++) expect((a[i]!.x - a[i - 1]!.x) * 12 * TRIAL_CELL).toBeGreaterThanOrEqual(84 - 1e-6);
      expect(new Set(a.map((p) => p.art)).size).toBe(12); // 칼 12자루가 모두 다른 모양
    }
  });
  it('내 칼과 같은 그림은 필드에 없고, 남은 그림이 12개 이상이며 파일이 있다', () => {
    const S = getFaction('shinigami');
    const all = S.ascension.trial.swords!;
    for (const w of all) expect(artSrc(w.art), w.art).toBeTruthy();
    for (const f of [null, ...Object.keys(S.weaponFormArt ?? {})]) expect(trialSwords(S, f).length, String(f)).toBeGreaterThanOrEqual(12);
    const s = save4('shinigami');
    const t = newTrial(5, 0, 0);
    expect(all).toContain(trialSpotSword(S, s, t, 3));
    expect(trialSpotSword(getFaction('hollow'), s, t, 3)).toBeNull();
    expect(ART_FILES).toContain('char-transcendent-aizen.png');
    for (const f of FACTIONS) expect(sceneBg(f.ascension.trial.scene, '/')).toBeTruthy();
  });
});

describe('문구', () => {
  it('사용자 문구 그대로', () => {
    const [h, s] = [getFaction('hollow').ascension.trial, getFaction('shinigami').ascension.trial];
    expect([s.same, s.hint, s.real, s.fake]).toEqual(['익숙한 영압이 느껴진다...', '참백도의 영압이 더 강하게 느껴진다.', '분명한 참백도의 영압이다!', '자세히 느껴보니 처음 겪는 낯선 영압이다.']);
    expect([h.same, h.hint, h.real, h.fake]).toEqual(['아이젠의 영압이 느껴진다...', '아이젠의 영압이 더 강하게 느껴진다.', '분명한 아이젠의 영압이다!', '자세히 보니 이질적인 영압이다.']);
    for (const f of FACTIONS) expect(ascensionIntroLines(f).join()).toMatch(/12.*10%.*3번/);
  });
  it('전투 5번 전에는 진짜·가짜가 같고, 5번을 마치면 갈린다. 안내는 한 번', () => {
    const s = save4('shinigami');
    const t = beginTrial(s, 11)!;
    for (let n = 0; n < 5; n++) {
      expect(trialSense(t, t.answer)).toBe('same');
      expect(trialSense(t, fake(s))).toBe('same');
      expect(trialHintDue(t)).toBe(false);
      beat(s, fake(s));
    }
    expect(trialHintDue(t)).toBe(true);
    t.hinted = true;
    expect(trialHintDue(t)).toBe(false);
    expect(trialSense(t, t.answer)).toBe('real');
    expect(trialSense(t, fake(s))).toBe('fake');
  });
});

describe('이어지는 값', () => {
  it('가짜를 이기면 최대 체력의 10% 회복(넘치지 않음)·그 자리는 사라진다', () => {
    const s = save4('hollow');
    const t = beginTrial(s, 3)!;
    const f = fake(s);
    expect(beat(s, f, 0.5)).toEqual({ kind: 'fake', spot: f });
    expect(t.hp).toBeCloseTo(0.6);
    expect(t.gone).toEqual([f]);
    expect(enterTrialBattle(s, f, 1)).toBe(false);
    beat(s, fake(s), 0.97);
    expect(t.hp).toBe(1);
  });
  it('체력·해방 게이지·리스크가 다음 전투의 시작값이 된다', () => {
    const s = save4('hollow');
    s.nest.risk = 10;
    const t = beginTrial(s, 3)!;
    enterTrialBattle(s, fake(s), 1);
    recordTrialBattle(s, fought(s, true, 0.3, 55, 4), 2);
    const p: Parameters<typeof applyTrialCarry>[0] = {};
    applyTrialCarry(p, t);
    expect(p.playerStartHpFraction).toBeCloseTo(0.4);
    expect(p.liberationStartGauge).toBe(55);
    expect(p.riskStart).toBeCloseTo(14);
    const c = createCombat(1, { enemy: ASCENSION_FOE, params: p });
    expect(c.player.hp / c.player.maxHp).toBeCloseTo(0.4);
    expect(c.liberation.gauge).toBe(55);
  });
});

describe('소모품 = 도전 전체 3번', () => {
  it('한 전투에서도 남은 만큼, 합계 3번까지. 가진 것이 준다', () => {
    const s = save4('hollow');
    const id = BATTLE_ITEM_IDS[0]!;
    s.shared.items[id] = 5;
    const t = beginTrial(s, 3)!;
    enterTrialBattle(s, fake(s), 1);
    spendTrialItem(s, id);
    spendTrialItem(s, id);
    recordTrialBattle(s, fought(s, true), 2);
    expect(t.itemsLeft).toBe(1);
    enterTrialBattle(s, fake(s), 1);
    for (let i = 0; i < 4; i++) spendTrialItem(s, id);
    expect(t.itemsLeft).toBe(0);
    expect(s.shared.items[id]).toBe(2);
  });
});

describe('끝', () => {
  it('진짜를 이기면 해금(옛 보스전과 같은 처리), 도전이 지워진다', () => {
    for (const f of FACTIONS) {
      const s = save4(f.id);
      const t = beginTrial(s, 3)!;
      beat(s, fake(s));
      expect(beat(s, t.answer)).toEqual({ kind: 'cleared' });
      expect(s.evolution.ascended).toBe(true);
      expect(s.evolution.trial).toBeUndefined();
      expect(s.runLog.ascensions).toHaveLength(1);
      expect(s.runLog.ascensions![0]).toMatchObject({ won: true, fights: 2 });
      expect(beginTrial(s, 4)).toBeNull();
    }
  });
  it('한 번 지면 실패 — 해금 없음, 다음엔 새 도전', () => {
    const s = save4('hollow');
    const t = beginTrial(s, 3)!;
    beat(s, fake(s));
    enterTrialBattle(s, fake(s), 1);
    expect(recordTrialBattle(s, fought(s, false), 2)).toEqual({ kind: 'failed' });
    expect(s.evolution.ascended).toBeFalsy();
    expect(s.evolution.trial).toBeUndefined();
    expect(s.runLog.ascensions![0]).toMatchObject({ won: false });
    const n = beginTrial(s, 99)!;
    expect(n).not.toBe(t);
    expect([n.fights, n.hp, n.itemsLeft, n.gone.length]).toEqual([0, 1, TX.items, 0]);
  });
  it('그만두기(필드·전투) = 실패, 사망 판정 없음', () => {
    for (const inBattle of [false, true]) {
      const s = save4('hollow');
      s.nest.collapsed = true;
      beginTrial(s, 3);
      if (inBattle) {
        enterTrialBattle(s, fake(s), 1);
        const c = fought(s, true);
        c.status = 'playing';
        forfeitCombat(c);
        recordTrialBattle(s, c, 2, true);
      } else quitTrial(s, 2);
      expect(s.evolution.trial).toBeUndefined();
      expect(s.runLog.ascensions![0]).toMatchObject({ won: false, quit: true });
      expect(s.nest.dead).toBeFalsy();
    }
  });
});

describe('저장·이어하기', () => {
  it('필드에서 끄면 그대로, 전투 중에 끄면 소모품을 되돌리고 그 전투부터', () => {
    const s = save4('shinigami');
    const id = BATTLE_ITEM_IDS[0]!;
    s.shared.items[id] = 3;
    s.shared.battleItem = id;
    beginTrial(s, 21);
    beat(s, fake(s), 0.4);
    const st = mem();
    writeSave(st, s);
    const a = loadSave(st)!;
    expect(a.evolution.trial).toEqual(s.evolution.trial);
    expect(resumeTrial(a, 5)?.battle).toBeNull();
    const spot = fake(a);
    enterTrialBattle(a, spot, 77);
    spendTrialItem(a, id);
    writeSave(st, a);
    const b = loadSave(st)!;
    expect(b.shared.items[id]).toBe(2);
    const t = resumeTrial(b, 6)!;
    expect(t.battle).toMatchObject({ spot, seed: 77 });
    expect([b.shared.items[id], t.itemsLeft, t.fights]).toEqual([3, 3, 1]);
  });
  it('깨진 도전은 버린다', () => {
    const t = newTrial(1, 0, 0);
    expect(parseTrial(t)).toBe(t);
    for (const bad of [null, {}, { ...t, answer: 12 }, { ...t, gone: [t.answer] }, { ...t, hp: 0 }, { ...t, itemsLeft: -1 }]) expect(parseTrial(bad)).toBeNull();
  });
});

describe('상대', () => {
  it('두 종족이 같은 능력치·행동, 진짜가 가짜보다 세다. 이름만 종족 설정', () => {
    for (const real of [true, false]) {
      const [h, s] = ['hollow', 'shinigami'].map((f) => ({ ...trialEnemy(real, getFaction(f).ascension.foe), name: null }));
      expect(h).toEqual(s);
    }
    expect(trialEnemy(true, 'x').hpInAttacks).toBeGreaterThan(trialEnemy(false, 'x').hpInAttacks);
    expect(trialEnemy(true, 'x').attackInAttacks).toBeGreaterThan(trialEnemy(false, 'x').attackInAttacks);
  });
  it('상대 사신의 무기 = 칼마다 데이터 자리(swords[].weapon), 그림이 없으면 기본 칼', () => {
    const base = foeArtOf('ascension-sword')!;
    expect(base.rig?.look).toBe('shinigami-base');
    expect(foeArtOf('ascension-sword', '아직-없는-칼')).toEqual(base);
  });
});

describe('칼 색 (사용자 2026-12-31 "칼날이랑 손잡이 색 전부 달라야한다")', () => {
  const S = getFaction('shinigami');
  it('한 도전의 12자루는 칼날 색도 손잡이 색도 겹치지 않는다', () => {
    for (let seed = 0; seed < 100; seed++) {
      const s = save4('shinigami');
      const picked = Array.from({ length: 12 }, (_, i) => trialSpotSword(S, s, newTrial(seed, 0, 0), i)!);
      expect(new Set(picked.map((w) => w.blade)).size).toBe(12);
      expect(new Set(picked.map((w) => w.art.split('.')[3])).size).toBe(12); // weapon.katana.<칼날 모양>.<손잡이 색>.<코등이>
    }
  });
  it('칼날 색띠는 데이터에 있고 값도 서로 다르다', () => {
    const ramps = S.ascension.trial.swords!.map((w) => BLADE_RAMPS[w.blade]!);
    expect(ramps.every((r) => r?.length === 3)).toBe(true);
    for (const at of [0, 1, 2]) expect(new Set(ramps.map((r) => r[at])).size).toBe(ramps.length);
  });
  it('칼날 몸만 칠하고 손잡이 쪽·날 빛은 그대로', () => {
    const px = (x: number, c: number[]) => { const d = new Uint8ClampedArray(212 * 4); d.set([...c, 255], x * 4); return d; };
    const at = (d: Uint8ClampedArray, x: number) => [...d.slice(x * 4, x * 4 + 3)];
    const body = px(100, [0x18, 0x1c, 0x24]), grip = px(30, [0x18, 0x1c, 0x24]), edge = px(100, [0xff, 0xff, 0xff]);
    for (const d of [body, grip, edge]) paintBlade(d, 212, BLADE_RAMPS.teal!);
    expect([at(body, 100), at(grip, 30), at(edge, 100)]).toEqual([[0x17, 0x4f, 0x48], [0x18, 0x1c, 0x24], [255, 255, 255]]);
  });
});
