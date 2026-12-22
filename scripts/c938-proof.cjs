// C.938 상점 이름 · 뽑기 6가지(타일·특성·각인석 × 1회·10회) 가라퐁 연출 · 테스트 패널 골드·영옥 설정 확인 (1배 844×390)
// 실행: node scripts/c938-proof.cjs (ONLY=test 면 테스트 패널만) → docs/captures/c938/
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c938');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function enter(browser, url, fid, test) {
  const page = await (await browser.newContext({ deviceScaleFactor: 1, viewport: { width: 844, height: 390 } })).newPage();
  await page.goto(url);
  await page.evaluate(async ([fid, test]) => {
    const G = await import('/src/game.ts');
    const slots = await import('/src/saveSlots.ts');
    const U = await import('/src/engine/unlocks.ts');
    const cs = await import('/src/cloudSave.ts');
    const T = await import('/src/engine/tutorial.ts');
    const TM = await import('/src/engine/testMode.ts');
    const now = Date.now();
    const make = () => {
      const s = G.newSaveData(fid, now);
      s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
      for (const id of U.FEATURE_IDS) s.shared.unlocks[id] ??= now;
      for (const g of T.GUIDE_IDS) s.help.guides[g] = 'done';
      G.grantStarterTiles(s);
      s.shared.tradeCoins = 2345678;
      return s;
    };
    localStorage.clear();
    localStorage.setItem(cs.CLOUD_GATE_KEY, JSON.stringify({ at: now }));
    slots.writeSlotSave(localStorage, make(), 1); slots.touchSlot(localStorage, 1, now);
    if (test) {
      const st = TM.testStorage(localStorage);
      const t = TM.newTestSave(fid, now); t.name = '시험'; t.gender = 'male'; t.help.tutorialSeen = true;
      for (const g of T.GUIDE_IDS) t.help.guides[g] = 'done';
      slots.writeSlotSave(st, t, TM.TEST_SLOT); slots.touchSlot(st, TM.TEST_SLOT, now);
      TM.setTestFlag(localStorage, true);
    }
  }, [fid, test]);
  await page.goto(url);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 15000 }); await wait(2500);
  for (let i = 0; i < 4; i++) await page.locator('.bha-confirm .bha-btn, .bha-overlay .bha-btn').filter({ hasText: /^(나중에|닫기|확인|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
  return page;
}
const toMarket = async (page) => {
  await page.locator('.bha-prop--outside').first().click({ timeout: 4000 }); await wait(900);
  await page.locator('.bha-worldmap [data-place="market"]').first().click({ timeout: 4000 }); await wait(1800);
};
/** 테스트 칸이 아닌 저장 내용 전부 (바뀌면 안 된다) */
const realSaves = (page) => page.evaluate(() => JSON.stringify(Object.keys(localStorage).filter((k) => !k.startsWith('bha-save-test') && /save|slot/.test(k)).sort().map((k) => [k, localStorage[k]])));
const money = (page) => page.locator('.bha-corner').textContent();

module.exports = { enter, toMarket };
if (require.main === module) (async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const facts = {}; const errors = [];
  const run = async (key, fid, test, fn) => { if (process.env.ONLY && !key.startsWith(process.env.ONLY)) return; try { const page = await enter(browser, srv.url, fid, test); page.on('pageerror', (e) => errors.push(`${key}: ${e.message}`)); await fn(page, (n) => page.screenshot({ path: path.join(OUT, `${n}.png`) })); } catch (e) { errors.push(`${key}: ${String(e.message).split('\n').slice(0, 3).join(' ')}`); } };
  const names = (fid, tag) => run(`names-${fid}`, fid, false, async (page, shot) => {
    await toMarket(page); await shot(`market-${tag}`);
    const f = (facts[`names-${fid}`] = {});
    f.tags = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.bha-market [data-spot]')].map((e) => [e.dataset.spot, e.querySelector('.bha-prop__tag')?.textContent])));
    await page.locator('[data-spot="skinShop"]').click({ timeout: 3000 }); await wait(900);
    f.skinShop = await page.evaluate(() => ({ head: document.querySelector('.bha-lcdhead, header')?.textContent, tabs: [...document.querySelectorAll('.bha-shop [role="tab"], .bha-shop .bha-cattab')].map((e) => e.textContent) }));
    if (fid === 'hollow') await shot('jade-shop');
    await page.keyboard.press('Escape'); await wait(900);
    await page.locator('[data-spot="traitShop"]').click({ timeout: 3000 }); await wait(900);
    f.traitShop = await page.evaluate(() => ({ shop: document.querySelector('.bha-gacha__shop')?.textContent, banners: [...document.querySelectorAll('[data-gacha]')].map((e) => e.textContent) }));
    if (fid === 'hollow') await shot('gacha-shop');
  });
  try {
    await Promise.all([
      names('hollow', 'hollow'), names('shinigami', 'shinigami'),
      ...['tile-draw', 'gacha-trait', 'gacha-engrave'].flatMap((id) => [1, 10].map((n) => run(`${id}-${n}`, 'hollow', false, async (page) => {
        await toMarket(page); await page.locator('[data-spot="traitShop"]').click({ timeout: 4000 }); await wait(900);
        await page.locator(`[data-gacha="${id}"]`).click(); await wait(300);
        // 특성은 남은 수가 10보다 적으면 버튼이 '남은 n회' 로 바뀐다 → 두 번째 버튼
        const b = page.locator(`.bha-gacha__acts [data-act^="draw-"]`).nth(n === 1 ? 0 : 1);
        const label = await b.textContent(); await b.click(); await wait(200);
        await page.locator('.bha-confirm .bha-btn').filter({ hasText: /^뽑기$/ }).click();
        await page.locator('.bha-gachafx__box').waitFor({ timeout: 4000 }); const t0 = Date.now();
        await page.locator('[data-gacha-result], .bha-draw').first().waitFor({ timeout: 9000 });
        facts[`${id}-${n}`] = { label, fxMs: Date.now() - t0 };
      }))),
      run('test', 'hollow', true, async (page, shot) => {
        const f = (facts.test = {}); const real = await realSaves(page); f.realKeys = JSON.parse(real).length;
        await page.getByRole('button', { name: '더보기' }).first().click({ timeout: 4000 }); await wait(500);
        await page.locator('button').filter({ hasText: /^테스트$/ }).first().click({ timeout: 4000 }); await wait(700);
        await page.locator('.bha-viewtitle__btn').first().click({ timeout: 4000 }); await wait(400);
        await page.locator('.bha-viewtitle__item').filter({ hasText: '아이템 생성' }).click({ timeout: 4000 }); await wait(600);
        const gold = page.locator('.bha-test__input[aria-label="골드"]'), jade = page.locator('.bha-test__input[aria-label="영옥"]'), ok = page.locator('[data-act="test-wallet"]');
        const why = page.locator('.bha-panel:has([data-act="test-wallet"]) .bha-test__note');
        f.why = {};
        for (const v of ['-5', '1.5', 'abc', '', '9999999999']) { await gold.fill(v); await ok.click(); await wait(80); f.why[v] = await why.textContent(); }
        await gold.fill('-5'); await ok.click(); await shot('test-panel-error');
        await gold.fill('999999999'); await jade.fill('999999999'); await ok.click(); await wait(300); await shot('test-panel');
        await page.keyboard.press('Escape'); await wait(1200); f.room = await money(page);
        await toMarket(page); await page.locator('[data-spot="traitShop"]').click({ timeout: 4000 }); await wait(900);
        f.gacha = await money(page); await shot('gacha-max');
        await page.keyboard.press('Escape'); await wait(900); await page.locator('[data-spot="skinShop"]').click({ timeout: 4000 }); await wait(900);
        f.jadeShop = await money(page); await shot('jade-max');
        f.realUntouched = (await realSaves(page)) === real;
        await page.reload(); await page.getByRole('button', { name: '이어하기' }).click({ timeout: 15000 }); await wait(2500); f.afterReload = await money(page);
      }),
    ]);
  } finally { await browser.close(); srv.stop(); }
  console.log(JSON.stringify({ facts, errors }, null, 1));
})();
