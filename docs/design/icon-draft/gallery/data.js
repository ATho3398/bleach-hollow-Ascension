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
