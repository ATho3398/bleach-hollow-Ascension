// C.650 proof (GDD 9-4 v6.377 펫 개편 · 5-2 펫 스킨): 1배 PC 844×390 + 폰 796×384.
// 01 펫 상세(PC) — 강화 4줄·고유 특성·공통 특성 3칸 · 02 같은 창(폰) · 03 공통 특성 칸 고르기 창 · 04 가방 스킨 탭 '펫' 분류 · 05 전투 중 펫 몸통박치기 순간(버프 빛남)
// 실행: node scripts/c650-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c683'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const PHONE = { viewport: { width: 796, height: 384 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true };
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
    s.shared.tradeCoins = 5000;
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

async function openPetDetail(page) {
  await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 });
  await wait(800);
  await page.getByRole('tab', { name: /^장비/ }).or(page.getByRole('button', { name: /^장비/ })).first().click({ timeout: 4000 });
  await wait(500);
  await page.getByRole('tab', { name: /^펫/ }).or(page.getByRole('button', { name: /^펫/ })).first().click({ timeout: 4000 });
  await wait(500);
  if (!(await page.locator('[data-item-dialog="pet-pet-kukkapuro"]').count())) await page.locator('.bha-itemcard').filter({ hasText: '쿠카푸로' }).first().click({ timeout: 4000 });
  await wait(700);
}

async function openEquip(page) {
  await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 });
  await wait(800);
  await page.getByRole('tab', { name: /^장비/ }).or(page.getByRole('button', { name: /^장비/ })).first().click({ timeout: 4000 });
  await wait(600);
}
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  try {
    for (const [tag, opt] of [['pc', PC], ['phone', PHONE]]) {
      const page = await browser.newPage(opt);
      page.on('pageerror', (e) => proof.errors.push(e.message));
      await seed(page, srv.url);
      await openPetDetail(page);
      await wait(400);
      proof.checks[`${tag}.detail`] = await page.locator('[data-item-dialog="pet-pet-kukkapuro"]').innerText().catch((e) => 'none: ' + e);
      proof.checks[`${tag}.art`] = await page.evaluate(() => { const i = document.querySelector('.bha-petframe__art img'); return i ? [i.className, i.style.width, i.style.height] : null; });
      await shot(page, `0${tag === 'pc' ? 1 : 3}-pet-detail-${tag}`);
      await page.getByRole('button', { name: '강화하기' }).first().click({ timeout: 3000 }).catch((e) => proof.errors.push('up btn: ' + e));
      await wait(600);
      proof.checks[`${tag}.upgrade`] = await page.locator('[data-item-dialog="pet-up-pet-kukkapuro"]').innerText().catch((e) => 'none: ' + e);
      await shot(page, `0${tag === 'pc' ? 2 : 4}-pet-upgrade-${tag}`);
      await page.close();
    }
  } catch (err) {
    proof.errors.push(String(err).slice(0, 400));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
    console.log(JSON.stringify(proof, null, 2));
  }
})();
