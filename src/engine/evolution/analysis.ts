// 진화 트리 점검 (GDD 126장 C.220, npm run balance): ① 모든 진화체(일반 24 + 히든 12, 환생 횟수·리스크 게이지·교감·계보·미루기 수·빈사·빈사 귀환 수·지속 피해 처치 수도 무작위)가 어떤 상태에서 실제로 뽑힐 수 있는가 ② 무작위 상태에서 히든이 나오는 비율 ③ 가중 랜덤 곡선.
// 장착 특성·흡수 속성 분포·돌보기 상태·행동 기록을 무작위로 만들어 judgeEvolution 을 그대로 돌린다. 종족 무관, 데이터만 본다.
import { BALANCE } from '../../config/balance';
import { PLAYER_ELEMENT_IDS } from '../../data/elements';
import { TRAITS, isPlayerTrait } from '../../data/traits';
import type { FormDef } from '../../data/schema';
import { newBuild, gainTrait, isFull, type BuildState } from '../absorb/build';
import { createRng, nextFloat, nextInt, type Rng } from '../rng';
import { newEvolution, type EvolutionState } from './evolution';
import { judgeEvolution } from './judge';

export interface TreeReport {
  /** 진화체 id → 뽑힌 횟수 */
  picked: Record<string, number>;
  /** 한 번도 뽑히지 않은 진화체 */
  unreachable: string[];
  /** 단계별 표본 수와 히든 비율 */
  hiddenRate: Record<number, { samples: number; hidden: number }>;
}

/** 무작위 보유: 0~held 개, 속성 쏠림을 섞는다. 칸이 차면 가방으로(진화 판정은 가진 블록 전부) */
function randomBuild(rng: Rng, held: number, focus: string | null): BuildState {
  const b = newBuild();
  const n = nextInt(rng, held + 1);
  for (let i = 0; i < n; i++) {
    const pool = TRAITS.filter((t) => !t.boss && !t.formOnly && isPlayerTrait(t) && !b.owned.includes(t.id) && (focus === null || nextFloat(rng) < 0.3 || t.element === focus));
    if (pool.length === 0) break;
    gainTrait(b, pool[nextInt(rng, pool.length)]!.id, isFull(b) ? 'owned' : undefined);
  }
  return b;
}

/** 무작위 단계 흡수 분포: 1~3 속성에 몰리거나 고르게 */
function randomAbsorbs(rng: Rng): Record<string, number> {
  const total = 3 + nextInt(rng, 20);
  const focus = 1 + nextInt(rng, 4);
  const picks = [...PLAYER_ELEMENT_IDS].sort(() => nextFloat(rng) - 0.5).slice(0, focus);
  const out: Record<string, number> = {};
  for (let i = 0; i < total; i++) {
    const el = nextFloat(rng) < 0.8 ? picks[nextInt(rng, picks.length)]! : PLAYER_ELEMENT_IDS[nextInt(rng, PLAYER_ELEMENT_IDS.length)]!;
    out[el] = (out[el] ?? 0) + 1;
  }
  return out;
}

/** 진화 직전 상태 하나 (단계 tierIndex 에서 다음 단계로) */
export function randomState(rng: Rng, tierIndex: number, prevForms: readonly string[]): EvolutionState {
  const e = newEvolution(Math.floor(nextFloat(rng) * 2 ** 32));
  e.tierIndex = tierIndex;
  e.formHistory = [...prevForms];
  e.formId = prevForms[prevForms.length - 1] ?? null;
  e.elementAbsorbs = randomAbsorbs(rng);
  e.absorbs = Object.values(e.elementAbsorbs).reduce((a, b) => a + b, 0);
  e.releases = nextInt(rng, e.absorbs + 6);
  e.breakthroughs = nextFloat(rng) < 0.3 ? nextInt(rng, 6) : 0;
  e.elitesDefeated = nextInt(rng, 25);
  // C.220 안정형·사냥꾼·각성형 조건 칸
  e.faints = nextFloat(rng) < 0.3 ? 1 + nextInt(rng, 2) : 0;
  e.longAbsences = nextFloat(rng) < 0.2 ? 1 : 0;
  e.hunterRuns = nextFloat(rng) < 0.25 ? nextInt(rng, 5) : 0;
  e.practices = nextInt(rng, 40);
  e.cancels = nextFloat(rng) < 0.3 ? 1 + nextInt(rng, 4) : 0; // 진화 취소 1~4회 (허무형 = 허무 블록 10개 흡수 + 취소 2회↑, C.531·C.568 — 옛 '미루기' 자리)
  const evBase = nextInt(rng, 12);
  const even = nextFloat(rng) < 0.3;
  for (const k of Object.keys(e.ev) as (keyof typeof e.ev)[]) e.ev[k] = even ? evBase + 4 : nextInt(rng, 16);
  // C.532 혈·독 일반 진화 길 (GDD 8-5 v6.164): 빈사 귀환 수 · 길마다 그 속성 지속 피해 처치 수(조건의 0~2배)
  e.collapsedReturns = nextFloat(rng) < 0.4 ? 1 + nextInt(rng, 2) : 0;
  for (const path of BALANCE.provisional.evolution.specialPaths) {
    if (path.dotKills !== undefined && nextFloat(rng) < 0.5) (e.dotKills ??= {})[path.element] = nextInt(rng, path.dotKills * 2 + 1);
  }
  return e;
}

export function analyzeTree(table: readonly FormDef[], factionId: string, samples: number, seed: number): TreeReport {
  const rng = createRng(seed);
  const picked: Record<string, number> = {};
  const hiddenRate: TreeReport['hiddenRate'] = {};
  const t3 = table.filter((f) => f.tier === 3);
  for (const tierIndex of [0, 1, 2]) {
    const rec = (hiddenRate[tierIndex + 2] = { samples: 0, hidden: 0 });
    for (let i = 0; i < samples; i++) {
      const prev = tierIndex === 0 ? [] : tierIndex === 1 ? ['t2:base'] : ['t2:base', t3[nextInt(rng, t3.length)]!.id];
      const e = randomState(rng, tierIndex, prev);
      const focus = nextFloat(rng) < 0.6 ? PLAYER_ELEMENT_IDS[nextInt(rng, PLAYER_ELEMENT_IDS.length)]! : null;
      const build = randomBuild(rng, 3 + tierIndex, focus);
      const good = nextFloat(rng) < 0.85;
      const ctx = {
        factionId, build, hunger: good ? nextInt(rng, 60) : 60 + nextInt(rng, 41), condition: good ? 40 + nextInt(rng, 61) : nextInt(rng, 60), rebirths: nextFloat(rng) < 0.3 ? 1 + nextInt(rng, 4) : 0,
        risk: nextInt(rng, 101), bond: nextFloat(rng) < 0.3 ? 100 : nextInt(rng, 100), failLineage: nextFloat(rng) < 0.3, statTotal: 400 + nextInt(rng, 400),
        collapsed: nextFloat(rng) < 0.15, // 빈사로 귀환 (C.497 — 허무형 조건에서는 빠짐 C.531, 기록용)
      };
      const { form } = judgeEvolution(e, ctx, table);
      picked[form.id] = (picked[form.id] ?? 0) + 1;
      rec.samples++;
      if (form.hidden) rec.hidden++;
    }
  }
  // 판정에서 빠진 진화체(retired, GDD 8-5 v6.154)는 도달 점검 대상이 아니다
  return { picked, unreachable: table.filter((f) => !f.retired && !picked[f.id]).map((f) => f.id), hiddenRate };
}
