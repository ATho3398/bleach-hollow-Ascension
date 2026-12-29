// 코등이 — 배정 표 한 칸 그리기 (블리치 할로우 어센션 커스텀). 규칙서 docs/design/tsuba/RULES.md, 표 _tsuba-specs.js, 문양 _tsuba-motifs.js.
// 옵션: form = 진화체 id(forms.json 4단계), faction = 종족 키(factions/*.json 이름), mat = 바탕 재질 덮어쓰기(빈 값 = 표대로).
// 사용자 2026-12-08 "얘네(견본 3장) 말고는 싹다 금색으로 뽑아" → 렌더 스크립트가 견본 칸 밖은 mat: "gold" 로 부른다.
import { drawTsuba, MATERIALS, OUTLINES } from "./_tsuba.js";
import { MOTIFS } from "./_tsuba-motifs.js";
import { drawShapeTsuba, distAt, ringHole } from "./_tsuba.js";
import { TSUBA_SPECS } from "./_tsuba-specs.js";
import { TSUBA_SPECS_V1 } from "./_tsuba-specs-v1.js";

export const meta = {
  name: "코등이 — 진화체별",
  desc: "Tsuba (custom): one sword guard from the evolution-form table — outline family, material, inlay and motifs come from the spec table.",
  tags: ["custom", "item", "weapon", "tsuba", "loop"],
  size: [64, 64], origin: [32, 32], duration: 2.4, loop: true, fps: 30, bg: "dark",
  options: { form: "t4:normal:physical", faction: "shinigami", mat: "", set: "", rot: false, fill: -1 }, // set: "v1" = 원형 1차판 표
  // rot = 가로로 긴 모양을 세로로(C.990 사용자 2026-12-29 "동그라미는 그냥 가로세로만 바꿔줘. 세로로 길게") — 칼날 구멍·받침·보조 구멍은 그 자리 그대로
  // fill = 음양각 채움 무늬 번호(FILLS, -1 = 없음 — 사용자 "세모는 형태는 좋은데 안에 음양각 무늬가 적어서 더 꽉차보이게 채워주고")
};

/** 상감 색: 속성 = 디자인 토큰 속성 색(--bha-el-*)을 금속 위에서 보이게 밝힌 값, 금속 = 그 재질 램프의 밝은 단 */
const INLAY = {
  normal: "#c8c0b0", water: "#4fa8f0", fire: "#ff7a2a", earth: "#d8b070", thunder: "#f2dc48",
  blood: "#e0383c", poison: "#a8c040", kyo: "#b48ce8",
};
const inlayHex = (k, mat) => {
  if (!k) return null;
  if (k.startsWith("#")) return k;
  if (INLAY[k]) return INLAY[k];
  if (k === mat) return k === "gold" ? MATERIALS.silver[5] : MATERIALS.gold[5]; // 바탕과 같은 금속이면 안 보이니 금↔은
  return MATERIALS[k][5];
};

