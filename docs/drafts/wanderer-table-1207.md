# 우라하라 품목표 (확정 — C.681, 2026-12-07, provisional)

사용자 원문(마스터AV 전달): "우라하라상점은 테이블 티어 한 4개 만들어서, 티어 따라서 뜨는 품목 다르잖아. 이제 그 안에 들어갈 품목에 각각 %를 메겨서 리스트업 해. … 입장권이나 티켓은 묶음 없이 무조건 1개씩 팔게 해. 그 후 이제 우라하라 상점에서 한 7개정도 파는데, 같은 템 2개 나올수도 있음. 그냥 각 슬롯마다 계산 새로 하는거야." · "내가쓴건 걍 예시고. 니맘대로 정해 알아ㅅ" · "걍 좌우 스크롤로 해. 그리고 우라하라상점은 높은 던전 갈수록 더 높은 티어 나올 확률 높아지게 해. 그리고 전설 설계도는 3티어이상에서만 나오고. 대장장이는 전설 설계도 3장이면 랜덤한 다른 설계도로 바꿀 수 있게 만들고(이 때, 재료로 쓴 설계도 중 1번으로는 안나옴)"

- 티어(숨김) = 만난 모험 ★ 1~5 줄의 티어 1~4 % (`tierWeightsByLevel` [[70, 22, 7, 1], [55, 30, 12, 3], [40, 35, 18, 7], [28, 35, 25, 12], [18, 32, 30, 20]]). 진열 7칸, 칸마다 그 티어 표로 따로 굴림(같은 품목 두 칸 가능), 화면 = 큰 카드 한 줄 좌우 스크롤. 첫 방문은 고정 4품목·반값 그대로.
- 표 원본 = `src/config/balance.ts` `provisional.wanderer.tierTable`(묶음 % → 품목 수로 나눔).
- 근거: 티어가 오를수록 약·작은 먹이·초기화권 −1 같은 소모품 몫을 줄이고, 노력치 책·제련석 10개·설계도·영웅/전설 각인석·영웅 장비·영혼 정수·펫 알 몫을 올린다. 전설 설계도는 티어 3·4 에만.

## 묶음 표 (%)

| 묶음 (품목 수) | 값 | T1 | T2 | T3 | T4 |
|---|---:|---:|---:|---:|---:|
| 구급상자 외 (8) | 210 | 29.2 | 17.5 | 6.3 | 1.5 |
| 치료제 | 320 | 2.4 | 3.5 | 3.6 | 2.4 |
| 깊은 정화제 외 (2) | 140 | 4.8 | 5.8 | 4.7 | 2.4 |
| 영혼 정수 | 700 | 0 | 0.6 | 2.4 | 3.6 |
| 작은 먹이 상자 | 90 | 7.2 | 4.7 | 2.4 | 1.2 |
| 큰 먹이 상자 | 380 | 1.2 | 2.3 | 3.6 | 3.6 |
| 고순도 윤활제 묶음 외 (3) | 150 | 10.8 | 9.4 | 8.3 | 6 |
| 노력치 초기화권 (−1) | 50 | 4.8 | 3.5 | 2.4 | 1.2 |
| 노력치 초기화권 (−10) | 400 | 1.2 | 2.3 | 3.6 | 3.6 |
| 요일던전 입장권 외 (3) | 100 | 10.8 | 9.4 | 7.1 | 5.4 |
| 수련권 | 90 | 4.8 | 3.5 | 2.4 | 1.8 |
| 제련석 5개 | 300 | 4.8 | 4.7 | 3.6 | 2.4 |
| 제련석 10개 | 550 | 0.6 | 1.8 | 3.6 | 4.8 |
| 생명의 서 외 (7) | 1200 | 2.5 | 4.9 | 8.3 | 11 |
| 영웅 설계도 · armor:def 외 (22) | 500 | 1.3 | 2.6 | 5.2 | 10.6 |
| 봉인된 희귀 타일 | 260 | 2.4 | 3.5 | 3.6 | 2.4 |
| 길 잃은 동반자 | 600 | 0 | 0.6 | 1.8 | 3.6 |
| 떠돌이 장비 | 300 | 4 | 4.2 | 3.1 | 1.9 |
| 떠돌이 장비 | 700 | 0 | 2.3 | 4.7 | 6 |
| 각인석 레어 · aspd 외 (6) | 400 | 7.2 | 8.2 | 7.1 | 1.2 |
| 각인석 영웅 · aspd 외 (6) | 900 | 0 | 4.7 | 8.3 | 11.7 |
| 각인석 전설 · aspd 외 (6) | 1800 | 0 | 0 | 2.4 | 7.2 |
| 전설 왕건 설계도 외 (15) | 1500 | 0 | 0 | 1.5 | 4.5 |
| **합** | | 100 | 100 | 100 | 100 |

