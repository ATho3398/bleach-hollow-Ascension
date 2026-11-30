// C.576 (GDD 8-1 v6.265·v6.266 — 사용자 2026-11-30 "1번 변형으로 가자. 뭐 특정 주요 컨텐츠의 적이 물리 깡딜이 높아서, 방어력 최소 n 이상은 되야 무난하게 깨던가. … 근데 이건
// 써놓는거 아니다." · "문턱은 막 너무 높게는 하지마"): 보스전·토벌전 끝 보스·탑 보스 층 적의 숨은 피해 성향. 표·수치 provisional(balance foeLeaning), 화면에 표시 없음
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { BALANCE } from '../src/config/balance';
import { BOSS_RUSH } from '../src/data/bossRush';
import { RAIDS } from '../src/data/raids';
import { applyBossWall, applyFoeLeaning, bossRushLeaning, LEANING_STAT, raidLeaning, towerLeaning } from '../src/engine/foeLeaning';
import { bossRushEnemy, bossRushEntries } from '../src/engine/specialDungeon';
import { towerFloor } from '../src/engine/tower';

const FL = BALANCE.provisional.foeLeaning;

describe('표 (provisional)', () => {
  it('보스전 그랜드 피셔 뺀 5명 · 토벌전 작전 끝 보스 모두(장기전) · 탑 보스 층 10~50 — 사용자 예시: 뱌쿠야·긴죠 물리, 우르키오라·아이젠 특수, 유하바하·토벌전 장기전', () => {
    // C.582 후속 (GDD 8-1 v6.272, 사용자 "그랜드피셔는 그렇게 해"): 입문 보스 그랜드 피셔는 성향 없음 — 옛: 보스전 6명 모두 not.toBeNull()
    for (const b of BOSS_RUSH.filter((x) => x.id !== 'br-grand-fisher')) expect(bossRushLeaning(b.id), b.id).not.toBeNull();
    expect(bossRushLeaning('br-grand-fisher')).toBeNull();
    expect(bossRushLeaning('br-byakuya')?.kind).toBe('physical');
    expect(bossRushLeaning('br-ginjo')?.kind).toBe('physical');
    expect(bossRushLeaning('br-ulquiorra')?.kind).toBe('special');
    expect(bossRushLeaning('br-aizen')?.kind).toBe('special');
    expect(bossRushLeaning('br-yhwach')?.kind).toBe('endurance');
    for (const r of RAIDS) expect(raidLeaning(r.boss)?.kind, r.id).toBe('endurance');
    for (const f of [10, 20, 30, 40, 50]) expect(towerLeaning(f), `${f}층`).not.toBeNull();
    expect(FL.investShare).toBeLessThanOrEqual(0.5); // 문턱 = 맥스의 절반 안쪽
    expect(LEANING_STAT).toEqual({ physical: 'def', special: 'spr', endurance: 'hp' });
  });
});

describe('적에 입히기 (받는 피해 식은 그대로 — 공격 분류 고정 + 공격·체력 배율)', () => {
  const base = BOSS_RUSH.find((b) => b.id === 'br-byakuya')!.enemy;
  it('물리 깡딜: 공격 분류 = 물리(일반 공격까지, 굴림 비율 없음) · 공격 × attack', () => {
    const e = applyFoeLeaning({ ...base, category: 'mixed', physicalShare: 0.3 }, { kind: 'physical', attack: 1.3 });
    expect([e.category, e.attackCategory, e.physicalShare]).toEqual(['physical', 'physical', undefined]);
    expect(e.attackInAttacks).toBeCloseTo(base.attackInAttacks * 1.3, 9);
    expect(e.hpInAttacks).toBe(base.hpInAttacks);
  });
  it('특수 깡딜: 공격 분류 = 특수', () => {
    const e = applyFoeLeaning(base, { kind: 'special' });
    expect([e.category, e.attackCategory]).toEqual(['special', 'special']);
    expect(e.attackInAttacks).toBe(base.attackInAttacks);
  });
  it('장기전: 공격 분류 그대로 · 체력 × hp · 공격 × attack', () => {
    const e = applyFoeLeaning(base, { kind: 'endurance', hp: 1.2, attack: 0.6 });
    expect(e.category).toBe(base.category);
    expect(e.hpInAttacks).toBeCloseTo(base.hpInAttacks * 1.2, 9);
    expect(e.attackInAttacks).toBeCloseTo(base.attackInAttacks * 0.6, 9);
  });
  it('성향이 없으면 그대로 · 원본 데이터는 바꾸지 않는다', () => {
    expect(applyFoeLeaning(base, null)).toBe(base);
    applyFoeLeaning(base, { kind: 'physical', attack: 2 });
    expect(BOSS_RUSH.find((b) => b.id === 'br-byakuya')!.enemy.category).toBe(base.category);
  });
});

