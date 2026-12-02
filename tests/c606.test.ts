// C.606 (GDD 15-2 v6.318 → v6.322, 사용자 2026-12-02 "참백도 수련이랑, 만해 구상화로 해. 그리고 지금 바스트로데 모델은, 일단 아란칼 모델로 넣어놔."):
// ① 사신 승급 이름 = 만해 구상화(미니게임 수련 이름 '참백도 수련'은 그대로) ② 호로 4단계(바스트로데) 외형 = 임시로 아란칼 모델(arrancar-base, 여성 -f), genderLookFromTier 5 → 4.
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { getFaction } from '../src/data/factions';
import { charArt } from '../src/data/art/manifest';
import { tierLookTiers } from '../src/data/skins';
import { roomOf } from '../src/engine/faction';
import { setActiveGender, usesFemaleLook } from '../src/engine/gender';
import { testEvolveNext } from '../src/engine/testMode';
import { artTierIndexOf, newSaveData } from '../src/game';
import { heroArtOf } from '../src/ui/bha/battle';
import { evolvedArtOf } from '../src/ui/evolvedArt';

const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});

describe('① 사신 승급 이름 = 만해 구상화', () => {
  it('종족 설정 ascension.name·컷인 문구', () => {
    const A = getFaction('shinigami').ascension;
    expect(A.name).toBe('만해 구상화');
    expect(A.cutin).toContain('만해 구상화');
    expect(getFaction('hollow').ascension.name).toBe('아란칼화');
  });
  it('src 어디에도 옛 이름 "참백도 구상화"가 없다 (화면 글자·주석 전부)', () => {
    const hits = walk('src').filter((p) => /\.(ts|json)$/.test(p) && readFileSync(p, 'utf8').includes('참백도 구상화'));
    expect(hits).toEqual([]);
  });
  it('미니게임 수련 이름 "참백도 수련"은 그대로', () => {
    expect(JSON.stringify(getFaction('shinigami'))).toContain('참백도 수련');
  });
});

describe('② 바스트로데(4단계) = 임시 아란칼 모델', () => {
  it('genderLookFromTier: 호로 4 (사신 1 그대로)', () => {
    expect(getFaction('hollow').genderLookFromTier).toBe(4);
    expect(getFaction('shinigami').genderLookFromTier).toBe(1);
    expect(usesFemaleLook('female', 3, 4)).toBe(true);
    expect(usesFemaleLook('female', 2, 4)).toBe(false);
  });
  it('4단계 그림 = arrancar-base(남) · arrancar-base-f(여), 3단계(아쥬커스 전) 기본 그림은 남녀 같음', () => {
    const fb = roomOf(getFaction('hollow')).characterArt;
    expect(charArt('hollow', 3, fb, '/', undefined, undefined, null, undefined, 'male').rig?.look).toBe('arrancar-base');
    expect(charArt('hollow', 3, fb, '/', undefined, undefined, null, undefined, 'female').rig?.look).toBe('arrancar-base-f');
    expect(charArt('hollow', 4, fb, '/', undefined, undefined, null, undefined, 'female').rig?.look).toBe('arrancar-base-f');
    expect(charArt('hollow', 2, fb, '/', undefined, undefined, null, undefined, 'female')).toEqual(charArt('hollow', 2, fb, '/', undefined, undefined, null, undefined, 'male'));
  });
  it('스킨 목록의 단계 모델 4(바스트로데) = 아란칼 모델', () => {
    const t4 = tierLookTiers('hollow').find((t) => t.tier === 4);
    expect(t4?.name).toBe('바스트로데');
    expect(charArt('hollow', 3, '', '/', undefined, undefined, 'tier:4:f').rig?.look).toBe('arrancar-base-f');
    expect(charArt('hollow', 3, '', '/', undefined, undefined, 'tier:4:m').rig?.look).toBe('arrancar-base');
  });
  for (const gender of ['male', 'female'] as const) {
    it(`3→4단계 진화 결과 그림·전투 그림 = 아란칼 모델 (${gender}, 세이브 변환 없음 — 외형 고정값 없이 단계 그림으로)`, () => {
      setActiveGender(gender);
      const s = newSaveData('hollow', 1);
      s.gender = gender;
      for (let t = 0; t < 3; t++) expect(testEvolveNext(s, 500 + t).ok).toBe(true);
      expect(s.evolution.tierIndex).toBe(3);
      expect(s.evolution.look ?? null).toBeNull();
      const want = gender === 'female' ? 'arrancar-base-f' : 'arrancar-base';
      expect(evolvedArtOf(roomOf(getFaction('hollow')), s).rig?.look).toBe(want);
      expect(heroArtOf(roomOf(getFaction('hollow')), 'hollow', artTierIndexOf(s), null).rig?.look).toBe(want);
      setActiveGender('male');
    });
  }
});
