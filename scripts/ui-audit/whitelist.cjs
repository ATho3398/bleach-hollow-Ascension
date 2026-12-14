// UI 전수조사 화이트리스트 (C.770): 의도된 겹침·예외. 하나하나 이유를 적는다 — 이유 없는 항목은 넣지 않는다.
// kind = 문제 종류(정규식), key = 요소 열쇠 '태그.bha클래스|이름'(겹침은 'A ↔ B'), path = 조상 bha 클래스 길, detail = 설명 글, state = 화면 이름(모두 정규식, 선택)
const LIST = [
  { kind: '.', path: 'bha-test', why: '테스트 모드 전용 패널(개발용, 일반 플레이어 화면 아님)' },
  { kind: '^겹침$', key: 'bha-art\\.bha-char\\|[^↔]*↔ button\\.bha-art\\.bha-prop\\||bha-art\\.bha-prop\\|[^↔]*↔ button\\.bha-art\\.bha-char\\|', path: 'bha-worldmap', why: '월드맵 캐릭터는 지금 있는 장소(홈 — 호로 둥지·사신 대원실) 그림 위에 서는 게 규칙(GDD 6절 월드맵)' },
  { kind: '^겹침$', key: '^button\\.bha-room__status\\|.*↔ (button\\.bha-info\\.bha-room__statusinfo|svg\\.bha-icon)\\|', why: '상태 ⓘ 는 상태 박스 안 오른쪽 아래 모서리에 얹는 배치(GDD 104장 2·190장 3, room.css) — ⓘ 가 위라 따로 눌린다' },
  { kind: '^겹침$', key: 'bha-room__bubble', why: '말풍선 꼬리가 캐릭터 머리 위에 몇 px 걸치는 배치(말풍선은 캐릭터 머리에 붙는다)' },
  { kind: '^가려짐$', key: '^button\\.bha-art\\.bha-(prop|char)\\|', detail: 'bha-homedock', why: '식사·소모품·더보기 줄을 펴면 장면 위로 펼쳐진다 — 그동안 아래 소품은 덮이는 게 맞다(줄을 닫으면 다시 눌린다)' },
  { kind: '^겹침$', path: 'bha-battle-ov', why: '전투가 끝나면 결과 판(승리·패배)이 전투 화면 위에 덮인다 — 아래 전투 화면 글자·버튼과 겹치는 게 정상(대본이 로그를 열 때 이미 끝난 경우)' },
  { kind: '^가려짐$', detail: '를 div\\.bha-battle-ov|를 div\\.bha-overlay\\.bha-overlay--in-app\\|[^(]*(승리|패배)', why: '전투 결과 판이 전투 화면 위에 덮여 아래 버튼·칸이 가려지는 게 정상' },
  { kind: '^형제 카드 안 가로 정렬 다름$', key: '^span\\.bha-homedock__fx', why: '식사 칸 효과 칩 줄은 칸 가운데 맞춤 — 효과 수(1~3개)가 칸마다 달라 첫 칩 자리가 다른 게 정상' },
  { kind: '^카드 그림 작음$', key: '^button\\.bha-sgcell', why: '가방 [슬롯] 탭 블록 장착 칸 = C.803 사용자 확정 시안(B1·메인 칸 강조)의 칸·블록 크기 그대로 — 블록 그림을 키우면 시안 배치가 바뀐다(시안 세션 판단, 마스터에 보고)' },
  { kind: '^겹침$', path: 'bha-autorun__lock', why: '스테이지 창 자동 진행 잠김(C.847 사용자 설계) = 설정 칸을 같은 자리·크기 네모 판이 덮고 가운데 자물쇠 — 덮인 칩은 inert(눌리지 않음), 덮는 게 정상' },
  { kind: '^겹침$', key: '↔ svg\\.bha-icon\\|', path: 'bha-autorun > bha-autoabs__group', why: '같은 잠김 판(C.847): 판 위 자물쇠 아이콘 아래 inert 칩 — 덮는 게 정상' },
  { kind: '^카드 그림 작음$', key: '^div\\.bha-autorun__lock\\|', why: '자동 진행 잠김 판(C.847)은 카드가 아니라 설정 칸 덮개 — 자물쇠 + \'환생 1회 후 해금\' 글자 안내' },
  { kind: '^그림 사라짐$', key: '^span\\.bha-foe__body\\|', path: 'bha-unit__fig > bha-foe', state: '수련장 › 훈련 인형', why: '수련장 훈련 인형 칸은 적을 아직 안 고른 상태(빈 자리) — 적 그림이 0 크기인 게 의도된 화면(마스터 결정, C.873)' },
];

/** 겹침 검사 안에서 바로 빼는 것(path|key 에 대고 보는 정규식): '▼ 더 있음' 띠는 스크롤 칸 바닥에 일부러 겹쳐 그리는 안내 띠(공용 .bha-more) */
const OVERLAP_OK = [
  'bha-more\\b',
];

function match(issue) {
  for (const w of LIST) {
    if (!new RegExp(w.kind).test(issue.kind)) continue;
    if (w.key && !new RegExp(w.key).test(issue.key)) continue;
    if (w.path && !new RegExp(w.path).test(issue.path || '')) continue;
    if (w.detail && !new RegExp(w.detail).test(issue.detail || '')) continue;
    if (w.state && !new RegExp(w.state).test(issue.state || '')) continue;
    return w;
  }
  return null;
}

module.exports = { LIST, match, overlapOkRe: OVERLAP_OK.length ? OVERLAP_OK.join('|') : null };
