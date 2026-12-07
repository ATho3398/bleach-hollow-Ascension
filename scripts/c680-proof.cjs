// C.680 proof (GDD 6-2 v6.407 일반 모험 스테이지 — 챕터 맵 전 임시 연결): 모험 준비 ★ 버튼 = 그 ★ 별칭의 가장 높은 열린 스테이지.
// 01 PC 호로 새 몸(1-1 만 열림 — ★1 '1-1 사막숲', ★2~ 잠김) · 02 PC 사신 3단계·옛 ★3 옮김(2-6 열림 — ★3 '2-6 가시무덤', ★2 '2-5'). 1배. 실행: node scripts/c680-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c680'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const PH = { viewport: { width: 796, height: 384 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function loadSave(page, url, fi, tier) {
  await page.goto(url);
  await wait(600);
  await page.evaluate(async ([fi, tier]) => {
    localStorage.clear();
    const g = await import('/src/game.ts');
    const F = await import('/src/data/factions/index.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const s = g.newSaveData(F.FACTIONS[fi].id, Date.now());
    s.name = '권영'; s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    for (const id of ['tiles', 'gear', 'battleItem', 'instinct', 'rankBattle', 'pet', 'weapon']) s.shared.unlocks[id] = 0;
    s.hogyoku.tabNotice = false; s.trackNotice = null;
    s.evolution.tierIndex = tier;
    s.evolution.formHistory = tier >= 3 ? ['t2:base', 't3:fire', 't4:fire:physical'] : ['t2:base', 't3:fire'];
    s.evolution.formId = s.evolution.formHistory[s.evolution.formHistory.length - 1];
    s.difficulty.unlocked = tier + 1;
    if (tier >= 2) { const A = await import('/src/engine/adventure.ts'); A.migrateStarsToAdventure(s.adventure, 3); }
    s.tiles.unlocked = true;
    g.writeSave(localStorage, s);
  }, [fi, tier]);
  await page.goto(url);
  await wait(1200);
  await page.getByRole('button', { name: /이어하기/ }).first().click({ timeout: 5000 }).catch(() => {});
  await wait(1200);
}

async function toDepart(page) {
  for (let t = 0; t < 12; t++) {
    if (await page.locator('[data-screen="expedition-plan"]').count()) return true;
    await page.getByRole('button', { name: /건너뛰기/ }).first().click({ timeout: 300 }).catch(() => {});
    await wait(300);
    await page.locator('.bha-prop--outside, .bha-worldmap [data-place="adventure"]').first().click({ timeout: 2000 }).catch(() => {});
    await wait(900);
    await page.getByRole('button', { name: /^(확인|나간다)$/ }).first().click({ timeout: 300 }).catch(() => {});
  }
  return false;
}

const state = (page) => page.evaluate(() => ({
  stars: [...document.querySelectorAll('[data-plan-prep] [data-difficulty]')].map((b) => ({ star: b.dataset.difficulty, text: b.textContent.trim(), disabled: b.disabled, on: b.classList.contains('is-on'), title: b.title || null, w: Math.round(b.getBoundingClientRect().width), right: Math.round(b.getBoundingClientRect().right) })),
  info: document.querySelector('[data-difficulty-info]')?.textContent ?? null,
  overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
}));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const server = await startServer();
  const browser = await chromium.launch();
  const proof = { errors: [], shots: [], steps: {} };
  try {
    for (const [tag, fi, tier, file, pick] of [['new', 0, 0, '01-pc-hollow-new-1-1.png', 0], ['star3', 1, 2, '02-pc-shinigami-t3-2-6.png', 2]]) {
      const ctx = await browser.newContext(PC);
      const page = await ctx.newPage();
      page.on('pageerror', (e) => proof.errors.push(`${tag}: ${e.message}`));
      await loadSave(page, server.url, fi, tier);
      if (!(await toDepart(page))) { await page.screenshot({ path: path.join(OUT, `fail-${tag}.png`) }); throw new Error(`${tag}: 모험 준비 화면에 못 감`); }
      await wait(800);
      proof.steps[tag] = await state(page);
      await page.screenshot({ path: path.join(OUT, file) });
      proof.shots.push(file);
      if (pick) { await page.locator(`[data-plan-prep] [data-difficulty="${pick}"]`).click(); await wait(400); proof.steps[tag + '-pick' + pick] = await state(page); await page.screenshot({ path: path.join(OUT, file.replace('.png', `-star${pick}.png`)) }); proof.shots.push(file.replace('.png', `-star${pick}.png`)); }
      await ctx.close();
    }
  } finally {
    await browser.close();
    server.stop();
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 2));
  }
})().catch((e) => { console.error(e); process.exit(1); });
