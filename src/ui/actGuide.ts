// 따라 하기 안내 (GDD 13-6·13-7 v6.568, C.854 — 사용자 2026-12-14 "합성이랑 이런거 초반 튜토처럼 직접 유도하고"):
// 해금·타일 안내를 설명 카드 넘기기 대신 첫 모험 안내처럼 실제 버튼을 강조하고 그 버튼을 직접 눌러 넘어가게 한다.
// 장마다 오버레이 하나(각본 카드). 장의 act.done 선택자가 보이면 저절로 다음 장, 설명 장은 마지막 단계 대상에 닿으면 [다음].
// 길(stages)은 데이터(src/data/help/guides.json) — 종족 분기 없음. 다시 보기(도움말)는 옛 showGuide 그대로(설명 카드).
import { GUIDES, guideVars } from '../data/help';
import type { FactionConfig } from '../engine/faction';
import type { TextGuideId } from '../engine/tutorial';
import { tutorialOverlay } from './tutorialOverlay';

/** 선택자('@' 떼고)에 맞는 것이 화면에 보이나 */
export function shownNow(sel: string): boolean {
  const css = sel.startsWith('@') ? sel.slice(1) : sel;
  try {
    return [...document.querySelectorAll(css)].some((n) => n.getClientRects().length > 0);
  } catch {
    return false;
  }
}

/** 자리표시자({synthTile} 등)를 값만 바꿔 넣는다 */
const fill = (x: string, vars: Record<string, string>) => x.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? '');

/** [이전]이 갈 앞 설명 장 (따라 하기 장은 건너뛴다, GDD 13-7). 없으면 -1 */
export function prevExplainIndex(acts: readonly boolean[], i: number): number {
  for (let j = i - 1; j >= 0; j--) if (!acts[j]) return j;
  return -1;
}

export interface ActGuideOptions {
  /** 단계 글자 앞 이름 (예: '타일 안내') */
  label: string;
  /** 마지막 장 버튼 */
  finishLabel?: string;
  /** 장이 뜨기 직전 (물건 지급·자리표시자 값) — 돌려준 값은 그 뒤 장들의 자리표시자에 더한다 */
  onShow?: (sceneId: string) => Record<string, string> | void;
  /** 끝까지 갔거나 건너뛰었다 */
  onDone: (status: 'completed' | 'skipped') => void;
}

/** 따라 하기 안내 하나를 띄운다 */
export function runActGuide(faction: FactionConfig, id: TextGuideId, o: ActGuideOptions): void {
  const scenes = GUIDES[id];
  const acts = scenes.map((sc) => !!sc.act);
  const extra: Record<string, string> = {};
  /** 이미 한 따라 하기 장 — [이전]으로 돌아갔다 다시 나아갈 때 같은 행동을 다시 시키지 않는다 (GDD 13-7 '한 번 한 행동을 다시 시키지 않음') */
  const did = new Set<number>();
  const show = (i: number): void => {
    const scene = scenes[i];
    if (!scene) return o.onDone('completed');
    Object.assign(extra, o.onShow?.(scene.id) ?? {});
    const vars = { ...guideVars(faction), ...extra };
    const done = scene.act ? fill(scene.act.done, vars) : null;
    if (done && (did.has(i) || shownNow(done))) return show(i + 1); // 이미 했거나 이미 그 화면이면 따라 하기 장은 건너뛴다
    const back = prevExplainIndex(acts, i);
    const last = i === scenes.length - 1;
    tutorialOverlay(faction, {
      scenes: [scene], name: id, pauseLabel: null, finishLabel: last ? o.finishLabel ?? '알겠어요' : '다음', vars,
      script: {
        step: `${o.label} ${i + 1} / ${scenes.length}`,
        skip: true,
        act: done ? { selector: (scene.stages ?? []).map((st) => st.targets.map((t) => fill(t.replace(/^@/, ''), vars)).join(', ')).join(', '), autoFinish: true, done: () => shownNow(done) } : undefined,
        onPrev: !done && back >= 0 ? () => show(back) : undefined,
      },
      onFinish: (status) => {
        if (status !== 'completed') return o.onDone('skipped');
        if (done) did.add(i);
        window.setTimeout(() => show(i + 1), 300); // 다음 화면이 다 그려진 뒤
      },
    });
  };
  show(0);
}
