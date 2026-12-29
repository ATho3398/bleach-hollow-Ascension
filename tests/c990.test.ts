// C.990 (GDD 9-1): 진화체마다 다른 코등이 · 손잡이 끈 색 (사용자 2026-12-29 "모든 칼의 코등이는 달라야해 … 손잡이는 색만 … 불+물리 사신과 호로는 달라야해",
// "금색 중 절반은 은색으로 … 은색은 호로, 금색은 사신", "눈은 허무 진화체 독은 벌레모양"). 배정은 임시(provisional) — docs/design/tsuba/v3.json · docs/design/tsuka/tsuka-colors.json.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FORM_TABLE } from '../src/data/evolution';
import { getFaction } from '../src/data/factions';
import { mainArtKey, partArtKey } from '../src/ui/weaponView';

const FACTIONS = ['shinigami', 'hollow'] as const;
const file = (key: string) => new URL(`../public/art/${key.replace(/\./g, '-')}.png`, import.meta.url);
const v3 = JSON.parse(readFileSync(new URL('../docs/design/tsuba/v3.json', import.meta.url), 'utf8')) as { items: Record<string, { mat?: string; drop?: string }> };
const active = FORM_TABLE.filter((f) => !(f as { retired?: boolean }).retired).map((f) => f.id);
const fa = (id: (typeof FACTIONS)[number]) => getFaction(id).weaponFormArt!;
const tsubaNo = (k: string) => Number(/^weapon\.tsuba\.(\d+)$/.exec(k)?.[1]);

describe('진화체마다 코등이·손잡이', () => {
  it('은퇴 빼고 모든 진화체에 칼·코등이·손잡이가 있다', () => {
    for (const id of FACTIONS) expect(Object.keys(fa(id)).sort()).toEqual([...active].sort());
  });
  it('모든 칼의 코등이가 다르다(두 종족 통틀어) · 메인 칼 그림 꼬리 = 그 코등이·끈 색', () => {
    const all = FACTIONS.flatMap((id) => Object.values(fa(id)).map((v) => v.guard!));
    expect(new Set(all).size).toBe(all.length);
    for (const id of FACTIONS) for (const v of Object.values(fa(id))) {
      expect(v.katana.endsWith(`.${v.handle!.split('.')[2]}.g${tsubaNo(v.guard!)}`), v.katana).toBe(true);
    }
  });
  it('같은 진화체라도 사신·호로 끈 색이 다르다', () => {
    for (const f of active) expect(fa('shinigami')[f]!.handle, f).not.toBe(fa('hollow')[f]!.handle);
  });
  it('코등이 재질: 사신 = 금, 호로 = 은 (견본 재질 3장 제외) · 폐기한 번호는 안 씀', () => {
    const want = { shinigami: 'gold', hollow: 'silver' } as const;
    for (const id of FACTIONS) for (const v of Object.values(fa(id))) {
      const e = v3.items[tsubaNo(v.guard!)]!;
      expect(e.drop, v.guard).toBeUndefined();
      if (e.mat !== 'keep') expect(e.mat, v.guard).toBe(want[id]);
    }
  });
  it('모양 주제: 허무 = 눈(55·57) · 호로 독 = 풍뎅이(39)', () => {
    expect(tsubaNo(fa('shinigami')['h4:void']!.guard!)).toBe(55);
    expect(tsubaNo(fa('hollow')['h4:void']!.guard!)).toBe(57);
    expect(tsubaNo(fa('hollow')['t4:poison:special']!.guard!)).toBe(39);
  });
  it('그림 파일: 코등이 = 움직이는 PNG(반짝) · 손잡이 = 정지 그림 · 확대 칸은 진화체 그림', () => {
    for (const id of FACTIONS) for (const v of Object.values(fa(id))) {
      for (const k of [v.katana, v.guard!, v.handle!]) expect(existsSync(file(k)), k).toBe(true);
      expect(readFileSync(file(v.guard!)).includes(Buffer.from('acTL')), v.guard).toBe(true);
      expect(readFileSync(file(v.handle!)).includes(Buffer.from('acTL')), v.handle).toBe(false);
    }
    const s = getFaction('shinigami');
    expect(partArtKey(s, 'guard', 'h4:void')).toBe('weapon.tsuba.55');
    expect(partArtKey(s, 'handle', 'h4:void')).toBe(fa('shinigami')['h4:void']!.handle);
    expect(partArtKey(s, 'guard', null)).toBe('weapon.guard'); // 진화체 없음 = 공용 코등이
    expect(mainArtKey(s, 'h4:void')).toBe(fa('shinigami')['h4:void']!.katana);
  });
});
