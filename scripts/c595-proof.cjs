// C.595 proof (GDD 9-1·9-3 v6.297 무기 탭 · 부위 4개 · 장비 카드 이름만): 1배 844×390.
// 00 잠긴 무기 탭(4단계 전) · 01 가방 무기 탭(무기 그림 + 부위 4칸, 칼날 상세) · 02 손잡이 상세 · 03 각인 상세(각인석 칸 3개) · 04 장비 탭(무기 칸 없음·카드 이름만) · 05 장비 상세 창 · 06 펫 카드(이름만)
// 실행: node scripts/c595-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c595'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function seed(page, url, opt = {}) {
  await page.goto(url);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async (opt) => {
    const g = await import('/src/game.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const slots = await import('/src/saveSlots.ts');
    const gear = await import('/src/engine/gear.ts');
    const wp = await import('/src/engine/weapon.ts');
    const now = Date.now();
    const s = g.newSaveData('shinigami', now);
    s.name = '시험';
    s.gender = 'male';
    s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.nest.hunger = 30;
    s.nest.condition = 90;
    s.evolution.tierIndex = 3;
    s.evolution.formHistory = ['t2:base', 't3:water', 't4:water:physical'];
    s.evolution.formId = 't4:water:physical';
    s.shared.unlocks = { ...(s.shared.unlocks ?? {}), gear: now, accessory: now, pet: now, weapon: now };
    s.shared.tradeCoins = 3000;
    s.shared.refineStones = 24;
    const add = (o) => gear.grantGear(s.shared.gear, gear.rollGear(o, Math.random), now);
    const a = add({ grade: 'legendary', star: 4, legend: 'lg-captain-haori' }); a.plus = 2;
    add({ kind: 'shoes', grade: 'epic', star: 4 });
    add({ kind: 'accessory', grade: 'rare', star: 4 });
    add({ kind: 'accessory', grade: 'normal', star: 3 });
    gear.equipGear(s.shared.gear, a.uid);
    const e1 = wp.engraveId('sp-elite', 'epic');
    s.weapon = { parts: { handle: 3, guard: 2, blade: 6, engrave: 5 }, engraves: [e1, null] };
    s.shared.engraves = { [wp.engraveId('sp-family-a', 'legendary')]: 1, [wp.engraveId('sp-crit-damage', 'rare')]: 2 };
    if (opt.locked) { delete s.shared.unlocks.weapon; s.evolution.tierIndex = 2; s.evolution.formHistory = ['t2:base', 't3:water']; s.evolution.formId = 't3:water'; }
    slots.writeSlotSave(localStorage, s, 1);
    slots.touchSlot(localStorage, 1, now);
  }, opt);
  await page.goto(url);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const shot = async (page, name) => { await wait(300); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  const text = (page, sel) => page.evaluate((q) => (document.querySelector(q)?.textContent ?? '').replace(/\s+/g, ' ').trim(), sel);
  try {
    // 00 잠긴 무기 탭 (4단계 전, GDD 9-1 v6.298): 3단계 몸 · 무기 해금 없음
    const lp = await browser.newPage(PC);
    lp.on('pageerror', (e) => proof.errors.push(e.message));
    await seed(lp, srv.url, { locked: true });
    await lp.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 });
    await wait(700);
    await lp.locator('.bha-chest-page .bha-lcdpage__aside [role="tab"]').first().click();
    await wait(600);
    proof.checks.locked = await text(lp, '[data-weapon-locked]');
    await shot(lp, '00-weapon-tab-locked');
    await lp.close();
    const page = await browser.newPage(PC);
    page.on('pageerror', (e) => proof.errors.push(e.message));
    await seed(page, srv.url);
    await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 });
    await wait(700);
    proof.checks.bagTabs = await page.evaluate(() => [...document.querySelectorAll('.bha-chest-page .bha-lcdpage__aside [role="tab"]')].map((t) => t.textContent.replace(/\s+/g, ' ').trim()));
    await page.locator('.bha-chest-page .bha-lcdpage__aside [role="tab"]').first().click();
    await wait(600);
    proof.checks.parts = await page.evaluate(() => [...document.querySelectorAll('.bha-wpslot')].map((t) => t.textContent.replace(/\s+/g, ' ').trim()));
    proof.checks.blade = await text(page, '.bha-hgdetail');
    await shot(page, '01-weapon-tab-blade');
    await page.locator('.bha-wpslot[data-part="handle"]').click();
    await wait(400);
    proof.checks.handle = await text(page, '.bha-hgdetail');
    await shot(page, '02-weapon-part-handle');
    await page.locator('.bha-wpslot[data-part="engrave"]').click();
    await wait(400);
    proof.checks.engrave = await text(page, '.bha-hgdetail');
    await shot(page, '03-weapon-part-engrave');
    await page.locator('.bha-wpengrave[data-engrave-slot="1"]').click();
    await wait(500);
    proof.checks.pick = await text(page, '.bha-shoppick');
    await shot(page, '04-engrave-pick');
    await page.keyboard.press('Escape');
    await wait(400);
    await page.locator('[data-act="weapon-ability"]').click();
    await wait(500);
    proof.checks.ability = await text(page, '.bha-itemdialog');
    await shot(page, '05-weapon-ability');
    await page.keyboard.press('Escape');
    await wait(400);
    await page.locator('.bha-chest-page .bha-lcdpage__aside [role="tab"]').nth(1).click();
    await wait(600);
    proof.checks.equipSlots = await page.evaluate(() => [...document.querySelectorAll('.bha-eqslot[data-slot]')].map((b) => b.dataset.slot));
    proof.checks.cardDetails = await page.evaluate(() => document.querySelectorAll('.bha-eqright .bha-itemcard__detail').length);
    await shot(page, '06-equip-tab');
    await page.locator('.bha-eqright .bha-itemcard').first().click();
    await wait(500);
    proof.checks.gearDialog = await text(page, '.bha-itemdialog');
    await shot(page, '07-gear-detail');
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
