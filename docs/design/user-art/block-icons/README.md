# 블록 아이콘 — 사용자가 확정한 그림 모음

**규칙 (사용자 2026-11-19 "여기선 무조건 픽셀 fx기반으로 뽑아" · "이미 니가 짠 블록 위에 덧그리지 말고, 아예 처음부터 픽셀fx써서 다시그려")**: 블록 아이콘은 pixelfx 에 있는 이펙트·그림을 그대로 불러 48×48 칸에 놓은 이펙트(`scripts/pixelfx/custom/custom/icon-*.js`)의 한 프레임이다. 모양을 직접 짜서 그리고 그 위에 pixelfx 효과만 얹는 것은 안 된다. `vendor/pixelfx` 에서 `node tools/render.mjs custom/icon-<이름> --bg none --sheet` 로 뽑는다. 애니메이션은 만들지 않는다(정지 그림 한 장).

사용자 2026-11-19 "내가 픽스하는것들 한군데 모아뒀다가 달라그러면 줘" — 확정된 블록 안 이펙트 도트를 여기에 모은다(1배 PNG, 투명 배경). 게임에 넣는 것은 사용자가 넣으라고 할 때만(2026-12-30 "아니 블록 이미지 왜 안넣어" → C.998 에서 그려 둔 그림 전부 연결).

**게임 반영 (C.658, 2026-12-05 사용자 "블록 테두리랑 임티 게임에 적용 안됐던데?? 일단 적용하고 아직 그림 없는건 비워놔도 돼")**: 아래 표의 확정 그림 6장과 `block-frame-fill` 사각형을 게임에 넣었다(기획서 7-6 v6.385). 배치 값 = 도구 db 최신 저장분(2026-11-19 05:33 KST)을 `src/data/blockArt.json` 에 옮김 → `node scripts/block-icons/bake.cjs` 가 `public/art/block-<키>.webp`(C.998부터 124×124 무손실, 둥근 사각형 밖 잘라 냄)와 모양 마스크 `src/ui/bha/block-tile-masks.css` 를 굽는다. 그림 키 = 종족 설정 `families[].blockArt`(기본 블록) · `releases.json` 의 `blockArt`(니에블라 = 호로 물 특수 4단계 해방 블록). 후보(`candidates/`)는 넣지 않았다. **새 그림을 확정하면** 파일을 여기 두고 → 도구 db 값을 `blockArt.json` place 에 적고 → 굽기 → 종족 설정에 키를 단다.

