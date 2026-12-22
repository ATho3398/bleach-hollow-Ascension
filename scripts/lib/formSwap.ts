// 진화체 비교용 몸 (GDD 8-7·7-16): 이어 깨기 봇이 남긴 몸 하나에 4단계 진화체만 갈아 끼운다 — 노력치·장비·강화·골드가 같아 진화체 차이만 남는다. 종족·진화체 분기 없음.
// 쓰는 곳 = scripts/form-sweep.ts
import { BALANCE } from '../../src/config/balance';
import { FORM_TABLE } from '../../src/data/evolution';
import { formCategoryOf, type FormDef } from '../../src/data/schema';
import { setForm } from '../../src/engine/testMode';
import type { SaveData } from '../../src/game';
import type { PlayerFile } from './storyBodies';
import { chainPlayerOf, equipOwnElement, FACTION_IDS, type Category } from './storyChain';

export interface FormCell { formId: string; factionId: string; category: Category; hidden: boolean }

/** 지금 쓰는 4단계 진화체 × 종족 전부 */
export function formCells(): FormCell[] {
  return FORM_TABLE.filter((f: FormDef) => f.tier === 4 && !f.retired)
    .flatMap((f) => FACTION_IDS.map((factionId) => ({ formId: f.id, factionId, category: formCategoryOf(f, factionId) as Category, hidden: !!f.hidden })));
}

/** 이 진화체를 낄 수 있는 봇인가 (같은 종족·같은 타입) */
export const fits = (c: FormCell, player: number): boolean => { const p = chainPlayerOf(player); return p.factionId === c.factionId && p.category === c.category; };

/** 진화체만 바꾼 몸 (원본 그대로). own = 제 속성 블록을 먼저 끼운다(사람이 하는 장착) */
export function withForm(src: SaveData, formId: string, own = true): SaveData {
  const s = structuredClone(src);
  setForm(s, formId, 0);
  s.evolution.ascended = true;
  if (own) equipOwnElement(s);
  return s;
}

/** 그 스테이지에 처음 닿은 몸 */
export const entryOf = (d: PlayerFile, stage: string): SaveData => d.entries.find((e) => e.stage === stage)!.save;

/** 측정에만 덮어쓰는 고유 능력 수치: { "진화체 id": { "종족": { 키: 값, release: { … } } } } — 파일 값은 그대로 */
export type EvoOver = Record<string, Record<string, Record<string, unknown>>>;
export function applyEvoOver(o: EvoOver): void {
  const forms = BALANCE.provisional.evoUniques.forms as Record<string, Record<string, Record<string, unknown>>>;
  for (const [id, byFac] of Object.entries(o)) for (const [fac, v] of Object.entries(byFac)) {
    const t = ((forms[id] ??= {})[fac] ??= {});
    for (const [k, x] of Object.entries(v)) t[k] = k === 'release' ? { ...(t.release as object | undefined), ...(x as object) } : x;
  }
}
