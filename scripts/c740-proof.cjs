// C.740 proof (GDD 9-4 펫 표시 — 칸 맞춤 그림 fitArt): PC 844×390 1배
// 01 가방 장비 탭 · 펫 탭(9마리) + 장착 칸 · 02 장착 칸 확대 · 03 펫 창
// 실행: node scripts/c740-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c740'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function seed(page, url) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async () => {
    const g = await import('/src/game.ts');
    const slots = await import('/src/saveSlots.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const tm = await import('/src/engine/testMode.ts');
    const pet = await import('/src/engine/pet.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = g.newSaveData('shinigami', now);
    s.name = '테스트'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.shared.unlocks.pet = now; s.shared.unlocks.gear = now; s.shared.unlocks.battleItem = now;
    const ps = s.shared.pets;
    for (const id of ['pet-gold', 'pet-butterfly', 'pet-soul', 'pet-solita', 'pet-kukkapuro', 'pet-yoruichi', 'pet-chappy', 'pet-kon', 'pet-wakame']) pet.grantPet(ps, id, now);
    ps.active = 'pet-butterfly';
    s.nest.hunger = 80; s.nest.condition = 90;
    g.checkUnlocks?.(s, now);
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  });
  await page.goto(`${url}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  try {
    const page = await browser.newPage(PC);
    page.on('pageerror', (e) => proof.errors.push(e.message));
    await seed(page, srv.url);
    await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 });
    await wait(600);
    await page.locator('.bha-chest-page [role="tab"][data-tab="gear"]').first().click().catch(() => {});
    await wait(500);
    await page.locator('.bha-eqright [role="tab"][data-tab="pet"]').click();
    await wait(1200);
    proof.checks.cards = await page.evaluate(() => [...document.querySelectorAll('.bha-itemgrid--equip .bha-itemcard')].map((c) => {
      const a = c.querySelector('.bha-itemcard__art')?.getBoundingClientRect();
      const i = c.querySelector('img')?.getBoundingClientRect();
      return { id: c.dataset.item, art: a && [Math.round(a.width), Math.round(a.height)], img: i && [Math.round(i.width), Math.round(i.height)], fit: !!c.querySelector('img.is-pixelfit') };
    }));
    await page.screenshot({ path: path.join(OUT, '01-bag-pet-tab.png') });
    proof.shots.push('01-bag-pet-tab.png');
    const slot = await page.locator('.bha-eqslot--pet').first().boundingBox();
    await page.screenshot({ path: path.join(OUT, '02-pet-slot.png'), clip: { x: slot.x - 8, y: slot.y - 8, width: slot.width + 16, height: slot.height + 16 } });
    proof.shots.push('02-pet-slot.png');
    await page.locator('.bha-itemgrid--equip .bha-itemcard').nth(4).click();
    await wait(1000);
    await page.screenshot({ path: path.join(OUT, '03-pet-window.png') });
    proof.shots.push('03-pet-window.png');
  } catch (err) {
    proof.errors.push(String(err && err.stack || err));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    await browser.close();
    await srv.close?.();
    console.log(JSON.stringify(proof, null, 1));
    process.exit(0);
  }
})();