| 파일 | 크기 | 쓰임 | 확정 | 만든 법 |
|---|---|---|---|---|
| `hollow-jo-basic.png` | 48×48 | 호로 '조' 기본 블록 이펙트 (발톱 세 줄 상처) | 2026-11-19 04:1x "1번가고 십자가 빼" | pixelfx `custom/icon-claw`(`scripts/pixelfx/custom/custom/icon-claw.js`) 프레임 6, 색 손질 없음 |
| `block-frame-fill.png` · `block-frame-line.png` | 62×62 | 블록 기본 사각형 (모서리 반지름 20, 테 3줄 = 흰 두 줄 + 음영 한 줄, 장식 없음). fill = 안을 (55,47,56) 으로 채움, line = 테만 | 2026-11-19 04:1x "b안으로 하는데 세모장식은 빼" — 채움/테만 중 어느 쪽인지는 아직 안 정함 | 코드로 그림 |
| `hollow-gyo-basic.png` | 48×48 | 호로 '교' 기본 블록 — 이빨 위아래 | 2026-11-19 05:1x "호로 이빨=교" | pixelfx `custom/icon-fangs`(= `custom/bite` 좁은 배치) 프레임 6 |
| `hollow-tan-basic.png` | 48×48 | 호로 '탄' 기본 블록 — 검정 빔 + 초록 테두리 세로, 한 점에서 시작하는 사선 한 줄 (사용자 말은 "호로 혼? 뭐 그거 하나 남은거" = 조·교 말고 남은 계열 '탄') | 2026-11-19 05:1x "딱좋다 … 그거로 넣어" | pixelfx `custom/icon-cero`(= `custom/cero` 일반 세로, 45°) 프레임 7 |
| `shinigami-gwi-basic.png` | 48×48 | 사신 '귀' 기본 블록 — 하늘색 에너지볼(번개무늬 없음, 사선) | 2026-11-19 04:4x "번개무늬 지우고 하늘색 디자인을, 사신 귀로 넣어" | pixelfx `custom/icon-orb`(= `projectiles/plasma-shot` 에서 번개무늬를 뺀 `custom/_plasma-plain`, 45°) 프레임 2 |
| `shinigami-cham-basic.png` | 48×48 | 사신 '참' 기본 블록 — 날에 베인 자국 한 줄(얇게) | 2026-11-19 05:1x "날에 베인 자국 … 그걸 사신 참으로 넣어" | pixelfx `custom/icon-cut`(= `melee/claw-swipe` 의 상처 한 줄, 두께 5.5) 프레임 5 |
| `niebla.png` | 48×48 | **니에블라** 아이콘 — 안개 낀 밤 연못(칸을 꽉 채운 풍경 그림). 게임 데이터에는 `src/data/evolution/releases.json` 에 '니에블라'가 있다 | 2026-11-19 05:2x "얘 니에블라 아이콘임" | pixelfx `custom/icon-pond` 프레임 21 |
| `shinigami-fire-physical-release.png` | 48×48 | **사신 불+물리** 해방 블록 — 불기둥(언령 '흔적을 남겨라', 봉화 기술). 게임 키 = `releases.json` t4:fire:physical shinigami `blockArt` | 2026-12-10 "사신 불+물리, 사신 불+특수만 적용해" (불꽃 후보 5종 중 2번 불기둥) | pixelfx `custom/icon-fire-pillar`(= `fire/flame-pillar` 을 48칸에, `scripts/pixelfx/custom/custom/icon-fire-pillar.js`) |
| `shinigami-fire-special-release.png` | 48×48 | **사신 불+특수** 해방 블록 — 날아가는 불덩이(언령 '해를 떨어뜨려라', 일반 공격 한 방). 게임 키 = `releases.json` t4:fire:special shinigami `blockArt` | 2026-12-10 같은 말 (후보 3번 불덩이) | pixelfx `custom/icon-fire-breath`(= `fire/fire-breath` 를 48칸에) |
| `hollow-fire-physical-release.png` | 48×48 | **호로 불+물리** 해방 블록 — 여우불(큰 불꽃 1 + 작은 2). 게임 키 = `releases.json` t4:fire:physical hollow `blockArt`. 그림 브랜치에서 이 진화체용 '확정'이던 `soro.png` 는 **2026-12-10 foxfire-b 로 바뀜** | 2026-12-10 "2,3,4번 이미지 각각 호로 불+물리, 사신 불+혼합, 호로 불+혼합으로 넣어" (후보 foxfire-b) | pixelfx `custom/icon-foxfire`(`scripts/pixelfx/custom/custom/icon-foxfire.js`) |
| `shinigami-fire-mixed-release.png` | 48×48 | **사신 불+혼합** 해방 블록 — 불 고리(화륜). 게임 키 = t4:fire:mixed shinigami `blockArt` | 2026-12-10 같은 말 (후보 firewheel) | pixelfx `custom/icon-firewheel` |
| `hollow-fire-mixed-release.png` | 48×48 | **호로 불+혼합** 해방 블록 — 잉걸불 더미. 게임 키 = t4:fire:mixed hollow `blockArt` | 2026-12-10 같은 말 (후보 embers) | pixelfx `custom/icon-embers` |
| `thunder-icon-1-bolt.png` | 48×48 | **뇌 속성 아이콘 후보 ①** — 굵은 번개 한 줄기(금빛). 어디에 쓸지(속성 표시 등)는 아직 안 정함 | 2026-12-17 "일단 뇌1, 5, 뇌탄, 귀, 교, 화륜베기, 화명송곳니 픽스하고 처음부터 다시그려" | pixelfx `custom/icon-th-el-bolt` 프레임 3 (공용 `_th.js`, 색 = PAL.volt) |
| `thunder-icon-5-strike.png` | 48×48 | **뇌 속성 아이콘 후보 ⑤ 낙뢰** — 밤하늘(pixelfx backdrop sky)·돌바닥(backdrop ground)에 내리꽂히는 갈래 번개 + 그을음. 일러스트(칸 꽉 채움). 쓰임 아직 안 정함 | 2026-12-17 "일단 뇌1, 5, 뇌탄, 귀, 교, 화륜베기, 화명송곳니 픽스하고 처음부터 다시그려" | pixelfx `custom/icon-th-el-strike` 프레임 1 (공용 `_th.js`, 색 = PAL.volt) |
| `hollow-thunder-tan.png` | 48×48 | **호로 뇌 탄** 기본 블록(`t-thunder-c`) — 꼬리 끄는 번개 탄 | 2026-12-17 "일단 뇌1, 5, 뇌탄, 귀, 교, 화륜베기, 화명송곳니 픽스하고 처음부터 다시그려" | pixelfx `custom/icon-th-s-tan` 프레임 2 (공용 `_th.js`, 색 = PAL.volt) |
| `shinigami-thunder-gwi.png` | 48×48 | **사신 뇌 귀** 기본 블록(`t-thunder-c`) — 귀도 진 위로 솟는 번개 | 2026-12-17 "일단 뇌1, 5, 뇌탄, 귀, 교, 화륜베기, 화명송곳니 픽스하고 처음부터 다시그려" | pixelfx `custom/icon-th-s-gwi` 프레임 2 (공용 `_th.js`, 색 = PAL.volt) |
| `hollow-thunder-gyo.png` | 48×48 | **호로 뇌 교** 기본 블록(`t-thunder-b`) — 위아래 번개 송곳니 | 2026-12-17 "일단 뇌1, 5, 뇌탄, 귀, 교, 화륜베기, 화명송곳니 픽스하고 처음부터 다시그려" | pixelfx `custom/icon-th-s-gyo` 프레임 4 (공용 `_th.js`, 색 = PAL.volt) |
| `shinigami-fire-thunder-hwaryun.png` | 48×48 | **뇌화윤무** — 사신 불+뇌 합성 진화(`h4:fusion:fire+thunder`) 고유 블록. 붉게 물든 밤하늘(backdrop sky) + 불 바퀴(`custom/icon-firewheel`) + 번개 베기. 일러스트 | 2026-12-17 "일단 뇌1, 5, 뇌탄, 귀, 교, 화륜베기, 화명송곳니 픽스하고 처음부터 다시그려" | pixelfx `custom/icon-th-s-hwaryun` 프레임 3 (공용 `_th.js`, 색 = PAL.volt) |
| `hollow-fire-thunder-hwamyeong.png` | 48×48 | **도블레 센테야** — 호로 불+뇌 합성 진화(`h4:fusion:fire+thunder`) 고유 블록. 불 송곳니 둘을 감는 금빛 번개 + 아래 불꽃 | 2026-12-17 "일단 뇌1, 5, 뇌탄, 귀, 교, 화륜베기, 화명송곳니 픽스하고 처음부터 다시그려" | pixelfx `custom/icon-th-s-hwamyeong` 프레임 2 (공용 `_th.js`, 색 = PAL.volt) |
| `thunder-icon-2-zap.png` | 48×48 | **뇌 속성 아이콘 후보 ② 전류 매듭** — 날아든 전류가 한 점에서 터지며 고사리 무늬로 번짐 | 2026-12-22 "좋다. 일단 다 픽스" | pixelfx `custom/icon-th-el-zap` = `lightning/zap-hit` 프레임 2 (색 = PAL.volt) |
| `thunder-icon-3-cloud.png` | 48×48 | **뇌 속성 아이콘 후보 ③ 먹구름 벼락** — 비 뿌리는 먹구름에서 떨어지는 벼락. 일러스트 | 2026-12-22 "좋다. 일단 다 픽스" | pixelfx `custom/icon-th-el-cloud` = `lightning/storm-cloud`(+ backdrop sky) 프레임 18 (색 = PAL.volt) |
| `thunder-icon-4-burst.png` | 48×48 | **뇌 속성 아이콘 후보 ④ 플라스마 폭발** — 번개 갈래가 튀는 빛 폭발 | 2026-12-22 "좋다. 일단 다 픽스" | pixelfx `custom/icon-th-el-burst` = `explosions/plasma-explosion` 프레임 1 (색 = PAL.volt) |
| `hollow-thunder-jo.png` | 48×48 | **호로 뇌 조** 기본 블록(`t-thunder-a`) — 발톱 세 줄 + 잔전류 | 2026-12-22 "좋다. 일단 다 픽스" | pixelfx `custom/icon-th-s-jo` = `melee/claw-swipe` 프레임 1 (색 = PAL.volt) |
| `shinigami-thunder-cham.png` | 48×48 | **사신 뇌 참** 기본 블록(`t-thunder-a`) — 금빛 베기 | 2026-12-22 "좋다. 일단 다 픽스" | pixelfx `custom/icon-th-s-cham` = `melee/sword-slash`(radius 24) 프레임 1 (색 = PAL.volt) |
| `shinigami-thunder-gwon.png` | 48×48 | **사신 뇌 권** 기본 블록(`t-thunder-b`) — 주먹 충격 + 전류 | 2026-12-22 "좋다. 일단 다 픽스" | pixelfx `custom/icon-th-s-gwon` = `custom/punch` + `lightning/zap-hit` 프레임 2 (색 = PAL.volt) |
| `hollow-thunder-physical-jeongwang.png` | 48×48 | **알레테오** — 호로 뇌 물공 블록(physBlocks thunder) — X 베기 + 번쩍임 | 2026-12-22 "좋다. 일단 다 픽스" | pixelfx `custom/icon-th-s-jeongwang-bal` = `melee/double-slash` + `zap-hit` 프레임 2 (색 = PAL.volt) |
| `shinigami-thunder-physical-jeongwang.png` | 48×48 | **쌍영뇌격** — 사신 뇌 물공 블록 — 달밤 구름 + 한 줄 섬광. 일러스트 | 2026-12-22 "좋다. 일단 다 픽스" | pixelfx `custom/icon-th-s-jeongwang-il` = `weather/clouds` + `laser-bolt` 프레임 2 (색 = PAL.volt) |
| `hollow-thunder-special-pokpung.png` | 48×48 | **오호 데 토르멘타** — 호로 `t4:thunder:special` 고유 블록 — 보랏빛 하늘의 금빛 소용돌이. 일러스트 | 2026-12-22 "좋다. 일단 다 픽스" | pixelfx `custom/icon-th-s-pokpung` = `ice/blizzard-vortex`(금빛) 프레임 6 (색 = PAL.volt) |
| `shinigami-thunder-special-unroe.png` | 48×48 | **연환낙뢰** — 사신 `t4:thunder:special` 고유 블록 — 먹구름 벼락 + 강철빛 베기. 일러스트 | 2026-12-22 "좋다. 일단 다 픽스" | pixelfx `custom/icon-th-s-unroe` = `lightning/storm-cloud` + `sword-slash` 프레임 18 (색 = PAL.volt) |
| `hollow-thunder-mixed-jilju.png` | 48×48 | **라요 벨로스** — 호로 `t4:thunder:mixed` 고유 블록 — 송곳니가 돌진 줄기를 물어 닫음 | 2026-12-22 "좋다. 일단 다 픽스" | pixelfx `custom/icon-th-s-jilju` = `custom/bite` + `laser-bolt` 프레임 6 (색 = PAL.volt) |
| `shinigami-thunder-mixed-bijeon.png` | 48×48 | **비전무영** — 사신 `t4:thunder:mixed` 고유 블록 — 45° 금빛 줄기 + 잔전류 | 2026-12-22 "좋다. 일단 다 픽스" | pixelfx `custom/icon-th-s-bijeon` = `projectiles/laser-bolt` 프레임 2 (색 = PAL.volt) |
| `poison-icon-3-fog.png` | 48×48 | **독 속성 아이콘 후보 ③ 독안개 A** — 퍼졌다 흩어지는 흐릿하고 불규칙한 독 안개(이펙트, 투명 바탕). 쓰임 아직 안 정함 | 2026-12-22 "독안개 둘 다 저장" | pixelfx `custom/icon-poison-el-fog-c`(explosions/smoke-bomb) 프레임 24 (공용 `_po.js`, 색 = PAL.poison) |
| `poison-icon-3-fog-b.png` | 48×48 | **독 속성 아이콘 후보 ③ 독안개 B** — 녹빛 밤하늘에 여러 겹 독안개가 흘러가고 바닥에 독기가 깔림. 일러스트(칸 꽉 채움). 쓰임 아직 안 정함 | 2026-12-22 "독안개 둘 다 저장" | pixelfx `custom/icon-poison-el-fog-b`(backdrop sky + weather/fog + nature/poison-cloud) 프레임 9 (공용 `_po.js`, 색 = PAL.poison) |

