// 처음 화면·슬롯·종족·이름·설정 (app.ts 에서 나눔, C.940)

import { FACTIONS, getFaction } from '../../data/factions';
import { DEFAULT_GENDER, setActiveGender, type Gender } from '../../engine/gender';
import { fixParticles } from '../../engine/josa';
import { specialDungeonLabels, type FactionConfig } from '../../engine/faction';
import { RANK_HOLDERS } from '../../data/ranks';
import { monoNow } from '../bha/expClock';
import { absenceOf, resumeRankBattle, resumeTrial, applyStartLook, loadSave, lastLoadSaveError, newSaveData, readActiveExpedition, resumeTarget, settleLeftSpecial, settleTraining, accrueIdle, type SaveData, setIdentity, needsIdentity, REFUND_PREFIX } from '../../game';
import { numText } from '../../numText';
import { identityScreen, type IdentityMode } from '../identityView';
import { applyTheme } from '../bha/theme';
import { slotLine, speciesView, startView } from '../startView';
import { enterFullscreenOnStart } from '../fullscreen';
import { slotPickView, type SlotPickMode } from '../slotView';
import { confirmDialog } from '../confirmDialog';
import { IDLE } from '../bha/rotateResume';
import { allSlotSummaries, archiveOldSaves, SAVE_RESET_TEXT, saveResetNoticeActive, deleteSlot, lastPlayedSlot, slotKey, stashSlot } from '../../saveSlots';
import { backupFileName, exportRawSlot, needsMigration, recoverFromBackup } from '../../saveBackup';
import { setBgm } from '../bgm';
import { BALANCE } from '../../config/balance';
import { applySettingsNow, settingsView } from '../settingsView';
import { parseSlotSettings, setSlotSettingsHost } from '../settingsScope';
import { backupView } from '../backupView';
import { queueGuide } from '../../engine/tutorial';
import { showToast } from '../bha/nest';
import { newTestSave, openTestHogyoku } from '../../engine/testMode';
import { trackFaction } from './labels';
import { JADE_NAME } from '../../data/economy';
import { tryGetTranscendent } from '../../data/transcendents';
import { restoreLostTranscendents } from '../../transcendRestore';
import type { AppCtx } from './ctx';

