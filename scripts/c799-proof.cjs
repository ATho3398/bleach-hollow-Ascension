// C.799 proof (GDD 9-3·9-4 v6.523): 장비 탭 펫 칸 = 장비 탭 안 펫 분류 그대로(C.793 이전 복원) · 가방 스킨 탭 캐릭터 카드 발 중심.
// 호로·사신 844×390 1배. 실행: node scripts/c799-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c799'));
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
    for (const faction of ['hollow', 'shinigami']) {
      const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
      page.on('pageerror', (e) => proof.errors.push(`${faction}: ${e.message}`));
      await seed(page, srv.url, faction);
      const shot = async (name) => { const f = `${faction}-${name}.png`; await page.screenshot({ path: path.join(OUT, f) }); proof.shots.push(f); };
      await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 });
      await wait(600);
      await page.locator('.bha-chest-page [role="tab"][data-tab="gear"]').first().click().catch(() => {});
      await wait(1000);
      await page.locator('.bha-eqslot[data-slot="pet"]').click(); await wait(900);
      proof.checks[faction] = await page.evaluate(() => ({
        topTab: document.querySelector('.bha-chest-page .bha-lcdpage__aside [aria-selected="true"]')?.dataset.tab,
        subTab: document.querySelector('.bha-eqright [aria-selected="true"]')?.textContent,
        petCards: document.querySelectorAll('.bha-itemgrid--equip .bha-itemcard').length,
        slotOn: [...document.querySelectorAll('.bha-eqslot.is-on')].map((b) => b.dataset.slot),
      }));
      await shot('01-equip-pet-slot');
      await page.locator('.bha-itemgrid--equip .bha-itemcard').nth(1).click(); await wait(900);
      proof.checks[faction].window = await page.evaluate(() => !!document.querySelector('.bha-petmodal [data-pet-ups]'));
      await shot('02-equip-pet-card-window');
      await page.keyboard.press('Escape'); await wait(400);
      await page.locator('.bha-chest-page [role="tab"][data-tab="skin"]').first().click(); await wait(1500);
      await shot('03-skin-character-cards');
      await page.close();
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
