// 다른 콘텐츠 한 판 (GDD 6-16·6-18·11-2, C.960): 이어 깨기 봇이 남긴 몸으로 탑·요일던전·보스전·토벌전·번호 쟁탈전·무한 모험을 게임 식 그대로 한 판씩 —
// 측정(scripts/content-sweep.ts)·맞춤(--fit)·회귀 가드(scripts/balance/story.ts)가 같이 쓴다. 몸 = 그 콘텐츠 기준 스테이지를 막 깬 몸(다음 스테이지에 처음 닿은 몸)
import { STAGES } from '../../src/data/adventure';
import { RANK_HOLDERS } from '../../src/data/ranks';
import { duelRuleOfHolder } from '../../src/data/ranks/rules';
import { createCombat, elapsedSeconds, playCombatHuman, withDuelRule, type CombatParams, type CombatState } from '../../src/engine/combat';
import { bossRushStage, DAILY_LEVELS, dailyLevelStage, raidStage, towerFloorStage } from '../../src/engine/contentLevels';
import { autoNestChoice, createExpedition, playExpedition, type ExpeditionState } from '../../src/engine/expedition';
import { holderEnemy, holderRA } from '../../src/engine/rank';
import { bossRushDiffRA, bossRushEnemy, bossRushEntries, createSpecialCombat, DAILY_DUNGEONS, dailyEnemies, dailyRA, dayStartOf, hpFractionAfter, raidDiffRA, raidEntries } from '../../src/engine/specialDungeon';
import { createTowerCombat, towerFloor } from '../../src/engine/tower';
import { statBonusOf, type SaveData } from '../../src/game';
import { hogyokuDamageOfSave } from '../../src/game/hogyoku';
import { expeditionParamsOf } from '../../src/home';
import { loadoutCarry } from '../../src/weapon';
import { growBody, type Grow, type PlayerFile } from './storyBodies';

export type ContentGroup = 'tower' | 'daily' | 'boss' | 'raid' | 'rank';
export interface ContentCell { group: ContentGroup; /** 층·단계·번호, 또는 보스·작전 id */ id: string; diff?: 1 | 2 | 3; label: string; order: number; body: (d: PlayerFile) => SaveData; play: (s: SaveData, seed: number) => PlayResult }
export interface PlayResult { win: boolean; /** 전투 초 (요일던전 = 3판 합, 토벌전 = 끝 보스) */ secs: number }
const done = (c: CombatState): PlayResult => ({ win: c.status === 'won', secs: elapsedSeconds(c) });
export const DIFF_NAMES = ['쉬움', '노멀', '어려움'] as const;

/** 번호 쟁탈전 상대마다 도전하는 몸 = 이 스테이지에 처음 닿은 몸 (No.10 갓 해방 → No.1 8챕터 앞, provisional 측정 가정) */
export const RANK_AT: Record<number, string> = { 10: '4-1', 9: '4-4', 8: '4-7', 7: '5-3', 6: '5-6', 5: '6-2', 4: '6-4', 3: '7-1', 2: '7-4', 1: '8-1' };

const DAY = dayStartOf(Date.UTC(2026, 10, 30, 3));
const at = (d: PlayerFile, id: string): SaveData => d.entries.find((e) => e.stage === id)!.save;
/** 그 스테이지를 막 깬 몸 (마지막 스테이지 = 다 깬 몸) */
const after = (id: string) => (d: PlayerFile): SaveData => { const i = STAGES.findIndex((s) => s.id === id); return i + 1 < STAGES.length ? at(d, STAGES[i + 1]!.id) : d.final; };
const paramsOf = (s: SaveData): Partial<CombatParams> => structuredClone(expeditionParamsOf(s));
/** 원정(토벌전·무한 모험) 만들기에 넣는 몸 재료 */
const setupOf = (s: SaveData) => ({
  factionId: s.factionId, hunger: 0, condition: 100, rebirths: s.rebirth.count, deck: [], build: s.build, evolution: s.evolution, statBonus: statBonusOf(s).total,
  hogyokuDamage: hogyokuDamageOfSave(s), gear: loadoutCarry(s), pet: null,
});

