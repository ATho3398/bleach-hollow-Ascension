// C.877 (GDD 9-4 v6.590): 펫 자리 몸 형태별 — 사용자 2026-12-15 "펫 배치도구 ㅇㅇ" · 12-14 "내가 잡아놓은대로 하면 되는데"
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import place from '../src/data/pets/place.json';
import { PET_BODY_FORMS, petBodyFormOf, petFormPlace, PET_PLACES } from '../src/data/pets';
import humanoid from '../src/data/art/rig/humanoid.json';

describe('펫 몸 형태 (place.json bodyForms)', () => {
  it('형태 = 호로형·인간형, 무대 키(refTall) 양수', () => {
    expect(Object.keys(PET_BODY_FORMS.labels)).toEqual(['hollow', 'humanoid']);
    for (const f of Object.keys(PET_BODY_FORMS.labels)) expect(PET_BODY_FORMS.refTall[f]).toBeGreaterThan(50);
  });
  it('종이인형 몸 → 형태: 덩치·길리안·짐승·뱀 = 호로형, 사신·아란칼 몸 = 인간형', () => {
    expect(petBodyFormOf('humanoid/hb')).toBe('hollow');
    expect(petBodyFormOf('humanoid/hd')).toBe('hollow');
    expect(petBodyFormOf('beast/ref')).toBe('hollow');
    expect(petBodyFormOf('serpent/ref')).toBe('hollow');
    expect(petBodyFormOf('humanoid/shinigami')).toBe('humanoid');
    expect(petBodyFormOf('humanoid/arrancar_f')).toBe('humanoid');
    expect(petBodyFormOf('ichigo/parts')).toBe('humanoid');
    expect(petBodyFormOf(null, 'char-transcendent-aizen')).toBe('humanoid');
    expect(petBodyFormOf(null, 'unknown-art')).toBeNull();
    expect(petBodyFormOf('unknown-rig/x')).toBeNull();
  });
  it('사람형 뼈대의 모든 몸이 어느 형태로든 판정된다 (새 몸이 오면 byRig 에 넣어야 함)', () => {
    const bodies = new Set(Object.values((humanoid as { looks: Record<string, { body: string }> }).looks).map((l) => l.body));
    for (const b of bodies) expect(petBodyFormOf(`humanoid/${b}`), b).not.toBeNull();
  });
  it('형태 값이 없으면 null = 자동 자리 (지금 place.json 은 형태 값 없음 — 사용자가 도구에서 잡는다)', () => {
    for (const k of Object.keys(PET_PLACES)) expect(petFormPlace(k, 'hollow')).toBeNull();
    expect(petFormPlace('pet.kon', null)).toBeNull();
  });
  it('종족 분기 없음: 몸 형태 판정·자리 코드에 종족 id 문자열이 없다', () => {
    const src = readFileSync('src/ui/bha/pet.ts', 'utf8');
    expect(src).not.toMatch(/=== '(hollow|shinigami)'/);
    expect(JSON.stringify(place.bodyForms)).not.toMatch(/shinigami/);
  });
});