**이름으로 기억한다 (사용자 2026-11-19 "이런식으로 이름으로 기억해놨다가 게임에 넣어")**: 사용자가 그림에 게임 이름(니에블라 등)을 붙여 주면 파일 이름·이 표에 그 이름을 적어 두고, 게임에 넣으라고 할 때 그 이름의 기술·블록에 연결한다. 자세한 그림을 주문받을 때 필요한 정보는 `REQUEST-GUIDE.md`.

**그림은 테두리 뒤로, 블록 밖은 안 보이게 (사용자 2026-11-19 "그 그림을 블록 테두리 뒤로 넣고, 테두리 벗어나는건 안보이게 투명화처리나 지움 처리")**: 블록 한 칸은 바탕(둥근 사각형) → 아이콘 → 테두리 3줄 순서로 겹친다. 아이콘은 둥근 사각형 모양으로 잘라 내어 모서리 밖으로 나가지 않는다. 배치 도구도, 게임에 넣을 때도 이 순서다.

## 아이콘 배치 도구

62×62 블록 사각형 안에서 아이콘 크기·자리를 맞추는 도구(사용자 2026-11-19 "아이콘 사이즈랑 위치 조정할 수 있는 아이콘 배치 툴을 만들어"): https://claude.ai/artifact/H6gv6opJ5fjwwDzP1DEHvT — 원본 `tool/index.html` + `tool/build.py`(2026-12-22 사용자 "아이콘 툴 … 저장시켜서 내가 넣고싶은거에 넣을 수 있게해": 그린 아이콘 전부(확정 + `docs/design/icon-draft/*` 시안)를 그림판에 싣고, 게임 블록 목록(기본·물공·진화체·히든·합성·해방·속성 표시)에서 블록을 골라 그림을 넣는다. 그림이 늘면 `python3 tool/build.py` → `icons.js`·`blocks.js`·`files.txt` 를 같은 주소로 다시 올린다(publish_files)). 블록별로 넣은 그림 = db `placements/current` 의 `assign`(블록 key → {1,2,3: 그림 id}, key = `trait:<특성 id>:<종족>` · `phys:<속성>:<종족>` · `form:<진화체 id>:<종족>` · `release:<진화체 id>:<종족>` · `element:<속성>`, 시안 그림 id = `<폴더>:<id>`). 사용자가 [저장]을 누르면 값이 도구의 db `placements/current` 에 남는다(Claude 가 ArtifactData 로 읽는다). 크기·자리·회전은 **그림마다 따로**(사용자 "그림별로 위치정보가 다 달라야지"), 처음 값은 그림의 칠해진 부분이 가운데 오도록 잡는다. 블록 1개·체인2·체인3 탭마다 아이콘과 값을 따로 두고(사용자 "체인별로 내부 그림 바꾸는 경우가 생김"), 속성 색을 골라 테·체인 판 색을 본다.

