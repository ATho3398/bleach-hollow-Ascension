// C.796 각인 개편 확인 (1배): 01 무기 탭(부위 카드 3 + 각인 카드) · 02 각인 창(그림 없음·칸 3개·[각인 강화]) · 03 [각인 강화] → 소모품 '각인' 칸 + 각인 강화 창 ·
// 04 강화 한 번 뒤 · 05 소모품 '각인' 칸(머리 줄 [각인 강화][각인 합성]) · 06 각인 합성 창(재료 3개 넣음). 저장 = docs/captures/c796/
// 실행: node scripts/c796-proof.cjs
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c796');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => proof.errors.push(e.message));
  const shot = async (name) => { await page.screenshot({ path: path.join(OUT, name) }); proof.shots.push(name); };
  try {
    await page.goto(`${srv.url}?test=1`);
    await page.evaluate(() => localStorage.clear());
    await page.evaluate(async () => {
      const tm = await import('/src/engine/testMode.ts');
      const slots = await import('/src/saveSlots.ts');
      const store = tm.testStorage(localStorage);
      const now = Date.now();
      const s = tm.newTestSave('shinigami', now);
      s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
      tm.setForm(s, 't4:water:physical', now);
      s.weapon = { parts: { handle: 40, guard: 20, blade: 50 }, engraves: ['eg:aspd:rare', null, 'eg:atk:epic:1'] };
      s.shared.refineStones = 400; s.shared.tradeCoins = 60000;
      s.shared.engraves = { 'eg:atk:normal': 2, 'eg:int:normal': 1, 'eg:bspd:rare': 3, 'eg:element:epic': 1, 'eg:blockShare:legendary:2': 1 };
      slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
    });
    await page.goto(`${srv.url}?test=1`); await wait(1500);
    await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
    for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
    await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 }); await wait(700);
    await page.locator('.bha-chest-page .bha-lcdpage__aside [role="tab"]', { hasText: '무기' }).first().click(); await wait(800);
    proof.checks.cards = await page.locator('.bha-wpcard').evaluateAll((els) => els.map((e) => e.textContent));
    await shot('01-weapon-tab.png');
    await page.locator('.bha-wpcard[data-part="engrave"]').click(); await wait(400);
    proof.checks.engraveWin = await page.evaluate(() => ({ zoom: document.querySelectorAll('.bha-wpwin .bha-wpzoom').length, slots: document.querySelectorAll('.bha-wpwin [data-engrave-slot]').length, btn: !!document.querySelector('.bha-wpwin [data-act="engrave-enhance"]') }));
    await shot('02-engrave-window.png');
    await page.locator('.bha-wpwin [data-act="engrave-enhance"]').click(); await wait(600);
    proof.checks.jump = await page.evaluate(() => ({ dialog: !!document.querySelector('[data-item-dialog="engrave-enhance"]'), tools: !!document.querySelector('[data-engrave-tools]'), targets: document.querySelectorAll('[data-engrave-target]').length }));
    await shot('03-enhance-window.png');
    await page.locator('[data-engrave-target="bag:eg:bspd:rare"]').click(); await wait(200);
    await page.locator('[data-act="engrave-plus"]').click(); await wait(400);
    proof.checks.afterPlus = await page.evaluate(async () => [...document.querySelectorAll('[data-engrave-target]')].map((e) => e.textContent));
    await shot('04-enhance-after.png');
    await page.locator('[data-item-dialog="engrave-enhance"] .bha-itemmodal__close').click(); await wait(300);
    await shot('05-bag-engrave-tab.png');
    await page.locator('[data-act="engrave-fuse-open"]').click(); await wait(400);
    for (const id of ['eg:atk:normal', 'eg:atk:normal', 'eg:int:normal']) { await page.locator(`[data-fuse-stone="${id}"]`).click(); await wait(150); }
    await shot('06-fuse-window.png');
    await page.locator('[data-act="engrave-fuse"]').click(); await wait(500);
    proof.checks.afterFuse = await page.evaluate(() => [...document.querySelectorAll('[data-fuse-stone]')].map((e) => e.textContent));
    await shot('07-fuse-after.png');
  } catch (err) {
    proof.errors.push(String(err).slice(0, 500));
    await page.screenshot({ path: path.join(OUT, 'error.png') }).catch(() => {});
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
    console.log(JSON.stringify(proof, null, 2));
  }
})();
