/** 콤보 블록 삭제 (GDD 7-7, 사용자 2026-12-29 "콤보블록 없애. 승률은 ㄱㅊ"): 같은 계열 체인을 연속으로 써도 블록이 생기지 않는다.
 *  옛 전투 기록(combosTriggered·comboBlocksUsed)·옛 모험 중간 저장(params.combos)은 그대로 열린다. 초월자 전용 블록의 겉모습(금색)은 그대로다 */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { useImmediateHits } from './helpers/hitDelay';
import { getEnemy } from '../src/data/enemies';
import { FACTIONS } from '../src/data/factions';
import { GLOSSARY } from '../src/data/help';
import { buildCombatParams, gainTrait, newBuild } from '../src/engine/absorb';
import { applyInput, buildBattleRecord, createCombat, playCombatBot, type Block, type CombatParams, type CombatState } from '../src/engine/combat';
import { applyEvolutionToParams, newEvolution } from '../src/engine/evolution';
import { advance, createExpedition, finishBattle, placeAll, restoreExpedition, serializeExpedition, startBattle } from '../src/engine/expedition';
import { loadSave, newSaveData, recordBattle, SAVE_FORMAT_VERSION, writeSave } from '../src/game';
import { blocksUsedIn } from '../src/game/blankBlock';
import { blockTileColor } from '../src/ui/bha/blockTile';

useImmediateHits();

const TRAIT = { 'family-a': 't-fire-a', 'family-b': 't-water-b', 'family-c': 't-thunder-c' } as const;
type Fam = keyof typeof TRAIT;
const ELEMENT: Record<Fam, string> = { 'family-a': 'fire', 'family-b': 'water', 'family-c': 'thunder' };

function paramsAt(factionId: string, tierIndex: number): Partial<CombatParams> {
  const b = newBuild();
  for (const id of Object.values(TRAIT)) gainTrait(b, id);
  const params: Partial<CombatParams> = { ...buildCombatParams(b, factionId) };
  applyEvolutionToParams(params, { ...newEvolution(), tierIndex }, factionId);
  return params;
}

let uid = 9000;
const chain = (fam: Fam, n: number): Block[] => Array.from({ length: n }, () => ({ uid: uid++, kind: 'skill' as const, traitId: TRAIT[fam], family: fam, element: ELEMENT[fam] }));

/** 바를 비우고 체인 n 을 놓아 쓴 뒤 남은 바·새로 생긴 블록 수 */
function useChain(s: CombatState, fam: Fam, n: number): { left: number; spawned: number } {
  s.tray = chain(fam, n);
  s.events.length = 0;
  expect(applyInput(s, { type: 'use', cell: 0 })).toBe(true);
  return { left: s.tray.length, spawned: s.events.filter((e) => e.kind === 'spawn').length };
}

describe('콤보 블록 삭제 (GDD 7-7)', () => {
  for (const f of FACTIONS) it(`${f.id}: 1~4단계 · 모든 계열 · 2·3체인을 연속 3번 써도 블록이 생기지 않는다`, () => {
    for (let tier = 0; tier <= 3; tier++) for (const fam of Object.keys(TRAIT) as Fam[]) for (const n of [2, 3]) {
      const s = createCombat(1, { enemy: getEnemy('test-a'), params: paramsAt(f.id, tier) });
      s.enemy.hp = s.enemy.maxHp = 1e9;
      for (let k = 0; k < 3; k++) expect(useChain(s, fam, n), `${tier + 1}단계 ${fam} ${n}체인 ${k + 1}번째`).toEqual({ left: 0, spawned: 0 });
      expect(s.chainsByFamily[fam]![n - 1]).toBe(3); // 체인 자체는 그대로 센다
    }
  });

  it('실제 전투(봇) 동안 바에는 스킬·폭주·해방 블록만 있고, 새 기록의 콤보 칸은 0', () => {
    for (const f of FACTIONS) for (let seed = 1; seed <= 6; seed++) {
      const s = playCombatBot(createCombat(seed, { enemy: getEnemy('test-elite'), params: paramsAt(f.id, 3) }));
      expect(s.status).not.toBe('playing');
      expect(s.tray.every((b) => ['skill', 'void', 'liberation'].includes(b.kind))).toBe(true);
      expect(buildBattleRecord(s, { factionId: f.id })).toMatchObject({ combosTriggered: 0, comboBlocksUsed: 0 });
    }
  });

  it('데이터·도움말에 콤보 블록이 없다', () => {
    expect(existsSync('src/data/evolution/combos.json')).toBe(false);
    expect(GLOSSARY.some((t) => t.id === 'combo')).toBe(false);
    for (const file of ['glossary', 'guides', 'screens', 'tutorial']) expect(readFileSync(`src/data/help/${file}.json`, 'utf8'), file).not.toContain('콤보');
  });
});

