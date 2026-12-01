// C.591 proof (GDD 5-3 v6.293 상점 먹이 = 눅눅한 건빵만): 1배 844×390 캡처 — 소모품 상점 음식 탭.
//  가방 기타 칸(초기화권 −1·−10 · 책) → 초기화권 상세 → 사용 창(능력치 고르기 · 게이지 / 숫자 입력 · 미리보기) → 사용 결과 → 책 사용 창 → 상점 기타 탭
// 실행: node scripts/c591-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c591'));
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
  try {
    const page = await browser.newPage(PC);
    page.on('pageerror', (e) => proof.errors.push(e.message.slice(0, 200)));
    const shot = async (name) => { await page.waitForTimeout(400); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
    await boot(page, srv.url);
    await page.locator('.bha-prop--outside').first().click({ timeout: 5000 }); await page.waitForTimeout(900);
    await page.locator('.bha-worldmap [data-place="market"]').first().click({ timeout: 5000 }); await page.waitForTimeout(1000);
    await page.locator('[data-spot="shop"]').first().click({ timeout: 5000 }); await page.waitForTimeout(1000);
    const food = page.getByRole('tab', { name: /음식/ });
    if (await food.count()) { await food.first().click(); await page.waitForTimeout(600); }
    proof.checks.tabs = await page.evaluate(() => [...document.querySelectorAll('[role="tab"]')].map((b) => `${b.textContent.replace(/\s+/g, ' ').trim()}${b.getAttribute('aria-selected') === 'true' ? '*' : ''}`));
    proof.checks.cards = await page.evaluate(() => [...document.querySelectorAll('.bha-itemcard')].map((n) => n.textContent.replace(/\s+/g, ' ').trim()));
    await shot('01-shop-food-tab');
  } catch (e) {
    proof.errors.push(String((e && e.stack) || e).slice(0, 600));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
    console.log(JSON.stringify(proof, null, 2));
  }
})();
