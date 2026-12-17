# 튜토리얼 대사 (네루) — 고치는 법

게임 안 튜토리얼·첫 안내 카드에서 네루가 하는 말은 전부 **`src/data/tutorial/lines.json`** 한 파일에 있습니다. 순서 = 게임에서 나오는 순서.

## 고치는 법 (5단계)

1. 파일 열기: https://github.com/atho3398/bleach-hollow-Ascension/blob/main/src/data/tutorial/lines.json
2. 오른쪽 위 **연필 아이콘**(Edit this file)을 누릅니다.
3. 고칠 줄의 **`"text": "…"`** 따옴표 안 글자만 고칩니다. (`id`·`when` 은 그대로, `{중괄호}` 는 종족마다 바뀌는 이름이라 지우지 않기, `\n` = 줄바꿈, 문장 안에 큰따옴표 `"` 는 쓰지 않기)
4. 오른쪽 위 **Commit changes** → 한 번 더 **Commit changes**.
5. 몇 분 뒤(GitHub Actions 배포가 끝나면) 게임에 반영됩니다. 글자를 비우거나 따옴표를 깨뜨리면 검사가 막아서 배포되지 않고 이전 게임이 그대로 남습니다 — 그때는 Actions 탭의 빨간 표시를 알려 주세요.

- 종족(호로/사신)마다 다른 이름은 `{nestName}`(둥지/대원실)처럼 중괄호가 알아서 바꿉니다. 조사 `(이)에유`·`을(를)`·`(으)로` 도 앞 글자에 맞게 자동으로 바뀝니다.
- 이 아래 표는 확인용 사본입니다. 게임은 `lines.json` 만 읽습니다(표가 옛 글자여도 게임엔 영향 없음, 개발 세션이 `npm run tutorial:doc` 으로 다시 만듭니다).

## 대사 전체 (201줄)

