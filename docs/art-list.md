# 필요한 그림 목록 (사용자 그림 대기)

파일을 `public/art/` 에 이 이름으로 넣기만 하면 나온다(PNG·WebP, 넣는 법 `docs/art-guide.md`). 없으면 지금처럼 기본 아이콘이 보인다.

## 각인석 (C.995) — 64×64, 투명 배경, 12장

| 파일 | 각인석 |
| --- | --- |
| `item-engrave-startBlock.png` | 시작 블록 — 전투 시작 때 확률로 블록 +1 |
| `item-engrave-opener.png` | 초반 피해 — 전투 시작 8초 동안 주는 피해 +n% |
| `item-engrave-hitHeal.png` | 타격 회복 — 타격 시 n% 확률로 최대 체력 1% 회복 |
| `item-engrave-critNext.png` | 치명 연계 — 치명타 뒤 다음 블록 피해 +n% |
| `item-engrave-alternate.png` | 교차 강화 — 바로 앞과 다른 블록을 쓰면 그 블록 피해 +n% |
| `item-engrave-chainShield.png` | 체인 보호막 — 3체인 이상이면 3초 동안 최대 체력 n% 보호막 |
| `item-engrave-hurtBlock.png` | 피격 블록 — 피격 시 n% 확률로 블록 1개 |
| `item-engrave-lowTaken.png` | 위기 방어 — 체력 30% 이하에서 받는 피해 −n% |
| `item-engrave-voidGauge.png` | 폭주 게이지 — 폭주 블록을 쓰면 해방 게이지 +n 더 |
| `item-engrave-releaseHeal.png` | 해방 회복 — 해방하면 최대 체력 n% 회복 |
| `item-engrave-winCondition.png` | 승리 컨디션 — 전투에서 이기면 컨디션 +n |
| `item-engrave-goldGain.png` | 모험 골드 — 모험에서 얻는 골드 +n% |

## 특수 방 타일 (C.995) — 길 앞 장소 그림, 투명 배경, 종족마다 1장씩 20장

크기는 기존 장소·소품 그림과 같게(160×160, 16×16 도트 ×10 권장). 상위("+") 타일은 바탕 그림을 같이 쓴다.

| 호로 파일 | 사신 파일 | 이름(호로 / 사신) | 그릴 것 |
| --- | --- | --- | --- |
| `place-room-gamble-hollow.png` | `place-room-gamble-shinigami.png` | 모래 위 도박판 / 루콘가 도박판 | 패·주사위가 놓인 노름판 |
| `place-room-forge-hollow.png` | `place-room-forge-shinigami.png` | 버려진 뼈 대장간 / 버려진 대장간 | 식은 화로와 모루 |
| `place-room-curse-hollow.png` | `place-room-curse-shinigami.png` | 저주받은 굴 / 저주받은 방 | 저주 표식이 떠도는 방 |
| `place-room-shortcut-hollow.png` | `place-room-shortcut-shinigami.png` | 샛길 굴 / 샛길 골목 | 좁은 옆길 입구 |
| `place-room-blockspring-hollow.png` | `place-room-blockspring-shinigami.png` | 영압 분출구 / 영자 분출구 | 바닥에서 기운이 솟는 틈 |
| `place-room-mirror-hollow.png` | `place-room-mirror-shinigami.png` | 거울 동굴 / 거울 방 | 내 모습이 비치는 큰 거울 |
| `place-room-statue-hollow.png` | `place-room-statue-shinigami.png` | 해골 석상 / 수련 석상 | 낡은 석상 |
| `place-room-riddle-hollow.png` | `place-room-riddle-shinigami.png` | 세 갈래 굴 / 수수께끼 문 | 나란한 문(구멍) 셋 |
| `place-room-ore-hollow.png` | `place-room-ore-shinigami.png` | 뼈 광맥 / 영자 광맥 | 빛나는 광맥 |
| `place-room-seal-hollow.png` | `place-room-seal-shinigami.png` | 봉인된 굴 / 봉인의 방 | 부적·사슬로 봉한 문 |

## 블록 그림 (C.998) — 48×48, 투명 배경

지금은 글자로 나오는 블록. 원본을 `docs/design/` 에 두고 배정표(`src/data/blockArtMap.json`, 해방은 `releases.json` blockArt)에 연결하면 바로 나온다.

- 사신 노멀 블록 '권'
- 호로 해방 17: 마르티요 · 부오 · 에스칼레라 · 라나 · 바라쿠다 · 루시에르나가 · 에스카라바호 · 무랄라 · 토르투가 · 콜리브리 · 토르멘타 · 게파르도 · 추파카브라 · 비보라 · 바시오 · 판타노 · 센테야
- 사신 해방 16: 백련 · 현음 · 천평환 · 노도 · 연우 · 백랑파 · 반석 · 만리장 · 태산압정 · 섬뢰각 · 운중뢰 · 비전 · 주홍장 · 허곡 · 이소 · 벽력화륜
- 특수 블록(진화체 특수·초월자 전용)·폭주·막기·회복

임시로 붙인 그림(이름이 다른 그림을 어울리는 대로 — 새 그림이 오면 바꾼다): 불 조·교·탄(호로), 불 참·권·귀(사신), 보스 블록 3종(썬더우드의 가면/문지기의 사슬 · 엠버 스론의 뿔/대허의 갑각 · 아레나 보라스의 턱/대허의 송곳니).