## 티어 1 품목별 %

| 품목 | id | 값 | % |
|---|---|---:|---:|
| 구급상자 | `w-med-cure` | 210 | 3.65 |
| 링거 | `w-med-iv` | 105 | 3.65 |
| 에너지 드링크 | `w-med-energy` | 105 | 3.65 |
| 정화제 | `w-calm` | 80 | 3.65 |
| 각성제 | `w-wake` | 60 | 3.65 |
| 반창고 | `w-heal-patch` | 20 | 3.65 |
| 붕대 | `w-battle-potion` | 50 | 3.65 |
| 회복약 | `w-heal-salve` | 110 | 3.65 |
| 치료제 | `w-hp-potion` | 320 | 2.40 |
| 깊은 정화제 | `w-calm-deep` | 140 | 2.40 |
| 깊은 각성제 | `w-wake-deep` | 110 | 2.40 |
| 작은 먹이 상자 | `w-snack-crate` | 90 | 7.20 |
| 큰 먹이 상자 | `w-feast-crate` | 380 | 1.20 |
| 고순도 윤활제 묶음 | `w-hg-soul` | 150 | 3.60 |
| 혼백 여과기 묶음 | `w-hg-shard` | 150 | 3.60 |
| 영압 결정 묶음 | `w-hg-essence` | 150 | 3.60 |
| 노력치 초기화권 (−1) | `w-ev-reset-1` | 50 | 4.80 |
| 노력치 초기화권 (−10) | `w-ev-reset-10` | 400 | 1.20 |
| 요일던전 입장권 | `w-ticket-daily` | 100 | 3.60 |
| 보스전 입장권 | `w-ticket-boss` | 300 | 3.60 |
| 토벌전 입장권 | `w-ticket-raid` | 500 | 3.60 |
| 수련권 | `w-training-ticket` | 90 | 4.80 |
| 제련석 5개 | `w-refine-5` | 300 | 4.80 |
| 제련석 10개 | `w-refine-10` | 550 | 0.60 |
| 생명의 서 | `w-ev-book-hp` | 1200 | 0.36 |
| 괴력의 서 | `w-ev-book-atk` | 1200 | 0.36 |
| 허섬의 서 | `w-ev-book-int` | 1200 | 0.36 |
| 강피의 서 | `w-ev-book-def` | 1200 | 0.36 |
| 영압의 서 | `w-ev-book-spr` | 1200 | 0.36 |
| 향전의 서 | `w-ev-book-aspd` | 1200 | 0.36 |
| 영자의 서 | `w-ev-book-bspd` | 1200 | 0.36 |
| 영웅 설계도 · armor:def | `w-bp-armor-def` | 500 | 0.06 |
| 영웅 설계도 · armor:spr | `w-bp-armor-spr` | 500 | 0.06 |
| 영웅 설계도 · armor:both | `w-bp-armor-both` | 500 | 0.06 |
| 영웅 설계도 · armor:hp | `w-bp-armor-hp` | 500 | 0.06 |
| 영웅 설계도 · armor:dodge | `w-bp-armor-dodge` | 500 | 0.06 |
| 영웅 설계도 · accessory:hp | `w-bp-acc-hp` | 500 | 0.06 |
| 영웅 설계도 · accessory:atk | `w-bp-acc-atk` | 500 | 0.06 |
| 영웅 설계도 · accessory:int | `w-bp-acc-int` | 500 | 0.06 |
| 영웅 설계도 · accessory:def | `w-bp-acc-def` | 500 | 0.06 |
| 영웅 설계도 · accessory:spr | `w-bp-acc-spr` | 500 | 0.06 |
| 영웅 설계도 · accessory:allStat | `w-bp-acc-allStat` | 500 | 0.06 |
| 영웅 설계도 · accessory:el:normal | `w-bp-acc-el-normal` | 500 | 0.06 |
| 영웅 설계도 · accessory:el:water | `w-bp-acc-el-water` | 500 | 0.06 |
| 영웅 설계도 · accessory:el:fire | `w-bp-acc-el-fire` | 500 | 0.06 |
| 영웅 설계도 · accessory:el:earth | `w-bp-acc-el-earth` | 500 | 0.06 |
| 영웅 설계도 · accessory:el:thunder | `w-bp-acc-el-thunder` | 500 | 0.06 |
| 영웅 설계도 · accessory:el:blood | `w-bp-acc-el-blood` | 500 | 0.06 |
| 영웅 설계도 · accessory:el:poison | `w-bp-acc-el-poison` | 500 | 0.06 |
| 영웅 설계도 · accessory:el:kyo | `w-bp-acc-el-kyo` | 500 | 0.06 |
| 영웅 설계도 · accessory:allElem | `w-bp-acc-allElem` | 500 | 0.06 |
| 영웅 설계도 · accessory:block | `w-bp-acc-block` | 500 | 0.06 |
| 영웅 설계도 · accessory:crit | `w-bp-acc-crit` | 500 | 0.06 |
| 봉인된 희귀 타일 | `w-rare-tile` | 260 | 2.40 |
| 떠돌이 장비 | `w-gear-rare` | 300 | 4.00 |
| 각인석 레어 · aspd | `w-engrave-aspd-rare` | 400 | 1.20 |
| 각인석 레어 · bspd | `w-engrave-bspd-rare` | 400 | 1.20 |
| 각인석 레어 · atk | `w-engrave-atk-rare` | 400 | 1.20 |
| 각인석 레어 · int | `w-engrave-int-rare` | 400 | 1.20 |
| 각인석 레어 · element | `w-engrave-element-rare` | 400 | 1.20 |
| 각인석 레어 · blockShare | `w-engrave-blockShare-rare` | 400 | 1.20 |