export function contentCells(): ContentCell[] {
  const out: ContentCell[] = [];
  for (let n = 1; n <= 50; n++) {
    const kind = towerFloor(n).kind, id = towerFloorStage(n);
    const from = STAGES.findIndex((x) => x.id === id) < 3 ? '1-4' : id; // 탑은 1-4 를 깨야 열린다
    out.push({ group: 'tower', id: String(n), label: `탑 ${n}층 ${kind === 'boss' ? '보스' : kind === 'elite' ? '강적' : '일반'}(≈${id})`, order: n, body: after(from), play: (s, seed) => done(playCombatHuman(createTowerCombat(towerFloor(n), paramsOf(s), seed))) });
  }
  for (let lv = 1; lv <= DAILY_LEVELS; lv++) out.push({
    group: 'daily', id: String(lv), label: `요일던전 ${lv}단계(≈${dailyLevelStage(lv)})`, order: 100 + lv, body: after(lv === 1 ? '1-4' : dailyLevelStage(lv)),
    play: (s, seed) => {
      let hp = 1, secs = 0;
      for (const [i, e] of dailyEnemies(DAILY_DUNGEONS[seed % DAILY_DUNGEONS.length]!, lv, DAY).entries()) {
        const c = playCombatHuman(createSpecialCombat(e, dailyRA(lv).R, paramsOf(s), seed + i * 3, hp));
        secs += elapsedSeconds(c);
        if (c.status !== 'won') return { win: false, secs };
        hp = hpFractionAfter(c);
      }
      return { win: true, secs };
    },
  });
  for (const e of bossRushEntries()) for (const df of [1, 2, 3] as const) out.push({
    group: 'boss', id: e.id, diff: df, label: `보스전 ${e.id} ${DIFF_NAMES[df - 1]}(≈${bossRushStage(e.id)})`, order: 200 + e.index * 3 + df, body: after(bossRushStage(e.id)),
    play: (s, seed) => done(playCombatHuman(createSpecialCombat(bossRushEnemy(e, df), bossRushDiffRA(e, df).R, paramsOf(s), seed, 1, e.id))),
  });
  for (const e of raidEntries()) for (const df of [1, 2, 3] as const) out.push({
    group: 'raid', id: e.id, diff: df, label: `토벌전 ${e.id} ${DIFF_NAMES[df - 1]}(≈${raidStage(e.id)})`, order: 300 + e.index * 3 + df, body: after(raidStage(e.id)),
    play: (s, seed) => {
      const exp = createExpedition({ ...setupOf(s), seed, groundId: e.def.ground, hpFraction: 1, raid: { road: e.def.road, bossId: e.boss.id, ra: raidDiffRA(e, df) } });
      playExpedition(exp, { returnAfterLap: 1, absorb: 'release', playBattle: playCombatHuman } as Parameters<typeof playExpedition>[1]);
      const last = exp.battles[exp.battles.length - 1];
      return { win: !!last && last.won && last.enemyClass === 'boss', secs: last?.durationSeconds ?? 0 };
    },
  });
  for (const h of RANK_HOLDERS) out.push({
    group: 'rank', id: String(h.rank), label: `쟁탈전 ${h.rank}번(${RANK_AT[h.rank]} 몸)`, order: 410 - h.rank, body: (d) => at(d, RANK_AT[h.rank]!),
    play: (s, seed) => {
      const params = paramsOf(s);
      params.refStat = holderRA(h).R;
      return done(playCombatHuman(createCombat(seed, withDuelRule({ enemy: holderEnemy(h), params }, duelRuleOfHolder(h.id)))));
    },
  });
  return out;
}

/** 무한 모험 한 판 (자동 진행 — 체력 30% 미만이면 귀환): 도착한 바퀴·보스 수 */
export function playEndless(d: PlayerFile, g: Grow, level: number, seed: number): { laps: number; boss: number; save: SaveData } {
  const s = growBody(d.final, g);
  const exp: ExpeditionState = createExpedition({ ...setupOf(s), seed, stage: { id: '1-1', diff: 'normal', mode: 'endless', level }, branch: { auto: true } });
  playExpedition(exp, { returnAfterLap: 60, nestChoice: autoNestChoice, absorb: 'release', playBattle: playCombatHuman } as unknown as Parameters<typeof playExpedition>[1]);
  return { laps: exp.stage!.run ?? 1, boss: exp.stage!.bossKills ?? 0, save: s };
}
