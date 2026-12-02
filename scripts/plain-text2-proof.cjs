// 감성 문구 전부 삭제 (GDD 14-6 v6.329) 캡처: 1배 844×390. 01 토벌전 목록 · 02 토벌전 작전 고름(규칙 줄) · 03 스킨 상점 말투 팩 이름
// 실행: node scripts/plain-text2-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/plain-text2'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const proof = {};
  try {
    await page.goto(srv.url); await wait(600);
    await page.evaluate(async () => {
      localStorage.clear();
      const g = await import('/src/game.ts');
      const tut = await import('/src/engine/tutorial.ts');
      const s = g.newSaveData('hollow', Date.now());
      s.name = '시험'; s.help.tutorialSeen = true; s.lastSeenAt = Date.now();
      for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
      for (const id of ['tiles', 'gear', 'battleItem', 'instinct', 'rankBattle']) s.shared.unlocks[id] = 0;
      s.hogyoku.tabNotice = false; s.trackNotice = null;
      s.evolution.tierIndex = 3; s.difficulty.unlocked = 4; s.tower.best = 1;
      for (const id of ['br-grand-fisher', 'br-byakuya']) s.shared.special.clears['boss:' + id] = 1;
      g.writeSave(localStorage, s);
    });
    await page.goto(srv.url); await wait(1200);
    await page.getByRole('button', { name: /이어하기/ }).first().click({ timeout: 5000 }); await wait(1800);
    await page.locator('.bha-prop--outside').first().click(); await wait(900);
    await page.locator('.bha-worldmap [data-place="tower"]').first().click(); await wait(1000);
    await page.locator('[data-sdg-tabs] button').filter({ hasText: '토벌전' }).first().click(); await wait(900);
    proof.list = await page.evaluate(() => [...document.querySelectorAll('.bha-sdg__item')].map((b) => b.textContent.replace(/\s+/g, ' ').trim()));
    await page.screenshot({ path: path.join(OUT, '01-raid-list.png') });
    await page.locator('.bha-sdg__item').first().click(); await wait(700);
    proof.detail = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 400));
    await page.screenshot({ path: path.join(OUT, '02-raid-pick.png') });
    // 03 스킨 상점 — 말투 팩·꾸밈 이름
    await page.goto(srv.url); await wait(1200);
    await page.getByRole('button', { name: /이어하기/ }).first().click({ timeout: 5000 }); await wait(1800);
    await page.locator('.bha-prop--outside').first().click(); await wait(900);
    await page.locator('.bha-worldmap [data-place="market"]').first().click(); await wait(2500);
    await page.locator('.bha-market [data-spot="skinShop"]').first().click(); await wait(1000);
    proof.tabs = await page.evaluate(() => [...document.querySelectorAll('.bha-lcd [role="tab"]')].map((t) => t.textContent.trim()));
    const talkTab = page.locator('.bha-lcd [role="tab"]').filter({ hasText: /연출·꾸밈/ });
    if (await talkTab.count()) { await talkTab.first().click(); await wait(700); }
    await page.evaluate(() => { const el = [...document.querySelectorAll('.bha-lcd *')].find((e) => e.children.length === 0 && e.textContent.trim() === '으르렁 말투'); el?.scrollIntoView({ block: 'center' }); }); await wait(500);
    proof.shop = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 400));
    await page.screenshot({ path: path.join(OUT, '03-skin-shop-talk.png') });
    proof.concepts = await page.evaluate(async () => (await import('/src/data/transcendents/index.ts')).TRANSCENDENTS.map((t) => `${t.name}: ${t.concept}`));
  } finally {
    proof.errors = errors;
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
  }
  console.log(JSON.stringify(proof, null, 2));
})();
