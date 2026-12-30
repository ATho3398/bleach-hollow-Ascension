// 흡수 후보 카드 글 (GDD 8-3 v6.713, C.999): 카드 폭에 맞는 짧은 글 — 30자 이하 완결, 원래 설명은 안 건드림
import { describe, expect, it } from 'vitest';
import cardText from '../src/data/traits/cardText.json';
import { FACTIONS } from '../src/data/factions/index';
import { FORM_TABLE } from '../src/data/evolution/index';
import { TRAITS } from '../src/data/traits/index';
import { newBuild } from '../src/engine/absorb/index';
import { absorbCardDetail } from '../src/ui/buildPanel';

describe('흡수 후보 카드 글', () => {
  it('모든 종족·진화체·공격 블록에서 설명이 있고 30자 이하, 말줄임 없음', () => {
    for (const f of Object.values(FACTIONS)) for (const t of TRAITS.filter((x) => x.kind === 'skill' && x.role === 'attack')) for (const form of [null, ...FORM_TABLE.map((x) => x.id)]) {
      const { desc } = absorbCardDetail(f, newBuild(), t.id, form);
      expect(desc.length, `${f.id} ${t.id} ${form}: ${desc}`).toBeGreaterThan(0);
      expect(desc.length, `${f.id} ${t.id} ${form}: ${desc}`).toBeLessThanOrEqual(30);
      expect(desc).not.toMatch(/…|\n/);
    }
  });
  it('강화 값은 한 줄 값만 · 최대면 최대', () => {
    const f = Object.values(FACTIONS)[0]!;
    expect(absorbCardDetail(f, newBuild(), 't-fire-a').effect).toMatch(/^\+0% → \+[\d.]+%$/);
    expect(absorbCardDetail(f, { enhance: { fire: 100 } }, 't-fire-a').effect).toMatch(/^\+[\d.]+% 최대$/);
  });
  it('배정된 id 가 모두 실제 블록·진화체', () => {
    for (const id of Object.keys(cardText.traits)) expect(TRAITS.some((t) => t.id === id), id).toBe(true);
    for (const id of Object.keys(cardText.forms)) expect(FORM_TABLE.some((x) => x.id === id), id).toBe(true);
  });
});
