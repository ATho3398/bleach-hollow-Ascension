// 진화체 고유 블록 대응표 (GDD 8-7 v6.487 — 사용자 2026-12-09 "고유 블록이라는 거는 그러니까 모든 진화체가 다 갖고 있는 거야 …", 마스터AW 결정 provisional):
// 진화체 → (속성, 계열) → 바뀐 이름·기술. 세이브는 원래 블록 id 만 — 바뀐 모습은 지금 진화체에서 계산(환생하면 되돌아감), 강화·칸·출현표 몫은 원래 블록 그대로
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FORM_TABLE } from '../src/data/evolution';
import { buildCombatParams, gainTrait, newBuild, ownsTraitBlock } from '../src/engine/absorb';
import { applyEvolutionToParams, formBlockOfTrait, formBlockTarget, formBlockText, isFormBlock, newEvolution } from '../src/engine/evolution';
import { isFormBlockUse, physBodyOn, physSpawnSecondsOf, spawnTableOf, basicTimerPoolOf, blockPoolOf, createCombat, type CombatParams } from '../src/engine/combat';
import { getEnemy } from '../src/data/enemies';

const paramsOf = (formId: string, factionId: string, traits: string[] = []): CombatParams => {
  const b = newBuild();
  for (const id of traits) gainTrait(b, id);
  const p = buildCombatParams(b, factionId);
  applyEvolutionToParams(p, { ...newEvolution(), tierIndex: 4, formId }, factionId);
  return createCombat(1, { enemy: getEnemy('test-a'), params: p }).params;
};

describe('대응표: 진화체 → (속성, 계열)', () => {
  it('물공 6종 = 그 속성·물리 계열(호로 조 family-a · 사신 권 family-b), 노멀 물리 = 기본 공격 블록의 그 계열', () => {
    expect(formBlockTarget('t4:fire:physical', 'hollow')).toMatchObject({ element: 'fire', family: 'family-a', tech: 'phys' });
    expect(formBlockTarget('t4:fire:physical', 'shinigami')).toMatchObject({ element: 'fire', family: 'family-b', tech: 'phys' });
    expect(formBlockTarget('t4:normal:physical', 'hollow')).toMatchObject({ element: null, family: 'family-a', tech: 'phys' });
    expect(formBlockTarget('t4:blood:physical', 'hollow')).toMatchObject({ element: 'blood', tech: 'phys' });
  });
  it('허무형 = 허무 블록(오리지널 블록 속성, 계열 없음 — 속성만)', () => {
    expect(formBlockTarget('h4:void', 'hollow')).toMatchObject({ element: 'kyo', tech: 'original' });
    expect(formBlockTarget('h4:void', 'shinigami')).toMatchObject({ element: 'kyo', tech: 'original' });
  });
  // C.758 (사용자 2026-12-09 "일단 임의로 정해" — 마스터 임시 이름 38칸): t4 혼합·특수·독·히든 7종·실패형 4단계 = 이름만(names, 효과는 고유 능력 그대로)
  it('이름 표(names): 바뀌는 진화체 = 물공 6 + 허무형 + 이름 19 — 아르코이리스·3단계·옛 허무 혼합(retired)은 없음', () => {
    for (const id of ['h4:complete', 't3:fire', 'h3:fail', 'h3:passage']) expect(formBlockTarget(id, 'hollow'), id).toBeNull();
    const changed = FORM_TABLE.filter((f) => formBlockTarget(f.id, 'hollow')).map((f) => f.id);
    expect(changed).toHaveLength(26);
    expect(FORM_TABLE.filter((f) => formBlockTarget(f.id, 'shinigami')).map((f) => f.id)).toEqual(changed);
    expect(formBlockTarget('t4:fire:mixed', 'hollow')).toMatchObject({ element: 'fire', family: 'family-b', tech: 'name' });
    expect(formBlockTarget('h4:fusion:water+earth', 'shinigami')).toMatchObject({ element: 'water', family: 'family-a', tech: 'name' }); // 주속성 = 먼저 적힌 속성
    expect(formBlockTarget('h4:frenzy', 'hollow')).toMatchObject({ element: null, family: 'family-a', tech: 'name' }); // 속성 없음 = 기본 공격 블록
    expect(formBlockOfTrait('t4:fire:special', 'hollow', 't-fire-c')?.name).toBe('꾀는 불빛');
    expect(formBlockOfTrait('t4:water:mixed', 'shinigami', 't-water-a')?.name).toBe('백랑 가르기');
    // 이름 38개는 서로 다르고 물공·특수 블록 이름과도 겹치지 않는다
    const names = changed.flatMap((id) => ['hollow', 'shinigami'].map((f) => formBlockText(formBlockTarget(id, f), f)!.name));
    expect(new Set(names).size).toBe(names.length);
  });
  it('isFormBlock: 같은 속성 + 같은 계열만, 계열 없는 블록은 속성만, 기본 블록은 대상 속성이 없을 때만', () => {
    const fire = { element: 'fire', family: 'family-a' };
    expect(isFormBlock(fire, { basic: false, element: 'fire', family: 'family-a' })).toBe(true);
    expect(isFormBlock(fire, { basic: false, element: 'fire', family: 'family-b' })).toBe(false);
    expect(isFormBlock(fire, { basic: false, element: 'water', family: 'family-a' })).toBe(false);
    expect(isFormBlock(fire, { basic: true, element: null, family: 'family-a' })).toBe(false);
    expect(isFormBlock({ element: 'blood', family: 'family-a' }, { basic: false, element: 'blood', family: null })).toBe(true);
    expect(isFormBlock({ element: null, family: 'family-a' }, { basic: true, element: null, family: 'family-a' })).toBe(true);
    expect(isFormBlock({ element: null, family: 'family-a' }, { basic: true, element: null, family: 'family-b' })).toBe(false);
    // 엔진(combat isFormBlockUse)도 같은 규칙
    expect(isFormBlockUse({ formBlock: fire }, 't-fire-a', 'family-a', 'fire')).toBe(true);
    expect(isFormBlockUse({ formBlock: fire }, 't-fire-b', 'family-b', 'fire')).toBe(false);
  });
});

