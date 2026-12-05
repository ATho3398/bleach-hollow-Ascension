// 세이브 형식 109 → 110 (코딩381, GDD 8-6 4단계 특성 풀): 옛 4단계 특성(evo:<한 줄 특성> · el4:<속성> · uniq:<4단계 히든 전용>)을
// 같은 칸 풀의 첫 일반 특성(t4:<id>)으로 바꾼다 — 같은 자리(얻은 순서)·이미 가졌으면 뺌·칸이 없는 진화체(실패형 등)면 뺌.
// 옛 특성이 어느 진화체 몫인지: 지금 진화체가 그 특성을 주던 진화체면 그것, 아니면 그 특성을 주던 첫 4단계 진화체(진화체 표 순서).
import { FORM_TABLE } from './data/evolution';
import { evoFormEntry } from './data/evolution/uniques';
import { kindSlot } from './data/evolution';
import { FACTIONS } from './data/factions';
import type { FormDef } from './data/schema';
import { firstNormalTraitOf } from './engine/evolution/traitPool';

const isRec = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** 옛 4단계 특성 id 를 그 진화체가 주던 4단계 진화체인가 (C.499 대표 특성 규칙 — 옛 한 줄 특성·고유 능력으로 옮긴 특성 포함) */
function oldTier4IdOf(form: FormDef, id: string, factionId: string | null): boolean {
  if (form.tier !== 4) return false;
  if (id.startsWith('evo:')) {
    const key = id.slice(4);
    const facs = factionId ? [factionId] : FACTIONS.map((f) => f.id);
    return facs.some((f) => { const e = evoFormEntry(form.id, f); return e?.trait === key || e?.innateTrait === key; });
  }
  if (id.startsWith('uniq:')) return kindSlot(form.label.kind).element === 'unique' && form.label.kind === id.slice(5);
  if (id.startsWith('el4:')) return form.label.elements.join('+') === id.slice(4);
  return false;
}

/** 옛 4단계 특성인가 (머리로) */
export function isOldTier4AbilityId(id: string): boolean {
  if (id.startsWith('evo:') || id.startsWith('el4:')) return true;
  return id.startsWith('uniq:') && FORM_TABLE.some((f) => oldTier4IdOf(f, id, null));
}

/** 그 옛 특성을 주던 4단계 진화체: 지금 진화체 우선 */
function sourceFormOf(id: string, currentFormId: string | null | undefined, factionId: string | null): FormDef | null {
  const cur = currentFormId ? FORM_TABLE.find((f) => f.id === currentFormId) : undefined;
  if (cur && oldTier4IdOf(cur, id, factionId)) return cur;
  return FORM_TABLE.find((f) => !f.retired && oldTier4IdOf(f, id, factionId)) ?? FORM_TABLE.find((f) => oldTier4IdOf(f, id, null)) ?? null;
}

/** 진화 상태 하나(raw) 의 특성 보유를 바꾼다. 바꾼 수를 돌려준다 */
export function migrateEvolutionTrait4(evo: unknown, factionId: string | null): number {
  if (!isRec(evo) || !isRec(evo.abilities) || !isRec(evo.abilities.owned)) return 0;
  const l = evo.abilities as { owned: Record<string, number>; equipped?: string[]; pending?: string; detached?: string[] };
  let changed = 0;
  const next: [string, number][] = [];
  for (const [id, v] of Object.entries(l.owned)) {
    if (!isOldTier4AbilityId(id)) { next.push([id, v]); continue; }
    changed++;
    const form = sourceFormOf(id, typeof evo.formId === 'string' ? evo.formId : null, factionId);
    const to = form ? firstNormalTraitOf(form.id) : null;
    if (to && !next.some(([x]) => x === to) && !(to in l.owned)) next.push([to, 1]);
  }
  if (changed === 0) return 0;
  l.owned = Object.fromEntries(next);
  if (l.pending !== undefined && !(l.pending in l.owned)) delete l.pending;
  // 칸 = 보유 전부(얻은 순서) — formAbilities.syncEquipped 와 같은 규칙
  l.equipped = Object.keys(l.owned);
  return changed;
}

/** 세이브 전체 (트랙마다 진화 상태 + 원정 중간 저장 안의 진화 사본) */
export function migrateSaveTrait4(tracks: readonly unknown[]): void {
  for (const t of tracks) {
    if (!isRec(t)) continue;
    const fac = typeof t.factionId === 'string' ? t.factionId : null;
    migrateEvolutionTrait4(t.evolution, fac);
    const ax = t.activeExpedition;
    if (isRec(ax) && isRec(ax.exp)) migrateEvolutionTrait4(ax.exp.evolution, fac);
  }
}
