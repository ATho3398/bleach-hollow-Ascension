// 저장·이어 하지 못한 모험 알림·방에서 한 번 보일 것 (app.ts 에서 나눔, C.940)

import { type AbandonReason, serializeExpedition, type ExpeditionState } from '../../engine/expedition';
import type { AbsenceReport } from '../../engine/nest';
import type { FactionConfig } from '../../engine/faction';
import { claimDexRewards, claimTutorialGoals, tickIdle, type IdleAccrual, applyTrackRiskFloor, tutorialFinished } from '../../game';
import { setUpdateHost } from '../../pwa';
import { markTutorialDoneHere, touchSlot, writeSlotSave } from '../../saveSlots';
import { BALANCE } from '../../config/balance';
import { showDexToasts, showTutorialToasts } from '../tutorialGoalsView';
import { showToast } from '../bha/nest';
import type { TestArenaChoice } from '../../engine/testMode';
import { trackFaction } from './labels';
import type { AppCtx } from './ctx';

/** 저장·이어 하지 못한 모험 알림·방에서 한 번 보일 것 */
export function installSave(ctx: AppCtx): void {
  const { store, nav, cloud } = ctx;
  const persist = () => {
    if (!ctx.save || ctx.slot === 0) return;
    if (cloud?.replacedElsewhere()) return; // 다른 탭이 계정을 바꿨다 — 옛 진행으로 그 계정 슬롯을 덮지 않는다 (C.933)
    applyTrackRiskFloor(ctx.save); // 리스크 최솟값 (GDD 12-4 v6.054 아이젠 붕옥 감응도 20) — 둥지 행동·먹이 등 어떤 감소 뒤에도
    // 튜토리얼 보상 (GDD 23-3): 저장할 때마다 새로 이룬 목표를 판정해 바로 지급하고 토스트. 기존 세이브는 처음 저장 때 한꺼번에
    showTutorialToasts(claimTutorialGoals(ctx.save), trackFaction(ctx.save));
    // 튜토리얼 '한 번 마침' 슬롯 공용 기록 (GDD 13-1 v6.334, C.623): 끝까지 마친(또는 클라우드에서 받은 마친) 세이브면 켠다 — 그 뒤 새 슬롯에서 [튜토리얼 건너뛰기]
    if (tutorialFinished(ctx.save)) markTutorialDoneHere(store);
    // [튜토리얼 건너뛰기]도 저장마다 다시 판정 (C.925 — 사용자 "튜토 끝나고 튜토리얼 건너뛰기 안사라짐": 마지막 안내('다음 할 일')를 닫아도 방 화면 그대로라 버튼을 다시 재지 않았다)
    if (ctx.tutSkipBtn && !ctx.canSkipTutorial()) ctx.tickTutorialSkip();
    // 도감 보상 (GDD 24-3): 같은 틀·같은 토스트. 기존 세이브는 처음 저장 때 이미 닿은 이정표를 한꺼번에
    showDexToasts(claimDexRewards(ctx.save), trackFaction(ctx.save));
    tickIdle(ctx.save); // 켜 둔 동안 대기 보상(95장 B1)을 쌓고 마지막 접속(정산) 시각을 지금으로 (GDD 24-1)
    // 마지막 화면 키 (GDD 19-3): 원정 흐름(배치 후 출발 ~ 결과 전) 안이면 원정, 아니면 방
    ctx.save.lastScreen = ctx.activeExp !== null && ctx.activeExp.phase !== 'ended' ? 'expedition' : 'room';
    // 저장 공간 부족 (C.70): 백업을 지워 썼거나 그래도 못 썼으면 한 번씩 알린다 (예전에는 말없이 진행이 사라졌다)
    const w = writeSlotSave(store, ctx.save, ctx.slot);
    if (w !== 'ok' && !storageWarned.has(w)) {
      storageWarned.add(w);
      showToast(w === 'freed'
        ? { eyebrow: '저장 공간', title: '공간이 부족해 백업을 지웠습니다', meta: '진행은 저장됐습니다. 설정 > 백업에서 내보내기를 해 두면 안전합니다.' }
        : { eyebrow: '저장 공간', title: '저장 공간이 가득 차 저장하지 못했습니다', meta: '설정 > 백업에서 내보내기를 하고 쓰지 않는 슬롯을 비우면 됩니다.' }, 0, 5200);
    }
    touchSlot(store, ctx.slot);
    cloud?.schedule(); // 로그인 중이면 클라우드에도 (묶어서, GDD 196장 3)
    ctx.tickCorner(); // 오른쪽 위 재화 칩 값 (GDD 14-4 v6.242, C.561)
  };
  const storageWarned = new Set<string>();
  // 새 버전 (GDD 184장 3, C.283): 처음 화면(게임 시작 전 — 슬롯·종족 고르기)이면 자동 다시 시작. 다시 시작 직전 저장은
  // 잠긴 흐름(전투·원정·연출) 밖에서만 — 그 안은 마지막 중간 저장에서 이어한다(저장 꼬임 방지)
  setUpdateHost({
    isPreGame: () => nav.top?.id === 'title' || nav.top?.id === 'species',
    saveNow: () => { if (nav.top && !nav.top.locked) persist(); },
  });
  /** 이어 하지 못한 모험 안내 한 줄 (GDD 192장 1, C.311 — text-style: 한 줄·'~다'): 시한 초과·새 버전이면 실패로 정산했다, 첫 모험 튜토리얼은 처음부터, 손상은 기록만 */
  const abandonNote = (r: { reason: AbandonReason; settled: boolean }): string => {
    if (r.reason === 'corrupt') return r.settled ? '저장된 모험이 손상돼 실패로 끝났습니다.' : '저장된 모험이 손상돼 이어 가지 못했습니다.';
    const why = r.reason === 'stale' ? `${BALANCE.provisional.expedition.resumeWindowMinutes}분 넘게 비워` : '새 버전이 나와';
    return r.settled ? `${why} 모험이 실패로 끝났습니다.` : `${why} 첫 모험을 처음부터 다시 합니다.`;
  };
  /** 이어 하지 못한 모험 알림 (C.709, 마스터AW 2026-12-08 — 사용자 "여기다가 알람 띄우지마. 그리고 저거 한 2~3초만 보여주면 되지"): 다른 알림과 같은 자리 토스트 2.5초.
   *  옛 방 오른쪽 위 한 줄(resumeNote — 재화 칩과 겹치고 계속 남음)·[확인] 창은 없앴다 */
  const ABANDON_TOAST_MS = 2500;
  const showAbandonCard = (r: { reason: AbandonReason; settled: boolean; exp: ExpeditionState | null }, _faction: FactionConfig): void => {
    const title = r.settled ? '모험 실패' : r.reason === 'corrupt' ? '모험 손상' : '첫 모험 다시';
    showToast({ eyebrow: title, title: abandonNote(r) }, 0, ABANDON_TOAST_MS);
  };
  /** 이어 하지 못한 모험 안내 한 줄. 다음 원정을 시작하면 지운다 */
  ctx.resumeNote = '';
  /** 꺼 둔 동안 배고파졌으면 방에 처음 들어갈 때 한 번 말한다 (GDD 24-1) */
  ctx.hungryGreet = false;
  /** 다시 열 때 꺼 둔 동안 (GDD 102-7): 방이 그려진 뒤 알림 띠 한 번 */
  ctx.absence = null;
  /** 테스트 모드 적 설정 창의 지난 값 (C.457, 이 실행 동안) */
  /** 수련장 훈련 인형 창의 지난 고르기 (C.471 — 화면 상태만, 저장 안 함) */
  ctx.lastPractice = null;
  ctx.lastArena = { foeId: '', star: 1, streak: 0, floor: null, hpAttacks: null, attackAttacks: null, attackSeconds: null, attacks: true, immortal: false };
  /** 대기 모드 결과 (GDD 85장 6번): 다시 열 때 정산한 요약 — 방을 그린 뒤 한 번 보여 주고 비운다 */
  ctx.idleReport = null;
  /** 방 안내(GDD 64·67장)를 잠시 미룬다: 귀환 결과 다음에 진화 연출이 뜰 차례면 연출이 끝나고 방으로 돌아올 때 띄운다 */
  ctx.holdRoomGuides = false;
  /** 속성 스킨 획득 창 차례 (GDD 15절 '속성 스킨', C.850): 홈에 와서 받은 스킨 id — 방 안내 순서에서 하나씩 띄운다 */
  ctx.skinUnlockQueue = [];
  ctx.skinUnlockOpen = false;
  /** 안내 오버레이가 떠 있다 (방을 다시 그려도 겹쳐 띄우지 않는다) */
  ctx.guideOpen = false;

  /** 원정 중간 저장 (GDD 14-1). 끝난 원정은 저장하지 않는다 (recordExpedition 이 영역을 비운다) */
  const saveProgress = (exp: ExpeditionState) => {
    if (!ctx.save || exp.phase === 'ended') return;
    if (exp.raid) return; // 토벌전 (C.566): 중간 저장 없음 — 원정 이어하기로 정산되면 안 된다(정산은 특수던전)
    ctx.save.activeExpedition = serializeExpedition(exp, 1); // 배속은 C.118 에 삭제 — 늘 1 (GDD 62장, 세이브 형식은 그대로)
    persist();
  };

  Object.assign(ctx, { persist, showAbandonCard, saveProgress } satisfies Partial<AppCtx>);
}
