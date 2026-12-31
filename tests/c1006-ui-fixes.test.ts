// C.1006 (GDD 6-7·7-4·8-1·8-5): 훈련 인형 종족 글자 · 도감 조건 글 길이 · 성장 결과 전투력
import { describe, expect, it } from 'vitest';
import { ENEMIES, PRACTICE_DUMMY } from '../src/data/enemies';
import { FORM_TABLE, formHint } from '../src/data/evolution';
import { FACTIONS } from '../src/data/factions';
import { withArenaStats } from '../src/engine/testMode';
import { newSaveData, recordExpedition } from '../src/game';
import { createExpedition, playExpedition } from '../src/engine/expedition';
import { combatPowerOfSave, growthPowerOf } from '../src/home';

describe('C.1006', () => {
  it('종족 글자를 감추는 적은 훈련 인형뿐이고 창 수치를 바꿔도 이어진다 (종족 데이터는 그대로)', () => {
    expect(PRACTICE_DUMMY.hideRace).toBe(true);
    expect(PRACTICE_DUMMY.race).toBeTruthy();
    expect(withArenaStats(PRACTICE_DUMMY, { hpAttacks: 5, attackAttacks: 1, attackSeconds: 2 } as Parameters<typeof withArenaStats>[1]).hideRace).toBe(true);
    expect(ENEMIES.filter((e) => e.hideRace)).toEqual([]);
  });
  it('도감 조건 글: 괄호 없음 · 상세 창 두 줄 안(38자 — 844×390 실측에서 37자가 2줄) · 데이터 숫자 그대로', () => {
    for (const f of FACTIONS) for (const form of FORM_TABLE) {
      const h = formHint(form, f.id);
      expect(h, `${f.id} ${form.id}`).not.toMatch(/[()]/);
      expect(h.length, h).toBeLessThanOrEqual(38);
    }
  });
  it.each(FACTIONS.map((f) => f.id))('%s 성장 전투력: 흡수 전 = 그대로 · 흡수 뒤 = 정산하고 방에서 보는 전투력', (fid) => {
    const s = newSaveData(fid, 0);
    const exp = createExpedition({ factionId: fid, seed: 5000, runId: 1, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id: '1-1', diff: 'normal' }, branch: { auto: true } });
    const before = growthPowerOf(s, exp);
    expect(before.from).toBe(before.to);
    playExpedition(exp, { returnAfterLap: 1, absorb: 'absorb', absorbWanted: () => true });
    const now = combatPowerOfSave(s), p = growthPowerOf(s, exp);
    expect(p.from).toBe(now);
    expect(combatPowerOfSave(s)).toBe(now); // 세이브를 건드리지 않는다
    recordExpedition(s, exp, 0, { holdEvolution: true });
    expect(p.to).toBe(combatPowerOfSave(s));
    expect(p.to).toBeGreaterThan(p.from);
  });
});