/** 처음 화면·슬롯·종족·이름·설정 */
export function installTitle(ctx: AppCtx): void {
  const { testOn, store, nav, root } = ctx;
  // ── 시작 화면·슬롯 (Q-3) ──
  // C.178 (GDD 103장): 시작 화면·종족 고르기에서 연 설정은 공통만, 게임 안(방)에서 연 설정은 [공통]/[이 슬롯]. 저장 안 하고 뒤로면 설정 화면이 먼저 묻고 onBack
  /** [이름·성별 바꾸기]에서 돌아올 때 설정을 기타 탭으로 다시 연다 (C.326) — 한 번 쓰고 비운다 */
  let settingsReturnTab: 'etc' | null = null;
  const settingsOpener = (inGame: boolean) => () => {
    settingsReturnTab = null;
    ctx.open('settings', () => void settingsView(root, {
      tab: settingsReturnTab ?? undefined,
      onHelp: () => ctx.openHelp(undefined, true),
      onBackup: inGame && !testOn ? () => ctx.open('backup', () => backupView(root, ctx.save, ctx.persist, { slot: ctx.slot, storage: store, onApplied: reloadSlot })) : undefined,
      onIdentity: inGame && ctx.save ? editIdentity : undefined, // 설정 > 기타 [이름·성별 바꾸기] (GDD 199장 7)
      onBack: () => nav.pop(),
      commonOnly: !inGame,
      cloud: ctx.cloudUi, // 로그인·클라우드 세이브 줄 (GDD 196장) — 처음 화면 설정에서도 (새 기기에서 가져오기)
    }));
  };

  /** 슬롯 설정 (GDD 103장 5): 이 슬롯 세이브의 settings 를 설정 화면·실제 값에 건다. 슬롯을 열 때마다, 시작 화면이면 푼다 */
  function bindSlotSettings(): void {
    const n = ctx.slot;
    setSlotSettingsHost(ctx.save && n !== 0 ? {
      label: `슬롯 ${n}`,
      read: () => parseSlotSettings(ctx.save?.settings),
      write: (s) => {
        if (!ctx.save) return;
        ctx.save.settings = s as Record<string, boolean | number> | null;
        ctx.persist();
      },
      identity: { read: () => ({ name: ctx.save?.name ?? null, gender: ctx.save?.gender ?? DEFAULT_GENDER }) },
    } : null);
    setActiveGender(ctx.save?.gender);
    applySettingsNow();
  }

  /** 가져오기·되돌리기가 끝난 뒤: 그 슬롯을 저장소에서 다시 읽어 방으로 */
  function reloadSlot(): void {
    enterSlot(ctx.slot);
  }

  /** 시작 화면으로: 스택을 비우고 처음 화면 하나만 남긴다 */
  /** 안내가 떠 있다는 깃발을 모두 내린다: 안내 카드를 끝까지 보지 않고 치웠을 때(튜토리얼 건너뛰기·처음 화면·슬롯 바꾸기)는 onFinish 가 안 불려 방·월드맵 잠금이 남는다 */
  function resetGuideFlags(): void {
    ctx.guideOpen = false;
    ctx.recoverOpen = false;
    ctx.recoverFedHook = null;
    ctx.homeIntroOpen = false;
    ctx.forceAdventure = false;
  }

  function titleScreen(note = ''): void {
    resetGuideFlags();
    setBgm('nest');
    ctx.save = null;
    ctx.dress(null);
    ctx.slot = 0;
    bindSlotSettings();
    ctx.activeExp = null;
    ctx.rotate = IDLE;
    ctx.renderRotateCard();
    ctx.armBackTrap();
    nav.reset({ id: 'title', render: () => { renderTitle(note); root.scrollTop = 0; } });
  }

  function renderTitle(note = ''): void {
    // C.446 (GDD v6.055 8절): 옛 형식 세이브는 백업 키로 옮기고 새로 시작 — 안내 한 줄
    archiveOldSaves(store);
    const sums = allSlotSummaries(store);
    if (!note && saveResetNoticeActive(store, sums)) note = SAVE_RESET_TEXT;
    const last = lastPlayedSlot(sums);
    // 시작 화면의 테마: 가장 최근 슬롯의 종족, 없으면 등록된 첫 종족 (종족 id 로 분기하지 않는다)
    const lastSum = sums.find((x) => x.slot === last);
    applyTheme(lastSum && lastSum.state === 'ok' ? getFaction(lastSum.factionId) : FACTIONS[0]!);
    startView(root, sums, {
      onNew: () => {
        enterFullscreenOnStart(store);
        ctx.open('slot-new', () => renderSlotPick('new'));
      },
      // 이어하기 (GDD 19-3): 슬롯 선택 없이 가장 최근 슬롯을 마지막으로 보던 화면부터
      onContinue: () => {
        enterFullscreenOnStart(store);
        const n = lastPlayedSlot(allSlotSummaries(store));
        if (n !== null) enterSlot(n);
      },
      onSettings: settingsOpener(false),
      onImport: () => {
        enterFullscreenOnStart(store);
        ctx.open('slot-load', () => renderSlotPick('load'));
      },
      // 열 수 없는 형식 슬롯의 옛 세이브 내보내기 (GDD 61장): 원문 그대로 파일로 내려받는다(막히면 알림)
      onExportOld: (n) => exportOldSlot(n),
    }, note);
  }

  function exportOldSlot(n: number): void {
    const r = exportRawSlot(store, n);
    if (!r) return void showToast({ eyebrow: '내보내기', title: fixParticles(`슬롯 ${n}을(를) 내보낼 수 없습니다`), meta: '세이브가 비었거나 읽을 수 없습니다.' }, 0, 4200);
    const name = backupFileName({ meta: { format: r.format } as SaveData['meta'] });
    try {
      const url = URL.createObjectURL(new Blob([r.text], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.append(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      showToast({ eyebrow: '내보내기', title: `슬롯 ${n} 옛 세이브를 저장했습니다`, meta: name }, 0, 4200);
    } catch {
      showToast({ eyebrow: '내보내기', title: '파일 저장이 막혀 있습니다', meta: '브라우저 설정을 확인하세요.' }, 0, 4200);
    }
  }

  function renderSlotPick(mode: SlotPickMode, selected?: number | null): void {
    const sums = allSlotSummaries(store);
    slotPickView(root, mode, sums, FACTIONS, (sum) => {
      if (mode === 'load') {
        if (sum.state === 'ok' || (sum.state === 'broken' && sum.recoverable)) enterSlot(sum.slot);
      } else if (mode === 'new') {
        const begin = () => ctx.open('species', () => renderSpecies(sum.slot));
        if (sum.state === 'empty') begin();
        else confirmDialog({
          title: `슬롯 ${sum.slot} 덮어쓰기`,
          body: '이 슬롯의 기록이 새 세이브로 바뀝니다. 덮어쓰기 전의 세이브는 슬롯 백업에 한 번 보관됩니다.',
          yes: '덮어쓰기', no: '아니요', danger: true,
          onYes: begin,
        });
      } else {
        ctx.open('backup-import', () => backupView(root, null, () => {}, { slot: sum.slot, importOnly: true, storage: store, onApplied: () => enterSlot(sum.slot) }));
      }
    }, {
      onImport: () => ctx.open('slot-import', () => renderSlotPick('import')),
      selected,
      onDelete: (sum) => confirmDialog({
        // GDD 241-A 4: '정말 삭제하시겠습니까?' + 입력칸 — '삭제' 를 쳐야 [확인]이 켜진다 (빨강 강조 없음, 시작 초점 = [취소] — 244장 1: 입력칸은 눌러야 자판)
        title: '정말 삭제하시겠습니까?',
        body: fixParticles(`${sum.state === 'ok' ? `슬롯 ${sum.slot} ${slotLine(sum, FACTIONS).main}` : `슬롯 ${sum.slot}`}을(를) 지웁니다. 지우기 전 세이브 하나는 백업으로 남습니다.`), // GDD 159장 15 · C.627: 지은 이름(없으면 단계 이름)
        typeToConfirm: { word: '삭제', hint: '삭제하려면 삭제 를 입력하세요' },
        yes: '확인', no: '취소',
        onYes: () => {
          const done = () => {
            ctx.cloud?.schedule(); // 계정 세이브 = 슬롯 전부 (GDD 16-4 v6.336) — 지운 슬롯도 계정에서 지운다
            renderSlotPick(mode, sum.slot);
          };
          if (deleteSlot(store, sum.slot)) return done();
          renderSlotPick(mode, sum.slot);
          // 공간이 없어 백업을 못 남긴다 (S10, C.936): 한 번 더 묻고 백업 없이
          noBackupDialog('백업 없이 지우기', () => {
            if (deleteSlot(store, sum.slot, { noBackup: true })) return done();
            showToast({ eyebrow: '슬롯', title: '지우지 못했습니다', meta: '저장소가 막혀 있습니다.' }, 0, 4200);
          });
        },
      }),
    });
  }

  /** 저장 공간이 모자라 슬롯 백업을 못 남길 때 (S10, C.936) — 고르지 않으면 아무것도 지우거나 덮지 않는다 */
  function noBackupDialog(yes: string, onYes: () => void): void {
    confirmDialog({ title: '백업을 남길 공간이 없습니다', body: '계속하면 이 슬롯의 기록을 되돌릴 수 없습니다. 먼저 내보내기를 해 두면 안전합니다.', yes, no: '취소', danger: true, onYes });
  }

  /** 종족 고르기: 새 슬롯에 새 세이브를 만든다. (C.63: 방에서 지금 세이브의 종족을 바로 바꾸던 옛 길은 지웠다 — 다른 종족은 5단계 도달 뒤 트랙 전환으로만, GDD 22-3·28장 7번) */
  function renderSpecies(newSlot: number): void {
    applyTheme(ctx.helpFaction());
    speciesView(root, FACTIONS, {
      // 종족 → 이름 → 성별 → 시작 (GDD 199장 6, C.326): 세이브는 성별까지 고른 뒤에 만든다 (도중에 뒤로 가면 슬롯은 그대로)
      onPick: (f) => ctx.open('identity', identityFlow(f, 'new', { name: '', gender: null }, (name, gender) => {
        const start = () => {
          ctx.slot = newSlot;
          ctx.save = testOn ? newTestSave(f.id) : newSaveData(f.id);
          setIdentity(ctx.save, name, gender, 'new');
          if (!testOn) {
            applyStartLook(ctx.save, f, Math.random());
            queueGuide(ctx.save.help, 'birth'); // 새 세이브의 첫 방에서 탄생 연출 한 번 (GDD 74장)
          }
          ctx.persist();
          bindSlotSettings();
          ctx.nestScreen();
        };
        if (stashSlot(store, newSlot)) start();
        else noBackupDialog('백업 없이 덮어쓰기', start);
      }, () => nav.pop())),
      onSettings: settingsOpener(false),
      onHelp: () => ctx.openHelp(undefined, true),
      confirm: (f, onYes, onNo) => confirmDialog({
        title: fixParticles(`${f.name}(으)로 시작하시겠습니까?`), // GDD 241-A 2: 설명 없이 묻기만 · 네/아니요
        yes: '네', no: '아니요',
        onYes, onNo,
      }),
    });
  }

  /**
   * 이름·성별 한 화면 (GDD 199장 6~8, C.326 → 241-A 3 한 화면). 뒤로 = onCancel (없으면 뒤로 없음 — 옛 세이브). 돌려주는 함수 = 그 칸의 render
   */
  function identityFlow(f: FactionConfig, mode: IdentityMode, init: { name: string; gender: Gender | null }, onDone: (name: string, gender: Gender) => void, onCancel?: () => void): () => void {
    return () => identityScreen(root, f, { mode, initialName: init.name, initialGender: init.gender, onDone, onBack: onCancel });
  }

  /** 설정 > 기타 [이름·성별 바꾸기] (GDD 199장 7): 같은 두 화면, 끝나면 설정으로 */
  function editIdentity(): void {
    const s = ctx.save;
    if (!s) return;
    settingsReturnTab = 'etc';
    ctx.open('identity', identityFlow(getFaction(s.factionId), 'edit', { name: s.name ?? '', gender: s.gender }, (name, gender) => {
      setIdentity(s, name, gender, 'settings');
      setActiveGender(s.gender);
      ctx.persist();
      nav.pop(); // '이름·성별을 바꿨다' 알림은 뺐다 (GDD 233장 5) — 이름표에 바로 보인다
    }, () => nav.pop()));
  }

  /** 슬롯을 열어 마지막으로 보던 화면으로 (GDD 19-3): 원정 중이었으면 원정 그 지점(전투 중이었으면 전투 직전), 아니면 방. 읽을 수 없으면 시작 화면에 알린다 */
  function enterSlot(n: number): void {
    resetGuideFlags();
    // 세이브 형식 마이그레이션 직전 자동 백업 (GDD 24-5): 옛 형식이면 원문을 슬롯 백업에 보관한 뒤 올린다
    let raw: string | null = null;
    try {
      raw = store.getItem(slotKey(n));
    } catch {
      raw = null;
    }
    const openedAt = Date.now();
    let loaded = loadSave(store, slotKey(n));
    const loadError = lastLoadSaveError(); // 못 연 이유 한 줄 (C.509)
    // 손상된 세이브 (C.70): 백업이 읽히면 맞바꿔 연다(손상본은 백업 자리에 남는다). 백업도 안 되면 시작 화면에 알린다
    const recovered = !loaded && recoverFromBackup(store, n);
    if (recovered) loaded = loadSave(store, slotKey(n));
    if (!loaded) return titleScreen(`슬롯 ${n}의 세이브를 읽을 수 없습니다.${loadError ? ` (${loadError})` : ''}`);
    if (recovered) window.setTimeout(() => showToast({ eyebrow: '세이브 복구', title: fixParticles(`슬롯 ${n}을(를) 백업에서 열었습니다`), meta: '세이브가 손상되어 마지막 백업으로 이어합니다.' }, 0, 5200), 600);
    // 도감에만 남고 사라진 초월자 되살리기 (GDD 12-4) — 저장은 아래 persist. 기기 백업을 읽으므로 옛 형식 보관(stashSlot)보다 먼저
    const restored = restoreLostTranscendents(loaded, store);
    if (restored.length > 0) window.setTimeout(() => showToast({ eyebrow: '초월자', title: '사라졌던 초월자를 되찾았습니다', meta: `${restored.map((x) => tryGetTranscendent(x.id)?.name ?? x.id).join(' · ')} — [캐릭터 변경]에서 만날 수 있습니다.` }, 0, 5200), 900);
    const refund = -loaded.runLog.shopPurchases.filter((p) => p.itemId.startsWith(REFUND_PREFIX) && p.at >= openedAt).reduce((a, p) => a + p.price, 0);
    if (refund > 0) window.setTimeout(() => showToast({ eyebrow: '스킨 환불', title: `${JADE_NAME} +${numText(refund)} 돌려드렸습니다`, meta: '그림이 아직 없는 스킨이라 판매를 멈췄습니다.' }, 0, 5200), 900);
    if (!recovered && needsMigration(raw)) stashSlot(store, n, 'migration');
    ctx.save = loaded;
    if (testOn) openTestHogyoku(loaded); // 테스트 모드는 붕옥·두 번째 캐릭터를 켜 둔다 (C.434, GDD 17절 v6.036 — 테스트 칸에만)
    ctx.slot = n;
    bindSlotSettings();
    ctx.activeExp = null;
    ctx.dress(loaded.wear);
    ctx.playTick = monoNow();
    ctx.resumeNote = '';
    // 대기 모드 (GDD 85장 6번·92장): 꺼 둔 실제 시간을 받을 보상에 쌓는다(합계 최대 24시간, 지급은 [받기]) — 허기·접속 시각 갱신(applyAbsence)보다 먼저
    ctx.idleReport = ctx.slot !== 0 ? accrueIdle(loaded) : null;
    // 꺼 둔 동안 허기 (GDD 24-1): 원정 중간 저장이 있으면 오르지 않는다
    ctx.absence = absenceOf(loaded);
    settleTraining(loaded); // 꺼 둔 동안 다 된 수련 (GDD 8-9)
    ctx.hungryGreet = ctx.absence.flow.hunger >= BALANCE.provisional.nest.idleHungerNotice;
    ctx.armBackTrap();
    const active = resumeTarget(loaded) === 'expedition' ? readActiveExpedition(loaded) : null;
    if (active?.ok) {
      ctx.activeExp = active.exp;
      ctx.persist(); // 마지막 플레이 시각 기록(+ 로드 때 해금된 칭호 저장)
      // 원정 흐름은 취소로 빠지지 않는다(locked). 끝나면 nestScreen 이 방으로 스택을 다시 깐다
      nav.reset({ id: 'expedition', locked: true, render: () => { ctx.resumeExpedition(active.exp); root.scrollTop = 0; } });
      return;
    }
    // 이어 하지 못한 원정(시한 초과·새 버전·손상)은 readActiveExpedition 이 실패로 정산하고 비웠다 → 방에서 안내 한 줄 (GDD 192장 1, C.311)
    // C.709: 방 한 줄(resumeNote)은 쓰지 않는다 — 안내는 방에 들어간 뒤 토스트 2.5초(showAbandonCard)
    const left = settleLeftSpecial(loaded); // 요일던전·보스전·토벌전 도중 꺼진 입장
    ctx.persist();
    const toRoom = () => {
      ctx.resumePendingEvolution(); // C.568: 진화 연출 도중 껐으면 방에서 연출을 다시 (방 안내는 연출 뒤)
      ctx.nestScreen();
      if (active && active.reason !== 'none') ctx.showAbandonCard(active, trackFaction(loaded));
      if (left) {
        const L = specialDungeonLabels(trackFaction(loaded));
        showToast({ eyebrow: L.name, title: `${L.tabs[left.mode]} 실패 · 입장권은 돌아오지 않습니다`, meta: '전투 도중 게임이 꺼졌습니다' }, 0, 4000);
      }
      // 아란칼화·만해 구상화 도중 껐으면 이어서 (GDD 8-5, C.1008): 싸우던 중이면 그 전투를 처음부터, 아니면 필드
      if (loaded.evolution.trial) {
        const t = resumeTrial(loaded);
        ctx.persist();
        if (t) {
          const f = trackFaction(loaded);
          showToast(t.battle ? { eyebrow: '전투 재시작', title: '싸우던 전투를 처음부터 다시 합니다', meta: '들어가기 직전 상태(체력·소모품)로 되돌렸습니다' } : { eyebrow: f.ascension.name, title: '하던 도전을 이어 합니다' }, 0, 3200);
          ctx.open(t.battle ? 'ascension-battle' : 'ascension-field', () => (t.battle ? ctx.runAscensionBattle(f) : ctx.ascensionField(f)), true);
          return;
        }
      }
      // 번호 쟁탈전 도중 껐으면 방을 거쳐 그 전투를 같은 시드로 처음부터 (GDD 7-14·11-2 — 도중에 빠질 수 없다)
      const foe = resumeRankBattle(loaded);
      const rematch = loaded.rank.pending?.rematch;
      const holder = RANK_HOLDERS.find((x) => x.id === foe);
      if (!holder) return;
      showToast({ eyebrow: '전투 재시작', title: '싸우던 전투를 처음부터 다시 합니다', meta: '들어가기 직전 상태(체력·소모품)로 되돌렸습니다' }, 0, 3200);
      ctx.open('rank-battle', () => ctx.runRankBattle(trackFaction(loaded), holder, rematch), true);
    };
    // 옛 세이브(이름 없음): 방에 들어가기 전에 한 번 이름·성별 창 (GDD 199장 8) — 뒤로 없음. 원정을 이어 하는 중이면 다음에 방으로 들어올 때
    if (needsIdentity(loaded)) {
      nav.reset({ id: 'identity', locked: true, render: identityFlow(getFaction(loaded.factionId), 'old', { name: '', gender: loaded.gender }, (name, gender) => {
        setIdentity(loaded, name, gender, 'old');
        setActiveGender(loaded.gender);
        ctx.persist();
        toRoom();
      }) });
      return;
    }
    toRoom();
  }

  Object.assign(ctx, { settingsOpener, reloadSlot, titleScreen, enterSlot } satisfies Partial<AppCtx>);
}