## 후보 (아직 확정 아님)

`candidates/frame62r20-*.png` — 블록 기본 사각형 62×62, 모서리 반지름 20, 테 3줄. d1 = 이중선(흰 줄·빈 줄·음영 줄), d2 = 입체 테(흰 두 줄 + 음영 한 줄, 네 변 가운데 작은 세모). fill = 안을 (55,47,56) 으로 채움, line = 테만.

`candidates/chain2-plate.png`(134×68, 금색) · `chain3-plate.png`(200×68, 주황) — 체인으로 이어진 블록 2·3개 뒤에 까는 한 덩어리 판(사용자 2026-11-19 "블록끼리 연결되는 식으로"). 블록 간격 4px·판이 블록보다 3px 넓다는 가정으로 그림(간격은 미정). `chain-row-1x.png` = 1개·체인2·체인3 을 나란히 놓은 모습.

`candidates/basic/*.png` — 아직 확정 아닌 아이콘 후보 48×48: fist = `fire/fireball` 불덩이 머리에 쥔 주먹 스프라이트(`custom/icon-fist`, 프레임 10 — 사용자 참고 그림: 불꽃 꼬리를 끄는 주먹). · mist-a / mist-b / mist-c = 물안개(`custom/icon-mist` = `weather/fog` 의 안개 둑·안개 줄을 48칸으로, 프레임 8 / 15 / 2 — 사용자 "가운데에 옅은 물안개 덩어리가 낮게 깔려 있고, 안개 띠 두세 줄이 가로로 겹쳐 흘러갑니다. 안개 속에 작은 물방울 몇 개"). · soro = **소로**(2026-12-10 호로 불+물리 해방 블록은 foxfire-b 로 바뀜 — 확정 표 `hollow-fire-physical-release.png` · 사용자 주문서: 도깨비불 다섯 개가 아래가 트인 반원, 가운데 하나가 가장 큼, 꼬리는 왼쪽 아래 — `custom/icon-soro` = `fire/_lib flameBlade` + `fire/candle` 의 잔잔한 불꽃 겹, 프레임 4). 일본도 후보는 뺐다(사용자 "일본도 말고 날에 베인 자국"). **확정 안 된 그림은 배치 도구에 넣지 않는다**(사용자 "확정 안난거 니맘대로 툴에 넣지마").

