// C.577 proof (GDD 9-1 v6.268 전설 = 이름 있는 장비만): 1배 844×390.
// 01 가방 장비 탭 — 전설 이름 장비 카드(왕건 +3·견성겸·사신대행증·은밀기동 각반 …, 전설 색 테두리) · 02 전설 상세 창 '능력: 능력 준비 중' · 03 우라하라 창 전설 장비 품목 설명
// 실행: node scripts/c577-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c577'));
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
    const now = Date.now();
    const s = g.newSaveData('hollow', now);
    s.name = '시험';
    s.gender = 'male';
    s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.nest.hunger = 30;
    s.nest.condition = 90;
    s.evolution.tierIndex = 2;
    s.shared.unlocks = { ...(s.shared.unlocks ?? {}), gear: now, accessory: now };
    s.shared.tradeCoins = 5000;
    const add = (legend, plus) => {
      const it = gear.grantGear(s.shared.gear, gear.rollGear({ grade: 'legendary', star: 3, legend }, Math.random), now);
      it.plus = plus;
      return it;
    };
    const ouken = add('lg-ouken', 3);
    add('lg-captain-haori', 0);
    add('lg-reiatsu-cloak', 1);
    const ks = add('lg-kenseikan', 0);
    add('lg-substitute-badge', 2);
    add('lg-onmitsu-gaiters', 1);
    add('lg-espada-robe', 0);
    add('lg-chinei-yaku', 0);
    gear.grantGear(s.shared.gear, gear.rollGear({ kind: 'weapon', grade: 'epic', star: 3 }, Math.random), now);
    gear.equipGear(s.shared.gear, ouken.uid);
    gear.equipGear(s.shared.gear, ks.uid);
    s.shared.wanderer.visit = { at: now - 3000, runId: 0, tier: 4, stock: [
      { itemId: 'w-gear-legend', price: 1500, sold: false }, { itemId: 'w-gear-epic', price: 700, sold: false }, { itemId: 'w-gear-rare', price: 300, sold: false }, { itemId: 'w-pet-egg', price: 600, sold: false },
    ] };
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
    proof.checks.cards = await page.evaluate(() => [...document.querySelectorAll('.bha-itemgrid--equip .bha-itemcard')].map((c) => c.textContent.replace(/\s+/g, ' ').trim()));
    await shot(page, '01-bag-legend-cards');
    await page.locator('.bha-itemgrid--equip .bha-itemcard').filter({ hasText: '견성겸' }).first().click({ timeout: 4000 });
    await wait(700);
    proof.checks.detail = await page.evaluate(() => (document.querySelector('.bha-modal, [role="dialog"]')?.textContent ?? '').replace(/\s+/g, ' ').trim());
    await shot(page, '02-legend-detail-ability-pending');
    await page.keyboard.press('Escape');
    await wait(400);
    await page.close();

    const p2 = await browser.newPage(PC);
    p2.on('pageerror', (e) => proof.errors.push(e.message));
    await seed(p2, srv.url);
    await p2.locator('[data-wanderer-chip]').first().click({ timeout: 4000 });
    await wait(1200);
    await p2.locator('.bha-itemcard, button').filter({ hasText: '1500' }).first().click({ timeout: 4000 });
    await wait(800);
    proof.checks.wanderer = await p2.evaluate(() => (document.body.textContent ?? '').replace(/\s+/g, ' ').match(/전설 장비 1개[^→]*→ 가방 장비 탭/)?.[0] ?? null);
    await shot(p2, '03-urahara-legend');
    await p2.close();
  } catch (e) {
    proof.errors.push(String(e && e.stack || e));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
  }
})();
