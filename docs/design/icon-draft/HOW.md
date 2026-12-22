# 속성 아이콘 그리는 법 (뇌 아이콘으로 확정된 방식, 2026-12-22)

사용자 확정: 뇌 아이콘 19개(`docs/design/user-art/block-icons/` 의 `thunder-*`·`*-thunder-*`). 다른 속성도 **같은 방식**으로 그린다.

## 무엇을 그리나 (속성 하나에 약 19개)

- **속성 아이콘 후보 5개** — 그 속성에 어울리는 그림.
- **스킬 이름마다 1개**(호로·사신 이름이 다르면 각각):
  - 기본 블록 3종 × 2종족 = `src/data/traits/traits.json` 의 `t-<속성>-a/b/c` (`name.hollow`·`name.shinigami`)
  - 물공 블록 2 = `src/data/evolution/physBlocks.json` `<속성>.block.name`
  - 진화체 고유 블록 = `src/data/evolution/formBlocks.json` `names` 의 `t4:<속성>:*` (호로·사신)
  - 합성 진화가 있으면 `h4:fusion:<a>+<b>` (불+뇌는 이미 확정 — 다시 그리지 않는다)
- **비율: 70% 이펙트만(투명 바탕) · 30% 바탕까지 있는 도트 일러스트**(사용자 "70%는 아이콘 안의 이펙트만, 나머지 30%는 배경까지 있는 도트 일러스트").

## 어떻게 그리나 (가장 중요)

사용자: "여기선 무조건 픽셀 fx기반으로 뽑아" · "저 구름같은거도 … 픽셀fx로 그리면 되잖아. 저거 일반으로 그린거 아녀?"

- **pixelfx 에 이미 있는 이펙트를 그대로 불러 48×48 칸에 놓는다.** 모양·구름·하늘을 직접 짜서 그리지 않는다(직접 그린 구름·하늘은 사용자가 거절).
- 파일: `scripts/pixelfx/custom/custom/icon-<속성>-<id>.js`, 공용 = `_icon.js`(48×48, 원점 = 가운데) + `_th.js`.
  - `T.placed([큐...], { bg, top })` = `core/chain` 으로 기존 이펙트를 자리·옵션째 놓기. bg = 뒤에 먼저 깔 것, top = 위에 더할 것.
  - 바탕은 pixelfx 것만: `T.sky(p, tint?)`(core backdrop "sky" 밤하늘) · `T.ground(p, y)`(backdrop "ground") · 구름 = `lightning/storm-cloud` · `weather/clouds` 를 큐로 놓기.
  - 색은 `palette` 옵션으로(예: 뇌 = `PAL.volt`). 불꽃·스파크 램프가 따로 있는 이펙트(`sparks`·`accent` 등)도 같이 바꾼다. PAL 목록: `vendor/pixelfx/src/core/color.js` (fire ember lava water ice earth stone poison blood ...).
  - 예: `icon-th-s-jeongwang-il.js`(달밤 구름 + 섬광 줄기, 일러스트) · `icon-th-s-jeongwang-bal.js`(X 베기 + 전류) · `icon-th-el-cloud.js`(먹구름 벼락).
- 이펙트 찾기: `cd vendor/pixelfx && node tools/list.mjs <단어>` (없으면 `npm run fx:fetch` 먼저). 크기가 48보다 큰 이펙트는 자리를 옮겨 일부만 보이게 놓아도 된다. 반지름·길이 같은 옵션(`radius`, `length` …)으로 줄일 수 있으면 줄인다. 액터 이펙트의 `angle` 은 안 먹을 수 있다.
- 렌더: `cp scripts/pixelfx/custom/custom/*.js vendor/pixelfx/src/fx/custom/ && cd vendor/pixelfx && node tools/render.mjs "custom/icon-<속성>-*" --sheet` → `records/custom/<id>/<id>.png`·`.json`(프레임 격자). **모든 프레임을 보고** 가장 잘 읽히는 프레임 하나를 정지 그림으로 고른다(0번 프레임은 비어 있을 때가 많다).
- 눈으로 확인: 프레임을 3배로 키워 이어 붙인 그림을 직접 열어 본다. 1배에서 읽히는지, 칸 밖으로 크게 나가지 않는지, 빛이 뭉개지지 않는지.

## 보여 주기

- `docs/design/icon-draft/<속성>/`: `png/<id>.png`(48×48, 고른 프레임) · `icons.json` · `index.html` · `sheet.png`(뇌 판 `docs/design/icon-draft/thunder/` 과 같은 꼴: 3배 / 블록 칸(62, 반지름 20) 안 / 1배, 이름·이펙트/일러스트 표시).
- 게임 코드(`src/`)·`public/` 은 건드리지 않는다(시안). 사용자가 고르면 `docs/design/user-art/block-icons/` 로 옮기고 README 표에 한 줄씩.
