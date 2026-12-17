// C.900 (GDD 6-2·6-7·6-8·6-17 v6.613 — 사용자 2026-12-17): 스토리 모험 = 바퀴 없음(한 스테이지 = 출발 → 보스방 한 번) · 적 고정 · 1~3챕터 적 ≤ 4 · 1챕터에 모든 속성
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { ADVENTURE_MODES, CHAPTERS, STAGES, getStage } from '../src/data/adventure';
import { stageCellCount, stageFoeAt, stageLine, stageMapData, stageMaze, stageRoomFoe } from '../src/data/adventure/maps';
import { ELEMENTS } from '../src/data/elements';
import { getEnemy } from '../src/data/enemies';
import { stageGoalWon } from '../src/engine/expedition';
import { createExpedition, hasLaps, pickBranchTiles, playExpedition, reseatStoryBranch, stageLapSeedOf, storyGrowthScale, branchMapOf, type ExpeditionState } from '../src/engine/expedition';
import { newBuild } from '../src/engine/absorb';
import { newEvolution } from '../src/engine/evolution';
import { mazeForkCount } from '../src/engine/expedition/maze';

const SM = BALANCE.provisional.adventure.stageMap;
function exp(id: string, seed = 7, extra: Record<string, unknown> = {}): ExpeditionState {
  return createExpedition({ factionId: 'hollow', seed, runId: 1, hunger: 0, condition: 100, deck: [], build: newBuild(), evolution: newEvolution(seed), stage: { id, diff: 'normal' }, branch: { auto: true }, ...extra } as Parameters<typeof createExpedition>[0]);
}

describe('C.900 스토리 모험 — 바퀴 없음', () => {
  it('모험 종류 데이터: 스토리·튜토리얼 = 바퀴 없음, 무한·토벌전·그 밖 = 있음', () => {
    expect(ADVENTURE_MODES.story.laps).toBe(false);
    expect(ADVENTURE_MODES.tutorial.laps).toBe(false);
    expect(ADVENTURE_MODES.endless.laps).toBe(true);
    expect(ADVENTURE_MODES.raid.laps).toBe(true);
    expect(ADVENTURE_MODES.free.laps).toBe(true);
    expect(hasLaps(exp('1-1'))).toBe(false);
    expect(hasLaps(exp('1-1', 7, { stage: { id: '1-1', diff: 'normal', mode: 'endless', level: 1 } }))).toBe(true);
  });

  it('56스테이지 모두: 맵 한 장 = 갈림길 없는 외길, 출발 → 맨 끝 보스방, 출구·체크포인트 칸 없음, 챕터 데이터에 바퀴 수 없음', () => {
    expect(STAGES.length).toBe(56);
    for (const st of STAGES) {
      const m = stageMaze(st.id)!;
      expect(m, st.id).toBeTruthy();
      expect(mazeForkCount(m), st.id).toBe(0);
      const line = stageLine(st.id);
      expect(line[0]).toBe(m.start);
      expect(line[line.length - 1]).toBe(m.goal);
      expect(m.cells[m.goal]!.kind).toBe('boss');
      expect(line.length - 1).toBe(st.steps);
      expect(Object.keys(m.cells).length, st.id).toBe(line.length);
      expect(line.filter((c) => ['exit', 'checkpoint', 'boss'].includes(m.cells[c]!.kind)).length, st.id).toBe(1);
      expect(st.mapSeed).toBe(m.seed);
      expect((st as unknown as Record<string, unknown>).laps).toBeUndefined();
    }
  });

  it('한 번에 끝난다: 보스를 잡으면 클리어, 바퀴 끝 사건·다음 바퀴가 없다 (run 1 그대로)', () => {
    for (const id of ['1-1', '2-3', '4-7']) {
      const e = exp(id, 11);
      e.hpFraction = 1;
      playExpedition(e, { returnAfterLap: 1, absorb: 'absorb', fullHp: true, playBattle: (b) => { b.enemy.hp = 0; b.status = 'won'; b.finisher = { kind: 'basic-attack', traitId: null, element: null }; } });
      expect(e.endReason, id).toBe('map-clear');
      expect(e.stage!.run ?? 1).toBe(1);
      expect(e.branch!.prevLaps ?? []).toEqual([]);
      expect(e.branch!.visited.length - 1).toBe(getStage(id)!.steps);
    }
  });

  it('미로 시드 = 데이터 고정 맵 시드 (원정 시드와 무관)', () => {
    expect(stageLapSeedOf(exp('2-2', 1), 1)).toBe(getStage('2-2')!.mapSeed);
    expect(stageLapSeedOf(exp('2-2', 999), 3)).toBe(getStage('2-2')!.mapSeed);
    expect(branchMapOf(exp('2-2', 5))).toBe(stageMaze('2-2'));
  });

  it('옛 바퀴별 맵 위 진행 중 판 = 지금 맵으로 옮겨 앉는다 (걸은 걸음만큼, 보스방 앞까지, 바퀴 1)', () => {
    const e = exp('2-4', 3);
    e.branch!.seed = 12345;
    e.stage!.run = 3;
    e.branch!.prevLaps = [{ seed: 1, visited: ['a', 'b', 'c'], cards: [] }, { seed: 2, visited: ['a', 'b'], cards: [] }];
    e.branch!.visited = ['x', 'y'];
    expect(reseatStoryBranch(e)).toBe(true);
    const line = stageLine('2-4');
    expect(e.branch!.seed).toBe(getStage('2-4')!.mapSeed);
    expect(e.branch!.at).toBe(line[4]); // 2 + 1 + 1 걸음
    expect(e.stage!.run).toBe(1);
    expect(e.branch!.prevLaps).toBeUndefined();
    expect(reseatStoryBranch(e)).toBe(false);
  });
});