describe('옛 저장 호환', () => {
  it('콤보 횟수가 적힌 옛 전투 기록이 그대로 열리고 쓴 블록 수에도 들어간다', () => {
    const save = newSaveData('hollow', 0);
    const s = playCombatBot(createCombat(1, { enemy: getEnemy('test-a'), params: paramsAt('hollow', 1) }));
    recordBattle(save, { ...buildBattleRecord(s, { factionId: 'hollow' }), combosTriggered: 3, comboBlocksUsed: 2, finisherKind: 'combo', finisherTraitId: 'combo-t2' });
    const store: Record<string, string> = {};
    const storage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; } };
    writeSave(storage, save);
    const back = loadSave(storage)!;
    expect(back.meta.format).toBe(SAVE_FORMAT_VERSION);
    const rec = back.runLog.battles[0]!;
    expect(rec).toMatchObject({ combosTriggered: 3, comboBlocksUsed: 2, finisherKind: 'combo', finisherTraitId: 'combo-t2' });
    expect(blocksUsedIn(rec)).toBe(blocksUsedIn({ ...rec, comboBlocksUsed: 0 }) + 2);
  });

  it('싸우기 직전에 저장한 옛 모험(전투 재료에 콤보 규칙이 남아 있음)도 열리고 끝까지 싸운다 — 블록은 안 생긴다', () => {
    const exp = createExpedition({ factionId: 'hollow', seed: 7, hunger: 10, condition: 100, deck: ['prey-nest-a', 'elite-den-a', 'rest-a'] });
    for (let i = 0; exp.phase !== 'battle' && i < 200; i++) { placeAll(exp); advance(exp); }
    const snap = JSON.parse(JSON.stringify(serializeExpedition(exp, 1, 5)!));
    snap.exp.pending.params.combos = [{ id: 'combo-t2', family: 'family-c', minChain: 2, repeat: 2, powerInAttacks: 20 }];
    const r = restoreExpedition(snap);
    if (!r.ok) throw new Error('복원 실패');
    const b = startBattle(r.exp);
    b.enemy.hp = b.enemy.maxHp = 1e9;
    for (let k = 0; k < 3; k++) expect(useChain(b, 'family-c', 2)).toEqual({ left: 0, spawned: 0 });
    b.enemy.hp = 1;
    playCombatBot(b);
    finishBattle(r.exp, b);
    expect(r.exp.battles.at(-1)).toMatchObject({ combosTriggered: 0, comboBlocksUsed: 0 });
  });
});

describe('겉모습', () => {
  it('초월자 전용 블록(귀도)은 전과 같은 금색 토큰', () => {
    expect(blockTileColor('kit')).toBe('var(--bha-rare)');
    expect(readFileSync('src/ui/bha/v2/bha.css', 'utf8')).toContain('.bha-block--kit{--blk:var(--bha-rare)}');
    expect(readFileSync('src/ui/battle/tray.ts', 'utf8')).toContain("kb.voidSlot?.riskGain ? 'void' : kb.counter || kb.releaseOnly ? 'release' : 'kit'");
  });
});