## 티어 2 품목별 %

| 품목 | id | 값 | % |
|---|---|---:|---:|
| 구급상자 | `w-med-cure` | 210 | 2.19 |
| 링거 | `w-med-iv` | 105 | 2.19 |
| 에너지 드링크 | `w-med-energy` | 105 | 2.19 |
| 정화제 | `w-calm` | 80 | 2.19 |
| 각성제 | `w-wake` | 60 | 2.19 |
| 반창고 | `w-heal-patch` | 20 | 2.19 |
| 붕대 | `w-battle-potion` | 50 | 2.19 |
| 회복약 | `w-heal-salve` | 110 | 2.19 |
| 치료제 | `w-hp-potion` | 320 | 3.50 |
| 깊은 정화제 | `w-calm-deep` | 140 | 2.90 |
| 깊은 각성제 | `w-wake-deep` | 110 | 2.90 |
| 영혼 정수 | `w-soul-elixir` | 700 | 0.60 |
| 작은 먹이 상자 | `w-snack-crate` | 90 | 4.70 |
| 큰 먹이 상자 | `w-feast-crate` | 380 | 2.30 |
| 고순도 윤활제 묶음 | `w-hg-soul` | 150 | 3.13 |
| 혼백 여과기 묶음 | `w-hg-shard` | 150 | 3.13 |
| 영압 결정 묶음 | `w-hg-essence` | 150 | 3.13 |
| 노력치 초기화권 (−1) | `w-ev-reset-1` | 50 | 3.50 |
| 노력치 초기화권 (−10) | `w-ev-reset-10` | 400 | 2.30 |
| 요일던전 입장권 | `w-ticket-daily` | 100 | 3.13 |
| 보스전 입장권 | `w-ticket-boss` | 300 | 3.13 |
| 토벌전 입장권 | `w-ticket-raid` | 500 | 3.13 |
| 수련권 | `w-training-ticket` | 90 | 3.50 |
| 제련석 5개 | `w-refine-5` | 300 | 4.70 |
| 제련석 10개 | `w-refine-10` | 550 | 1.80 |
| 생명의 서 | `w-ev-book-hp` | 1200 | 0.70 |
| 괴력의 서 | `w-ev-book-atk` | 1200 | 0.70 |
| 허섬의 서 | `w-ev-book-int` | 1200 | 0.70 |
| 강피의 서 | `w-ev-book-def` | 1200 | 0.70 |
| 영압의 서 | `w-ev-book-spr` | 1200 | 0.70 |
| 향전의 서 | `w-ev-book-aspd` | 1200 | 0.70 |
| 영자의 서 | `w-ev-book-bspd` | 1200 | 0.70 |
| 영웅 설계도 · armor:def | `w-bp-armor-def` | 500 | 0.12 |
| 영웅 설계도 · armor:spr | `w-bp-armor-spr` | 500 | 0.12 |
| 영웅 설계도 · armor:both | `w-bp-armor-both` | 500 | 0.12 |
| 영웅 설계도 · armor:hp | `w-bp-armor-hp` | 500 | 0.12 |
| 영웅 설계도 · armor:dodge | `w-bp-armor-dodge` | 500 | 0.12 |
| 영웅 설계도 · accessory:hp | `w-bp-acc-hp` | 500 | 0.12 |
| 영웅 설계도 · accessory:atk | `w-bp-acc-atk` | 500 | 0.12 |
| 영웅 설계도 · accessory:int | `w-bp-acc-int` | 500 | 0.12 |
| 영웅 설계도 · accessory:def | `w-bp-acc-def` | 500 | 0.12 |
| 영웅 설계도 · accessory:spr | `w-bp-acc-spr` | 500 | 0.12 |
| 영웅 설계도 · accessory:allStat | `w-bp-acc-allStat` | 500 | 0.12 |
| 영웅 설계도 · accessory:el:normal | `w-bp-acc-el-normal` | 500 | 0.12 |
| 영웅 설계도 · accessory:el:water | `w-bp-acc-el-water` | 500 | 0.12 |
| 영웅 설계도 · accessory:el:fire | `w-bp-acc-el-fire` | 500 | 0.12 |
| 영웅 설계도 · accessory:el:earth | `w-bp-acc-el-earth` | 500 | 0.12 |
| 영웅 설계도 · accessory:el:thunder | `w-bp-acc-el-thunder` | 500 | 0.12 |
| 영웅 설계도 · accessory:el:blood | `w-bp-acc-el-blood` | 500 | 0.12 |
| 영웅 설계도 · accessory:el:poison | `w-bp-acc-el-poison` | 500 | 0.12 |
| 영웅 설계도 · accessory:el:kyo | `w-bp-acc-el-kyo` | 500 | 0.12 |
| 영웅 설계도 · accessory:allElem | `w-bp-acc-allElem` | 500 | 0.12 |
| 영웅 설계도 · accessory:block | `w-bp-acc-block` | 500 | 0.12 |
| 영웅 설계도 · accessory:crit | `w-bp-acc-crit` | 500 | 0.12 |
| 봉인된 희귀 타일 | `w-rare-tile` | 260 | 3.50 |
| 길 잃은 동반자 | `w-pet-egg` | 600 | 0.60 |
| 떠돌이 장비 | `w-gear-rare` | 300 | 4.20 |
| 떠돌이 장비 | `w-gear-epic` | 700 | 2.30 |
| 각인석 레어 · aspd | `w-engrave-aspd-rare` | 400 | 1.37 |
| 각인석 레어 · bspd | `w-engrave-bspd-rare` | 400 | 1.37 |
| 각인석 레어 · atk | `w-engrave-atk-rare` | 400 | 1.37 |
| 각인석 레어 · int | `w-engrave-int-rare` | 400 | 1.37 |
| 각인석 레어 · element | `w-engrave-element-rare` | 400 | 1.37 |
| 각인석 레어 · blockShare | `w-engrave-blockShare-rare` | 400 | 1.37 |
| 각인석 영웅 · aspd | `w-engrave-aspd-epic` | 900 | 0.78 |
| 각인석 영웅 · bspd | `w-engrave-bspd-epic` | 900 | 0.78 |
| 각인석 영웅 · atk | `w-engrave-atk-epic` | 900 | 0.78 |
| 각인석 영웅 · int | `w-engrave-int-epic` | 900 | 0.78 |
| 각인석 영웅 · element | `w-engrave-element-epic` | 900 | 0.78 |
| 각인석 영웅 · blockShare | `w-engrave-blockShare-epic` | 900 | 0.78 |