`candidates/elements/*.png` — 속성 색별 블록 사각형 `frame-<속성>.png`(62×62)과 체인 판 `chain2-`·`chain3-<속성>.png`(사용자 "속성에 맞는 색깔별 블록도 만들어봐"). 색 = 지금 게임의 속성 색(`--bha-attr-*`), 허는 임시 보라. 그리는 코드 `scripts/block-icons/frames.py`.

## 사용자가 정한 방향 (2026-11-19 — C.658 에서 게임·기획서 7-6 v6.385 에 반영)

- 블록 색은 속성마다 다르게 하고, **체인 판 색 = 그 블록의 속성 색**(체인 수와 상관없이). 지금 후보의 금색(체인2)·주황(체인3) 구분은 쓰지 않는다. 속성별 색 값 = 지금 게임 속성 토큰 `--bha-attr-*` 그대로(C.658, 마스터 지시 2026-12-05).
- 블록 안의 계열 글자(교·탄 등 이름)는 뺀다.

## 확정 배치 값

`placements.json` — 배치 도구 [저장] 값(db `placements/current`)을 옮겨 적은 것. **2026-11-19 05:33 KST 저장분(db 최신, C.658 에서 다시 읽음)**: 호로 조 48px x+3 y+2 · 호로 교 48px x0 y+1 · 호로 탄 62px x+14 y−4 회전 20° · 사신 참 49px x0 y+2 · 사신 귀 62px x−5 y+5 · 니에블라 62px x−1 y+3. 사신 불+물리 62px x0 y0 · 사신 불+특수 58px x0 y+4 = C.812 처음 값 · 호로 불+물리 58px x−1 y+2 · 사신 불+혼합 54px x0 y−2 · 호로 불+혼합 52px x−1 y+1 = C.813 처음 값(칠해진 부분이 가운데, provisional — 배치 도구로 맞추면 바꿈). (05:11 저장분 = 조·교·귀 48px 만 있던 옛 값.) 게임 쪽 기준은 `src/data/blockArt.json`.