describe('표시: 원래 블록 id 그대로, 지금 진화체에서 이름만 계산', () => {
  it('불 물리 블록(호로 불 조) → 불·물리 진화체에서 물공 이름, 다른 진화체(환생 뒤)·초월자(null)에선 원래', () => {
    expect(formBlockOfTrait('t4:fire:physical', 'hollow', 't-fire-a')?.name).toBe('잔불 할퀴기');
    expect(formBlockOfTrait('t4:fire:physical', 'shinigami', 't-fire-b')?.name).toBe('잔불 베기'); // 사신 물리 = 권(family-b)
    expect(formBlockOfTrait('t4:fire:physical', 'hollow', 't-fire-c')).toBeNull(); // 다른 계열
    expect(formBlockOfTrait('t3:fire', 'hollow', 't-fire-a')).toBeNull(); // 환생해 3단계 = 원래
    expect(formBlockOfTrait(null, 'hollow', 't-fire-a')).toBeNull(); // 초월자 kit 몸 = 화면이 null 을 넘긴다
    expect(formBlockOfTrait('h4:void', 'shinigami', 't-kyo')?.name).toBe('낙화 블록');
    expect(formBlockOfTrait('h4:void', 'hollow', 't-kyo')?.name).toBe('적막 블록');
  });
  it('강화 = 원래 블록(속성 단위) 기준 — 흡수 후보에 원래 블록은 가진 블록(강화만)', () => {
    const b = newBuild();
    gainTrait(b, 't-fire-a');
    expect(ownsTraitBlock(b, 't-fire-a')).toBe(true);
  });
  it('세이브 형식은 그대로 — 바뀐 모습은 저장하지 않는다', () => {
    const g = readFileSync('src/engine/evolution/formBlock.ts', 'utf8');
    expect(g).not.toMatch(/save\.|SaveData/);
  });
});

describe('전투: 바뀐 블록은 원래 블록의 칸·출현표 몫 그대로 (자기 타이머·고정 칸 없음)', () => {
  it('물공 몸: 기본 타이머 풀 그대로 · 물공 타이머 없음 · 출현표에 물공 몫 없음', () => {
    const p = paramsOf('t4:fire:physical', 'hollow', ['t-fire-a', 't-water-a']);
    expect(p.physBlock).not.toBeNull();
    expect(p.formBlock).toMatchObject({ element: 'fire', family: 'family-a', name: '잔불 할퀴기' });
    expect(physSpawnSecondsOf(p)).toBeNull();
    expect(basicTimerPoolOf(p)).toEqual(blockPoolOf(p));
    expect(spawnTableOf(p).entries.some((e) => e.phys)).toBe(false);
    expect(spawnTableOf(p).entries.some((e) => e.source?.id === 't-fire-a')).toBe(true);
  });
  it('허무형: 사신 낙화 블록도 고정 칸 없이 허무 블록이 생길 차례에(spawn) — 바에 최대 1개', () => {
    const p = paramsOf('h4:void', 'shinigami', ['t-kyo']);
    expect(p.evo?.ability.originalBlock).toMatchObject({ element: 'kyo', mode: 'spawn' });
    expect(p.evo?.ability.specials?.nil?.fixed).toBeUndefined();
    expect(p.evo?.ability.specials?.nil?.maxOnBar).toBe(1);
  });
  it('평타형 대가는 대응 블록을 가졌을 때만 (마스터AW A ②): 불 물리 몸 + 불 조 = 켬, 불 블록 없음 = 보통 몸, 노멀 물리 = 늘 켬', () => {
    expect(physBodyOn(paramsOf('t4:fire:physical', 'hollow', ['t-fire-a']))).toBe(true);
    expect(physBodyOn(paramsOf('t4:fire:physical', 'hollow', ['t-fire-c', 't-water-a']))).toBe(false);
    expect(physBodyOn(paramsOf('t4:fire:physical', 'shinigami', ['t-fire-b']))).toBe(true);
    expect(physBodyOn(paramsOf('t4:blood:physical', 'hollow', ['t-blood']))).toBe(true);
    expect(physBodyOn(paramsOf('t4:normal:physical', 'hollow'))).toBe(true);
    expect(physBodyOn(paramsOf('t4:fire:special', 'hollow', ['t-fire-a']))).toBe(false);
  });
    it('초월자 kit 몸 = formBlock 없음', () => {
    const g = readFileSync('src/engine/evolution/evolution.ts', 'utf8');
    expect(g).toContain('params.formBlock = null; // 초월자 kit 몸');
  });
});
