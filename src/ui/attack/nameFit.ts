// 크게 뜨는 기술 이름을 두 몸 사이에 맞추기 (GDD 7-7, C.1002): 짧은 이름은 그대로, 길면 체인 수를 아래 줄로 → 글자 크기 단계 → 띄어쓰기 줄바꿈

/** 몸 상자 가장자리의 투명 여백 몫(px) — 이만큼은 상자에 걸쳐도 몸 그림에 닿지 않는다 */
const BODY_SLACK = 4;

/** 줄이는 단계 (글자 크기 토큰 --bha-fs-*) */
export const NAME_FIT_SIZES = ['3xl', '2xl', 'xl'] as const;
export interface NameFit { stacked: boolean; size: (typeof NAME_FIT_SIZES)[number] | null }

/** 장면 가운데(center)에 놓인 이름이 양쪽 몸에 닿지 않는 너비 (x = 몸 상자 가운데, w = 너비) */
export function nameRoom(center: number, foe: { x: number; w: number }, me: { x: number; w: number }): number {
  return Math.max(0, 2 * Math.min(center - (foe.x + foe.w / 2), me.x - me.w / 2 - center) + BODY_SLACK * 2);
}

/** 들어가는 첫 모양. widthOf = 그 모양을 적용하고 잰 너비. 끝까지 안 들어가면 가장 작은 글자 + 줄바꿈(wrapped) */
export function nameFit(room: number, hasSub: boolean, widthOf: (f: NameFit) => number): NameFit & { wrapped: boolean } {
  const tries: NameFit[] = [{ stacked: false, size: null }, ...(hasSub ? [{ stacked: true, size: null }] : []), ...NAME_FIT_SIZES.map((size) => ({ stacked: hasSub, size }))];
  for (const f of tries) if (widthOf(f) <= room) return { ...f, wrapped: false };
  return { ...tries[tries.length - 1]!, wrapped: true };
}
