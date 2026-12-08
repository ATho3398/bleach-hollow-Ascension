// 코등이 56칸 한꺼번에 렌더: node scripts/pixelfx/tsuba-render.mjs [--gold] [--gif] [--only 진화체id,...] [--v1 = 원형 1차판 표, records/tsuba-v1/]  (vendor/pixelfx 필요: npm run fx:fetch)
// custom/*.js 를 vendor 에 겹쳐 넣고, 칸마다 custom/tsuba 를 --sheet 로 렌더 → vendor/pixelfx/records/tsuba/<종족>/<id>/ 에 남긴다.
// --gold: 사용자 2026-12-08 "얘네 말고는 싹다 금색으로" — 견본 3칸(KEEP) 밖은 바탕 재질을 금으로.
import { execFileSync } from "node:child_process";
import { cpSync, readdirSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { TSUBA_SPECS } from "./custom/custom/_tsuba-specs.js";
import { TSUBA_SPECS_V1 } from "./custom/custom/_tsuba-specs-v1.js";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const FX = join(ROOT, "vendor/pixelfx"), SRC = join(ROOT, "scripts/pixelfx/custom/custom");
const KEEP = new Set(["t4:water:special|shinigami", "t4:fire:special|hollow", "t4:earth:special|shinigami"]); // 사용자 승인 견본(색 그대로)
const args = process.argv.slice(2), gold = args.includes("--gold"), gif = args.includes("--gif"), v1 = args.includes("--v1");
const only = args.includes("--only") ? args[args.indexOf("--only") + 1].split(",") : null;

mkdirSync(join(FX, "src/fx/custom"), { recursive: true });
for (const f of readdirSync(SRC)) if (f.endsWith(".js")) cpSync(join(SRC, f), join(FX, "src/fx/custom", f));
let n = 0;
for (const [form, row] of Object.entries(v1 ? TSUBA_SPECS_V1 : TSUBA_SPECS)) {
  if (only && !only.includes(form)) continue;
  for (const faction of Object.keys(row)) {
    const mat = gold && !KEEP.has(`${form}|${faction}`) ? (v1 ? "gold1" : "gold") : "";
    const out = join(FX, v1 ? "records/tsuba-v1" : "records/tsuba", faction, form.replace(/[:+]/g, "_"));
    execFileSync("node", ["tools/render.mjs", "custom/tsuba", "--sheet", ...(gif ? ["--gif"] : []), "--opts", JSON.stringify({ form, faction, mat, set: v1 ? "v1" : "" }), "--out", out], { cwd: FX, stdio: "ignore" });
    n++;
  }
}
console.log(`코등이 ${n}장 → ${join(FX, v1 ? "records/tsuba-v1" : "records/tsuba")}`);