## 게임 배정표 (C.998, 2026-12-30 — 데이터 `src/data/blockArtMap.json`, 배치 `src/data/blockArt.json`)

**C.1014 바뀜 (사용자 2026-12-31 "일반 속성들의 … 블록 이미지 그냥 기본 이미지에 배경 색만 바꾼거로 해. 아이콘 새로 찍은거 쓰기 아까우니까. 지금 거기에 들어간 아이콘들 중에 진화체 아이콘에 더 어울릴만한거 있으면 집어넣어서 수정")**: 물·불·흙·뇌 속성 블록 12종(t-*-a/b/c)은 배정표에서 빼서 **계열 기본 그림 + 속성 색 바탕**으로 나온다(아래 표의 그 줄들은 옛 배정). 사신 권 기본 그림 = `shinigami-earth-gwon`(주먹 충격 고리, 임시). 빠진 그림 중 진화체에 붙인 것(임시): 호로 각성 프리메라 루스(曙光 첫 빛) = `fire-art-sun`(옛 `hidden-aw-h-bite`) · 호로 물 물공 살토 데 아구아(폭포) = `water-gwi`(옛 `water-mulgyeol-ga`) · 호로 불 물공 푸에고 파투오(도깨비불) = `fire-art-skull`(옛 `hollow-fire-physical-janbul`). 안 쓰게 된 23장의 배치 값은 `src/data/blockArt.json` `spare` 에 보관(구운 webp 도 그대로).

