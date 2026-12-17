// C.772 proof (GDD 9-3·9-4 v6.502): PC 844×390 1배 — 01 펫 상세 [데리고 가기] 블록 버튼 · 02 장신구 칸 누름 → 장신구 탭 + 칸 선택 표시
// 03 장신구 [착용] → 칸 고르기 상태(회색 덮개 + 장신구 칸 3개 반짝) · 04 칸 골라 낌 · 05 펫 탭 카드(지옥나비·까마귀 제자리 그림) · 06 소모품 칸 = 고르기 창
// 실행: node scripts/c772-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c772'));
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
    s.shared.items['heal-patch'] = 3; s.shared.items['battle-potion'] = 2; s.shared.battleItem = 'heal-patch';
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
    await wait(1200);
    const shot = async (name) => { await page.screenshot({ path: path.join(OUT, name) }); proof.shots.push(name); };
    const state = () => page.evaluate(() => ({
      dialog: !!document.querySelector('.bha-itemdialog'), pick: !!document.querySelector('.bha-pickdialog, .bha-shoppick, [role="dialog"]'),
      tab: document.querySelector('.bha-eqright [aria-selected="true"]')?.textContent, on: [...document.querySelectorAll('.bha-eqslot.is-on')].map((b) => b.dataset.slot),
      slotpick: !!document.querySelector('[data-slot-pick]'), pickable: [...document.querySelectorAll('.bha-eqslot.is-pickable')].map((b) => b.dataset.slot),
      slots: [...document.querySelectorAll('.bha-eqslot')].map((b) => b.getAttribute('aria-label')),
    }));
    // 펫 상세 버튼
    await page.locator('.bha-eqright [role="tab"][data-tab="pet"]').click(); await wait(900);
    proof.checks.petCardImgs = await page.evaluate(() => [...document.querySelectorAll('.bha-itemgrid--equip .bha-itemcard img')].map((i) => i.getAttribute('src')).filter((s) => /card/.test(s)));
    await shot('05-pet-cards.png');
    await page.locator('.bha-itemgrid--equip .bha-itemcard').first().click(); await wait(900);
    proof.checks.petButtons = await page.evaluate(() => [...document.querySelectorAll('.bha-itemmodal__acts .bha-btn')].map((b) => b.textContent + ' | ' + b.className));
    await shot('01-pet-detail-take.png');
    await page.keyboard.press('Escape'); await wait(400);
    // 장신구 칸 누름 → 장신구 탭
    await page.locator('.bha-eqslot[data-slot="acc1"]').click(); await wait(700);
    proof.checks.afterSlotTap = await state();
    await shot('02-slot-tap-tab.png');
    // 안 낀 장신구 → [착용] → 칸 고르기
    await page.locator('.bha-itemgrid--equip .bha-itemcard:not(.is-worn)').first().click(); await wait(700);
    proof.checks.equipButtons = await page.evaluate(() => [...document.querySelectorAll('.bha-itemmodal__acts .bha-btn')].map((b) => b.textContent));
    await page.locator('.bha-itemdialog [data-act="equip"]').click(); await wait(500);
    proof.checks.pickState = await state();
    await shot('03-slot-pick.png');
    // 덮개 누름 = 취소
    await page.mouse.click(600, 250); await wait(500);
    proof.checks.afterCancel = await state();
    await page.locator('.bha-itemgrid--equip .bha-itemcard:not(.is-worn)').first().click(); await wait(700);
    await page.locator('.bha-itemdialog [data-act="equip"]').click(); await wait(500);
    await page.locator('.bha-eqslot[data-slot="acc2"]').click(); await wait(800);
    proof.checks.afterPick = await state();
    await shot('04-slot-picked.png');
    // 소모품 칸 = 고르기 창
    await page.locator('.bha-eqslot[data-slot="battle"]').click(); await wait(700);
    proof.checks.battleSlot = await state();
    await shot('06-battle-slot-pick.png');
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
