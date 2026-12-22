// 모험 — 난이도 ★·스토리 스테이지·탑·특수던전·미로·타일·원정 (GDD 6절)
// 임시값(provisional): 여기 값은 확정이 아니다. BALANCE.provisional.<키> 로 읽는다 — 키를 더하면 ../balance.ts 목록에도 한 줄 더한다.

export const ADVENTURE = {
  /** 원정 난이도 ★ (GDD 32-1, C.75, provisional): 적 능력치 = ★n 의 기준 능력치(tierTotals[n-1] ÷ 6) × 성향.
   *  k = ★n 기준 능력치 ÷ 세계 기준(★1). 적 체력·공격의 "기본 공격 N회분"은 그 난이도의 권장 단계 플레이어 기준이므로 ★이 오르면 체력·공격도 k 배 가까이 오른다
   *  (hpGrowth·attackGrowth = 1 이면 정확히 k 배, 1 보다 작으면 그만큼 덜). 보상은 ★당 rewardPerStar 만큼 는다. 리스크는 그대로 */
  difficulty: {
    /** ★ 개수 = 단계 수 (tierTotals.length). ★n 은 n단계에 처음 닿으면 열린다(영구) */
    /** 적 체력 배율 = 1 + (k − 1) × hpGrowth, 공격 배율 = 1 + (k − 1) × attackGrowth */
    /** C.75 측정: 블록·필살·콤보 피해는 단계와 무관하게 커지지 않아(블록 생성 속도는 단계와 무관, 20-3 v3.6) 체력을 k 배로 하면 권장 단계 전투가 길어지고 강적 승률이 무너진다
     *  (5단계 몸 ★5: 체력 ×2.43 → 강적 1%, ×1.86(0.6) → 40%, ×1.5 → 74%; 1단계 ★1 = 61%). 조정 2회: 0.6 → 0.45 — 권장 단계 일반 처치 시간·강적 승률이 ★1 과 같아지는 값 */
    hpGrowth: 0.45,
    attackGrowth: 0.8, // C.177 (GDD 105장 수정 5: 1 쪽으로 되돌림, 강공격 약 20%·막기 게이지): 0.5 → 0.8. C.174 2차(GDD 105장 막기·회복 버튼): 0.45 → 0.5. C.174 (101장 추가 결정 3: 강공격 약 45%·연속 강공격 합 같은 비율): 0.55 → 0.45 (0.55·공허 3% canyon 패배 49~52%, 0.7 은 탑 25층 35%). C.173 (GDD 101장 공허 경직·막기 짧아짐·폭주 회복 없음으로 ★2~ 원정 패배 3단계 canyon 20 → 56%): 적 공격 배율 1 → 0.55 (조정: 0.85 54% · 0.7 48% · 0.55 42%)
    /** 보상 배율 (GDD 32-1 5·11번, 재화별): 먹이 굴림·흡수 노력치 = 1 + (★−1) × rewardPerStar + 연속 × streak.foodPerClear,
     *  골드 = 1 + (★−1) × goldPerStar + min(연속 × streak.goldPerClear, streak.goldMaxBonus). 영옥은 배율 없음. 목표: ★5·10연속 골드 수입 ≤ ★1 의 2배 */
    rewardPerStar: 0.25,
    /** 기획 +15% → C.75 측정 ★5·10연속 골드 187 = ★1(새 몸) 86 의 2.18배 > 목표 2배 → +10% (조정 1회) */
    goldPerStar: 0.1,
    /** ★1 입문 보정 (C.76, GDD 32-3): 새 몸(특성 없음)이 ★1 에서 강적 소굴 2칸을 놓고 4바퀴 돌면 패배 37~46% 라(패배는 전부 강적) ★1 강적만 체력·공격을 이 배율로. ★2 부터는 1 */
    /** C.123: ★2 도 강적 입문 보정 ×0.9 — C.118(전투 절반) 뒤 2단계 몸 ★2 4바퀴 원정 패배 17~21%(전 10%, 패배는 강적)를 되돌림. 조정 3회: 0.9 → 8% · 공격만 0.85 → 14% · 0.93 → 3%(표본 잡음) → 0.9 확정
     *  C.127: ★1~2 길에서 혈·독·허 적이 빠져(GDD 75장) 2단계 몸 ★2 원정 패배 8 → 2% → ×0.95 6% · ×1 9% (조정 2회) → 1(★2 보정 사실상 끔). 탑 ★2 강적 층 상쇄도 1 */
    // C.177 (GDD 107장 원정 체력 이어 가기): ★1 0.78 → 0.7 · ★2 1 → 0.9 — 원정 패배는 대부분 강적, 이어 온 체력으로 타일 변수(전투 수 ↑) 패배 +10%p(가드 +5%p)·★2 권장 원정 패배 53%
    // C.342 (GDD 207장 4 = 202장 4, provisional): ★3 강적 ×1.15 신설 — 노력치 상한 2차 상향으로 3단계에 갓 닿은 봇 몸(노력치 ≤ 204, 옛 108)이 세져 바퀴 곡선 3단계 권장 ★3 3바퀴 완주 33 → 46~48%(가드 ≤ 35%) → 32%. 바퀴 배율(continueScale.enemyAttack 0.36)은 1단계 ★1 2바퀴 57%·3단계 2바퀴 77%(가드 밖)라 안 씀
    // C.908 (후반 밸런스): ★4 0.88 을 넣어 봤다가 되돌림 — ★3~★4 사이 로그 보간이라 1~3단계 콘텐츠(탑 15층 강적 61 → 94%)가 같이 움직이고, 4단계 ★4 1바퀴 패배는 29 → 27% 그대로(지는 판은 일반 적)
    eliteEase: { 1: { hp: 0.7, attack: 0.7 }, 2: { hp: 0.9, attack: 0.9 }, 3: { hp: 1.15, attack: 1.15 } } as Record<number, { hp: number; attack: number }>,
    /** ★별 보스 보정 (C.908, 후반 밸런스 — provisional): ★ 로 바로 싸우는 보스(자유 원정 보스·아란칼화/구상화 시험·보스전 가드)의 체력·공격 배율. 없으면 1.
     *  ★4 보스(canyon-king·forest-lord)가 갓 4단계 몸 28%·25%(가드 35~85%, 목표 50~70%)·4단계 기준 몸 무투자 0% 근처 — ★2 sand-maw 는 61% 라 ★4 만 */
    bossEase: { 4: { hp: 0.9, attack: 0.55 } } as Record<number, { hp: number; attack: number }>,
    /** 연속 클리어 (GDD 32-1 10번): 같은 ★ 자유 원정을 귀환(클리어)할 때마다 다음 원정 적 체력·공격 +enemyPerClear(최대 maxClears 연속), 지거나 ★를 바꾸면 0 */
    streak: { enemyPerClear: 0.05, maxClears: 10, foodPerClear: 0.05, goldPerClear: 0.02, goldMaxBonus: 0.2 },
    /** '다 키운 몸' ★ (GDD 6-8 v6.367 → v6.369, C.640 → C.642 — 사용자 2026-12-03 "다키운거 기준으로도 이제 평소 전투만큼 걸리는 맵 구현해.", provisional): 일반 모험 전용 맨 위 ★(★ 단계 수 + 1).
     *  기준 플레이어(C.642, 마스터AU) = 게임에서 끝까지 키운 4단계: 노력치 실제 총 상한 3200(공격·공속·지능 능력치 상한 + 남은 몫 체력 — 분석 세션 실측 35몸 최선) + 블록 강화 최대 = 측정 '최대치' 칸.
     *  기준 능력치 = 마지막 단계 기준 능력치 + 노력치 실제 총 상한 ÷ 능력치 수(peakRefStat 554.6) — 체력·공격은 그 위에 hpGrowth·attackGrowth 식 그대로.
     *  normal(일반·보스)·elite = 그 위에 곱하는 보정. 공격이 작은 것은 기준 능력치를 적 공격·방어에 고르게 싣기 때문(최대치 몸은 방어·정신에 노력치가 없어 ×1 이면 강적 강공격 한 방에 진다)
     *  C.640 (472 '둘 다' 기준, 옛): 일반 ×1.45·×0.8, 강적 ×1.45·×0.85 */
    /*  C.642 조정 3회(npm run balance -- --only=peak, 최대치 몸 타입별 중앙값 처치 초 ÷ ★4 무투자 처치 초): 보정 ×1 = 승률 ~50%(해방 전 몸이 강적·보스에 거의 다 짐)·11~13초
     *  → ① 체력 일반 ×1.5·강적 ×1.6, 공격 ×0.15 → 처치 비 1.14~1.45 → ② 체력 ×1.15·×1.2 → 0.99~1.24(보스 승률 100%) → ③ 체력 ×1.05·×1.1, 공격 ×0.2 = 0.92~1.15·승률 92~100% (확정)
     *  guard: 가드(balance:check 'peak', 4단계라 후반 보류 경고) — 처치 초 비 timeRatio 안 · 승률 하한 winMin(GDD 7-16 목표 하한) */
    // C.715 (코딩 F 사다리 가드 — 코딩380 이 남긴 ★5 강적 재조정): elite hp 1.1 → 1.0 — ★5 ÷ 권장 평소 강적 처치 비 ×1.22~1.24(가드 0.75~1.25 상한 가까움) → ×1.12~1.14, 승률 76~81 → 84~87%
    peak: { normal: { hp: 1.05, attack: 0.2 }, elite: { hp: 1.0, attack: 0.2 }, guard: { timeRatio: [0.75, 1.25] as [number, number], winMin: { n: 0.9, e: 0.6, b: 0.5 } as Record<string, number> } },
  },
  /** 일반 모험 챕터·스테이지 (GDD 6-8 v6.405, C.678 — 레벨 디자인 v3 ③장, 사용자 2026-12-07 "8x8정도로 나눠줘", provisional — 사다리 가드(코딩 F)가 다시 잰다).
   *  스테이지 = 적 기준 능력치 R(★1 50 · ★2 62.5 · ★3 78.3 · ★4 97.5 · ★5 554.6 과 같은 축) · 공격 지수 A(8챕터 주 축) · 종류(normal 일반 · elite 강적 스테이지 · boss 챕터 보스).
   *  체력·공격 배율 = stageEnemyScale(R × 난이도, A × 난이도(8챕터처럼 A > 1 일 때도 같은 배율), 적 분류). 챕터 4·7·10·7·6·5·5·12 = 56 */
  /* 8챕터 A (코딩 F 사다리 가드, GDD 7-16 v6.445 — '그 칸 몸 노멀 강적 승률 70~85%', 조정 3회 스윕 A 2~6 · 8~32 · 세밀): 옛 1.4 → 3.0(모양만) →
   *  8-1 3.5 · 8-2 4.5 · 8-3 5.5(노력치 최대 76%) · 8-4 9.5 · 8-5 16 · 8-6 28(환생 5회 = 노력치 4900, 방어·정신력까지 999 → A 16 에도 94%, 28 = 78%) · 8-7 29 · 8-8 32(붕옥 75강 82% — C.712 챕터 적 풀 뒤 30 → 32) · 8-9 32 · 8-10 35(붕옥 150강 81%) · 8-11 39 · 8-12 44(초월자 6 82%).
   *  A 가 큰 까닭 = 환생 1~5 노력치 상한(4900)이 방어·정신력까지 채워 적 공격이 거의 안 들어감 — 8챕터 뒤쪽은 '환생해야 버티는 벽'(4~5 사이 로그 보간) */
  adventure: {
    /** 스토리 모험 챕터 보스 첫 처치로 여는 것 (C.734, GDD 6-1·6-16·12절 — 옛 스토리 조건을 옮김, 마스터 결정 2026-12-09): 일반 갈래 그 챕터 마지막 스테이지 클리어.
     *  special = 특수던전(탑·요일던전·보스전) · track = 붕옥 등장·두 번째 종족 트랙(그 종족) · 공명(모든 종족 트랙) */
    unlockChapter: { special: 1, track: 3 },
    /** 스토리 모험 성장 보정 (GDD 6-17 v6.558 → v6.613, C.843 → C.900, provisional): 스토리 스테이지 한 판이 짧은 만큼 성장량을 맞추는 배수 — 스토리 스테이지 모드만(무한·사냥터·던전 1).
     *  맵·나오는 적 = 데이터 src/data/adventure/maps/ch<N>.json (한 스테이지 = 출발 → 보스방 외길 한 번, 바퀴 없음 · 적 고정 — 사용자 2026-12-17 "스토리 모험 바퀴 삭제하라니까 … 전체가 1바퀴라니까." ·
     *  "챕터3까진 1바퀴 기준 4마리 넘지마." · "스토리 모험에 나오는 적 전부 지정해서 고정시켜."). 옛 맵 만들기 값(lapSteps·lapFights·contentChance·aspect·eliteRestFrom·restWeight·elitePerStage·minPerLap)·evScaleShare 삭제.
     *  evoStepScale = 한 칸 = 진화 걸음 n — 1챕터 한 번씩 깨면 첫 진화 걸음(40)이 차고(4·5·5·6걸음 × 2·2·2·3 = 46), 2챕터 2·2·2·2·3·3·3(2-4 쯤 3단계 — 2단계 노력치 상한 204 가 차는 때), 3챕터 2(3-2 쯤 4단계 — 3단계 상한 324 가 차는 때): 노력치 상한에 막혀 걸음만 채우는 벽이 없게 ·
     *  fightRewardScale = 전투 먹이·골드 배율(보스 골드 제외) — 1챕터 3·2.5·2.5·2.5 · 2·3챕터 옛 값 × 2(전투 칸이 절반 아래로 줄어서, 최대 6) · 4챕터부터 옛 값 그대로(칸 수 그대로) ·
     *  evScale = 흡수 노력치 배율 — 1~3챕터는 '흡수 2~3개 = 한 스테이지' 계단이 되게 작게(옛 1-1 ×3.25 는 흡수 4개로 1챕터가 다 풀렸다), 3-7~3-10 = 4(4단계가 된 뒤 4챕터 첫 스테이지(전투 9칸)에 닿을 몸을 옛 3챕터 끝 노력치 약 1,460 가까이로 — 측정 1,240), 4챕터부터 옛 식(max(1, fightRewardScale × 0.4)) 값 그대로 */
    stageMap: {
      /** 보스방 강적 세기 (C.909 검수490 10번, provisional): 스토리 맵 데이터 boss(챕터 보스 대신 보스방에 나오는 강적 — maps/ch<N>.json)의 체력·공격 배율.
       *  1챕터 1~3화 보스방 = 그림 있는 강적(화마다 다름), 1-4 = 챕터 보스 그대로. 체력 = 보스방 전투를 7-15 강적 목표(약 33초) 쪽으로, 승률은 옛 보스방(아레나 보라스 × maze.bossScale)과 비슷하게.
       *  gold = 그 강적 승리 골드 배율 (C.910, 마스터BA — 옛 보스방 골드와 같게): 옛 보스 = boss.reward.gold 100 × maze.bossGoldScale 0.03 = 3, 강적 = 20 × 스테이지 전투 보상(fightRewardScale 1-1 3 · 1-2·1-3 2.5) → 3 ÷ 60 = 0.05 · 3 ÷ 50 = 0.06 */
      bossRoomScale: {
        '1-1': { hp: 2, attack: 1, gold: 0.05 }, '1-2': { hp: 1.25, attack: 1, gold: 0.06 }, '1-3': { hp: 1.5, attack: 1, gold: 0.06 },
      } as Readonly<Record<string, { hp: number; attack: number; gold?: number }>>,
      evoStepScale: {
        '1-1': 2, '1-2': 2, '1-3': 2, '1-4': 3,
        '2-1': 2, '2-2': 2, '2-3': 2, '2-4': 2, '2-5': 3, '2-6': 3, '2-7': 3,
        '3-1': 2, '3-2': 2, '3-3': 2, '3-4': 2, '3-5': 2, '3-6': 2, '3-7': 2, '3-8': 2, '3-9': 2, '3-10': 2,
        '4-1': 7, '4-2': 7, '4-3': 8, '4-4': 7, '4-5': 7, '4-6': 8, '4-7': 8,
        '5-1': 7, '5-2': 7, '5-3': 7, '5-4': 8, '5-5': 8, '5-6': 6,
        '6-1': 10, '6-2': 7, '6-3': 8, '6-4': 8, '6-5': 7,
        '7-1': 7, '7-2': 8, '7-3': 8, '7-4': 8, '7-5': 8,
        '8-1': 8, '8-2': 7, '8-3': 8, '8-4': 8, '8-5': 8, '8-6': 8, '8-7': 8, '8-8': 8, '8-9': 8, '8-10': 8, '8-11': 7, '8-12': 8,
      } as Readonly<Record<string, number>>,
      fightRewardScale: {
        '1-1': 3, '1-2': 2.5, '1-3': 2.5, '1-4': 2.5,
        '2-1': 3.5, '2-2': 4.5, '2-3': 4, '2-4': 4.66, '2-5': 4, '2-6': 4.66, '2-7': 3.34,
        '3-1': 6, '3-2': 6, '3-3': 6, '3-4': 6, '3-5': 6, '3-6': 6, '3-7': 6, '3-8': 4.66, '3-9': 6, '3-10': 6,
        '4-1': 4, '4-2': 4.33, '4-3': 4, '4-4': 3.67, '4-5': 4, '4-6': 5, '4-7': 4,
        '5-1': 4.67, '5-2': 4.5, '5-3': 5, '5-4': 5, '5-5': 4, '5-6': 3.5,
        '6-1': 4.5, '6-2': 4.33, '6-3': 4, '6-4': 5, '6-5': 5,
        '7-1': 3.67, '7-2': 3.67, '7-3': 4.5, '7-4': 4.5, '7-5': 5,
        '8-1': 4.33, '8-2': 3.33, '8-3': 4.5, '8-4': 4, '8-5': 4, '8-6': 5, '8-7': 6, '8-8': 6, '8-9': 4, '8-10': 5.5, '8-11': 4.5, '8-12': 5,
      } as Readonly<Record<string, number>>,
      evScale: {
        '1-1': 1.3, '1-2': 1.3, '1-3': 1.3, '1-4': 1.3,
        '2-1': 1.3, '2-2': 1.3, '2-3': 1.3, '2-4': 1.3, '2-5': 1.3, '2-6': 1.3, '2-7': 1.3,
        '3-1': 1.2, '3-2': 1.2, '3-3': 1.2, '3-4': 1.2, '3-5': 1.2, '3-6': 1.2, '3-7': 4, '3-8': 4, '3-9': 4, '3-10': 4,
        '4-1': 1.6, '4-2': 1.73, '4-3': 1.6, '4-4': 1.47, '4-5': 1.6, '4-6': 2, '4-7': 1.6,
        '5-1': 1.87, '5-2': 1.8, '5-3': 2, '5-4': 2, '5-5': 1.6, '5-6': 1.4,
        '6-1': 1.8, '6-2': 1.73, '6-3': 1.6, '6-4': 2, '6-5': 2,
        '7-1': 1.47, '7-2': 1.47, '7-3': 1.8, '7-4': 1.8, '7-5': 2,
        '8-1': 1.73, '8-2': 1.33, '8-3': 1.8, '8-4': 1.6, '8-5': 1.6, '8-6': 2, '8-7': 2.4, '8-8': 2.4, '8-9': 1.6, '8-10': 2.2, '8-11': 1.8, '8-12': 2,
      } as Readonly<Record<string, number>>,
    },
    stages: [
      { id: '1-1', R: 40, A: 1.75, kind: 'normal' }, { id: '1-2', R: 50, A: 0.96, kind: 'normal' }, { id: '1-3', R: 56, A: 1, kind: 'normal' }, { id: '1-4', R: 58, A: 0.87, kind: 'boss' },
      { id: '2-1', R: 73, A: 0.83, kind: 'normal' }, { id: '2-2', R: 74, A: 0.78, kind: 'normal' }, { id: '2-3', R: 75, A: 0.81, kind: 'normal' }, { id: '2-4', R: 79, A: 0.57, kind: 'normal' }, { id: '2-5', R: 108, A: 0.54, kind: 'normal' }, { id: '2-6', R: 118, A: 1.36, kind: 'normal' }, { id: '2-7', R: 122, A: 1.06, kind: 'boss' },
      { id: '3-1', R: 126, A: 0.93, kind: 'normal' }, { id: '3-2', R: 131, A: 1.12, kind: 'normal' }, { id: '3-3', R: 134, A: 1.66, kind: 'normal' }, { id: '3-4', R: 140, A: 1.61, kind: 'normal' }, { id: '3-5', R: 148, A: 1.66, kind: 'normal' }, { id: '3-6', R: 160, A: 1.9, kind: 'normal' }, { id: '3-7', R: 172, A: 1.9, kind: 'normal' }, { id: '3-8', R: 186, A: 3.06, kind: 'normal' }, { id: '3-9', R: 198, A: 3.83, kind: 'normal' }, { id: '3-10', R: 204, A: 2.95, kind: 'boss' },
      { id: '4-1', R: 206, A: 0.91, kind: 'normal' }, { id: '4-2', R: 212, A: 1.06, kind: 'normal' }, { id: '4-3', R: 220, A: 1.75, kind: 'normal' }, { id: '4-4', R: 228, A: 1.85, kind: 'normal' }, { id: '4-5', R: 237, A: 2.19, kind: 'normal' }, { id: '4-6', R: 246, A: 1.96, kind: 'normal' }, { id: '4-7', R: 255, A: 2.32, kind: 'boss' },
      { id: '5-1', R: 260, A: 1.48, kind: 'normal' }, { id: '5-2', R: 267, A: 1.96, kind: 'normal' }, { id: '5-3', R: 274, A: 2.9, kind: 'normal' }, { id: '5-4', R: 282, A: 2.66, kind: 'normal' }, { id: '5-5', R: 290, A: 4.16, kind: 'normal' }, { id: '5-6', R: 298, A: 2.66, kind: 'boss' },
      { id: '6-1', R: 304, A: 2.98, kind: 'normal' }, { id: '6-2', R: 310, A: 2.19, kind: 'normal' }, { id: '6-3', R: 316, A: 2.19, kind: 'normal' }, { id: '6-4', R: 322, A: 2.19, kind: 'normal' }, { id: '6-5', R: 328, A: 2.38, kind: 'boss' },
      { id: '7-1', R: 332, A: 1.96, kind: 'normal' }, { id: '7-2', R: 336, A: 1.61, kind: 'normal' }, { id: '7-3', R: 340, A: 1.44, kind: 'normal' }, { id: '7-4', R: 345, A: 1.4, kind: 'normal' }, { id: '7-5', R: 350, A: 1.66, kind: 'boss' },
      { id: '8-1', R: 354, A: 3.23, kind: 'normal' }, { id: '8-2', R: 358, A: 3.83, kind: 'normal' }, { id: '8-3', R: 362, A: 2.74, kind: 'normal' }, { id: '8-4', R: 366, A: 4.53, kind: 'normal' }, { id: '8-5', R: 370, A: 2.59, kind: 'normal' }, { id: '8-6', R: 374, A: 3.72, kind: 'normal' }, { id: '8-7', R: 378, A: 3.62, kind: 'normal' }, { id: '8-8', R: 382, A: 3.32, kind: 'normal' }, { id: '8-9', R: 387, A: 4.05, kind: 'normal' }, { id: '8-10', R: 392, A: 4.16, kind: 'normal' }, { id: '8-11', R: 397, A: 3.06, kind: 'normal' }, { id: '8-12', R: 404, A: 3.72, kind: 'boss' },
    ] as { id: string; R: number; A: number; kind: 'normal' | 'elite' | 'boss' }[],
    /** 어려움 모험 (GDD 6-8 v6.423 — 사용자 2026-12-08 "아예 일반 모험, 어려움 모험 따로 있는거임 … 어려움 모험 1챕터는 일반 모험 4단계 난이도 정도로", provisional):
     *  같은 56스테이지·같은 종류(kind)에 R·A 만 따로 — 1-1 = ★4 기준(97.5) → 8-12 = 720(일반 8-12 R600 × 1.2, '다 키운 몸' 위 연장), 스테이지 순서대로 로그 등분. A = 일반 A × 1.2(A > 1 인 곳만 — 코딩 F 가 8챕터 일반 A 를 다시 재서 8-x 도 같이: 8-12 3.6 → 52.8) */
    hardStages: [
      { id: '1-1', R: 97.5, A: 2.44 }, { id: '1-2', R: 108, A: 1.53 }, { id: '1-3', R: 119, A: 1.41 }, { id: '1-4', R: 132, A: 1.21 },
      { id: '2-1', R: 140, A: 3.08 }, { id: '2-2', R: 145, A: 2.64 }, { id: '2-3', R: 150, A: 2.26 }, { id: '2-4', R: 155, A: 1.47 }, { id: '2-5', R: 161, A: 2.35 }, { id: '2-6', R: 166, A: 3.2 }, { id: '2-7', R: 172, A: 1.72 },
      { id: '3-1', R: 178, A: 4.2 }, { id: '3-2', R: 182, A: 4.04 }, { id: '3-3', R: 187, A: 4.2 }, { id: '3-4', R: 192, A: 3.2 }, { id: '3-5', R: 196, A: 3.2 }, { id: '3-6', R: 201, A: 3.46 }, { id: '3-7', R: 206, A: 3.6 }, { id: '3-8', R: 211, A: 3.74 }, { id: '3-9', R: 217, A: 3.2 }, { id: '3-10', R: 222, A: 2.01 },
      { id: '4-1', R: 228, A: 1.53 }, { id: '4-2', R: 235, A: 1.72 }, { id: '4-3', R: 242, A: 2.01 }, { id: '4-4', R: 249, A: 1.93 }, { id: '4-5', R: 256, A: 1.86 }, { id: '4-6', R: 264, A: 1.53 }, { id: '4-7', R: 272, A: 1.47 },
      { id: '5-1', R: 278, A: 1.86 }, { id: '5-2', R: 284, A: 2.01 }, { id: '5-3', R: 291, A: 2.64 }, { id: '5-4', R: 298, A: 2.54 }, { id: '5-5', R: 305, A: 2.85 }, { id: '5-6', R: 312, A: 1.79 },
      { id: '6-1', R: 318, A: 5.3 }, { id: '6-2', R: 324, A: 3.6 }, { id: '6-3', R: 330, A: 3.33 }, { id: '6-4', R: 336, A: 2.96 }, { id: '6-5', R: 342, A: 3.2 },
      { id: '7-1', R: 348, A: 3.46 }, { id: '7-2', R: 355, A: 2.74 }, { id: '7-3', R: 362, A: 2.64 }, { id: '7-4', R: 369, A: 2.44 }, { id: '7-5', R: 376, A: 2.64 },
      { id: '8-1', R: 385, A: 3.6 }, { id: '8-2', R: 394, A: 4.37 }, { id: '8-3', R: 404, A: 2.85 }, { id: '8-4', R: 413, A: 5.73 }, { id: '8-5', R: 423, A: 3.33 }, { id: '8-6', R: 434, A: 4.91 }, { id: '8-7', R: 444, A: 5.96 }, { id: '8-8', R: 455, A: 5.1 }, { id: '8-9', R: 466, A: 5.73 }, { id: '8-10', R: 477, A: 5.73 }, { id: '8-11', R: 488, A: 4.37 }, { id: '8-12', R: 500, A: 4.04 },
    ] as { id: string; R: number; A: number }[],
    /** 스토리 첫 시도 승률 목표 (C.958, GDD 7-16, provisional — 이어 깨기 봇, 소모품·펫 없음): 챕터마다 first(첫 스테이지) → last(보스 앞) 고르게 내려가고 boss = 챕터 보스. */
    storyTarget: {
      1: { first: 0.95, last: 0.8, boss: 0.62 }, 2: { first: 0.92, last: 0.74, boss: 0.6 }, 3: { first: 0.92, last: 0.72, boss: 0.58 }, 4: { first: 0.92, last: 0.72, boss: 0.57 },
      5: { first: 0.9, last: 0.72, boss: 0.56 }, 6: { first: 0.9, last: 0.71, boss: 0.55 }, 7: { first: 0.88, last: 0.7, boss: 0.52 }, 8: { first: 0.88, last: 0.68, boss: 0.5 },
    } as Record<number, { first: number; last: number; boss: number }>,
    /** 스토리 회귀 가드 폭 (C.958, npm run balance -- --only=story, provisional): 봇 12명(일반 24판·어려움 12판/스테이지)이라 스테이지 하나는 stageTol, 챕터 평균은 chapterTol 안 · 권장 전투력 초록 몸 승률 greenMin 이상 ·
     *  content = 다른 콘텐츠 승률 [아래, 위] (보스전·토벌전 = 노멀) · walls = 지금 스펙으로 못 깨는 게 의도인 곳(유하바하·천년혈전·탑 50층 — 50층은 사다리 L13 몸으로 따로 본다) */
    storyGuard: {
      stageTol: { normal: 0.25, hard: 0.35 } as Record<'normal' | 'hard', number>, chapterTol: 0.12, greenMin: 0.7,
      content: { towerNormal: [0.85, 1], towerElite: [0.5, 0.97], towerBoss: [0.3, 0.85], daily: [0.65, 0.97], boss: [0.3, 0.85], raid: [0.3, 0.85], rank10: [0.6, 0.9], rank: [0.2, 0.8], rank1: [0.2, 0.3] } as Record<string, [number, number]>,
      walls: ['br-yhwach', 'raid-tybw', '50'] as readonly string[],
    },
    /** 스토리 스테이지 권장 전투력 (C.958, GDD 6-8, provisional — scripts/story-rec.ts 측정): 이 전투력 이상(초록) = 소모품·펫 없이 첫 시도 승률 70% 이상. 뒤 스테이지일수록 낮아지지 않는다 */
    recPower: {
      normal: {},
      hard: {},
    } as Record<'normal' | 'hard', Readonly<Record<string, number>>>,
    /** 보상 ★5 가 시작되는 스테이지 (C.958, provisional): 스토리 R 을 다시 재도 먹이·골드·대기 보상 배율(★)은 옛 표(R 554.6 이상 = 일반 8-8 · 어려움 8-5)와 같게 */
    star5From: { normal: '8-8', hard: '8-5' } as Record<'normal' | 'hard', string>,
    /** 모험 갈래 (일반·어려움, v6.423 — 옛 쉬움·노멀·어려움 3단 대체): 보상(먹이·노력치·골드) 배율 · 장비·출정품 드롭 확률 배율 · 배고픔 차는 속도 배율 · 리스크 게이지(광기·호로화 등 종족 설정 게이지) 오르는 속도 배율 */
    modes: { normal: { reward: 1, drop: 1, hunger: 1, risk: 1 }, hard: { reward: 1.5, drop: 1.5, hunger: 1.3, risk: 1.3 } } as Record<'normal' | 'hard', { reward: number; drop: number; hunger: number; risk: number }>,
    /** 챕터 보스 스테이지 목적지 = 장 보스 × chapterBossScale (일반 스테이지 미로 보스 = 장 보스 × 0.6 그대로) (옛 ◆ 강적 스테이지·강적 칸 +2 는 v6.430 '갈래마다 강적' maze.eliteBranchMinLen 으로 대체) */
    chapterBossScale: 0.8,
    /** 챕터마다 덮어쓰기 (코딩 F 사다리 가드, GDD 7-16 v6.445 — 일반(노멀) 갈래만, 어려움은 위 값 그대로, provisional): 챕터 번호 → 챕터 보스 배율.
     *  그 칸 몸(권장 칸)의 챕터 보스 승률 55~70% 에 맞춤 — ×0.8 이면 1챕터 0% · 2챕터 0% · 3챕터 17% · 4챕터 31% · 5챕터 52% · 6챕터 70% · 7챕터 46% (조정 1회 스윕 6시드 × 몸 6~9) */
    chapterBossScaleBy: { 1: 0.69, 2: 0.62, 3: 0.58, 4: 0.68, 5: 0.77, 6: 0.82, 7: 0.76, 8: 0.55 } as Record<number, number>, // 8챕터 = A 44 에서 초월자 6 몸 ×0.8 15% · ×0.6 41% · ×0.5 85% → 0.55 // C.900: 2챕터 0.55 → 0.62 — 2-7 을 3단계 몸으로 만나게 돼(R126) 사다리 L3 챕터 보스 0.55 = 96% · 0.66 = 46% → 0.62
    /** 챕터마다 강적 공격 배율 (코딩 F 사다리 가드 — 일반(노멀) 갈래만, provisional): 그 칸 몸 강적 승률 70~85%. 체력을 올리면 강적 처치가 30초를 넘어(25~27초 → 32~37초) 공격만 올린다.
     *  ×1 이면 3챕터 91%(갓 4단계) · 4챕터 94% · 5챕터 98% · 6챕터 100% · 7챕터 97% (조정 1회 스윕, 조정 2·3회 = C.712 챕터 적 풀 뒤 4챕터 1.5 → 1.8 · 7챕터 2.0 → 2.1). 1챕터 = 공격을 ×1.8 해도 96%(입문 보정 ★1 eliteEase 0.7) — '목표 미달(쉬움)'로 둔다 */
    eliteAttackByChapter: { 3: 1.2, 4: 1.95, 5: 2.0, 6: 2.5, 7: 2.8 } as Record<number, number>,
    /** 사다리 가드 목표 (GDD 7-16 v6.445, 레벨 디자인 v3 ⑩장 코딩 F — npm run balance -- --only=ladder): 칸마다 대표 몸 × 그 칸 권장 스테이지 노멀 — 일반 처치 초 · 강적 승률 · 챕터 보스 승률,
     *  칸 사이 = 앞 칸 스테이지에서 다음 칸 몸 강적 처치 −step.time 또는 승률 +step.win. known = 조정 3회 뒤 '목표 미달'로 기록한 칸:목표 (경고 대신 한 줄) */
    ladder: {
      normalSecs: [12, 18] as [number, number],
      elite: [0.7, 0.85] as [number, number],
      boss: [0.55, 0.7] as [number, number],
      step: { time: 0.15, win: 0.15 },
      // C.900: 'L3:elite' 추가 — 3단계 대표 몸의 3-1 강적 89%(목표 70~85%): 1~3챕터는 이어 깨기 계단(scripts/c903-story-stairs.ts — 3-1 첫 시도 30%대)에 맞춰 강적 공격을 더 올리지 않음
      // C.903: 'L1:boss' 추가 — 1-4 R 62 → 58(마스터BA '직전 화 + 흡수 2~3개·이어 깨기 약 80%') 뒤 1단계 대표 몸의 1-4 챕터 보스 92%(목표 55~70%): 1챕터는 이어 깨기 계단 목표가 우선
      // C.906: 'L2:normal'·'L2:elite'·'L3:boss' 추가 — 2챕터 R 2-1 77 → 73 … 2-7 126 → 112(마스터BA '이어 깨기 첫 시도 ≥ 약 50%') 뒤 2단계 대표 몸 2-3 일반 11.6초(목표 12~18초)·강적 91% · 3단계 대표 몸 2-7 챕터 보스 96%(목표 55~70%): 2챕터도 이어 깨기 계단 목표가 우선
      // C.908: 'L4:elite' 추가 — 물리 몸 피해 배율 상향 뒤 갓 4단계 대표 몸 3-10 강적 85 → 88%(목표 70~85%): 3챕터 강적 공격(1.2)은 이어 깨기 계단(3-1 첫 시도 30%대) 때문에 더 올리지 않음
      known: ['L1:elite', 'L1:boss', 'L2:normal', 'L2:elite', 'L3:elite', 'L3:boss', 'L4:elite', 'L9:step', 'L11:step', 'L12:step', 'L13:step', 'L12:normal', 'L13:normal'] as readonly string[],
    },
    /** 다른 콘텐츠 재배치 (GDD 6-16·11-2 v6.445, 레벨 디자인 v3 코딩 F — 기획D ③장 '다른 콘텐츠', 전부 provisional): ★ 대신 스테이지와 같은 축 R(적 기준 능력치)·A(공격 지수).
     *  tower: 층 R = R1 × growth^((층−1)/(층 수−1)) — 10층 ≈ 2-4 · 20층 ≈ 3-5 · 30층 ≈ 4-4 · 40층 ≈ 6-1 · 50층 ≈ 8-12. A = aFrom 층까지 1, 그 위 aTop 까지 로그 보간.
     *  daily: 요일던전 8단계 = 그 스테이지(노멀) R·A. diffs: 보스전·토벌전 쉬움·노멀·어려움 = R 배율(A > 1 이면 A 도) · 보상 배율.
     *  bossRush·raid: 권장(노멀) = 그 스테이지 R·A — 그랜드 피셔 2챕터 · 뱌쿠야 3챕터 끝 · 우르키오라 4~5챕터 · 아이젠 6챕터 · 긴죠 7~8챕터(노력치 최대) · 유하바하 = 벽 유지(wall) /
     *  정령정 4챕터 · 웨코문도 5챕터 · 왕건 7챕터 · 카라쿠라 8챕터 앞 · 천년혈전 = 벽 유지.
     *  rank: 번호 쟁탈전 No.10 R bottomR → No.1 R topR (번호 사이 로그 보간), A = 1 → topA (로그 보간) */
    content: {
      tower: { R1: 45, growth: 13.3 }, // v6.446: 층 = 곡선 R 에 가장 가까운 스테이지의 R·A (옛 aFrom 40 · aTop 3.0 철회 — 8챕터 A 재측정 뒤 50층이 8-3 수준이 됐다)
      /** 다른 콘텐츠용 스테이지 R 고정표 (C.903, GDD 6-16 v6.616 — 마스터BA: 스토리 개편이 다른 콘텐츠를 바꾸지 않게): 탑 층·요일던전·보스전·토벌전·무한 모험 바닥·'세기 ≈ 스테이지' 표시는
       *  스토리 스테이지 R 대신 여기 값(C.900 전 1~3챕터 R)을 쓴다. 없는 스테이지(4챕터부터) = 스테이지 표 그대로. A 는 스테이지 표 */
      refR: {
        '1-1': 42, '1-2': 46, '1-3': 50, '1-4': 55,
        '2-1': 58, '2-2': 62, '2-3': 67, '2-4': 72, '2-5': 78, '2-6': 84, '2-7': 90,
        '3-1': 95, '3-2': 101, '3-3': 108, '3-4': 115, '3-5': 123, '3-6': 131, '3-7': 140, '3-8': 149, '3-9': 159, '3-10': 170,
        '4-1': 178, '4-2': 188, '4-3': 199, '4-4': 211, '4-5': 230, '4-6': 240, '4-7': 250,
        '5-1': 262, '5-2': 275, '5-3': 289, '5-4': 304, '5-5': 319, '5-6': 335,
        '6-1': 350, '6-2': 364, '6-3': 379, '6-4': 394, '6-5': 410,
        '7-1': 425, '7-2': 438, '7-3': 452, '7-4': 466, '7-5': 480,
        '8-1': 490, '8-2': 499, '8-3': 508, '8-4': 518, '8-5': 527, '8-6': 537, '8-7': 547, '8-8': 557, '8-9': 568, '8-10': 578, '8-11': 589, '8-12': 600,
      } as Readonly<Record<string, number>>,
      /** 다른 콘텐츠용 공격 지수 A 고정표 (C.958 전 4~8챕터 스테이지 A — 스토리 A 를 다시 재도 탑·보스전·토벌전은 안 움직이게). 없는 스테이지 = 1 */
      refA: { '7-2': 1.1, '7-3': 1.1, '7-4': 1.2, '7-5': 1.3, '8-1': 3.5, '8-2': 4.5, '8-3': 5.5, '8-4': 9.5, '8-5': 16, '8-6': 29, '8-7': 29, '8-8': 35, '8-9': 35, '8-10': 36.5, '8-11': 39, '8-12': 47, } as Readonly<Record<string, number>>,
      daily: ['1-3', '2-7', '3-7', '3-10', '4-6', '5-6', '6-4', '7-5'] as readonly string[],
      diffs: { easy: { R: 0.85, reward: 0.7 }, normal: { R: 1, reward: 1 }, hard: { R: 1.2, reward: 1.5 } } as Record<'easy' | 'normal' | 'hard', { R: number; reward: number }>,
      bossRush: { 'br-grand-fisher': '2-7', 'br-byakuya': '3-10', 'br-ulquiorra': '5-1', 'br-aizen': '6-5', 'br-ginjo': '8-3', 'br-yhwach': '8-12' } as Record<string, string>,
      raid: { 'raid-seireitei': '4-7', 'raid-hueco': '5-6', 'raid-oken': '7-5', 'raid-karakura': '8-1', 'raid-tybw': '8-12' } as Record<string, string>,
      /** holderScale = 번호 보유자 체력·공격 배율 (사다리 가드 — 보유자 데이터는 ★4 강적 설계라 statBias 1.35~1.48: ×1 이면 No.10 갓 4단계 11% · No.1 등급 상 0%, 조정 2회 스윕 ×0.4~0.8 → 0.57(No.10 56%) → 0.55) */
      rank: { bottomR: 200, topR: 575, topA: 2.6, holderScale: 0.55,
        /** 번호별 추가 배율 [1번 … 10번] (GDD 11-2 상대 규칙, provisional): 규칙마다 어려움이 달라 체력·공격으로 맞춘다 — 번호가 올라갈수록 승률이 내려가게 (scripts/rank-rules-check.ts) */
        rankHp: [2, 2, 1.6, 1.6, 1, 2.3, 1.3, 1, 1.6, 1] as readonly number[],
        rankAttack: [0.77, 0.43, 0.7, 1, 0.49, 0.4, 0.71, 0.89, 0.86, 1.02] as readonly number[] },
      /** 보스전 보스 추가 배율 (사다리 가드): 그랜드 피셔 = 성향 없는 입문 보스라 2단계 몸 노멀 ×1 0% → ×0.6 61% (나머지는 숨은 피해 성향 '문턱 아래 약 30%' 설계 그대로) */
      bossRushScale: { 'br-grand-fisher': 0.6 } as Record<string, number>,
      /** 토벌전 작전마다 적 공격 배율 (C.958, provisional): 장비 % 뒤 몸으로 노멀 약 60% (길 전투 + 끝 보스, 체력 이어짐). 없으면 1 */
      raidAttack: {} as Record<string, number>,
    },
    /** 끝방 보스 확률 (GDD 6-17 v6.430, 사용자 2026-12-08 "보스방을 미리 정해놓는게 아니라, 모험3회차? 4회차부터는, 모험 끝방에서 보스 나올 확률이 n만큼 생기는거야. … 한 7회차 가면 90% 확률로 나오고" · 값 확정 "5바퀴 65% 6바퀴 80%으로 ㄱㄱ" — 사용자 지정, provisional 아님):
     *  [n] = 한 모험 안에서 n+1 번째 바퀴(미로 한 판 = 출발 → 끝방)의 끝방 보스 확률 (v6.463 무한 모드 전용 — 옛 '모험 사이 회차' 기준 철회). 표보다 뒤 바퀴는 마지막 값 */
    bossChanceByRun: [0, 0, 0.15, 0.3, 0.65, 0.8, 0.9, 1] as readonly number[],
    /** 챕터 적 풀 (GDD 6-7 v6.442, C.712 — 마스터AW 2026-12-08 결정, 사용자 "레벨 디자인은 너가 잡아라", provisional. 레퍼런스: 슬레이 더 스파이어 막마다 적 풀 교체·다키스트 던전 지역별 적 군).
     *  챕터 번호 → 패턴 가중치(일반 basic·swift·sturdy / 강적 heavy-chain 연속 강공격·stance 방어 자세+반격·heavy-seal 강공격↔봉인 — 풀 표 minLap 무시) ·
     *  강적 몸 배율(eliteBodies.json 몸 id → ×, 없으면 1 — 일반 적은 모두 덩치라 몸 배율 없음) · 혈·독·허무 가중(있으면 문턱 없이 이 배율로 나옴) · 먹이 굴림 배율(forest = 1 → 8챕터 1.3).
     *  없는 챕터(1~3) = 사냥터 풀 그대로 */
    chapterPools: {
      4: { patterns: { basic: 40, swift: 40, sturdy: 20, 'heavy-chain': 50, stance: 25, 'heavy-seal': 25 }, bodies: { beast: 3, wraith: 3, serpent: 3 }, food: 1 },
      5: { patterns: { basic: 30, swift: 20, sturdy: 50, 'heavy-chain': 25, stance: 50, 'heavy-seal': 25 }, bodies: { brute: 3, onearm: 3, beast: 3 }, food: 1.075 },
      6: { patterns: { basic: 25, swift: 50, sturdy: 25, 'heavy-chain': 25, stance: 25, 'heavy-seal': 50 }, bodies: { spiky: 3, speed: 3, spider: 3 }, food: 1.15 },
      7: { patterns: { basic: 30, swift: 30, sturdy: 40, 'heavy-chain': 1, stance: 1, 'heavy-seal': 1 }, bodies: {}, food: 1.225 },
      8: { patterns: { basic: 1, swift: 1, sturdy: 1, 'heavy-chain': 1, stance: 1, 'heavy-seal': 1 }, bodies: { wraith: 3, serpent: 3, spider: 3 }, special: 0.5, food: 1.3 },
    } as Record<number, { patterns: Record<string, number>; bodies: Record<string, number>; special?: number; food: number }>,
    /** 챕터 보스 스테이지(★) 어려움 첫 클리어 추가 보상 (v6.442, C.712 — 레퍼런스: 로스트아크 첫 클리어 보상): 장신구 등급·옵션 줄 수 */
    hardBossFirstGear: { kind: 'accessory', grade: 'epic', lines: 1 },
    /** 해방·장비 권장 안내 (GDD 6-8 v6.648, C.930 — 사용자 2026-12-21 "추천안대로 진행" 검수504 결정 C): 이 챕터부터 스토리 스테이지 창 권장 줄에 '해방·장비 권장' 한 줄 (provisional) */
    gearHintFromChapter: 6,
    /** 스테이지 영옥 (C.840, GDD 6-1 v6.555 — 사용자 2026-12-14 "영옥은 모험으로 안나오고, 그냥 스테이지 클리어할 때만 무조건 1개임. 보스까지 잡을 떄."):
     *  스테이지 클리어(목적지 보스 처치 후 귀환) 때마다 perClear 개 — 노멀·어려움 같고, 이미 깬 스테이지를 다시 깨도 준다(반복 지급 = provisional). 옛 '노멀·어려움 첫 클리어 각 1 한 번만' 대체 */
    jade: { perClear: 1 },
    /** 챕터 보스 첫 처치 영옥 (C.735, GDD 6-2 v6.465 — 마스터AW 결정 2026-12-09, 옛 스토리 장 첫 완주 영옥 5·5·(5+10) 을 옮김, provisional): 일반 갈래 그 챕터 마지막 스테이지 첫 클리어, 트랙마다 한 번. 4~8챕터 없음 */
    chapterBossJade: {} as Record<number, number>, // C.840: 비움 — 영옥은 스테이지 클리어 1개뿐 (옛 1·2·3챕터 5·5·15)
  },
  /** 도전의 탑 (GDD 36장 → 6-16 v6.445, C.85 · 레벨 디자인 v3 코딩 F): 한 층 = 전투 한 판. 층 세기 = 스테이지와 같은 축 R·A(adventure.content.tower — 층 R 45 × 13.3^((층−1)/49), 50층 A 3.0).
   *  보통 층 = 일반 적, eliteEvery 배수 = 강적(× eliteScale), bossEvery 배수 = 보스(bossFloors, 없는 보스 id 는 fallbackBoss, × bossScale).
   *  보상은 첫 클리어만: 골드 goldPerStar × ★(층 R 의 ★ 별칭), 강적 층(5의 배수) 먹이 1, 보스 층 영옥 bossJade + 칭호, accessoryFloors 층 영웅 장신구 1개(무작위 옵션 1줄), 마지막 층 영옥 finalJade 추가.
   *  옛 ★ 구간 배율(bandSize·perFloorInBand·perFloorByBand·bossScaleByBand·eliteScaleByBand·finalFloorBonus 0.9)은 코딩 F 에 삭제 — 층 R 곡선이 대신한다 */
  tower: {
    floors: 50,
    /** 강적 층 배율 (사다리 가드 'ladder' 탑 줄 — 15층 2단계 67% · 25층 갓 4단계 89% · 35층 해방 81% · 45층 등급 상 52%) */
    eliteScale: 1.3,
    /** 강적 층마다 덮어쓰기 (C.908 후반 밸런스 — bossScaleByFloor 와 같은 꼴, provisional): 25층(≈3-9, 갓 4단계 몸) ×1.3 = 100%(가드 40~97%) */
    eliteScaleByFloor: { 25: 1.5 } as Record<number, number>,
    /** 보스 층 배율 (bossScaleByFloor 에 그 층이 있으면 그것) */
    bossScale: 1,
    /** 20층 canyon-king(★4 설계 보스, 졸개 기믹) = 3단계 몸 ×1 6% → ×0.7 50% (조정 1회 스윕 0.55~0.7) · 50층 = 아래 */
    bossScaleByFloor: { 20: 0.7, 50: 0.54 } as Record<number, number>, // 50층(v6.446, 8-12 R·A = A 44) = 초월자 6 몸 ×1 11% · ×0.5 70% · ×0.52 59% · ×0.55 48% → 0.52 (목표 55~70%, 8-12 챕터 보스 ×0.55 와 같은 자리)
    eliteEvery: 5,
    bossEvery: 10,
    bossFloors: { 10: 'sand-maw', 20: 'canyon-king', 30: 'forest-lord', 40: 'sand-maw', 50: 'forest-lord' } as Record<number, string>,
    fallbackBoss: 'sand-maw',
    reward: { goldPerStar: 250, eliteFood: 'hearty', bossJade: 3, finalJade: 10, accessoryFloors: [10, 20, 30, 40, 50] as readonly number[] },
  },
  specialDungeon: {
    resetWeekday: 1,
    resetHourKst: 5,
    // 이전(C.427): weekly { entries 3(주), battles, enemyScale 1, material [3,5,8,12], goldPerStar 30 } — C.564 에 daily 로 바뀜. 던전·보스마다 세던 하루·주 횟수(daily.entries·boss.entries)는 입장권 tickets 로 대체(GDD 6-16 v6.248)
    /** 입장권 3종 (GDD 6-16 v6.248, 트랙마다): 요일던전권 = 매일 refill 장까지 채움 · 보스전권·토벌전권 = 매주 월요일 refill 장까지 채움(쌓이지 않음) + 상점 기타 탭 price 골드(산 것은 상한 없이 쌓임) */
    tickets: {
      daily: { refill: 2, price: 2500 },
      boss: { refill: 3, price: 7500 },
      raid: { refill: 2, price: 12500 },
    },
    daily: {
      battles: ['normal', 'normal', 'elite'] as readonly ('normal' | 'elite')[],
      enemyScale: 1,
      /** 단계마다 적 체력·공격 배율 (코딩 F 사다리 가드 — 그 단계 기준 스테이지 칸 몸 한 입장 승률 85% 목표, provisional): ×1 이면 1단계 83% · 2단계 19% · 3단계 26% · 4단계 46% · 5단계 86% · 6단계 90% · 7단계 100% · 8단계 92%
       *  (3판 연속·체력 이어감이라 스테이지 한 판보다 어렵다 — 2~4단계 강적이 끝 판). 조정 1회 스윕 ×0.6~1 */
      levelScale: [0.95, 0.72, 0.76, 0.82, 1, 1, 1.1, 1] as readonly number[],
      /** 요일표 (GDD 6-16 v6.248, 0 = 일요일): 일요일 = 전부, 월~토 3개씩 */
      days: {
        0: ['soul', 'shard', 'essence', 'gold', 'gear', 'accessory', 'gearMat'],
        1: ['soul', 'gold', 'gear'],
        2: ['shard', 'accessory', 'gearMat'],
        3: ['essence', 'gold', 'gear'],
        4: ['soul', 'accessory', 'gearMat'],
        5: ['shard', 'gold', 'gear'],
        6: ['essence', 'accessory', 'gearMat'],
      } as Readonly<Record<number, readonly string[]>>,
      material: [3, 5, 8, 12, 15, 18, 22, 26] as readonly number[], // 코딩 F (GDD 6-16 v6.445): ★1~4 → 8단계(1~4단계 = 옛 ★1~4 값, 5~8단계 +20% 안팎씩)
      goldPerStar: 750,
      gold: { goldPerStar: 3750 },
      gear: { kinds: ['armor'] as readonly 'armor'[], grades: 'elite' }, // C.657 (GDD 9-1 v6.384 신발 삭제) — 옛 ['armor', 'shoes'] · C.583 무기는 아이템이 아님
      accessory: { grades: 'elite' },
      gearMat: { count: [2, 3, 5, 7, 8, 10, 12, 14] as readonly number[], materials: [4, 6, 9, 12, 14, 16, 19, 22] as readonly number[] }, // 코딩 F: 8단계 // C.663: materials 2·3·5·7 → 4·6·9·12 (대장장이 재료 — 기획 초안 7장 제안, provisional) // C.583 (GDD 9-1 v6.269): count = 제련석 n개 · C.589 (GDD 6-16 v6.289 사용자 "제련석이랑 다른 장비 재화주면 되지"): materials = 재료 22종 중 무작위 n개(C.564 옛 개수 그대로, provisional)
    },
    /** 토벌전 (C.566, GDD 6-16 v6.246 — provisional): 보상 = 보스전 보상 × rewardMult + 장비 1개(등급표 = gear.dropGrades[gearGrades], ★ = 고른 ★) */
    raid: { rewardMult: 1.5, gearGrades: 'boss' },
    boss: {
      enemyScale: 1,
      // 이전(C.427): ownerBoss 'forest-lord' · ownerScale 1.2 (탑의 주인 다시 싸우기) — C.565 에 보스전 목록에서 빠짐. 보스마다 추가 배율은 data/bossRush scale
      materialEach: [2, 3, 5, 7] as readonly number[],
      goldPerStar: 1500,
      /** 제련석 (C.583, GDD 9-1 v6.269 — provisional): 보스전 ★ 별 개수. 토벌전 = × raid.rewardMult */
      refineEach: [1, 2, 3, 4] as readonly number[],
    },
  },
  /** 자동 진행 (GDD 6-17 자동, C.732): minRebirths = 이 환생 수부터 모험 준비 [자동 진행]이 열린다(사용자 2026-12-08 확정 '1회 환생해야') ·
   *  returnHpBelow = 자동 진행 중 휴식 칸·체크포인트 '귀환할까?' 창에서 체력(보이는 비율)이 이 값 미만이면 [귀환], 이상이면 [계속] (마스터AW 임시값 — provisional) */
  autoRun: { minRebirths: 1, returnHpBelow: 0.3 },
  /** 무한 모험 (GDD 6-18, C.738 — 사용자 2026-12-09 "환생하면 모험 무한모드 열리는거지 … 난이도는 1부터 20까지 … 20이면 노력치 풀강, 붕옥 풀강에 효율 좋은 특성까지 작 끝난 초월체 정도가 3~4바퀴 도는 정도로"):
   *  minRebirths = 이 환생 수부터 챕터 맵 [무한 모험]이 열린다(사용자 확정 '환생하면') · levels = 난이도 수(사용자 확정 1~20) ·
   *  chapterByLevel[d−1] = 난이도 d 의 적 풀·사냥터·보스 챕터(마스터AW 결정) · R·A = 1-1 값 → top(d = 20) 지수 보간 · lapGrowth = 바퀴마다 적 R 누적 배율(+8%) ·
   *  lapReward = 일반·강적 보상 × (1 + lapReward × (바퀴 − 1)) · mazeSize = 바퀴마다 새 미로 크기(너비·높이, 마스터AW 결정 9×6) · clearLaps = '깸'(다음 난이도 열림) 바퀴 수(또는 보스 1회 처치) ·
   *  jadePerLevel = 난이도마다 첫 '깸' 영옥 d × 이 값 (최대 maxJade). top·lapGrowth·lapReward·jade = 마스터AW 임시값 — provisional (top 은 scripts/endless-calibrate.ts 측정으로 맞춤) */
  endless: {
    minRebirths: 1,
    levels: 20,
    chapterByLevel: [1, 2, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7, 7, 8, 8, 8, 8, 8] as readonly number[],
    top: { R: 540, A: 8 }, // 측정 (scripts/endless-calibrate.ts 60판): 노력치 4900·붕옥 150강·초월자 6 몸 평균 3.55바퀴 (600·44 → 1.25 · 550·10 → 3.1 · 525·7 → 3.88)
    lapGrowth: 0.3, // 측정: 0.08(지시 첫 값)이면 환생 직후 1단계 몸 d1 = 5바퀴·초월 몸 d1 = 48바퀴 → 0.3 에서 d1 1단계 2.93바퀴 (0.25 → 3.07 · 0.35 → 2.73)
    lapReward: 0.1,
    mazeSize: [9, 6] as readonly [number, number],
    clearLaps: 3,
    jadePerLevel: 1,
    maxJade: 20,
    /** 추천 난이도 (C.751, provisional): 몸 점수 S(능력치 평균 × (1 + 붕옥 데미지)) → 기준점 [점수, 난이도] 사이 로그 보간 → 반올림.
     *  기준점 = 사다리 대표 몸 × 자동 진행 봇 측정(scripts/endless-calibrate.ts, 12판씩) '약 3바퀴' 난이도: 1단계 S57 d1 2.6 · 3단계 S115 d4 2.5 · 해방 S212 d7 3.4 · 등급 상 S469 d12 3.1 ·
     *  노력치 최대 S555 d14 2.6 · 환생 5회 S779 d19 3.4 · 풀강 초월체(붕옥 150강) d20 3.7 */
    recommend: { anchors: [[57, 1], [115, 3], [212, 7], [469, 12], [555, 13], [779, 19], [1000, 20]] as readonly (readonly [number, number])[] },
  },
  /** 사각 미로 (GDD 6-17 v6.311·v6.312 갈래 지도 개편 — 옛 provisional.branchMap(C.592~C.597) 대체 — 마스터안 provisional, C.604): 기본 크기(너비·높이 — 사냥터·던전 데이터가 덮어씀, 크기 제한 없음) ·
   *  빈 길 칸이 내용 칸이 될 확률(3~4칸에 하나) · 내용 확률 · 강적·휴식은 출발에서 n걸음부터 · 곁길 시도(칸 수 × 비율)·곁길 최대 길이 · 큰 길 목적지 쏠림 ·
   *  어느 길이든 강적·휴식 ≥ 1 · 시드 재시도 상한 */
  maze: {
    size: [16, 10] as readonly [number, number],
    contentChance: 0.35,
    weights: { battle: 68, event: 12, elite: 4, rest: 14, treasure: 2 } as Readonly<Record<'battle' | 'elite' | 'event' | 'rest' | 'treasure', number>>,
    eliteRestFrom: 4,
    /** 첫 갈림길 = 출발에서 이 걸음 수 이상인 칸부터 (GDD 6-17 v6.457 — 사용자 2026-12-08 확정 "최소한 2칸 넘어 갔을 때만 갈림길 나오게 해": 출발 0 → 1 → 2 칸은 외길, 3걸음째 칸부터 갈림길. provisional 아님 · 옛 v6.371 = 1) */
    forkFrom: 3,
    /** 갈림길 사이 간격 (GDD 6-18 v6.476 — 사용자 2026-12-09 "선택지 나오는거, 2칸 연속 안나오게 해라. 최소한 2칸 이상 지나야 선택지 나오게 해", provisional 아님):
     *  어떤 길로 가든 한 갈림길을 지나 다음 갈림길까지 일반 칸 ≥ 이 값 (길을 따라 두 갈림길 사이 거리 ≥ 3). 무한 모험·사냥터·던전 미로 모두 */
    forkGap: 2,
    branchesPerCell: 0.12,
    branchMaxLen: 7,
    goalBias: 0.2,
    minPerPath: { elite: 1, rest: 1 } as Readonly<Partial<Record<'battle' | 'elite' | 'event' | 'rest' | 'treasure', number>>>,
    maxAttempts: 300,
    /** 갈래마다 강적 (GDD 6-17 v6.430, 사용자 2026-12-08 "어느 갈림길로 가도 강적 만나게 하라니까" — provisional): 갈림길의 갈래 구간이 이 칸 수 이상이면 강적 ≥ 1 (0 = 끔) */
    eliteBranchMinLen: 5,
    /** 이 칸 수(너비×높이)보다 작은 던전은 '어느 길이든 강적·휴식' 규칙을 뺀다 (1×2 일렬 같은 이벤트·스토리 던전) */
    minPerPathFromCells: 12,
    /** 모험 연결 (C.609 2단계 — 옛 branchMap 값 이어받음): 출발 전 고르는 타일 최대 · 소모품 한 판 횟수(휴식 칸 +1, 최대 같음) ·
     *  목적지 보스 = 장 보스 체력·공격 배율 · 휴식 칸 체력 추가 회복(바퀴 사이 둥지 몫) */
    picksMax: 5,
    itemCharges: 3,
    bossScale: 0.6,
    restHeal: 0.5,
    /** 목적지 보스 보상 (판마다 늘 있음 — 바퀴 원정 자유 보스는 드묾): 골드 × 이 값 · 희귀 먹이 확률 (분당 보상을 바퀴 원정과 비슷하게) */
    bossGoldScale: 0.03,
    bossFoodChance: 0.3,
    /** 특수 방 (GDD 6-17 v6.314 '모험 타일 = 소모품', C.611 — provisional): 이벤트 칸 = 기본 표(타일 id → 가중치, 타일이 없어도 나옴) ·
     *  가져간 타일은 종류마다 chance = 그 타일 바탕 id 가중치 +, grade = 그 종류 방이 나오면 상위("+") 방 (상위 타일이 있는 종류만). 표에 없는 종류(메아리 등)는 미로에 못 가져감 */
    rooms: {
      base: { 'prey-nest-a': 30, 'event-treasure': 8, 'env-fog': 10, 'env-training': 10, 'rest-a': 10, 'event-crossroads': 10, 'event-merchant': 8, 'event-altar': 8 } as Readonly<Record<string, number>>,
      boostByKind: {
        'prey-nest': { chance: 10, grade: true },
        'elite-den': { chance: 6, grade: true },
        environment: { chance: 10, grade: true },
        rest: { chance: 10, grade: true },
        event: { chance: 12, grade: false },
      } as Readonly<Record<string, { chance: number; grade: boolean }>>,
    },
  },
  // ── 원정 루프(P2) 임시값. 기획서 2-1·6·7장에 수치가 없는 것 ──
  expedition: {
    /** 이어 하기 시한 (GDD 192장 1, C.311 provisional): 원정 중 게임을 나간 뒤(마지막 중간 저장·백그라운드 진입 시각) 이만큼(분) 넘게 지나 돌아오면 이어 하지 않고
     *  모험 실패(패배)로 정산한다(readActiveExpedition). 그 사이 밸런스 버전이 바뀐 것(새 패치)·손상도 같은 정산. 시한 안 + 같은 버전이면 그대로 이어 한다 */
    resumeWindowMinutes: 30,
    /** 모험 먹이 확률 배율 (GDD 4-5 v6.232 '바퀴당 평균 약 0.5개가 되게 확률로', 사용자 2026-11-27 "상한이 아니라, 확률을 그정도로 맞추란거엿어" — C.555 provisional):
     *  출처별 먹이 확률(일반 적 normalDropChance · 강적 확정 1 + eliteExtraChance · 보물 foodChance · 휴식 간식 restSnack) 전체에 곱한다. 바퀴당 개수 상한 없음.
     *  권장 ★·2바퀴 기준 바퀴당 평균 약 0.5개로 맞춘 값. 보스 확정 희귀 먹이·원정 상인·우라하라·상점·대기 보상·막힘 방지 간식은 밖. 옛 C.550 foodPerLap 0.5(바퀴당 1개 상한) 대체 */
    // C.931 (사용자 2026-12-22 "음식 너무많이나와 여전히"): 0.07 → 0.035
    foodRate: 0.035,
    /** 허기 100이면 탈진 → 패배 처리(마지막 바퀴 획득물 상실). 강제 귀환 유도 (GDD 2-1) */
    hungerMax: 100,
    hungerPerTile: 0.4,
    hungerPerBattle: 1,
    /** 이 바퀴부터 허기가 급상승 (GDD 2-1 "6바퀴째부터") */
    hungerSpikeLap: 6,
    hungerPerTileSpike: 4,
    conditionMax: 100,
    conditionPerBattle: 2,
    /** 컨디션 감소 하한 (GDD 42장 3번, provisional): 원정 한 번에 출발 컨디션에서 바퀴당 최대 이만큼만 깎인다(전투·폭주 합). 패배 급락(nest.defeatCondition)은 따로 */
    conditionLossPerLapMax: 25,
    /** 모험 [포기] 컨디션 패널티 (GDD 6-11 v6.591, C.878 provisional — 사용자 2026-12-15 "포기하면 컨디션 -n 패널티 ㄱㄱ"): 포기로 끝내면 돌아온 컨디션에서 이만큼 뺀다(0 아래 없음).
     *  척도 0~100 의 15% — 패배(빈사 + 컨디션 nest.defeatCondition 15 까지 급락)보다 가볍고 그냥 귀환(패널티 없음)보다 무겁다. 걸리는 모험 종류 = modes.json giveUpPenalty(튜토리얼 없음) */
    giveUpCondition: 15,
    /** 이어하기 배율 (GDD 121장 5, C.195 provisional): 바퀴 n 마다 보상(골드·노력치·먹이·장비 드롭률) × (1 + reward × (n − 1)), 적 체력·공격 × (1 + enemy × (n − 1)).
     *  옛 바퀴 강화(lapHpScale 0.12·lapAttackScale 0.08)를 이 식 하나로 합쳤다(이중 적용 없음) */
    continueScale: { reward: 0.25, enemy: 0.12, enemyAttack: 0.3 }, // C.212 (GDD 134장 5): enemyAttack = 적 공격만 바퀴당 +30%(옛 체력·공격 같이 0.12) — 처치 시간(62장)은 그대로, 뒤 바퀴 피해만 가파르게
    /** 5바퀴째부터 공허 생성률 가산 (GDD 2-1 "공허 타일 생성률 ↑"): (바퀴-4)당 */
    lateLapStart: 5,
    lateLapRiskBonusPerLap: 0.04,
    /** 리스크 게이지(호로 '광기' / 사신 '호로화') 가득일 때 폭주 블록 몫 가산 — 게이지 비율(risk ÷ risk.limit)만큼 선형 (GDD v6.151 폭주 블록, provisional).
     *  C.513 (사용자 2026-11-20 "폭주블록은 광기에 나오는거고, 컨디션은 다른거잖아"): 옛 conditionRiskBonusMax 0.15(컨디션 0 일 때 가산)를 대체 — 컨디션은 폭주 블록과 상관없다 */
    riskGaugeVoidBonusMax: 0.15,
    /** 강적 소굴·조합으로 나온 강적을 이기면 추가 타일 1장 (바퀴 합계는 tilesPerLap.max 까지) */
    eliteBonusTiles: 1,
    /** 원정 체력 이어 가기 (GDD 107장·119장 1): 이기면 최대 체력 × winHeal(10%). 휴식 칸(웅덩이) 체력 회복은 C.355 (GDD 210장 1) 부터 restRecover(배부름·컨디션과 같은 비율, 옛 restHeal 35% 삭제).
     *  enemyAttackMult = 원정 적 공격 배율(★별, 없으면 default — provisional, C.193): 회복값을 C.177 의 +35%·+50% 에서 기획값으로 되돌린 만큼 원정 안 적 공격만 낮춘다(원정 안 보스는 C.195 부터 제외, 탑·등급전·연습·첫 원정 튜토리얼은 그대로).
     *  ★1 은 새 몸(타일 0장 = 웅덩이 없음, 4바퀴 빈 길 전투만)이 승리 회복 10% 로만 버텨야 해 더 낮다. 조정: 일률 0.6 → 새 몸 ★1 패배 52%·권장 ★2~5 31·44·34·16% / ★1 0.4·그 밖 0.55 → 0%·28·39·21·11%(타일 변수 패배 +8.6%p > 8%p) / 그 밖 0.5(권장 ★2~5 18·30·17·8%, 타일 변수 그대로 — ★1 봇 기준) / ★1 0.45 → 타일 변수 +14.1%p / ★1 0.35 → +4.2%p·새 몸 ★1 0% / 보스 자유 원정 +8.3%p > 8%p → 원정 안 보스에도 같은 배율(+0.8%p) */
    hpCarry: { winHeal: 0.1, enemyAttackMult: { default: 1.3, 1: 1.05, 4: 1.55, 5: 1.55 } as Record<string, number>, hitPacing: { 1: 4 } as Record<string, number> }, // C.212 (GDD 134장 5 바퀴 곡선): ★1 0.425 → 1.05·그 밖 0.5 → 1.3·★4 0.55 → 1.55·★5 0.65 → 1.65 — 1단계 ★1 1바퀴 완주(체력 약 0.65)·2바퀴 약 46%·3바퀴 0%, 권장 ★ 2바퀴 약 50%, 진화 한 단계 위 몸은 같은 ★ 에서 +1~3바퀴 // C.198 (GDD 123장 1): ★1 0.35 → 0.425 + 기본 공격 묶음 hitPacing ×4(간격 1.5 → 6초·한 대 약 0.8 → 3, 초당 피해 같음) — 1단계 새 몸 ★1 끝까지 4바퀴 패배 19% → 40%(약 60% 버팀) // C.195 (GDD 121장 8): ★4 0.5 → 0.55·★5 0.5 → 0.65 — 사냥 힐 바퀴별 축소·이어하기 적 +12%/바퀴에서 '한 단계 아래 ★ 강적 승률 ≤ 권장 − 10%p' 가드(3단계 ★4 84%·4단계 ★5 90% 로 걸림)
    /** 사냥 힐 (GDD 121장 6, C.195 provisional — 119장 1 의 승리 10% 고정을 대체): 승리 회복 = 바퀴 n 의 값(index n − 1), 표 끝을 넘으면 마지막 값(0) */
    winHealByLap: [0.1, 0.06, 0.03, 0],
    /** 영구 타일 (GDD 121장 4 ①, C.195 provisional): 원정을 귀환으로 끝낼 때(마친 바퀴 1 이상) chance + perExtraLap × (마친 바퀴 − 1) 확률(상한 max)로 1장 — 원정 2~3번에 1장 꼴.
     *  바퀴 중 얻는 타일(승리·강적·흡수·바퀴 완주·드래프트)은 임시 타일(이번 원정만, 가방에 안 들어감) */
    permTile: { chance: 0.4, perExtraLap: 0.04, max: 0.6 },
    /** 휴식 칸(영혼 웅덩이·전령신기 보급소) 회복 (GDD 210장 1, C.355 provisional): 배부름·컨디션·체력 모두 최대치의 같은 비율 — n바퀴째 = base × perLapDecay^(n−1)(1바퀴 15%·2바퀴 12%·3바퀴 9.6%·4바퀴 7.7% …), 최저 min.
     *  리스크 내림 없음. 상위 타일(휴식+ ×2)·시너지(오아시스 ×1.5) 배율은 그 위에 곱한다. 옛 restHunger 25·restCondition 20·hpCarry.restHeal 0.35 삭제 */
    restRecover: { base: 0.15, perLapDecay: 0.8, min: 0.03 },
    /** 휴식 타일 시간 소모(칸 수 환산) */
    restTimeTiles: 2,
    /** 원정에 가져가는 덱 크기와 새 세이브의 타일 보유량. C.120 (GDD 64장 v5.141): 새 세이브는 0장 — 첫 진화 때 starterTiles 3장, 그 뒤는 상점 타일 뽑기 */
    deckSize: 8,
    startingCollection: {} as Record<string, number>,
    /** 첫 진화(1→2단계) 때 주는 타일 (GDD 64장 1번, 덱에 자동): 먹잇감 둥지 A · 강적 소굴 A · 휴식 */
    starterTiles: ['prey-nest-a', 'elite-den-a', 'rest-a'] as string[],
    /** 점검 도구(scripts/balance.ts)·고정 덱 시험이 쓰는 기준 보유량 = C.119 까지의 시작 21장. 게임 세이브에는 쓰지 않는다 */
    referenceCollection: {
      'prey-nest-a': 4, 'prey-nest-b': 3, 'elite-den-a': 2, 'elite-den-b': 2,
      'env-fog': 2, 'env-wasteland': 2, 'env-barrier': 2, 'env-ruin': 2, 'rest-a': 2,
    } as Record<string, number>,
  },
  /** 상점 타일 뽑기 (GDD 64장 2번, C.120 — 사용자 "숫자 관련은 너가 맞추고", provisional). 1회 = 타일 1장 → 보관함(중복 = 장수 +1).
   *  묶음 확률(%): 기본 3종(둥지 A·소굴 A·휴식) · 환경(그 종족 스킨이 있는 것) · B형 2종(둥지 B·소굴 B). 그 종족이 못 쓰는 묶음은 빼고 나머지 비율로. 첫 뽑기는 firstGroup 확정 */
  tileDraw: {
    price: 100000, // C.120 측정: 4바퀴 원정 전투 골드 2단계 133·3단계 136·4단계 155·5단계 166 → 뽑기 1회 = 원정 2.3·2.2·1.9·1.8회 (먹이 넘침 골드 빼고, dev-log C.120). 마스터 추천 '약 30' 은 원정 0.2회분이라 목표(2~3회)에 못 맞춤
    // C.124 (GDD 65장): 영혼 샘 묶음 spring 6 · 드문 묶음 rare(포식자 둥지·메아리) 8 을 더하고 나머지를 줄임. 뼈 표식/수련 말뚝은 환경 묶음에 들어간다
    weights: { basic: 44, env: 30, b: 12, spring: 6, rare: 8 } as Record<string, number>,
    groups: { basic: ['prey-nest-a', 'elite-den-a', 'rest-a'], b: ['prey-nest-b', 'elite-den-b'], spring: ['rest-spring'], rare: ['hunter-den', 'echo'] } as Record<string, string[]>,
    firstGroup: 'env',
  },
  // 새 게임 시작 일반 먹이 startNormalFoods(GDD 241-C 5, C.406)는 GDD 245장 2 에서 삭제 — 튜토리얼 '첫 끼니'를 먹인 뒤 tutorialRecover.rewardEach 개씩
  /** 환경 타일 프리셋: 전투 조건 변경. 이름은 종족 스킨, 효과 종류는 엔진 (GDD 6장) */
  tiles: {
    /** 안개(호로 스킨): 트레이 블록이 이 간격(초)마다 섞인다 */
    reshuffle: { trayShuffleSeconds: 6 },
    /** 황무지: 내 공격 위력(기본 공격·블록·필살·공허) ×1.3 */
    power: { playerPowerMultiplier: 1.3 },
    /** 결계(사신 스킨): 받는 피해 ×0.8 (GDD 6장 "실드↑" 를 새 전투에서 받는 피해 경감으로) */
    shield: { damageTakenMultiplier: 0.8 },
    /** 폐가: 공허 블록 생성 확률 +0.1 */
    void: { voidChanceBonus: 0.1 },
    /** 뼈 표식 / 수련 말뚝 (C.124, GDD 65장): 이 칸 전투에 이기면 노력치 +ev — 능력치는 그 적의 노력치(ev, 52장 스탯 가중치)가 가장 큰 것 하나, 단계 상한 안(넘으면 0). 상위 타일은 × envMult 반올림 */
    training: { ev: 1 },
    /** 포식자 둥지 / 사냥꾼 출몰지 (C.124, GDD 65장): 강적 풀의 적 × 체력·공격 배율. 강적이라 바퀴 상한(maxElitesPerLap)을 같이 쓴다(넘치면 일반 적 = 사냥꾼 아님). 이기면 흡수 후보 수 × absorbCandidateMult.
     *  기획서 '약 ×1.3' → 체력 1.3·공격 1.15: 둘 다 1.3 이면 덱에 한 장 넣은 봇의 4바퀴 원정 패배가 호로 7.3→18.3%·사신 3.0→15.7%, 공격 1.15 면 14.3%·12.3% (dev-log C.124) */
    hunter: { hpMult: 1.3, attackMult: 1.15, absorbCandidateMult: 2 },
    /** 영혼 샘 / 정화의 샘 (C.124, GDD 65장): 배부름·컨디션·체력 회복 0, 리스크를 riskRelief 만큼 내린다(× 휴식 회복 배율). C.355 (GDD 210장 1): 휴식 칸 리스크 내림이 없어져 옛 '휴식의 ×2' → 절대값 20(같은 값, 210장 대상 아님). 간식 +1 은 휴식과 같다 */
    spring: { riskRelief: 20 },
  },
  /** 타일 변수 5종 (GDD 25-5, S-13 C.57). 표의 이름·짝은 src/data/tiles/*.json, 여기는 수치만. 효과 키는 engine/expedition/variants.ts VariantMods */
  tileVariants: {
    /** ① 바퀴 끝 임시 타일 (GDD 210장 2, C.355 provisional — 옛 드래프트 '3장 중 1장 고르기' 폐지): 바퀴를 마치면 chance 확률로 고르기 없이 무작위 1장(나머지는 없음).
     *  후보 풀은 옛 드래프트 그대로 — cards 장을 뽑아 첫 장을 준다(cards − 1 장은 덱, 마지막 1장은 specialChance 로 덱 밖 타일/이벤트 타일(그중 이벤트 비율 eventShare)) */
    draft: { cards: 1, chance: 0.7, specialChance: 0.3, eventShare: 0.5 },
    /** ④ 바퀴 변이: fromLap 바퀴부터 바퀴 시작마다 chance 확률로 하나 */
    mutation: { fromLap: 2, chance: 0.3 },
    /** ② 인접 시너지 효과 (rewardMult = 그 칸 전투 먹이·골드 배율, extraBattle = 오른쪽 칸 전투 한 번 더, nextShield = 왼쪽 칸에 닿을 때 다음 전투 보호막(최대 체력 비율), riskOnce = 오른쪽 칸에 닿을 때 한 번) */
    synergies: {
      ambush: { enemyFirstStrike: true, rewardMult: 1.25 },
      oasis: { restMult: 1.5, foodChanceBonus: 0.1 },
      battlefield: { enemyAttackMult: 1.05, goldMult: 1.25 },
      rift: { voidBonus: 0.1, goldMult: 1.5 },
      sanctuary: { nextShield: 0.15 },
      hideout: { riskOnce: -5 },
      pack: { extraBattle: 1 },
      predator: { absorbBonus: 1 },
    } as Record<string, Record<string, number | boolean | string>>,
    /** ④ 바퀴 변이 효과 (voidMult = 공허 블록 기본 확률 배율, foodMult = 먹이 드롭 횟수 배율, elementBias = 그 속성 적 가중치를 사냥터 주 속성처럼) */
    mutations: {
      'void-night': { voidMult: 2, rewardMult: 1.25, specialEnemyChance: 0.5 }, // specialEnemyChance: GDD 75장 특수 속성(혈·독·허) 적 출현 가중치 배율 (C.127, provisional — 옛 49-7 ① specialTraitChance)
      famine: { hungerMult: 2, foodMult: 1.8 }, // C.125: 2 → 1.8 — 흡수 화면이 늘 열려 원정 난수 흐름이 바뀌며 타일 변수 먹이 가드(+25%)가 +25.5% 로 넘어 (전·후 모두 다른 시드 구간에선 26% 안팎의 경계값) 되돌림 → +24.8%
      'blood-moon': { elementBias: 'blood', absorbBonus: 1 },
      calm: { enemyHpMult: 0.85, goldMult: 0.7 },
      storm: { enemyAttackMult: 1.1, eliteSoulBonus: 1 },
    } as Record<string, Record<string, number | boolean | string>>,
    /** ⑤ 상위 타일("+") 강화: 바탕 타일 종류별 (envMult = 환경 효과 크기 배율) */
    upgrade: {
      'prey-nest': { rewardMult: 1.3 },
      'elite-den': { rewardMult: 1.5, eliteHpMult: 1.1 },
      environment: { envMult: 1.5 },
      rest: { restMult: 2 },
    } as Record<string, Record<string, number | boolean | string>>,
    /** ⑤ 합성: 같은 타일 이 수만큼 → 상위 1장 */
    synthCost: 3,
    /** 타일 안내 합성 따라 하기 (GDD 13-6 v6.565, C.850): 같은 바탕 타일이 synthCost 장 모인 게 없으면 시작 타일 첫 장과 같은 타일을 이만큼 1번만 준다 — provisional */
    guideSynthGrant: 3,
    /** ③ 이벤트 타일 */
    events: {
      /** 상인: 판매 줄 수(먹이 2 + 타일 1), 가격(골드) */
      merchant: { foodOffers: 2, prices: { snack: 375, scrap: 250, basic: 625, hearty: 625, sushi: 625, fizz: 625, mushroom: 625, roast: 625, tonic: 3000, flesh: 2500, elixir: 3000, purify: 2500, relic: 3750, tile: 50000 } as Record<string, number> },
      /** 제단: 리스크 +risk 대신 장착 특성 하나 위력 +traitPower (이번 원정 동안) */
      altar: { risk: 15, traitPower: 0.1 },
      /** 보물: foodChance 로 희귀 먹이 1(표), 아니면 골드 gold[0]~gold[1] */
      treasure: { foodChance: 0.5, foodTable: { tonic: 17, flesh: 16, elixir: 17, purify: 16, relic: 17 } as Record<string, number>, gold: [20, 40] as [number, number] },
      /** 함정: 다음 전투 시작 체력 비율, 이기면 보상 배율 */
      trap: { startHpFraction: 0.8, rewardMult: 1.25 },
      /** 갈림길: 다음 전투 보호막(최대 체력 비율) / 골드 */
      crossroads: { shield: 0.3, gold: 25 },
    },
  },
  /** 타일 배치 프리셋 (GDD 85장 11번, C.140 provisional): 종족마다 저장 칸 수. 배치 칸 수 = expedition.deckSize(8) + 상점 배치 칸(shared.deckSlots) */
  tilePresets: { max: 5, nameMax: 12 },
} as const;
