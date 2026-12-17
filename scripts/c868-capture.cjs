// C.868 확인 캡처: 우라하라가 와 있을 때 월드맵 시장 얼굴 아이콘 · 시장 우라하라 이름표(배지 없음) (844×390 1배)
// 실행: node scripts/c868-capture.cjs [출력 폴더]
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(process.argv[2] || 'docs/captures/c868');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  try {
    const faction = process.env.FACTION || 'hollow';
    await page.goto(`${srv.url}?test=1`);
    await page.evaluate(() => localStorage.clear());
    await page.evaluate(async (faction) => {
      const g = await import('/src/game.ts'); const slots = await import('/src/saveSlots.ts'); const tut = await import('/src/engine/tutorial.ts');
      const tm = await import('/src/engine/testMode.ts');
      const store = tm.testStorage(localStorage); const now = Date.now(); const s = g.newSaveData(faction, now);
      s.name = '테스트'; s.gender = 'male'; s.help.tutorialSeen = true; for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
      s.evolution.tierIndex = 2; s.shared.unlocks.gear = now; s.shared.unlocks.pet = now;
      s.shared.wanderer.met = true; g.meetWanderer(s, { seed: 7, runId: 1 }, { lap: 1, cell: 1, at: now });
      slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
    }, faction);
    await page.goto(`${srv.url}?test=1`);
    await wait(1200);
    const cont = page.getByRole('button', { name: '이어하기' });
    if (await cont.count()) await cont.click({ timeout: 5000 });
    await wait(2200);
    for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut, .bha-modal').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
    await page.locator('.bha-prop--outside').first().click({ timeout: 5000 });
    await wait(2500);
    const n = await page.locator('.bha-prop--market .bha-prop__visitor').count();
    const badge = await page.locator('.bha-prop--market .bha-badge').count();
    console.log('worldmap visitor face', n, 'badge', badge);
    await page.screenshot({ path: path.join(OUT, `worldmap-${faction}.png`) });
    await page.locator('.bha-prop--market').first().click({ timeout: 5000 });
    await wait(2800);
    console.log('market wanderer badge', await page.locator('.bha-prop--wanderer .bha-badge').count(), 'wanderer prop', await page.locator('.bha-prop--wanderer').count());
    await page.screenshot({ path: path.join(OUT, `market-${faction}.png`) });
  } finally {
    await browser.close();
    srv.stop();
  }
})();
