// C.952 특성 중복·강화·노멀 전부 판매 화면 확인 (1배): 상세 확률, 10개 결과, 특성 칸, 강화 고르기·강화 창(전후), 판매 목록
// 실행: node scripts/c952-proof.cjs → docs/captures/c952/
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c952');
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
    s.evolution.abilities = { ...(s.evolution.abilities ?? {}), owned: {}, equipped: [], slots: 3, tier4Ever: false, detached: own.endless ? ['endless'] : [], ...(own.endless?.plus ? { detachPlus: { endless: own.endless.plus } } : {}) };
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
const BAG = { might: { n: 9, plus: 0 }, mind: { n: 4, plus: 1 }, life: { n: 3, plus: 0 }, quickhand: { n: 3, plus: 2 }, sharpen: { n: 2, plus: 0 }, vital: { n: 1, plus: 0 }, endless: { n: 2, plus: 1 }, brink: { n: 1, plus: 5 } };
const LAND = { viewport: { width: 844, height: 390 } };
(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const facts = {}; const errors = [];
  const only = process.argv[2]?.split(','); // 일부만: node scripts/c952-proof.cjs gold,status
  const run = async (key, opt, own, fn, market = true) => { if (only && !only.includes(key)) return; try { const page = await enter(browser, srv.url, key.endsWith('S') ? 'shinigami' : 'hollow', opt, own, market); page.on('pageerror', (e) => errors.push(`${key}: ${e.message}`)); await fn(page, (n) => page.screenshot({ path: path.join(OUT, `${n}.png`) })); await page.context().close(); } catch (e) { errors.push(`${key}: ${String(e.message).split('\n')[0]}`); } };
  /** 연출에 깔린 가라퐁 시트 이름 */
  const sheet = (page) => page.evaluate(() => [...document.querySelectorAll('.bha-gachafx__box [data-fx]')].map((e) => e.dataset.fx));
  const fxAt = async (page, id, n, ms, shot, name) => {
    await shopOf(page); await pickOf(page, id); await draw(page, n);
    await page.locator('.bha-gachafx__box').waitFor({ timeout: 5000 });
    await wait(ms); if (name) await shot(name); return sheet(page);
  };
  try {
    const status = async (page) => { await page.locator('.bha-room__status').first().click({ timeout: 4000 }); await wait(900); await page.locator('[data-ability-slots]').first().scrollIntoViewIfNeeded(); await wait(300); };
    await Promise.all([
      run('enhance', LAND, BAG, async (page, shot) => {
        await status(page); await shot('1-status');
        await page.locator('[data-act="detach-enhance"]').click(); await wait(400); await shot('2-enhance-list');
        await page.locator('[data-pick="endless"]').click(); await wait(400); await shot('3-enhance');
        await page.locator('[data-act="trait-enhance"]').click(); await wait(400); await shot('4-enhanced');
        facts.enhanced = await page.locator('.bha-itemdialog').innerText();
      }, false),
      run('sell', LAND, BAG, async (page, shot) => {
        await page.locator('.bha-market [data-spot="shop"]').first().click(); await wait(1200);
        await page.locator('.bha-shop [role="tab"]').filter({ hasText: '판매' }).last().click(); await wait(600);
        await page.locator('.bha-shop button').filter({ hasText: /^특성/ }).first().click(); await wait(500); await shot('5-sell');
        await page.locator('[data-act="sell-normal-traits"]').click(); await wait(400); await shot('6-sell-confirm');
        await page.locator('.bha-confirm .bha-btn').filter({ hasText: /^판매$/ }).click(); await wait(500); await shot('7-sold');
        facts.sold = await page.locator('[data-sell="trait"]').evaluateAll((l) => l.map((e) => e.innerText.replace(/\n/g, ' ')));
      }),
      run('odds', LAND, BAG, async (page, shot) => {
        await shopOf(page); await pickOf(page, 'gacha-trait'); await page.locator('[data-act="gacha-odds"]').click(); await wait(500); await shot('8-odds');
        facts.odds = (await page.locator('.bha-gachaodds').innerText()).slice(0, 200);
      }),
      run('ten', { ...LAND, reducedMotion: 'reduce' }, {}, async (page, shot) => { // 모두 노멀로 굴려도 마지막 1개는 레어
        await shopOf(page); await pickOf(page, 'gacha-trait'); await page.evaluate(() => { let i = 0; Math.random = () => (i++ * 0.137) % 0.59; }); await draw(page, 10); await page.locator('[data-gacha-result]').waitFor({ timeout: 6000 }); await wait(400); await shot('9-ten-sure');
        facts.ten = await page.locator('[data-gacha-result] .bha-rewards__name').allInnerTexts();
      }),
      run('fx', LAND, {}, async (page) => { await page.evaluate(() => { let i = 0; Math.random = () => (i++ * 0.137) % 0.59; }); facts.fx = await fxAt(page, 'gacha-trait', 10, 500); }),
      run('port', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, BAG, async (page, shot) => { await status(page); await page.locator('[data-act="detach-enhance"]').click(); await wait(400); await page.locator('[data-pick="quickhand"]').click(); await wait(400); await shot('10-port'); }, false),
    ]);
  } finally { await browser.close(); srv.stop(); }
  if (!only) fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify({ facts, errors }, null, 1));
  console.log(JSON.stringify({ facts, errors }, null, 1));
})();
