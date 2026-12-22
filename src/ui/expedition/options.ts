// 걷기 화면 옵션 타입·상수·빠르기 (expeditionView.ts 에서 나눔, C.940)

import { BALANCE } from '../../config/balance';
import type { ExpeditionState, PendingBattle, WandererMeet, WandererMeetCtx } from '../../engine/expedition';
import type { RewardItem } from '../bha/rewardGrid';
import type { RewardSpec } from '../rewardItems';

/** 미로 지도 칸 한 변 (px, 기기 칸 안 좌표): 걷기 지도 · 갈림길 카드 창 지도 */
export const MAZE_HUD_CELL = 12;
export const MAZE_SHEET_CELL = 22;
/** 튜토리얼 갈림길 안내를 닫은 뒤 갈림길 카드가 기기 ✓ 를 받지 않는 시간 (C.694) */
export const JUNCTION_GUIDE_HOLD_MS = 700;
/** 갈림길을 고른 바로 다음 칸이 상자일 때 상자가 나오기 전에 걷는 걸음 수 (C.694, 화면 연출) */
export const CHEST_AFTER_PICK_STEPS = 2;
/** 자동 진행 중 귀환/계속·이벤트 창 대신 저절로 고르기까지 (C.732) — 도착 말풍선을 읽을 짧은 틈 */
export const AUTO_PICK_MS = 900;

export const WALK_ART_BASE = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';

export interface ExpeditionViewHandlers {
  /** 육성 단계(0부터): 걷는 캐릭터 그림 파일(char-<종족>-<번호>)을 고른다 */
  tierIndex?: number;
  /** 입고 있는 스킨 id (GDD 26-5). 없으면 진화체 그림 */
  skinId?: string | null;
  /** 전투가 시작될 때: 전투 화면으로 넘어간다. 끝나면 호출자가 expeditionView 를 다시 부른다 */
  /** 길 이름 대신 쓸 제목 (토벌전 = 작전 이름) */
  title?: string;
  onBattle: (p: PendingBattle) => void;
  onEnded: () => void;
  /** 폭주(호로화)가 일어났을 때: 연출 화면을 보여주고 끝나면 resume 을 부른다 */
  onBreakthrough: (resume: () => void) => void;
  /** 자동 진행 중 창 '자동 블록' 켬/끔 (C.864): 트랙 설정(autoBlocks)도 같이 바꾼다 */
  onAutoBlocks?: (on: boolean) => void;
  /** 자동 저장 시점(GDD 14-1): 전투 시작 직전, 둥지 칸 도착, 타일 배치, 휴식 후, 한 바퀴 더 */
  onSave: () => void;
  /** [?] 도움말 (C.19): 열려 있는 동안 원정 시간은 멈추고, 닫으면 onClose 로 이어간다 */
  openHelp: (onClose: () => void) => void;
  /** [가방] (GDD 144장 3, C.223): 걷기·휴식 중 회복 물건을 쓴다. 열려 있는 동안 원정 시간은 멈추고, 닫으면 onClose 로 이어간다. 없으면 버튼 없음 */
  openBag?: (onClose: () => void) => void;
  /** 바퀴 끝 창 소모품 칸 (GDD 212장 3): 머리 줄 버튼 글(short)·상태 한 줄(title) — change 는 고르기 창을 열고, 바꾸면 after 를 부른다(창 다시 그림). 없으면 줄 없음 */
  lapItem?: { line: () => string; short: () => string; filled: () => boolean; canChange: () => boolean; change: (after: () => void) => void };
  /** 우라하라 마주침 (GDD 5-5, C.549): name = 종족 설정 이름, ctx = 칸마다 굴리기 전에 묻는 재료(실제 시각·이미 와 있나 — 시각은 부른 쪽이 잰다, 이 화면 시계는 단조 시계),
   *  onMeet = 마주쳤다(방문 세우기·저장). 없으면 굴리지 않는다 */
  wanderer?: { name: string; ctx: () => WandererMeetCtx; onMeet: (m: WandererMeet) => void };
  /** 첫 진화 관문 안내 (C.848, GDD 8-1 v6.563): 있으면 진화 임박 말풍선 대신 이 문구 */
  evolveGate?: string;
  /** 얻은 것 → 공용 획득 보상 칸 (GDD 6-12 v6.350): save 로 보유 수까지. 없으면 보유 수 줄 없이 같은 칸 */
  rewardItems?: (specs: RewardSpec[]) => RewardItem[];
}

export const EX = BALANCE.expedition;
export const PX = BALANCE.provisional.expedition;
export const RX = BALANCE.provisional.risk;

/** 원정 걷기 속도 배율. 배속 버튼(1x·2x·4x)은 C.118 에 삭제 — 1배 고정 (GDD 62장). 세이브의 옛 배속 값은 무시한다. 테스트 모드(GDD 38-4)만 setSpeed 로 바꾼다 */
export let speed = 1;

/** 우라하라를 마주쳤는데 아직 인사 연출을 못 한 원정 (C.558): 마주친 칸이 걷는 칸이 아니면(전투 등) 다음 걷는 칸에서 — 전투 뒤 화면을 다시 만들어도 남게 모듈에 둔다 */
export const GREET_DUE = new WeakSet<ExpeditionState>();

/** 테스트 모드 전용 (GDD 38-4). 일반 플레이는 늘 1 */
export function setSpeed(v: number): void {
  speed = Number.isFinite(v) && v > 0 ? v : 1;
}
