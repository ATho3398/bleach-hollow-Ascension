// C.948 가라퐁 구슬 색 · 특성 16개 화면 확인 (1배): 금색·파랑 연출, 결과 창, 세로, 상세 확률, 판매 목록, 특성 칸·끼우기 창 + 종류별 시트 이름·금색 못 받음·움직임 줄이기
// 실행: node scripts/c948-proof.cjs → docs/captures/c948/
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c948');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function enter(browser, url, fid, opt, own, market = true) {
  const page = await (await browser.newContext({ deviceScaleFactor: 1, ...opt })).newPage();
  await page.goto(url);
  await page.evaluate(async ({ fid, own }) => {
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
    s.shared.traits = own; s.rebirth.count = 2;
    s.evolution.abilities = { ...(s.evolution.abilities ?? {}), owned: {}, equipped: [], slots: 3, tier4Ever: false, detached: own.includes('endless') ? ['endless'] : [] };
    localStorage.clear();
    localStorage.setItem(cs.CLOUD_GATE_KEY, JSON.stringify({ at: now }));
    slots.writeSlotSave(localStorage, s, 1); slots.touchSlot(localStorage, 1, now);
  }, { fid, own });
  await page.goto(url);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 15000 }); await wait(2500);
  for (let i = 0; i < 4; i++) await page.locator('.bha-confirm .bha-btn, .bha-overlay .bha-btn').filter({ hasText: /^(나중에|닫기|확인|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
  if (!market) return page;
  await page.locator('.bha-prop--outside').first().click({ timeout: 4000 }); await wait(900);
  await page.locator('.bha-worldmap [data-place="market"]').first().click({ timeout: 4000 }); await wait(1800);
  return page;
}
const shopOf = async (page) => { await page.locator('[data-spot="traitShop"]').click({ timeout: 4000 }); await wait(900); };
const pickOf = async (page, id) => { await page.locator(`[data-gacha="${id}"]`).click(); await wait(200); };
const yes = (page) => page.locator('.bha-confirm .bha-btn').filter({ hasText: /^뽑기$/ });
const draw = async (page, n) => { await page.locator(`[data-act="draw-${n}"]`).click(); await wait(200); await yes(page).click(); };
const ALL = ['sharpen', 'shell', 'tough', 'focus', 'quickhand', 'quickflow', 'biggame', 'opener', 'chainup', 'vital', 'sidestep', 'holdout', 'endless', 'firststrike', 'perfect', 'brink'];
const but = (...ids) => ALL.filter((x) => !ids.includes(x)); // 남길 특성만 빼고 다 가진 세이브 = 뽑히는 티어가 정해진다
const LAND = { viewport: { width: 844, height: 390 } };
(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const facts = {}; const errors = [];
  const only = process.argv[2]?.split(','); // 일부만: node scripts/c948-proof.cjs gold,status
  const run = async (key, opt, own, fn, market = true) => { if (only && !only.includes(key)) return; try { const page = await enter(browser, srv.url, key.endsWith('S') ? 'shinigami' : 'hollow', opt, own, market); page.on('pageerror', (e) => errors.push(`${key}: ${e.message}`)); await fn(page, (n) => page.screenshot({ path: path.join(OUT, `${n}.png`) })); await page.context().close(); } catch (e) { errors.push(`${key}: ${String(e.message).split('\n')[0]}`); } };
  /** 연출에 깔린 가라퐁 시트 이름 */
  const sheet = (page) => page.evaluate(() => [...document.querySelectorAll('.bha-gachafx__box [data-fx]')].map((e) => e.dataset.fx));
  const fxAt = async (page, id, n, ms, shot, name) => {
    await shopOf(page); await pickOf(page, id); await draw(page, n);
    await page.locator('.bha-gachafx__box').waitFor({ timeout: 5000 });
    await wait(ms); if (name) await shot(name); return sheet(page);
  };
  try {
    await Promise.all([
      run('gold', LAND, but('sharpen', 'quickhand', 'vital', 'endless'), async (page, shot) => {
        facts.gold = await fxAt(page, 'gacha-trait', 10, 3900, shot, '1-gold-fx');
        await page.locator('[data-gacha-result]').waitFor({ timeout: 6000 }); await wait(400); await shot('2-result');
      }),
      run('t2', LAND, but('biggame', 'tough'), async (page, shot) => { facts.t2 = await fxAt(page, 'gacha-trait', 10, 3300, shot, '3-blue-fx'); }),
      run('port', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, but('brink'), async (page, shot) => { facts.port = await fxAt(page, 'gacha-trait', 1, 3900, shot, '4-port-gold'); }),
    ]);
    await Promise.all([
      run('t1', LAND, but('focus'), async (page) => { facts.t1 = await fxAt(page, 'gacha-trait', 1, 500); }),
      run('t3S', LAND, but('vital', 'shell'), async (page) => { facts.t3 = await fxAt(page, 'gacha-trait', 10, 500); }),
      run('engrave', LAND, [], async (page) => {
        facts.engrave = await fxAt(page, 'gacha-engrave', 10, 500);
        facts.engraveGot = await page.evaluate(() => { for (const v of Object.values(localStorage)) { const m = v.match(/"shopPurchases":\[(.*?)\]/); if (m && m[1]) return m[1].match(/"result":"[^"]*"/g); } return null; });
      }),
      run('tile', LAND, [], async (page) => { facts.tile = await fxAt(page, 'tile-draw', 1, 500); }),
      run('pet', LAND, [], async (page) => { facts.pet = await fxAt(page, 'gacha-pet-trait', 10, 500); }),
      run('goldFail', LAND, but('brink'), async (page) => {
        await page.route('**/fx/gacha-garapon-t4.*', (r) => r.abort());
        await shopOf(page); await pickOf(page, 'gacha-trait'); await draw(page, 1); await wait(2200);
        facts.goldFail = { fx: await sheet(page), results: await page.locator('[data-gacha-result], .bha-draw').count() };
      }),
      run('calm', { ...LAND, reducedMotion: 'reduce' }, but('brink'), async (page) => {
        await shopOf(page); await pickOf(page, 'gacha-trait'); await draw(page, 1); await wait(300);
        facts.calm = { fx: await sheet(page), results: await page.locator('[data-gacha-result], .bha-draw').count() };
      }),
    ]);
    await Promise.all([
      run('odds', LAND, but('quickhand', 'vital', 'endless', 'brink', 'opener'), async (page, shot) => {
        await shopOf(page); await pickOf(page, 'gacha-trait'); await page.locator('[data-act="gacha-odds"]').click(); await wait(500);
        facts.odds = await page.locator('.bha-gachaodds').innerText(); await shot('5-odds');
      }),
      run('ten', { ...LAND, reducedMotion: 'reduce' }, ['sharpen', 'biggame'], async (page, shot) => { // 10개 결과 창
        await shopOf(page); await pickOf(page, 'gacha-trait'); await draw(page, 10); await page.locator('[data-gacha-result]').waitFor({ timeout: 6000 }); await wait(400); await shot('9-result-10');
      }),
      run('sell', LAND, but('quickhand', 'shell'), async (page, shot) => {
        await page.locator('.bha-market [data-spot="shop"]').first().click(); await wait(1200);
        await page.locator('.bha-shop [role="tab"]').filter({ hasText: '판매' }).last().click(); await wait(600);
        await page.locator('.bha-shop button').filter({ hasText: /^특성/ }).first().click(); await wait(500); await shot('6-sell');
      }),
      run('status', LAND, ALL, async (page, shot) => {
        await page.locator('.bha-room__status').first().click({ timeout: 4000 }); await wait(900);
        await page.locator('[data-ability-slots]').first().scrollIntoViewIfNeeded(); await wait(300); await shot('7-status');
        await page.locator('[data-act="detach-in"]').first().click(); await wait(500); await shot('8-equip');
      }, false),
    ]);
  } finally { await browser.close(); srv.stop(); }
  if (!only) fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify({ facts, errors }, null, 1));
  console.log(JSON.stringify({ facts, errors }, null, 1));
})();
