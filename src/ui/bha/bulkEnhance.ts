// 일괄 강화 창 (공용, GDD 9-1 v6.504 — 사용자 2026-12-09 "일괄강화 누르면 별도 창 나오고, 좌우 화살표 형식으로 두고 그거 누르고있으면 주르르륵 강화수치 올라가게 두면 될듯. 재료도 보여주고."):
// 공용 상세 창 틀(itemDialog) — 가운데 큰 목표 수치 + 양옆 버튼 [<<][<10][<] · [>][10>][>>] (v6.509 — 옛 ◀ ▶ 누르고 있기 가속 대체) · 아래 = 부르는 쪽이 그리는 줄(비용·효과) · [취소][강화].
// 종족·물건 무관 — 수치 범위와 줄 내용은 부르는 쪽이 준다(무기 부위 = weaponView).
import { button, el } from './dom';
import { itemDialog } from './itemUi';

/** 목표 버튼 6개 (GDD 9-1 v6.509, 사용자 2026-12-10 ">버튼이랑 10>, >>버튼 만들어서, 10> 누르면 한번에 10씩, >>누르면 한도 하에 최대치로" — 내리는 쪽 대칭 = 마스터 결정).
 *  줄 순서 = [<<][<10][<] 목표 [>][10>][>>]. 길게 누르기 가속 없음 */
export const BULK_STEPS = [
  { key: 'min', label: '<<', aria: '목표 가장 낮게', side: -1 },
  { key: 'dec10', label: '<10', aria: '목표 10 낮추기', side: -1 },
  { key: 'dec', label: '<', aria: '목표 1 낮추기', side: -1 },
  { key: 'inc', label: '>', aria: '목표 1 높이기', side: 1 },
  { key: 'inc10', label: '10>', aria: '목표 10 높이기', side: 1 },
  { key: 'max', label: '>>', aria: '목표 한도까지', side: 1 },
] as const;
export type BulkStep = (typeof BULK_STEPS)[number]['key'];

/** 버튼 하나 누른 뒤 목표 — 범위 [min, max] 밖으로 안 나감(10> 가 한도를 넘으면 한도까지) */
export function bulkStepTarget(target: number, min: number, max: number, step: BulkStep): number {
  const t = step === 'min' ? min : step === 'max' ? max : target + ({ dec10: -10, dec: -1, inc: 1, inc10: 10 } as const)[step];
  return Math.max(min, Math.min(max, t));
}

export interface BulkEnhanceSpec {
  /** 창 id (data-item-dialog) */
  id: string;
  /** 머리 줄 이름 ("칼날") */
  name: string;
  art: Node;
  /** 지금 강화 수치 */
  from: number;
  /** 갈 수 있는 최고 (가진 재화·재료 한도, ≤ hardMax) — from 보다 커야 창을 연다 */
  reach: number;
  /** 강화 최대 (100) */
  hardMax: number;
  /** 목표 수치에 맞춰 그리는 줄들 (비용 합계 / 보유 · 효과 지금 → 목표 · 열리는 칸) */
  rows: (target: number) => Node[];
  /** reach < hardMax 일 때 상한 이유 한 줄 ("골드가 모자라 +37까지") */
  capNote?: (reach: number) => string;
  onConfirm: (target: number) => void;
  /** 수치 글 (기본 '+n' — 붕옥 트랙 = 'n강', C.824) */
  fmt?: (n: number) => string;
}

/** 일괄 강화 창을 연다. 처음 목표 = 지금 + 1. 돌려주는 함수는 창을 닫는다 */
export function bulkEnhanceDialog(s: BulkEnhanceSpec): () => void {
  const min = s.from + 1;
  const max = Math.min(s.hardMax, s.reach);
  let target = min;
  const fmt = s.fmt ?? ((n: number) => `+${n}`);
  const num = el('b', 'bha-bulk__num bha-num');
  const rows = el('div', 'bha-bulk__rows');
  const btns = BULK_STEPS.map((d) => {
    const b = button({ label: d.label, size: 'small', onClick: () => {
      const t = bulkStepTarget(target, min, max, d.key);
      if (t === target) return;
      target = t;
      draw();
    } });
    b.classList.add('bha-bulk__step');
    b.setAttribute('aria-label', d.aria);
    b.dataset.bulkStep = d.key;
    return { b, side: d.side };
  });
  const draw = () => {
    num.replaceChildren(fmt(target));
    num.dataset.target = String(target);
    for (const { b, side } of btns) b.disabled = side < 0 ? target <= min : target >= max; // 한도에 닿은 쪽 = 흐림
    rows.replaceChildren(...s.rows(target));
  };
  const pick = el('div', 'bha-bulk__pick');
  const mid = el('div', 'bha-bulk__mid');
  mid.append(el('small', 'bha-bulk__label', `목표 (지금 ${fmt(s.from)})`), num);
  pick.append(...btns.slice(0, 3).map((x) => x.b), mid, ...btns.slice(3).map((x) => x.b));
  const content: Node[] = [pick];
  if (max < s.hardMax && s.capNote) content.push(el('p', 'bha-bulk__cap', s.capNote(max)));
  content.push(rows);
  draw();
  let close: () => void = () => {};
  close = itemDialog({
    heading: '일괄 강화', id: s.id, name: s.name, desc: '', art: s.art, content, cls: 'bha-bulkmodal', closeLabel: '취소',
    actions: [{ label: () => '강화', variant: 'primary', key: 'bulk-enhance', onClick: () => { close(); s.onConfirm(target); } }],
  });
  return close;
}
