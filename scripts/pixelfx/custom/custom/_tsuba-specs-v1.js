// 코등이 배정 표 v0.1 — 원형 기반 1차판(커밋 36485c8d 그대로 보관, 번호 58~113). 사용자 2026-12-08 "얘네도 좋으니까 다 넘버링" (블리치 할로우 어센션 커스텀, 효과 아님 — 파일 이름이 _ 로 시작). 규칙서 docs/design/tsuba/RULES.md 5절의 "진화체 id × 종족 → 코등이" 표.
// 4단계 진화체 28종 × 종족 2 = 56칸. 그림은 custom/tsuba 이펙트가 이 표 + _tsuba.js(고정 규격·외곽·재질) + _tsuba-motifs.js(문양)로 그린다.
// 검사 = node scripts/pixelfx/tsuba-check.mjs (종족 안 계열+재질 겹침 · 기법 ≤ 3 · 모르는 계열/재질/문양).
//
// 칸 하나 = {
//   name: 진화체 이름(releases.json, 그림에는 글자 없음 — 표 보기용),
//   outline: { family: round|mokko|poly|kiku|ring|flame|oval|manji, ...변수 },   (ring = 원형 외곽 + 이중 고리 투각, 계열 하나로 셈)
//   rim: { kind: round|flat|double|none, w }, mat: 바탕 재질(_tsuba.js MATERIALS), inlay: 상감 색(속성 이름 | 금속 이름 | #hex),
//   hitsu: 보조 구멍(±13,0) 쓰나, motifs: [{ m: 문양, tech: relief|incise|pierce|inlay|nanako, ...변수 }] — 앞 = 주문양, 뒤 = 보조 문양
// }
// 타입 규칙(규칙서 3절): 물리 = 굵고 각짐·투각 적음·평테 / 특수 = 가늘고 투각 많음·둥근 테 / 혼합 = 중간·이중 테나 상감.
// 사신 = 금속 + 전통 문양(연꽃·국화·세이가이하·구름·칠보·아사노하·매화·귀갑…), 호로 = 뼈·흑요(+흑철·은·구리 보조) + 이빨·가면 금·호로 구멍.
// 사용자 2026-12-05 "블리치나 귀멸의 칼날처럼 색과 모양 자체가 다른 코등이가 진화체별로 필요해" — 실제 작품 코등이를 베끼지 않는 독자 디자인.

