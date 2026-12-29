// 각인·펫 화면 = 장비 탭과 같은 착용 틀 (GDD 9-1·9-3·9-4): 공용 부품을 세 화면이 같이 쓰고, 각인석 전투력 ▲▼ 는 실제 착용 뒤 전투력과 같다
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FACTIONS } from '../src/data/factions';
import { engravePowerProbe } from '../src/gearPower';
import { newSaveData, type SaveData } from '../src/game';
import { combatPowerOfSave } from '../src/home';
import { setEngrave } from '../src/weapon';

const read = (f: string): string => readFileSync(`src/ui/${f}.ts`, 'utf8');
const saveWith = (fid: string): SaveData => {
  const s = newSaveData(fid, 1000);
  s.shared.unlocks = { ...s.shared.unlocks, weapon: 1 };
  s.weapon.engraves = ['eg:atk:normal', null, 'eg:aspd:epic'];
  s.shared.engraves = { 'eg:atk:legendary:3': 1, 'eg:atk:normal': 1, 'eg:int:rare': 2 };
  return s;
};

describe('각인석 전투력 변화', () => {
  for (const f of FACTIONS) it(`${f.id}: 미리 셈 = 실제로 착용한 뒤 전투력 · 세이브는 안 바뀐다`, () => {
    const s = saveWith(f.id);
    const before = JSON.stringify(s);
    const p = engravePowerProbe(s);
    expect(p.now).toBe(combatPowerOfSave(s));
    const want = [0, 1, 2].map((slot) => p.at('eg:atk:legendary:3', slot));
    expect(JSON.stringify(s)).toBe(before);
    [0, 1, 2].forEach((slot) => {
      const t = saveWith(f.id);
      expect(setEngrave(t, slot, 'eg:atk:legendary:3')).toBe(true);
      expect(combatPowerOfSave(t)).toBe(want[slot]);
    });
    expect(want[1]).toBeGreaterThan(p.now);
    expect(p.best('eg:atk:legendary:3')).toEqual({ slot: want.indexOf(Math.max(...want)), delta: Math.max(...want) - p.now });
  });
  it('같은 각인석이 든 칸은 고르지 않는다 — 모든 칸이 같으면 null', () => {
    const s = saveWith(FACTIONS[0]!.id);
    expect(engravePowerProbe(s).best('eg:atk:normal')!.slot).not.toBe(0);
    s.weapon.engraves = ['eg:atk:normal', 'eg:atk:normal', 'eg:atk:normal'];
    expect(engravePowerProbe(s).best('eg:atk:normal')).toBeNull();
  });
});

describe('공용 착용 부품', () => {
  it('장비·각인·펫 화면이 칸·인형 틀·바둑판·아래 줄을 wear.ts 에서만 만든다', () => {
    for (const f of ['equipView', 'engraveWear', 'petView']) {
      const src = read(f);
      for (const part of ['wearSlot(', 'wearCol(', 'wearFigure(', 'wearLeft(', 'wearRight(', 'wearFoot(', 'wearCard(', 'wearKeys(', 'wearRestore(']) expect(src, `${f} ${part}`).toContain(part);
      expect(src).not.toMatch(/h\('(button|div)', [`']bha-eq(slot|doll|col|figure|right|foot)\b/);
    }
  });
  it('각인석·펫 특성 상세 창 = 같은 착용 버튼, 비교 = 장비와 같은 비교 창', () => {
    for (const f of ['engraveWear', 'petTraitPick']) {
      expect(read(f)).toContain('wearItemActions({');
      expect(read(f)).toContain('openCompare({');
    }
    expect(read('gearCompare')).toContain('openCompare({');
  });
  it("착용 화면 글은 착용/해제 — '장착'·'빼기'·'끼우' 없음", () => {
    for (const f of ['engraveWear', 'engraveView', 'petView', 'petTraitPick', 'bha/wear', 'bha/compareBox']) {
      const code = read(f).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
      expect(code, f).not.toMatch(/장착|끼우|빼기 —/);
    }
  });
});
