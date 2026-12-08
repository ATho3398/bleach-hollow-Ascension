// 코등이 배정 표 검사 (규칙서 docs/design/tsuba/RULES.md 3·4·7절): node scripts/pixelfx/tsuba-check.mjs [--table]
// - 4단계 진화체 전부(forms.json tier 4) × 종족(src/data/factions/*.json) 칸이 있나
// - 종족 안에서 (외곽 계열 + 바탕 재질) 겹침 없나 · 기법 ≤ 3 (이중 고리형 = 투각 포함) · 계열·재질 이름이 맞나
// --table 이면 사람용 표(마크다운)를 찍는다.
import { readFileSync, readdirSync } from "node:fs";
import { TSUBA_SPECS } from "./custom/custom/_tsuba-specs.js";

const FAMILIES = ["round", "mokko", "poly", "kiku", "ring", "flame", "oval", "manji"];
const HIDDEN_ONLY = ["manji"];
const MATS = ["gold", "silver", "iron", "shakudo", "copper", "bronze", "bone", "obsidian"];
const root = new URL("../../", import.meta.url);
const forms = JSON.parse(readFileSync(new URL("src/data/evolution/forms.json", root)));
const t4 = (Array.isArray(forms) ? forms : forms.forms ?? Object.values(forms)).filter((f) => f.tier === 4);
const factions = readdirSync(new URL("src/data/factions/", root)).filter((f) => f.endsWith(".json")).map((f) => f.replace(".json", ""));

const errs = [], seen = {};
const techs = (s) => new Set([...s.motifs.map((m) => m.tech), ...(s.outline.family === "ring" ? ["pierce"] : [])]);
for (const f of t4) {
  const row = TSUBA_SPECS[f.id];
  if (!row) { errs.push(`${f.id}: 칸 없음`); continue; }
  for (const fac of factions) {
    const s = row[fac];
    if (!s) { errs.push(`${f.id} ${fac}: 칸 없음`); continue; }
    const fam = s.outline.family;
    if (!FAMILIES.includes(fam)) errs.push(`${f.id} ${fac}: 모르는 계열 ${fam}`);
    if (HIDDEN_ONLY.includes(fam) && !f.hidden) errs.push(`${f.id} ${fac}: ${fam} 은 히든 전용`);
    if (!MATS.includes(s.mat)) errs.push(`${f.id} ${fac}: 모르는 재질 ${s.mat}`);
    if (techs(s).size > 3) errs.push(`${f.id} ${fac}: 기법 ${techs(s).size}가지(최대 3)`);
    const key = `${fac}|${fam}|${s.mat}`;
    if (seen[key]) errs.push(`${f.id} ${fac}: 계열+재질 ${fam}+${s.mat} 이 ${seen[key]} 와 겹침`);
    seen[key] = f.id;
  }
}
for (const id of Object.keys(TSUBA_SPECS)) if (!t4.some((f) => f.id === id)) errs.push(`${id}: forms.json 4단계에 없음`);

if (process.argv.includes("--table")) {
  const FAM = { round: "원형", mokko: "목과형", poly: "각형", kiku: "국화형", ring: "이중고리", flame: "불꽃", oval: "방패/장구", manji: "바람개비" };
  const MAT = { gold: "금", silver: "은", iron: "흑철", shakudo: "적동", copper: "구리", bronze: "청동", bone: "뼈", obsidian: "흑요" };
  const MOT = { lotus: "연꽃", fangs: "이빨", cracks: "금", rings: "고리", crescent: "초승달", holes: "구멍", kiku: "국화", nanako: "나나코", steps: "계단", wave: "물결", tomoe: "도모에", tongues: "불꽃혀", edgeLine: "외곽줄", rays: "빛살", drops: "방울", dots: "점", diamonds: "바위", plates: "갑각", mountains: "산", bricks: "벽돌", kikko: "귀갑", zigzag: "번개", clouds: "구름", shoji: "격자문", shippo: "칠보", vine: "당초", scales: "비늘", bubbles: "거품", swirl: "소용돌이", asanoha: "삼잎", arcs: "무지개띠", ume: "매화", bamboo: "대나무", line: "팽팽한실", stars: "별", eye: "눈", petalHoles: "꽃잎구멍" };
  const TECH = { relief: "양", incise: "음", pierce: "투", inlay: "상", nanako: "나" };
  const col = (s) => {
    const o = s.outline, v = o.petals ?? o.sides ?? o.tongues ?? o.spokes ?? o.lobes ?? o.arms ?? (o.ratio ? o.ratio : "");
    const mot = s.motifs.map((m) => `${MOT[m.m] ?? m.m}(${TECH[m.tech]})`).join("·");
    return `${s.name} — ${FAM[o.family]}${v !== "" ? v : ""} ${MAT[s.mat]}${s.inlay ? "+" + s.inlay : ""} · ${mot}`;
  };
  console.log(`| 진화체 | ${factions.join(" | ")} |\n|---|${factions.map(() => "---").join("|")}|`);
  for (const f of t4) console.log(`| ${f.id}${f.retired ? " (퇴역)" : ""} | ${factions.map((fac) => col(TSUBA_SPECS[f.id][fac])).join(" | ")} |`);
}
if (errs.length) { console.error(errs.join("\n")); process.exit(1); }
console.error(`코등이 표 OK — ${t4.length}종 × ${factions.length}종족 = ${t4.length * factions.length}칸`);
