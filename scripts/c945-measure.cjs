// 장비 1,000개 측정 (GDD 9-1 보관 상한): 가방 장비 탭 그리기·끝까지 스크롤·정렬 바꾸기, 상점 [판매] 탭 일괄 선택·판매 시간. 폰 화면 844×390, CPU 4배 느리게.
// 실행: node scripts/c945-measure.cjs (N=1000 · RATE=4 · SHOTS=폴더) — dev 서버를 띄워 잰다. 세이브 크기는 scripts/gear-1000.ts
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const N = Number(process.env.N || 1000), RATE = Number(process.env.RATE || 4), SHOTS = process.env.SHOTS;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** 누름 → 그 뒤 두 번째 프레임이 끝날 때까지 (ms) */
const timed = (page, sel, text) => page.evaluate(async ([sel, text]) => {
  const el = [...document.querySelectorAll(sel)].find((e) => !text || e.textContent.includes(text));
  if (!el) return null;
  const t = performance.now();
  el.click();
  const js = performance.now() - t;
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 0))));
  return { js: Math.round(js), shown: Math.round(performance.now() - t) };
}, [sel, text]);

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const out = { N, RATE, errors: [] };
  try {
    const page = await (await browser.newContext({ deviceScaleFactor: 2, viewport: { width: 844, height: 390 } })).newPage();
    page.on('pageerror', (e) => out.errors.push(e.message));
    await page.goto(srv.url);
    await page.evaluate(async (n) => {
      const imp = (p) => import(p);
      const [G, slots, U, cs, T, Ge] = await Promise.all(['/src/game.ts', '/src/saveSlots.ts', '/src/engine/unlocks.ts', '/src/cloudSave.ts', '/src/engine/tutorial.ts', '/src/engine/gear.ts'].map(imp));
      const now = Date.now(), s = G.newSaveData('hollow', now);
      s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
      for (const id of U.FEATURE_IDS) s.shared.unlocks[id] ??= now;
      for (const g of T.GUIDE_IDS) s.help.guides[g] = 'done';
      G.grantStarterTiles(s);
      s.shared.tradeCoins = 1e6;
      const gr = ['normal', 'rare', 'epic', 'legendary'];
      for (let i = 0; i < n; i++) Ge.grantGear(s.shared.gear, Ge.rollGear({ grade: gr[i % 10 < 6 ? 0 : i % 10 < 8 ? 1 : i % 10 < 9 ? 2 : 3], star: 1 + (i % 9) }, Math.random), now - i * 1000);
      localStorage.clear();
      localStorage.setItem(cs.CLOUD_GATE_KEY, JSON.stringify({ at: now }));
      slots.writeSlotSave(localStorage, s, 1); slots.touchSlot(localStorage, 1, now);
    }, N);
    await page.goto(srv.url);
    await page.getByRole('button', { name: '이어하기' }).click({ timeout: 15000 }); await wait(2000);
    for (let i = 0; i < 4; i++) await page.locator('.bha-confirm .bha-btn, .bha-overlay .bha-btn').filter({ hasText: /^(나중에|닫기|확인|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });
    const shot = async (n) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, `${n}.png`) }); } };
    out.openBag = await timed(page, '.bha-prop--storage, [data-prop="storage"], .bha-prop--bag, [aria-label*="가방"]'); await wait(2500);
    if (!(await page.locator('.bha-itemgrid--equip').count())) { await timed(page, '[role="tab"]', '장비'); await wait(2000); }
    const cards = () => page.locator('.bha-itemgrid .bha-itemcard').count();
    out.cards = await cards();
    await shot('bag');
    // 기기 ▼ 로 카드를 하나씩: 보이는 카드만 그려도 건너뛰거나 처음으로 돌아가지 않는다
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    out.walk = await page.evaluate(async () => {
      const cur = () => document.querySelector('.bha-itemgrid .bha-itemcard.bha-sel');
      const down = document.querySelector('.bha-dev__btn[aria-label="아래"]');
      const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
      for (let i = 0; i < 40 && !cur(); i++) { down.click(); await frame(); }
      const seen = [];
      for (let i = 0; i < 120; i++) { const c = cur(); if (!c) { seen.push('밖'); break; } seen.push(Number(c.dataset.at)); down.click(); await frame(); }
      return { from: seen[0], to: seen.at(-1), steps: seen.length, skipped: seen.filter((v, i) => i > 0 && v !== seen[i - 1] + 1).length };
    });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });
    out.sort = await timed(page, '[data-act="sort"]'); await wait(1500);
    const scroll = () => page.evaluate(async () => {
      const g = document.querySelector('.bha-itemgrid');
      const max = g.scrollHeight - g.clientHeight; let worst = 0, sum = 0; const steps = 60;
      for (let i = 1; i <= steps; i++) {
        const t = performance.now();
        g.scrollTop = Math.min(max, (i / steps) * max);
        await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
        const d = performance.now() - t; worst = Math.max(worst, d); sum += d;
      }
      const box = g.getBoundingClientRect();
      const last = [...g.querySelectorAll('.bha-itemcard')].filter((c) => { const r = c.getBoundingClientRect(); return r.top < box.bottom - 5 && r.bottom > box.top + 5; }).length;
      return { height: max, avg: Math.round(sum / steps), worst: Math.round(worst), visibleAtEnd: last };
    });
    out.scroll = await scroll(); await wait(400); await shot('bag-end');
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await page.keyboard.press('Escape'); await wait(800);
    if (!(await page.locator('.bha-prop--outside').count())) { await page.getByRole('button', { name: '뒤로' }).first().click({ timeout: 2000 }).catch(() => {}); await wait(800); }
    await page.locator('.bha-prop--outside').first().click({ timeout: 4000 }); await wait(900);
    await page.locator('.bha-worldmap [data-place="market"]').first().click({ timeout: 4000 }); await wait(1800);
    const spots = await page.evaluate(() => [...document.querySelectorAll('[data-spot]')].map((e) => e.dataset.spot));
    out.spots = spots.join(',');
    await page.locator('[data-spot="gearShop"]').first().click({ timeout: 4000 }); await wait(1500);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });
    out.sellTab = await timed(page, '.bha-shop [role="tab"]', '판매'); await wait(1500);
    out.sellCards = await cards(); await shot('sell');
    out.sellScroll = await scroll(); await wait(400); await shot('sell-end');
    out.bulkOn = await timed(page, '[data-act="bulk-sell"]'); await wait(1000);
    out.bulkGrade = await timed(page, '[data-bulk-grade="normal"]'); await wait(1000); await shot('sell-bulk');
    await timed(page, '[data-act="bulk-sell-go"]'); await wait(700);
    out.bulkSell = await timed(page, '.bha-confirm .bha-btn--danger'); await wait(1500); await shot('sell-after');
  } catch (e) { out.errors.push(String(e.message).split('\n').slice(0, 3).join(' ')); }
  await browser.close(); srv.stop();
  console.log(JSON.stringify(out, null, 1));
})();