/** 세로로 돌림: 위아래를 합쳐(상하 대칭) 90° 돌림 — N(x, y) = S(y, x) ∪ S(y, -x). 좌우 대칭이 그대로 지켜지고 가로로 긴 모양이 세로로 긴 모양이 된다 */
const rot90 = (f) => (x, y) => f(y, x) || f(y, -x);
/** 세로로 늘림(rot = "tall"): 위아래가 다른 모양(지평선 해 등)은 돌리지 않고 가로를 줄이고 세로를 늘린다 — 몸 높이 가운데를 판 가운데로 */
const tall = (f, k, cy) => (x, y) => f(x * k, y / k + cy);
/** 채움 무늬(바탕을 비워 두지 않게): 바깥 문양대 양각 + 남은 바탕 나나코(어자문). 칸마다 번호로 골라 서로 다르게 */
export const FILLS = [
  [{ m: "nanako", tech: "nanako" }, { m: "vine", tech: "relief", at: 21.5 }, { m: "rings", tech: "incise", at: [14.6, 26.4], w: 0.6 }, { m: "dots", tech: "relief", n: 8, at: 10.5, r: 1.3, off: Math.PI / 8 }],
  [{ m: "nanako", tech: "nanako" }, { m: "scales", tech: "incise", cell: 5 }, { m: "stars", tech: "relief", n: 4, at: 10.5 }],
  [{ m: "nanako", tech: "nanako" }, { m: "asanoha", tech: "relief", n: 12, r0: 15.5, r1: 26, w: 1.3 }, { m: "rays", tech: "incise", n: 12, r0: 7, r1: 13.6, w: 0.5, off: Math.PI / 12 }],
  [{ m: "nanako", tech: "nanako" }, { m: "kikko", tech: "incise", cell: 6 }, { m: "clouds", tech: "relief", at: 10.5, size: 3.2 }],
  [{ m: "nanako", tech: "nanako" }, { m: "arcs", tech: "relief", at: [16.5, 20, 23.5, 27], w: 0.8, span: 0.7 }, { m: "drops", tech: "relief", n: 4, at: 10.5, r: 1.8 }],
  [{ m: "nanako", tech: "nanako" }, { m: "tomoe", tech: "relief", n: 8, at: 20, r: 2.4 }, { m: "rings", tech: "incise", at: [15, 25.5], w: 0.6 }, { m: "rays", tech: "incise", n: 16, r0: 7, r1: 14, w: 0.5 }],
  [{ m: "nanako", tech: "nanako" }, { m: "wave", tech: "relief", at: 18, amp: 1.4, n: 10, w: 1.1 }, { m: "wave", tech: "incise", at: 22.5, amp: 1, n: 10, w: 0.6, phase: 1 }, { m: "wave", tech: "relief", at: 26.5, amp: 0.9, n: 10, w: 0.9 }, { m: "diamonds", tech: "relief", at: 9.4, size: 2.6 }],
  [{ m: "nanako", tech: "nanako" }, { m: "plates", tech: "incise", n: 12, r0: 15, r1: 28 }, { m: "kiku", tech: "relief", n: 12, r0: 6.5, r1: 13.6 }],
];

const cache = new Map();
export function buildSpec(form, faction, matOverride, set = "", rot = false, fill = -1) {
  const key = `${set}|${form}|${faction}|${matOverride}|${rot}|${fill}`;
  if (cache.has(key)) return cache.get(key);
  const s = (set === "v1" ? TSUBA_SPECS_V1 : TSUBA_SPECS)[form]?.[faction];
  if (!s) throw new Error(`코등이 표에 없음: ${form} ${faction}`);
  const mat = matOverride || s.mat;
  const R = rot === "tall" ? (f) => tall(f, 1.7, -3.5) : rot ? rot90 : (f) => f;
  const spec = { shape: s.shape && rot ? R(s.shape) : s.shape, outline: s.outline, rim: s.rim, mat, inlay: inlayHex(s.inlay, mat), hitsu: s.hitsu };
  let edge = s.outline ? OUTLINES[s.outline.family](s.outline) : null;
  if (edge && rot) { const e0 = edge; edge = (a) => Math.max(e0(Math.PI / 2 - a), e0(a - Math.PI / 2)); spec.edge = edge; if (s.outline.family === "ring") spec.ringHole = rot90((x, y) => ringHole(s.outline, x, y)); }
  const ctx = { edge, dist: (x, y) => distAt(spec, x, y) };
  // 몸 모양을 따라 긋는 문양(inset = 외곽에서 일정 거리)은 이미 돌린 몸을 읽으니 다시 돌리지 않음
  // 채움 무늬를 먼저 깔고 원래 문양을 그 위에(원래 문양이 가려지지 않게)
  const fills = (fill >= 0 ? FILLS[fill % FILLS.length] : []).map((m) => ({ m, own: false }));
  const motifs = [...fills, ...s.motifs.map((m) => ({ m, own: true }))];
  spec.layers = motifs.map(({ m, own }) => { const r = MOTIFS[m.m](m, ctx); return { tech: m.tech, zone: r.zone, mask: rot && own && m.m !== "inset" ? R(r.mask) : r.mask }; });
  cache.set(key, spec);
  return spec;
}

export function draw(p, t, o) {
  const spec = buildSpec(o.form, o.faction, o.mat, o.set, o.rot || false, o.fill ?? -1);
  (spec.shape ? drawShapeTsuba : drawTsuba)(p, t, spec); // shape = v0.2 자유 실루엣, outline = 견본 3장(옛 r(θ) 외곽)
}
