// C.941 캡처 (GDD 9-1·6-7·11-3 v6.658): 01 전설 상세(고유 효과) · 02 노말~영웅 상세(% + 실제 값) · 03 칭호 도감 [달기] · 04 상태 화면 칭호 칩 · 05 전투 종족 표시(가로) · 06 같은 것(세로 폰) · 07 대장장이 제작 창
// 실행: node scripts/c941-proof.cjs
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.join(__dirname, '..', 'docs/captures/c941');
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const PORTRAIT = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(page, url) {
  await page.goto(`${url}?test=1`); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 8000 }); await wait(2300);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
}
async function seed(page, url) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async () => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const gear = await import('/src/engine/gear.ts');
    const game = await import('/src/game.ts');
    const now = Date.now();
    const s = tm.newTestSave('hollow', now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const k of Object.keys(s.help.guides || {})) s.help.guides[k] = 'done';
    tm.setForm(s, 't4:water:physical', now);
    for (const k of Object.keys(s.evolution.ev)) s.evolution.ev[k] = 120;
    let k = 0;
    const rand = () => [0.31, 0.62, 0.15, 0.87, 0.44][k++ % 5];
    const add = (o) => gear.grantGear(s.shared.gear, gear.rollGear(o, rand), now);
    const lg = add({ kind: 'armor', grade: 'legendary', star: 4, legend: 'lg-captain-haori' });
    add({ kind: 'armor', grade: 'epic', star: 4, opt: 'def' });
    const band = add({ kind: 'accessory', grade: 'legendary', star: 4, legend: 'lg-super-armband' });
    gear.equipGear(s.shared.gear, lg.uid);
    gear.equipGear(s.shared.gear, band.uid, 'acc1');
    s.runLog.smith = [{ at: now, factionId: 'hollow', kind: 'craft', mats: {}, gold: 0, legend: 'lg-super-armband', uid: band.uid, star: 4 }];
    game.checkTitles(s, 'craft', now);
    s.tower.best = 20;
    const store = tm.testStorage(localStorage);
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  });
  await open(page, url);
}
const text = (page, sel) => page.evaluate((q) => (document.querySelector(q)?.textContent ?? '').replace(/\s+/g, ' ').trim(), sel);
async function battle(page, shot, proof, name) {
  page.setDefaultTimeout(8000);
  await page.locator('.bha-prop--outside').first().click(); await wait(2200);
  await page.locator('.bha-worldmap [data-place="tower"]').first().click(); await wait(1200);
  if (!(await page.locator('[data-go="tower"]').count())) { await page.getByText('탑', { exact: true }).first().click(); await wait(900); }
  proof.facts[`${name}-next`] = await text(page, '[data-tower="next"]');
  await page.locator('[data-go="tower"]').first().click(); await wait(600);
  await page.getByRole('button', { name: /^(예|시작|도전|확인)$/ }).first().click({ timeout: 800 }).catch(() => {});
  await page.locator('.bha-racetag').first().waitFor({ timeout: 15000 });
  await wait(900);
  proof.facts[name] = await page.evaluate(() => { const e = document.querySelector('.bha-racetag'); const r = e.getBoundingClientRect(); return { text: e.textContent, w: r.width, h: r.height, x: r.x, y: r.y, name: e.parentElement.textContent }; });
  await shot(page, name);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { facts: {}, errors: [] };
  const shot = async (page, name) => { await wait(300); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); };
  const step = async (name, f) => { try { await f(); } catch (e) { proof.errors.push(`${name}: ${String(e.message).split('\n').slice(0, 4).join(' | ')}`); for (const c of browser.contexts()) for (const pg of c.pages()) await dbg(pg, name); } };
  const only = process.argv[2];
  const dbg = async (page, n) => { if (process.env.DBG) await page.screenshot({ path: path.join(process.env.DBG, `${n}.png`) }); };
  if (!only || only === 'pc') {
    const page = await browser.newPage(PC);
    page.on('pageerror', (e) => proof.errors.push(e.message));
    await seed(page, srv.url);
    await step('gear', async () => {
      await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 }); await wait(700);
      await page.locator('.bha-chest-page .bha-lcdpage__aside [role="tab"]', { hasText: '장비' }).first().click(); await wait(700);
      await page.locator('.bha-eqright .bha-itemcard', { hasText: '대장 하오리' }).first().click(); await wait(600);
      proof.facts.legend = await text(page, '.bha-itemdialog'); await shot(page, '01-legend-detail');
      await page.keyboard.press('Escape'); await wait(400);
      await page.locator('.bha-eqright .bha-itemcard', { hasText: '물방' }).first().click(); await wait(600);
      proof.facts.epic = await text(page, '.bha-itemdialog'); await shot(page, '02-epic-detail');
      await page.keyboard.press('Escape'); await wait(400); await page.keyboard.press('Escape'); await wait(800);
    });
    await step('title', async () => {
      await page.locator('.bha-prop--shelf, .bha-prop--book, .bha-prop--dex').first().click({ timeout: 4000 }); await wait(1200);
      await page.locator('.bha-lcdpage__title, .bha-dexswitch, [data-dex-switch]').first().click({ timeout: 2000 }); await wait(400);
      await page.getByText('칭호 도감').first().click({ timeout: 2000 }); await wait(700);
      await page.getByRole('tab', { name: /에픽/ }).first().click({ timeout: 2000 }); await wait(500);
      await page.getByText('슈퍼 부대장').first().click({ timeout: 2000 }).catch(() => {}); await wait(400);
      await page.locator('[data-wear-title="super-captain"]').first().click({ timeout: 2000 }); await wait(500);
      proof.facts.title = await text(page, '[data-title-fx]'); await shot(page, '03-title-worn');
      await open(page, srv.url);
      await page.getByRole('button', { name: '상태' }).first().click({ timeout: 4000 }); await wait(900);
      await page.locator('[data-worn-title]').first().scrollIntoViewIfNeeded(); await wait(400); proof.facts.chip = await text(page, '[data-worn-title]'); await shot(page, '04-status-title');
      await open(page, srv.url);
    });
    await step('battle', () => battle(page, shot, proof, '05-battle-race'));
  }
  if (!only || only === 'phone') {
    const page = await (await browser.newContext(PORTRAIT)).newPage();
    page.on('pageerror', (e) => proof.errors.push(e.message));
    await seed(page, srv.url);
    await step('battle-phone', () => battle(page, shot, proof, '06-battle-race-portrait'));
  }
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(proof, null, 2));
  await browser.close(); srv.stop?.(); process.exit(0);
})();
