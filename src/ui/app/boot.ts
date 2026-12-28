// 켜기 (맨 마지막) (app.ts 에서 나눔, C.940)

import { loadSave } from '../../game';
import { CLOUD_BOOT_WAIT_MS, type CloudBootResult, needsLoginGate } from '../../cloudSave';
import { otherDeviceDialog } from '../cloudView';
import { allSlotSummaries, lastPlayedSlot, slotKey } from '../../saveSlots';
import { preDecodeIdle, preDecodeMemory, preDecodeNow } from '../bha/preDecode';
import { bootSaveArt, loadAllFonts, runBootLoad } from '../bootArt';
import { bootLoadingView } from '../bootView';
import { artBoxesSettled, precomputeArtBoxes } from '../bha/artBox';
import { showToast } from '../bha/nest';
import { trackFaction } from './labels';
import type { AppCtx } from './ctx';

/** 켜기 (맨 마지막) */
export function installBoot(ctx: AppCtx): void {
  const { testOn, store, root, cloudFake, cloud, cloudUi } = ctx;
  // 켤 때 로딩 (GDD 16-4 v6.579, C.865): 로그인 기억이 있으면 로그인 확인·계정 판 맞추기까지 로딩 화면에서 기다린 뒤 처음 화면 — [이어하기] 뒤에 계정 판이 늦게 덮는 일을 막는다.
  // 기억이 없으면 바로(SDK 안 받음). 오프라인·시간 초과(provisional 8초 = 로딩 상한, C.905)면 로컬 세이브로 처음 화면 + 작은 안내
  const bootTitle = (): void => {
    ctx.booted = true;
    if (ctx.resumeAccountLoad()) return; // 켤 때 로딩 중에 막기 창에서 기기를 되찾았다 — 계정 판을 다 받을 때까지 로딩을 잇는다 (C.984)
    ctx.titleScreen();
    afterBoot();
  };
  // 켤 때 로딩 하나 (C.902, GDD 16-4·17절): '로딩 중...' + 진행 막대 — 로그인 복원·계정 판 맞추기(위 C.865, 문구 없음)·글꼴·필수 그림 받기+디코드·카드 상자 재기를 같은 로딩 동안.
  // 최대 BOOT_PRELOAD_MAX_MS(provisional 8초)를 넘으면 남은 것은 뒤에서 이어 받고 처음 화면. 나머지 그림(적·장면 …)은 처음 화면 뒤 한가할 때
  const bootView = bootLoadingView(root);
  let bootCards = new Set<string>();
  const saveArt = () => {
    const n = lastPlayedSlot(allSlotSummaries(store));
    const s = n === null ? null : loadSave(store, slotKey(n));
    const r = s ? bootSaveArt(s, trackFaction(s), testOn) : null;
    if (r) bootCards = new Set(r.cards);
    return r;
  };
  const deps = { decode: preDecodeNow, idle: preDecodeIdle, boxes: precomputeArtBoxes, boxesSettled: artBoxesSettled, fonts: loadAllFonts, now: () => performance.now(), wait: (ms: number) => new Promise<void>((r) => { window.setTimeout(r, ms); }) };
  /** 켠 뒤 로그인으로 세이브가 바뀌었다 (C.984): 세이브와 상관없는 그림은 이미 받았다 — 그 세이브 그림만 */
  const loadAccountArt = (onProgress: (d: number, t: number) => void): Promise<void> => runBootLoad({ cloud: Promise.resolve(null), saveArt, onProgress, plan: { must: [], later: [] }, deps }).then(() => undefined);
  Object.assign(ctx, { loadAccountArt } satisfies Partial<AppCtx>);
  void runBootLoad({
    cloud: cloud?.booting() ? cloud.ready(CLOUD_BOOT_WAIT_MS) : Promise.resolve<CloudBootResult>('none'),
    cloudPending: !!cloud?.booting(),
    saveArt,
    onProgress: (d, t) => bootView.set(d, t),
    deps,
  }).then((res) => {
    // 측정 도구용 (scripts/perf/boot-load.cjs): 들고 있는 디코드 메모리 — 전체 · 그중 책장/스킨 카드(옛 C.883 방 미리 디코드와 같은 묶음)
    (window as unknown as { __bhaBoot?: unknown }).__bhaBoot = { ...res, mem: preDecodeMemory(), memCards: preDecodeMemory((u) => bootCards.has(u)) };
    bootTitle();
    const r = res.cloud;
    if (r === 'timeout' || r === 'offline') showToast({ eyebrow: '클라우드', title: r === 'offline' ? '연결이 없어 이 기기 세이브로 시작합니다' : '로그인 확인이 늦어 이 기기 세이브로 시작합니다', meta: '연결되면 이어서 맞춥니다.' }, 0, 3600);
  });
  /** 처음 화면을 그린 직후 한 번 — 켠 직후 (GDD 199장 2·4, C.325): 막힌 채 다시 켰으면 막기 창, 로그인 안 된 채(한 번도 고르지 않음·온라인)면 처음 로그인 창 */
  function afterBoot(): void {
    if (!cloudUi) return;
    const blocked = ctx.readBlockedFlag();
    if (blocked) {
      if (!ctx.closeBlocked) ctx.closeBlocked = otherDeviceDialog(cloudUi, blocked); // 로딩 중 이미 막혀 떴으면 그대로
    }
    // dev 서버(점검 스크립트 84개가 저장소를 비우고 처음 화면 버튼을 누른다)에서는 가짜 클라우드(`?cloudfake`)일 때만 — 배포 빌드에서는 늘
    else if (needsLoginGate(store, navigator.onLine !== false) && (!import.meta.env.DEV || cloudFake)) ctx.showLoginGate();
  }
}
