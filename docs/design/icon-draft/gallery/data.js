window.ICONS=[
{
"file": "hollow-jo-basic.png",
"src": "icons/hollow-jo-basic.png",
"group": "basic",
"use": "호로 '조' 기본 블록 이펙트 (발톱 세 줄 상처)",
"date": "2026-11-19",
"quote": "1번가고 십자가 빼",
"how": "pixelfx custom/icon-claw(scripts/pixelfx/custom/custom/icon-claw.js) 프레임 6, 색 손질 없음"
},
{
"file": "block-frame-fill.png",
"src": "icons/block-frame-fill.png",
"group": "frame",
"use": "블록 기본 사각형 (모서리 반지름 20, 테 3줄 = 흰 두 줄 + 음영 한 줄, 장식 없음). fill = 안을 (55,47,56) 으로 채움, line = 테만",
"date": "2026-11-19",
"quote": "b안으로 하는데 세모장식은 빼",
"how": "코드로 그림"
},
{
"file": "block-frame-line.png",
"src": "icons/block-frame-line.png",
"group": "frame",
"use": "블록 기본 사각형 (모서리 반지름 20, 테 3줄 = 흰 두 줄 + 음영 한 줄, 장식 없음). fill = 안을 (55,47,56) 으로 채움, line = 테만",
"date": "2026-11-19",
"quote": "b안으로 하는데 세모장식은 빼",
"how": "코드로 그림"
},
{
"file": "hollow-gyo-basic.png",
"src": "icons/hollow-gyo-basic.png",
"group": "basic",
"use": "호로 '교' 기본 블록 — 이빨 위아래",
"date": "2026-11-19",
"quote": "호로 이빨=교",
"how": "pixelfx custom/icon-fangs(= custom/bite 좁은 배치) 프레임 6"
},
{
"file": "hollow-tan-basic.png",
"src": "icons/hollow-tan-basic.png",
"group": "basic",
"use": "호로 '탄' 기본 블록 — 검정 빔 + 초록 테두리 세로, 한 점에서 시작하는 사선 한 줄 (사용자 말은 \"호로 혼? 뭐 그거 하나 남은거\" = 조·교 말고 남은 계열 '탄')",
"date": "2026-11-19",
"quote": "딱좋다 … 그거로 넣어",
"how": "pixelfx custom/icon-cero(= custom/cero 일반 세로, 45°) 프레임 7"
},
{
"file": "shinigami-gwi-basic.png",
"src": "icons/shinigami-gwi-basic.png",
"group": "basic",
"use": "사신 '귀' 기본 블록 — 하늘색 에너지볼(번개무늬 없음, 사선)",
"date": "2026-11-19",
"quote": "번개무늬 지우고 하늘색 디자인을, 사신 귀로 넣어",
"how": "pixelfx custom/icon-orb(= projectiles/plasma-shot 에서 번개무늬를 뺀 custom/_plasma-plain, 45°) 프레임 2"
},
{
"file": "shinigami-cham-basic.png",
"src": "icons/shinigami-cham-basic.png",
"group": "basic",
"use": "사신 '참' 기본 블록 — 날에 베인 자국 한 줄(얇게)",
"date": "2026-11-19",
"quote": "날에 베인 자국 … 그걸 사신 참으로 넣어",
"how": "pixelfx custom/icon-cut(= melee/claw-swipe 의 상처 한 줄, 두께 5.5) 프레임 5"
},
{
"file": "niebla.png",
"src": "icons/niebla.png",
"group": "water",
"use": "니에블라 아이콘 — 안개 낀 밤 연못(칸을 꽉 채운 풍경 그림). 게임 데이터에는 src/data/evolution/releases.json 에 '니에블라'가 있다",
"date": "2026-11-19",
"quote": "얘 니에블라 아이콘임",
"how": "pixelfx custom/icon-pond 프레임 21"
},
{
"file": "shinigami-fire-physical-release.png",
"src": "icons/shinigami-fire-physical-release.png",
"group": "fire",
"use": "사신 불+물리 해방 블록 — 불기둥(언령 '흔적을 남겨라', 봉화 기술). 게임 키 = releases.json t4:fire:physical shinigami blockArt",
"date": "2026-12-10",
"quote": "사신 불+물리, 사신 불+특수만 적용해",
"how": "pixelfx custom/icon-fire-pillar(= fire/flame-pillar 을 48칸에, scripts/pixelfx/custom/custom/icon-fire-pillar.js)"
},
{
"file": "shinigami-fire-special-release.png",
"src": "icons/shinigami-fire-special-release.png",
"group": "fire",
"use": "사신 불+특수 해방 블록 — 날아가는 불덩이(언령 '해를 떨어뜨려라', 일반 공격 한 방). 게임 키 = releases.json t4:fire:special shinigami blockArt",
"date": "2026-12-10",
"quote": "",
"how": "pixelfx custom/icon-fire-breath(= fire/fire-breath 를 48칸에)"
},
{
"file": "hollow-fire-physical-release.png",
"src": "icons/hollow-fire-physical-release.png",
"group": "fire",
"use": "호로 불+물리 해방 블록 — 여우불(큰 불꽃 1 + 작은 2). 게임 키 = releases.json t4:fire:physical hollow blockArt. 그림 브랜치에서 이 진화체용 '확정'이던 soro.png 는 2026-12-10 foxfire-b 로 바뀜",
"date": "2026-12-10",
"quote": "2,3,4번 이미지 각각 호로 불+물리, 사신 불+혼합, 호로 불+혼합으로 넣어",
"how": "pixelfx custom/icon-foxfire(scripts/pixelfx/custom/custom/icon-foxfire.js)"
},
{
"file": "shinigami-fire-mixed-release.png",
"src": "icons/shinigami-fire-mixed-release.png",
"group": "fire",
"use": "사신 불+혼합 해방 블록 — 불 고리(화륜). 게임 키 = t4:fire:mixed shinigami blockArt",
"date": "2026-12-10",
"quote": "",
"how": "pixelfx custom/icon-firewheel"
},
{
"file": "hollow-fire-mixed-release.png",
"src": "icons/hollow-fire-mixed-release.png",
"group": "fire",
"use": "호로 불+혼합 해방 블록 — 잉걸불 더미. 게임 키 = t4:fire:mixed hollow blockArt",
"date": "2026-12-10",
"quote": "",
"how": "pixelfx custom/icon-embers"
},
{
"file": "thunder-icon-1-bolt.png",
"src": "icons/thunder-icon-1-bolt.png",
"group": "thunder",
"use": "뇌 속성 아이콘 후보 ① — 굵은 번개 한 줄기(금빛). 어디에 쓸지(속성 표시 등)는 아직 안 정함",
"date": "2026-12-17",
"quote": "일단 뇌1, 5, 뇌탄, 귀, 교, 화륜베기, 화명송곳니 픽스하고 처음부터 다시그려",
"how": "pixelfx custom/icon-th-el-bolt 프레임 3 (공용 _th.js, 색 = PAL.volt)"
},
{
"file": "thunder-icon-5-strike.png",
"src": "icons/thunder-icon-5-strike.png",
"group": "thunder",
"use": "뇌 속성 아이콘 후보 ⑤ 낙뢰 — 밤하늘(pixelfx backdrop sky)·돌바닥(backdrop ground)에 내리꽂히는 갈래 번개 + 그을음. 일러스트(칸 꽉 채움). 쓰임 아직 안 정함",
"date": "2026-12-17",
"quote": "일단 뇌1, 5, 뇌탄, 귀, 교, 화륜베기, 화명송곳니 픽스하고 처음부터 다시그려",
"how": "pixelfx custom/icon-th-el-strike 프레임 1 (공용 _th.js, 색 = PAL.volt)"
},
{
"file": "hollow-thunder-tan.png",
"src": "icons/hollow-thunder-tan.png",
"group": "thunder",
"use": "호로 뇌 탄 기본 블록(t-thunder-c) — 꼬리 끄는 번개 탄",
"date": "2026-12-17",
"quote": "일단 뇌1, 5, 뇌탄, 귀, 교, 화륜베기, 화명송곳니 픽스하고 처음부터 다시그려",
"how": "pixelfx custom/icon-th-s-tan 프레임 2 (공용 _th.js, 색 = PAL.volt)"
},
{
"file": "shinigami-thunder-gwi.png",
"src": "icons/shinigami-thunder-gwi.png",
"group": "thunder",
"use": "사신 뇌 귀 기본 블록(t-thunder-c) — 귀도 진 위로 솟는 번개",
"date": "2026-12-17",
"quote": "일단 뇌1, 5, 뇌탄, 귀, 교, 화륜베기, 화명송곳니 픽스하고 처음부터 다시그려",
"how": "pixelfx custom/icon-th-s-gwi 프레임 2 (공용 _th.js, 색 = PAL.volt)"
},
{
"file": "hollow-thunder-gyo.png",
"src": "icons/hollow-thunder-gyo.png",
"group": "thunder",
"use": "호로 뇌 교 기본 블록(t-thunder-b) — 위아래 번개 송곳니",
"date": "2026-12-17",
"quote": "일단 뇌1, 5, 뇌탄, 귀, 교, 화륜베기, 화명송곳니 픽스하고 처음부터 다시그려",
"how": "pixelfx custom/icon-th-s-gyo 프레임 4 (공용 _th.js, 색 = PAL.volt)"
},
{
"file": "shinigami-fire-thunder-hwaryun.png",
"src": "icons/shinigami-fire-thunder-hwaryun.png",
"group": "thunder",
"use": "화륜 베기 — 사신 불+뇌 합성 진화(h4:fusion:fire+thunder) 고유 블록. 붉게 물든 밤하늘(backdrop sky) + 불 바퀴(custom/icon-firewheel) + 번개 베기. 일러스트",
"date": "2026-12-17",
"quote": "일단 뇌1, 5, 뇌탄, 귀, 교, 화륜베기, 화명송곳니 픽스하고 처음부터 다시그려",
"how": "pixelfx custom/icon-th-s-hwaryun 프레임 3 (공용 _th.js, 색 = PAL.volt)"
},
{
"file": "hollow-fire-thunder-hwamyeong.png",
"src": "icons/hollow-fire-thunder-hwamyeong.png",
"group": "thunder",
"use": "화명 송곳니 — 호로 불+뇌 합성 진화(h4:fusion:fire+thunder) 고유 블록. 불 송곳니 둘을 감는 금빛 번개 + 아래 불꽃",
"date": "2026-12-17",
"quote": "일단 뇌1, 5, 뇌탄, 귀, 교, 화륜베기, 화명송곳니 픽스하고 처음부터 다시그려",
"how": "pixelfx custom/icon-th-s-hwamyeong 프레임 2 (공용 _th.js, 색 = PAL.volt)"
},
{
"file": "thunder-icon-2-zap.png",
"src": "icons/thunder-icon-2-zap.png",
"group": "thunder",
"use": "뇌 속성 아이콘 후보 ② 전류 매듭 — 날아든 전류가 한 점에서 터지며 고사리 무늬로 번짐",
"date": "2026-12-22",
"quote": "좋다. 일단 다 픽스",
"how": "pixelfx custom/icon-th-el-zap = lightning/zap-hit 프레임 2 (색 = PAL.volt)"
},
{
"file": "thunder-icon-3-cloud.png",
"src": "icons/thunder-icon-3-cloud.png",
"group": "thunder",
"use": "뇌 속성 아이콘 후보 ③ 먹구름 벼락 — 비 뿌리는 먹구름에서 떨어지는 벼락. 일러스트",
"date": "2026-12-22",
"quote": "좋다. 일단 다 픽스",
"how": "pixelfx custom/icon-th-el-cloud = lightning/storm-cloud(+ backdrop sky) 프레임 18 (색 = PAL.volt)"
},
{
"file": "thunder-icon-4-burst.png",
"src": "icons/thunder-icon-4-burst.png",
"group": "thunder",
"use": "뇌 속성 아이콘 후보 ④ 플라스마 폭발 — 번개 갈래가 튀는 빛 폭발",
"date": "2026-12-22",
"quote": "좋다. 일단 다 픽스",
"how": "pixelfx custom/icon-th-el-burst = explosions/plasma-explosion 프레임 1 (색 = PAL.volt)"
},
{
"file": "hollow-thunder-jo.png",
"src": "icons/hollow-thunder-jo.png",
"group": "thunder",
"use": "호로 뇌 조 기본 블록(t-thunder-a) — 발톱 세 줄 + 잔전류",
"date": "2026-12-22",
"quote": "좋다. 일단 다 픽스",
"how": "pixelfx custom/icon-th-s-jo = melee/claw-swipe 프레임 1 (색 = PAL.volt)"
},
{
"file": "shinigami-thunder-cham.png",
"src": "icons/shinigami-thunder-cham.png",
"group": "thunder",
"use": "사신 뇌 참 기본 블록(t-thunder-a) — 금빛 베기",
"date": "2026-12-22",
"quote": "좋다. 일단 다 픽스",
"how": "pixelfx custom/icon-th-s-cham = melee/sword-slash(radius 24) 프레임 1 (색 = PAL.volt)"
},
{
"file": "shinigami-thunder-gwon.png",
"src": "icons/shinigami-thunder-gwon.png",
"group": "thunder",
"use": "사신 뇌 권 기본 블록(t-thunder-b) — 주먹 충격 + 전류",
"date": "2026-12-22",
"quote": "좋다. 일단 다 픽스",
"how": "pixelfx custom/icon-th-s-gwon = custom/punch + lightning/zap-hit 프레임 2 (색 = PAL.volt)"
},
{
"file": "hollow-thunder-physical-jeongwang.png",
"src": "icons/hollow-thunder-physical-jeongwang.png",
"group": "thunder",
"use": "전광 발톱 — 호로 뇌 물공 블록(physBlocks thunder) — X 베기 + 번쩍임",
"date": "2026-12-22",
"quote": "좋다. 일단 다 픽스",
"how": "pixelfx custom/icon-th-s-jeongwang-bal = melee/double-slash + zap-hit 프레임 2 (색 = PAL.volt)"
},
{
"file": "shinigami-thunder-physical-jeongwang.png",
"src": "icons/shinigami-thunder-physical-jeongwang.png",
"group": "thunder",
"use": "전광 일섬 — 사신 뇌 물공 블록 — 달밤 구름 + 한 줄 섬광. 일러스트",
"date": "2026-12-22",
"quote": "좋다. 일단 다 픽스",
"how": "pixelfx custom/icon-th-s-jeongwang-il = weather/clouds + laser-bolt 프레임 2 (색 = PAL.volt)"
},
{
"file": "hollow-thunder-special-pokpung.png",
"src": "icons/hollow-thunder-special-pokpung.png",
"group": "thunder",
"use": "폭풍 자기장 — 호로 t4:thunder:special 고유 블록 — 보랏빛 하늘의 금빛 소용돌이. 일러스트",
"date": "2026-12-22",
"quote": "좋다. 일단 다 픽스",
"how": "pixelfx custom/icon-th-s-pokpung = ice/blizzard-vortex(금빛) 프레임 6 (색 = PAL.volt)"
},
{
"file": "shinigami-thunder-special-unroe.png",
"src": "icons/shinigami-thunder-special-unroe.png",
"group": "thunder",
"use": "운뢰 일섬 — 사신 t4:thunder:special 고유 블록 — 먹구름 벼락 + 강철빛 베기. 일러스트",
"date": "2026-12-22",
"quote": "좋다. 일단 다 픽스",
"how": "pixelfx custom/icon-th-s-unroe = lightning/storm-cloud + sword-slash 프레임 18 (색 = PAL.volt)"
},
{
"file": "hollow-thunder-mixed-jilju.png",
"src": "icons/hollow-thunder-mixed-jilju.png",
"group": "thunder",
"use": "질주 송곳니 — 호로 t4:thunder:mixed 고유 블록 — 송곳니가 돌진 줄기를 물어 닫음",
"date": "2026-12-22",
"quote": "좋다. 일단 다 픽스",
"how": "pixelfx custom/icon-th-s-jilju = custom/bite + laser-bolt 프레임 6 (색 = PAL.volt)"
},
{
"file": "shinigami-thunder-mixed-bijeon.png",
"src": "icons/shinigami-thunder-mixed-bijeon.png",
"group": "thunder",
"use": "비전 섬광 — 사신 t4:thunder:mixed 고유 블록 — 45° 금빛 줄기 + 잔전류",
"date": "2026-12-22",
"quote": "좋다. 일단 다 픽스",
"how": "pixelfx custom/icon-th-s-bijeon = projectiles/laser-bolt 프레임 2 (색 = PAL.volt)"
},
{
"file": "poison-icon-3-fog.png",
"src": "icons/poison-icon-3-fog.png",
"group": "poison",
"use": "독 속성 아이콘 후보 ③ 독안개 A — 퍼졌다 흩어지는 흐릿하고 불규칙한 독 안개(이펙트, 투명 바탕). 쓰임 아직 안 정함",
"date": "2026-12-22",
"quote": "독안개 둘 다 저장",
"how": "pixelfx custom/icon-poison-el-fog-c(explosions/smoke-bomb) 프레임 24 (공용 _po.js, 색 = PAL.poison)"
},
{
"file": "poison-icon-3-fog-b.png",
"src": "icons/poison-icon-3-fog-b.png",
"group": "poison",
"use": "독 속성 아이콘 후보 ③ 독안개 B — 녹빛 밤하늘에 여러 겹 독안개가 흘러가고 바닥에 독기가 깔림. 일러스트(칸 꽉 채움). 쓰임 아직 안 정함",
"date": "2026-12-22",
"quote": "독안개 둘 다 저장",
"how": "pixelfx custom/icon-poison-el-fog-b(backdrop sky + weather/fog + nature/poison-cloud) 프레임 9 (공용 _po.js, 색 = PAL.poison)"
},
{
"file": "earth-icon-1-spike.png",
"src": "draft/earth/earth-icon-1-spike.png",
"group": "draft-earth",
"use": "흙 ① 바위 가시 — nature/earth-spike — 바닥을 뚫고 솟는 모난 바위 가시",
"date": "",
"quote": "",
"how": "custom/icon-earth-el-spike",
"path": "docs/design/icon-draft/earth/png/earth-icon-1-spike.png"
},
{
"file": "earth-icon-2-boulder.png",
"src": "draft/earth/earth-icon-2-boulder.png",
"group": "draft-earth",
"use": "흙 ② 낙석 — nature/boulder — 떨어진 바윗덩이가 바닥에 부딪혀 깨짐",
"date": "",
"quote": "",
"how": "custom/icon-earth-el-boulder",
"path": "docs/design/icon-draft/earth/png/earth-icon-2-boulder.png"
},
{
"file": "earth-icon-3-dirt.png",
"src": "draft/earth/earth-icon-3-dirt.png",
"group": "draft-earth",
"use": "흙 ③ 흙 폭발 — explosions/dirt-explosion — V자로 튀는 흙덩이",
"date": "",
"quote": "",
"how": "custom/icon-earth-el-dirt",
"path": "docs/design/icon-draft/earth/png/earth-icon-3-dirt.png"
},
{
"file": "earth-icon-4-quake.png",
"src": "draft/earth/earth-icon-4-quake.png",
"group": "draft-earth",
"use": "흙 ④ 지진 — nature/quake + sky·ground — 밤하늘 아래 갈라져 들썩이는 땅",
"date": "",
"quote": "",
"how": "custom/icon-earth-el-quake",
"path": "docs/design/icon-draft/earth/png/earth-icon-4-quake.png"
},
{
"file": "earth-icon-5-slam.png",
"src": "draft/earth/earth-icon-5-slam.png",
"group": "draft-earth",
"use": "흙 ⑤ 땅 울림 — impacts/ground-slam + sky — 땅이 터지며 바위·먼지가 솟음",
"date": "",
"quote": "",
"how": "custom/icon-earth-el-slam",
"path": "docs/design/icon-draft/earth/png/earth-icon-5-slam.png"
},
{
"file": "hollow-earth-jo.png",
"src": "draft/earth/hollow-earth-jo.png",
"group": "draft-earth",
"use": "흙 조 — 호로 · melee/claw-swipe 흙빛 발톱",
"date": "",
"quote": "",
"how": "custom/icon-earth-hollow-earth-jo",
"path": "docs/design/icon-draft/earth/png/hollow-earth-jo.png"
},
{
"file": "shinigami-earth-cham.png",
"src": "draft/earth/shinigami-earth-cham.png",
"group": "draft-earth",
"use": "흙 참 — 사신 · melee/sword-slash 흙빛 베기",
"date": "",
"quote": "",
"how": "custom/icon-earth-shinigami-earth-cham",
"path": "docs/design/icon-draft/earth/png/shinigami-earth-cham.png"
},
{
"file": "hollow-earth-gyo.png",
"src": "draft/earth/hollow-earth-gyo.png",
"group": "draft-earth",
"use": "흙 교 — 호로 · custom/bite 바위 이빨",
"date": "",
"quote": "",
"how": "custom/icon-earth-hollow-earth-gyo",
"path": "docs/design/icon-draft/earth/png/hollow-earth-gyo.png"
},
{
"file": "shinigami-earth-gwon.png",
"src": "draft/earth/shinigami-earth-gwon.png",
"group": "draft-earth",
"use": "흙 권 — 사신 · custom/punch + impacts/blunt-hit 흙 주먹",
"date": "",
"quote": "",
"how": "custom/icon-earth-shinigami-earth-gwon",
"path": "docs/design/icon-draft/earth/png/shinigami-earth-gwon.png"
},
{
"file": "hollow-earth-tan.png",
"src": "draft/earth/hollow-earth-tan.png",
"group": "draft-earth",
"use": "흙 탄 — 호로 · nature/boulder 흙먼지 끌며 날아가는 바위 탄",
"date": "",
"quote": "",
"how": "custom/icon-earth-hollow-earth-tan",
"path": "docs/design/icon-draft/earth/png/hollow-earth-tan.png"
},
{
"file": "shinigami-earth-gwi.png",
"src": "draft/earth/shinigami-earth-gwi.png",
"group": "draft-earth",
"use": "흙 귀 — 사신 · arcane/rune-circle + nature/earth-spike 귀도 진에서 솟는 바위",
"date": "",
"quote": "",
"how": "custom/icon-earth-shinigami-earth-gwi",
"path": "docs/design/icon-draft/earth/png/shinigami-earth-gwi.png"
},
{
"file": "hollow-earth-bawi.png",
"src": "draft/earth/hollow-earth-bawi.png",
"group": "draft-earth",
"use": "바위 자세 — 호로(물공) · impacts/shield-block 흙빛 방패로 막기",
"date": "",
"quote": "",
"how": "custom/icon-earth-hollow-earth-bawi",
"path": "docs/design/icon-draft/earth/png/hollow-earth-bawi.png"
},
{
"file": "shinigami-earth-amban.png",
"src": "draft/earth/shinigami-earth-amban.png",
"group": "draft-earth",
"use": "암반 베기 — 사신(물공) · melee/heavy-cleave + sky·ground 암반을 쪼개는 내려치기",
"date": "",
"quote": "",
"how": "custom/icon-earth-shinigami-earth-amban",
"path": "docs/design/icon-draft/earth/png/shinigami-earth-amban.png"
},
{
"file": "hollow-earth-seongbyeok.png",
"src": "draft/earth/hollow-earth-seongbyeok.png",
"group": "draft-earth",
"use": "성벽 부수기 — 호로(진화체) · ice/ice-shatter 흙빛 — 금 가는 돌덩이",
"date": "",
"quote": "",
"how": "custom/icon-earth-hollow-earth-seongbyeok",
"path": "docs/design/icon-draft/earth/png/hollow-earth-seongbyeok.png"
},
{
"file": "shinigami-earth-jangbyeok.png",
"src": "draft/earth/shinigami-earth-jangbyeok.png",
"group": "draft-earth",
"use": "굳은 장벽 — 사신(진화체) · nature/earth-spike ×3 + sky 바위 가시 벽",
"date": "",
"quote": "",
"how": "custom/icon-earth-shinigami-earth-jangbyeok",
"path": "docs/design/icon-draft/earth/png/shinigami-earth-jangbyeok.png"
},
{
"file": "hollow-earth-deungkkeopjil.png",
"src": "draft/earth/hollow-earth-deungkkeopjil.png",
"group": "draft-earth",
"use": "등껍질 반사 — 호로(진화체) · scifi/force-field 흙빛 — 등껍질 돔이 튕겨냄",
"date": "",
"quote": "",
"how": "custom/icon-earth-hollow-earth-deungkkeopjil",
"path": "docs/design/icon-draft/earth/png/hollow-earth-deungkkeopjil.png"
},
{
"file": "shinigami-earth-taesan.png",
"src": "draft/earth/shinigami-earth-taesan.png",
"group": "draft-earth",
"use": "태산 내려베기 — 사신(진화체) · melee/sword-slash + impacts/ground-slam + sky·ground",
"date": "",
"quote": "",
"how": "custom/icon-earth-shinigami-earth-taesan",
"path": "docs/design/icon-draft/earth/png/shinigami-earth-taesan.png"
},
{
"file": "hollow-water-earth-neup.png",
"src": "draft/earth/hollow-water-earth-neup.png",
"group": "draft-earth",
"use": "늪 되받기 — 호로(물+흙) · water/whirlpool 진흙 색 늪 소용돌이",
"date": "",
"quote": "",
"how": "custom/icon-earth-hollow-water-earth-neup",
"path": "docs/design/icon-draft/earth/png/hollow-water-earth-neup.png"
},
{
"file": "shinigami-water-earth-jinheuk.png",
"src": "draft/earth/shinigami-water-earth-jinheuk.png",
"group": "draft-earth",
"use": "진흙 가르기 — 사신(물+흙) · water/splash 진흙 + melee/sword-slash + sky",
"date": "",
"quote": "",
"how": "custom/icon-earth-shinigami-water-earth-jinheuk",
"path": "docs/design/icon-draft/earth/png/shinigami-water-earth-jinheuk.png"
},
{
"file": "earth-icon-6-meadow.png",
"src": "draft/earth/earth-icon-6-meadow.png",
"group": "draft-earth",
"use": "흙 ⑥ 갈라진 초원 — weather/fireflies(초원) ×3 + nature/quake + sky — 밤 초원이 지진으로 갈라짐",
"date": "",
"quote": "",
"how": "custom/icon-earth-el-meadow",
"path": "docs/design/icon-draft/earth/png/earth-icon-6-meadow.png"
},
{
"file": "earth-icon-7-meadow-dusk.png",
"src": "draft/earth/earth-icon-7-meadow-dusk.png",
"group": "draft-earth",
"use": "흙 ⑦ 노을 초원 균열 — 같은 장면, 노을빛 하늘",
"date": "",
"quote": "",
"how": "custom/icon-earth-el-meadow-dusk",
"path": "docs/design/icon-draft/earth/png/earth-icon-7-meadow-dusk.png"
},
{
"file": "earth-icon-8-smite.png",
"src": "draft/earth/earth-icon-8-smite.png",
"group": "draft-earth",
"use": "흙 ⑧ 돌 파편 — holy/smite 흙빛 — 내리찍힌 자리에서 돌 조각이 튐",
"date": "",
"quote": "",
"how": "custom/icon-earth-el-smite",
"path": "docs/design/icon-draft/earth/png/earth-icon-8-smite.png"
},
{
"file": "earth-icon-9-crack.png",
"src": "draft/earth/earth-icon-9-crack.png",
"group": "draft-earth",
"use": "흙 ⑨ 바위 깨기 — impacts/crit-hit 흙빛 — 바위를 깨는 톱니 섬광 · 튀는 파편",
"date": "",
"quote": "",
"how": "custom/icon-earth-el-crack",
"path": "docs/design/icon-draft/earth/png/earth-icon-9-crack.png"
},
{
"file": "earth-icon-10-roots.png",
"src": "draft/earth/earth-icon-10-roots.png",
"group": "draft-earth",
"use": "흙 ⑩ 뿌리 묶기 — nature/root-snare 흙빛 — 흙에서 솟아 감기는 뿌리",
"date": "",
"quote": "",
"how": "custom/icon-earth-el-roots",
"path": "docs/design/icon-draft/earth/png/earth-icon-10-roots.png"
},
{
"file": "earth-icon-11-hammer.png",
"src": "draft/earth/earth-icon-11-hammer.png",
"group": "draft-earth",
"use": "흙 ⑪ 대지 강타 — melee/hammer-smash 흙빛 — 힘의 돔 · 패인 땅 · 튀는 바위",
"date": "",
"quote": "",
"how": "custom/icon-earth-el-hammer",
"path": "docs/design/icon-draft/earth/png/earth-icon-11-hammer.png"
},
{
"file": "fire-icon-1-torch.png",
"src": "draft/fire/fire-icon-1-torch.png",
"group": "draft-fire",
"use": "불 ① 횃불 — 송진 감은 끝에서 혀처럼 핥아 오르는 불꽃",
"date": "",
"quote": "",
"how": "custom/icon-fi-el-torch",
"path": "docs/design/icon-draft/fire/png/fire-icon-1-torch.png"
},
{
"file": "fire-icon-2-tornado.png",
"src": "draft/fire/fire-icon-2-tornado.png",
"group": "draft-fire",
"use": "불 ② 불 회오리 — 휘감아 도는 불기둥 소용돌이",
"date": "",
"quote": "",
"how": "custom/icon-fi-el-tornado",
"path": "docs/design/icon-draft/fire/png/fire-icon-2-tornado.png"
},
{
"file": "fire-icon-3-blast.png",
"src": "draft/fire/fire-icon-3-blast.png",
"group": "draft-fire",
"use": "불 ③ 화염 폭발 — 바닥에서 터지는 불덩이와 파편",
"date": "",
"quote": "",
"how": "custom/icon-fi-el-blast",
"path": "docs/design/icon-draft/fire/png/fire-icon-3-blast.png"
},
{
"file": "fire-icon-4-meteor.png",
"src": "draft/fire/fire-icon-4-meteor.png",
"group": "draft-fire",
"use": "불 ④ 운석 — 밤하늘을 긋고 돌바닥으로 떨어지는 불타는 운석",
"date": "",
"quote": "",
"how": "custom/icon-fi-el-meteor",
"path": "docs/design/icon-draft/fire/png/fire-icon-4-meteor.png"
},
{
"file": "fire-icon-5-campfire.png",
"src": "draft/fire/fire-icon-5-campfire.png",
"group": "draft-fire",
"use": "불 ⑤ 모닥불 — 별밤 돌바닥 위 모닥불",
"date": "",
"quote": "",
"how": "custom/icon-fi-el-camp",
"path": "docs/design/icon-draft/fire/png/fire-icon-5-campfire.png"
},
{
"file": "fire-art-skull.png",
"src": "draft/fire/fire-art-skull.png",
"group": "draft-fire",
"use": "불 해골 — 정수리에서 불이 치솟는 금 간 해골",
"date": "",
"quote": "",
"how": "custom/icon-fi-n-skull",
"path": "docs/design/icon-draft/fire/png/fire-art-skull.png"
},
{
"file": "fire-art-candle.png",
"src": "draft/fire/fire-art-candle.png",
"group": "draft-fire",
"use": "촛불 — 놋쇠 받침 위 잔잔한 촛불",
"date": "",
"quote": "",
"how": "custom/icon-fi-n-candle",
"path": "docs/design/icon-draft/fire/png/fire-art-candle.png"
},
{
"file": "fire-art-blackflame.png",
"src": "draft/fire/fire-art-blackflame.png",
"group": "draft-fire",
"use": "검은 심 불꽃 — 속이 검게 빈 뒤집힌 불꽃",
"date": "",
"quote": "",
"how": "custom/icon-fi-n-blackflame",
"path": "docs/design/icon-draft/fire/png/fire-art-blackflame.png"
},
{
"file": "fire-art-sun.png",
"src": "draft/fire/fire-art-sun.png",
"group": "draft-fire",
"use": "작열하는 해 — 흰 심과 불 코로나, 도는 햇살",
"date": "",
"quote": "",
"how": "custom/icon-fi-n-sun",
"path": "docs/design/icon-draft/fire/png/fire-art-sun.png"
},
{
"file": "fire-art-lava.png",
"src": "draft/fire/fire-art-lava.png",
"group": "draft-fire",
"use": "용암 웅덩이 — 속에서 빛나는 용암, 터지는 기포",
"date": "",
"quote": "",
"how": "custom/icon-fi-n-lava",
"path": "docs/design/icon-draft/fire/png/fire-art-lava.png"
},
{
"file": "fire-art-quake.png",
"src": "draft/fire/fire-art-quake.png",
"group": "draft-fire",
"use": "갈라진 땅 — 붉은 밤, 쪼개진 땅 틈의 용암 빛",
"date": "",
"quote": "",
"how": "custom/icon-fi-n-quake",
"path": "docs/design/icon-draft/fire/png/fire-art-quake.png"
},
{
"file": "fire-art-butterfly.png",
"src": "draft/fire/fire-art-butterfly.png",
"group": "draft-fire",
"use": "불나비 — 불티 무늬 날개의 나비",
"date": "",
"quote": "",
"how": "custom/icon-fi-n-butterfly",
"path": "docs/design/icon-draft/fire/png/fire-art-butterfly.png"
},
{
"file": "hollow-fire-physical-janbul.png",
"src": "draft/fire/hollow-fire-physical-janbul.png",
"group": "draft-fire",
"use": "잔불 할퀴기 — 호로 물공(physBlocks fire) · 불티 튀는 X 할퀴기",
"date": "",
"quote": "",
"how": "custom/icon-fi-s-phys-h",
"path": "docs/design/icon-draft/fire/png/hollow-fire-physical-janbul.png"
},
{
"file": "shinigami-fire-physical-janbul.png",
"src": "draft/fire/shinigami-fire-physical-janbul.png",
"group": "draft-fire",
"use": "잔불 베기 — 사신 물공 · 밤 돌바닥에 내리꽂는 잔불 호",
"date": "",
"quote": "",
"how": "custom/icon-fi-s-phys-s",
"path": "docs/design/icon-draft/fire/png/shinigami-fire-physical-janbul.png"
},
{
"file": "hollow-fire-special-ggoineun.png",
"src": "draft/fire/hollow-fire-special-ggoineun.png",
"group": "draft-fire",
"use": "꾀는 불빛 — 호로 t4:fire:special · 어두운 들판에 떠도는 불 도깨비",
"date": "",
"quote": "",
"how": "custom/icon-fi-s-spec-h",
"path": "docs/design/icon-draft/fire/png/hollow-fire-special-ggoineun.png"
},
{
"file": "shinigami-fire-special-seokyang.png",
"src": "draft/fire/shinigami-fire-special-seokyang.png",
"group": "draft-fire",
"use": "석양 불꽃 — 사신 t4:fire:special · 노을 하늘 지평선에 걸린 불별",
"date": "",
"quote": "",
"how": "custom/icon-fi-s-spec-s",
"path": "docs/design/icon-draft/fire/png/shinigami-fire-special-seokyang.png"
},
{
"file": "hollow-fire-mixed-sutbul.png",
"src": "draft/fire/hollow-fire-mixed-sutbul.png",
"group": "draft-fire",
"use": "숯불 물기 — 호로 t4:fire:mixed · 숯불 위로 닫히는 용암빛 송곳니",
"date": "",
"quote": "",
"how": "custom/icon-fi-s-mix-h",
"path": "docs/design/icon-draft/fire/png/hollow-fire-mixed-sutbul.png"
},
{
"file": "shinigami-fire-mixed-bulkal.png",
"src": "draft/fire/shinigami-fire-mixed-bulkal.png",
"group": "draft-fire",
"use": "불칼 베기 — 사신 t4:fire:mixed · 칼날 + 불 초승달 베기",
"date": "",
"quote": "",
"how": "custom/icon-fi-s-mix-s",
"path": "docs/design/icon-draft/fire/png/shinigami-fire-mixed-bulkal.png"
},
{
"file": "el-orb.png",
"src": "draft/water/el-orb.png",
"group": "draft-water",
"use": "물 ① 물방울 구 — water/water-orb — 안에서 물살이 도는 떠 있는 물 구슬",
"date": "",
"quote": "",
"how": "custom/icon-water-el-orb",
"path": "docs/design/icon-draft/water/png/el-orb.png"
},
{
"file": "el-splash.png",
"src": "draft/water/el-splash.png",
"group": "draft-water",
"use": "물 ② 물보라 — water/splash — 왕관처럼 튀어 오르는 물보라",
"date": "",
"quote": "",
"how": "custom/icon-water-el-splash",
"path": "docs/design/icon-draft/water/png/el-splash.png"
},
{
"file": "el-whirl.png",
"src": "draft/water/el-whirl.png",
"group": "draft-water",
"use": "물 ③ 소용돌이 — water/whirlpool — 위에서 본 소용돌이",
"date": "",
"quote": "",
"how": "custom/icon-water-el-whirl",
"path": "docs/design/icon-draft/water/png/el-whirl.png"
},
{
"file": "el-wave.png",
"src": "draft/water/el-wave.png",
"group": "draft-water",
"use": "물 ④ 큰 파도 — water/wave-crash — 밤하늘 아래 말려 오르는 파도",
"date": "",
"quote": "",
"how": "custom/icon-water-el-wave",
"path": "docs/design/icon-draft/water/png/el-wave.png"
},
{
"file": "el-fall.png",
"src": "draft/water/el-fall.png",
"group": "draft-water",
"use": "물 ⑤ 폭포 — water/waterfall — 바위 턱에서 쏟아지는 폭포",
"date": "",
"quote": "",
"how": "custom/icon-water-el-fall",
"path": "docs/design/icon-draft/water/png/el-fall.png"
},
{
"file": "s-jo.png",
"src": "draft/water/s-jo.png",
"group": "draft-water",
"use": "물 조 — 호로 · melee/claw-swipe 발톱 세 줄이 water/splash 물보라를 튀김",
"date": "",
"quote": "",
"how": "custom/icon-water-s-jo",
"path": "docs/design/icon-draft/water/png/s-jo.png"
},
{
"file": "s-cham.png",
"src": "draft/water/s-cham.png",
"group": "draft-water",
"use": "물 참 — 사신 · melee/sword-slash 베기 + water/splash 물보라",
"date": "",
"quote": "",
"how": "custom/icon-water-s-cham",
"path": "docs/design/icon-draft/water/png/s-cham.png"
},
{
"file": "s-gyo.png",
"src": "draft/water/s-gyo.png",
"group": "draft-water",
"use": "물 교 — 호로 · custom/bite 송곳니 + water/splash 물보라",
"date": "",
"quote": "",
"how": "custom/icon-water-s-gyo",
"path": "docs/design/icon-draft/water/png/s-gyo.png"
},
{
"file": "s-gwon.png",
"src": "draft/water/s-gwon.png",
"group": "draft-water",
"use": "물 권 — 사신 · custom/punch 충격이 water/splash 물 왕관으로 터짐",
"date": "",
"quote": "",
"how": "custom/icon-water-s-gwon",
"path": "docs/design/icon-draft/water/png/s-gwon.png"
},
{
"file": "s-tan.png",
"src": "draft/water/s-tan.png",
"group": "draft-water",
"use": "물 탄 — 호로 · water/water-jet 물줄기 끝의 water/water-orb 물 덩어리",
"date": "",
"quote": "",
"how": "custom/icon-water-s-tan",
"path": "docs/design/icon-draft/water/png/s-tan.png"
},
{
"file": "s-gwi.png",
"src": "draft/water/s-gwi.png",
"group": "draft-water",
"use": "물 귀 — 사신 · water/geyser — 진 위로 솟는 물기둥",
"date": "",
"quote": "",
"how": "custom/icon-water-s-gwi",
"path": "docs/design/icon-draft/water/png/s-gwi.png"
},
{
"file": "s-mulgyeol-ga.png",
"src": "draft/water/s-mulgyeol-ga.png",
"group": "draft-water",
"use": "물결 가르기 — 호로 · melee/double-slash X 가르기 + water/splash 물보라",
"date": "",
"quote": "",
"how": "custom/icon-water-s-mulgyeol-ga",
"path": "docs/design/icon-draft/water/png/s-mulgyeol-ga.png"
},
{
"file": "s-mulgyeol-be.png",
"src": "draft/water/s-mulgyeol-be.png",
"group": "draft-water",
"use": "물결 베기 — 사신 · water/ripples 수면 물결 + sword-slash 베기",
"date": "",
"quote": "",
"how": "custom/icon-water-s-mulgyeol-be",
"path": "docs/design/icon-draft/water/png/s-mulgyeol-be.png"
},
{
"file": "s-angae.png",
"src": "draft/water/s-angae.png",
"group": "draft-water",
"use": "안개 잔상 — 호로 · 물보라가 가라앉은 물 위로 claw-swipe 잔상 두 겹",
"date": "",
"quote": "",
"how": "custom/icon-water-s-angae",
"path": "docs/design/icon-draft/water/png/s-angae.png"
},
{
"file": "s-jangma.png",
"src": "draft/water/s-jangma.png",
"group": "draft-water",
"use": "장마 일섬 — 사신 · weather/rain 장대비(물빛) + sword-slash 일섬",
"date": "",
"quote": "",
"how": "custom/icon-water-s-jangma",
"path": "docs/design/icon-draft/water/png/s-jangma.png"
},
{
"file": "s-changkkochi.png",
"src": "draft/water/s-changkkochi.png",
"group": "draft-water",
"use": "창꼬치 이빨 — 호로 · water/water-jet 돌진 물줄기 + custom/bite 이빨",
"date": "",
"quote": "",
"how": "custom/icon-water-s-changkkochi",
"path": "docs/design/icon-draft/water/png/s-changkkochi.png"
},
{
"file": "s-baekrang.png",
"src": "draft/water/s-baekrang.png",
"group": "draft-water",
"use": "백랑 가르기 — 사신 · wave-crash 파도 + heavy-cleave 흰 물살 가르기",
"date": "",
"quote": "",
"how": "custom/icon-water-s-baekrang",
"path": "docs/design/icon-draft/water/png/s-baekrang.png"
},
{
"file": "el-drop.png",
"src": "draft/blood/el-drop.png",
"group": "draft-blood",
"use": "혈 ① 핏방울 — water/drip — 웅덩이로 떨어지는 핏방울",
"date": "",
"quote": "",
"how": "custom/icon-blood-el-drop",
"path": "docs/design/icon-draft/blood/png/el-drop.png"
},
{
"file": "el-burst.png",
"src": "draft/blood/el-burst.png",
"group": "draft-blood",
"use": "혈 ② 피 터짐 — impacts/crit-hit + custom/bleed-burst — 붉은 섬광에서 팍 튀는 피",
"date": "",
"quote": "",
"how": "custom/icon-blood-el-burst",
"path": "docs/design/icon-draft/blood/png/el-burst.png"
},
{
"file": "el-orb.png",
"src": "draft/blood/el-orb.png",
"group": "draft-blood",
"use": "혈 ③ 피 구슬 — water/water-orb — 출렁이며 방울 떨구는 피 구슬",
"date": "",
"quote": "",
"how": "custom/icon-blood-el-orb",
"path": "docs/design/icon-draft/blood/png/el-orb.png"
},
{
"file": "el-moon.png",
"src": "draft/blood/el-moon.png",
"group": "draft-blood",
"use": "혈 ④ 핏빛 달 — weather/clouds + backdrop sky(붉게) — 구름 걷히는 붉은 달밤",
"date": "",
"quote": "",
"how": "custom/icon-blood-el-moon",
"path": "docs/design/icon-draft/blood/png/el-moon.png"
},
{
"file": "el-pool.png",
"src": "draft/blood/el-pool.png",
"group": "draft-blood",
"use": "혈 ⑤ 피 웅덩이 — backdrop sky·ground + water/ripples + water/drip — 돌바닥 피 웅덩이",
"date": "",
"quote": "",
"how": "custom/icon-blood-el-pool",
"path": "docs/design/icon-draft/blood/png/el-pool.png"
},
{
"file": "s-hyeol.png",
"src": "draft/blood/s-hyeol.png",
"group": "draft-blood",
"use": "혈 블록 — 호로·사신 공통 기본 블록 · shadow/life-steal 터져 나오는 피 구슬",
"date": "",
"quote": "",
"how": "custom/icon-blood-s-hyeol",
"path": "docs/design/icon-draft/blood/png/s-hyeol.png"
},
{
"file": "hollow-blood-pitwigi.png",
"src": "draft/blood/hollow-blood-pitwigi.png",
"group": "draft-blood",
"use": "피 튀기기 — 호로 물공 · melee/claw-swipe 발톱 + bleed-burst 피",
"date": "",
"quote": "",
"how": "custom/icon-blood-s-pitwigi",
"path": "docs/design/icon-draft/blood/png/hollow-blood-pitwigi.png"
},
{
"file": "shinigami-blood-hyeolcham.png",
"src": "draft/blood/shinigami-blood-hyeolcham.png",
"group": "draft-blood",
"use": "혈참 — 사신 물공 · melee/sword-slash 핏빛 베기",
"date": "",
"quote": "",
"how": "custom/icon-blood-s-hyeolcham",
"path": "docs/design/icon-draft/blood/png/shinigami-blood-hyeolcham.png"
},
{
"file": "hollow-blood-vessel.png",
"src": "draft/blood/hollow-blood-vessel.png",
"group": "draft-blood",
"use": "혈 블록(저장) — 호로 4단계 고정 혈 블록 · pickups/potion 피 담긴 병",
"date": "",
"quote": "",
"how": "custom/icon-blood-s-vessel",
"path": "docs/design/icon-draft/blood/png/hollow-blood-vessel.png"
},
{
"file": "s-galjeung.png",
"src": "draft/blood/s-galjeung.png",
"group": "draft-blood",
"use": "피의 갈증 — 혈 능력 · fire/spirit-flame 속 빈 핏빛 불꽃",
"date": "",
"quote": "",
"how": "custom/icon-blood-s-galjeung",
"path": "docs/design/icon-draft/blood/png/s-galjeung.png"
},
{
"file": "s-gwanggi.png",
"src": "draft/blood/s-gwanggi.png",
"group": "draft-blood",
"use": "피의 광기 — 혈 능력(4단계) · shadow/eclipse + shadow-flames 핏빛 일식",
"date": "",
"quote": "",
"how": "custom/icon-blood-s-gwanggi",
"path": "docs/design/icon-draft/blood/png/s-gwanggi.png"
},
{
"file": "poison-icon-1-orb.png",
"src": "draft/poison/poison-icon-1-orb.png",
"group": "draft-poison",
"use": "독 ① 독 구슬 — water/water-orb — 안에서 소용돌이치며 방울 떨구는 독 구슬",
"date": "",
"quote": "",
"how": "custom/icon-poison-el-drop",
"path": "docs/design/icon-draft/poison/png/poison-icon-1-orb.png"
},
{
"file": "poison-icon-2-acid.png",
"src": "draft/poison/poison-icon-2-acid.png",
"group": "draft-poison",
"use": "독 ② 산성 튀김 — nature/acid-splash — 왕관처럼 튀어 오르는 산성 방울",
"date": "",
"quote": "",
"how": "custom/icon-poison-el-acid",
"path": "docs/design/icon-draft/poison/png/poison-icon-2-acid.png"
},
{
"file": "poison-icon-3-fog.png",
"src": "draft/poison/poison-icon-3-fog.png",
"group": "draft-poison",
"use": "독 ③ 독안개 A — explosions/smoke-bomb — 퍼졌다 흩어지는 흐릿하고 불규칙한 독 안개",
"date": "",
"quote": "",
"how": "custom/icon-poison-el-fog-c",
"path": "docs/design/icon-draft/poison/png/poison-icon-3-fog.png"
},
{
"file": "poison-icon-3-fog-b.png",
"src": "draft/poison/poison-icon-3-fog-b.png",
"group": "draft-poison",
"use": "독 ③ 독안개 B — backdrop sky + weather/fog + nature/poison-cloud — 여러 겹 독안개가 흘러가는 밤",
"date": "",
"quote": "",
"how": "custom/icon-poison-el-fog-b",
"path": "docs/design/icon-draft/poison/png/poison-icon-3-fog-b.png"
},
{
"file": "poison-icon-4-swamp.png",
"src": "draft/poison/poison-icon-4-swamp.png",
"group": "draft-poison",
"use": "독 ④ 독늪 — backdrop sky·ground + nature/toxic-puddle — 녹빛 밤하늘 아래 거품 끓는 독늪",
"date": "",
"quote": "",
"how": "custom/icon-poison-el-swamp",
"path": "docs/design/icon-draft/poison/png/poison-icon-4-swamp.png"
},
{
"file": "poison-icon-5-spore.png",
"src": "draft/poison/poison-icon-5-spore.png",
"group": "draft-poison",
"use": "독 ⑤ 독버섯 — backdrop sky·ground + nature/spore-burst — 버섯이 독 포자 구름을 뿜음",
"date": "",
"quote": "",
"how": "custom/icon-poison-el-spore",
"path": "docs/design/icon-draft/poison/png/poison-icon-5-spore.png"
},
{
"file": "poison-block.png",
"src": "draft/poison/poison-block.png",
"group": "draft-poison",
"use": "독 블록 — 호로·사신 같은 이름(traits t-poison) · pickups/potion 독 플라스크",
"date": "",
"quote": "",
"how": "custom/icon-poison-s-block",
"path": "docs/design/icon-draft/poison/png/poison-block.png"
},
{
"file": "hollow-poison-maengdok.png",
"src": "draft/poison/hollow-poison-maengdok.png",
"group": "draft-poison",
"use": "맹독 송곳니 — 호로 t4:poison:special · custom/bite 독 송곳니가 맞물림",
"date": "",
"quote": "",
"how": "custom/icon-poison-s-maengdok",
"path": "docs/design/icon-draft/poison/png/hollow-poison-maengdok.png"
},
{
"file": "shinigami-poison-chilbo.png",
"src": "draft/poison/shinigami-poison-chilbo.png",
"group": "draft-poison",
"use": "칠보 독침 — 사신 t4:poison:special · projectiles/laser-bolt 독침 셋 + impacts/hit-spark",
"date": "",
"quote": "",
"how": "custom/icon-poison-s-chilbo",
"path": "docs/design/icon-draft/poison/png/shinigami-poison-chilbo.png"
},
{
"file": "shinigami-poison-danhon.png",
"src": "draft/poison/shinigami-poison-danhon.png",
"group": "draft-poison",
"use": "단혼 — 사신 칠보 독침의 특수 블록 · backdrop sky + shadow/necro-skulls 해골 도는 독 불꽃",
"date": "",
"quote": "",
"how": "custom/icon-poison-s-danhon",
"path": "docs/design/icon-draft/poison/png/shinigami-poison-danhon.png"
},
{
"file": "hidden-aw-h-bite.png",
"src": "draft/hidden-a/hidden-aw-h-bite.png",
"group": "draft-hidden-a",
"use": "새벽 물기 — 호로 블록 · holy/sunburst 떠오르는 해 + custom/bite 새벽빛 이빨이 맞물림",
"date": "",
"quote": "",
"how": "custom/icon-hd-aw-h-bite",
"path": "docs/design/icon-draft/hidden-a/png/hidden-aw-h-bite.png"
},
{
"file": "hidden-aw-s-cham.png",
"src": "draft/hidden-a/hidden-aw-s-cham.png",
"group": "draft-hidden-a",
"use": "환혼 베기 — 사신 블록 · spawn/soul-rise 되살아나는 넋 + melee/sword-slash 새벽빛 베기",
"date": "",
"quote": "",
"how": "custom/icon-hd-aw-s-cham",
"path": "docs/design/icon-draft/hidden-a/png/hidden-aw-s-cham.png"
},
{
"file": "hidden-aw-h-alba.png",
"src": "draft/hidden-a/hidden-aw-h-alba.png",
"group": "draft-hidden-a",
"use": "아르바 — 호로 해방(새벽) · backdrop sky·ground + weather/god-rays + holy/sunburst 지평선에서 트는 새벽",
"date": "",
"quote": "",
"how": "custom/icon-hd-aw-h-alba",
"path": "docs/design/icon-draft/hidden-a/png/hidden-aw-h-alba.png"
},
{
"file": "hidden-aw-s-hwanhon.png",
"src": "draft/hidden-a/hidden-aw-s-hwanhon.png",
"group": "draft-hidden-a",
"use": "환혼 — 사신 해방(만해 구사환혼) · holy/resurrection 재에서 날개 펴고 되살아나는 넋",
"date": "",
"quote": "",
"how": "custom/icon-hd-aw-s-hwanhon",
"path": "docs/design/icon-draft/hidden-a/png/hidden-aw-s-hwanhon.png"
},
{
"file": "hidden-fr-h-claw.png",
"src": "draft/hidden-a/hidden-fr-h-claw.png",
"group": "draft-hidden-a",
"use": "광란 할퀴기 — 호로 블록 · melee/claw-swipe 3번 겹친 핏빛 할퀴기",
"date": "",
"quote": "",
"how": "custom/icon-hd-fr-h-claw",
"path": "docs/design/icon-draft/hidden-a/png/hidden-fr-h-claw.png"
},
{
"file": "hidden-fr-s-fist.png",
"src": "draft/hidden-a/hidden-fr-s-fist.png",
"group": "draft-hidden-a",
"use": "아귀 주먹 — 사신 블록 · shadow/grasping-hands 바닥에서 솟는 굶주린 팔 + custom/fist 주먹 충격",
"date": "",
"quote": "",
"how": "custom/icon-hd-fr-s-fist",
"path": "docs/design/icon-draft/hidden-a/png/hidden-fr-s-fist.png"
},
{
"file": "hidden-fr-h-frenesi.png",
"src": "draft/hidden-a/hidden-fr-h-frenesi.png",
"group": "draft-hidden-a",
"use": "프레네시 — 호로 해방(광란) · impacts/crit-hit 핏빛 폭발 + melee/double-slash X 베기",
"date": "",
"quote": "",
"how": "custom/icon-hd-fr-h-frenesi",
"path": "docs/design/icon-draft/hidden-a/png/hidden-fr-h-frenesi.png"
},
{
"file": "hidden-fr-s-heukgwi.png",
"src": "draft/hidden-a/hidden-fr-s-heukgwi.png",
"group": "draft-hidden-a",
"use": "흑귀 — 사신 해방(만해 대흑귀나찰) · backdrop sky·ground + shadow/eclipse 핏빛 일식 + shadow/shadow-flames 검은 귀신불",
"date": "",
"quote": "",
"how": "custom/icon-hd-fr-s-heukgwi",
"path": "docs/design/icon-draft/hidden-a/png/hidden-fr-s-heukgwi.png"
},
{
"file": "hidden-re-h-moonshot.png",
"src": "draft/hidden-a/hidden-re-h-moonshot.png",
"group": "draft-hidden-a",
"use": "달빛 탄 — 호로 블록 · arcane/arcane-orb 달빛 유리 구슬과 도는 빛 고리",
"date": "",
"quote": "",
"how": "custom/icon-hd-re-h-moonshot",
"path": "docs/design/icon-draft/hidden-a/png/hidden-re-h-moonshot.png"
},
{
"file": "hidden-re-s-petal.png",
"src": "draft/hidden-a/hidden-re-s-petal.png",
"group": "draft-hidden-a",
"use": "한매 꽃잎 — 사신 블록 · nature/leaf-storm 흰·분홍 매화 꽃잎 회오리",
"date": "",
"quote": "",
"how": "custom/icon-hd-re-s-petal",
"path": "docs/design/icon-draft/hidden-a/png/hidden-re-s-petal.png"
},
{
"file": "hidden-re-h-ayuno.png",
"src": "draft/hidden-a/hidden-re-h-ayuno.png",
"group": "draft-hidden-a",
"use": "아유노 — 호로 해방(단식) · backdrop sky + weather/clouds 엷은 구름 곁 고요한 보름달",
"date": "",
"quote": "",
"how": "custom/icon-hd-re-h-ayuno",
"path": "docs/design/icon-draft/hidden-a/png/hidden-re-h-ayuno.png"
},
{
"file": "hidden-re-s-hanmae.png",
"src": "draft/hidden-a/hidden-re-s-hanmae.png",
"group": "draft-hidden-a",
"use": "한매 — 사신 해방(만해 설중매향) · backdrop sky·ground + weather/snow + nature/healing-bloom 눈 속에 피는 홍매",
"date": "",
"quote": "",
"how": "custom/icon-hd-re-s-hanmae",
"path": "docs/design/icon-draft/hidden-a/png/hidden-re-s-hanmae.png"
},
{
"file": "hidden-st-h-shot.png",
"src": "draft/hidden-a/hidden-st-h-shot.png",
"group": "draft-hidden-a",
"use": "잔잔한 탄 — 호로 블록 · water/water-orb 물 구슬 + water/ripples 잔물결",
"date": "",
"quote": "",
"how": "custom/icon-hd-st-h-shot",
"path": "docs/design/icon-draft/hidden-a/png/hidden-st-h-shot.png"
},
{
"file": "hidden-st-s-ilseom.png",
"src": "draft/hidden-a/hidden-st-s-ilseom.png",
"group": "draft-hidden-a",
"use": "명경 일섬 — 사신 블록 · melee/sword-slash 은빛 한 줄기 + water/ripples 거울 같은 수면",
"date": "",
"quote": "",
"how": "custom/icon-hd-st-s-ilseom",
"path": "docs/design/icon-draft/hidden-a/png/hidden-st-s-ilseom.png"
},
{
"file": "hidden-st-h-calma.png",
"src": "draft/hidden-a/hidden-st-h-calma.png",
"group": "draft-hidden-a",
"use": "칼마 — 호로 해방(고요) · backdrop sky + water/drip 물방울 하나 + water/ripples 번지는 동그라미",
"date": "",
"quote": "",
"how": "custom/icon-hd-st-h-calma",
"path": "docs/design/icon-draft/hidden-a/png/hidden-st-h-calma.png"
},
{
"file": "hidden-st-s-jeongsim.png",
"src": "draft/hidden-a/hidden-st-s-jeongsim.png",
"group": "draft-hidden-a",
"use": "정심 — 사신 해방(만해 명경정심) · pickups/crystal-shard 맑은 수정 + water/ripples 고요한 수면",
"date": "",
"quote": "",
"how": "custom/icon-hd-st-s-jeongsim",
"path": "docs/design/icon-draft/hidden-a/png/hidden-st-s-jeongsim.png"
},
{
"file": "hunter-h-sanyang.png",
"src": "draft/hidden-b/hunter-h-sanyang.png",
"group": "draft-hidden-b",
"use": "사냥 할퀴기 — 호로 고유 블록 · melee/claw-swipe 핏빛 발톱 + impacts/crit-hit 표식 섬광",
"date": "",
"quote": "",
"how": "custom/icon-hd2-hunter-h-sanyang",
"path": "docs/design/icon-draft/hidden-b/png/hunter-h-sanyang.png"
},
{
"file": "hunter-s-pyosik.png",
"src": "draft/hidden-b/hunter-s-pyosik.png",
"group": "draft-hidden-b",
"use": "표식 주먹 — 사신 고유 블록 · custom/fist 주먹 + impacts/crit-hit 과녁 고리",
"date": "",
"quote": "",
"how": "custom/icon-hd2-hunter-s-pyosik",
"path": "docs/design/icon-draft/hidden-b/png/hunter-s-pyosik.png"
},
{
"file": "hunter-h-casador.png",
"src": "draft/hidden-b/hunter-h-casador.png",
"group": "draft-hidden-b",
"use": "카사도르 — 호로 해방 · weather/clouds 달밤 + melee/scythe-reap 목을 거두는 핏빛 낫",
"date": "",
"quote": "",
"how": "custom/icon-hd2-hunter-h-casador",
"path": "docs/design/icon-draft/hidden-b/png/hunter-h-casador.png"
},
{
"file": "hunter-s-chuseong.png",
"src": "draft/hidden-b/hunter-s-chuseong.png",
"group": "draft-hidden-b",
"use": "추성 (만해 추성낙월) — 사신 해방 · weather/shooting-stars 별이 지는 쪽으로 + arcane/star-fall",
"date": "",
"quote": "",
"how": "custom/icon-hd2-hunter-s-chuseong",
"path": "docs/design/icon-draft/hidden-b/png/hunter-s-chuseong.png"
},
{
"file": "fail-h-jichin.png",
"src": "draft/hidden-b/fail-h-jichin.png",
"group": "draft-hidden-b",
"use": "지친 할퀴기 — 호로 고유 블록 · melee/claw-swipe 힘 빠진 잿빛 발톱 + status/sleep",
"date": "",
"quote": "",
"how": "custom/icon-hd2-fail-h-jichin",
"path": "docs/design/icon-draft/hidden-b/png/fail-h-jichin.png"
},
{
"file": "fail-s-heotson.png",
"src": "draft/hidden-b/fail-s-heotson.png",
"group": "draft-hidden-b",
"use": "헛손질 — 사신 고유 블록 · melee/sword-slash 잿빛 헛베기 + status/confused",
"date": "",
"quote": "",
"how": "custom/icon-hd2-fail-s-heotson",
"path": "docs/design/icon-draft/hidden-b/png/fail-s-heotson.png"
},
{
"file": "fail-h-arapo.png",
"src": "draft/hidden-b/fail-h-arapo.png",
"group": "draft-hidden-b",
"use": "아라포 — 호로 해방(뒤엉켜라) · nature/root-snare 잿빛 엉킨 뿌리",
"date": "",
"quote": "",
"how": "custom/icon-hd2-fail-h-arapo",
"path": "docs/design/icon-draft/hidden-b/png/fail-h-arapo.png"
},
{
"file": "fail-s-dundo.png",
"src": "draft/hidden-b/fail-s-dundo.png",
"group": "draft-hidden-b",
"use": "둔도 — 사신 해방(그래도 휘둘러라) · backdrop sky·ground + melee/heavy-cleave 녹슨 무딘 칼",
"date": "",
"quote": "",
"how": "custom/icon-hd2-fail-s-dundo",
"path": "docs/design/icon-draft/hidden-b/png/fail-s-dundo.png"
},
{
"file": "complete-h-arco.png",
"src": "draft/hidden-b/complete-h-arco.png",
"group": "draft-hidden-b",
"use": "아르코이리스 — 호로 해방(무지개) · backdrop sky + weather/aurora 세 겹(빨강·초록·파랑)",
"date": "",
"quote": "",
"how": "custom/icon-hd2-complete-h-arco",
"path": "docs/design/icon-draft/hidden-b/png/complete-h-arco.png"
},
{
"file": "complete-s-mangyeong.png",
"src": "draft/hidden-b/complete-s-mangyeong.png",
"group": "draft-hidden-b",
"use": "만화경 (만해 천변만화경) — 사신 해방 · holy/sunburst 무지개빛 12갈래 빛살",
"date": "",
"quote": "",
"how": "custom/icon-hd2-complete-s-mangyeong",
"path": "docs/design/icon-draft/hidden-b/png/complete-s-mangyeong.png"
},
{
"file": "complete-h-4el.png",
"src": "draft/hidden-b/complete-h-4el.png",
"group": "draft-hidden-b",
"use": "4속성 (호로) — water/water-orb 네 개 — 불·물·흙·뇌 구슬",
"date": "",
"quote": "",
"how": "custom/icon-hd2-complete-h-4el",
"path": "docs/design/icon-draft/hidden-b/png/complete-h-4el.png"
},
{
"file": "complete-s-4el.png",
"src": "draft/hidden-b/complete-s-4el.png",
"group": "draft-hidden-b",
"use": "4속성 (사신) — projectiles/laser-bolt 네 줄기 칼빛이 한 점에서 엇갈림 — 불·물·흙·뇌",
"date": "",
"quote": "",
"how": "custom/icon-hd2-complete-s-4el",
"path": "docs/design/icon-draft/hidden-b/png/complete-s-4el.png"
},
{
"file": "void-h-nada.png",
"src": "draft/hidden-b/void-h-nada.png",
"group": "draft-hidden-b",
"use": "나다 — 호로 해방(무) · shadow/void-orb 먹빛 — 모든 걸 삼키는 구멍",
"date": "",
"quote": "",
"how": "custom/icon-hd2-void-h-nada",
"path": "docs/design/icon-draft/hidden-b/png/void-h-nada.png"
},
{
"file": "void-s-gonghwa.png",
"src": "draft/hidden-b/void-s-gonghwa.png",
"group": "draft-hidden-b",
"use": "공화 (만해 적화) — 사신 해방(空花) · weather/clouds 달밤 + weather/cherry-blossoms 잿빛 꽃잎",
"date": "",
"quote": "",
"how": "custom/icon-hd2-void-s-gonghwa",
"path": "docs/design/icon-draft/hidden-b/png/void-s-gonghwa.png"
},
{
"file": "void-h-jeongmak.png",
"src": "draft/hidden-b/void-h-jeongmak.png",
"group": "draft-hidden-b",
"use": "허무 (호로) · 적막 — 허무→적막 블록 · spawn/disintegrate 흩어져 사라지는 형체",
"date": "",
"quote": "",
"how": "custom/icon-hd2-void-h-jeongmak",
"path": "docs/design/icon-draft/hidden-b/png/void-h-jeongmak.png"
},
{
"file": "void-s-jeokhwa.png",
"src": "draft/hidden-b/void-s-jeokhwa.png",
"group": "draft-hidden-b",
"use": "허무 (사신) — nature/healing-bloom 빛 빠진 잿빛 꽃 — 피었다 흩어짐",
"date": "",
"quote": "",
"how": "custom/icon-hd2-void-s-jeokhwa",
"path": "docs/design/icon-draft/hidden-b/png/void-s-jeokhwa.png"
},
{
"file": "item-onigiri.png",
"src": "draft/food/item-onigiri.png",
"group": "draft-food",
"use": "주먹밥 — 음식 — 쌀알 결·김 띠·깨, 반짝임",
"date": "",
"quote": "",
"how": "custom/item-onigiri",
"path": "docs/design/icon-draft/food/png/item-onigiri.png",
"anim": "draft/food/item-onigiri.gif",
"animPath": "/home/user/bleach-hollow-Ascension/docs/design/icon-draft/food/gif/item-onigiri.gif"
},
{
"file": "item-sweetpotato.png",
"src": "draft/food/item-sweetpotato.png",
"group": "draft-food",
"use": "군고구마 — 음식 — 쪼갠 단면에서 김",
"date": "",
"quote": "",
"how": "custom/item-sweetpotato",
"path": "docs/design/icon-draft/food/png/item-sweetpotato.png",
"anim": "draft/food/item-sweetpotato.gif",
"animPath": "/home/user/bleach-hollow-Ascension/docs/design/icon-draft/food/gif/item-sweetpotato.gif"
},
{
"file": "item-meat.png",
"src": "draft/food/item-meat.png",
"group": "draft-food",
"use": "구운 고기 — 음식 — 석쇠 자국·기름 반짝임",
"date": "",
"quote": "",
"how": "custom/item-meat",
"path": "docs/design/icon-draft/food/png/item-meat.png",
"anim": "draft/food/item-meat.gif",
"animPath": "/home/user/bleach-hollow-Ascension/docs/design/icon-draft/food/gif/item-meat.gif"
},
{
"file": "item-stew.png",
"src": "draft/food/item-stew.png",
"group": "draft-food",
"use": "전골 — 음식 — 끓는 국물·건더기·김",
"date": "",
"quote": "",
"how": "custom/item-stew",
"path": "docs/design/icon-draft/food/png/item-stew.png",
"anim": "draft/food/item-stew.gif",
"animPath": "/home/user/bleach-hollow-Ascension/docs/design/icon-draft/food/gif/item-stew.gif"
},
{
"file": "item-tea.png",
"src": "draft/food/item-tea.png",
"group": "draft-food",
"use": "찻잔 — 음식 — 받침·초록 차·김",
"date": "",
"quote": "",
"how": "custom/item-tea",
"path": "docs/design/icon-draft/food/png/item-tea.png",
"anim": "draft/food/item-tea.gif",
"animPath": "/home/user/bleach-hollow-Ascension/docs/design/icon-draft/food/gif/item-tea.gif"
},
{
"file": "item-elixir.png",
"src": "draft/food/item-elixir.png",
"group": "draft-food",
"use": "영약 — 약품 — pixelfx 포션 병을 64칸으로(출렁·거품, 색은 팔레트)",
"date": "",
"quote": "",
"how": "custom/item-elixir",
"path": "docs/design/icon-draft/food/png/item-elixir.png",
"anim": "draft/food/item-elixir.gif",
"animPath": "/home/user/bleach-hollow-Ascension/docs/design/icon-draft/food/gif/item-elixir.gif"
},
{
"file": "item-iv.png",
"src": "draft/food/item-iv.png",
"group": "draft-food",
"use": "링거 — 약품 — 수액 팩·관·떨어지는 방울",
"date": "",
"quote": "",
"how": "custom/item-iv",
"path": "docs/design/icon-draft/food/png/item-iv.png",
"anim": "draft/food/item-iv.gif",
"animPath": "/home/user/bleach-hollow-Ascension/docs/design/icon-draft/food/gif/item-iv.gif"
},
{
"file": "item-pill.png",
"src": "draft/food/item-pill.png",
"group": "draft-food",
"use": "알약 — 약품 — 반반 캡슐 + 정제",
"date": "",
"quote": "",
"how": "custom/item-pill",
"path": "docs/design/icon-draft/food/png/item-pill.png",
"anim": "draft/food/item-pill.gif",
"animPath": "/home/user/bleach-hollow-Ascension/docs/design/icon-draft/food/gif/item-pill.gif"
}
];
