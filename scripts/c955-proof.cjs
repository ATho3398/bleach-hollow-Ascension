// C.955 큰 수 쉼표 · 뽑기 전 멈춘 가라퐁 · 우라하라 각인석 이름·식량 상자 그림 확인 (1배, 가로 844×390 · 세로 390×844)
// 실행: node scripts/c955-proof.cjs → docs/captures/c955/
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c955');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** 쉼표 없는 큰 수 · 두 줄이 된 수 · 칸에서 잘린 글 */
const audit = (page) => page.evaluate(() => {
  const bad = [];
  for (const e of document.querySelectorAll('.bha-lcd *')) {
    if (e.children.length || !e.getClientRects().length || !/\d{4,}|\d,\d{3}/.test(e.textContent)) continue;
    if (/\d{5,}/.test(e.textContent)) bad.push(`쉼표 없음 ${e.className} ${e.textContent}`);
    const n = document.createRange(); n.selectNodeContents(e);
    if (e.matches('.bha-num, button *') && new Set([...n.getClientRects()].map((x) => Math.round(x.top))).size > 1) bad.push(`두 줄 ${e.className} ${e.textContent}`);
    for (let p = e; p && !p.matches('.bha-lcd'); p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll') break; if (o === 'hidden' && p.scrollWidth > p.clientWidth + 1) { bad.push(`잘림 ${p.className} ${e.textContent}`); break; } }
  }
  // 그림에 덮인 이름·버튼 (장면은 pointer-events: none 이라 잠깐 켜고 본다)
  const fx = [...document.querySelectorAll('.bha-gacha__idle, .bha-gacha__idle *')]; fx.forEach((e) => { e.style.pointerEvents = 'auto'; });
  for (const e of document.querySelectorAll('.bha-gacha__name, .bha-gacha__line, .bha-gacha__stage .bha-btn')) { const r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (r.width && t?.closest('.bha-gacha__idle')) bad.push(`그림에 덮임 ${e.textContent}`); }
  fx.forEach((e) => { e.style.pointerEvents = ''; });
  const c = document.querySelector('.bha-corner')?.getBoundingClientRect();
  if (c) for (const e of document.querySelectorAll('.bha-lcd h1, .bha-gacha__top > *')) { const r = e.getBoundingClientRect(); if (r.width && r.right > c.left && r.left < c.right && r.bottom > c.top && r.top < c.bottom) bad.push(`칩과 겹침 ${e.textContent}`); }
  return bad;
});

async function enter(browser, url, opt, fid, gold) {
  const page = await (await browser.newContext({ deviceScaleFactor: 1, ...opt })).newPage();
  await page.goto(url);
  await page.evaluate(async ([fid, gold]) => {
    const G = await import('/src/game.ts'); const slots = await import('/src/saveSlots.ts'); const U = await import('/src/engine/unlocks.ts');
    const cs = await import('/src/cloudSave.ts'); const T = await import('/src/engine/tutorial.ts'); const W = await import('/src/engine/wanderer.ts');
    const now = Date.now(); const s = G.newSaveData(fid, now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of U.FEATURE_IDS) s.shared.unlocks[id] ??= now;
    for (const g of T.GUIDE_IDS) s.help.guides[g] = 'done';
    G.grantStarterTiles(s);
    s.shared.tradeCoins = gold; s.shared.food.snack = 1234;
    const ids = ['w-engrave-blockShare-legend', 'w-engrave-aspd-epic', 'w-snack-crate', 'w-engrave-element-rare', 'w-refine-10', 'w-calm-deep', 'w-med-cure'];
    s.shared.wanderer.visit = { at: now, runId: 1, tier: 4, stock: ids.map((itemId) => ({ itemId, price: W.wandererPrice(itemId), sold: false })) };
    localStorage.clear(); localStorage.setItem(cs.CLOUD_GATE_KEY, JSON.stringify({ at: now }));
    slots.writeSlotSave(localStorage, s, 1); slots.touchSlot(localStorage, 1, now);
  }, [fid, gold]);
  await page.goto(url);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 15000 }); await wait(2500);
  for (let i = 0; i < 4; i++) await page.locator('.bha-confirm .bha-btn, .bha-overlay .bha-btn').filter({ hasText: /^(나중에|닫기|확인|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
  await page.locator('.bha-prop--outside').first().click({ timeout: 4000 }); await wait(900);
  await page.locator('.bha-worldmap [data-place="market"]').first().click({ timeout: 4000 }); await wait(1800);
  return page;
}
const boxAt = (page, sel) => page.evaluate((sel) => { const r = document.querySelector(`${sel} [data-fx^="gacha-garapon"]`)?.getBoundingClientRect(); return r ? [r.left, r.top, r.width, r.height].map(Math.round) : null; }, sel);

(async () => {
  const srv = await startServer(); const browser = await chromium.launch(); const facts = {}; const errors = [];
  const run = async (key, opt, fid, gold, fn) => { try { const page = await enter(browser, srv.url, opt, fid, gold); page.on('pageerror', (e) => errors.push(`${key}: ${e.message}`)); await fn(page, (n) => page.screenshot({ path: path.join(OUT, `${n}.png`) }), (facts[key] = {})); } catch (e) { errors.push(`${key}: ${String(e.message).split('\n').slice(0, 2).join(' ')}`); } };
  const land = { viewport: { width: 844, height: 390 } }; const port = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
  const open = async (page, spot) => { await page.locator(`[data-spot="${spot}"]`).click({ timeout: 4000 }); await wait(1000); };
  try {
    await Promise.all([
      run('gacha', land, 'hollow', 999999999, async (page, shot, f) => {
        await open(page, 'traitShop');
        for (const id of ['tile-draw', 'gacha-trait', 'gacha-pet-trait', 'gacha-engrave']) { await page.locator(`[data-gacha="${id}"]`).click(); await wait(250); f[id] = [await boxAt(page, '.bha-gacha__idle'), await audit(page)]; }
        await shot('gacha-idle');
        const idle = await boxAt(page, '.bha-gacha__idle');
        await page.locator('[data-act="draw-10"]').click(); await wait(200); await page.locator('.bha-confirm .bha-btn').filter({ hasText: /^뽑기$/ }).click();
        await page.locator('.bha-gachafx__scene:not(.bha-gacha__idle) .bha-gachafx__box').waitFor({ timeout: 4000 });
        f.samePlace = !!idle && JSON.stringify(idle) === JSON.stringify(await boxAt(page, '.bha-gachafx__scene:not(.bha-gacha__idle)'));
        await wait(1000); await shot('gacha-play');
        await page.locator('[data-gacha-result]').waitFor({ timeout: 8000 }); f.result = await audit(page);
      }),
      run('calm', { ...land, reducedMotion: 'reduce' }, 'shinigami', 1000, async (page, shot, f) => { await open(page, 'traitShop'); f.idle = await boxAt(page, '.bha-gacha__idle'); f.audit = await audit(page); }),
      run('noimg', land, 'hollow', 1000, async (page, shot, f) => { await page.route('**/fx/gacha-*.png', (r) => r.abort()); await open(page, 'traitShop'); f.idle = await boxAt(page, '.bha-gacha__idle'); }),
      run('port', port, 'shinigami', 999999999, async (page, shot, f) => { await open(page, 'traitShop'); f.audit = await audit(page); await shot('gacha-port'); }),
      run('wanderer', land, 'hollow', 12345678, async (page, shot, f) => {
        await open(page, 'wanderer'); f.cards = await audit(page); await shot('wanderer');
        await page.getByText('3,000,000').first().click({ timeout: 4000 }); await wait(600); f.detail = await audit(page); await shot('wanderer-detail');
      }),
      run('shops', land, 'hollow', 12345678, async (page, shot, f) => {
        for (const s of ['shop', 'gearShop', 'skinShop', 'smith']) { await open(page, s); f[s] = await audit(page); if (s === 'gearShop') await shot('gear-shop'); if (s === 'smith') await shot('smith'); await page.keyboard.press('Escape'); await wait(900); }
      }),
    ]);
  } finally { await browser.close(); srv.stop(); }
  console.log(JSON.stringify({ facts, errors }));
})();
