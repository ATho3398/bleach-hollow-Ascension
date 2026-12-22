// C.931 시장 레이어 · 영옥 상점 뽑기 화면 캡처 (1배): 가로 844×390(시장 2종족 · 뽑기 3종 · 확률 창) · 세로 390×844 1장. 넘침·누르기 자리 검사 포함
// 실행: node scripts/c931-proof.cjs → docs/captures/c931/
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c931');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function enter(browser, url, fid, opt) {
  const page = await (await browser.newContext({ deviceScaleFactor: 1, ...opt })).newPage();
  await page.goto(url);
  await page.evaluate(async (fid) => {
    const G = await import('/src/game.ts');
    const slots = await import('/src/saveSlots.ts');
    const U = await import('/src/engine/unlocks.ts');
    const cs = await import('/src/cloudSave.ts');
    const T = await import('/src/engine/tutorial.ts');
    const now = Date.now();
    const s = G.newSaveData(fid, now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of U.FEATURE_IDS) if (id !== 'smith' && !(fid === 'shinigami' && id === 'weapon')) s.shared.unlocks[id] ??= now;
    for (const g of T.GUIDE_IDS) s.help.guides[g] = 'done';
    G.grantStarterTiles(s);
    s.shared.tradeCoins = 2345678;
    localStorage.clear();
    localStorage.setItem(cs.CLOUD_GATE_KEY, JSON.stringify({ at: now }));
    slots.writeSlotSave(localStorage, s, 1); slots.touchSlot(localStorage, 1, now);
  }, fid);
  await page.goto(url);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 15000 }); await wait(2500);
  for (let i = 0; i < 4; i++) await page.locator('.bha-confirm .bha-btn, .bha-overlay .bha-btn').filter({ hasText: /^(나중에|닫기|확인|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
  await page.locator('.bha-prop--outside').first().click({ timeout: 4000 }); await wait(900);
  await page.locator('.bha-worldmap [data-place="market"]').first().click({ timeout: 4000 }); await wait(1800);
  return page;
}
/** 소모품 상점 그림·이름표를 9점씩 찍어 맨 위가 상점인지 */
const marketHit = (page) => page.evaluate(() => {
  const shop = document.querySelector('[data-spot="shop"]');
  return ['.bha-prop__shape', '.bha-prop__tag'].map((sel) => {
    const r = shop.querySelector(sel).getBoundingClientRect(); let hit = 0;
    for (const fx of [0.2, 0.5, 0.8]) for (const fy of [0.2, 0.5, 0.8]) if (shop.contains(document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy))) hit++;
    return `${sel} ${hit}/9`;
  });
});
/** 장면·패널 밖으로 넘친 것, 서로 겹친 것 */
const audit = (page) => page.evaluate(() => {
  const box = (e) => e.getBoundingClientRect(); const bad = [];
  const app = box(document.querySelector('.bha-gacha'));
  const els = [...document.querySelectorAll('.bha-gacha__shop, .bha-gacha__banner, .bha-gacha__top > *, .bha-gacha__titles, .bha-gacha__why:not([hidden]), .bha-gacha__acts > *, .bha-corner > *')];
  const nm = (e) => e.dataset.act || e.dataset.gacha || e.dataset.currency || e.className;
  for (const e of els) { const b = box(e); if (b.left < app.left - 1 || b.right > app.right + 1 || b.top < app.top - 1 || b.bottom > app.bottom + 1) bad.push(`밖 ${nm(e)}`); if (!e.matches('.bha-btn--icon') && e.scrollWidth > e.clientWidth + 1) bad.push(`잘림 ${nm(e)}`); }
  els.forEach((a, i) => els.slice(i + 1).forEach((c) => { const x = box(a), y = box(c); if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1) bad.push(`겹침 ${nm(a)} × ${nm(c)}`); }));
  return bad;
});

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const facts = {}; const errors = [];
  const run = async (key, fid, opt, fn) => { try { const page = await enter(browser, srv.url, fid, opt); page.on('pageerror', (e) => errors.push(`${key}: ${e.message}`)); await fn(page, (n) => page.screenshot({ path: path.join(OUT, `${n}.png`) })); } catch (e) { errors.push(`${key}: ${String(e.message).split('\n')[0]}`); } };
  const land = { viewport: { width: 844, height: 390 } };
  try {
    await Promise.all([
      run('hollow', 'hollow', land, async (page, shot) => {
        facts.hollowMarket = await marketHit(page); await shot('1-market-hollow');
        await page.locator('[data-spot="shop"]').click({ timeout: 3000 }); await wait(500);
        facts.shopOpens = await page.locator('.bha-shop').getAttribute('data-shop');
        await page.keyboard.press('Escape'); await wait(900);
        await page.locator('[data-spot="traitShop"]').click({ timeout: 3000 }); await wait(900);
        for (const [i, id] of [[2, 'tile-draw'], [3, 'gacha-trait'], [4, 'gacha-engrave']]) {
          await page.locator(`[data-gacha="${id}"]`).click(); await wait(400);
          facts[id] = await audit(page); await shot(`${i}-${id}`);
        }
        await page.locator('[data-act="gacha-odds"]').click(); await wait(500); await shot('5-odds');
        await page.locator('.bha-itemdialog [data-act="close"]').click(); await wait(300);
        await page.locator('[data-act="draw-10"]').click(); await wait(400);
        facts.confirm = await page.locator('.bha-confirm').last().textContent();
        await page.locator('.bha-confirm .bha-btn').filter({ hasText: /^뽑기$/ }).click(); await wait(700);
        facts.result = await page.locator('[data-gacha-result]').getAttribute('data-gacha-result');
        await page.locator('.bha-confirm .bha-btn').filter({ hasText: /^확인$/ }).click(); await wait(400);
        facts.after = await page.locator('[data-gacha="gacha-engrave"]').textContent();
        facts.gold = await page.locator('.bha-corner [data-currency="trade"]').textContent();
        await page.locator('[data-act="gacha-close"]').click(); await wait(700);
        facts.closedToMarket = await page.locator('.bha-market').count();
      }),
      run('shinigami', 'shinigami', land, async (page, shot) => {
        facts.shinigamiMarket = await marketHit(page);
        if (process.env.ALL) await shot('x-market-shinigami');
        await page.locator('[data-spot="traitShop"]').click({ timeout: 3000 }); await wait(700);
        await page.locator('[data-gacha="gacha-engrave"]').click(); await wait(400);
        facts.locked = [await page.locator('.bha-gacha__why').textContent(), await audit(page)];
        if (process.env.ALL) await shot('x-locked');
      }),
      run('port', 'hollow', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, async (page, shot) => {
        await page.locator('[data-spot="traitShop"]').click({ timeout: 3000 }); await wait(900);
        facts.port = await audit(page); await shot('6-port');
      }),
    ]);
  } finally { await browser.close(); srv.stop(); }
  console.log(JSON.stringify({ facts, errors }, null, 1));
})();