고르는 순서 = 진화체 고유 → 물공 → 블록 → 계열 기본(종족 설정) → 글자. 배정은 모두 바꿀 수 있는 임시값이고, 마지막 칸 "임시" = 이름이 다른 그림을 어울리는 대로 붙인 것. 원본 = `docs/design/icon-draft/`(만든 법은 각 HOW.md), 구운 그림 = `public/art/block-<키>.webp`.

| 종류 | 키 | 호로 | 사신 | |
|---|---|---|---|---|
| 진화체 고유 | `t4:normal:special` | `hollow-tan-basic` | `shinigami-gwi-basic` | |
| 진화체 고유 | `t4:normal:mixed` | `hollow-gyo-basic` | `shinigami-cham-basic` | |
| 진화체 고유 | `t4:water:special` | `water-angae` | `water-jangma` | |
| 진화체 고유 | `t4:water:mixed` | `water-changkkochi` | `water-baekrang` | |
| 진화체 고유 | `t4:fire:special` | `hollow-fire-special-ggoineun` | `shinigami-fire-special-seokyang` | |
| 진화체 고유 | `t4:fire:mixed` | `hollow-fire-mixed-sutbul` | `shinigami-fire-mixed-bulkal` | |
| 진화체 고유 | `t4:earth:special` | `hollow-earth-seongbyeok` | `shinigami-earth-jangbyeok` | |
| 진화체 고유 | `t4:earth:mixed` | `hollow-earth-deungkkeopjil` | `shinigami-earth-taesan` | |
| 진화체 고유 | `t4:thunder:special` | `hollow-thunder-special-pokpung` | `shinigami-thunder-special-unroe` | |
| 진화체 고유 | `t4:thunder:mixed` | `hollow-thunder-mixed-jilju` | `shinigami-thunder-mixed-bijeon` | |
| 진화체 고유 | `t4:poison:special` | `hollow-poison-maengdok` | `shinigami-poison-chilbo` | |
| 진화체 고유 | `h4:fusion:water+earth` | `hollow-water-earth-neup` | `shinigami-water-earth-jinheuk` | |
| 진화체 고유 | `h4:fusion:fire+thunder` | `hollow-fire-thunder-hwamyeong` | `shinigami-fire-thunder-hwaryun` | |
| 진화체 고유 | `h4:fail` | `hidden-fail-h-jichin` | `hidden-fail-s-heotson` | |
| 진화체 고유 | `h4:awakened` | `hidden-aw-h-bite` | `hidden-aw-s-cham` | |
| 진화체 고유 | `h4:frenzy` | `hidden-fr-h-claw` | `hidden-fr-s-fist` | |
| 진화체 고유 | `h4:restraint` | `hidden-re-h-moonshot` | `hidden-re-s-petal` | |
| 진화체 고유 | `h4:stable` | `hidden-st-h-shot` | `hidden-st-s-ilseom` | |
| 진화체 고유 | `h4:hunter` | `hidden-hunter-h-sanyang` | `hidden-hunter-s-pyosik` | |
| 물공 | `fire` | `hollow-fire-physical-janbul` | `shinigami-fire-physical-janbul` | |
| 물공 | `water` | `water-mulgyeol-ga` | `water-mulgyeol-be` | |
| 물공 | `earth` | `hollow-earth-bawi` | `shinigami-earth-amban` | |
| 물공 | `thunder` | `hollow-thunder-physical-jeongwang` | `shinigami-thunder-physical-jeongwang` | |
| 물공 | `blood` | `hollow-blood-pitwigi` | `shinigami-blood-hyeolcham` | |
| 블록 | `t-water-a` | `water-jo` | `water-cham` | |
| 블록 | `t-water-b` | `water-gyo` | `water-gwon` | |
| 블록 | `t-water-c` | `water-tan` | `water-gwi` | |
| 블록 | `t-earth-a` | `hollow-earth-jo` | `shinigami-earth-cham` | |
| 블록 | `t-earth-b` | `hollow-earth-gyo` | `shinigami-earth-gwon` | |
| 블록 | `t-earth-c` | `hollow-earth-tan` | `shinigami-earth-gwi` | |
| 블록 | `t-thunder-a` | `hollow-thunder-jo` | `shinigami-thunder-cham` | |
| 블록 | `t-thunder-b` | `hollow-thunder-gyo` | `shinigami-thunder-gwon` | |
| 블록 | `t-thunder-c` | `hollow-thunder-tan` | `shinigami-thunder-gwi` | |
| 블록 | `t-fire-a` | `fire-art-blackflame` | `fire-icon-2-tornado` | 임시 |
| 블록 | `t-fire-b` | `fire-art-skull` | `fire-icon-3-blast` | 임시 |
| 블록 | `t-fire-c` | `fire-icon-4-meteor` | `fire-art-sun` | 임시 |
| 블록 | `t-blood` | `hollow-blood-vessel` | `blood-hyeol` | |
| 블록 | `t-poison` | `poison-block` | `poison-block` | |
| 블록 | `t-kyo` | `hidden-void-h-jeongmak` | `hidden-void-s-jeokhwa` | |
| 블록 | `t-prism` | `hidden-complete-h-4el` | `hidden-complete-s-4el` | |
| 블록 | `boss-forest-lord` | `thunder-icon-3-cloud` | `thunder-icon-3-cloud` | 임시 |
| 블록 | `boss-canyon-king` | `fire-art-butterfly` | `fire-art-butterfly` | 임시 |
| 블록 | `boss-sand-maw` | `earth-icon-1-spike` | `earth-icon-1-spike` | 임시 |