describe('C.900 스토리 모험 — 적 고정', () => {
  it('데이터: 전투·강적 칸 수 = 적 수, 칸 종류 = 적 등급, 이벤트 칸이 있으면 방 전투 적', () => {
    for (const st of STAGES) {
      const d = stageMapData(st.id)!;
      const m = stageMaze(st.id)!;
      const fights = stageLine(st.id).filter((c) => m.cells[c]!.kind === 'battle' || m.cells[c]!.kind === 'elite');
      expect(fights.length, st.id).toBe(d.enemies.length);
      fights.forEach((c, i) => {
        expect(stageFoeAt(st.id, c)).toBe(d.enemies[i]);
        expect(getEnemy(d.enemies[i]!).class, `${st.id} ${i}`).toBe(m.cells[c]!.kind === 'elite' ? 'elite' : 'normal');
      });
      if (stageCellCount(st.id, 'event') > 0) {
        expect(getEnemy(stageRoomFoe(st.id, 'normal')!).class).toBe('normal');
        expect(getEnemy(stageRoomFoe(st.id, 'elite')!).class).toBe('elite');
      }
      expect(st.foes).toEqual(d.enemies);
    }
  });

  it('같은 스테이지는 원정 시드가 달라도 같은 적이 같은 순서로 나온다 (일반·어려움 같음)', () => {
    for (const id of ['1-1', '1-3', '1-4']) {
      const want = [...stageMapData(id)!.enemies];
      for (const [seed, diff] of [[1, 'normal'], [987654, 'normal'], [42, 'hard']] as const) {
        const e = exp(id, seed, { stage: { id, diff } });
        playExpedition(e, { returnAfterLap: 1, absorb: 'release', fullHp: true, playBattle: (b) => { b.enemy.hp = 0; b.status = 'won'; b.finisher = { kind: 'basic-attack', traitId: null, element: null }; } });
        // 마지막 전투 = 보스방 보스, 그 앞 = 데이터 순서 그대로
        expect(e.battles.slice(0, -1).map((b) => b.enemyId), `${id} ${seed} ${diff}`).toEqual(want);
        expect(stageGoalWon(e), id).toBe(true); // C.909: 1-1~1-3 보스방 = 강적(맵 데이터 boss), 1-4 = 챕터 보스(freeBoss)
      }
    }
  });

  it('1~3챕터: 한 스테이지 적 ≤ 4 (전투·강적 칸 + 이벤트 칸 + 보스)', () => {
    for (const st of STAGES.filter((s) => s.chapter <= 3)) {
      const n = st.foes.length + stageCellCount(st.id, 'event') + 1;
      expect(n, st.id).toBeLessThanOrEqual(4);
      expect(n, st.id).toBeGreaterThanOrEqual(3);
    }
  });

  it('1챕터 = 흡수 입문: 일반 적으로 모든 속성이 한 번 이상 · 스테이지마다 속성 2개 · 강적은 1-3 부터 스테이지당 1 · 이벤트 칸 없음', () => {
    const ch1 = CHAPTERS[0]!.stages;
    const normals = ch1.flatMap((s) => s.foes).map(getEnemy).filter((e) => e.class === 'normal');
    expect(new Set(normals.map((e) => e.element))).toEqual(new Set(ELEMENTS.map((e) => e.id)));
    const seen = new Set<string>();
    for (const st of ch1) {
      const els = new Set(st.foes.map((f) => getEnemy(f).element));
      expect(els.size, st.id).toBe(2);
      for (const e of els) { expect(seen.has(e), `${st.id} ${e}`).toBe(false); seen.add(e); }
      expect(stageCellCount(st.id, 'event')).toBe(0);
    }
    expect(ch1.map((s) => stageCellCount(s.id, 'elite'))).toEqual([0, 0, 1, 1]);
  });

  it('이벤트 칸이 없는 맵에는 타일을 가져가지 않는다 (출발하면 사라지는 소모품)', () => {
    const deck = ['prey-nest-a', 'rest-a'];
    const a = exp('1-2', 3, { deck });
    expect(pickBranchTiles(a, deck).ok).toBe(true);
    expect(a.branch!.picked).toEqual([]);
    const b = exp('2-2', 3, { deck });
    expect(pickBranchTiles(b, deck).ok).toBe(true);
    expect(b.branch!.picked).toEqual(deck);
  });
});

