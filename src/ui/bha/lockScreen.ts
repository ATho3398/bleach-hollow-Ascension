// 잠김 화면 공용 (GDD 10·14 v6.402, C.675 — 사용자 2026-12-07 "화면 전체를 잠금표시 해놓고, 아쥬커스 진화 후 해방 일케 해야지 … 무기랑 장비 같은 알림인데 알림크기다른거 장난치냐"):
// 잠긴 탭·화면은 내용 영역 전체를 이것 하나로 — 가운데 큰 자물쇠 + 한 줄. 제목 카드·[잠김] 배지·'~가 되면 ~가 열린다' 문장 없음. 모든 잠긴 탭이 같은 크기·모양.
import type { FactionConfig } from '../../engine/faction';
import { unlockLockText, type FeatureId } from '../../engine/unlocks';
import { el, icon } from './dom';

/** 잠김 화면 (글 그대로). key = data-locked 값(시험·캡처용) */
export function lockScreen(text: string, key: string): HTMLElement {
  const box = el('div', 'bha-lockscreen');
  box.dataset.locked = key;
  box.setAttribute('role', 'status');
  box.append(icon('i-lock', 'lg', 'bha-lockscreen__icon'), el('p', 'bha-lockscreen__text', text));
  return box;
}

/** 해금 표(engine/unlocks) 기능의 잠김 화면 — 문구는 그 기능의 해금 조건에서 */
export function featureLockScreen(faction: Pick<FactionConfig, 'tierNames' | 'ascension'>, id: FeatureId): HTMLElement {
  return lockScreen(unlockLockText(faction, id), id);
}
