// C.922 (GDD 9-1 v6.639): 진화체 전용 칼 — 특수 칼날을 특정 진화체만 가짐(종족 설정 weaponFormArt, 임시 배정).
// 칼 색 = 종족(먹색 사신 · 흰색 호로), 종족마다 60% 히든 · 나머지 일반, 같은 무늬가 같은 진화체에 겹치지 않음. 메인 칼은 크게 휘면 배율을 줄여 자리에 맞춤.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { findArtFile } from '../src/data/art/files';
import { FORM_TABLE } from '../src/data/evolution';
import { getFaction } from '../src/data/factions';
import { parseFactionConfig } from '../src/engine/faction';
import { KATANA_ARTS, KATANA_FIELD, katanaLayout, katanaSpotY, mainArtKey, partArtKey } from '../src/ui/weaponView';

const FACTIONS = ['shinigami', 'hollow'] as const;
const PATTERNS = ['notare', 'gunome', 'midare', 'damascus', 'hi'];
const file = (key: string) => new URL(`../public/art/${key.replace(/\./g, '-')}.png`, import.meta.url);
// C.990: 메인 칼 키 꼬리 .<끈 색>.g<코등이 번호> · 전용 칼날이 없는 진화체는 blade 없음(종족 기본 칼날)
const variant = (key: string) => /^weapon\.(?:katana|blade)\.(dark|white)(?:-(\w+))?(?:\.[a-z]+\.g\d+)?$/.exec(key)!;
const special = (id: (typeof FACTIONS)[number]) => Object.fromEntries(Object.entries(getFaction(id).weaponFormArt!).filter(([, v]) => v.blade)) as Record<string, { katana: string; blade: string }>;

describe('진화체 전용 칼 배정 (종족 설정 weaponFormArt)', () => {
  it('진화체 id 는 진화표에 있는 것(은퇴 제외) · 칼 색 = 종족 기본 칼 색 · 메인 칼과 칼날 칸이 같은 변주', () => {
    const forms = new Map(FORM_TABLE.map((f) => [f.id, f]));
    for (const id of FACTIONS) {
      const fa = getFaction(id).weaponFormArt!, color = /\.(dark|white)$/.exec(getFaction(id).weaponArt!)![1];
      expect(Object.keys(fa).length).toBeGreaterThan(0);
      for (const [form, { katana, blade }] of Object.entries(fa)) {
        expect(forms.has(form), form).toBe(true);
        expect((forms.get(form) as { retired?: boolean }).retired).toBeFalsy();
        const k = variant(katana);
        expect(k[1], katana).toBe(color);
        if (!blade) { expect(k[2], katana).toBeUndefined(); continue; }
        const b = variant(blade);
        expect(b[1]).toBe(color);
        expect(k[2]).toBe(b[2]);
      }
    }
  });
  it('한 종족 안에서 칼날 하나 = 진화체 하나 · 60%(반올림) 히든 · 나머지 일반', () => {
    const hidden = new Set(FORM_TABLE.filter((f) => f.hidden).map((f) => f.id));
    for (const id of FACTIONS) {
      const e = Object.entries(special(id)), vs = e.map(([, v]) => variant(v.katana)[2]);
      expect(new Set(vs).size).toBe(vs.length);
      expect(e.filter(([f]) => hidden.has(f)).length).toBe(Math.round(e.length * 0.6));
    }
  });
  it('무늬 변주는 두 종족에 다 있되 같은 무늬가 같은 진화체에 겹치지 않음 · 모양 변주는 한 종족에만', () => {
    const s = special('shinigami'), h = special('hollow');
    const sv = (fa: typeof s) => Object.entries(fa).map(([f, v]) => [f, variant(v.katana)[2]] as const);
    for (const p of PATTERNS) {
      const a = sv(s).find(([, v]) => v === p)!, b = sv(h).find(([, v]) => v === p)!;
      expect(a && b, p).toBeTruthy();
      expect(a[0]).not.toBe(b[0]);
    }
    const shapes = (fa: typeof s) => sv(fa).map(([, v]) => v).filter((v): v is string => !!v && !PATTERNS.includes(v));
    expect(shapes(s).filter((v) => shapes(h).includes(v))).toEqual([]);
  });
  it('그림 파일이 다 있고(움직이는 PNG) 메인 칼 그림은 katanaArt.json 에 크기·상자가 있다', () => {
    for (const id of FACTIONS) for (const { katana, blade, guard } of Object.values(getFaction(id).weaponFormArt!)) {
      for (const k of [katana, blade, guard]) {
        if (!k) continue;
        expect(existsSync(file(k)), k).toBe(true);
        expect(readFileSync(file(k)).includes(Buffer.from('acTL'))).toBe(true);
        expect(findArtFile(k, [`${k.replace(/\./g, '-')}.png`])).toBe(`art/${k.replace(/\./g, '-')}.png`);
      }
      const m = KATANA_ARTS[katana]!;
      const b = readFileSync(file(katana));
      expect([b.readUInt32BE(16), b.readUInt32BE(20)]).toEqual([m.w, m.h]);
    }
  });
  it('지금 진화체에 전용 칼이 있으면 그 칼, 없으면 종족 기본 칼 (코드에 종족 분기 없음)', () => {
    const f = getFaction('hollow');
    expect(mainArtKey(f, 'h4:hunter')).toMatch(/^weapon\.katana\.white-samo\.[a-z]+\.g\d+$/);
    expect(partArtKey(f, 'blade', 'h4:hunter')).toBe('weapon.blade.white-samo');
    expect(mainArtKey(f, 't4:water:physical')).toMatch(/^weapon\.katana\.white\.[a-z]+\.g\d+$/);
    expect(partArtKey(f, 'blade', 't4:water:physical')).toBe('weapon.blade.white');
    expect(mainArtKey(f, 't4:kyo:mixed')).toBe('weapon.katana.white'); // 은퇴 진화체 = 종족 기본 칼
    expect(partArtKey(f, 'guard', 'h4:hunter')).not.toBe(partArtKey(f, 'guard')); // C.990 진화체마다 코등이
    expect(readFileSync(new URL('../src/ui/weaponView.ts', import.meta.url), 'utf8')).not.toMatch(/=== '(hollow|shinigami)'/);
  });
  it('검사: weaponFormArt 모양이 틀리면 오류', () => {
    const raw = JSON.parse(readFileSync(new URL('../src/data/factions/hollow.json', import.meta.url), 'utf8'));
    expect(() => parseFactionConfig({ ...raw, weaponFormArt: { 'h4:hunter': { blade: 'x' } } })).toThrow(/weaponFormArt/);
    expect(() => parseFactionConfig({ ...raw, weaponFormArt: { 'h4:hunter': { katana: 'x', guard: 3 } } })).toThrow(/weaponFormArt/);
  });
});

