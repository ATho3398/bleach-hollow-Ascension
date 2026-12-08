// 코등이 배정 표 v0.2 (블리치 할로우 어센션 커스텀, 효과 아님 — 파일 이름이 _ 로 시작). 규칙서 docs/design/tsuba/RULES.md 5절의 "진화체 id × 종족 → 코등이" 표.
// 4단계 진화체 28종 × 종족 2 = 56칸. 그림 = custom/tsuba 이펙트.
// 사용자 2026-12-08 (블리치 코등이 사진 4장) "지금처럼 원형에 구멍만 바꾸지 말고 이런 느낌으로 다양하게" → v0.2: 칸마다 실루엣(shape)이 다르다.
//   shape = _tsuba-shapes.js 도형 식(막대·저울·탑·별·구름·장지문 틀·뿔·날개·턱 …). 받침(셋파다이)·칼날 구멍은 늘 같은 자리에 붙는다.
//   outline(옛 r(θ) 외곽)은 사용자 승인 견본 3칸만 그대로 둔다(연우·루시에르나가·만리장).
// 칸 하나 = { name, look: 실루엣 한 줄(표 보기용), shape | outline, rim: { kind: round|flat|double|none, w }, mat, inlay, hitsu, motifs: [{ m, tech, ... }] }
// 사신 = 금속·반듯한 기하(전통 문양 이름에서 딴 모양), 호로 = 뼈·흑요 + 짐승·가면·이빨처럼 생물 같은 실루엣.
// 실제 작품의 특정 캐릭터 코등이(卍 갈고리 사각·네모 틀·4각 별 등)는 베끼지 않는다.
import { circle, ellipse, box, poly, star, capsule, ring, radial, union, sub, inter, mx, m4, spin, place, serrate } from "./_tsuba-shapes.js";

const PI = Math.PI;
const tri = (t) => 1 - 4 * Math.abs((((t % 1) + 1) % 1) - 0.5);

