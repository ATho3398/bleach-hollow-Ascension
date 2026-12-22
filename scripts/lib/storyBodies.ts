// 스토리 난이도 측정 몸 고르기 (GDD 6-8 어려움·7-16, C.958): 일반 = 그 스테이지에 처음 닿은 몸 · 어려움 = HARD_AT 표(1챕터 = 4단계 몸 — 사용자 2026-12-08 "어려움 모험 1챕터는 일반 모험 4단계 난이도 정도로"),
// 어려움 6챕터부터 = 환생·붕옥으로 더 키운 몸(일반 6~8챕터 몸은 노력치 상한이라 전투력이 같다 — 어려움이 일반보다 세려면 더 키워야 한다). 종족 분기 없음
import { STAT_IDS } from '../../src/data/schema';
import { STAGES } from '../../src/data/adventure';
import type { StageDiff } from '../../src/engine/difficulty';
import { evCapsOf, evTotal } from '../../src/engine/evolution';
import { rebirthEvCapGain } from '../../src/engine/rebirth';
import type { SaveData } from '../../src/game';
import { combatPowerOfSave } from '../../src/home';
import type { EntryBody } from './storyChain';

export interface PlayerFile { player: number; entries: EntryBody[]; final: SaveData }
export interface Grow { rebirths: number; hogyoku: number }
/** 어려움 1~5챕터를 도전하는 몸 (3챕터부터 일반 그 챕터를 깬 뒤) = 일반 이 스테이지에 처음 닿은 몸 (provisional 측정 가정) */
export const HARD_AT: Readonly<Record<number, string>> = { 1: '3-2', 2: '3-6', 3: '4-1', 4: '5-2', 5: '6-3' };
/** 어려움 6~8챕터를 도전하는 몸 (provisional 측정 가정): 이 스테이지부터 이만큼 키운 몸 */
export const HARD_GROW: readonly { from: string; grow: Grow }[] = [
  { from: '6-1', grow: { rebirths: 1, hogyoku: 0 } },
  { from: '7-1', grow: { rebirths: 2, hogyoku: 0 } },
  { from: '8-1', grow: { rebirths: 3, hogyoku: 0 } },
  { from: '8-4', grow: { rebirths: 4, hogyoku: 0 } },
  { from: '8-7', grow: { rebirths: 5, hogyoku: 0 } },
  { from: '8-10', grow: { rebirths: 5, hogyoku: 30 } },
];

/** 다 키운 뒤 환생 n회 노력치 상한까지 다시 채우고 붕옥 강 수를 더한 몸 (원본은 그대로) */
export function growBody(src: SaveData, g: Grow): SaveData {
  const s = structuredClone(src);
  const e = s.evolution;
  const fill = (): void => { // 지금 배분 비율대로 상한까지, 능력치 하나 상한을 넘친 몫은 남은 칸에 고르게
    const cap = evCapsOf(e);
    for (let i = 0; i < 30 && evTotal(e.ev) < cap.total - 1; i++) {
      const open = STAT_IDS.filter((k) => e.ev[k] < cap.perStatOf[k] - 0.5);
      if (!open.length) break;
      const left = cap.total - evTotal(e.ev), w = open.reduce((a, k) => a + e.ev[k] + 1, 0);
      for (const k of open) e.ev[k] = Math.min(cap.perStatOf[k], e.ev[k] + (left * (e.ev[k] + 1)) / w);
    }
  };
  for (let n = 0; n < g.rebirths; n++) {
    fill();
    const gain = rebirthEvCapGain(s.rebirth, e);
    for (const k of STAT_IDS) s.rebirth.evCapBonus[k] += gain[k];
    s.rebirth.count++;
    e.evCapBonus = STAT_IDS.reduce((a, k) => a + s.rebirth.evCapBonus[k], 0);
  }
  fill();
  const ids = Object.keys(s.hogyoku.tracks) as (keyof typeof s.hogyoku.tracks)[];
  ids.forEach((id, i) => { s.hogyoku.tracks[id] = Math.floor((g.hogyoku + i) / ids.length); });
  return s;
}

/** 그 스테이지·갈래를 도전하는 몸 */
export function bodyFor(f: PlayerFile, stage: string, diff: StageDiff): EntryBody {
  const own = f.entries.find((b) => b.stage === stage)!;
  if (diff === 'normal') return own;
  const ch = Number(stage.split('-')[0]);
  const next = f.entries.find((b) => b.stage === HARD_AT[ch]);
  if (next) return { ...next, stage };
  const at = (id: string) => STAGES.findIndex((s) => s.id === id);
  const save = growBody(f.final, HARD_GROW.filter((g) => at(g.from) <= at(stage)).at(-1)!.grow);
  return { ...own, save, power: combatPowerOfSave(save) };
}
