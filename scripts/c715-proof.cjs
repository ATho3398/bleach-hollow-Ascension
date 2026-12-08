// C.715 proof (GDD 6-16·11-2 v6.445 레벨 디자인 v3 코딩 F): 1배 PC 844×390 — 01 탑(다음 10층 · 세기 ≈ 스테이지 · 영웅 장신구) · 02 요일던전 8단계 칸 · 03 보스전 쉬움·노멀·어려움 3칸 · 04 번호 쟁탈전(세기 ≈ 스테이지)
// 실행: node scripts/c715-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c715'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const MON = new Date('2026-12-07T03:00:00Z'); // 월요일 12:00 KST
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function seed(page, url) {
  await page.clock.install({ time: MON });
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async () => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave('hollow', now);
    s.name = '시험';
    s.gender = 'male';
    s.help.tutorialSeen = true;
    tm.setForm(s, 't4:blood:physical', now);
    s.tower.best = 9;
    s.shared.special.best = { 'daily:soul': 3, 'daily:gold': 5, 'boss:br-grand-fisher': 2 };
    s.shared.special.clears = { 'boss:br-grand-fisher': 1, 'daily:soul': 2 };
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  });
  await page.goto(`${url}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], facts: {} };
  const page = await browser.newPage(PC);
  page.on('pageerror', (e) => proof.errors.push(e.message));
  const shot = async (name) => { await page.screenshot({ path: path.join(OUT, name) }); proof.shots.push(name); };
  try {
    await seed(page, srv.url);
    await page.locator('.bha-prop--outside').first().click(); await wait(900);
    await page.locator('.bha-worldmap [data-place="tower"]').first().click(); await wait(1200);
    proof.facts.tower = await page.evaluate(() => document.querySelector('[data-tower="next"]')?.textContent.replace(/\s+/g, ' ').trim());
    await shot('01-tower-floor10.png');
    await page.locator('[data-sdg-tabs] button').filter({ hasText: '요일던전' }).first().click(); await wait(900);
    await page.locator('.bha-sdg__item').filter({ hasText: '골드' }).first().click().catch((e) => proof.errors.push('gold: ' + e)); await wait(600);
    proof.facts.daily = await page.evaluate(() => [...document.querySelectorAll('[data-levels="daily"] button')].map((b) => b.textContent.trim()));
    proof.facts.dailyPower = await page.evaluate(() => document.querySelector('[data-power="daily"]')?.textContent.trim());
    await shot('02-daily-8-levels.png');
    await page.locator('[data-sdg-tabs] button').filter({ hasText: '보스전' }).first().click(); await wait(900);
    proof.facts.boss = await page.evaluate(() => [...document.querySelectorAll('[data-levels="boss"] button')].map((b) => b.textContent.trim()));
    proof.facts.bossPower = await page.evaluate(() => document.querySelector('[data-power="boss"]')?.textContent.trim());
    await shot('03-boss-3-diffs.png');
    await page.goBack?.();
    await page.keyboard.press('Escape'); await wait(800);
    for (let i = 0; i < 3 && !(await page.locator('.bha-worldmap [data-place="rank"]').count()); i++) { await page.getByRole('button', { name: /뒤로|월드맵/ }).first().click({ timeout: 800 }).catch(() => {}); await wait(800); }
    if (!(await page.locator('.bha-worldmap [data-place="rank"]').count())) { await page.locator('.bha-prop--outside').first().click().catch(() => {}); await wait(900); }
    await page.locator('.bha-worldmap [data-place="rank"]').first().click(); await wait(1200);
    proof.facts.rank = await page.evaluate(() => document.body.innerText.match(/세기 ≈ [0-9-]+/g));
    await shot('04-rank-power.png');
  } catch (err) {
    proof.errors.push(String(err).slice(0, 400));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    await browser.close();
    srv.close?.();
    process.exit(0);
  }
})();