## 티어 3 품목별 %

| 품목 | id | 값 | % |
|---|---|---:|---:|
| 구급상자 | `w-med-cure` | 210 | 0.79 |
| 링거 | `w-med-iv` | 105 | 0.79 |
| 에너지 드링크 | `w-med-energy` | 105 | 0.79 |
| 정화제 | `w-calm` | 80 | 0.79 |
| 각성제 | `w-wake` | 60 | 0.79 |
| 반창고 | `w-heal-patch` | 20 | 0.79 |
| 붕대 | `w-battle-potion` | 50 | 0.79 |
| 회복약 | `w-heal-salve` | 110 | 0.79 |
| 치료제 | `w-hp-potion` | 320 | 3.60 |
| 깊은 정화제 | `w-calm-deep` | 140 | 2.35 |
| 깊은 각성제 | `w-wake-deep` | 110 | 2.35 |
| 영혼 정수 | `w-soul-elixir` | 700 | 2.40 |
| 작은 먹이 상자 | `w-snack-crate` | 90 | 2.40 |
| 큰 먹이 상자 | `w-feast-crate` | 380 | 3.60 |
| 고순도 윤활제 묶음 | `w-hg-soul` | 150 | 2.77 |
| 혼백 여과기 묶음 | `w-hg-shard` | 150 | 2.77 |
| 영압 결정 묶음 | `w-hg-essence` | 150 | 2.77 |
| 노력치 초기화권 (−1) | `w-ev-reset-1` | 50 | 2.40 |
| 노력치 초기화권 (−10) | `w-ev-reset-10` | 400 | 3.60 |
| 요일던전 입장권 | `w-ticket-daily` | 100 | 2.37 |
| 보스전 입장권 | `w-ticket-boss` | 300 | 2.37 |
| 토벌전 입장권 | `w-ticket-raid` | 500 | 2.37 |
| 수련권 | `w-training-ticket` | 90 | 2.40 |
| 제련석 5개 | `w-refine-5` | 300 | 3.60 |
| 제련석 10개 | `w-refine-10` | 550 | 3.60 |
| 생명의 서 | `w-ev-book-hp` | 1200 | 1.19 |
| 괴력의 서 | `w-ev-book-atk` | 1200 | 1.19 |
| 허섬의 서 | `w-ev-book-int` | 1200 | 1.19 |
| 강피의 서 | `w-ev-book-def` | 1200 | 1.19 |
| 영압의 서 | `w-ev-book-spr` | 1200 | 1.19 |
| 향전의 서 | `w-ev-book-aspd` | 1200 | 1.19 |
| 영자의 서 | `w-ev-book-bspd` | 1200 | 1.19 |
| 영웅 설계도 · armor:def | `w-bp-armor-def` | 500 | 0.24 |
| 영웅 설계도 · armor:spr | `w-bp-armor-spr` | 500 | 0.24 |
| 영웅 설계도 · armor:both | `w-bp-armor-both` | 500 | 0.24 |
| 영웅 설계도 · armor:hp | `w-bp-armor-hp` | 500 | 0.24 |
| 영웅 설계도 · armor:dodge | `w-bp-armor-dodge` | 500 | 0.24 |
| 영웅 설계도 · accessory:hp | `w-bp-acc-hp` | 500 | 0.24 |
| 영웅 설계도 · accessory:atk | `w-bp-acc-atk` | 500 | 0.24 |
| 영웅 설계도 · accessory:int | `w-bp-acc-int` | 500 | 0.24 |
| 영웅 설계도 · accessory:def | `w-bp-acc-def` | 500 | 0.24 |
| 영웅 설계도 · accessory:spr | `w-bp-acc-spr` | 500 | 0.24 |
| 영웅 설계도 · accessory:allStat | `w-bp-acc-allStat` | 500 | 0.24 |
| 영웅 설계도 · accessory:el:normal | `w-bp-acc-el-normal` | 500 | 0.24 |
| 영웅 설계도 · accessory:el:water | `w-bp-acc-el-water` | 500 | 0.24 |
| 영웅 설계도 · accessory:el:fire | `w-bp-acc-el-fire` | 500 | 0.24 |
| 영웅 설계도 · accessory:el:earth | `w-bp-acc-el-earth` | 500 | 0.24 |
| 영웅 설계도 · accessory:el:thunder | `w-bp-acc-el-thunder` | 500 | 0.24 |
| 영웅 설계도 · accessory:el:blood | `w-bp-acc-el-blood` | 500 | 0.24 |
| 영웅 설계도 · accessory:el:poison | `w-bp-acc-el-poison` | 500 | 0.24 |
| 영웅 설계도 · accessory:el:kyo | `w-bp-acc-el-kyo` | 500 | 0.24 |
| 영웅 설계도 · accessory:allElem | `w-bp-acc-allElem` | 500 | 0.24 |
| 영웅 설계도 · accessory:block | `w-bp-acc-block` | 500 | 0.24 |
| 영웅 설계도 · accessory:crit | `w-bp-acc-crit` | 500 | 0.24 |
| 봉인된 희귀 타일 | `w-rare-tile` | 260 | 3.60 |
| 길 잃은 동반자 | `w-pet-egg` | 600 | 1.80 |
| 떠돌이 장비 | `w-gear-rare` | 300 | 3.10 |
| 떠돌이 장비 | `w-gear-epic` | 700 | 4.70 |
| 각인석 레어 · aspd | `w-engrave-aspd-rare` | 400 | 1.18 |
| 각인석 레어 · bspd | `w-engrave-bspd-rare` | 400 | 1.18 |
| 각인석 레어 · atk | `w-engrave-atk-rare` | 400 | 1.18 |
| 각인석 레어 · int | `w-engrave-int-rare` | 400 | 1.18 |
| 각인석 레어 · element | `w-engrave-element-rare` | 400 | 1.18 |
| 각인석 레어 · blockShare | `w-engrave-blockShare-rare` | 400 | 1.18 |
| 각인석 영웅 · aspd | `w-engrave-aspd-epic` | 900 | 1.38 |
| 각인석 영웅 · bspd | `w-engrave-bspd-epic` | 900 | 1.38 |
| 각인석 영웅 · atk | `w-engrave-atk-epic` | 900 | 1.38 |
| 각인석 영웅 · int | `w-engrave-int-epic` | 900 | 1.38 |
| 각인석 영웅 · element | `w-engrave-element-epic` | 900 | 1.38 |
| 각인석 영웅 · blockShare | `w-engrave-blockShare-epic` | 900 | 1.38 |
| 각인석 전설 · aspd | `w-engrave-aspd-legend` | 1800 | 0.40 |
| 각인석 전설 · bspd | `w-engrave-bspd-legend` | 1800 | 0.40 |
| 각인석 전설 · atk | `w-engrave-atk-legend` | 1800 | 0.40 |
| 각인석 전설 · int | `w-engrave-int-legend` | 1800 | 0.40 |
| 각인석 전설 · element | `w-engrave-element-legend` | 1800 | 0.40 |
| 각인석 전설 · blockShare | `w-engrave-blockShare-legend` | 1800 | 0.40 |
| 전설 왕건 설계도 | `w-bp-lg-ouken` | 1500 | 0.10 |
| 전설 대장 하오리 설계도 | `w-bp-lg-captain-haori` | 1500 | 0.10 |
| 전설 영압차단 외투 설계도 | `w-bp-lg-reiatsu-cloak` | 1500 | 0.10 |
| 전설 에스파다 백의 설계도 | `w-bp-lg-espada-robe` | 1500 | 0.10 |
| 전설 반덴라이히 망토 설계도 | `w-bp-lg-vandenreich-cloak` | 1500 | 0.10 |
| 전설 은밀기동 각반 설계도 | `w-bp-lg-onmitsu-gaiters` | 1500 | 0.10 |
| 전설 향전의 발톱 설계도 | `w-bp-lg-sonido-claws` | 1500 | 0.10 |
| 전설 견성겸 설계도 | `w-bp-lg-kenseikan` | 1500 | 0.10 |
| 전설 은백풍화사 설계도 | `w-bp-lg-ginpaku` | 1500 | 0.10 |
| 전설 의혼환 설계도 | `w-bp-lg-gikongan` | 1500 | 0.10 |
| 전설 메달리온 설계도 | `w-bp-lg-medallion` | 1500 | 0.10 |
| 전설 사신대행증 설계도 | `w-bp-lg-substitute-badge` | 1500 | 0.10 |
| 전설 머리 방울 설계도 | `w-bp-lg-hair-bells` | 1500 | 0.10 |
| 전설 영왕의 신체 설계도 | `w-bp-lg-soul-king-body` | 1500 | 0.10 |
| 전설 침영약 설계도 | `w-bp-lg-chinei-yaku` | 1500 | 0.10 |