해방 (`src/data/evolution/releases.json` `blockArt`):

- forms t4:water:special hollow 니에블라: `niebla`
- forms t4:fire:physical hollow 소로: `hollow-fire-physical-release`
- forms t4:fire:physical shinigami 봉수대: `shinigami-fire-physical-release`
- forms t4:fire:special shinigami 석양홍: `shinigami-fire-special-release`
- forms t4:fire:mixed hollow 브라사: `hollow-fire-mixed-release`
- forms t4:fire:mixed shinigami 천일야장도: `shinigami-fire-mixed-release`
- forms t4:poison:special shinigami 칠보단혼사: `shinigami-poison-danhon`
- forms h4:complete hollow 아르코이리스: `hidden-complete-h-arco`
- forms h4:complete shinigami 만화경: `hidden-complete-s-mangyeong`
- forms h4:fail hollow 아라포: `hidden-fail-h-arapo`
- forms h4:fail shinigami 둔도: `hidden-fail-s-dundo`
- forms h4:awakened hollow 아르바: `hidden-aw-h-alba`
- forms h4:awakened shinigami 환혼: `hidden-aw-s-hwanhon`
- forms h4:frenzy hollow 프레네시: `hidden-fr-h-frenesi`
- forms h4:frenzy shinigami 흑귀: `hidden-fr-s-heukgwi`
- forms h4:restraint hollow 아유노: `hidden-re-h-ayuno`
- forms h4:restraint shinigami 한매: `hidden-re-s-hanmae`
- forms h4:stable hollow 칼마: `hidden-st-h-calma`
- forms h4:stable shinigami 정심: `hidden-st-s-jeongsim`
- forms h4:hunter hollow 카사도르: `hidden-hunter-h-casador`
- forms h4:hunter shinigami 추성: `hidden-hunter-s-chuseong`
- forms h4:void hollow 나다: `hidden-void-h-nada`
- forms h4:void shinigami 공화: `hidden-void-s-gonghwa`
