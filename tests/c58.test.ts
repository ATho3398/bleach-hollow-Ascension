// C.58 (S-14, GDD 25-3·25-7 v5.25): 보스 프레임(페이즈·기믹 seal·시간 제한·보상). 옛 스토리 1장(장·화·고정 길·목표·대화) 시험은 C.734 옛 스토리 삭제로 뺐다
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getFaction } from '../src/data/factions';
import { BOSSES, BOSS_GIMMICKS, bossName, findEnemyDef, getBoss } from '../src/data/bosses';
import { getTrait, TRAITS } from '../src/data/traits';
import { TITLES, titleName } from '../src/data/titles';
import { ENEMIES } from '../src/data/enemies';
import { applyInput, chainGroup, createCombat, step, type CombatState, type BossSetup } from '../src/engine/combat';
import {
  advance, bossSetupOf, buildRunRecord, chooseAbsorb, chooseContinue, chooseRelease, createExpedition, EXPEDITION_SNAPSHOT_VERSION, finishBattle, finishRest, playExpedition, restoreExpedition,
  serializeExpedition, startBattle, type ExpeditionState,
} from '../src/engine/expedition';
import { buildOffer, newBuild } from '../src/engine/absorb';
import { createRng } from '../src/engine/rng';
import {
  migrateSave, newSaveData, recordExpedition, sanitizeDeck, SAVE_FORMAT_VERSION, type SaveData,
} from '../src/game';
import { useLegacyMigrations } from './helpers/legacyGate';

useLegacyMigrations(); // 옛 형식 마이그레이션 시험 (C.120, GDD 61장)

const BX = BALANCE.provisional.boss;

/** 전투를 강제로 끝낸다: 승리면 적 체력을 0 으로 */
function forceBattle(e: ExpeditionState, win: boolean): CombatState {
  const b = startBattle(e);
  if (win) b.enemy.hp = 1e-9;
  else b.player.hp = 1e-9;
  for (let i = 0; i < 400 && b.status === 'playing'; i++) step(b);
  return b;
}

/** 다음 전투까지 걷는다 (휴식·흡수는 넘김) */
function walkToBattle(e: ExpeditionState): void {
  for (let g = 0; g < 200 && e.phase !== 'battle' && e.phase !== 'ended'; g++) {
    if (e.phase === 'moving') advance(e);
    else if (e.phase === 'rest') finishRest(e);
    else if (e.phase === 'absorb') chooseRelease(e);
    else if (e.phase === 'nest-choice') throw new Error('둥지 칸');
  }
}

function bossCombat(gimmick: BossSetup['gimmick'] = 'seal', seed = 3): CombatState {
  const boss = getBoss('sand-maw');
  return createCombat(seed, { enemy: boss.enemy, boss: { ...bossSetupOf('sand-maw'), gimmick } });
}

describe('보스 데이터 (GDD 25-3·25-7)', () => {
  it('sand-maw: 두 종족 공유, 이름은 종족별, 체력 150회분, 페이즈 2 (50% 이하 공격 간격 −25%), 기믹 seal, 보스 특성', () => {
    expect(BOSSES.map((b) => b.id)).toEqual(['sand-maw', 'canyon-king', 'forest-lord']); // C.84: 2·3장 보스 추가
    const b = getBoss('sand-maw');
    expect(bossName('sand-maw', 'hollow')).toBe('아레나 보라스');
    expect(bossName('sand-maw', 'shinigami')).toBe('아레나 보라스');
    expect(b.enemy.hpInAttacks).toBe(150);
    expect(b.enemy.class).toBe('elite');
    expect(b.phases).toEqual([{ belowHpFraction: 0.5, attackSecondsMult: 0.75 }]);
    expect(b.gimmick).toBe('seal');
    expect(BOSS_GIMMICKS).toEqual(['seal', 'summon', 'element', 'reflect']);
    const t = getTrait(b.trait);
    expect(t.boss).toBe(true);
    expect('rare' in t).toBe(false); // 희귀 표시는 C.213 에 삭제 — 보스 특성은 boss 로만 가린다
    expect(BX.timeLimitSeconds).toBe(180);
    expect(BX.seal).toEqual({ everySeconds: 10, seconds: 4, cells: 1 });
    expect(BX.reward.gold).toBe(100); // C.917 드랍 골드 롤백
    expect(BX.reward.firstJade).toBe(0); // C.840: 모험(보스 첫 처치)에서 영옥 없음 — 옛 10
    // 보스는 원정 출현 풀(적 테이블)에 없다 — 자유 원정 등장은 [미정]
    expect(ENEMIES.some((e) => e.id === 'sand-maw')).toBe(false);
  });
});

