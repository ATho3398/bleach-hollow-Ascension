// 전투 종류 목록 = 모든 전투에 복귀 (GDD 7절 v6.544, C.826 — 사용자 2026-12-10 "번호쟁탈전도 복귀 없음. 모든 전투에 복귀 다넣어").
// 게임 안의 모든 전투(battleView 를 여는 곳)를 한 줄씩 적는다. 일시정지 창 버튼: quit = [그만두기](onQuit) · return = [귀환](onReturn) · giveUp = [포기](onGiveUp — 스토리·튜토리얼, C.862).
// 스토리·튜토리얼 모험 전투 (C.856 "일반엔 없애자" = 바퀴 끝 [계속/귀환] 창 삭제 · C.862 "모험 포기 사라지냐 왜"): [귀환] 대신 [포기].
// 새 전투 종류를 만들면 여기에 한 줄 + app.ts 의 그 함수에서 onQuit/onReturn — 빠지면 타입(BattleExit)·tests/c826 이 막는다.
// 종족 분기 없음 (전투 종류는 엔진·화면 공통).

/** giveUp = 도중 귀환이 없는 모험 전투(스토리·튜토리얼 — 모험 종류 데이터 modes.json canGiveUp): [귀환] 자리 = [포기] (C.862) */
export type BattleExitKind = 'quit' | 'return' | 'giveUp';

export interface BattleMode {
  id: string;
  /** 표시 이름 (보고·테스트용) */
  name: string;
  /** battleView 를 여는 app.ts 함수 이름 */
  fn: string;
  exit: BattleExitKind;
  /** 복귀하면 (입장권·보상·기록) */
  rule: string;
  /** provisional = 기존 복귀 규칙이 없어 '패배와 같게, 입장 소모 유지'로 임시 처리 (GDD 7절 v6.544) */
  provisional?: boolean;
}

export const BATTLE_MODES: readonly BattleMode[] = [
  { id: 'story', name: '스토리 모험', fn: 'beginBattle', exit: 'giveUp', rule: '[포기] = 옛 중간 귀환과 같은 정산 · 사망 없음 · 클리어 아님 (C.862)' },
  { id: 'free', name: '고정 던전·옛 바퀴 모험', fn: 'beginBattle', exit: 'return', rule: '걷기 중간 귀환과 같음' },
  { id: 'endless', name: '무한 모험', fn: 'beginBattle', exit: 'return', rule: '걷기 중간 귀환과 같음' },
  { id: 'raid', name: '토벌전', fn: 'beginBattle', exit: 'return', rule: '모험 귀환과 같음 — 입장권 돌려받지 못함 · 정산은 특수던전' },
  { id: 'tutorial-run', name: '첫 모험 튜토리얼 전투', fn: 'beginBattle', exit: 'giveUp', rule: '[포기] = 옛 중간 귀환과 같은 정산 · 튜토리얼 완료 아님(C.835 규칙, C.862)' },
  { id: 'tutorial-demo', name: '튜토리얼 체험 전투', fn: 'runTutorialDemo', exit: 'quit', rule: '나온 곳으로 — 기록 없음' },
  { id: 'tower', name: '탑', fn: 'runTower', exit: 'quit', rule: '나온 곳으로 — 기록·보상 없음 · 그 층 다시 도전' },
  { id: 'daily', name: '요일던전', fn: 'startSpecialRun', exit: 'quit', rule: '도중에 나옴 — 입장권 돌려받지 못함 · 보상 없음' },
  { id: 'boss', name: '보스전', fn: 'startSpecialRun', exit: 'quit', rule: '도중에 나옴 — 입장권 돌려받지 못함 · 보상 없음' },
  { id: 'practice', name: '수련장 훈련 인형', fn: 'arenaBattle', exit: 'quit', rule: '나온 곳으로 — 보상·기록 없음' },
  { id: 'test', name: '테스트 전투(테스트 모드)', fn: 'arenaBattle', exit: 'quit', rule: '나온 곳으로' },
  { id: 'rank', name: '번호 쟁탈전', fn: 'runRankBattle', exit: 'quit', rule: '패배와 같게 — 도전 소모(재도전은 모험 한 번 뒤) · 결과 화면 · 사망 판정 없음(빈사여도 죽지 않음, C.835)', provisional: true },
  { id: 'ascension', name: '아란칼화·만해 구상화', fn: 'runAscensionBattle', exit: 'quit', rule: '도전 실패 — 잃는 것 없음 · 다음엔 처음부터 · 결과 화면 · 사망 판정 없음(C.835·C.1008)', provisional: true },
];