export const TSUBA_SPECS_V1 = {
  // ───────── 노멀 = 원형(丸形) ─────────
  "t4:normal:physical": {
    shinigami: { name: "백련", outline: { family: "round", r: 28 }, rim: { kind: "flat", w: 2.6 }, mat: "silver", inlay: "gold", hitsu: false,
      motifs: [{ m: "lotus", tech: "relief", n: 8 }, { m: "rings", tech: "inlay", at: [17.5] }] },
    hollow: { name: "마르티요", outline: { family: "round", r: 28 }, rim: { kind: "flat", w: 3 }, mat: "bone", inlay: "blood", hitsu: false,
      motifs: [{ m: "fangs", tech: "relief", n: 8, r0: 7, r1: 13.5 }, { m: "cracks", tech: "incise", n: 4, r0: 15, r1: 24 }] },
  },
  "t4:normal:special": {
    shinigami: { name: "현음", outline: { family: "round", r: 27.5 }, rim: { kind: "round", w: 2.2 }, mat: "shakudo", inlay: "silver", hitsu: true,
      motifs: [{ m: "rings", tech: "incise", at: [9.5, 12.5] }, { m: "crescent", tech: "pierce", n: 4, at: 20 }, { m: "rings", tech: "inlay", at: [23.6] }] },
    hollow: { name: "부오", outline: { family: "round", r: 27.5 }, rim: { kind: "round", w: 2.2 }, mat: "obsidian", inlay: "bone", hitsu: false,
      motifs: [{ m: "holes", tech: "pierce", n: 4, at: 20, r: 3.4 }, { m: "cracks", tech: "incise", n: 8, r0: 7, r1: 14 }, { m: "rings", tech: "inlay", at: [20] , w: 0.5 }] },
  },
  "t4:normal:mixed": {
    shinigami: { name: "천평환", outline: { family: "round", r: 28.5 }, rim: { kind: "double", w: 3 }, mat: "gold", inlay: null, hitsu: true,
      motifs: [{ m: "kiku", tech: "relief", n: 16 }, { m: "nanako", tech: "nanako" }] },
    hollow: { name: "에스칼레라", outline: { family: "round", r: 28.5 }, rim: { kind: "double", w: 3 }, mat: "iron", inlay: "blood", hitsu: false,
      motifs: [{ m: "steps", tech: "relief", at: [9, 12, 16.5, 20.5] }, { m: "rings", tech: "inlay", at: [24] }] },
  },

  // ───────── 물 = 국화형(菊形), 주문양 파도 ─────────
  "t4:water:physical": {
    shinigami: { name: "노도", outline: { family: "kiku", r: 28.5, petals: 8, depth: 3.2 }, rim: { kind: "flat", w: 2.8 }, mat: "iron", inlay: "silver", hitsu: false,
      motifs: [{ m: "wave", tech: "relief", at: 18.5, amp: 1.8, n: 8, w: 1.8 }, { m: "wave", tech: "inlay", at: 22.8, amp: 1, n: 8, w: 0.5, phase: 1 }] },
    hollow: { name: "라나", outline: { family: "kiku", r: 28.5, petals: 8, depth: 3.2 }, rim: { kind: "flat", w: 2.8 }, mat: "bone", inlay: "water", hitsu: false,
      motifs: [{ m: "fangs", tech: "relief", n: 8, r0: 15, r1: 22, outward: true }, { m: "rings", tech: "incise", at: [11] }, { m: "wave", tech: "inlay", at: 13, amp: 0.8, n: 8, w: 0.5 }] },
  },
  "t4:water:special": {
    // = 견본 tsuba-s-water (사용자 승인 방향) 그대로
    shinigami: { name: "연우", outline: { family: "kiku", r: 28.5, petals: 12, depth: 2.4 }, rim: { kind: "round", w: 2.4 }, mat: "silver", inlay: "water", hitsu: true,
      motifs: [{ m: "rings", tech: "incise", at: [9.6, 12.6] }, { m: "wave", tech: "relief", at: 18.6, amp: 1.2, n: 12, w: 1.2 }, { m: "wave", tech: "inlay", at: 22.2, amp: 0.9, n: 12, w: 0.5, phase: 1 }] },
    hollow: { name: "니에블라", outline: { family: "kiku", r: 28.5, petals: 12, depth: 2.4 }, rim: { kind: "round", w: 2.2 }, mat: "obsidian", inlay: "water", hitsu: false,
      motifs: [{ m: "tomoe", tech: "pierce", n: 8, at: 19.5 }, { m: "wave", tech: "incise", at: 11, amp: 1, n: 8, w: 0.7 }, { m: "rings", tech: "inlay", at: [15] }] },
  },
  "t4:water:mixed": {
    shinigami: { name: "백랑파", outline: { family: "kiku", r: 28.5, petals: 16, depth: 1.6 }, rim: { kind: "double", w: 3 }, mat: "shakudo", inlay: "silver", hitsu: true,
      motifs: [{ m: "wave", tech: "relief", at: 11, amp: 1, n: 8, w: 1.4 }, { m: "tomoe", tech: "pierce", n: 8, at: 20 }, { m: "wave", tech: "inlay", at: 23.4, amp: 0.7, n: 16, w: 0.5 }] },
    hollow: { name: "바라쿠다", outline: { family: "kiku", r: 28.5, petals: 16, depth: 1.6 }, rim: { kind: "double", w: 3 }, mat: "iron", inlay: "water", hitsu: false,
      motifs: [{ m: "fangs", tech: "relief", n: 16, r0: 7, r1: 13 }, { m: "wave", tech: "inlay", at: 19.5, amp: 1.2, n: 8, w: 0.5 }] },
  },

  // ───────── 불 = 불꽃·가시형 ─────────
  "t4:fire:physical": {
    shinigami: { name: "봉수대", outline: { family: "flame", r: 24, tongues: 4, len: 5 }, rim: { kind: "none" }, mat: "copper", inlay: "gold", hitsu: false,
      motifs: [{ m: "tongues", tech: "relief", n: 4, r0: 6.5, r1: 14, w: 0.6 }, { m: "edgeLine", tech: "inlay", inset: 2.6 }] },
    hollow: { name: "소로", outline: { family: "flame", r: 24, tongues: 4, len: 5 }, rim: { kind: "none" }, mat: "bone", inlay: "fire", hitsu: false,
      motifs: [{ m: "fangs", tech: "relief", n: 4, r0: 15, r1: 23, outward: true }, { m: "edgeLine", tech: "inlay", inset: 2.6 }] },
  },
  "t4:fire:special": {
    shinigami: { name: "석양홍", outline: { family: "flame", r: 22.5, tongues: 12, len: 6.5 }, rim: { kind: "none" }, mat: "gold", inlay: "fire", hitsu: false,
      motifs: [{ m: "rays", tech: "incise", n: 12, r0: 7, r1: 14 }, { m: "drops", tech: "pierce", n: 4, at: 18.5 }, { m: "edgeLine", tech: "inlay", inset: 2.4 }] },
    // = 견본 tsuba-h-fire (사용자 승인 방향) 그대로
    hollow: { name: "루시에르나가", outline: { family: "flame", r: 22.5, tongues: 8, len: 6.8 }, rim: { kind: "none" }, mat: "obsidian", inlay: "fire", hitsu: false,
      motifs: [{ m: "tongues", tech: "relief", n: 8, r0: 6.5, r1: 13.8, w: 0.55 }, { m: "rings", tech: "incise", at: [14.8] }, { m: "edgeLine", tech: "inlay", inset: 2.4 }] },
  },
  "t4:fire:mixed": {
    shinigami: { name: "천일야장도", outline: { family: "flame", r: 22.5, tongues: 8, len: 6.8 }, rim: { kind: "none" }, mat: "iron", inlay: "fire", hitsu: false,
      motifs: [{ m: "tongues", tech: "relief", n: 8, r0: 6.5, r1: 13.8, w: 0.55 }, { m: "edgeLine", tech: "inlay", inset: 2.4 }] },
    hollow: { name: "브라사", outline: { family: "flame", r: 23, tongues: 16, len: 5 }, rim: { kind: "none" }, mat: "iron", inlay: "fire", hitsu: false,
      motifs: [{ m: "cracks", tech: "incise", n: 8, r0: 7, r1: 18 }, { m: "dots", tech: "inlay", n: 8, at: 17.5, r: 1 }] },
  },

  // ───────── 흙 = 각형(角形) ─────────
  "t4:earth:physical": {
    shinigami: { name: "반석", outline: { family: "poly", r: 28.5, sides: 4, round: 0.35, rot: 0 }, rim: { kind: "flat", w: 3 }, mat: "iron", inlay: null, hitsu: false,
      motifs: [{ m: "diamonds", tech: "relief", at: 9.4, size: 3.4 }, { m: "nanako", tech: "nanako" }] },
    hollow: { name: "에스카라바호", outline: { family: "poly", r: 28.5, sides: 8, round: 0.25, rot: Math.PI / 8 }, rim: { kind: "flat", w: 3 }, mat: "bone", inlay: "earth", hitsu: false,
      motifs: [{ m: "plates", tech: "relief", n: 8, r0: 15, r1: 24 }, { m: "rings", tech: "inlay", at: [13] }] },
  },
  "t4:earth:special": {
    // = 견본 tsuba-s-earth (사용자 승인 방향) 그대로
    shinigami: { name: "만리장", outline: { family: "poly", r: 29, sides: 8, round: 0.25, rot: Math.PI / 8 }, rim: { kind: "double", w: 3 }, mat: "bronze", inlay: null, hitsu: true,
      motifs: [{ m: "nanako", tech: "nanako" }, { m: "diamonds", tech: "relief", at: 9.4, size: 3.4 }, { m: "mountains", tech: "pierce", at: 16.2 }] },
    hollow: { name: "무랄라", outline: { family: "poly", r: 28.5, sides: 4, round: 0.2, rot: 0 }, rim: { kind: "round", w: 2.4 }, mat: "obsidian", inlay: "earth", hitsu: false,
      motifs: [{ m: "petalHoles", tech: "pierce", n: 8, at: 20, len: 4, w: 1, off: 0 }, { m: "rings", tech: "incise", at: [10, 13] }] },
  },
  "t4:earth:mixed": {
    shinigami: { name: "태산압정", outline: { family: "poly", r: 28.5, sides: 6, round: 0.25, rot: 0 }, rim: { kind: "double", w: 3 }, mat: "copper", inlay: "gold", hitsu: true,
      motifs: [{ m: "mountains", tech: "relief", at: 15.5 }, { m: "rings", tech: "inlay", at: [12.5] }] },
    hollow: { name: "토르투가", outline: { family: "poly", r: 28.5, sides: 6, round: 0.25, rot: 0 }, rim: { kind: "double", w: 3 }, mat: "iron", inlay: "earth", hitsu: false,
      motifs: [{ m: "kikko", tech: "incise", cell: 6 }, { m: "rings", tech: "inlay", at: [12.5] }] },
  },

  // ───────── 뇌 = 이중 고리형 (원형 외곽 + 고리 사이 투각, 살 = 연결) ─────────
  "t4:thunder:physical": {
    shinigami: { name: "섬뢰각", outline: { family: "ring", r: 28, gap: 19.5, gapW: 3, spokes: 4, spokeW: 4.5 }, rim: { kind: "flat", w: 2.6 }, mat: "iron", inlay: "gold", hitsu: false,
      motifs: [{ m: "zigzag", tech: "inlay", n: 4, r0: 7, r1: 15, off: 0.785 }, { m: "rings", tech: "relief", at: [15.5], w: 0.9 }] },
    hollow: { name: "콜리브리", outline: { family: "ring", r: 28, gap: 19.5, gapW: 3, spokes: 4, spokeW: 4.5 }, rim: { kind: "flat", w: 2.6 }, mat: "bone", inlay: "thunder", hitsu: false,
      motifs: [{ m: "fangs", tech: "relief", n: 4, r0: 7, r1: 15, off: 0.785 }, { m: "zigzag", tech: "inlay", n: 4, r0: 21, r1: 25 }] },
  },
  "t4:thunder:special": {
    shinigami: { name: "운중뢰", outline: { family: "ring", r: 28, gap: 19, gapW: 3.6, spokes: 8, spokeW: 1.6 }, rim: { kind: "round", w: 2.2 }, mat: "silver", inlay: "thunder", hitsu: false,
      motifs: [{ m: "clouds", tech: "incise", at: 10.5 }, { m: "rings", tech: "inlay", at: [15] }] },
    hollow: { name: "토르멘타", outline: { family: "ring", r: 28, gap: 19, gapW: 3.6, spokes: 8, spokeW: 1.6 }, rim: { kind: "round", w: 2.2 }, mat: "obsidian", inlay: "thunder", hitsu: false,
      motifs: [{ m: "cracks", tech: "incise", n: 8, r0: 7, r1: 14 }, { m: "rings", tech: "inlay", at: [15] }] },
  },
  "t4:thunder:mixed": {
    shinigami: { name: "비전", outline: { family: "ring", r: 28.5, gap: 19.5, gapW: 3, spokes: 6, spokeW: 2.6 }, rim: { kind: "double", w: 3 }, mat: "copper", inlay: "thunder", hitsu: false,
      motifs: [{ m: "zigzag", tech: "relief", n: 4, r0: 7, r1: 15 }, { m: "rings", tech: "inlay", at: [24.4] }] },
    hollow: { name: "게파르도", outline: { family: "ring", r: 28.5, gap: 19.5, gapW: 3, spokes: 6, spokeW: 2.6 }, rim: { kind: "double", w: 3 }, mat: "iron", inlay: "thunder", hitsu: false,
      motifs: [{ m: "dots", tech: "inlay", n: 12, at: 11.5, r: 1 }, { m: "zigzag", tech: "relief", n: 4, r0: 21, r1: 25.5, off: 0.785 }] },
  },

  // ───────── 혈 · 독 · 허 ─────────
  "t4:blood:physical": {
    shinigami: { name: "주홍장", outline: { family: "oval", r: 29, ratio: 0.82 }, rim: { kind: "flat", w: 2.6 }, mat: "shakudo", inlay: "blood", hitsu: false,
      motifs: [{ m: "shoji", tech: "pierce", cell: 6, bar: 1.5, band: [16, 22.5] }, { m: "drops", tech: "inlay", n: 4, at: 11 }] },
    hollow: { name: "추파카브라", outline: { family: "oval", r: 29, ratio: 0.82 }, rim: { kind: "none" }, mat: "obsidian", inlay: "blood", hitsu: false,
      motifs: [{ m: "fangs", tech: "pierce", n: 8, r0: 15, r1: 23 }, { m: "drops", tech: "inlay", n: 4, at: 11 }] },
  },
  "t4:poison:special": {
    shinigami: { name: "칠보단혼사", outline: { family: "mokko", r: 28.5, lobes: 4, dent: 0.15 }, rim: { kind: "round", w: 2.4 }, mat: "bronze", inlay: "poison", hitsu: false,
      motifs: [{ m: "shippo", tech: "pierce", at: 20, r: 3.6 }, { m: "vine", tech: "relief" }, { m: "rings", tech: "inlay", at: [14.2] }] },
    hollow: { name: "비보라", outline: { family: "mokko", r: 28.5, lobes: 4, dent: 0.15 }, rim: { kind: "round", w: 2.4 }, mat: "iron", inlay: "poison", hitsu: false,
      motifs: [{ m: "scales", tech: "incise", cell: 8.5 }, { m: "rings", tech: "inlay", at: [13.5] }] },
  },
  "t4:kyo:mixed": {
    // forms.json retired: true (지금 게임에서 나오지 않음) — 표에는 두고, 렌더는 사용자 답에 따라
    shinigami: { name: "허곡", outline: { family: "kiku", r: 28.5, petals: 16, depth: 2.2 }, rim: { kind: "double", w: 3 }, mat: "gold", inlay: "kyo", hitsu: true,
      motifs: [{ m: "rings", tech: "incise", at: [9, 11.5, 14, 16.5] }, { m: "rings", tech: "inlay", at: [21.5] }] },
    hollow: { name: "바시오", outline: { family: "kiku", r: 28.5, petals: 8, depth: 4 }, rim: { kind: "none" }, mat: "silver", inlay: "kyo", hitsu: false,
      motifs: [{ m: "holes", tech: "pierce", n: 4, at: 20, r: 3.8, off: 0.785 }, { m: "rings", tech: "incise", at: [11] }] },
  },

  // ───────── 히든 10 (진화 연출과 같은 주제) ─────────
  "h4:fusion:water+earth": {
    // 물+흙 융합: 가로로 넓은 장구형 — 바위(흙) + 물결(물)
    shinigami: { name: "이소", outline: { family: "oval", r: 29, ratio: 1.22, waist: 2 }, rim: { kind: "double", w: 3 }, mat: "bronze", inlay: "water", hitsu: true,
      motifs: [{ m: "diamonds", tech: "relief", at: 9.4, size: 3 }, { m: "wave", tech: "inlay", at: 19.5, amp: 1, n: 8, w: 0.5 }] },
    hollow: { name: "판타노", outline: { family: "oval", r: 29, ratio: 1.22, waist: 2 }, rim: { kind: "round", w: 2.4 }, mat: "iron", inlay: "water", hitsu: false,
      motifs: [{ m: "bubbles", tech: "incise", at: 19 }, { m: "wave", tech: "inlay", at: 12, amp: 0.8, n: 8, w: 0.5 }] },
  },
  "h4:fusion:fire+thunder": {
    // 불+뇌 융합: 바람개비형(돌아가는 불 수레) — 히든 전용 계열
    shinigami: { name: "벽력화륜", outline: { family: "manji", r: 22.5, arms: 6, len: 6.5 }, rim: { kind: "none" }, mat: "copper", inlay: "thunder", hitsu: false,
      motifs: [{ m: "swirl", tech: "relief", n: 6, r0: 6.5, r1: 14 }, { m: "edgeLine", tech: "inlay", inset: 2.4 }] },
    hollow: { name: "센테야", outline: { family: "manji", r: 22.5, arms: 8, len: 5.5 }, rim: { kind: "none" }, mat: "obsidian", inlay: "thunder", hitsu: false,
      motifs: [{ m: "swirl", tech: "incise", n: 8, r0: 6.5, r1: 14 }, { m: "dots", tech: "inlay", n: 8, at: 18, r: 1 }] },
  },
  "h4:complete": {
    // 4속성형: 십이각 + 아사노하(삼잎) 투각(만화경 무늬)
    shinigami: { name: "만화경", outline: { family: "poly", r: 29, sides: 12, round: 0.2, rot: Math.PI / 12 }, rim: { kind: "double", w: 2.8 }, mat: "gold", inlay: null, hitsu: false,
      motifs: [{ m: "asanoha", tech: "pierce" }, { m: "kiku", tech: "relief", n: 12 }] },
    hollow: { name: "아르코이리스", outline: { family: "poly", r: 29, sides: 12, round: 0.2, rot: Math.PI / 12 }, rim: { kind: "round", w: 2.4 }, mat: "silver", inlay: "kyo", hitsu: false,
      motifs: [{ m: "arcs", tech: "relief", at: [17.5, 20.5, 23.5] }, { m: "rings", tech: "inlay", at: [12] }] },
  },
  "h4:fail": {
    // 실패형: 거친 각형(이 빠진 모서리) + 금
    shinigami: { name: "둔도", outline: { family: "poly", r: 28, sides: 4, round: 0.1, rot: Math.PI / 4, notch: 3 }, rim: { kind: "none" }, mat: "shakudo", inlay: null, hitsu: false,
      motifs: [{ m: "cracks", tech: "incise", n: 4, r0: 7, r1: 22 }] },
    hollow: { name: "아라포", outline: { family: "poly", r: 28, sides: 4, round: 0.1, rot: Math.PI / 4, notch: 3 }, rim: { kind: "none" }, mat: "copper", inlay: null, hitsu: false,
      motifs: [{ m: "cracks", tech: "incise", n: 6, r0: 7, r1: 22 }, { m: "holes", tech: "pierce", n: 2, at: 20, r: 2.6, off: 1.571 }] },
  },
  "h4:awakened": {
    // 각성형: 벽이 깨지며 흰빛 — 뻗는 가시 + 갈라진 금
    shinigami: { name: "환혼", outline: { family: "flame", r: 23, tongues: 8, len: 6.5, sharp: 6 }, rim: { kind: "none" }, mat: "silver", inlay: "gold", hitsu: false,
      motifs: [{ m: "cracks", tech: "incise", n: 8, r0: 7, r1: 20 }, { m: "rays", tech: "inlay", n: 8, r0: 15.5, r1: 21, off: 0.393 }] },
    hollow: { name: "아르바", outline: { family: "flame", r: 23, tongues: 8, len: 6.5, sharp: 6 }, rim: { kind: "none" }, mat: "silver", inlay: "bone",
      hitsu: false, motifs: [{ m: "rays", tech: "relief", n: 8, r0: 7, r1: 14, w: 0.9 }, { m: "cracks", tech: "incise", n: 8, r0: 15, r1: 22 }] },
  },
  "h4:frenzy": {
    // 폭주형: 좌우 대칭만(위로 길게 솟는 가시) — 히든만 허용된 비대칭
    shinigami: { name: "흑귀", outline: { family: "flame", r: 22, tongues: 10, len: 7.5, lopsided: 0.6 }, rim: { kind: "none" }, mat: "shakudo", inlay: "blood", hitsu: false,
      motifs: [{ m: "fangs", tech: "relief", n: 6, r0: 7, r1: 14 }, { m: "edgeLine", tech: "inlay", inset: 2.4 }] },
    hollow: { name: "프레네시", outline: { family: "flame", r: 22, tongues: 10, len: 7.5, lopsided: 0.6 }, rim: { kind: "none" }, mat: "copper", inlay: "blood", hitsu: false,
      motifs: [{ m: "cracks", tech: "incise", n: 6, r0: 7, r1: 22 }, { m: "edgeLine", tech: "inlay", inset: 2.4 }] },
  },
  "h4:restraint": {
    // 절제형: 목과형 + 대나무·물방울 파장
    shinigami: { name: "한매", outline: { family: "mokko", r: 28.5, lobes: 4, dent: 0.14 }, rim: { kind: "round", w: 2.6 }, mat: "silver", inlay: "gold", hitsu: false,
      motifs: [{ m: "ume", tech: "relief", at: 21 }, { m: "rings", tech: "incise", at: [9.5, 12, 14.5] }, { m: "dots", tech: "inlay", n: 4, at: 21, r: 0.9 }] },
    hollow: { name: "아유노", outline: { family: "mokko", r: 28.5, lobes: 4, dent: 0.14 }, rim: { kind: "round", w: 2.6 }, mat: "bone", inlay: "water", hitsu: false,
      motifs: [{ m: "bamboo", tech: "relief", at: 20 }, { m: "rings", tech: "inlay", at: [10, 13] }] },
  },
  "h4:stable": {
    // 안정형: 원형 + 가로로 팽팽한 실 한 가닥
    shinigami: { name: "정심", outline: { family: "round", r: 27 }, rim: { kind: "round", w: 2.4 }, mat: "iron", inlay: "silver", hitsu: false,
      motifs: [{ m: "line", tech: "inlay", w: 0.6 }, { m: "nanako", tech: "nanako" }] },
    hollow: { name: "칼마", outline: { family: "round", r: 27 }, rim: { kind: "round", w: 2.4 }, mat: "silver", inlay: "gold", hitsu: false,
      motifs: [{ m: "line", tech: "inlay", w: 0.6 }, { m: "rings", tech: "incise", at: [11] }] },
  },
  "h4:hunter": {
    // 사냥꾼: 세로로 긴 방패형 + 짐승 이빨
    shinigami: { name: "추성", outline: { family: "oval", r: 29, ratio: 0.78 }, rim: { kind: "flat", w: 2.6 }, mat: "iron", inlay: "gold", hitsu: false,
      motifs: [{ m: "fangs", tech: "relief", n: 8, r0: 15, r1: 22 }, { m: "stars", tech: "inlay", n: 4, at: 10.5 }] },
    hollow: { name: "카사도르", outline: { family: "oval", r: 29, ratio: 0.78 }, rim: { kind: "none" }, mat: "bone", inlay: "blood", hitsu: false,
      motifs: [{ m: "fangs", tech: "pierce", n: 10, r0: 16, r1: 23 }, { m: "eye", tech: "inlay", at: 0 }] },
  },
  "h4:void": {
    // 허무형: 팔목과(八木瓜) + 검은 구멍 + 눈
    shinigami: { name: "공화", outline: { family: "mokko", r: 28.5, lobes: 8, dent: 0.1 }, rim: { kind: "round", w: 2.2 }, mat: "shakudo", inlay: "kyo", hitsu: false,
      motifs: [{ m: "petalHoles", tech: "pierce", n: 8, at: 20 }, { m: "rings", tech: "incise", at: [10, 13.5], w: 1.2 }, { m: "rings", tech: "inlay", at: [16] }] },
    hollow: { name: "나다", outline: { family: "mokko", r: 28.5, lobes: 8, dent: 0.1 }, rim: { kind: "none" }, mat: "obsidian", inlay: "kyo", hitsu: false,
      motifs: [{ m: "rings", tech: "incise", at: [10, 12.5], w: 1.4 }, { m: "eye", tech: "inlay", at: 20, n: 4 }] },
  },
};