describe('보스 전투 엔진', () => {
  it('시간 제한 3분: 넘기면 시간 초과 패배', () => {
    const s = bossCombat();
    expect(s.params.timeLimitSeconds).toBe(180);
    s.player.hp = 1e9;
    s.player.maxHp = 1e9;
    for (let i = 0; i < 2000 && s.status === 'playing'; i++) step(s);
    expect(s.status).toBe('lost');
    expect(s.lossReason).toBe('timeout');
    expect(s.tick).toBe(Math.round(180 / s.params.tickSeconds));
  });

  it('페이즈: 체력 50% 이하가 되면 페이즈 2, 기본 공격 간격 ×0.75, 이벤트 한 번', () => {
    const s = bossCombat();
    expect(s.boss?.phase).toBe(1);
    s.enemy.hp = s.enemy.maxHp * 0.5 + 1;
    for (let i = 0; i < 300 && s.boss!.phase === 1; i++) step(s);
    expect(s.boss!.phase).toBe(2);
    expect(s.boss!.attackMult).toBe(0.75);
    const evs = s.events.filter((e) => e.kind === 'boss-phase');
    expect(evs).toEqual([{ kind: 'boss-phase', phase: 2 }]);
  });

  it('기믹 seal: 10초마다 블록 1칸을 4초 봉인 — 봉인된 블록은 누를 수 없고 체인으로 묶이지 않으며 4초 뒤 풀린다', () => {
    const s = bossCombat();
    s.player.hp = 1e9;
    s.player.maxHp = 1e9;
    const t10 = Math.round(10 / s.params.tickSeconds);
    for (let i = 0; i < t10; i++) step(s);
    const sealed = s.tray.filter((b) => (b.sealTicks ?? 0) > 0);
    expect(sealed).toHaveLength(1);
    expect(s.events.filter((e) => e.kind === 'cell-seal')).toHaveLength(1);
    const idx = s.tray.indexOf(sealed[0]!);
    const before = s.tray.length;
    expect(applyInput(s, { type: 'use', cell: idx })).toBe(false);
    expect(s.tray.length).toBe(before);
    // 옆 블록과 묶이지 않는다
    for (const i of [idx - 1, idx + 1]) if (s.tray[i]) expect(chainGroup(s.tray, i, 3)).not.toContain(idx);
    for (let i = 0; i < Math.round(4 / s.params.tickSeconds); i++) step(s);
    expect(sealed[0]!.sealTicks).toBe(0);
    expect(s.boss!.seals).toBe(1);
  });

  it('seal 이 아닌 기믹(summon·element·reflect)은 블록을 봉인하지 않는다', () => {
    for (const g of ['summon', 'element', 'reflect'] as const) {
      const s = bossCombat(g);
      s.player.hp = 1e9;
      s.player.maxHp = 1e9;
      for (let i = 0; i < 300; i++) step(s);
      expect(s.tray.some((b) => (b.sealTicks ?? 0) > 0)).toBe(false);
      expect(s.boss!.seals).toBe(0);
    }
  });

  it('일반 전투에는 보스 상태가 없고 결과가 그대로다 (같은 시드)', () => {
    const e = ENEMIES.find((x) => x.class === 'normal' && !x.testOnly)!;
    const a = createCombat(9, { enemy: e });
    const b = createCombat(9, { enemy: e });
    expect(a.boss).toBeUndefined();
    for (let i = 0; i < 500; i++) {
      step(a);
      step(b);
    }
    expect(a.enemy.hp).toBe(b.enemy.hp);
  });
});

describe('보스 특성 (흡수)', () => {
  it('보스 특성은 일반 흡수 후보에 나오지 않고, 보스를 이긴 흡수 화면에서 첫 후보로 확정된다', () => {
    const boss = getBoss('sand-maw');
    const input = { finisher: null, chain3Count: 0, weakChain3Count: 0, firstAbsorb: false } as never;
    for (let seed = 1; seed <= 200; seed++) {
      const o = buildOffer(createRng(seed), boss.enemy, newBuild(), input);
      expect(o.candidates).not.toContain(boss.trait);
    }
    const o = buildOffer(createRng(5), boss.enemy, newBuild(), input, 0, boss.trait);
    expect(o.candidates[0]).toBe(boss.trait);
    expect(o.candidates.length).toBe(BALANCE.provisional.absorb.candidatesElite + 1);
    expect(TRAITS.filter((t) => t.boss).map((t) => t.id)).toEqual(['boss-sand-maw', 'boss-canyon-king', 'boss-forest-lord']);
    // 흡수 화면은 offer.enemyId 로 적을 찾는다: 보스도 찾아야 한다 (C.58 캡처에서 찾은 버그)
    expect(findEnemyDef('sand-maw').name).toEqual(boss.name);
    expect(findEnemyDef(ENEMIES[0]!.id)).toBe(ENEMIES[0]);
  });
});

