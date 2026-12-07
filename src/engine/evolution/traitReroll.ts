// 특성 초기화권 — 이번 생 4단계 특성 다시 뽑기 (코딩393, GDD 8-6 v6.413 · 18절 U-22 해제 — 사용자 2026-12-07 "특성이랑 노력치 관련 초기화권 만들어",
// 기획D level-design-1205 ⑦장). 지금 규칙(받은 특성은 영구, 보유 = 칸) 위에서 '그 칸 특성을 같은 진화체 칸 풀에서 다시 뽑기'만 한다 — 보유·탈착 구조는 그대로.
//  대상 = 이번 생 4단계 진화로 받은 풀 특성(t4:) 1개(그 뒤 다시 뽑았으면 바뀐 것). 3단계 특성·강제 칸(허우적·다시 일어남)·지난 생 특성은 대상 아님.
//  결과 = pickPoolTrait(그 진화체, 가진 특성 전부 — 지금 것 포함이라 늘 다른 것, 시드 = 단계 시드 ⊕ 쓴 횟수) → 결정적. 풀에 남은 게 없으면 못 쓴다.
// 종족·진화체 분기 없음(CLAUDE.md 2번). 가방 품목 차감·런 로그는 src/inventory.ts useTraitReset.
import { BALANCE } from '../../config/balance';
import { tryGetForm } from '../../data/evolution';
import type { RunLog } from '../runLog';
import type { EvolutionState } from './evolution';
import { pickPoolTrait, T4_PREFIX } from './traitPool';
import { swapOwnedAbility } from './formAbilities';

type LogPart = Pick<RunLog, 'tiers' | 'rebirths' | 'traitRerolls'>;

/** 이번 생 4단계 진화체 id (없으면 null — 4단계 전·실패형 포함 4단계가 아니면) */
export function lifeTier4FormId(e: Pick<EvolutionState, 'formId' | 'formHistory'>): string | null {
  const t4 = Math.max(...BALANCE.provisional.abilityGain.tiers);
  const ids = [...e.formHistory, ...(e.formId ? [e.formId] : [])];
  return ids.find((id) => tryGetForm(id)?.tier === t4) ?? null;
}

/** 이번 생 4단계 특성 (다시 뽑은 뒤면 바뀐 것). 지금 보유에 없으면 null */
export function lifeTier4Trait(e: Pick<EvolutionState, 'formId' | 'formHistory' | 'abilities'>, log: LogPart): { formId: string; id: string } | null {
  const formId = lifeTier4FormId(e);
  if (!formId) return null;
  const since = log.rebirths.at(-1)?.at ?? -Infinity;
  const rec = [...log.tiers.evolutions].reverse().find((r) => r.toFormId === formId && r.at >= since);
  const g = rec?.abilityGain;
  let cur = g && (g.kind === 'new' || g.kind === 'replaced') && g.id.startsWith(T4_PREFIX) ? g.id : null;
  if (!rec || !cur) return null;
  for (const rr of log.traitRerolls ?? []) if (rr.at >= rec.at && rr.formId === formId && rr.from === cur) cur = rr.to;
  return cur in (e.abilities?.owned ?? {}) ? { formId, id: cur } : null;
}

const REROLL_SALT = 0x2c1b3c6d;
/** 다시 뽑기 시드: 단계 시드 ⊕ 쓴 횟수 (결정적) */
export function traitRerollSeed(stageSeed: number, n: number): number {
  return (stageSeed ^ REROLL_SALT ^ Math.imul(n + 1, 0x9e3779b1)) >>> 0;
}

/** 지금 쓰면 뭐가 나오나 (바꾸지 않음). 못 쓰면 이유 */
export function traitRerollPreview(e: EvolutionState, log: LogPart): { ok: true; formId: string; from: string; to: string; n: number } | { ok: false; reason: string } {
  const cur = lifeTier4Trait(e, log);
  if (!cur) return { ok: false, reason: '이번 생 4단계 특성이 없다' };
  const n = log.traitRerolls?.length ?? 0;
  const got = pickPoolTrait(cur.formId, Object.keys(e.abilities?.owned ?? {}), traitRerollSeed(e.stageSeed, n));
  if (!got) return { ok: false, reason: '다시 뽑을 특성이 남지 않았다' };
  return { ok: true, formId: cur.formId, from: cur.id, to: got.id, n };
}

/** 다시 뽑는다 (특성 보유 바꿈만 — 품목·기록은 부르는 쪽) */
export function applyTraitReroll(e: EvolutionState, log: LogPart): { ok: true; formId: string; from: string; to: string; n: number } | { ok: false; reason: string } {
  const p = traitRerollPreview(e, log);
  if (!p.ok) return p;
  if (!e.abilities || !swapOwnedAbility(e.abilities, p.from, p.to)) return { ok: false, reason: '다시 뽑을 수 없다' };
  return p;
}