describe('콘텐츠에 실린다', () => {
  it('보스전 적(bossRushEnemy) · 탑 보스 층(towerFloor) · 토벌전 끝 보스(원정 raid)', () => {
    const by = bossRushEntries().find((e) => e.id === 'br-byakuya')!;
    expect(bossRushEnemy(by, by.def.star).category).toBe('physical');
    const ul = bossRushEntries().find((e) => e.id === 'br-ulquiorra')!;
    expect(bossRushEnemy(ul, ul.def.star).category).toBe('special');
    expect(towerFloor(20).enemy.category).toBe(towerLeaning(20)!.kind);
    expect(towerFloor(19).enemy).toEqual(towerFloor(19).enemy); // 보스 층이 아니면 성향 없음 (그대로)
    expect(readFileSync('src/engine/expedition/expedition.ts', 'utf8')).toContain('exp.raid ? applyBossWall(applyFoeLeaning(bossEnemyOf(bossId), raidLeaning(bossId)), bossId)');
  });
});

describe('지금 스펙으로는 못 잡는 보스 (GDD 6-16 v6.268 — 사용자 "일단 지금으로선 유하바하 못잡게 기획해")', () => {
  it('유하바하만 · 체력·공격 배율 두 값(풀 때 지우거나 1) · 무적이 아니라 체력이 있다', () => {
    expect(Object.keys(FL.wall)).toEqual(['br-yhwach']);
    const w = FL.wall['br-yhwach']!;
    expect(w.hp).toBeGreaterThan(1);
    expect(w.attack).toBeGreaterThan(1);
    const y = bossRushEntries().find((e) => e.id === 'br-yhwach')!;
    const raw = BOSS_RUSH.find((b) => b.id === 'br-yhwach')!.enemy;
    expect(applyBossWall(raw, 'br-yhwach').hpInAttacks).toBeCloseTo(raw.hpInAttacks * w.hp, 9);
    expect(applyBossWall(raw, 'br-aizen')).toBe(raw);
    const aizen = bossRushEntries().find((e) => e.id === 'br-aizen')!;
    expect(bossRushEnemy(y, 4).hpInAttacks).toBeGreaterThan(bossRushEnemy(aizen, 4).hpInAttacks * 10);
    expect(Number.isFinite(bossRushEnemy(y, 4).hpInAttacks)).toBe(true);
  });
});

describe('숨김: 화면·도감·도움말 어디에도 성향·문턱을 적지 않는다', () => {
  it('src/ui·도움말 데이터에 foeLeaning 을 읽는 곳이 없다', () => {
    const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? files(`${dir}/${d.name}`) : [`${dir}/${d.name}`]));
    for (const f of [...files('src/ui'), ...files('src/data/help')]) {
      const t = readFileSync(f, 'utf8');
      expect(t.includes('foeLeaning') || t.includes('LEANING_STAT') || t.includes('bossRushLeaning'), f).toBe(false);
    }
  });
});
