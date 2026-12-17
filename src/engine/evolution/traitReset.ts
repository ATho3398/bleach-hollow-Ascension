// 특성 초기화권 — 고른 특성 칸 1개 비우기 (코딩393, GDD 8-6 · 18절 U-22 — 사용자 2026-12-07 "ㄴㄴ 특성초기화권 써서 초기화시켜서 빈칸 만들어둬야지만 가능함.
// 그거 아님 걍 날라가는거"). 특성 구조는 그대로(받은 특성 영구, 보유 = 칸, 탈착 없음): 고른 진화 특성 하나를 지워 칸을 비운다.
//  빈 칸은 다음 3·4단계 진화 때 새 특성을 받는다(칸이 다 차 있으면 받을 특성은 그냥 날아감 — gainEvolutionAbility 그대로).
//  대상 = 받은 진화 특성 전부. 진화해도 남는 강제 특성(허우적 — permanent)은 대상 아님(GDD 8-6 v6.444 마스터AW 확정, C.714). 탈착 특성은 원래 [빼기]가 있어 대상 아님.
//  이번 생 3단계 특성(pending)을 지우면 pending 표시도 같이 지운다. 종족·진화체 분기 없음(CLAUDE.md 2번). 가방 품목·런 로그는 src/inventory.ts useTraitReset.
import { uniqueAbility } from '../../data/evolution';
import type { EvolutionState } from './evolution';
import { dropOwnedAbility } from './formAbilities';

/** 지울 수 있는 특성 id 들 (얻은 순서) */
export function traitResetTargets(e: Pick<EvolutionState, 'abilities'>): string[] {
  const permanent = (id: string): boolean => {
    if (!id.startsWith('uniq:')) return false;
    try { return uniqueAbility(id.slice(5)).permanent === true; } catch { return false; }
  };
  return Object.keys(e.abilities?.owned ?? {}).filter((id) => !permanent(id));
}

/** 고른 특성을 지워 칸을 비운다 (품목·기록은 부르는 쪽) */
export function applyTraitReset(e: EvolutionState, id: string): { ok: true } | { ok: false; reason: string } {
  if (!e.abilities || !traitResetTargets(e).includes(id)) return { ok: false, reason: '비울 수 없는 특성입니다' };
  dropOwnedAbility(e.abilities, id);
  return { ok: true };
}
