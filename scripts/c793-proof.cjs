// C.793 proof (GDD 5-2·9-4 v6.517): 가방 위 탭 무기·장비·펫·슬롯·타일·소모품·스킨 · 펫 탭 · 펫 창(상세 + 강화 한 창) · 소모품 기타/입장권 하위 탭.
// 호로·사신 × 가로(844×390)·세로(390×844 — 화면 90° 돌림) 1배. 실행: node scripts/c793-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c793'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function seed(page, url, faction) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async (faction) => {
    const g = await import('/src/game.ts');
    const slots = await import('/src/saveSlots.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const tm = await import('/src/engine/testMode.ts');
    const pet = await import('/src/engine/pet.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = g.newSaveData(faction, now);
    s.name = '테스트'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.shared.unlocks.pet = now; s.shared.unlocks.gear = now; s.shared.unlocks.battleItem = now;
    const ps = s.shared.pets;
    for (const id of ['pet-gold', 'pet-butterfly', 'pet-soul', 'pet-solita', 'pet-kukkapuro', 'pet-yoruichi', 'pet-chappy', 'pet-kon', 'pet-wakame']) pet.grantPet(ps, id, now);
    ps.active = 'pet-butterfly';
    s.shared.unlocks.accessory = now;
    const gear = await import('/src/engine/gear.ts');
    const legs = await import('/src/data/gear/index.ts').catch(() => null);
    let seedN = 7; const rand = () => { seedN = (seedN * 16807) % 2147483647; return seedN / 2147483647; };
    const G = s.shared.gear;
    const add = (o) => gear.grantGear(G, gear.rollGear({ star: 3, ...o }, rand), now);
    const haori = add({ kind: 'armor', grade: 'legendary', legend: 'lg-captain-haori' });
    const band = add({ kind: 'accessory', grade: 'epic', epicAccessory: true });
    const sup = add({ kind: 'accessory', grade: 'legendary', legend: 'lg-super-armband' });
    add({ kind: 'armor', grade: 'epic' }); add({ kind: 'armor', grade: 'rare' }); add({ kind: 'armor', grade: 'normal' });
    add({ kind: 'accessory', grade: 'rare' }); add({ kind: 'accessory', grade: 'normal' });
    gear.equipGear(G, haori.uid); gear.equipGear(G, band.uid, 'acc1'); gear.equipGear(G, sup.uid, 'acc2');
    s.shared.items['heal-patch'] = 3; s.shared.items['ev-reset-1'] = 2; s.shared.items['mat-dye'] = 4; s.shared.items['mat-polish'] = 3; s.shared.refineStones = 5; s.training.tickets = 3; s.shared.tradeCoins = 3000;
    const o = s.shared.pets.owned['pet-butterfly']; if (o) { o.up.atk = 6; o.laps = 12; } s.shared.items['battle-potion'] = 2; s.shared.battleItem = 'heal-patch';
    s.nest.hunger = 80; s.nest.condition = 90;
    g.checkUnlocks?.(s, now);
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  }, faction);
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
    for (const [faction, fx] of [['hollow', 'h'], ['shinigami', 's']]) {
      for (const [view, vx] of [[{ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 }, 'land'], [{ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }, 'port']]) {
        const page = await browser.newPage(view);
        page.on('pageerror', (e) => proof.errors.push(`${fx}-${vx}: ${e.message}`));
        await seed(page, srv.url, faction);
        const shot = async (name) => { const f = `${fx}-${vx}-${name}.png`; await page.screenshot({ path: path.join(OUT, f) }); proof.shots.push(f); };
        await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 });
        await wait(700);
        const key = `${fx}-${vx}`;
        proof.checks[key] = {};
        proof.checks[key].topTabs = await page.evaluate(() => [...document.querySelectorAll('.bha-chest-page .bha-lcdpage__aside [role="tab"]')].map((t) => t.dataset.tab));
        await page.locator('.bha-chest-page [role="tab"][data-tab="pet"]').first().click(); await wait(1200);
        proof.checks[key].petCenter = await page.evaluate(() => [...document.querySelectorAll('.bha-itemcard')].slice(0, 3).map((c) => { const a = c.querySelector('.bha-itemcard__art').getBoundingClientRect(); const i = c.querySelector('img').getBoundingClientRect(); return [c.dataset.item, Math.round(a.left + a.width / 2), Math.round(a.top + a.height / 2), c.querySelector('img').getAttribute('src')]; }));
        await shot('01-pet-tab');
        await page.locator('.bha-itemcard[data-item="pet-butterfly"]').first().click(); await wait(1000);
        proof.checks[key].petWindow = await page.evaluate(() => ({
          rows: [...document.querySelectorAll('.bha-petup')].map((r) => r.textContent),
          acts: [...document.querySelectorAll('.bha-itemmodal__acts .bha-btn')].map((b) => b.textContent),
          clipped: [...document.querySelectorAll('.bha-petup *, .bha-pettrait *, .bha-petpane__unique *')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible').length,
        }));
        await shot('02-pet-window');
        await page.locator('.bha-itemdialog [data-pet-up="atk"]').click(); await wait(800);
        proof.checks[key].afterUp = await page.evaluate(() => document.querySelector('[data-pet-up-row="atk"]')?.textContent);
        await page.keyboard.press('Escape'); await wait(400);
        await page.locator('.bha-chest-page [role="tab"][data-tab="items"]').first().click(); await wait(800);
        proof.checks[key].subTabs = await page.evaluate(() => [...document.querySelectorAll('.bha-itembox [role="tab"]')].map((t) => t.textContent));
        await page.locator('.bha-itembox [role="tab"][data-tab="etc"]').first().click(); await wait(800);
        await shot('03-consumable-etc');
        await page.locator('.bha-itembox [role="tab"][data-tab="ticket"]').first().click(); await wait(800);
        proof.checks[key].tickets = await page.evaluate(() => [...document.querySelectorAll('[data-tickets] .bha-itemcard__name')].map((n) => n.textContent));
        await shot('04-consumable-ticket');
        await page.close();
      }
    }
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
