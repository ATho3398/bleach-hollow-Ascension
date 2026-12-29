// 코등이 v3 렌더 (C.990 사용자 2026-12-29 체크): node scripts/pixelfx/tsuba-v3.mjs [--only 3,23]
// docs/design/tsuba/v3.json 의 칸마다 rot(세로로 길게)·fill(음양각 채움)·mat(금 = 사신 / 은 = 호로 / keep = 견본 재질)로 custom/tsuba 를 다시 그린다.
// 결과 = vendor/pixelfx/records/tsuba-v3/<번호>/custom/tsuba/tsuba.png (1번 기준 그림은 custom/tsuba-front 그대로 금).
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, cpSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const FX = join(ROOT, "vendor/pixelfx"), SRC = join(ROOT, "scripts/pixelfx/custom/custom");
const cat = JSON.parse(readFileSync(join(ROOT, "docs/design/tsuba/catalog.json"), "utf8")).items;
const v3 = JSON.parse(readFileSync(join(ROOT, "docs/design/tsuba/v3.json"), "utf8")).items;
const args = process.argv.slice(2);
const only = args.includes("--only") ? args[args.indexOf("--only") + 1].split(",").map(Number) : null;

mkdirSync(join(FX, "src/fx/custom"), { recursive: true });
for (const f of readdirSync(SRC)) if (f.endsWith(".js")) cpSync(join(SRC, f), join(FX, "src/fx/custom", f));
let n = 0;
for (const it of cat) {
  const e = v3[it.no];
  if (!e || e.drop || (only && !only.includes(it.no))) continue;
  const out = join(FX, "records/tsuba-v3", String(it.no));
  if (it.effect) { execFileSync("node", ["tools/render.mjs", it.effect, "--sheet", "--out", out], { cwd: FX, stdio: "ignore" }); n++; continue; }
  const v1 = it.set === "v1";
  const mat = e.mat === "keep" ? "" : e.mat === "gold" ? (v1 ? "gold1" : "gold") : "silver";
  const opts = { form: it.form, faction: it.faction, mat, set: v1 ? "v1" : "", rot: e.rot || false, fill: e.fill ?? -1 };
  execFileSync("node", ["tools/render.mjs", "custom/tsuba", "--sheet", "--opts", JSON.stringify(opts), "--out", out], { cwd: FX, stdio: "ignore" });
  n++;
}
console.log(`코등이 v3 ${n}장 → ${join(FX, "records/tsuba-v3")}`);
