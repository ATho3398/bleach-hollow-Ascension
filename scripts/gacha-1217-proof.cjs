// 가챠 상점 카드 2장 + 뽑기 창 캡처 (1배, 844×390): ① 카드 2장 ② 타일 뽑기 창 ③ 10연속 확인 창 ④ 10연속 결과
// 실행: node scripts/gacha-1217-proof.cjs → docs/captures/gacha-1217/
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/gacha-1217');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(srv.url);
    await page.evaluate(() => localStorage.clear());
    await page.evaluate(async () => {
      const G = await import('/src/game.ts');
      const slots = await import('/src/saveSlots.ts');
      const U = await import('/src/engine/unlocks.ts');
      const cs = await import('/src/cloudSave.ts');
      const T = await import('/src/engine/tutorial.ts');
      const now = Date.now();
      const s = G.newSaveData('hollow', now);
      s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
      for (const id of U.FEATURE_IDS) if (id !== 'accessory' && id !== 'smith') s.shared.unlocks[id] ??= now;
      for (const g of T.GUIDE_IDS) s.help.guides[g] = 'done';
      G.grantStarterTiles(s);
      s.shared.tradeCoins = 2345678;
      localStorage.setItem(cs.CLOUD_GATE_KEY, JSON.stringify({ at: now }));
      slots.writeSlotSave(localStorage, s, 1); slots.touchSlot(localStorage, 1, now);
    });
    await page.goto(srv.url); await wait(1500);
    await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
    for (let i = 0; i < 5; i++) await page.locator('.bha-confirm .bha-btn, .bha-overlay .bha-btn').filter({ hasText: /^(나중에|닫기|확인|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
    await page.locator('.bha-prop--outside').first().click({ timeout: 3000 }).catch(() => {}); await wait(900);
    await page.locator('.bha-worldmap [data-place="market"]').first().click({ timeout: 3000 }).catch(() => {}); await wait(1500);
    await page.locator('.bha-market [data-spot="traitShop"]').first().click({ timeout: 3000 }).catch(() => {}); await wait(1200);
    console.log('cards', await page.locator('[data-gacha]').allTextContents());
    await page.screenshot({ path: path.join(OUT, '1-cards.png') });
    await page.locator('[data-gacha="tile-draw"]').click(); await wait(700);
    console.log('acts', await page.locator('.bha-itemmodal__acts .bha-btn').allTextContents());
    await page.screenshot({ path: path.join(OUT, '2-window.png') });
    await page.locator('[data-act="draw-10"]').click(); await wait(600);
    console.log('confirm', await page.locator('.bha-confirm').last().textContent());
    await page.screenshot({ path: path.join(OUT, '3-confirm.png') });
    await page.locator('.bha-confirm .bha-btn').filter({ hasText: /^뽑기$/ }).click(); await wait(900);
    console.log('result', await page.locator('[data-gacha-result]').getAttribute('data-gacha-result'));
    await page.screenshot({ path: path.join(OUT, '4-result.png') });
  } finally {
    console.log('errors', errors);
    await browser.close();
    srv.close?.();
    await srv.stop?.();
    process.exit(0);
  }
})();
