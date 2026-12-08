// C.726 proof (GDD 14-6 v6.456 물건 설명 한 줄 — 영옥 '고급 아이템을 구매할 수 있는 유료 재화' 등): PC 844×390 1배.
// 01 보상 칸 영옥 말풍선 · 02 보상 칸 골드·제련석·재료 말풍선 · 03 가방 기타 제련석 상세 · 04 가방 재료(호박) 상세 · 05 상점 약 탭 목록(종류 한 줄)
// seed = c723-proof 기반(+ 영옥·제련석·수련권·재료·각인석). 실행: node scripts/c726-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c726'));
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
    for (const f of ['feast', 'tonic', 'flesh', 'elixir', 'purify', 'relic', 'basic', 'sushi', 'roast', 'hearty', 'fizz', 'mushroom', 'tutorial', 'snack', 'scrap']) s.shared.food[f] = 3;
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
  const dlg = () => page.evaluate(() => document.querySelector('.bha-itemdialog')?.innerText ?? null);
  const tip = () => page.evaluate(() => document.querySelector('.bha-rewardtip')?.innerText ?? null);
  const step = async (label, fn) => { try { await fn(); } catch (e) { proof.errors.push(`${label}: ${String(e.message).split('\n')[0]}`); } };
  try {
    await seed(page, srv.url);
    await step('reward', async () => {
      // 실제 보상 바둑판 부품(rewardGrid + rewardItemsOf)을 방 화면 위 확인 창 꼴로 띄운다 — 결과 창과 같은 칸·말풍선
      await page.evaluate(async () => {
        const rg = await import('/src/ui/bha/rewardGrid.ts');
        const ri = await import('/src/ui/rewardItems.ts');
        const fx = await import('/src/data/factions/index.ts');
        const f = fx.getFaction('hollow');
        const box = document.createElement('div');
        box.className = 'bha-card';
        box.style.cssText = 'position:fixed;left:24px;top:24px;width:340px;z-index:50';
        box.append(rg.rewardGrid(ri.rewardItemsOf(f, null, [{ kind: 'jade', n: 3 }, { kind: 'gold', n: 500 }, { kind: 'refine', n: 5 }, { kind: 'ticket', n: 1 }, { kind: 'item', id: 'mat-steel', n: 2 }, { kind: 'hogyoku', id: 'soul', n: 2 }, { kind: 'engrave', id: 'eg:atk:rare', n: 1 }]), { label: '획득 보상' }));
        (document.querySelector('.bha-lcd') ?? document.body).append(box);
        window.__c726box = box;
      });
      for (const [k, name] of [['jade', '01-reward-jade'], ['gold', '02-reward-gold'], ['refine', '03-reward-refine']]) {
        await page.locator(`[data-reward="${k}"]`).first().click(); await wait(400);
        proof.facts[name] = await tip();
        if (name !== '02-reward-gold') await shot(name);
        await page.locator(`[data-reward="${k}"]`).first().click(); await wait(200);
      }
      for (const k of ['ticket', 'item:mat-steel', 'hogyoku:soul', 'engrave:eg:atk:rare']) {
        await page.locator(`[data-reward="${k}"]`).first().click(); await wait(300);
        proof.facts[k] = await tip();
        await page.locator(`[data-reward="${k}"]`).first().click(); await wait(200);
      }
      await page.evaluate(() => window.__c726box?.remove());
    });
    await step('bag', async () => {
      await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 }); await wait(700);
      await page.locator('.bha-chest-page [role="tab"]', { hasText: '기타' }).first().click(); await wait(600);
      proof.facts.bagCards = await page.evaluate(() => [...document.querySelectorAll('.bha-itemcard')].map((c) => c.innerText.replace(/\s+/g, ' ').trim()));
      await page.locator('.bha-itemcard[data-item="refine-stone"]').first().click(); await wait(600);
      proof.facts.bagRefine = await dlg(); await shot('04-bag-refine');
      await page.keyboard.press('Escape'); await wait(300);
      await page.locator('.bha-itemcard[data-item="mat-amber"]').first().click({ timeout: 3000 }); await wait(600);
      proof.facts.bagAmber = await dlg(); await shot('05-bag-material');
      await page.keyboard.press('Escape'); await wait(300);
      for (const id of ['training-ticket', 'eg:atk:rare']) { await page.locator(`.bha-itemcard[data-item="${id}"]`).first().click({ timeout: 3000 }).catch(() => {}); await wait(500); proof.facts[`bag:${id}`] = await dlg(); await page.keyboard.press('Escape'); await wait(300); }
    });
    await step('shop', async () => {
      await page.goto(`${srv.url}?test=1`); await wait(1200); await page.getByRole('button', { name: '이어하기' }).first().click().catch(() => {}); await wait(2200);
      await page.locator('.bha-prop--outside').first().click(); await wait(900);
      await page.locator('.bha-worldmap [data-place="market"]').first().click(); await wait(2000);
      await page.locator('.bha-market [data-spot="shop"]').first().click(); await wait(1200);
      proof.facts.shopTabs = await page.evaluate(() => [...document.querySelectorAll('[role="tab"]')].map((t) => t.textContent.trim()));
      proof.facts.shopCards = await page.evaluate(() => [...document.querySelectorAll('.bha-itemcard')].map((c) => c.innerText.replace(/\s+/g, ' ').trim()));
      await page.locator('[role="tab"]', { hasText: '전투 소모품' }).first().click(); await wait(700);
      proof.facts.shopBattle = await page.evaluate(() => [...document.querySelectorAll('.bha-itemcard')].map((c) => c.innerText.replace(/\\s+/g, ' ').trim()));
      await shot('06-shop-list');
    });
  } finally {
    await browser.close(); srv.stop?.(); srv.close?.();
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 1));
    process.exit(0);
  }
})();
