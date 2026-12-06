// C.663 proof (GDD 9-2·5-3 v6.390 대장장이): 1배 PC 844×390.
// 01 대장장이 잠김 · 02 열림(호로·사신) · 03 제작 미리 보기 · 04 소모품 제작 · 05 가방 전설 강화 재료 · 06/07 장비 상점 [장비]/[장신구]
// 실행: node scripts/c663-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c663'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const PHONE = { viewport: { width: 796, height: 384 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function seed(page, url, factionId, opt = {}) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ({ factionId, opt }) => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const gear = await import('/src/engine/gear.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave(factionId, now);
    s.name = '시험';
    s.gender = 'male';
    s.help.tutorialSeen = true;
    tm.setForm(s, factionId === 'shinigami' ? 't4:water:physical' : 't4:blood:physical', now);
    if (opt.ascended) { s.evolution.ascended = true; s.shared.unlocks.smith = now; s.shared.unlocks.accessory = now; } else { delete s.shared.unlocks.smith; }
    if (opt.mats) for (const m of ['mat-amber', 'mat-glue', 'mat-dye', 'mat-abrasive', 'mat-gem-shiny', 'mat-metal-light']) s.shared.items[m] = 30;
    let k = 0;
    const rand = () => [0.31, 0.62, 0.15, 0.87, 0.44][k++ % 5];
    const add = (o) => gear.grantGear(s.shared.gear, gear.rollGear(o, rand), now);
    const armor = add({ kind: 'armor', grade: 'epic', star: 4, opt: 'dodge' });
    add({ kind: 'armor', grade: 'rare', star: 4, opt: 'both' });
    add({ kind: 'armor', grade: 'normal', star: 3, opt: 'def' });
    const fire = add({ kind: 'accessory', grade: 'normal', star: 4, opt: 'el:fire' });
    const block = add({ kind: 'accessory', grade: 'epic', star: 4, opt: 'block', epicAccessory: true });
    add({ kind: 'accessory', grade: 'normal', star: 4, opt: 'allStat' });
    const lg = add({ kind: 'accessory', grade: 'legendary', star: 4, legend: 'lg-substitute-badge' });
    lg.plus = 2;
    add({ kind: 'armor', grade: 'legendary', star: 4, legend: 'lg-onmitsu-gaiters' });
    gear.equipGear(s.shared.gear, armor.uid);
    gear.equipGear(s.shared.gear, fire.uid, 'acc1');
    gear.equipGear(s.shared.gear, block.uid, 'acc2');
    gear.equipGear(s.shared.gear, lg.uid, 'acc3');
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
    window.__uids = { armor: armor.uid, fire: fire.uid, lg: lg.uid };
  }, { factionId, opt });
  await page.goto(`${url}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
}

async function openEquip(page) {
  await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 });
  await wait(700);
  await page.locator('.bha-chest-page .bha-lcdpage__aside [role="tab"]', { hasText: '장비' }).first().click();
  await wait(700);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const shot = async (page, name) => { await wait(400); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  const toMarket = async (page) => {
    await page.locator('.bha-prop--outside').first().click();
    await wait(900);
    await page.locator('.bha-worldmap [data-place="market"]').first().click();
    await wait(2000);
  };
  const dialog = (page) => page.evaluate(() => document.querySelector('.bha-itemdialog')?.innerText ?? null);
  try {
    // 01 잠김: 해방 클리어 전 — 대장장이 자물쇠 + 한 줄
    let page = await browser.newPage(PC);
    page.on('pageerror', (e) => proof.errors.push(`locked: ${e.message}`));
    await seed(page, srv.url, 'hollow', {});
    await toMarket(page);
    await page.locator('.bha-market [data-spot="smith"]').first().click({ force: true });
    await wait(500);
    proof.checks.lockedTitle = await page.locator('.bha-market [data-spot="smith"]').first().getAttribute('title');
    proof.checks.lockedToast = await page.evaluate(() => document.querySelector('.bha-toast')?.textContent?.replace(/\s+/g, ' ').trim() ?? null);
    await shot(page, '01-smith-locked');
    await page.close();
    // 열림 (호로 · 사신)
    for (const fid of ['hollow', 'shinigami']) {
      page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(`${fid}: ${e.message}`));
      await seed(page, srv.url, fid, { ascended: true, mats: true });
      await toMarket(page);
      await page.locator('.bha-market [data-spot="smith"]').first().click();
      await wait(1000);
      proof.checks[`${fid}.smithCards`] = await page.evaluate(() => [...document.querySelectorAll('.bha-itemcard')].map((c) => c.querySelector('.bha-itemcard__name')?.textContent));
      await shot(page, `02-${fid}-smith-open`);
      if (fid === 'hollow') {
        await page.locator('.bha-itemcard[data-item="lg-gikongan"]').first().click();
        await wait(600);
        proof.checks.craftPreview = await dialog(page);
        await shot(page, '03-craft-preview');
        await page.locator('.bha-itemdialog button', { hasText: '제작 ·' }).first().click();
        await wait(800);
        proof.checks.craftToast = await page.evaluate(() => document.querySelector('.bha-toast')?.textContent?.replace(/\s+/g, ' ').trim() ?? null);
        await page.locator('[role="tab"]', { hasText: '소모품 제작' }).first().click();
        await wait(500);
        await shot(page, '04-smith-items');
        // 가방 장비 상세 — 전설 강화 재료
        await page.keyboard.press('Escape'); await wait(800);
        await page.keyboard.press('Escape'); await wait(800);
        await page.keyboard.press('Escape'); await wait(800);
        await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 }).catch(() => {});
        await wait(800);
        await page.locator('.bha-chest-page .bha-lcdpage__aside [role="tab"]', { hasText: '장비' }).first().click().catch(() => {});
        await wait(700);
        await page.locator('.bha-eqright .bha-itemcard', { hasText: '의혼환' }).first().click().catch((e) => proof.errors.push('bag: ' + e.message));
        await wait(600);
        proof.checks.enhanceDetail = await dialog(page);
        await shot(page, '05-legend-enhance-mats');
        await page.keyboard.press('Escape'); await wait(400);
      }
      await page.close();
    }
    // 06 장비 상점 두 탭
    page = await browser.newPage(PC);
    page.on('pageerror', (e) => proof.errors.push(`shop: ${e.message}`));
    await seed(page, srv.url, 'hollow', { ascended: true });
    await toMarket(page);
    await page.locator('.bha-market [data-spot="gearShop"]').first().click();
    await wait(900);
    proof.checks.gearShopTabs = await page.evaluate(() => [...document.querySelectorAll('[aria-label="상품 분류"] [role="tab"]')].map((t) => t.textContent.trim()));
    await shot(page, '06-gearshop-equipment');
    await page.locator('[role="tab"]', { hasText: '장신구' }).first().click();
    await wait(500);
    await shot(page, '07-gearshop-accessory');
    await page.close();
  } catch (e) {
    proof.errors.push(String(e && e.stack || e));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
  }
})();
