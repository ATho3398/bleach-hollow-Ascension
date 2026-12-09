// C.741 proof (GDD 4-4 먹이 그림 = 모든 화면): PC 844×390 1배. 01 보상 바둑판(간편식 등 먹이 그림 + 그림 없는 식은 죽) · 02 가방 먹이 · 03 가방 간편식 상세 · 04 상점 음식 탭
// seed = c726-proof 그대로. 실행: node scripts/c741-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c741'));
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
    const s = g.newSaveData('hollow', now);
    s.name = '호영'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.evolution.tierIndex = 1; s.evolution.formHistory = ['t2:base']; s.evolution.formId = 't2:base';
    s.shared.unlocks.pet = now; s.shared.unlocks.gear = now; s.shared.unlocks.battleItem = now;
    const ps = s.shared.pets;
    for (const id of ['pet-gold', 'pet-seek', 'pet-kukkapuro', 'pet-yoruichi', 'pet-kon', 'pet-chappy', 'pet-wakame']) pet.grantPet(ps, id, now);
    ps.owned['pet-kukkapuro'].laps = 35;
    ps.owned['pet-kukkapuro'].up = { atk: 6, spd: 3, uval: 4, uspd: 2 };
    const a = pet.addPetTrait(ps, 'revive'); const b = pet.addPetTrait(ps, 'heal'); const c = pet.addPetTrait(ps, 'elem:fire');
    ps.traits.find((t) => t.uid === b).plus = 5; ps.traits.find((t) => t.uid === c).plus = 2;
    ps.owned['pet-kukkapuro'].slots = [a, b, null];
    pet.addPetTrait(ps, 'stat:atk');
    ps.active = 'pet-kukkapuro';
    s.shared.tradeCoins = 5000; s.shared.jade = 120; s.shared.refineStones = 7; s.training.tickets = 2;
    s.shared.items['mat-steel'] = 4; s.shared.items['mat-amber'] = 2; s.shared.items['calm'] = 2; s.shared.engraves['eg:atk:rare'] = 1;
    for (const f of ['instant', 'feast', 'tonic', 'flesh', 'elixir', 'purify', 'relic', 'basic', 'sushi', 'roast', 'hearty', 'fizz', 'mushroom', 'tutorial', 'snack', 'scrap']) s.shared.food[f] = 3;
    s.nest.hunger = 30;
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
  const proof = { shots: [], errors: [], facts: {} };
  const page = await browser.newPage(PC);
  page.on('pageerror', (e) => proof.errors.push(e.message));
  const shot = async (name) => { await wait(400); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  const imgs = () => page.evaluate(() => [...document.querySelectorAll('img.bha-itemart--food')].map((i) => `${i.src.split('/').pop()} ${i.naturalWidth > 0 ? 'ok' : 'broken'} ${i.getBoundingClientRect().width}x${i.getBoundingClientRect().height}`));
  try {
    await seed(page, srv.url);
    await page.evaluate(async () => {
      const rg = await import('/src/ui/bha/rewardGrid.ts');
      const ri = await import('/src/ui/rewardItems.ts');
      const fx = await import('/src/data/factions/index.ts');
      const f = fx.getFaction('hollow');
      const box = document.createElement('div');
      box.className = 'bha-card';
      box.style.cssText = 'position:fixed;left:24px;top:24px;width:340px;z-index:50';
      box.append(rg.rewardGrid(ri.rewardItemsOf(f, null, [{ kind: 'food', id: 'instant', n: 2 }, { kind: 'food', id: 'sushi', n: 1 }, { kind: 'food', id: 'feast', n: 1 }, { kind: 'food', id: 'scrap', n: 3 }, { kind: 'gold', n: 500 }, { kind: 'jade', n: 3 }]), { label: '획득 보상' }));
      (document.querySelector('.bha-lcd') ?? document.body).append(box);
      window.__box = box;
    });
    await page.locator('[data-reward="food:instant"]').first().click(); await wait(400);
    proof.facts.reward = await imgs(); await shot('01-reward-grid');
    await page.evaluate(() => window.__box?.remove());
    await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 }); await wait(700);
    await page.locator('.bha-chest-page .bha-lcdpage__aside [role="tab"]', { hasText: '소모품' }).first().click(); await wait(700);
    proof.facts.bag = await imgs(); await shot('02-bag-food');
    await page.locator('.bha-itemcard[data-item="food-instant"]').first().click({ timeout: 3000 }).catch((e) => proof.errors.push(String(e))); await wait(600);
    proof.facts.bagDetail = await imgs(); await shot('03-bag-instant-detail');
    await page.keyboard.press('Escape'); await wait(300);
    await page.goto(`${srv.url}?test=1`); await wait(1200); await page.getByRole('button', { name: '이어하기' }).first().click().catch(() => {}); await wait(2200);
    await page.locator('.bha-prop--outside').first().click(); await wait(900);
    await page.locator('.bha-worldmap [data-place="market"]').first().click(); await wait(2000);
    await page.locator('.bha-market [data-spot="shop"]').first().click(); await wait(1200);
    proof.facts.shopTabs = await page.evaluate(() => [...document.querySelectorAll('[role="tab"]')].map((t) => t.textContent.trim()));
    proof.facts.shop = await imgs(); await shot('04-shop-food');
  } catch (e) { proof.errors.push(String(e && e.stack || e)); }
  finally {
    await browser.close(); srv.stop?.(); srv.close?.();
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 1));
    process.exit(0);
  }
})();
