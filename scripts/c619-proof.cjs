// C.619 proof (GDD 14-6 감성 문구 금지): 물건 한 줄 설명 = 하는 일만. 1배 844×390, 호로.
// 01 우라하라 창(품목 4칸 고정 세이브 — 작은 먹이 상자·깊은 정화제·큰 먹이 상자·영혼 정수) · 02 가방 소모품 탭 · facts.json = 카드 한 줄들.
// 실행: node scripts/c619-proof.cjs [저장 폴더]
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c619'));
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const srv = await startServer();
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.log('ERR', e.message));
  await page.goto(srv.url); await wait(400);
  await page.evaluate(async () => {
    localStorage.clear();
    const g = await import('/src/game.ts'); const tut = await import('/src/engine/tutorial.ts'); const tm = await import('/src/engine/testMode.ts');
    const s = g.newSaveData('hollow', Date.now());
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true; s.lastSeenAt = Date.now();
    tm.fillAllUnlocked(s);
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.shared.wanderer = { visit: null, met: true };
    g.meetWanderer(s, { seed: 1, runId: 1 }, { lap: 1, cell: 3, at: Date.now() });
    s.shared.wanderer.visit.stock = ['w-snack-crate', 'w-calm-deep', 'w-feast-crate', 'w-soul-elixir'].map((itemId) => ({ itemId, price: 100, sold: false }));
    s.shared.items = { ...s.shared.items, 'w-calm-deep': 2, 'w-soul-elixir': 1, calm: 3, wake: 2 };
    s.hogyoku.tabNotice = false; s.trackNotice = null;
    localStorage.setItem('bha-fullscreen-start', '0');
    g.writeSave(localStorage, s);
  });
  await page.goto(srv.url); await wait(900);
  await page.getByRole('button', { name: /이어하기/ }).first().evaluate((e) => e.click()).catch(() => {});
  await wait(2500);
  const lines = () => page.evaluate(() => [...document.querySelectorAll('.bha-itemcard')].map((c) => `${c.querySelector('.bha-itemcard__name')?.textContent?.trim()} — ${[...c.querySelectorAll('.bha-itemcard__blurb, .bha-card-line, .bha-itemcard__detail')].map((x) => x.textContent.trim()).join(' / ')}`));
  const facts = {};
  await page.locator('.bha-prop--outside').first().click(); await wait(1200);
  await page.locator('.bha-worldmap [data-place="market"]').first().click(); await wait(2600);
  await page.locator('[data-spot="wanderer"]').first().click(); await wait(1500);
  facts.wanderer = await lines();
  await page.screenshot({ path: path.join(OUT, '01-wanderer.png') });
  await page.goto(srv.url); await wait(900);
  await page.getByRole('button', { name: /이어하기/ }).first().evaluate((e) => e.click()).catch(() => {});
  await wait(2500);
  await page.locator('.bha-prop--chest').first().click(); await wait(1200);
  await page.locator('.bha-lcd .bha-itemtab').filter({ hasText: /^소모품/ }).first().click().catch((e) => console.log('tab', e.message));
  await wait(900);
  facts.bag = await lines();
  await page.screenshot({ path: path.join(OUT, '02-bag-consumables.png') });
  fs.writeFileSync(path.join(OUT, 'facts.json'), JSON.stringify(facts, null, 2));
  console.log(JSON.stringify(facts, null, 1));
  await b.close(); srv.stop();
})();
