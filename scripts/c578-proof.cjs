// C.578 proof (GDD 8-1 v6.266 노력치 초기화권·노력치 책): 1배 844×390 캡처.
//  가방 기타 칸(초기화권 −1·−10 · 책) → 초기화권 상세 → 사용 창(능력치 고르기 · 게이지 / 숫자 입력 · 미리보기) → 사용 결과 → 책 사용 창 → 상점 기타 탭
// 실행: node scripts/c578-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c578'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const DONE = ['first-run', 'first-run-room', 'birth', 'recover', 'home-intro', 'recover-cure', 'tile-intro', 'tile-plan', 'tile-draw', 'unlock-gear', 'unlock-battle-item', 'unlock-instinct', 'unlock-rank', 'unlock-accessory', 'unlock-pet', 'unlock-sortie'];

async function boot(page, url) {
  await page.goto(url); await page.waitForTimeout(600);
  await page.evaluate(async (done) => {
    localStorage.clear();
    const g = await import('/src/game.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const s = g.newSaveData('hollow', Date.now());
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true; s.lastSeenAt = Date.now();
    for (const id of [...done, ...tut.GUIDE_IDS]) s.help.guides[id] = 'done';
    s.evolution.tierIndex = 2; s.evolution.formHistory = ['t2:base', 't3:water']; s.evolution.formId = 't3:water';
    s.evolution.ev.atk = 40; s.evolution.ev.hp = 30; s.evolution.ev.def = 12;
    s.shared.items['ev-reset-1'] = 12; s.shared.items['ev-reset-10'] = 3; s.shared.items['ev-book-def'] = 4; s.shared.items['ev-book-spr'] = 1;
    s.shared.tradeCoins = 2000;
    g.writeSave(localStorage, s);
  }, DONE);
  await page.goto(url); await page.waitForTimeout(1200);
  await page.getByRole('button', { name: /이어하기/ }).first().click({ timeout: 5000 }); await page.waitForTimeout(1800);
  for (let i = 0; i < 4 && (await page.locator('.bha-tut').count()); i++) { await page.locator('.bha-lcd').first().click().catch(() => {}); await page.waitForTimeout(300); }
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const C = proof.checks;
  try {
    const page = await browser.newPage(PC);
    page.on('pageerror', (e) => proof.errors.push(e.message.slice(0, 200)));
    const shot = async (name, wait = 350) => { await page.waitForTimeout(wait); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
    const openEtc = async () => {
      await page.locator('.bha-prop--chest').first().click({ timeout: 5000 }); await page.waitForTimeout(800);
      await page.locator('.bha-chest-page .bha-lcdpage__aside [role="tab"][data-tab="material"]').click({ timeout: 5000 }); await page.waitForTimeout(600);
    };
    const preview = () => page.locator('[data-ev-preview]').innerText();

    await boot(page, srv.url);
    await openEtc();
    C.cards = await page.evaluate(() => [...document.querySelectorAll('[data-materials] .bha-itemcard')].map((c) => c.textContent.replace(/\s+/g, ' ').trim()));
    await shot('01-bag-etc');

    // 초기화권 (−10) 상세 → 사용 창
    await page.locator('[data-materials] .bha-itemcard[data-item="ev-reset-10"]').click(); await page.waitForTimeout(400);
    await shot('02-reset10-detail');
    await page.locator('[data-item-dialog="ev-reset-10"] [data-act="use"]').click(); await page.waitForTimeout(400);
    C.firstStat = await page.locator('.bha-evitem [role="tab"][aria-selected="true"]').first().innerText();
    await page.locator('.bha-evitem [role="tab"]', { hasText: '힘' }).first().click(); await page.waitForTimeout(250);
    C.gaugeMax = await page.locator('.bha-evitem .bha-slider__input').getAttribute('max');
    await page.locator('.bha-evitem .bha-slider__input').fill('3'); await page.waitForTimeout(200);
    C.gaugePreview = await preview();
    await shot('03-reset10-gauge-atk');
    // 숫자 입력
    await page.locator('.bha-evitem [role="tab"]', { hasText: '숫자 입력' }).click(); await page.waitForTimeout(250);
    await page.locator('[data-ev-number]').fill('2'); await page.waitForTimeout(200);
    C.numberPreview = await preview();
    await shot('04-reset10-number-atk');
    await page.locator('.bha-evitem [data-act="ev-use"]').click(); await page.waitForTimeout(500);
    await shot('05-reset10-used', 150);
    C.afterUse = await page.evaluate(() => [...document.querySelectorAll('[data-materials] .bha-itemcard')].map((c) => c.textContent.replace(/\s+/g, ' ').trim()));

    // 노력치 책 (방어 — 강피의 서)
    await page.waitForTimeout(2200);
    await page.locator('[data-materials] .bha-itemcard[data-item="ev-book-def"]').click(); await page.waitForTimeout(400);
    await page.locator('[data-item-dialog="ev-book-def"] [data-act="use"]').click(); await page.waitForTimeout(400);
    await page.locator('.bha-evitem [role="tab"]', { hasText: '게이지' }).click(); await page.waitForTimeout(250);
    await page.locator('.bha-evitem .bha-slider__input').fill('4'); await page.waitForTimeout(200);
    C.bookPreview = await preview();
    await shot('06-book-def-gauge');
    await page.locator('.bha-evitem [data-act="ev-use"]').click(); await page.waitForTimeout(500);
    C.save = await page.evaluate(() => {
      for (let i = 0; i < localStorage.length; i++) {
        const raw = localStorage.getItem(localStorage.key(i));
        if (raw && raw.includes('"evItems"')) { const m = raw.match(/"evItems":(\[[^\]]*\])/); return m ? m[1] : null; }
      }
      return null;
    });
  } catch (e) {
    proof.errors.push(String((e && e.stack) || e).slice(0, 600));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
    console.log(JSON.stringify(proof, null, 2));
  }
})();
