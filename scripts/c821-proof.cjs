// C.821 proof (퀸시 제복 그림 — 사용자 그림 그대로): 1배 844×390. 가방 장비 목록(퀸시 제복·아란칼 의복·사신 도복 각자 그림) · 퀸시 제복 상세 창.
// 실행: node scripts/c821-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c821'));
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
    add({ kind: 'armor', grade: 'rare', opt: 'spr' }); add({ kind: 'armor', grade: 'rare', opt: 'hp' }); add({ kind: 'armor', grade: 'rare', opt: 'both' });
    add({ kind: 'armor', grade: 'epic', opt: 'spr' }); add({ kind: 'armor', grade: 'normal', opt: 'spr' });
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
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => proof.errors.push(e.message));
    await seed(page, srv.url, 'shinigami');
    await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 });
    await wait(600);
    await page.locator('.bha-chest-page [role="tab"][data-tab="gear"]').first().click().catch(() => {});
    await wait(1200);
    proof.checks.list = await page.evaluate(() => [...document.querySelectorAll('img')].map((i) => i.getAttribute('src') || '').filter((s) => /gear-/.test(s)).map((s) => s.split('/').pop()));
    await page.screenshot({ path: path.join(OUT, '01-bag-gear-list.png') }); proof.shots.push('01-bag-gear-list.png');
    await page.getByText(/퀸시 제복/).first().click({ timeout: 4000 });
    await wait(900);
    await page.screenshot({ path: path.join(OUT, '02-quincy-detail.png') }); proof.shots.push('02-quincy-detail.png');
    proof.checks.detail = await page.evaluate(() => [...document.querySelectorAll('img')].map((i) => i.getAttribute('src') || '').filter((s) => /gear-armor-spr/.test(s)).length);
  } catch (e) { proof.errors.push(String(e && e.stack || e).slice(0, 400)); }
  finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof));
    await browser.close(); srv.stop();
  }
})();