export const TSUBA_SPECS = {
  // ───────── 노멀 ─────────
  "t4:normal:physical": {
    shinigami: { name: "백련", look: "연꽃 여덟 잎(통통하고 끝 뾰족)", mat: "silver", inlay: "gold", hitsu: false, rim: { kind: "round", w: 2 },
      shape: union(circle(0, 0, 13), spin(inter(circle(6.5, -15, 13), circle(-6.5, -15, 13)), 8)),
      motifs: [{ m: "rays", tech: "incise", n: 8, r0: 9, r1: 22, off: -PI / 2 }, { m: "rings", tech: "inlay", at: [12.5] }] },
    hollow: { name: "마르티요", look: "망치 머리(가로 쇠뭉치 + 아래 자루)", mat: "bone", inlay: "blood", hitsu: false, rim: { kind: "flat", w: 2.4 },
      shape: union(box(0, -7, 28, 10, 3), box(0, 10, 7.5, 17, 2)),
      motifs: [{ m: "cracks", tech: "incise", n: 4, r0: 8, r1: 24 }, { m: "inset", tech: "inlay", at: 4, w: 0.8 }] },
  },
  "t4:normal:special": {
    shinigami: { name: "현음", look: "거문고 줄받침(가로 막대 + 기둥 둘, 가운데 줄)", mat: "shakudo", inlay: "silver", hitsu: false, rim: { kind: "round", w: 2 },
      shape: union(box(0, 0, 28, 6.5, 3.2), mx(box(20, 0, 3.2, 14, 1.6))),
      motifs: [{ m: "line", tech: "inlay", w: 0.6 }, { m: "inset", tech: "incise", at: 3.2 }] },
    hollow: { name: "부오", look: "부엉이 얼굴(귀깃 둘 + 큰 눈 구멍 둘)", mat: "obsidian", inlay: "bone", hitsu: false, rim: { kind: "round", w: 2 },
      shape: sub(union(ellipse(0, 3, 24, 21), mx(poly([[8, -12], [19, -28], [22, -10]]))), mx(circle(13, 1, 5.2))),
      motifs: [{ m: "inset", tech: "incise", at: 2.8 }, { m: "inset", tech: "inlay", at: 5.2, w: 0.8 }] },
  },
  "t4:normal:mixed": {
    shinigami: { name: "천평환", look: "천칭(가로 들보 + 양끝 고리)", mat: "gold", inlay: null, hitsu: false, rim: { kind: "double", w: 2.6 },
      shape: union(box(0, 0, 22, 3.6, 1.5), mx(sub(circle(20, 0, 9.2), circle(20, 0, 4.4)))),
      motifs: [{ m: "nanako", tech: "nanako" }, { m: "inset", tech: "incise", at: 2.8 }] },
    hollow: { name: "에스칼레라", look: "계단 마름모(지구라트)", mat: "iron", inlay: "blood", hitsu: false, rim: { kind: "flat", w: 2.4 },
      shape: (x, y) => Math.ceil(Math.abs(x) / 5) * 5 + Math.ceil(Math.abs(y) / 5) * 5 < 34,
      motifs: [{ m: "inset", tech: "incise", at: 3 }, { m: "inset", tech: "inlay", at: 6, w: 0.8 }] },
  },

  // ───────── 물 ─────────
  "t4:water:physical": {
    shinigami: { name: "노도", look: "가로로 긴 판, 위아래 가장자리가 큰 물결", mat: "iron", inlay: "silver", hitsu: false, rim: { kind: "flat", w: 2.4 },
      shape: inter(box(0, 0, 28, 18, 6), (x, y) => Math.abs(y) < 12.5 + 4.5 * Math.cos((x / 28) * 3 * PI)),
      motifs: [{ m: "inset", tech: "incise", at: 3 }, { m: "inset", tech: "inlay", at: 5.6, w: 0.8 }] },
    hollow: { name: "라나", look: "개구리(넓적한 몸 + 네 발가락 방울)", mat: "bone", inlay: "water", hitsu: false, rim: { kind: "round", w: 2 },
      shape: union(ellipse(0, 0, 19, 15), m4(circle(18, 14, 5.6)), m4(capsule(9, 7, 18, 14, 3.4))),
      motifs: [{ m: "inset", tech: "incise", at: 2.8 }, { m: "dots", tech: "inlay", n: 4, at: 22.6, r: 1.2, off: 0.66 }] },
  },
  "t4:water:special": {
    // = 견본 tsuba-s-water (사용자 승인) 그대로
    shinigami: { name: "연우", look: "은 국화형 12잎 (견본)", outline: { family: "kiku", r: 28.5, petals: 12, depth: 2.4 }, rim: { kind: "round", w: 2.4 }, mat: "silver", inlay: "water", hitsu: true,
      motifs: [{ m: "rings", tech: "incise", at: [9.6, 12.6] }, { m: "wave", tech: "relief", at: 18.6, amp: 1.2, n: 12, w: 1.2 }, { m: "wave", tech: "inlay", at: 22.2, amp: 0.9, n: 12, w: 0.5, phase: 1 }] },
    hollow: { name: "니에블라", look: "겹겹이 깔린 안개 띠", mat: "obsidian", inlay: "water", hitsu: false, rim: { kind: "round", w: 1.8 },
      shape: union(ellipse(0, 0, 28, 7.5), ellipse(0, -9, 19, 5.5), ellipse(0, 9, 21, 5.5), mx(ellipse(13, -16, 9, 3.6)), mx(ellipse(15, 16, 9, 3.6))),
      motifs: [{ m: "inset", tech: "incise", at: 2.4 }, { m: "line", tech: "inlay", w: 0.5 }] },
  },
  "t4:water:mixed": {
    shinigami: { name: "백랑파", look: "밖을 향한 물결 초승달 둘 + 가로 살", mat: "shakudo", inlay: "silver", hitsu: false, rim: { kind: "double", w: 2.6 },
      shape: union(inter(mx(sub(circle(7, 0, 22), circle(0, 0, 17.5))), (x, y) => Math.abs(y) < 24), box(0, 0, 18, 3, 1)),
      motifs: [{ m: "inset", tech: "incise", at: 3 }, { m: "wave", tech: "inlay", at: 23.5, amp: 0.8, n: 12, w: 0.5 }] },
    hollow: { name: "바라쿠다", look: "가로로 긴 물고기 몸, 위아래 톱니 이빨", mat: "iron", inlay: "water", hitsu: false, rim: { kind: "none" },
      shape: serrate(poly([[-29, 0], [-13, -13], [13, -13], [29, 0], [13, 13], [-13, 13]]), 3, 4.5),
      motifs: [{ m: "inset", tech: "incise", at: 3 }, { m: "line", tech: "inlay", w: 0.5 }] },
  },

  // ───────── 불 ─────────
  "t4:fire:physical": {
    shinigami: { name: "봉수대", look: "세로 봉화탑(층 셋)", mat: "copper", inlay: "gold", hitsu: false, rim: { kind: "flat", w: 2.2 },
      shape: union(box(0, 0, 9.5, 28, 2), box(0, -17, 17, 4, 1.5), box(0, 17, 17, 4, 1.5), box(0, 0, 13, 4.5, 1.5)),
      motifs: [{ m: "inset", tech: "incise", at: 2.8 }, { m: "dots", tech: "inlay", n: 2, at: 21.5, r: 1.3, off: -PI / 2 }] },
    hollow: { name: "소로", look: "여우 머리(뾰족 귀 둘, 아래로 주둥이)", mat: "bone", inlay: "fire", hitsu: false, rim: { kind: "round", w: 2 },
      shape: mx(poly([[0, 26], [9, 13], [21, 2], [22, -10], [19, -23], [10, -12], [0, -13]])),
      motifs: [{ m: "inset", tech: "incise", at: 2.6 }, { m: "inset", tech: "inlay", at: 5, w: 0.8 }] },
  },
  "t4:fire:special": {
    shinigami: { name: "석양홍", look: "해 + 빛살 열둘", mat: "gold", inlay: "fire", hitsu: false, rim: { kind: "round", w: 1.8 },
      shape: union(circle(0, 0, 16.5), spin(capsule(0, -16, 0, -27.5, 2.1), 12)),
      motifs: [{ m: "rings", tech: "incise", at: [12.5] }, { m: "rings", tech: "inlay", at: [14.4] }] },
    // = 견본 tsuba-h-fire (사용자 승인) 그대로
    hollow: { name: "루시에르나가", look: "흑요 불꽃형 (견본)", outline: { family: "flame", r: 22.5, tongues: 8, len: 6.8 }, rim: { kind: "none" }, mat: "obsidian", inlay: "fire", hitsu: false,
      motifs: [{ m: "tongues", tech: "relief", n: 8, r0: 6.5, r1: 13.8, w: 0.55 }, { m: "rings", tech: "incise", at: [14.8] }, { m: "edgeLine", tech: "inlay", inset: 2.4 }] },
  },
  "t4:fire:mixed": {
    shinigami: { name: "천일야장도", look: "육각 별(위아래 꼭짓점), 안쪽 줄", mat: "iron", inlay: "fire", hitsu: false, rim: { kind: "flat", w: 2 },
      shape: star(0, 0, 6, 29, 15),
      motifs: [{ m: "inset", tech: "incise", at: 3 }, { m: "rays", tech: "inlay", n: 6, r0: 13, r1: 23, off: -PI / 2, w: 0.5 }] },
    hollow: { name: "브라사", look: "위로 타오르는 불덩이(혀 여럿)", mat: "iron", inlay: "fire", hitsu: false, rim: { kind: "none" },
      shape: mx(poly([[0, -29], [5, -16], [11, -25], [12, -12], [19, -20], [18, -6], [26, -9], [21, 6], [17, 17], [8, 23], [0, 24]])),
      motifs: [{ m: "cracks", tech: "incise", n: 8, r0: 8, r1: 20 }, { m: "inset", tech: "inlay", at: 2.4, w: 0.8 }] },
  },

  // ───────── 흙 ─────────
  "t4:earth:physical": {
    shinigami: { name: "반석", look: "두꺼운 네모 돌(모서리 계단 깎임)", mat: "iron", inlay: null, hitsu: false, rim: { kind: "flat", w: 2.6 },
      shape: sub(box(0, 0, 22, 22, 1), m4(box(22, 22, 6, 6))),
      motifs: [{ m: "inset", tech: "incise", at: 3.2 }, { m: "nanako", tech: "nanako" }] },
    hollow: { name: "에스카라바호", look: "풍뎅이(둥근 등딱지 + 다리 여섯 + 뿔)", mat: "bone", inlay: "earth", hitsu: false, rim: { kind: "round", w: 1.8 },
      shape: union(ellipse(0, 4, 14, 19), ellipse(0, -17, 9, 6), mx(capsule(11, -5, 24, -13, 2)), mx(capsule(13, 4, 26, 5, 2)), mx(capsule(11, 13, 22, 23, 2)), mx(capsule(3, -21, 9, -27, 1.6))),
      motifs: [{ m: "inset", tech: "incise", at: 2.6 }, { m: "inset", tech: "inlay", at: 4.6, w: 0.8 }] },
  },
  "t4:earth:special": {
    // = 견본 tsuba-s-earth (사용자 승인) 그대로
    shinigami: { name: "만리장", look: "청동 팔각 (견본)", outline: { family: "poly", r: 29, sides: 8, round: 0.25, rot: PI / 8 }, rim: { kind: "double", w: 3 }, mat: "bronze", inlay: null, hitsu: true,
      motifs: [{ m: "nanako", tech: "nanako" }, { m: "diamonds", tech: "relief", at: 9.4, size: 3.4 }, { m: "mountains", tech: "pierce", at: 16.2 }] },
    hollow: { name: "무랄라", look: "성벽(위아래 톱니 성가퀴 + 활 구멍)", mat: "obsidian", inlay: "earth", hitsu: false, rim: { kind: "flat", w: 2 },
      shape: sub((x, y) => Math.abs(x) < 27 && Math.abs(y) < (Math.floor((Math.abs(x) + 3) / 6) % 2 === 0 ? 18 : 13), mx(box(19, 0, 1.3, 5.5))),
      motifs: [{ m: "inset", tech: "incise", at: 2.8 }, { m: "hbars", tech: "inlay", every: 9, w: 0.5, off: 0 }] },
  },
  "t4:earth:mixed": {
    shinigami: { name: "태산압정", look: "산(山) 봉우리 셋, 바닥 평평", mat: "copper", inlay: "gold", hitsu: false, rim: { kind: "flat", w: 2.2 },
      shape: poly([[-27, 14], [-27, -2], [-18, -17], [-10, -6], [0, -27], [10, -6], [18, -17], [27, -2], [27, 14]]),
      motifs: [{ m: "inset", tech: "incise", at: 3 }, { m: "inset", tech: "inlay", at: 5.6, w: 0.8 }] },
    hollow: { name: "토르투가", look: "거북(육각 등 + 머리·꼬리 + 지느러미 넷)", mat: "iron", inlay: "earth", hitsu: false, rim: { kind: "round", w: 1.8 },
      shape: union(star(0, 0, 6, 18, 18 * Math.cos(PI / 6), 0), circle(0, -21, 5.5), capsule(0, 18, 0, 24, 2.4), m4(place(ellipse(0, 0, 9, 4.2), 18, 12, 0.6))),
      motifs: [{ m: "kikko", tech: "incise", cell: 5 }, { m: "inset", tech: "inlay", at: 2.6, w: 0.8 }] },
  },

  // ───────── 뇌 ─────────
  "t4:thunder:physical": {
    shinigami: { name: "섬뢰각", look: "양옆으로 뻗은 번개 팔 둘", mat: "iron", inlay: "gold", hitsu: false, rim: { kind: "flat", w: 2 },
      shape: mx(poly([[4, -9], [19, -9], [14, -2], [28, -2], [15, 13], [18, 4], [4, 4]])),
      motifs: [{ m: "inset", tech: "incise", at: 2.6 }, { m: "inset", tech: "inlay", at: 4.6, w: 0.8 }] },
    hollow: { name: "콜리브리", look: "벌새(위로 젖힌 날개 둘 + 아래로 긴 부리)", mat: "bone", inlay: "thunder", hitsu: false, rim: { kind: "round", w: 1.8 },
      shape: union(ellipse(0, 0, 8, 16), mx(place(ellipse(0, 0, 16, 5.5), 15, -11, -0.55)), capsule(0, 14, 0, 28, 1.8)),
      motifs: [{ m: "inset", tech: "incise", at: 2.4 }, { m: "inset", tech: "inlay", at: 4.2, w: 0.8 }] },
  },
  "t4:thunder:special": {
    shinigami: { name: "운중뢰", look: "뭉게구름 + 아래로 번개 둘", mat: "silver", inlay: "thunder", hitsu: false, rim: { kind: "round", w: 1.8 },
      shape: union(circle(0, -8, 12), mx(circle(12, -5, 10)), mx(circle(21, 1, 7)), box(0, 3, 24, 7, 6), mx(poly([[11, 8], [17, 8], [14, 16], [19, 16], [9, 28], [11, 19], [7, 19]]))),
      motifs: [{ m: "clouds", tech: "incise", at: 10.5 }, { m: "inset", tech: "inlay", at: 3, w: 0.8 }] },
    hollow: { name: "토르멘타", look: "폭풍 덩어리 + 아래로 번개 셋", mat: "obsidian", inlay: "thunder", hitsu: false, rim: { kind: "none" },
      shape: union(serrate(box(0, -7, 27, 11, 7), 2.5, 5, "y"), mx(poly([[13, 0], [20, 0], [16, 10], [22, 10], [11, 27], [13, 14], [8, 14]])), poly([[-3, 8], [3, 8], [0, 28]])),
      motifs: [{ m: "cracks", tech: "incise", n: 4, r0: 8, r1: 20 }, { m: "inset", tech: "inlay", at: 2.6, w: 0.8 }] },
  },
  "t4:thunder:mixed": {
    shinigami: { name: "비전", look: "가로로 긴 마름모 + 번개 투각", mat: "copper", inlay: "thunder", hitsu: false, rim: { kind: "double", w: 2.2 },
      shape: poly([[-29, 0], [0, -15], [29, 0], [0, 15]]),
      motifs: [{ m: "zigzag", tech: "incise", n: 4, r0: 9, r1: 22 }, { m: "inset", tech: "inlay", at: 3.2, w: 0.8 }] },
    hollow: { name: "게파르도", look: "양옆을 향한 화살촉 둘(질주) + 표범 점", mat: "iron", inlay: "thunder", hitsu: false, rim: { kind: "round", w: 1.6 },
      shape: union(mx(poly([[4, -13], [15, -13], [28, 0], [15, 13], [4, 13], [13, 0]])), box(0, 0, 15, 3.5, 1)),
      motifs: [{ m: "inset", tech: "incise", at: 2.4 }, { m: "dots", tech: "inlay", n: 4, at: 17.5, r: 1.2, off: 0.5 }] },
  },

  // ───────── 혈 · 독 · 허 ─────────
  "t4:blood:physical": {
    shinigami: { name: "주홍장", look: "세로 장지문 틀(창 여덟)", mat: "shakudo", inlay: "blood", hitsu: false, rim: { kind: "flat", w: 1.8 },
      shape: sub(box(0, 0, 17, 27, 2), m4(box(11.8, 5.5, 3, 4)), m4(box(11.8, 18, 3, 6))),
      motifs: [{ m: "drops", tech: "inlay", n: 2, at: 14, r: 1.6, off: -PI / 2 }] },
    hollow: { name: "추파카브라", look: "등뼈 + 양옆 가시 줄", mat: "obsidian", inlay: "blood", hitsu: false, rim: { kind: "none" },
      shape: union(box(0, 0, 6, 28, 2), mx(union(...[-21, -9, 3, 15].map((v) => poly([[5, v - 4], [25, v + 1], [5, v + 3]]))))),
      motifs: [{ m: "inset", tech: "incise", at: 2 }, { m: "drops", tech: "inlay", n: 2, at: 15, r: 1.4, off: -PI / 2 }] },
  },
  "t4:poison:special": {
    shinigami: { name: "칠보단혼사", look: "칠보(겹친 원 넷) 네잎 + 잎마다 구멍", mat: "bronze", inlay: "poison", hitsu: false, rim: { kind: "round", w: 2 },
      shape: m4(circle(11, 11, 12.5)),
      motifs: [{ m: "holes", tech: "pierce", n: 4, at: 18.5, r: 3, off: PI / 4 }, { m: "inset", tech: "incise", at: 3 }, { m: "rings", tech: "inlay", at: [12] }] },
    hollow: { name: "비보라", look: "독사 머리(위로 뾰족, 아래 송곳니 둘)", mat: "iron", inlay: "poison", hitsu: false, rim: { kind: "round", w: 1.8 },
      shape: sub(union(mx(poly([[0, -28], [9, -20], [22, 4], [25, 13], [14, 19], [0, 17]])), mx(poly([[6, 16], [11, 16], [8.5, 28]]))), mx(ellipse(12, 3, 1.8, 4))),
      motifs: [{ m: "scales", tech: "incise", cell: 6 }, { m: "inset", tech: "inlay", at: 2.6, w: 0.8 }] },
  },
  "t4:kyo:mixed": {
    // forms.json retired: true (지금 게임에서 나오지 않음)
    shinigami: { name: "허곡", look: "빈 고리 + 가로 살 하나", mat: "gold", inlay: "kyo", hitsu: false, rim: { kind: "double", w: 2.4 },
      shape: union(sub(circle(0, 0, 29), circle(0, 0, 21.5)), box(0, 0, 23, 3.2, 1)),
      motifs: [{ m: "rings", tech: "inlay", at: [25.2] }] },
    hollow: { name: "바시오", look: "빈 고리 + X 버팀살", mat: "silver", inlay: "kyo", hitsu: false, rim: { kind: "none" },
      shape: union(sub(circle(0, 0, 29), circle(0, 0, 21)), m4(capsule(4, 6, 17, 16, 2.2))),
      motifs: [{ m: "inset", tech: "incise", at: 1.8 }, { m: "rings", tech: "inlay", at: [25] }] },
  },

  // ───────── 히든 10 (진화 연출과 같은 주제) ─────────
  "h4:fusion:water+earth": {
    shinigami: { name: "이소", look: "바위 덩이 + 아래 물결 띠", mat: "bronze", inlay: "water", hitsu: false, rim: { kind: "round", w: 1.8 },
      shape: union(poly([[-14, -16], [-4, -20], [8, -17], [15, -10], [14, 6], [-15, 6]]), mx(poly([[12, -13], [21, -18], [28, -6], [24, 6], [12, 6]])), (x, y) => Math.abs(x) < 27 && y > 2 && y < 13 + 2.5 * Math.cos((x * PI) / 4.5)),
      motifs: [{ m: "inset", tech: "incise", at: 2.6 }, { m: "inset", tech: "inlay", at: 5, w: 0.8 }] },
    hollow: { name: "판타노", look: "늪 덩어리 + 아래로 흘러내리는 방울", mat: "iron", inlay: "water", hitsu: false, rim: { kind: "none" },
      shape: union(ellipse(0, -6, 27, 14), mx(capsule(9, 3, 9, 20, 3.4)), mx(capsule(19, 0, 19, 13, 2.8)), capsule(0, 6, 0, 26, 2.6)),
      motifs: [{ m: "bubbles", tech: "incise", at: 15 }, { m: "inset", tech: "inlay", at: 2.2, w: 0.8 }] },
  },
  "h4:fusion:fire+thunder": {
    shinigami: { name: "벽력화륜", look: "불 수레바퀴(테 + 휜 살 여섯)", mat: "copper", inlay: "thunder", hitsu: false, rim: { kind: "round", w: 1.6 },
      shape: union(ring(0, 0, 24.5, 6.5), spin(capsule(2, -9, 9, -22, 2.4), 6)),
      motifs: [{ m: "rings", tech: "inlay", at: [24.5] }, { m: "swirl", tech: "relief", n: 6, r0: 6.5, r1: 13 }] },
    hollow: { name: "센테야", look: "불티 터짐(긴 가시·짧은 가시 엇갈림)", mat: "obsidian", inlay: "thunder", hitsu: false, rim: { kind: "none" },
      shape: union(star(0, 0, 5, 29, 11), star(0, 0, 5, 20, 10, PI / 2)),
      motifs: [{ m: "inset", tech: "incise", at: 2.4 }, { m: "rays", tech: "inlay", n: 5, r0: 12, r1: 24, off: -PI / 2, w: 0.5 }] },
  },
  "h4:complete": {
    shinigami: { name: "만화경", look: "열두 꼭짓점 별 + 삼잎 투각", mat: "gold", inlay: null, hitsu: false, rim: { kind: "flat", w: 1.6 },
      shape: star(0, 0, 12, 29.5, 22),
      motifs: [{ m: "asanoha", tech: "pierce", r0: 14.5, r1: 20.5, w: 1.4 }, { m: "kiku", tech: "relief", n: 12 }] },
    hollow: { name: "아르코이리스", look: "무지개 아치(위로 둥근 띠)", mat: "silver", inlay: "kyo", hitsu: false, rim: { kind: "round", w: 1.8 },
      shape: inter(sub(ellipse(0, 9, 29, 29), ellipse(0, 9, 18, 18)), (x, y) => y < 12),
      motifs: [{ m: "inset", tech: "relief", at: 3.6, w: 1.2 }, { m: "inset", tech: "inlay", at: 6.6, w: 0.8 }] },
  },
  "h4:fail": {
    shinigami: { name: "둔도", look: "두꺼운 네모, 모서리가 이 빠짐", mat: "shakudo", inlay: null, hitsu: false, rim: { kind: "none" },
      shape: sub(box(0, 0, 21, 17, 1.5), mx(poly([[13, -18], [22, -18], [22, -8]])), mx(poly([[22, 9], [22, 18], [16, 18]])), circle(0, 18, 2.5)),
      motifs: [{ m: "cracks", tech: "incise", n: 4, r0: 7, r1: 22 }] },
    hollow: { name: "아라포", look: "찢긴 천(아래 끝 너덜, 구멍)", mat: "copper", inlay: null, hitsu: false, rim: { kind: "none" },
      shape: sub(inter(box(0, -2, 24, 24, 1), (x, y) => y < 14 + 6 * Math.abs(Math.sin(Math.abs(x) * 0.42))), mx(circle(15, -9, 2.8)), mx(circle(11, 10, 2))),
      motifs: [{ m: "cracks", tech: "incise", n: 6, r0: 7, r1: 22 }] },
  },
  "h4:awakened": {
    shinigami: { name: "환혼", look: "깨져 뻗는 조각(길이 다른 가시)", mat: "silver", inlay: "gold", hitsu: false, rim: { kind: "none" },
      shape: mx(poly([[0, -29], [5, -14], [16, -24], [13, -9], [28, -8], [15, 0], [26, 12], [11, 10], [12, 24], [4, 13], [0, 27]])),
      motifs: [{ m: "cracks", tech: "incise", n: 8, r0: 7, r1: 18 }, { m: "inset", tech: "inlay", at: 2.2, w: 0.8 }] },
    hollow: { name: "아르바", look: "지평선 위로 떠오르는 해 + 빛살", mat: "silver", inlay: "bone", hitsu: false, rim: { kind: "round", w: 1.6 },
      shape: union(box(0, 9, 28, 4, 1.5), inter(circle(0, 9, 19.5), (x, y) => y < 9), ...[-150, -125, -100, -80, -55, -30].map((g) => capsule(0, 9, 28 * Math.cos((g * PI) / 180), 9 + 28 * Math.sin((g * PI) / 180), 1.7))),
      motifs: [{ m: "inset", tech: "incise", at: 2.4 }, { m: "hbars", tech: "inlay", every: 40, w: 0.5, off: 11 }] },
  },
  "h4:frenzy": {
    shinigami: { name: "흑귀", look: "귀신 머리(위로 휜 뿔 둘 + 아래 송곳니)", mat: "shakudo", inlay: "blood", hitsu: false, rim: { kind: "round", w: 1.8 },
      shape: union(ellipse(0, 4, 17, 16), mx(poly([[7, -9], [14, -10], [18, -15], [20, -22], [23, -15], [22, -7], [15, -1]])), mx(poly([[4, 17], [9, 17], [6.5, 27]]))),
      motifs: [{ m: "inset", tech: "incise", at: 2.6 }, { m: "inset", tech: "inlay", at: 4.6, w: 0.8 }] },
    hollow: { name: "프레네시", look: "사방으로 날뛰는 가시(좌우 대칭만)", mat: "copper", inlay: "blood", hitsu: false, rim: { kind: "none" },
      shape: mx(poly([[0, -29], [4, -17], [10, -27], [11, -14], [20, -22], [17, -8], [28, -9], [18, 0], [27, 10], [15, 9], [18, 23], [8, 14], [4, 28], [0, 16]])),
      motifs: [{ m: "cracks", tech: "incise", n: 6, r0: 7, r1: 22 }, { m: "inset", tech: "inlay", at: 2.2, w: 0.8 }] },
  },
  "h4:restraint": {
    shinigami: { name: "한매", look: "매화 다섯 잎(한 잎 위)", mat: "silver", inlay: "gold", hitsu: false, rim: { kind: "round", w: 2 },
      shape: union(spin(circle(0, -17, 11.2), 5), circle(0, 0, 11)),
      motifs: [{ m: "inset", tech: "incise", at: 2.8 }, { m: "dots", tech: "inlay", n: 5, at: 12.5, r: 1.1, off: -PI / 2 + PI / 5 }] },
    hollow: { name: "아유노", look: "대나무 줄기 셋(마디) + 가운데 묶은 끈", mat: "bone", inlay: "water", hitsu: false, rim: { kind: "round", w: 1.6 },
      shape: union(box(0, 0, 7.5, 27, 3), mx(box(16, 3, 6, 21, 3)), box(0, 0, 18, 2.2, 1)),
      motifs: [{ m: "hbars", tech: "incise", every: 9, w: 0.6, off: 4.5 }, { m: "dots", tech: "inlay", n: 2, at: 22, r: 1, off: -PI / 2 }] },
  },
  "h4:stable": {
    shinigami: { name: "정심", look: "가는 가로 막대 + 양끝 방울(팽팽한 실)", mat: "iron", inlay: "silver", hitsu: false, rim: { kind: "round", w: 1.6 },
      shape: union(box(0, 0, 24, 3, 1.5), mx(circle(24, 0, 5))),
      motifs: [{ m: "line", tech: "inlay", w: 0.6 }, { m: "nanako", tech: "nanako" }] },
    hollow: { name: "칼마", look: "고요한 가로 렌즈(눈꺼풀)", mat: "silver", inlay: "gold", hitsu: false, rim: { kind: "round", w: 1.6 },
      shape: inter(circle(0, 26, 35), circle(0, -26, 35)),
      motifs: [{ m: "line", tech: "inlay", w: 0.6 }, { m: "inset", tech: "incise", at: 2.6 }] },
  },
  "h4:hunter": {
    shinigami: { name: "추성", look: "다섯 꼭짓점 별(위 하나)", mat: "iron", inlay: "gold", hitsu: false, rim: { kind: "flat", w: 1.8 },
      shape: star(0, 2, 5, 28, 12.5),
      motifs: [{ m: "inset", tech: "incise", at: 2.6 }, { m: "rays", tech: "inlay", n: 5, r0: 13, r1: 22, off: -PI / 2, w: 0.5 }] },
    hollow: { name: "카사도르", look: "벌린 턱(위아래 턱뼈 + 안쪽 이빨)", mat: "bone", inlay: "blood", hitsu: false, rim: { kind: "none" },
      shape: union(sub(ellipse(0, 0, 28.5, 26), ellipse(0, 0, 23.5, 17.5)), box(0, 0, 25, 2.6, 1), m4(union(...[6, 13, 19].map((c) => poly([[c - 3, 18], [c + 3, 18], [c, 10.5]]))))),
      motifs: [{ m: "inset", tech: "incise", at: 1.8 }, { m: "eye", tech: "inlay", at: 0 }] },
  },
  "h4:void": {
    shinigami: { name: "공화", look: "여섯 잎 꽃, 잎마다 큰 빈 창", mat: "shakudo", inlay: "kyo", hitsu: false, rim: { kind: "round", w: 1.6 },
      shape: sub(radial((a) => 20 + 8.5 * Math.abs(Math.cos(3 * a + PI / 2)) ** 0.5), spin(ellipse(0, -19.5, 3, 5.2), 6)),
      motifs: [{ m: "rings", tech: "incise", at: [10, 13], w: 1 }, { m: "rings", tech: "inlay", at: [11.5], w: 0.5 }] },
    hollow: { name: "나다", look: "가로 눈 모양 + 위 속눈썹 가시", mat: "obsidian", inlay: "kyo", hitsu: false, rim: { kind: "round", w: 1.6 },
      shape: union(inter(circle(0, 21, 32), circle(0, -21, 32)), mx(capsule(8, -9, 11, -21, 1.5)), mx(capsule(17, -6, 23, -16, 1.5)), capsule(0, -10, 0, -22, 1.5)),
      motifs: [{ m: "rings", tech: "incise", at: [14, 16.5], w: 0.8 }, { m: "inset", tech: "inlay", at: 2.4, w: 0.8 }] },
  },
};