| id | 언제 나오나 | 대사 |
|---|---|---|
| `welcome.title` | 새 게임 첫 진입 · 홈 안내 앞 네루 환영 인사 제목 | 어서 와유~~! |
| `welcome.body` | 새 게임 첫 진입 · 홈 안내 앞 네루 환영 인사 본문 | 만나서 진짜 반가워유~~!<br>앞으로 이 네루가 하나하나 알려 줄게유!<br>같이 {nestName}부터 둘러봐유! |
| `home.intro.title` | 처음 켰을 때 둥지 안내 · 1장(방·상태·체력) 제목 | {nestName} |
| `home.intro.body` | 처음 켰을 때 둥지 안내 · 1장(방·상태·체력) 본문 | 여기가 바로 {nestName}(이)에유!<br>위에는 배부름·컨디션·{riskGaugeName}이(가) 표시돼유. 체력은 지금 상태 그대로 모험에 가져가구유! |
| `home.care.title` | 처음 켰을 때 둥지 안내 · 돌보기 카드 제목 | 잘 돌봐 줘유! |
| `home.care.body` | 처음 켰을 때 둥지 안내 · 돌보기 카드 본문 | {careNames}(으)로 돌봐 주는 거예유!<br>캐릭터를 톡 누르면 말을 걸어서 교감이 올라유! |
| `home.go.title` | 처음 켰을 때 둥지 안내 · 마지막 장(첫 모험 떠나기) 제목 | 첫 모험이에유! |
| `home.go.body` | 처음 켰을 때 둥지 안내 · 마지막 장(첫 모험 떠나기) 본문 | 자아~~! 이제 모험을 떠나 봐유! |
| `home.go.step1` | 처음 켰을 때 둥지 안내 · 마지막 장(첫 모험 떠나기) 따라 하기 1단계 | 이제 모험을 떠나 봐유!<br>{outsideName}(으)로 나가 봐유! |
| `home.go.step2` | 처음 켰을 때 둥지 안내 · 마지막 장(첫 모험 떠나기) 따라 하기 2단계 | {worldName} 지도예유!<br>{adventureName}(으)로 떠나 봐유! |
| `first-run.walk.title` | 첫 모험 출발 제목 | 첫 모험이에유! |
| `first-run.walk.body` | 첫 모험 출발 본문 | 모험을 떠나 길을 가다 보면 적이 나타나유.<br>적과 마주치면 바로 전투가 시작된다구유! |
| `first-junction.junction.title` | 첫 모험 · 미로 갈림길 처음 제목 | 갈림길이에유! |
| `first-junction.junction.body` | 첫 모험 · 미로 갈림길 처음 본문 | 가끔 이렇게 갈림길이 나와유.<br>어느 길로 가느냐에 따라 나오는 타일이 달라져유.<br>어디로 갈지 골라 봐유! |
| `battle-script.auto-intro.title` | 첫 전투(각본 전투) 설명 카드 · 1/8장 제목 | 자동 공격이에유! |
| `battle-script.auto-intro.body` | 첫 전투(각본 전투) 설명 카드 · 1/8장 본문 | 일반 공격은 자동이에유!<br>아무것도 안 눌러도 알아서 적을 공격한다구유! |
| `battle-script.guard-now.title` | 첫 전투(각본 전투) 설명 카드 · 2/8장 제목 | 강공격이 와유! |
| `battle-script.guard-now.body` | 첫 전투(각본 전투) 설명 카드 · 2/8장 본문 | 으아아~~! 적의 강공격 게이지가 꽉 찼어유!<br>얼른 {roleNames.guard}을(를) 눌러 봐유! |
| `battle-script.guard-ok.title` | 첫 전투(각본 전투) 설명 카드 · 3/8장 제목 | {roleNames.guard} 성공이에유! |
| `battle-script.guard-ok.body` | 첫 전투(각본 전투) 설명 카드 · 3/8장 본문 | 우와아~~! 강공격을 막았어유!<br>강적의 강공격도 때를 맞춰 {roleNames.guard}(으)로 막을 수 있다구유! |
| `battle-script.hurt.title` | 첫 전투(각본 전투) 설명 카드 · 4/8장 제목 | 큰일 났어유~~! |
| `battle-script.hurt.body` | 첫 전투(각본 전투) 설명 카드 · 4/8장 본문 | 막았는데도 강공격이 계속 몰아쳐서 체력이 얼마 안 남았어유!<br>얼른 블록 스킬을 써서 적을 쓰러뜨려 봐유! |
| `battle-script.nice.title` | 첫 전투(각본 전투) 설명 카드 · 5/8장 제목 | 잘했어유~~! |
| `battle-script.nice.body` | 첫 전투(각본 전투) 설명 카드 · 5/8장 본문 | 블록 스킬을 아주 잘 썼어유! |
| `battle-script.lib-now.title` | 첫 전투(각본 전투) 설명 카드 · 6/8장 제목 | {libName} |
| `battle-script.lib-now.body` | 첫 전투(각본 전투) 설명 카드 · 6/8장 본문 | {libName} 게이지가 꽉 찼어유! 캐릭터 주위가 빛나면 {libName}을(를) 쓸 수 있어유.<br>캐릭터를 눌러서 {libName}해 봐유! |
| `battle-script.lib-explain.title` | 첫 전투(각본 전투) 설명 카드 · 7/8장 제목 | {libName} 중이에유! |
| `battle-script.lib-explain.body` | 첫 전투(각본 전투) 설명 카드 · 7/8장 본문 | {libName}하면 블록이 더 빨리 나와유!<br>4단계 뒤에 {ascName}까지 마쳐서 {libFullName}이(가) 되면 공격 속도도 빨라지고 진화체만의 효과도 생겨유! |
| `battle-script.chain-use.title` | 첫 전투(각본 전투) 설명 카드 · 8/8장 제목 | {chainName} |
| `battle-script.chain-use.body` | 첫 전투(각본 전투) 설명 카드 · 8/8장 본문 | 같은 블록이 모이면 {chainName}이(가) 발동해서 더 강한 공격이 나가유! (최대 {chainMax}개)<br>{chainMax}{chainName} 블록을 써 봐유! |
| `battle.tray.title` | 전투 설명 카드(도움말 다시 보기) · 1/4장 제목 | 블록 바를 톡 눌러유! |
| `battle.tray.body` | 전투 설명 카드(도움말 다시 보기) · 1/4장 본문 | 전투는 알아서 진행돼유! 블록 바 {trayCapacity}칸에 생기는 블록은 톡 눌러서 쓰는 거예유.<br>색깔이랑 아이콘을 보면 무슨 역할인지 알 수 있어유(아래 예시를 봐유!). |
| `battle.try.title` | 전투 설명 카드(도움말 다시 보기) · 2/4장 제목 | 블록 하나 써 봐유! |
| `battle.try.body` | 전투 설명 카드(도움말 다시 보기) · 2/4장 본문 | 이제 전투가 다시 시작돼유! 블록을 하나 눌러 봐유.<br>블록이 3개 모이면 [다음]이 열린다구유! |
| `battle.try.done` | 전투 설명 카드(도움말 다시 보기) · 2/4장 해낸 뒤 본문 | 블록을 썼네유!<br>블록이 3개 모이면 [다음]을 눌러유. |
| `battle.chain.title` | 전투 설명 카드(도움말 다시 보기) · 3/4장 제목 | 같은 블록을 붙여 {chainName}! |
| `battle.chain.body` | 전투 설명 카드(도움말 다시 보기) · 3/4장 본문 | 똑같은 블록이 나란히 붙어 있을 때 누르면 한꺼번에 발동해서 {chainName}이(가) 돼유! (최대 {chainMax})<br>강공격 예고가 뜨면 맞기 직전에 {roleNames.guard} 버튼으로 막아유! {roleNames.guard} 게이지가 꽉 차야 누를 수 있고, {guardSeconds}초 동안만 막아 준다구유. {voidBlockName}은(는) 블록 자리만 차지하는 손해 블록이에유. 피해는 일반 공격 수준이고, 쓰면 {riskGaugeName}도 올라가유! |
| `battle.liberation.title` | 전투 설명 카드(도움말 다시 보기) · 4/4장 제목 | {liberation.baseName}, 그리고 {absorbActionName}(이)에유! |
| `battle.liberation.body` | 전투 설명 카드(도움말 다시 보기) · 4/4장 본문 | {liberation.baseName} 게이지가 차면 아우라가 뿜어져 나오는 캐릭터를 눌러 해방해유! {tier4}에 {ascensionName}까지 클리어하면 {liberation.name}(으)로 바뀌어유.<br>전투에서 이기면 {absorbActionName}할 수 있어유. 나머지는 [?] 도움말에서 다시 볼 수 있구유! |
| `first-absorb.absorb.title` | 첫 모험 · 첫 흡수 화면 · 1/6장 제목 | {absorbActionName} |
| `first-absorb.absorb.body` | 첫 모험 · 첫 흡수 화면 · 1/6장 본문 | 적을 쓰러뜨리면 {absorbActionName}해서 더 강해질 수 있어유!<br>{absorbActionName}에는 네 가지 방법이 있거든유.<br>하나씩 살펴봐유! |
| `first-absorb.mode-both.title` | 첫 모험 · 첫 흡수 화면 · 2/6장 제목 | {absorbModeNames.both} |
| `first-absorb.mode-both.body` | 첫 모험 · 첫 흡수 화면 · 2/6장 본문 | 블록도 얻고 능력치도 얻어유! |
| `first-absorb.mode-trait.title` | 첫 모험 · 첫 흡수 화면 · 3/6장 제목 | {absorbModeNames.trait} |
| `first-absorb.mode-trait.body` | 첫 모험 · 첫 흡수 화면 · 3/6장 본문 | 블록만 얻고, 그 속성 쪽으로 성장해유! |
| `first-absorb.mode-stat.title` | 첫 모험 · 첫 흡수 화면 · 4/6장 제목 | {absorbModeNames.stat} |
| `first-absorb.mode-stat.body` | 첫 모험 · 첫 흡수 화면 · 4/6장 본문 | 블록은 안 얻는 대신 능력치를 두 배로 얻어유! |
| `first-absorb.mode-none.title` | 첫 모험 · 첫 흡수 화면 · 5/6장 제목 | {absorbModeNames.none} |
| `first-absorb.mode-none.body` | 첫 모험 · 첫 흡수 화면 · 5/6장 본문 | 아무것도 얻지 않고 그냥 놓아주는 거예유. |
| `first-absorb.practice.title` | 첫 모험 · 첫 흡수 화면 · 6/6장 제목 | 첫 {absorbActionName}(이)에유! |
| `first-absorb.practice.body` | 첫 모험 · 첫 흡수 화면 · 6/6장 본문 | 각 방법을 누르면 위 칸에 자세한 설명이 나와유.<br>하나 골라서 이 버튼을 누르고 {absorbActionName}해 봐유! |
| `wound.1.title` | 첫 흡수 뒤 치명상 화면 제목 | 겨우 이겼어유~~! |
| `wound.1.body` | 첫 흡수 뒤 치명상 화면 본문 | 겨우 쓰러뜨렸는디유, 치명상을 입었어유!<br>으아아~~! 이대로는 위험해유! |
| `recover.dying.title` | 빈사로 돌아온 뒤 회복 안내(구급상자 → 온천 → 먹이) · 1/5장 제목 | 으아아~~! 빈사예유! |
| `recover.dying.body` | 빈사로 돌아온 뒤 회복 안내(구급상자 → 온천 → 먹이) · 1/5장 본문 | 치명상을 입어서 빈사가 됐어유! 이대로 두면 죽어유~~!!<br>구급상자가 들어왔으니 얼른 {chestName}을(를) 열어 봐유! |
| `recover.cure.title` | 빈사로 돌아온 뒤 회복 안내(구급상자 → 온천 → 먹이) · 2/5장 제목 | 구급상자예유! |
| `recover.cure.body` | 빈사로 돌아온 뒤 회복 안내(구급상자 → 온천 → 먹이) · 2/5장 본문 | 얼른 구급상자를 써 봐유! |
| `recover.cure.done` | 빈사로 돌아온 뒤 회복 안내(구급상자 → 온천 → 먹이) · 2/5장 해낸 뒤 본문 | 휴우~~! 빈사가 풀렸어유! |
| `recover.cure.step1` | 빈사로 돌아온 뒤 회복 안내(구급상자 → 온천 → 먹이) · 2/5장 따라 하기 1단계 | 얼른 구급상자를 써 봐유! |
| `recover.cure.step2` | 빈사로 돌아온 뒤 회복 안내(구급상자 → 온천 → 먹이) · 2/5장 따라 하기 2단계 | 얼른 구급상자를 써 봐유! |
| `recover.to-spa.title` | 빈사로 돌아온 뒤 회복 안내(구급상자 → 온천 → 먹이) · 3/5장 제목 | {spaName} |
| `recover.to-spa.body` | 빈사로 돌아온 뒤 회복 안내(구급상자 → 온천 → 먹이) · 3/5장 본문 | 빈사는 풀렸는디유, 체력은 아직 그대로예유.<br>{spaName}에서 체력을 회복해 봐유! |
| `recover.to-spa.done` | 빈사로 돌아온 뒤 회복 안내(구급상자 → 온천 → 먹이) · 3/5장 해낸 뒤 본문 | 체력이 꽉 찼어유~~! |
| `recover.to-spa.step1` | 빈사로 돌아온 뒤 회복 안내(구급상자 → 온천 → 먹이) · 3/5장 따라 하기 1단계 | 빈사는 풀렸는디유, 체력은 아직 그대로예유.<br>{spaName}에서 체력을 회복해 봐유! |
| `recover.to-spa.step2` | 빈사로 돌아온 뒤 회복 안내(구급상자 → 온천 → 먹이) · 3/5장 따라 하기 2단계 | {spaName}(으)로 가 봐유! |
| `recover.to-spa.step3` | 빈사로 돌아온 뒤 회복 안내(구급상자 → 온천 → 먹이) · 3/5장 따라 하기 3단계 | 체력이 차오르고 있어유! |
| `recover.fullness.title` | 빈사로 돌아온 뒤 회복 안내(구급상자 → 온천 → 먹이) · 4/5장 제목 | {fullnessName} |
| `recover.fullness.body` | 빈사로 돌아온 뒤 회복 안내(구급상자 → 온천 → 먹이) · 4/5장 본문 | {spaName}에서 쉬는 동안 배가 꺼져서 {fullnessName}이(가) {fullnessNow}(으)로 줄었어유.<br>{fullnessName}이(가) 낮으면 컨디션도 떨어져유. {nestActionsShort.feed}(으)로 채워 줘유! |
| `recover.feed.title` | 빈사로 돌아온 뒤 회복 안내(구급상자 → 온천 → 먹이) · 5/5장 제목 | {nestActionsShort.feed} |
| `recover.feed.body` | 빈사로 돌아온 뒤 회복 안내(구급상자 → 온천 → 먹이) · 5/5장 본문 | 튜토리얼용 {foodName}을(를) 받았어유! 먹이면 {fullnessName}이(가) 꽉 차유.<br>{foodName}을(를) 먹여 봐유! |
| `recover.feed.done` | 빈사로 돌아온 뒤 회복 안내(구급상자 → 온천 → 먹이) · 5/5장 해낸 뒤 본문 | 이제 배가 든든해유~~! |
| `recover.feed.step1` | 빈사로 돌아온 뒤 회복 안내(구급상자 → 온천 → 먹이) · 5/5장 따라 하기 1단계 | 튜토리얼용 {foodName}을(를) 받았어유! 먹이면 {fullnessName}이(가) 꽉 차유.<br>{foodName}을(를) 먹여 봐유! |
| `recover.feed.step2` | 빈사로 돌아온 뒤 회복 안내(구급상자 → 온천 → 먹이) · 5/5장 따라 하기 2단계 | 튜토리얼용 {foodName}을(를) 받았어유! 먹이면 {fullnessName}이(가) 꽉 차유.<br>{foodName}을(를) 먹여 봐유! |
| `first-run-room.next.title` | 첫 모험에서 돌아온 뒤 방 제목 | 다음엔 뭘 할까유? |
| `first-run-room.next.body` | 첫 모험에서 돌아온 뒤 방 본문 | {nestActionsShort.feed}을(를) 챙기고 {room.props.altar}의 훈련 인형으로 몸도 좀 풀어유! 그러고 나서 다시 모험을 떠나 봐유! |
| `tile-intro.tiles.title` | 타일 해금 안내 · 1/5장 제목 | 지형 타일이 열렸어유! |
| `tile-intro.tiles.body` | 타일 해금 안내 · 1/5장 본문 | {tier2}이(가) 돼서 지형 타일을 {starterCount}장 받았어유!<br>모험에 가져가면 그 종류의 특수 방이 더 잘 나온다구유. |
| `tile-intro.tiles.step1` | 타일 해금 안내 · 1/5장 따라 하기 1단계 | {tier2}이(가) 돼서 지형 타일을 {starterCount}장 받았어유!<br>[{room.props.chest}]을(를) 열어 봐유! |
| `tile-intro.tiles.step2` | 타일 해금 안내 · 1/5장 따라 하기 2단계 | [타일] 탭을 눌러 봐유! |
| `tile-intro.kinds.title` | 타일 해금 안내 · 2/5장 제목 | 어떤 타일이 있을까유? |
| `tile-intro.kinds.body` | 타일 해금 안내 · 2/5장 본문 | [{tile.prey}]은(는) 적 방, [{tile.elite}]은(는) 강적 방, [{tile.rest}]은(는) 휴식 방이 더 잘 나오게 해 줘유.<br>타일이 없어도 특수 방은 나온다구유! |
| `tile-intro.kinds.step1` | 타일 해금 안내 · 2/5장 따라 하기 1단계 | [{room.props.chest}]을(를) 열어 봐유! |
| `tile-intro.kinds.step2` | 타일 해금 안내 · 2/5장 따라 하기 2단계 | [타일] 탭을 눌러 봐유! |
| `tile-intro.synth.title` | 타일 해금 안내 · 3/5장 제목 | 타일을 합쳐 봐유! |
| `tile-intro.synth.body` | 타일 해금 안내 · 3/5장 본문 | 같은 타일 {synthCost}장을 모으면 더 좋은 타일 1장으로 합성할 수 있어유.<br>{room.props.chest}의 [타일] 탭에서 [합성]을 눌러유! |
| `tile-intro.synth.step1` | 타일 해금 안내 · 3/5장 따라 하기 1단계 | 같은 타일 {synthCost}장으로 더 좋은 타일을 만들어 봐유!<br>[{room.props.chest}]을(를) 열어 봐유! |
| `tile-intro.synth.step2` | 타일 해금 안내 · 3/5장 따라 하기 2단계 | [타일] 탭을 눌러 봐유! |
| `tile-intro.synth.step3` | 타일 해금 안내 · 3/5장 따라 하기 3단계 | 같은 타일 {synthCost}장으로 더 좋은 타일을 만들어 봐유!<br>[합성]을 눌러 봐유! |
| `tile-intro.synth.step4` | 타일 해금 안내 · 3/5장 따라 하기 4단계 | 같은 타일을 {synthCost}번 눌러서 재료 칸을 채워 봐유! |
| `tile-intro.synth.step5` | 타일 해금 안내 · 3/5장 따라 하기 5단계 | [합성]을 눌러 봐유! |
| `tile-intro.result.title` | 타일 해금 안내 · 4/5장 제목 | 합성이 됐어유! |
| `tile-intro.result.body` | 타일 해금 안내 · 4/5장 본문 | 합성한 타일은 이름 뒤에 +가 붙고 효과도 더 강해져유! |
| `tile-intro.result.step1` | 타일 해금 안내 · 4/5장 따라 하기 1단계 | [{room.props.chest}]을(를) 열어 봐유! |
| `tile-intro.result.step2` | 타일 해금 안내 · 4/5장 따라 하기 2단계 | [타일] 탭을 눌러 봐유! |
| `tile-intro.result.step3` | 타일 해금 안내 · 4/5장 따라 하기 3단계 | 새 타일이 생겼어유!<br>창을 닫고 가진 타일에서 확인해 봐유! |
| `tile-intro.result.step4` | 타일 해금 안내 · 4/5장 따라 하기 4단계 | 합성한 타일은 이름 뒤에 +가 붙고 효과도 더 강해져유! |
| `tile-intro.place.title` | 타일 해금 안내 · 5/5장 제목 | 타일을 챙겨 가유! |
| `tile-intro.place.body` | 타일 해금 안내 · 5/5장 본문 | 모험 스테이지 창의 타일 칸에서 가져갈 타일을 골라유.<br>챙겨 간 타일은 출발할 때 사라지니까 조심해유! |
| `tile-intro.place.step1` | 타일 해금 안내 · 5/5장 따라 하기 1단계 | [{room.props.chest}]을(를) 열어 봐유! |
| `tile-intro.place.step2` | 타일 해금 안내 · 5/5장 따라 하기 2단계 | [타일] 탭을 눌러 봐유! |
| `tile-draw.draw.title` | 타일 뽑기 안내 · 1/2장 제목 | 새 타일이에유! |
| `tile-draw.draw.body` | 타일 뽑기 안내 · 1/2장 본문 | 뽑은 타일은 가방에 들어가유.<br>다음 모험 때 챙겨 가 봐유! |
| `tile-draw.special.title` | 타일 뽑기 안내 · 2/2장 제목 | 뽑기 타일이에유! |
| `tile-draw.special.body` | 타일 뽑기 안내 · 2/2장 본문 | 뽑기에서만 나오는 특별한 타일도 있다구유! |
| `wanderer-intro.go.title` | 우라하라(떠돌이 상인) 첫 마주침 · 1/2장 제목 | {wanderer}이(가) {marketName}에 왔어유! |
| `wanderer-intro.go.body` | 우라하라(떠돌이 상인) 첫 마주침 · 1/2장 본문 | 모험 중에 {wanderer}과(와) 마주치면 그때부터 {wandererMinutes}분 동안 {marketName}에 머물러유. |
| `wanderer-intro.go.step1` | 우라하라(떠돌이 상인) 첫 마주침 · 1/2장 따라 하기 1단계 | 모험 중에 {wanderer}과(와) 마주치면 그때부터 {wandererMinutes}분 동안 {marketName}에 와 있어유!<br>{worldmap.name}(으)로 나가 봐유! |
| `wanderer-intro.go.step2` | 우라하라(떠돌이 상인) 첫 마주침 · 1/2장 따라 하기 2단계 | {marketName}(으)로 가 봐유! |
| `wanderer-intro.go.step3` | 우라하라(떠돌이 상인) 첫 마주침 · 1/2장 따라 하기 3단계 | {wanderer}을(를) 누르면 품목 창이 열려유! |
| `wanderer-intro.shop.title` | 우라하라(떠돌이 상인) 첫 마주침 · 2/2장 제목 | {wanderer}의 물건이에유! |
| `wanderer-intro.shop.body` | 우라하라(떠돌이 상인) 첫 마주침 · 2/2장 본문 | 기본 상점에는 없는 물건을 팔아유! 이번엔 첫 방문이라 모든 품목이 반값이라구유!<br>시간이 다 되면 떠나 버려유. 남은 시간은 오른쪽 위 칩을 보면 알 수 있어유! |
| `unlock-battle-item.open.title` | 전투 소모품 해금 안내 · 1/2장 제목 | {battleSlotName} 칸이 열렸어유! |
| `unlock-battle-item.open.body` | 전투 소모품 해금 안내 · 1/2장 본문 | {battleItemTier}이(가) 돼서 {battleSlotName} 칸이 열렸어유!<br>{room.props.chest}의 [{gearTitle}] 탭에서 회복 물건 같은 소모품을 넣어 둬유. |
| `unlock-battle-item.open.step1` | 전투 소모품 해금 안내 · 1/2장 따라 하기 1단계 | {battleItemTier}이(가) 돼서 {battleSlotName} 칸이 열렸어유!<br>[{room.props.chest}]을(를) 열어 봐유! |
| `unlock-battle-item.open.step2` | 전투 소모품 해금 안내 · 1/2장 따라 하기 2단계 | [{gearTitle}] 탭을 눌러 봐유! |
| `unlock-battle-item.use.title` | 전투 소모품 해금 안내 · 2/2장 제목 | 소모품을 써 봐유! |
| `unlock-battle-item.use.body` | 전투 소모품 해금 안내 · 2/2장 본문 | 넣어 둔 소모품은 전투 중이나 모험 길에서 [소모품] 버튼으로 쓸 수 있어유.<br>칸이 비어 있으면 모험을 떠날 때 가진 소모품으로 알아서 채워 줘유! |
| `unlock-battle-item.use.step1` | 전투 소모품 해금 안내 · 2/2장 따라 하기 1단계 | [{room.props.chest}]을(를) 열어 봐유! |
| `unlock-battle-item.use.step2` | 전투 소모품 해금 안내 · 2/2장 따라 하기 2단계 | [{gearTitle}] 탭을 눌러 봐유! |
| `unlock-gear.open.title` | 장비 해금 안내 · 1/3장 제목 | 장비가 열렸어유! |
| `unlock-gear.open.body` | 장비 해금 안내 · 1/3장 본문 | {tier3}이(가) 돼서 낡은 방어구를 받았어유!<br>{room.props.chest}을(를) 눌러서 [{gearTitle}] 탭을 열어 봐유. |
| `unlock-gear.wear.title` | 장비 해금 안내 · 2/3장 제목 | 장비를 입어 봐유! |
| `unlock-gear.wear.body` | 장비 해금 안내 · 2/3장 본문 | 장비를 누르고 [착용]을 눌러서 낡은 방어구를 끼워 봐유!<br>장비는 모험 중에 떨어지기도 하고, {market.name}의 장비 상점에서도 살 수 있어유. |
| `unlock-gear.enhance.title` | 장비 해금 안내 · 3/3장 제목 | 더 강하게 만들어유! |
| `unlock-gear.enhance.body` | 장비 해금 안내 · 3/3장 본문 | 장비를 강화하면 능력치가 더 올라가유! 고유 무기는 가방의 무기 탭에서 손잡이·코등이·칼날을 따로따로 강화하고, 각인 칸에 각인석을 박는 거예유.<br>모험 중에는 장비를 못 바꾸니까 떠나기 전에 꼭 챙겨유! |
| `unlock-instinct.open.title` | 수련(본능) 해금 안내 · 1/2장 제목 | {training.title}이(가) 열렸어유! |
| `unlock-instinct.open.body` | 수련(본능) 해금 안내 · 1/2장 본문 | {tier4}이(가) 돼서 이제 {training.title}을(를) 할 수 있어유!<br>{room.props.altar}에서 [{training.title}]을(를) 골라유. |
| `unlock-instinct.open.step1` | 수련(본능) 해금 안내 · 1/2장 따라 하기 1단계 | {tier4}이(가) 돼서 이제 {training.title}을(를) 할 수 있어유!<br>[{room.props.altar}]을(를) 눌러 봐유! |
| `unlock-instinct.open.step2` | 수련(본능) 해금 안내 · 1/2장 따라 하기 2단계 | [{training.title}]을(를) 골라 봐유! |
| `unlock-instinct.play.title` | 수련(본능) 해금 안내 · 2/2장 제목 | 수련을 해 봐유! |
| `unlock-instinct.play.body` | 수련(본능) 해금 안내 · 2/2장 본문 | 수련권 1장으로 한 판 할 수 있어유. 이기면 수련치랑 노력치가 올라가유!<br>수련을 마치면 전투에서 쓰는 {liberation.name}이(가) 더 강해진다구유! |
| `unlock-instinct.play.step1` | 수련(본능) 해금 안내 · 2/2장 따라 하기 1단계 | [{room.props.altar}]을(를) 눌러 봐유! |
| `unlock-instinct.play.step2` | 수련(본능) 해금 안내 · 2/2장 따라 하기 2단계 | [{training.title}]을(를) 골라 봐유! |
| `unlock-rank.open.title` | 등급전 해금 안내 · 1/2장 제목 | {rankBattleName}이(가) 열렸어유! |
| `unlock-rank.open.body` | 등급전 해금 안내 · 1/2장 본문 | {tier4}이(가) 돼서 {rankBattleName}에 나갈 수 있어유!<br>{worldmap.name}의 {rankBattleName} 자리로 가 봐유. |
| `unlock-rank.open.step1` | 등급전 해금 안내 · 1/2장 따라 하기 1단계 | {tier4}이(가) 돼서 {rankBattleName}에 나갈 수 있어유!<br>[{room.props.outside}]을(를) 눌러 봐유! |
| `unlock-rank.open.step2` | 등급전 해금 안내 · 1/2장 따라 하기 2단계 | [{rankBattleName}](으)로 가 봐유! |
| `unlock-rank.challenge.title` | 등급전 해금 안내 · 2/2장 제목 | 도전해 봐유! |
| `unlock-rank.challenge.body` | 등급전 해금 안내 · 2/2장 본문 | 바로 위 순위의 상대에게 도전해서 이기면 그 자리를 차지할 수 있어유!<br>져도 모험을 한 번 다녀오면 다시 도전할 수 있구유. |
| `unlock-rank.challenge.step1` | 등급전 해금 안내 · 2/2장 따라 하기 1단계 | [{room.props.outside}]을(를) 눌러 봐유! |
| `unlock-rank.challenge.step2` | 등급전 해금 안내 · 2/2장 따라 하기 2단계 | [{rankBattleName}](으)로 가 봐유! |
| `unlock-weapon.open.title` | 무기 해금 안내 · 1/2장 제목 | 무기가 열렸어유! |
| `unlock-weapon.open.body` | 무기 해금 안내 · 1/2장 본문 | {room.props.chest}에 [무기] 탭이 생겼어유!<br>손잡이·코등이·칼날 세 부위를 골드랑 제련석으로 따로따로 강화할 수 있어유. |
| `unlock-weapon.open.step1` | 무기 해금 안내 · 1/2장 따라 하기 1단계 | [{room.props.chest}]에 [무기] 탭이 생겼어유!<br>[{room.props.chest}]을(를) 열어 봐유! |
| `unlock-weapon.open.step2` | 무기 해금 안내 · 1/2장 따라 하기 2단계 | [무기] 탭을 눌러 봐유! |
| `unlock-weapon.parts.title` | 무기 해금 안내 · 2/2장 제목 | 부위마다 효과가 달라유! |
| `unlock-weapon.parts.body` | 무기 해금 안내 · 2/2장 본문 | 손잡이는 공격속도랑 블록속도, 코등이는 장착 블록 확률, 칼날은 피해를 올려 줘유.<br>각인 칸 3개에 각인석을 박을 수 있구유, 강화랑 합성은 가방 소모품의 각인 칸에서 하는 거예유! |
| `unlock-weapon.parts.step1` | 무기 해금 안내 · 2/2장 따라 하기 1단계 | [{room.props.chest}]을(를) 열어 봐유! |
| `unlock-weapon.parts.step2` | 무기 해금 안내 · 2/2장 따라 하기 2단계 | [무기] 탭을 눌러 봐유! |
| `unlock-accessory.open.title` | 장신구 해금 안내 · 1/2장 제목 | 장신구가 열렸어유! |
| `unlock-accessory.open.body` | 장신구 해금 안내 · 1/2장 본문 | {ascension.name}을(를) 클리어해서 장신구 칸 3개가 열렸어유!<br>{room.props.chest}의 [{gearTitle}] 탭에서 장신구를 착용해유. |
| `unlock-accessory.open.step1` | 장신구 해금 안내 · 1/2장 따라 하기 1단계 | {ascension.name}을(를) 클리어해서 장신구 칸 3개가 열렸어유!<br>[{room.props.chest}]을(를) 열어 봐유! |
| `unlock-accessory.open.step2` | 장신구 해금 안내 · 1/2장 따라 하기 2단계 | [{gearTitle}] 탭을 눌러 봐유! |
| `unlock-accessory.wear.title` | 장신구 해금 안내 · 2/2장 제목 | 장신구를 껴 봐유! |
| `unlock-accessory.wear.body` | 장신구 해금 안내 · 2/2장 본문 | 장신구는 칸 3개에 하나씩 끼울 수 있어유.<br>방어구랑 함께 능력치를 올려 준다구유! |
| `unlock-accessory.wear.step1` | 장신구 해금 안내 · 2/2장 따라 하기 1단계 | [{room.props.chest}]을(를) 열어 봐유! |
| `unlock-accessory.wear.step2` | 장신구 해금 안내 · 2/2장 따라 하기 2단계 | [{gearTitle}] 탭을 눌러 봐유! |
| `unlock-smith.open.title` | 대장장이 해금 안내 · 1/2장 제목 | {smith}이(가) 열렸어유! |
| `unlock-smith.open.body` | 대장장이 해금 안내 · 1/2장 본문 | {ascension.name}을(를) 클리어해서 {marketName}의 {smith}이(가) 문을 열었어유!<br>장비 재료랑 골드로 전설 장비를 만들 수 있어유. |
| `unlock-smith.open.step1` | 대장장이 해금 안내 · 1/2장 따라 하기 1단계 | {ascension.name}을(를) 클리어해서 {smith}이(가) 문을 열었어유!<br>[{room.props.outside}]을(를) 눌러 봐유! |
| `unlock-smith.open.step2` | 대장장이 해금 안내 · 1/2장 따라 하기 2단계 | [{marketName}](으)로 가 봐유! |
| `unlock-smith.open.step3` | 대장장이 해금 안내 · 1/2장 따라 하기 3단계 | [{smith}]을(를) 눌러 봐유! |
| `unlock-smith.craft.title` | 대장장이 해금 안내 · 2/2장 제목 | 물건을 만들어 봐유! |
| `unlock-smith.craft.body` | 대장장이 해금 안내 · 2/2장 본문 | [장비 제작]에서는 전설 장비를, [소모품 제작]에서는 초기화권을 만들어유.<br>전설 장비 강화는 {room.props.chest}의 장비 상세 창에서 재료랑 골드로 하는 거예유! |
| `unlock-smith.craft.step1` | 대장장이 해금 안내 · 2/2장 따라 하기 1단계 | [{room.props.outside}]을(를) 눌러 봐유! |
| `unlock-smith.craft.step2` | 대장장이 해금 안내 · 2/2장 따라 하기 2단계 | [{marketName}](으)로 가 봐유! |
| `unlock-smith.craft.step3` | 대장장이 해금 안내 · 2/2장 따라 하기 3단계 | [{smith}]을(를) 눌러 봐유! |
| `unlock-pet.open.title` | 펫 해금 안내 · 1/2장 제목 | 펫이 생겼어유~~! |
| `unlock-pet.open.body` | 펫 해금 안내 · 1/2장 본문 | 처음 환생한 기념으로 펫 한 마리가 따라왔어유!<br>{room.props.chest}의 [펫] 탭에서 데려갈 펫을 골라유. |
| `unlock-pet.open.step1` | 펫 해금 안내 · 1/2장 따라 하기 1단계 | 처음 환생한 기념으로 펫 한 마리가 따라왔어유!<br>[{room.props.chest}]을(를) 열어 봐유! |
| `unlock-pet.open.step2` | 펫 해금 안내 · 1/2장 따라 하기 2단계 | [펫] 탭을 눌러 봐유! |
| `unlock-pet.fight.title` | 펫 해금 안내 · 2/2장 제목 | 같이 싸워유! |
| `unlock-pet.fight.body` | 펫 해금 안내 · 2/2장 본문 | 데려간 펫은 전투에서 같이 공격해 줘유!<br>함께 돈 바퀴가 쌓이면 친밀도가 올라서 효과도 더 커져유. |
| `unlock-pet.fight.step1` | 펫 해금 안내 · 2/2장 따라 하기 1단계 | [{room.props.chest}]을(를) 열어 봐유! |
| `unlock-pet.fight.step2` | 펫 해금 안내 · 2/2장 따라 하기 2단계 | [펫] 탭을 눌러 봐유! |
| `unlock-sortie.open.title` | 출격 해금 안내 · 1/2장 제목 | 출정품이 열렸어유! |
| `unlock-sortie.open.body` | 출격 해금 안내 · 1/2장 본문 | 처음 환생해서 출정품 칸이 열렸어유!<br>출정품은 모험에 챙겨 가는 물건이에유. |
| `unlock-sortie.open.step1` | 출격 해금 안내 · 1/2장 따라 하기 1단계 | 처음 환생해서 출정품 칸이 열렸어유!<br>[{room.props.chest}]을(를) 열어 봐유! |
| `unlock-sortie.open.step2` | 출격 해금 안내 · 1/2장 따라 하기 2단계 | [소모품] 탭을 눌러 봐유! |
| `unlock-sortie.open.step3` | 출격 해금 안내 · 1/2장 따라 하기 3단계 | [출정품]을 눌러 봐유! |
| `unlock-sortie.equip.title` | 출격 해금 안내 · 2/2장 제목 | 출정품을 챙겨유! |
| `unlock-sortie.equip.body` | 출격 해금 안내 · 2/2장 본문 | 출정품 칸에 끼워 둬유.<br>모험을 떠날 때 1개씩 알아서 쓰이고, 그 모험이 끝날 때까지 효과가 이어져유! |
| `unlock-sortie.equip.step1` | 출격 해금 안내 · 2/2장 따라 하기 1단계 | [{room.props.chest}]을(를) 열어 봐유! |
| `unlock-sortie.equip.step2` | 출격 해금 안내 · 2/2장 따라 하기 2단계 | [소모품] 탭을 눌러 봐유! |
| `unlock-sortie.equip.step3` | 출격 해금 안내 · 2/2장 따라 하기 3단계 | [출정품]을 눌러 봐유! |
| `hogyoku-appear.appear.title` | 붕옥 첫 등장 · 1/4장 제목 | 붕옥이 나타났어유! |
| `hogyoku-appear.appear.body` | 붕옥 첫 등장 · 1/4장 본문 | 스토리 모험 3챕터 보스를 쓰러뜨려서 붕옥을 얻었어유! |
| `hogyoku-appear.track.title` | 붕옥 첫 등장 · 2/4장 제목 | 두 번째 트랙이에유! |
| `hogyoku-appear.track.body` | 붕옥 첫 등장 · 2/4장 본문 | 붕옥이 다른 종족의 길을 열었어유! 같은 슬롯에서 새 캐릭터를 1단계부터 키울 수 있어유.<br>이름표 옆 버튼을 누르면 두 캐릭터를 바꿀 수 있구유! |
| `hogyoku-appear.tab.title` | 붕옥 첫 등장 · 3/4장 제목 | 이게 붕옥이에유! |
| `hogyoku-appear.tab.body` | 붕옥 첫 등장 · 3/4장 본문 | 방에 있는 붕옥을 누르면 붕옥 화면이 열려유. |
| `hogyoku-appear.tab.step1` | 붕옥 첫 등장 · 3/4장 따라 하기 1단계 | [붕옥]을 눌러 붕옥 화면을 열어 봐유! |
| `hogyoku-appear.develop.title` | 붕옥 첫 등장 · 4/4장 제목 | 붕옥을 개발해유! |
| `hogyoku-appear.develop.body` | 붕옥 첫 등장 · 4/4장 본문 | 지금은 개발 50%까지만 할 수 있어유! 사냥과 우라하라에게서 얻는 고순도 윤활제·혼백 여과기·영압 결정으로 세공·정제·주입을 각각 25강(개발 50%)까지 강화할 수 있어유. |
| `hogyoku-appear.develop.step1` | 붕옥 첫 등장 · 4/4장 따라 하기 1단계 | [붕옥]을 눌러 붕옥 화면을 열어 봐유! |
| `hogyoku-resonance.resonance.title` | 붕옥 공명 처음 · 1/2장 제목 | 붕옥이 공명해유! |
| `hogyoku-resonance.resonance.body` | 붕옥 공명 처음 · 1/2장 본문 | 두 캐릭터 모두 스토리 모험 3챕터 보스를 쓰러뜨렸어유!<br>이제 붕옥 개발 50~100%가 열렸어유! |
| `hogyoku-resonance.resonance.step1` | 붕옥 공명 처음 · 1/2장 따라 하기 1단계 | 두 캐릭터 모두 스토리 모험 3챕터 보스를 쓰러뜨렸어유!<br>[붕옥]을 눌러 봐유! |
| `hogyoku-resonance.fusion.title` | 붕옥 공명 처음 · 2/2장 제목 | 합체할 수 있어유! |
| `hogyoku-resonance.fusion.body` | 붕옥 공명 처음 · 2/2장 본문 | 붕옥 개발 50~100%가 열렸어유!<br>개발이 100%에 도달하고 두 캐릭터 모두 등급 1위가 되면 합체할 수 있다구유! |
| `hogyoku-resonance.fusion.step1` | 붕옥 공명 처음 · 2/2장 따라 하기 1단계 | [붕옥]을 눌러 봐유! |
