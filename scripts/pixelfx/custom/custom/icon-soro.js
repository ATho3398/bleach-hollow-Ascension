// 블록 아이콘 — 소로 (사용자 주문서 2026-11-19: 도깨비불 여러 개가 호를 그리며 떠 있고 가운데 하나가 가장 크게 타오른다. 투명 배경).
// 도깨비불 한 개 = fire/fireball(날아가는 불덩이: 흰 노랑 머리 + 주황 불꽃 + 꼬리)을 작게, 오른쪽 위로 향하게 돌려 꼬리가 왼쪽 아래로 흐르게 한 것.
// 처음엔 5개(큰 1 + 작은 4)로 뽑았고, 잔잔한 불꽃 혀 판(flameBlade)도 만들어 봤지만 사용자가 이 불덩이 판을 골랐다:
// 2026-12-11 "이느낌이 좋은데. 이거 갯수만 한 2개 줄여서 다시해봐" → 큰 1 + 작은 2. 작은 불은 팔레트를 한 단계 어둡게. 정지 그림 한 프레임.
import { chain } from "../../core/index.js";
import * as fireball from "../fire/fireball.js";
import { ICON } from "./_icon.js";
const BIG = ["#4a1712", "#8a1f17", "#c9281f", "#f2561d", "#ff8a2a", "#ffc23d", "#ffe26b", "#fff3a6", "#ffffff"];
const DIM = ["#3a120e", "#6e1812", "#a32019", "#c94418", "#e06f22", "#f09a30", "#ffc23d", "#ffe26b", "#fff3a6"]; // 한 단계 어둡게(흰빛 없음)
export const meta = { name: "Icon: Soro", desc: "Three will-o'-the-wisps as small fireballs heading up-right, the middle one biggest, tails streaming down-left.", tags: ["icon", "fire", "wisp"], ...ICON, duration: 1.2, loop: true,
  options: { big: 4.6, small: 2.7, speed: 55, tilt: -0.9, seed: 5 } };
// 2026-12-11 "오른쪽 작은 불이 큰 불과 붙어 두 줄기처럼 보임 → 반영해서 다시": 작은 불 둘을 진행 방향의 수직으로 큰 불 양옆에 벌려 세 줄기가 나란히 갈라지게
// 00:4x "일렬로 돼있잖아. 높낮이는 랜덤이어야지" → 머리 자리를 진행 방향으로 서로 어긋나게(왼쪽 불은 뒤로, 오른쪽 불은 앞으로)
const ARC = [[-18, -10], [17, 6]];
export const create = (o) => chain([
  ...ARC.map(([x, y]) => ({ fx: fireball, x, y, angle: o.tilt, radius: o.small, speed: o.speed * 0.7, palette: DIM })),
  { fx: fireball, x: 7, y: -13, angle: o.tilt, radius: o.big, speed: o.speed, palette: BIG },
])(o);