## 티어 4 품목별 %

| 품목 | id | 값 | % |
|---|---|---:|---:|
| 구급상자 | `w-med-cure` | 210 | 0.19 |
| 링거 | `w-med-iv` | 105 | 0.19 |
| 에너지 드링크 | `w-med-energy` | 105 | 0.19 |
| 정화제 | `w-calm` | 80 | 0.19 |
| 각성제 | `w-wake` | 60 | 0.19 |
| 반창고 | `w-heal-patch` | 20 | 0.19 |
| 붕대 | `w-battle-potion` | 50 | 0.19 |
| 회복약 | `w-heal-salve` | 110 | 0.19 |
| 치료제 | `w-hp-potion` | 320 | 2.40 |
| 깊은 정화제 | `w-calm-deep` | 140 | 1.20 |
| 깊은 각성제 | `w-wake-deep` | 110 | 1.20 |
| 영혼 정수 | `w-soul-elixir` | 700 | 3.60 |
| 작은 먹이 상자 | `w-snack-crate` | 90 | 1.20 |
| 큰 먹이 상자 | `w-feast-crate` | 380 | 3.60 |
| 고순도 윤활제 묶음 | `w-hg-soul` | 150 | 2.00 |
| 혼백 여과기 묶음 | `w-hg-shard` | 150 | 2.00 |
| 영압 결정 묶음 | `w-hg-essence` | 150 | 2.00 |
| 노력치 초기화권 (−1) | `w-ev-reset-1` | 50 | 1.20 |
| 노력치 초기화권 (−10) | `w-ev-reset-10` | 400 | 3.60 |
| 요일던전 입장권 | `w-ticket-daily` | 100 | 1.80 |
| 보스전 입장권 | `w-ticket-boss` | 300 | 1.80 |
| 토벌전 입장권 | `w-ticket-raid` | 500 | 1.80 |
| 수련권 | `w-training-ticket` | 90 | 1.80 |
| 제련석 5개 | `w-refine-5` | 300 | 2.40 |
| 제련석 10개 | `w-refine-10` | 550 | 4.80 |
| 생명의 서 | `w-ev-book-hp` | 1200 | 1.57 |
| 괴력의 서 | `w-ev-book-atk` | 1200 | 1.57 |
| 허섬의 서 | `w-ev-book-int` | 1200 | 1.57 |
| 강피의 서 | `w-ev-book-def` | 1200 | 1.57 |
| 영압의 서 | `w-ev-book-spr` | 1200 | 1.57 |
| 향전의 서 | `w-ev-book-aspd` | 1200 | 1.57 |
| 영자의 서 | `w-ev-book-bspd` | 1200 | 1.57 |
| 영웅 설계도 · armor:def | `w-bp-armor-def` | 500 | 0.48 |
| 영웅 설계도 · armor:spr | `w-bp-armor-spr` | 500 | 0.48 |
| 영웅 설계도 · armor:both | `w-bp-armor-both` | 500 | 0.48 |
| 영웅 설계도 · armor:hp | `w-bp-armor-hp` | 500 | 0.48 |
| 영웅 설계도 · armor:dodge | `w-bp-armor-dodge` | 500 | 0.48 |
| 영웅 설계도 · accessory:hp | `w-bp-acc-hp` | 500 | 0.48 |
| 영웅 설계도 · accessory:atk | `w-bp-acc-atk` | 500 | 0.48 |
| 영웅 설계도 · accessory:int | `w-bp-acc-int` | 500 | 0.48 |
| 영웅 설계도 · accessory:def | `w-bp-acc-def` | 500 | 0.48 |
| 영웅 설계도 · accessory:spr | `w-bp-acc-spr` | 500 | 0.48 |
| 영웅 설계도 · accessory:allStat | `w-bp-acc-allStat` | 500 | 0.48 |
| 영웅 설계도 · accessory:el:normal | `w-bp-acc-el-normal` | 500 | 0.48 |
| 영웅 설계도 · accessory:el:water | `w-bp-acc-el-water` | 500 | 0.48 |
| 영웅 설계도 · accessory:el:fire | `w-bp-acc-el-fire` | 500 | 0.48 |
| 영웅 설계도 · accessory:el:earth | `w-bp-acc-el-earth` | 500 | 0.48 |
| 영웅 설계도 · accessory:el:thunder | `w-bp-acc-el-thunder` | 500 | 0.48 |
| 영웅 설계도 · accessory:el:blood | `w-bp-acc-el-blood` | 500 | 0.48 |
| 영웅 설계도 · accessory:el:poison | `w-bp-acc-el-poison` | 500 | 0.48 |
| 영웅 설계도 · accessory:el:kyo | `w-bp-acc-el-kyo` | 500 | 0.48 |
| 영웅 설계도 · accessory:allElem | `w-bp-acc-allElem` | 500 | 0.48 |
| 영웅 설계도 · accessory:block | `w-bp-acc-block` | 500 | 0.48 |
| 영웅 설계도 · accessory:crit | `w-bp-acc-crit` | 500 | 0.48 |
| 봉인된 희귀 타일 | `w-rare-tile` | 260 | 2.40 |
| 길 잃은 동반자 | `w-pet-egg` | 600 | 3.60 |
| 떠돌이 장비 | `w-gear-rare` | 300 | 1.90 |
| 떠돌이 장비 | `w-gear-epic` | 700 | 6.00 |
| 각인석 레어 · aspd | `w-engrave-aspd-rare` | 400 | 0.20 |
| 각인석 레어 · bspd | `w-engrave-bspd-rare` | 400 | 0.20 |
| 각인석 레어 · atk | `w-engrave-atk-rare` | 400 | 0.20 |
| 각인석 레어 · int | `w-engrave-int-rare` | 400 | 0.20 |
| 각인석 레어 · element | `w-engrave-element-rare` | 400 | 0.20 |
| 각인석 레어 · blockShare | `w-engrave-blockShare-rare` | 400 | 0.20 |
| 각인석 영웅 · aspd | `w-engrave-aspd-epic` | 900 | 1.95 |
| 각인석 영웅 · bspd | `w-engrave-bspd-epic` | 900 | 1.95 |
| 각인석 영웅 · atk | `w-engrave-atk-epic` | 900 | 1.95 |
| 각인석 영웅 · int | `w-engrave-int-epic` | 900 | 1.95 |
| 각인석 영웅 · element | `w-engrave-element-epic` | 900 | 1.95 |
| 각인석 영웅 · blockShare | `w-engrave-blockShare-epic` | 900 | 1.95 |
| 각인석 전설 · aspd | `w-engrave-aspd-legend` | 1800 | 1.20 |
| 각인석 전설 · bspd | `w-engrave-bspd-legend` | 1800 | 1.20 |
| 각인석 전설 · atk | `w-engrave-atk-legend` | 1800 | 1.20 |
| 각인석 전설 · int | `w-engrave-int-legend` | 1800 | 1.20 |
| 각인석 전설 · element | `w-engrave-element-legend` | 1800 | 1.20 |
| 각인석 전설 · blockShare | `w-engrave-blockShare-legend` | 1800 | 1.20 |
| 전설 왕건 설계도 | `w-bp-lg-ouken` | 1500 | 0.30 |
| 전설 대장 하오리 설계도 | `w-bp-lg-captain-haori` | 1500 | 0.30 |
| 전설 영압차단 외투 설계도 | `w-bp-lg-reiatsu-cloak` | 1500 | 0.30 |
| 전설 에스파다 백의 설계도 | `w-bp-lg-espada-robe` | 1500 | 0.30 |
| 전설 반덴라이히 망토 설계도 | `w-bp-lg-vandenreich-cloak` | 1500 | 0.30 |
| 전설 은밀기동 각반 설계도 | `w-bp-lg-onmitsu-gaiters` | 1500 | 0.30 |
| 전설 향전의 발톱 설계도 | `w-bp-lg-sonido-claws` | 1500 | 0.30 |
| 전설 견성겸 설계도 | `w-bp-lg-kenseikan` | 1500 | 0.30 |
| 전설 은백풍화사 설계도 | `w-bp-lg-ginpaku` | 1500 | 0.30 |
| 전설 의혼환 설계도 | `w-bp-lg-gikongan` | 1500 | 0.30 |
| 전설 메달리온 설계도 | `w-bp-lg-medallion` | 1500 | 0.30 |
| 전설 사신대행증 설계도 | `w-bp-lg-substitute-badge` | 1500 | 0.30 |
| 전설 머리 방울 설계도 | `w-bp-lg-hair-bells` | 1500 | 0.30 |
| 전설 영왕의 신체 설계도 | `w-bp-lg-soul-king-body` | 1500 | 0.30 |
| 전설 침영약 설계도 | `w-bp-lg-chinei-yaku` | 1500 | 0.30 |

## 대장장이

- 영웅 설계도 제작: 설계도 1장 + 재료 종류마다 3개 + 골드 500 → 그 영웅 장비 1개(옵션 종류 = 설계도, 값만 굴림, ★ = 지금 단계 권장). 재료: 방어구 물방 = 두꺼운 가죽·강철 · 마방 = 유연한 가죽·흑요석 · 양방 = 질긴 가죽·유연한 금속 · 체력 = 두꺼운 가죽·질긴 가죽 · 회피 = 가벼운 가죽·가벼운 금속 · 장신구 = 가면 조각·반짝이는 보석.
- 전설 제작: 그 전설 설계도 1장 + 기존 재료(종류마다 5)·골드 1000.
- 설계도 교환: 전설 설계도 3장 → 무작위 전설 설계도 1장(첫 번째로 넣은 설계도는 결과에서 제외).
