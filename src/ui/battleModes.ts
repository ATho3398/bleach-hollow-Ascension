// 전투 종류 목록 = 모든 전투에 복귀 (GDD 7절 v6.544, C.826 — 사용자 2026-12-10 "번호쟁탈전도 복귀 없음. 모든 전투에 복귀 다넣어").
// 게임 안의 모든 전투(battleView 를 여는 곳)를 한 줄씩 적는다. 일시정지 창 버튼: quit = [그만두기](onQuit) · return = [귀환](onReturn).
// 새 전투 종류를 만들면 여기에 한 줄 + app.ts 의 그 함수에서 onQuit/onReturn — 빠지면 타입(BattleExit)·tests/c826 이 막는다.
// 종족 분기 없음 (전투 종류는 엔진·화면 공통).

export type BattleExitKind = 'quit' | 'return';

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
  { id: 'story', name: '스토리 모험', fn: 'beginBattle', exit: 'return', rule: '걷기 중간 귀환과 같음 — 패배 아님 · 모은 것 유지 · 이번 바퀴 완주 보상 없음' },
  { id: 'free', name: '자유 모험·미로 모험', fn: 'beginBattle', exit: 'return', rule: '걷기 중간 귀환과 같음' },
  { id: 'endless', name: '무한 모험', fn: 'beginBattle', exit: 'return', rule: '걷기 중간 귀환과 같음' },
  { id: 'raid', name: '토벌전', fn: 'beginBattle', exit: 'return', rule: '모험 귀환과 같음 — 입장권 돌려받지 못함 · 정산은 특수던전' },
  { id: 'tutorial-run', name: '첫 모험 튜토리얼 전투', fn: 'beginBattle', exit: 'return', rule: '걷기 중간 귀환과 같음 — 단 튜토리얼 완료로 치지 않음: 다음 모험에서 튜토리얼·첫 흡수 보상 다시 (C.835, provisional)' },
  { id: 'tutorial-demo', name: '튜토리얼 체험 전투', fn: 'runTutorialDemo', exit: 'quit', rule: '나온 곳으로 — 기록 없음' },
  { id: 'tower', name: '탑', fn: 'runTower', exit: 'quit', rule: '나온 곳으로 — 기록·보상 없음 · 그 층 다시 도전' },
  { id: 'daily', name: '요일던전', fn: 'startSpecialRun', exit: 'quit', rule: '도중에 나옴 — 입장권 돌려받지 못함 · 보상 없음' },
  { id: 'boss', name: '보스전', fn: 'startSpecialRun', exit: 'quit', rule: '도중에 나옴 — 입장권 돌려받지 못함 · 보상 없음' },
  { id: 'practice', name: '수련장 훈련 인형', fn: 'arenaBattle', exit: 'quit', rule: '나온 곳으로 — 보상·기록 없음' },
  { id: 'test', name: '테스트 전투(테스트 모드)', fn: 'arenaBattle', exit: 'quit', rule: '나온 곳으로' },
  { id: 'rank', name: '번호 쟁탈전', fn: 'runRankBattle', exit: 'quit', rule: '패배와 같게 — 도전 소모(재도전은 모험 한 번 뒤) · 결과 화면 · 사망 판정 없음(빈사여도 죽지 않음, C.835)', provisional: true },
  { id: 'ascension', name: '아란칼화·만해 구상화', fn: 'runAscensionBattle', exit: 'quit', rule: '패배와 같게 — 잃는 것 없음 · 다시 도전 가능 · 결과 화면 · 사망 판정 없음(C.835)', provisional: true },
];
