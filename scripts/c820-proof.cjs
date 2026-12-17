// C.820 proof (GDD 9-4 v6.538): 펫 창(펫 공격력·펫 공격 속도 값 줄 · 고유 특성 칸 = 단계 + 지금 → 다음 · [펫 강화]) · 펫 강화 일괄 창(축마다 목표 버튼 · 합계 골드).
// 호로·사신 × 가로(844×390)·세로(390×844) 1배. 실행: node scripts/c820-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c820'));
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
    const o = s.shared.pets.owned['pet-butterfly']; if (o) { o.up.atk = 6; o.up.uniq = 2; o.laps = 12; } s.shared.tradeCoins = 30000; s.shared.items['battle-potion'] = 2; s.shared.battleItem = 'heal-patch';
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
        await page.locator('.bha-chest-page [role="tab"][data-tab="pet"]').first().click(); await wait(1000);
        await page.locator('.bha-itemcard[data-item="pet-butterfly"]').first().click(); await wait(1000);
        const key = `${fx}-${vx}`;
        proof.checks[key] = await page.evaluate(() => ({
          rows: [...document.querySelectorAll('[data-pet-up-row]')].map((r) => r.textContent),
          acts: [...document.querySelectorAll('.bha-itemmodal__acts .bha-btn')].map((b) => b.textContent),
        }));
        await shot('1-pet-window');
        await page.locator('.bha-itemdialog [data-act="pet-enhance"]').click(); await wait(900);
        await page.locator('[data-pet-bulk="atk"] [data-bulk-step="inc10"]').click(); await wait(200);
        await page.locator('[data-pet-bulk="uniq"] [data-bulk-step="inc"]').click(); await wait(300);
        proof.checks[key].bulk = await page.evaluate(() => ({
          rows: [...document.querySelectorAll('[data-pet-bulk]')].map((r) => r.textContent),
          sum: document.querySelector('.bha-petbulk__sum')?.textContent,
          clipped: [...document.querySelectorAll('.bha-petbulk *')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible').length,
        }));
        await shot('2-pet-bulk');
        await page.locator('.bha-itemdialog [data-act="bulk-enhance"]').click(); await wait(900);
        proof.checks[key].after = await page.evaluate(() => [...document.querySelectorAll('[data-pet-up-row]')].map((r) => r.textContent));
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
