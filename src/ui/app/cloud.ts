// 클라우드 저장·한 기기만·처음 로그인 창 (app.ts 에서 나눔, C.940)

import { markExpeditionLeft } from '../../engine/expedition';
import { BUILD_ID } from '../../pwa';
import { CLOUD_SWAP_KEY, CloudSync, deviceLabel, firstGateNote, markLoginGateDone, type AccountLoadPhase, type ActiveDevice } from '../../cloudSave';
import { discardConfirmDialog, GATE_TEXT, loginGateDialog, otherDeviceDialog, type CloudUi } from '../cloudView';
import { isStandalone } from '../../pwaInstall';
import { measureClockSkew } from '../../netClock';
import { bootLoadingView, type BootLoadingView } from '../bootView';
import { signalHold } from '../bha/hold';
import { showToast } from '../bha/nest';
import type { AppCtx } from './ctx';

/** 클라우드 저장·한 기기만·처음 로그인 창 */
export function installCloud(ctx: AppCtx): void {
  const { testOn, store, nav } = ctx;
  // 클라우드 세이브 (GDD 196장, C.323): 로그인은 선택. Firebase 층(cloudFirebase.ts + SDK)은 로그인 버튼을 누르거나 이미 로그인된 기기에서만 동적 import.
  // 테스트 모드(가짜 저장소)에서는 아예 없다. 저장할 때마다 schedule(묶어서 올림), 연결되면 onOnline, 앱이 숨겨지면 flush
  const cloudFake = import.meta.env.DEV && new URLSearchParams(location.search).has('cloudfake');
  const cloud: CloudSync | null = testOn ? null : new CloudSync({
    storage: store,
    // 점검용 가짜(`?cloudfake`, dev 서버만 — 배포 빌드에서는 이 분기가 빠진다): 실제 Google 로그인 없이 설정 줄·고르기 창을 찍는다 (scripts/c323-proof.cjs)
    loadBackend: () => (cloudFake
      ? import('../../cloudFake').then((m) => m.loadFakeBackend())
      : import('../../cloudFirebase').then((m) => m.loadFirebaseBackend())),
    build: BUILD_ID,
    current: () => ({ slot: ctx.slot, save: ctx.save }),
    // ③ '이 기기의 진행은 사라진다' (GDD 16-4 v6.336, C.616)
    confirmDiscard: (o) => discardConfirmDialog(o),
    // 이 기기 세이브가 통째로 바뀌었다(계정 데이터로·로그아웃) → 열어 둔 슬롯을 닫고 처음 화면. 로그아웃이면 처음 로그인 창
    onReplaced: () => onCloudReplaced(),
    notify: (title, meta) => showToast({ eyebrow: '클라우드', title, meta }, 0, 4600),
    deviceName: deviceLabel(navigator.userAgent, isStandalone()),
    onBlocked: (by) => onCloudBlocked(by),
    onUnblocked: () => onCloudUnblocked(),
    onAccountLoad: (phase) => onAccountLoad(phase),
    online: () => navigator.onLine !== false,
    clockSkew: () => measureClockSkew(),
  });
  const cloudUi: CloudUi | undefined = cloud ? {
    state: () => cloud.state(),
    // 로그인에 성공하면 로딩이 게임을 닫는다(아래 onAccountLoad) — 그 전에 지금 진행을 저장해 둔다. 닫을 때 저장하면 '올리지 못한 진행'으로 보여 괜히 묻는다 (C.984)
    signIn: (o) => (ctx.persist(), cloud.signIn(o)),
    signInGuest: (o) => (ctx.persist(), cloud.signInGuest(o)),
    signOut: (o) => cloud.signOut(o),
    switchAccount: (kind, email, password) => (ctx.persist(), cloud.switchAccount(kind, email, password)),
    email: (kind, email, password) => (ctx.persist(), cloud.emailAction(kind, email, password)),
    link: (kind, email, password) => (ctx.persist(), cloud.linkAccount(kind, email, password)),
    reclaim: () => cloud.reclaim(),
    warm: () => cloud.warm(),
    retry: () => cloud.retryNow(),
    notify: (title, meta) => showToast({ eyebrow: '클라우드', title, meta }, 0, 4600),
    onChange: (cb) => cloud.onChange(cb),
  } : undefined;
  /** 계정 데이터로 이 기기 세이브가 바뀌었다 (GDD 16-4 v6.336, C.616): 열어 둔 슬롯을 닫고(옛 세이브를 더 저장하지 않게 save = null) 처음 화면. 로그인이 풀렸으면(로그아웃) 처음 로그인 창 */
  function onCloudReplaced(): void {
    if (loadView) return; // 로딩이 끝나면 처음 화면으로 간다
    ctx.titleScreen();
    if (cloud && !cloud.state().user) showLoginGate();
  }
  // 켠 뒤 로그인·기기 되찾기 = 로딩 다시 (GDD 16-4, C.984 — 사용자 2026-12-28 "로그인하고 정보 불러오기할 때 조작 못하게 로그인하면 로딩 다시해"):
  // 게임을 닫고(save = null — 로딩 중 저장·올리기가 없다) 켤 때와 같은 로딩 화면. 화면에 누를 것이 없고 잠긴 화면이라 터치·기기 버튼·단축키가 모두 갈 곳이 없다
  let loadView: BootLoadingView | null = null;
  let loadSeq = 0;
  function openLoad(): BootLoadingView {
    if (loadView) return loadView;
    signalHold('leave');
    closeGate?.();
    ctx.titleScreen(); // 열어 둔 슬롯을 닫는다
    let view!: BootLoadingView;
    ctx.nav.reset({ id: 'account-load', locked: true, render: () => { view = bootLoadingView(ctx.root); view.set(0, 2); ctx.tickCorner(); } });
    loadView = view;
    return view;
  }
  function onAccountLoad(phase: AccountLoadPhase): void {
    if (!ctx.booted) return; // 켤 때 로딩이 화면을 덮고 있다 — 끝날 때 resumeAccountLoad
    const seq = ++loadSeq;
    if (phase === 'loading' || phase === 'ask') return openLoad().wait();
    if (phase === 'failed') return openLoad().fail({ onRetry: () => void cloud?.retryLoad(), onBack: () => void cloud?.cancelLoad() });
    if (!loadView) return;
    const view = loadView;
    const finish = (): void => {
      if (seq !== loadSeq) return; // 그 사이 다시 로딩이 시작됐다
      loadView = null;
      ctx.titleScreen();
    };
    if (phase !== 'ready') return finish();
    view.wait();
    void ctx.loadAccountArt((d, t) => { if (seq === loadSeq) view.set(d, t); }).then(finish, finish); // 바뀐 세이브의 그림까지 받고 처음 화면
  }
  /** 켤 때 로딩이 끝났는데 계정 로딩이 남아 있으면 이어서 띄운다 */
  function resumeAccountLoad(): boolean {
    const phase = cloud?.accountLoad() ?? null;
    if (!phase) return false;
    onAccountLoad(phase);
    return true;
  }
  // 한 기기만 (GDD 199장 4, C.325): 잠긴 화면(전투·원정·연출)에서 막히면 원정 떠남 시각을 적고 저장한 뒤 표시를 남기고 다시 켠다 — 켜지면 처음 화면 + 막기 창(차지하지 않음).
  // 안 잠긴 화면이면 저장하고 처음 화면으로 돌아가 막기 창. 표시는 sessionStorage(같은 탭의 다시 켜기까지만 — 앱을 껐다 켜는 것은 '켜짐'이라 다시 차지한다)
  const CLOUD_BLOCKED_SESSION_KEY = 'bha-cloud-blocked';
  function readBlockedFlag(): ActiveDevice | null {
    try {
      const raw = JSON.parse(sessionStorage.getItem(CLOUD_BLOCKED_SESSION_KEY) ?? 'null') as ActiveDevice | null;
      return raw && typeof raw.device === 'string' && typeof raw.at === 'number' ? raw : null;
    } catch {
      return null;
    }
  }
  function writeBlockedFlag(by: ActiveDevice | null): void {
    try {
      if (by) sessionStorage.setItem(CLOUD_BLOCKED_SESSION_KEY, JSON.stringify(by));
      else sessionStorage.removeItem(CLOUD_BLOCKED_SESSION_KEY);
    } catch {
      /* 저장소가 막혀 있으면 이번 실행만 */
    }
  }
  ctx.closeBlocked = null;
  let closeGate: (() => void) | null = null;
  function onCloudBlocked(by: ActiveDevice): void {
    if (!cloudUi) return;
    writeBlockedFlag(by);
    if (ctx.closeBlocked) return; // 이미 막기 창이 떠 있다(저쪽이 다시 차지했다) — 그대로
    if (nav.top?.locked) {
      // 전투·원정·연출: 앱 이탈과 같은 처리(GDD 192장 1) — 떠난 시각을 적고 저장한 뒤 다시 켠다(이어 하기 시한 안이면 그 지점부터)
      if (ctx.save && ctx.slot !== 0) {
        if (ctx.activeExp && ctx.activeExp.phase !== 'ended' && ctx.save.activeExpedition) markExpeditionLeft(ctx.save.activeExpedition, Date.now());
        ctx.persist();
      }
      window.location.reload();
      return;
    }
    if (ctx.save && ctx.slot !== 0) ctx.persist();
    closeGate?.();
    ctx.titleScreen();
    ctx.closeBlocked = otherDeviceDialog(cloudUi, by);
  }
  function onCloudUnblocked(): void {
    writeBlockedFlag(null);
    const was = ctx.closeBlocked;
    ctx.closeBlocked = null;
    was?.();
    if (!was || !cloud) return;
    if (cloud.state().user) showToast({ eyebrow: '클라우드', title: '이 기기에서 이어 합니다' }, 0, 3200);
    else showLoginGate(); // 막기 창에서 로그아웃했다 → 다시 고른다
  }
  /** 처음 로그인 창 (GDD 199장 2): 처음 화면 위에. 로그인하면 기억해 다음부터 안 띄운다. 뒤로(로그인 없이)는 기억하지 않는다 — 다음에 다시 묻는다 */
  function showLoginGate(): void {
    if (!cloudUi || !cloud || loadView || closeGate || ctx.closeBlocked) return;
    closeGate = loginGateDialog(cloudUi, (how, why) => {
      closeGate = null;
      // GDD 222장 2: 로그인·[로그인 없이 하기]·게스트 실패는 기억해 다시 안 띄운다(뒤로만 다음에 다시 묻는다). 게스트 실패는 쉬운 말로 알리고 로그인 없이 계속
      if (how !== 'skipped') markLoginGateDone(store);
      if (how === 'guest-failed') showToast({ eyebrow: '클라우드', title: `${(why ?? '게스트로 시작하지 못했습니다.').replace(/\.$/, '')} — 로그인 없이 하기로 계속합니다`, meta: GATE_TEXT.guestFailed }, 0, 4600);
      else if (how !== 'signed-in' && firstGateNote(store)) showToast({ eyebrow: '클라우드', title: '로그인 없이 시작합니다', meta: GATE_TEXT.skipped }, 0, 3200); // 처음 한 번만
      });
  }
  ctx.booted = false;
  if (cloud) {
    cloud.start({ blocked: readBlockedFlag() });
    window.addEventListener('online', () => cloud.onOnline());
    window.addEventListener('storage', (e) => { if (e.key === CLOUD_SWAP_KEY) cloud.replacedElsewhere(); }); // 다른 탭이 계정을 바꿨다 (C.933)
    window.addEventListener('pagehide', () => void cloud.flush());
    document.addEventListener('visibilitychange', () => { if (document.hidden) void cloud.flush(); else cloud.onVisible(); });
    window.addEventListener('pageshow', () => { if (!document.hidden) cloud.onVisible(); });
  }

  Object.assign(ctx, { cloudFake, cloud, cloudUi, readBlockedFlag, showLoginGate, resumeAccountLoad } satisfies Partial<AppCtx>);
}
