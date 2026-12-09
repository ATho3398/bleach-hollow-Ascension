// 코등이 — 배정 표 한 칸 그리기 (블리치 할로우 어센션 커스텀). 규칙서 docs/design/tsuba/RULES.md, 표 _tsuba-specs.js, 문양 _tsuba-motifs.js.
// 옵션: form = 진화체 id(forms.json 4단계), faction = 종족 키(factions/*.json 이름), mat = 바탕 재질 덮어쓰기(빈 값 = 표대로).
// 사용자 2026-12-08 "얘네(견본 3장) 말고는 싹다 금색으로 뽑아" → 렌더 스크립트가 견본 칸 밖은 mat: "gold" 로 부른다.
import { drawTsuba, MATERIALS, OUTLINES } from "./_tsuba.js";
import { MOTIFS } from "./_tsuba-motifs.js";
import { drawShapeTsuba, distAt } from "./_tsuba.js";
import { TSUBA_SPECS } from "./_tsuba-specs.js";
import { TSUBA_SPECS_V1 } from "./_tsuba-specs-v1.js";

export const meta = {
  name: "코등이 — 진화체별",
  desc: "Tsuba (custom): one sword guard from the evolution-form table — outline family, material, inlay and motifs come from the spec table.",
  tags: ["custom", "item", "weapon", "tsuba", "loop"],
  size: [64, 64], origin: [32, 32], duration: 2.4, loop: true, fps: 30, bg: "dark",
  options: { form: "t4:normal:physical", faction: "shinigami", mat: "", set: "" }, // set: "v1" = 원형 1차판 표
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

const cache = new Map();
export function buildSpec(form, faction, matOverride, set = "") {
  const key = `${set}|${form}|${faction}|${matOverride}`;
  if (cache.has(key)) return cache.get(key);
  const s = (set === "v1" ? TSUBA_SPECS_V1 : TSUBA_SPECS)[form]?.[faction];
  if (!s) throw new Error(`코등이 표에 없음: ${form} ${faction}`);
  const mat = matOverride || s.mat;
  const spec = { shape: s.shape, outline: s.outline, rim: s.rim, mat, inlay: inlayHex(s.inlay, mat), hitsu: s.hitsu };
  const ctx = { edge: s.outline ? OUTLINES[s.outline.family](s.outline) : null, dist: (x, y) => distAt(spec, x, y) };
  spec.layers = s.motifs.map((m) => { const r = MOTIFS[m.m](m, ctx); return { tech: m.tech, zone: r.zone, mask: r.mask }; });
  cache.set(key, spec);
  return spec;
}

export function draw(p, t, o) {
  const spec = buildSpec(o.form, o.faction, o.mat, o.set);
  (spec.shape ? drawShapeTsuba : drawTsuba)(p, t, spec); // shape = v0.2 자유 실루엣, outline = 견본 3장(옛 r(θ) 외곽)
}
