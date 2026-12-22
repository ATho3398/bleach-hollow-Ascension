// C.932 뽑기 가라퐁 연출 확인 (1배): 연출 2장 · 결과 창 · 세로 1장 + 연타·뒤로·건너뛰기·회전·그림 없음·움직임 줄이기에서 뽑힌 횟수와 결과 창 수
// 실행: node scripts/c932-proof.cjs → docs/captures/c932/
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c932');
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
const shopOf = async (page) => { await page.locator('[data-spot="traitShop"]').click({ timeout: 4000 }); await wait(900); };
const pickOf = async (page, id) => { await page.locator(`[data-gacha="${id}"]`).click(); await wait(200); };
const yes = (page) => page.locator('.bha-confirm .bha-btn').filter({ hasText: /^뽑기$/ });
const draw = async (page, n) => { await page.locator(`[data-act="draw-${n}"]`).click(); await wait(200); await yes(page).click(); };
/** 저장된 세이브의 뽑기 기록 수 · 결과 창 수 · 연출 중인가 · 화면 */
const state = (page) => page.evaluate(() => {
  let bought = -1; // 세이브 문자열 안 구매 기록 줄 수
  for (const v of Object.values(localStorage)) { const m = v.match(/"shopPurchases":\[(.*?)\]/); if (m) bought = Math.max(bought, (m[1].match(/"itemId"/g) ?? []).length); }
  return { bought, results: document.querySelectorAll('[data-gacha-result], .bha-draw').length, fx: document.querySelectorAll('[data-gacha-fx]').length, boxes: document.querySelectorAll('.bha-gachafx__scene').length, inShop: document.querySelectorAll('.bha-gacha').length };
});
/** 기준점 차이(화면 px, 배율로 나눔) · 배율 · 장면 밖 넘침 · 칩 겹침 */
const geom = (page) => page.evaluate(() => {
  const r = (e) => e.getBoundingClientRect();
  const st = document.querySelector('.bha-gacha__stage'), box = document.querySelector('.bha-gachafx__box');
  const a = box.querySelector('[data-fx="gacha-stall"]'), b = box.querySelector('[data-fx="gacha-garapon"]');
  const k = a.offsetWidth / 192;
  const pa = [a.offsetLeft + 86 * k, a.offsetTop + 100 * k], pb = [b.offsetLeft + 64 * k, b.offsetTop + 92 * k];
  const S = r(st), B = r(box), C = r(document.querySelector('.bha-corner'));
  return { scale: k, pivotDiff: [pa[0] - pb[0], pa[1] - pb[1]], stage: [st.clientWidth, st.clientHeight], box: [box.offsetLeft, box.offsetTop, box.offsetWidth, box.offsetHeight], inside: B.left >= S.left && B.right <= S.right && B.top >= S.top && B.bottom <= S.bottom, chipOverlap: Math.min(B.right, C.right) > Math.max(B.left, C.left) && Math.min(B.bottom, C.bottom) > Math.max(B.top, C.top) };
});

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const facts = {}; const errors = [];
  const run = async (key, opt, fn) => { try { const page = await enter(browser, srv.url, 'hollow', opt); page.on('pageerror', (e) => errors.push(`${key}: ${e.message}`)); await fn(page, (n) => page.screenshot({ path: path.join(OUT, `${n}.png`) })); } catch (e) { errors.push(`${key}: ${String(e.message).split('\n')[0]}`); } };
  const land = { viewport: { width: 844, height: 390 } };
  try {
    await Promise.all([
      run('full', land, async (page, shot) => {
        await shopOf(page); await pickOf(page, 'gacha-engrave'); await draw(page, 10);
        await page.locator('.bha-gachafx__box').waitFor({ timeout: 3000 });
        const t0 = Date.now();
        await wait(900); facts.geom = await geom(page); facts.during = await state(page); await shot('1-fx-early');
        await wait(Math.max(0, 3300 - (Date.now() - t0))); await shot('2-fx-late');
        await page.locator('[data-gacha-result]').waitFor({ timeout: 6000 }); facts.fullMs = Date.now() - t0;
        await wait(300); facts.after = await state(page); await shot('3-result');
        await page.locator('.bha-confirm .bha-btn').filter({ hasText: /^확인$/ }).click(); await wait(300);
        facts.closed = await state(page);
      }),
      run('mash', land, async (page) => { // 확인 연타 + 화면·✓·◀·Esc 연타
        await shopOf(page); await pickOf(page, 'gacha-engrave');
        await page.locator('[data-act="draw-1"]').click(); await wait(200);
        const b = await yes(page).boundingBox();
        for (let i = 0; i < 2; i++) await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
        await wait(250); facts.mash = await state(page);
      }),
      run('back', land, async (page) => { // 재생 중 ◀ · 폰 뒤로
        await shopOf(page); await pickOf(page, 'gacha-trait'); await draw(page, 1); await wait(700);
        await page.locator('.bha-dev__btn[aria-label="취소"]').first().click(); await wait(250); facts.back = await state(page);
        await page.locator('.bha-confirm .bha-btn').filter({ hasText: /^확인$/ }).click(); await wait(300);
        await pickOf(page, 'gacha-engrave'); await draw(page, 1); await wait(700);
        await page.evaluate(() => history.back()); await wait(400); facts.popstate = await state(page);
      }),
      run('tile', land, async (page) => { // 타일 1회 = 연출 → 카드 뒤집기, 재생 중 화면이 사라져도 결과
        await shopOf(page); await pickOf(page, 'tile-draw'); await draw(page, 1); await wait(700);
        facts.tileFx = await state(page); await page.mouse.click(400, 200); await wait(300);
        facts.tileCard = await page.locator('.bha-draw').count();
        await page.locator('.bha-draw .bha-btn').click(); await wait(300);
        await draw(page, 10); await wait(700);
        await page.evaluate(() => document.querySelector('.bha-gacha').remove()); await wait(500); facts.viewGone = await state(page);
      }),
      run('noimg', land, async (page) => {
        await page.route('**/fx/gacha-garapon.png', (r) => r.abort());
        await shopOf(page); await pickOf(page, 'gacha-engrave'); await draw(page, 1); await wait(400); facts.noImage = await state(page);
      }),
      run('calm', { ...land, reducedMotion: 'reduce' }, async (page) => {
        await shopOf(page); await pickOf(page, 'gacha-engrave'); await draw(page, 1); await wait(100); facts.reduced = await state(page);
      }),
      run('port', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, async (page, shot) => {
        await shopOf(page); await pickOf(page, 'gacha-engrave'); await draw(page, 10);
        await page.locator('.bha-gachafx__box').waitFor({ timeout: 3000 }); await wait(1200);
        facts.portGeom = await geom(page); await shot('4-port');
        const cdp = await page.context().newCDPSession(page);
        const size = (width, height) => cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
        await size(844, 390); await wait(400); facts.rotated = [await geom(page), await state(page)];
        await size(568, 320); await wait(400); facts.small = [await geom(page), await state(page)];
        await page.locator('[data-gacha-result]').waitFor({ timeout: 6000 }); facts.rotatedEnd = await state(page);
      }),
    ]);
  } finally { await browser.close(); srv.stop(); }
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify({ facts, errors }, null, 1));
  console.log(JSON.stringify({ facts, errors }));
})();