describe('메인 칼 배율·자리 (katanaLayout)', () => {
  it('기본 칼 = 3배 · 축 128 · 필드 196 그대로', () => {
    for (const k of ['weapon.katana.dark', 'weapon.katana.white']) expect(katanaLayout(KATANA_ARTS[k]!)).toEqual({ k: 3, axis: KATANA_FIELD.axis, fieldH: KATANA_FIELD.h });
  });
  it('모든 칼이 카드 아래(68px)부터 칸 안에 들어가고, 크게 휜 칼(7자·초승달)은 2배 · 곧게 편 사모는 3배', () => {
    for (const [key, m] of Object.entries(KATANA_ARTS)) {
      const { k, axis, fieldH } = katanaLayout(m);
      expect(axis - (m.axis - m.box[1]) * k, key).toBeGreaterThanOrEqual(KATANA_FIELD.top);
      expect(axis + (m.box[3] - m.axis + 1) * k, key).toBeLessThanOrEqual(fieldH);
      expect(fieldH - KATANA_FIELD.h, key).toBeLessThanOrEqual(30); // 무기 능력 칸을 너무 많이 먹지 않음
      if (/-(seven|crescent)(\.|$)/.test(key)) expect(k, key).toBe(2);
      if (/-samo(\.|$)/.test(key)) expect(k, key).toBe(3); // C.927 곧게 편 사모
    }
  });
  it('휜 칼의 부위 점은 칼 위(그 열의 그림 안)', () => {
    const m = KATANA_ARTS['weapon.katana.dark-crescent']!;
    const y = katanaSpotY(m, 'engrave');
    expect(y).toBeLessThan(m.axis - 20); // C.927 초승달 = 칼날 쪽(위)으로 휨
    expect(katanaSpotY(KATANA_ARTS['weapon.katana.dark-seven']!, 'engrave')).toBeGreaterThan(m.axis + 20);
  });
});