describe('C.900 스토리 모험 — 난이도 계단·성장 보정', () => {
  it('1~3챕터 R 은 오르기만 하고 4-1 을 넘지 않는다 · 1챕터 = ★1 구간(R < ★2 기준)', () => {
    const rows = BALANCE.provisional.adventure.stages;
    for (let i = 1; i < rows.length; i++) expect(rows[i]!.R, rows[i]!.id).toBeGreaterThan(rows[i - 1]!.R);
    const star2 = BALANCE.provisional.stats.tierTotals[1]! / 7;
    for (const r of rows.filter((x) => x.id.startsWith('1-'))) expect(r.R).toBeLessThan(star2);
  });

  it('성장 보정 표 = 56스테이지 전부 · 스토리 스테이지만(무한 1)', () => {
    for (const st of STAGES) for (const t of [SM.evoStepScale, SM.fightRewardScale, SM.evScale]) expect(t[st.id], st.id).toBeGreaterThan(0);
    const e = exp('2-1');
    expect(storyGrowthScale(e, 'steps')).toBe(SM.evoStepScale['2-1']);
    expect(storyGrowthScale(e, 'fight')).toBe(SM.fightRewardScale['2-1']);
    expect(storyGrowthScale(e, 'ev')).toBe(SM.evScale['2-1']);
    const en = exp('1-1', 7, { stage: { id: '1-1', diff: 'normal', mode: 'endless', level: 1 } });
    for (const k of ['steps', 'fight', 'ev'] as const) expect(storyGrowthScale(en, k)).toBe(1);
  });

  it('1챕터를 한 번씩 깨면 첫 진화 걸음이 찬다', () => {
    const total = CHAPTERS[0]!.stages.reduce((a, st) => a + st.steps * SM.evoStepScale[st.id]!, 0);
    expect(total).toBeGreaterThanOrEqual(BALANCE.provisional.evolution.stepsNeeded[0]!);
  });
});
