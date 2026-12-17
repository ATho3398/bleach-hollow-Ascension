// C.712 (GDD 6-7·6-2, 마스터AW 2026-12-08): 4~8챕터 적 풀 · 먹이 배율 · 챕터 보스 어려움 첫 클리어 영웅 장신구
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { ENEMIES } from '../src/data/enemies';
import { SERPENT_ENEMIES, BEAST_ENEMIES, ONEARM_ENEMIES, SPIDER_ENEMIES, SPIKY_ENEMIES, SPEED_ENEMIES, WRAITH_ENEMIES, GILLIAN_ENEMIES } from '../src/data/art/manifest';
import { chapterEnemyPool, ELITE_BODIES } from '../src/engine/enemyPool';
import { createExpedition, chapterFoodMult } from '../src/engine/expedition';
import { newSaveData, recordExpedition } from '../src/game';
import { settleStageClear, migrateStarsToAdventure } from '../src/engine/adventure';

const CP = BALANCE.provisional.adventure.chapterPools;

describe('C.712 챕터 적 풀', () => {
  it('강적 몸 표 = 그림 목록과 같다', () => {
    const art: Record<string, string> = {};
    for (const [m, b] of [[SERPENT_ENEMIES, 'serpent'], [BEAST_ENEMIES, 'beast'], [ONEARM_ENEMIES, 'onearm'], [SPIDER_ENEMIES, 'spider'], [SPIKY_ENEMIES, 'spiky'], [SPEED_ENEMIES, 'speed'], [WRAITH_ENEMIES, 'wraith'], [GILLIAN_ENEMIES, 'gillian']] as const) for (const id of Object.keys(m)) art[id] = b;
    for (const e of ENEMIES.filter((x) => x.class === 'elite' && !x.testOnly)) expect(ELITE_BODIES[e.id] ?? 'brute', e.id).toBe(art[e.id] ?? 'brute');
  });
  it('4~8챕터 표 있음 · 1~3 없음 · 먹이 1 → 1.3', () => {
    expect(Object.keys(CP).map(Number)).toEqual([4, 5, 6, 7, 8]);
    expect(CP[4]!.food).toBe(1);
    expect(CP[8]!.food).toBe(1.3);
    const mk = (id: string) => createExpedition({ factionId: 'hollow', seed: 1, hunger: 0, condition: 100, deck: [], stage: { id, diff: 'normal' }, branch: true });
    expect(chapterFoodMult(mk('2-1'))).toBe(1);
    expect(chapterFoodMult(mk('8-1'))).toBe(1.3);
  });
  it('패턴 비율: 4챕터 강적 = 연속 강공격 위주 · 몸 배율(짐승·부유·뱀 ×3)', () => {
    const pool = chapterEnemyPool('elite', CP[4]!, { elements: ['normal', 'thunder', 'water'], elementWeight: 1 });
    const sum = (f: (id: string) => boolean) => pool.filter((p) => f(p.enemy.id)).reduce((a, p) => a + p.weight, 0);
    expect(sum((id) => id.endsWith('heavy-chain'))).toBeGreaterThan(sum((id) => id.endsWith('stance')));
    const beast = pool.find((p) => p.enemy.id === 'thunder-heavy-chain')!, brute = pool.find((p) => p.enemy.id === 'fire-heavy-seal')!;
    expect(beast.weight / 50).toBe(3);
    expect(brute.weight / 25).toBe(1);
  });
  it('8챕터: 혈·독·허무 = 문턱 없이 ×0.5 (일반 칸도)', () => {
    const pool = chapterEnemyPool('normal', CP[8]!, { elements: ['kyo', 'poison', 'blood'], elementWeight: 1 });
    const blood = pool.filter((p) => p.enemy.element === 'blood');
    expect(blood.length).toBeGreaterThan(0);
    for (const p of blood) expect(p.weight).toBe(0.5);
  });
});

describe('C.712 챕터 보스 어려움 첫 클리어 = 영웅 장신구 1개', () => {
  it('어려움 보스 스테이지 첫 클리어만 · 두 번째·일반 = 없음', () => {
    const s = newSaveData('hollow', 0);
    { s.shared.unlocks.gear = 0; s.shared.unlocks.weapon = 0; } // C.840: 장비·무기 해금 뒤 (해금 전엔 드롭 없음)
    migrateStarsToAdventure(s.adventure, 3); // 일반 1챕터 다 깸 → 어려움 1챕터 열림
    for (const id of ['1-1', '1-2', '1-3']) settleStageClear(s.adventure, id, 'hard');
    const n0 = s.shared.gear.items.length;
    const run = (diff: 'normal' | 'hard') => {
      const e = createExpedition({ factionId: 'hollow', seed: 5, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id: '1-4', diff }, branch: true });
      Object.assign(e, { phase: 'ended', outcome: 'returned', endReason: 'map-clear', lapsCompleted: 1 });
      recordExpedition(s, e, 100);
      return e;
    };
    const e1 = run('hard');
    expect(e1.stageSettled!.gear).toMatchObject({ kind: 'accessory', grade: 'epic', sold: 0 });
    expect(s.shared.gear.items.length).toBe(n0 + 1);
    expect(s.shared.gear.items.at(-1)).toMatchObject({ kind: 'accessory', grade: 'epic' });
    expect(s.runLog.gear.at(-1)).toMatchObject({ kind: 'get', source: 'stage' });
    expect(run('hard').stageSettled?.gear).toBeUndefined();
    expect(run('normal').stageSettled?.gear).toBeUndefined();
  });
});
