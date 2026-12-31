// 전투 화면 옵션 타입 (battleView.ts 에서 나눔, C.940)

import type { RewardItem } from '../bha/rewardGrid';
import type { CombatInput, CombatState } from '../../engine/combat';
import type { FactionConfig } from '../../engine/faction';
import type { DuelRuleView } from '../duelRuleText';
import type { SceneBg } from '../../data/art/backgrounds';

/** 소모품 칸 깜빡임 체력 비율 (GDD 222장 8, 화면 연출값 — 체력 막대 is-danger 와 같은 30%) */
export const ITEM_URGE_HP = 0.3;

export interface BattleViewBaseOptions {
  /** 전투 시간 초과 = 모험 실패 (GDD 6-18·7-15, C.767 — 무한 모험): 있으면 남은 시간 warnSeconds 이하에서 타이머 경고 색, 시간 초과 패배 창 = '모험 실패 · 보상 없음' 안내 */
  timeFail?: { warnSeconds: number };
  /** 이기면 승리 창에 보일 얻은 것 (GDD 216장 1: 강적·보스 처치 수련권) = 공용 획득 보상 바둑판 칸 (GDD 6-12 v6.350, C.634 — 옛 '수련권 +1' 글 칩). 없으면 칸 없음 */
  winRewards?: RewardItem[];
  /** 조우 연출 윗줄: 원정이면 바퀴·칸·타일 정보. 없으면 "전투 연습" */
  banner?: string;
  /** 상대 규칙 (GDD 11-2 번호 쟁탈전·진급 시험): 필드 가운데 칩 = 규칙 이름, 조우 연출·기록 첫 줄 = 효과. itemBlocked 가 있으면 [소모품]은 흐리게 + 누르면 이유 한 줄 */
  rule?: DuelRuleView | null;
  /** 상대 그림을 빌려 올 적 id (번호 보유자 임시 그림 — data/ranks/look.ts). 없으면 그 적 자신 */
  foeLook?: string;
  /** 상대(종이인형)가 들 무기 id (만해 구상화 — 고른 칼의 모델용 무기, C.1008). 없거나 모르는 id 면 기본 무기 */
  foeWeapon?: string;
  /** 있으면 필드 가운데 칩 줄 맨 위에 안내(.bha-notice)를 보인다 (체험 전투 "기록되지 않음" 등, C.160) */
  notice?: string;
  /** 폭주 중이면 그 이름 (GDD 23-2, 종족 설정 frenzyName): 위 막대에 상태 칩, 화면 테두리 */
  frenzy?: string;
  /** 이 원정의 현재 공허(리스크 게이지) 수치 (C.131, GDD 77장 ⑥). 있으면 위 막대에 `이름 값` 칩: 원정 수치 + 이번 전투에서 오른 만큼 (실시간). 원정 밖 전투는 없음 */
  risk?: number;
  /** 있으면 '그만두기' 버튼을 보인다 (원정 중에는 없다). 모든 전투는 onQuit·onReturn 중 하나가 꼭 있다 (BattleExit) */
  onQuit?: () => void;
  /** [그만두기]로 잃는 것이 있으면 먼저 묻는 창 (번호 쟁탈전·특수던전 입장권). 없으면 바로 끝난다 */
  quitConfirm?: { title: string; body: string };
  /** 있으면 일시정지 창에 [귀환] (원정 전투, GDD 100장 v5.220): 확인 창(기본 = 귀환하기) 뒤 전투를 패배 없이 끝내고 한 번 불린다 */
  onReturn?: () => void;
  /** [귀환] 확인 글 (없으면 모험 기본 글) */
  returnBody?: string;
  /** 도중 귀환이 없는 모험 전투(스토리·튜토리얼): 일시정지 창 [귀환] 자리 = [포기] (C.862). 확인 창 뒤 전투를 패배 없이 끝내고 한 번 불린다 */
  onGiveUp?: () => void;
  /** [포기] 확인 창에 미리 보여 줄 컨디션 패널티 (C.878, 0·없음 = 줄 없음 — 튜토리얼) */
  giveUpCondition?: number;
  /** 있으면 전투 시작 직전에 첫 플레이 튜토리얼을 보여 준다 (GDD 14-2). 끝나거나 건너뛰면 한 번 불린다. 튜토리얼 동안 전투 시간은 멈춘다 */
  tutorial?: { onDone: () => void };
  /** 육성 단계(0부터): 단계별 캐릭터 그림 파일(char-<종족>-<번호>)을 고른다. 없으면 1단계 취급 */
  tierIndex?: number;
  /** 지금 진화체 id (GDD 198장): 고유 해방 컷인을 진화체 레스렉시온·만해 이름으로 채운다. 없으면 종족 기본 컷인 */
  formId?: string | null;
  /** 블록·계열·해방 이름을 읽는 종족 설정 (GDD 12-4 v6.037 전투 기반, C.436): 초월자 트랙이면 고른 기반의 종족. 없으면 faction */
  combatFaction?: FactionConfig;
  /** 입고 있는 스킨 id (GDD 26-5) */
  skinId?: string | null;
  /** 보스전 (GDD 25-3·25-7): 등장 이름 띠 위 줄 문구 ("보스"). 있으면 강적 표시 대신 보스 표시·페이즈 칩을 보인다 */
  boss?: { eyebrow: string };
  /** 등급전처럼 내 등장 연출(상점 꾸밈, GDD 25-11)을 보이는 전투. 보스전(boss)도 보인다 */
  enter?: boolean;
  /** 장면 배경 그림 (GDD 34-1): 원정이면 그 사냥터, 등급전·보스전이면 무대. 정지 배경. 없으면 지금 모습 */
  bg?: SceneBg | null;
  /** 전투 [소모품] (GDD 108장 3번): 소모품 칸에 든 것의 보관 개수와, 썼을 때 한 번 불리는 함수(보관 개수 −1). 없으면 칸이 빈 것 — 버튼은 자리 그대로 비활성 */
  battleItem?: { count: number; onUse: () => void };
  /** 빈 소모품 칸 고르기 (GDD 193장 6): 칸이 비었을 때 [소모품]을 누르면 가진 전투 소모품 고르기 창 — options 가 비면 창 없이 안내만.
   *  pick = 고른 것을 칸에 넣고 이 전투에 싣는다(돌려준 값이 battleItem 대신) */
  pickBattleItem?: { options: () => { id: string; label: string }[]; pick: (id: string) => BattleViewOptions['battleItem'] };
  /** 여러 전투가 소모품 횟수를 나눠 쓰는 도전 (아란칼화·만해 구상화, GDD 8-5 C.1008): 남은 횟수 · 전체. 있으면 '전투당 1번' 대신 이것 — 쓸 때마다 battleItem.onUse */
  sharedItems?: { left: () => number; max: number };
  /** 모험 전투 (GDD 212장 1·2): 소모품은 칸에 끼운 1개를 바퀴당 1번(걷기에서 썼어도). spentId = 이번 바퀴에 이미 쓴 끼운 소모품 id(버튼 흐림 '씀'), 문구는 '바퀴당 1번'. 없으면 전투당 1번(탑·등급전 등) */
  lapItem?: { spentId: string | null; /** 바퀴 개념이 없는 모험(스토리 — 모험 종류 데이터 laps, C.900): 문구 = '모험당 1번' */ noLaps?: boolean };
  /** 테스트 모드 적 설정 (GDD 17-4 v6.083, C.457): 적 자리를 비워 둔다(적 그림·체력 숨김, 시간 정지). slot = 빈 적 자리에 놓을 버튼([적 설정]). 쓴 쪽이 hold 로 멈춤을 쥔다.
   *  back = 빈 자리에서 뒤로(◀·Esc·폰 뒤로)가 일시정지 대신 할 일 — 전투를 멈추고 부른다 (수련장 훈련 인형 = 방, GDD 8-9 v6.194 C.534) */
  emptyFoe?: { slot?: HTMLElement; back?: () => void };
  /** 바깥이 시간을 멈춘다 (on 인 동안 엔진·입력 정지 — 테스트 모드 적 설정 창) */
  hold?: { on: boolean };
  /** true = 끝나면 결과 창 없이 바로 onEnd (테스트 모드 연속 전투, C.457) */
  autoEnd?: boolean;
  /** true = 이기면 흡수 화면으로 간다(원정 전투만) — 승리 창 버튼 '포식하러 가기'. 없으면 '계속' (C.457: 수련장·탑·특수던전·등급전도 '포식하러 가기'가 떠서 눌러도 흡수가 없었다) */
  absorb?: boolean;
  /** 승리·패배가 판정된 순간(결과 오버레이·[결과 보기]보다 먼저) 한 번 불린다 — 원정 전투는 여기서 결과를 저장한다 (GDD 6-11 v6.147, C.510) */
  onDecided?: (s: CombatState) => void;
  /** 자동 진행 전투 조종 (GDD 6-17 자동 ②, C.731 — 엔진 createAutoPilot): 틱마다 불러 나온 입력을 사람 입력과 같은 줄(queue)로 넣는다 */
  autoPilot?: (s: CombatState) => CombatInput | CombatInput[] | null;
  /** 전투가 끝나고 결과 오버레이의 버튼을 누르면 한 번 불린다 */
  onEnd: (s: CombatState) => void;
  /** 자동 진행 중 전투 (GDD 6-17 자동, C.732 — 사용자 2026-12-08 "자동모험할 때, 전투씬도 내가 못건드리게 해. 아예 해제하는거 아니면"):
   *  블록·막기·소모품·장비·해방·일시정지·기기 버튼 입력을 모두 막고(흐림), '자동 진행 중' + [중지]만 받는다. 결과 창은 잠깐 뒤 저절로 넘어간다.
   *  [중지] = onStop(자동 진행 끄기) 뒤 그 자리부터 손으로 */
  autoRun?: { onStop: () => void; /** 자동 블록 켬/끔 (C.864 — 걷기와 같은 창 안 스위치, 바로 반영) */ blocks?: () => boolean; onBlocks?: (on: boolean) => void };
}

/** 모든 전투에 복귀 (GDD 7절 v6.544, C.826 — 사용자 2026-12-10 "모든 전투에 복귀 다넣어"): 일시정지 창에 [그만두기](onQuit) 또는 [귀환](onReturn)이 꼭 있다.
 *  onGiveUp = 도중 귀환이 없는 모험(스토리·튜토리얼 — C.856)의 전투: [귀환] 자리에 [포기] (C.862, 사용자 2026-12-14 "아니 시발 자꾸 모험에 모험 포기 사라지냐 왜").
 *  타입으로 강제 — 새 전투 종류가 둘 다 빼먹으면 타입체크에서 걸린다 (목록·점검 = src/ui/battleModes.ts · tests/c826) */
export type BattleExit = { onQuit: () => void } | { onReturn: () => void } | { onGiveUp: () => void; giveUpCondition?: number };
export type BattleViewOptions = BattleViewBaseOptions & BattleExit;
