// C.618 proof (GDD 5-5 v6.333): 우라하라 첫 마주침 → 방(홈) 안내 → 시장 우라하라 → 첫 방문 반값 창. 1배 844×390, 호로.
// 세이브 = 튜토리얼 끝 + 이번 모험에서 처음 마주친 상태(meetWanderer — 품목 고정·반값·안내 pending)로 방에 돌아온 것.
// 01 방: 안내 카드 1(월드맵 물건 강조) · 02 월드맵: 시장 강조 · 03 시장: 우라하라 강조 · 04 우라하라 창: 안내 카드 2 · 05 창: 반값 품목(원래 값 줄 긋기)
// facts.json = 화면 id·안내 카드 제목·품목 값. 실행: node scripts/c618-proof.cjs [저장 폴더]
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c618'));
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
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    tm.fillAllUnlocked(s); // 시험 채우기는 모든 안내를 본 것으로 둔다 → 그 뒤에 우라하라 안내만 지움
    delete s.help.guides['wanderer-intro']; s.shared.tradeCoins = 2000; s.hogyoku.tabNotice = false; s.trackNotice = null;
    s.shared.wanderer = { visit: null, met: false }; // 시험 채우기가 이미 부른 우라하라를 치우고 '처음 마주침'부터
    g.meetWanderer(s, { seed: 1, runId: 1 }, { lap: 1, cell: 3, at: Date.now() });
    localStorage.setItem('bha-fullscreen-start', '0');
    g.writeSave(localStorage, s);
  });
  await page.goto(srv.url); await wait(900);
  await page.getByRole('button', { name: /이어하기/ }).first().evaluate((e) => e.click()).catch(() => {});
  const facts = [];
  const card = () => page.evaluate(() => { const t = document.querySelector('[class*="bha-tut"][role="dialog"], .bha-tut__card, .bha-tut'); return { screen: document.querySelector('.bha-stage > .bha-app')?.dataset.screen ?? null, card: t ? t.textContent.trim().replace(/\s+/g, ' ').slice(0, 160) : null, hole: !!document.querySelector('.bha-tut__hole') }; });
  const shot = async (name) => { await wait(900); const c = await card(); facts.push({ name, ...c }); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); console.log(name, JSON.stringify(c)); };
  await wait(2500);
  await shot('01-home-guide');
  await page.locator('.bha-prop--outside').first().click({ timeout: 3000 }).catch((e) => console.log('outside', e.message));
  await wait(1200); await shot('02-worldmap-market');
  await page.locator('.bha-worldmap [data-place="market"]').first().click({ timeout: 3000 }).catch((e) => console.log('market', e.message));
  await wait(2600); await shot('03-market-wanderer');
  await page.locator('[data-spot="wanderer"]').first().click({ timeout: 3000 }).catch((e) => console.log('wanderer', e.message));
  await wait(1500); await shot('04-wanderer-guide');
  await page.getByRole('button', { name: '알겠어요' }).first().click({ timeout: 3000 }).catch(() => {});
  await wait(700);
  const prices = await page.evaluate(() => [...document.querySelectorAll('.bha-itemcard')].map((c) => ({ name: c.querySelector('.bha-itemcard__name')?.textContent?.trim(), was: c.querySelector('.bha-itemcard__was')?.textContent ?? null, price: c.querySelector('.bha-itemcard__price .bha-num:last-child')?.textContent ?? null })));
  const note = await page.evaluate(() => document.querySelector('.bha-shop__first')?.textContent ?? null);
  await shot('05-wanderer-half-price');
  const guideDone = await page.evaluate(() => { const v = Object.values(localStorage).find((x) => x.includes('"wanderer-intro"')); const m = v && v.match(/"wanderer-intro":"(\w+)"/); return m ? m[1] : null; });
  fs.writeFileSync(path.join(OUT, 'facts.json'), JSON.stringify({ shots: facts, prices, note, guideDone }, null, 2));
  console.log(JSON.stringify({ prices, note, guideDone }));
  await b.close(); srv.stop();
})();
