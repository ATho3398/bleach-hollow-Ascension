// 저장소·화면 스택·기기 틀 (맨 먼저) (app.ts 에서 나눔, C.940)

import type { ExpeditionState } from '../../engine/expedition';
import type { SaveData } from '../../game';
import { openLocalStore } from '../localStore';
import { collectSlotChunks } from '../../saveSlots';
import { forgetConfirmedChunks, isChunkStorageKey } from '../../saveCodec';
import { setSpeed } from '../expeditionView';
import { createDevice } from '../bha/device';
import { installMouseDragScroll } from '../bha/dragScroll';
import { ScreenStack } from '../bha/select';
import { showToast } from '../bha/nest';
import { testStorage, type FullStorage } from '../../engine/testMode';
import { initTestMode, testSpeed } from '../testMode';
import type { AppCtx } from './ctx';

/** 저장소·화면 스택·기기 틀 (맨 먼저) */
export function installCore(ctx: AppCtx): void {
  const { host } = ctx;
  // 테스트 모드 (GDD 38장): 켜져 있으면 세이브 키를 모두 테스트 칸(bha-save-test…)으로 바꿔 끼운 저장소를 쓴다 — 진짜 세이브는 읽지도 쓰지도 않는다
  const testOn = initTestMode();
  const local = openLocalStore();
  const store: FullStorage = testOn ? testStorage(local.store) : local.store;
  if (local.blocked) setTimeout(() => showToast({ eyebrow: '저장 공간', title: '저장이 막혀 있어 진행이 남지 않습니다', meta: '브라우저 설정에서 이 사이트의 데이터 저장을 허용하세요.' }, 0, 8000), 1500);
  if (testOn) setSpeed(testSpeed());
  // 세이브 슬롯 (Q-3): 시작 화면에서 슬롯을 고르기 전에는 세이브가 없다. slot = 지금 플레이 중인 슬롯(1~3), 0 = 시작 화면
  ctx.save = null;
  ctx.slot = 0;
  // 덮어쓴 슬롯·지운 백업만 가리키던 압축 덩어리 정리 (C.72). 저장소가 막힌 환경이면 건너뛴다
  try {
    collectSlotChunks(store);
  } catch {
    /* 저장소 없음 */
  }
  // C.139: 다른 창이 저장소를 바꾸면(잠금 이전 버전 창 등) 확인해 둔 덩어리 해시를 잊는다 — 다음 저장이 덩어리 존재를 다시 본다
  window.addEventListener('storage', (e) => {
    if (isChunkStorageKey(e.key)) forgetConfirmedChunks(store);
  });
  /** 지금 진행 중인 원정 (처음 화면으로 돌아갈 때 중간 저장하려고 들고 있는다) */
  ctx.activeExp = null;
  ctx.confirmingTitle = false;

  // 기기 틀(GDD 16장): 모든 화면은 LCD 창(dev.view) 안에 그린다. 뒤로 = 열린 창·레이어 닫기(device) → 화면 스택 한 단계 뒤로 → 더 갈 곳이 없는 홈(방)이면 처음 화면 확인(GDD 124장 1, C.198).
  // 잠긴 화면(전투·원정)이나 다른 화면에서는 처음 화면으로 가지 않는다 (104장 7 버그 — 홈 표시(home)가 있는 화면 하나뿐일 때만)
  const nav = new ScreenStack({ save: () => dev.focusMark(), restore: (m) => dev.restoreFocus(m) }); // 뒤로 돌아오면 들어갔던 칸으로 초점 (GDD 176장 8)
  nav.onChange = (ids) => { document.documentElement.dataset.bhaNav = ids.join('>'); }; // 뒤로 검수 표지 (C.666)
  installMouseDragScroll(); // PC: 넘치는 칸은 어디를 잡고 끌어도 넘어간다 (GDD 14절 '스크롤')
  const dev = createDevice(host, {
    onCancel: () => {
      const r = nav.cancel();
      if (r === 'home') ctx.askReturnToTitle();
      if (r !== 'none') return true;
      lockedBack();
      return true;
    },
    // C.202 (GDD 128장 4): 뒤로는 어느 화면에서도 무언가 한다 — 버튼을 끄지 않는다
    canCancel: () => true,
    onRotate: (rotated) => ctx.rotateEvent(rotated ? 'portrait' : 'landscape'),
  });
  const root = dev.view;
  /**
   * 잠긴 화면·맨 처음 화면의 뒤로 (GDD 128장 4, C.202): 화면 스스로 처리기(onScreenBack — 걷기 일시정지·흡수 넘어가기 확인 등)가 없으면
   * 화면이 '뒤로 = 이 버튼'으로 표시한 버튼([data-back], 결과 [확인]·연출 [계속] 등)을 누르고, 그것도 없으면 안내 한 줄. 뒤로가 아무 반응 없는 화면은 없다
   */
  function lockedBack(): void {
    const b = [...root.querySelectorAll<HTMLElement>('[data-back]')].find((e) => e.getClientRects().length > 0 && !(e as HTMLButtonElement).disabled);
    if (b) return b.click();
    showToast(nav.top?.id === 'title' ? { eyebrow: '뒤로', title: '처음 화면입니다' } : { eyebrow: '뒤로', title: '지금은 ✓ 로 진행합니다' });
  }

  Object.assign(ctx, { testOn, local, store, nav, dev, root } satisfies Partial<AppCtx>);
}
