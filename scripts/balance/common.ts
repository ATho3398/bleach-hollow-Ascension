// 여러 구간이 같이 쓰는 기준 — 기준 빌드·적 풀·봇 정책·평균

import { BALANCE } from '../../src/config/balance';
import { ENEMIES } from '../../src/data/enemies';
import { liberationStartGaugeOf, type CombatParams } from '../../src/engine/combat';
import type { ExpeditionState } from '../../src/engine/expedition';
import { addEnhance, buildCombatParams, gainTrait, isBasicBlockTrait, newBuild } from '../../src/engine/absorb';
import { NORMAL_ELEMENT } from '../../src/data/elements';
import { comboRulesOf, newEvolution } from '../../src/engine/evolution';
import { sanitizeDeck, type SaveData } from '../../src/game';

/** 봇의 보상 타일 목록 (C.140: 게임은 덱이 없어졌다 — GDD 85장 11번. 점검 기준을 바꾸지 않으려고 봇만 옛 '덱' 규칙(8장, 뽑은 타일 추가)을 들고 다닌다) */
export const botDecks = new WeakMap<object, string[]>();
export const botDeck = (tiles: SaveData['tiles'], fid: string): string[] => sanitizeDeck({ collection: tiles.collection, deck: botDecks.get(tiles) ?? [] }, fid);
/** 사람형 봇의 이어하기 판단 (GDD 121장 8, C.195): 둥지 칸에서 이어 온 체력이 이 비율 아래면 4바퀴 전이라도 귀환 — 사냥 힐이 줄어(4바퀴부터 0) 사람도 체력을 보고 이어 간다.
 *  리스크·흡수 점검 봇은 fullHp(체력 이어 가기 끔)로 다른 계통만 재고, 끝까지 이어 도는 위험은 '이어하기' 가드가 본다 */
export const HUMAN_CONTINUE_HP = 0.5;
export const CX = BALANCE.provisional.combat;
/** 계열 단계 기술 표를 읽을 종족 (두 종족의 계열 수치는 같으므로 하나로 점검한다) */
export const BALANCE_FACTION = 'hollow';
export const buildOf = (ids: string[]): Partial<CombatParams> => {
  const b = newBuild();
  for (const id of ids) if (!gainTrait(b, id).ok && isBasicBlockTrait(id)) addEnhance(b, NORMAL_ELEMENT); // 노멀 skill 특성 = 기본 블록 (C.184, GDD 111장 1): 고른 것처럼 노멀 강화 +1
  // 점검 봇은 1단계(진화 전)라 켜진 콤보가 없다. 콤보 효과는 아래 참고 빌드로 따로 본다 (GDD 17-3)
  return { ...buildCombatParams(b, BALANCE_FACTION), combos: comboRulesOf(newEvolution()), ...START };
};
/** C.17: 점검 봇의 시작 저장 게이지 = 새 세이브 안정 수치(stabilityStart)에 비례한 값 */
export const START = { liberationStartGauge: liberationStartGaugeOf() };
// C.15 (GDD 14-5): 적 풀 전체(테스트 고정 적 제외)를 패턴 종류별로 묶어서 본다. 종류마다 적 8종(속성 8, C.47) × N판
export const POOL_ENEMIES = ENEMIES.filter((e) => !e.testOnly);
// 섞음 봇 (GDD 23-2 "평범한 원정"): 흡수 화면마다 흡수와 놓아주기를 번갈아 한다
export const mixedWanted = (e: ExpeditionState) => e.absorbRecords.filter((a) => a.absorbed).length <= e.absorbRecords.filter((a) => !a.absorbed).length;
export const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
