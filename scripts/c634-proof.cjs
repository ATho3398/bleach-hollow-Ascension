// C.634 proof (GDD 6-12 v6.350 획득 보상 바둑판 3차): 1배 844×390.
// 01 타일 뽑기 — 받은 타일 칸 + 말풍선(보유 n장) · 02 튜토리얼 목표 상세 — 보상 칸(받기 전 미리보기)
// 화면 함수를 게임 안에서 그대로 부른다
// 실행: node scripts/c634-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c634'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const TUE = Date.UTC(2026, 11, 1, 3); // KST 화요일 낮 — 요일던전 장비 재료

async function seedHome(page, url) {
  await page.goto(url); await wait(600);
  await page.evaluate(async () => {
    localStorage.clear();
    const g = await import('/src/game.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const s = g.newSaveData('hollow', Date.now());
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true; s.lastSeenAt = Date.now();
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.evolution.tierIndex = 2; s.evolution.formHistory = ['t2:base', 't3:fire']; s.evolution.formId = 't3:fire';
    s.difficulty.unlocked = 3; s.tower.best = 1;
    for (const id of ['tiles', 'gear', 'battleItem', 'instinct', 'rankBattle', 'pet']) s.shared.unlocks[id] = 0;
    s.shared.food.sushi = 2; s.shared.tradeCoins = 1200;
    s.hogyoku.tabNotice = false; s.trackNotice = null;
    g.writeSave(localStorage, s);
  });
  await page.goto(url); await wait(1200);
  await page.getByRole('button', { name: /이어하기/ }).first().click({ timeout: 5000 }); await wait(1800);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  try {
    const page = await browser.newPage(PC);
    page.on('pageerror', (e) => proof.errors.push(e.message.slice(0, 200)));
    await page.clock.setFixedTime(new Date(TUE));
    await seedHome(page, srv.url);
    // 01 타일 뽑기
    await page.evaluate(async () => {
      const gv = await import('/src/ui/guideView.ts');
      const fa = await import('/src/data/factions/index.ts');
      gv.tileDrawCard(fa.getFaction('hollow'), 'env-training', 2, () => {});
    });
    await wait(2600);
    const cell = page.locator('.bha-rewards__cell').first();
    await cell.click();
    await page.locator('[data-reward-tip]').waitFor({ timeout: 4000 });
    await wait(300);
    proof.checks.tile = await page.evaluate(() => ({ cells: [...document.querySelectorAll('.bha-rewards__cell')].map((c) => c.getAttribute('aria-label')), tip: document.querySelector('[data-reward-tip]')?.textContent?.replace(/\s+/g, ' ') ?? null }));
    await shot(page, '01-tile-draw-cell');
    await page.keyboard.press('Escape'); await wait(300);
    // 02 튜토리얼 목표 상세
    proof.checks.goals = await page.evaluate(async () => {
      document.querySelectorAll('.bha-overlay, [data-reward-tip]').forEach((n) => n.remove());
      const g = await import('/src/game.ts');
      const tv = await import('/src/ui/tutorialGoalsView.ts');
      const fa = await import('/src/data/factions/index.ts');
      const s = g.loadSave(localStorage);
      const root = document.querySelector('.bha-lcd__view') ?? document.getElementById('app');
      root.replaceChildren();
      tv.tutorialGoalsView(root, fa.getFaction('hollow'), s, () => {});
      return true;
    });
    await wait(600);
    const row = page.locator('.bha-mdrow').nth(1);
    if (await row.count()) await row.click();
    await wait(600);
    proof.checks.goalCells = await page.evaluate(() => [...document.querySelectorAll('.bha-rewards__cell')].map((c) => c.getAttribute('aria-label')));
    await shot(page, '02-goal-reward-cells');
    await page.close();
  } catch (e) {
    proof.errors.push(String((e && e.stack) || e).slice(0, 600));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
    process.exit(0);
  }
})();
