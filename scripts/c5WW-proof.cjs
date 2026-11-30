// C.5WW proof (GDD 9-1 v6.269 무기 = 고유 무기): 1배 844×390.
// 01 가방 장비 탭 — 무기 칸 = 고유 무기(참백도 +6, 무기 탭 없음) · 02 무기 능력 창(고유 능력·특수 블록·해방 = 무기 능력 · 강화 · 각인 칸) · 03 각인석 고르기
// 실행: node scripts/c5WW-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c5WW'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function seed(page, url) {
  await page.goto(url);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async () => {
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
    s.shared.unlocks = { ...(s.shared.unlocks ?? {}), gear: now, accessory: now };
    s.shared.tradeCoins = 3000;
    s.shared.refineStones = 24;
    const add = (o) => { const it = gear.grantGear(s.shared.gear, gear.rollGear(o, Math.random), now); return it; };
    const a = add({ grade: 'legendary', star: 4, legend: 'lg-captain-haori' }); a.plus = 2;
    add({ kind: 'shoes', grade: 'epic', star: 4 });
    add({ kind: 'accessory', grade: 'rare', star: 4 });
    gear.equipGear(s.shared.gear, a.uid);
    const e1 = wp.engraveId('sp-elite', 'epic');
    const e2 = wp.engraveId('sp-family-a', 'legendary');
    s.weapon = { level: 6, engraves: [e1, null] };
    s.shared.engraves = { [e2]: 1, [wp.engraveId('sp-crit-damage', 'rare')]: 2, [wp.engraveId('sp-shield', 'normal')]: 1 };
    slots.writeSlotSave(localStorage, s, 1);
    slots.touchSlot(localStorage, 1, now);
  });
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
  try {
    const page = await browser.newPage(PC);
    page.on('pageerror', (e) => proof.errors.push(e.message));
    await seed(page, srv.url);
    await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 });
    await wait(700);
    await page.locator('.bha-chest-page [role="tab"][data-tab="gear"]').first().click().catch(() => {});
    await wait(600);
    proof.checks.tabs = await page.evaluate(() => [...document.querySelectorAll('.bha-eqright [role="tab"]')].map((t) => t.textContent.replace(/\s+/g, ' ').trim()));
    proof.checks.weaponSlot = await page.evaluate(() => document.querySelector('.bha-eqslot[data-slot="weapon"]')?.textContent?.trim() ?? null);
    await shot(page, '01-bag-weapon-slot');
    await page.locator('.bha-eqslot[data-slot="weapon"]').first().click({ timeout: 4000 });
    await wait(700);
    proof.checks.window = await page.evaluate(() => (document.querySelector('.bha-itemdialog')?.textContent ?? '').replace(/\s+/g, ' ').trim());
    await shot(page, '02-weapon-ability-window');
    await page.locator('.bha-itemdialog [data-act="engrave"], .bha-itemdialog button').filter({ hasText: '각인' }).first().click({ timeout: 4000 });
    await wait(500);
    await page.locator('.bha-shoppick__list button').filter({ hasText: '각인 2' }).first().click({ timeout: 4000 });
    await wait(600);
    proof.checks.pick = await page.evaluate(() => (document.querySelector('.bha-shoppick')?.textContent ?? '').replace(/\s+/g, ' ').trim());
    await shot(page, '03-engrave-pick');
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
