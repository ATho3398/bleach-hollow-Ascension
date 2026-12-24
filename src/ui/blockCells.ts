// 블록 칸 표기 하나 (GDD 8-3): 가방·흡수·모험·내 상태 화면이 같은 이름과 같은 이유 문구를 쓴다
import { BLANK_BLOCK } from '../game';
import { MAX_TIER_INDEX } from '../engine/evolution';
import { isMainSlot, seatTraitId, slotKind, type SlotKind, type SlotView } from '../engine/absorb';
import type { FactionConfig } from '../engine/faction';

export interface BlockCell {
  index: number;
  kind: SlotKind;
  /** '메인' 또는 서브 칸 번호 'n번' (메인 칸이 있어도 노멀 자리는 늘 1~3번) */
  no: string;
  /** 이 칸에서 나오는 블록 id — 흐린 노멀 블록 포함, 안 나오면 null */
  id: string | null;
  /** 블록이 없는 칸의 짧은 글 */
  text: string;
}

export function blockCells(b: SlotView): BlockCell[] {
  const shift = isMainSlot(b, 0) ? 0 : 1;
  return b.slots.map((slot, index) => {
    const kind = slotKind(b, index);
    return {
      index, kind, no: kind === 'main' ? '메인' : `${index + shift}번`,
      id: kind === 'main' || kind === 'block' ? slot : kind === 'basic' ? seatTraitId(b, index) : null,
      text: kind === 'locked' ? '착용 불가' : kind === 'blank' ? BLANK_BLOCK.name : '비어 있음',
    };
  });
}

/** 끼운 블록 수 / 끼울 수 있는 칸 수 (착용 불가 칸은 안 센다, 빈 블록은 끼운 것으로) */
export function cellCountText(b: SlotView): string {
  const cells = blockCells(b).filter((c) => c.kind !== 'locked');
  return `${cells.filter((c) => c.kind === 'main' || c.kind === 'block' || c.kind === 'blank').length} / ${cells.length}`;
}

/** 착용 불가 칸의 까닭 */
export const LOCKED_SEAT_NOTE = '이 자리의 노멀 블록이 메인 칸으로 옮겨 갔습니다';

/** 메인 블록이 없는 몸의 가운데 잠금 칸 글: 마지막 단계 전 = 그 단계에 열림, 마지막 단계인데 없으면 이 진화체에는 없음 */
export function mainLockText(faction: FactionConfig, tierIndex: number): string {
  return tierIndex < MAX_TIER_INDEX ? `${faction.tierNames[MAX_TIER_INDEX]}에 열림` : '이 진화체에는 없음';
}
