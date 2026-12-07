// C.685 proof (GDD 5-3·8-1·8-6·9-2 v6.413 — 영옥 상점 [스킨][꾸밈][소모품] · 노력치 전체 초기화권 · 특성 초기화권 · 대장장이 소모품 제작): 1배 PC 844×390.
// 01 영옥 상점 스킨 · 02 꾸밈 · 03 소모품 · 04 특성 초기화권 구매 상세 · 05 가방 특성 초기화권 사용 창 · 06 가방 노력치 전체 초기화권 사용 창 · 07 대장장이 소모품 제작 · 08 대장장이 특성 초기화권 상세
// 실행: node scripts/c685-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c685'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const MON = new Date('2026-12-07T12:00:00+09:00');

async function seed(page, url) {
  await page.clock.install({ time: MON });
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async () => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const tp = await import('/src/engine/evolution/traitPool.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave('hollow', now);
    s.name = '시험';
    s.gender = 'male';
    s.help.tutorialSeen = true;
    tm.setForm(s, 't4:blood:physical', now);
    s.shared.tradeCoins = 99999;
    s.shared.jade = 40;
    s.shared.unlocks = { ...(s.shared.unlocks ?? {}), smith: now };
    s.shared.items['ev-reset-all'] = 1;
    s.shared.items['trait-reset'] = 2;
    s.shared.items['mat-mask-whole'] = 5;
    s.shared.items['mat-gem-shiny'] = 8;
    s.evolution.ev = { ...s.evolution.ev, hp: 120, atk: 300, def: 80 };
    // 이번 생 4단계 특성: 지금 진화체 칸 풀의 첫 특성을 받았다고 기록
    const cell = tp.traitPoolCellOf(s.evolution.formId);
    const t = `${tp.T4_PREFIX}${cell.traits[0]}`;
    const l = s.evolution.abilities;
    const keep = Object.fromEntries(Object.entries(l.owned).filter(([k]) => !k.startsWith(tp.T4_PREFIX)));
    l.owned = { ...keep, [t]: 1 };
    l.equipped = Object.keys(l.owned);
    s.runLog.tiers.evolutions.push({ fromTier: 3, toTier: 4, fromFormId: null, toFormId: s.evolution.formId, formId: s.evolution.formId, at: now - 1000, abilityGain: { kind: 'new', id: t } });
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  });
  await page.goto(`${url}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], facts: {} };
  const page = await browser.newPage(PC);
  page.on('pageerror', (e) => proof.errors.push(e.message));
  const lcd = page.locator('.bha-lcd');
  const shot = async (name) => { await wait(450); await page.mouse.move(842, 388); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  const dlg = () => page.evaluate(() => (document.querySelector('.bha-itemdialog') ?? document.querySelector('.bha-evitem'))?.innerText ?? null);
  const cards = () => page.evaluate(() => [...document.querySelectorAll('.bha-itemcard')].map((c) => c.innerText.replace(/\s+/g, ' ').trim()));
  const home = async () => { await page.goto(`${srv.url}?test=1`); await wait(1200); await page.getByRole('button', { name: '이어하기' }).first().click().catch(() => {}); await wait(2200); };
  const market = async () => { await page.locator('.bha-prop--outside').first().click(); await wait(900); await page.locator('.bha-worldmap [data-place="market"]').first().click(); await wait(2000); };
  const tab = async (name) => { await page.locator('[role="tab"]', { hasText: name }).first().click(); await wait(600); };
  const step = async (label, fn) => { try { await fn(); } catch (e) { proof.errors.push(`${label}: ${String(e.message).split('\n')[0]}`); } };
  try {
    await seed(page, srv.url);
    await step('jadeShop', async () => {
      await market();
      await page.locator('.bha-market [data-spot="skinShop"]').first().click(); await wait(1200);
      proof.facts.title = await page.evaluate(() => document.querySelector('.bha-shop .bha-lcdhead, .bha-shop h1, .bha-shop h2')?.textContent ?? null);
      proof.facts.tabs = await page.evaluate(() => [...document.querySelectorAll('.bha-shop [role="tab"]')].map((t) => t.textContent.trim()));
      await tab('스킨'); proof.facts.skin = await cards(); await shot('01-jade-skin');
      await tab('꾸밈'); proof.facts.deco = await cards(); await shot('02-jade-deco');
      await tab('소모품'); proof.facts.items = await cards(); await shot('03-jade-items');
      await lcd.locator('.bha-itemcard[data-item="jade:trait-reset"]').first().click(); await wait(600);
      proof.facts.traitDetail = await dlg(); await shot('04-jade-trait-reset-detail');
      await page.keyboard.press('Escape'); await wait(300);
    });
    await step('bag', async () => {
      await home();
      await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 }); await wait(700);
      await page.locator('.bha-chest-page [role="tab"]', { hasText: '기타' }).first().click(); await wait(600);
      await page.locator('.bha-itemcard[data-item="trait-reset"]').first().click(); await wait(600);
      await page.locator('.bha-itemdialog button', { hasText: '사용' }).first().click(); await wait(600);
      proof.facts.traitUse = await dlg(); await shot('05-bag-trait-reset-use');
      await page.keyboard.press('Escape'); await wait(300);
      await page.locator('.bha-itemcard[data-item="ev-reset-all"]').first().click(); await wait(600);
      await page.locator('.bha-itemdialog button', { hasText: '사용' }).first().click(); await wait(600);
      proof.facts.allUse = await dlg(); await shot('06-bag-ev-reset-all-use');
      await page.keyboard.press('Escape'); await wait(300);
    });
    await step('smith', async () => {
      await home();
      await market();
      await page.locator('.bha-market [data-spot="smith"]').first().click(); await wait(1200);
      await tab('소모품 제작'); proof.facts.smith = await cards(); await shot('07-smith-items');
      await lcd.locator('.bha-itemcard[data-item="trait-reset"]').first().click(); await wait(600);
      proof.facts.smithTrait = await dlg(); await shot('08-smith-trait-reset');
    });
  } finally {
    await browser.close(); srv.close?.();
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 1));
    process.exit(0);
  }
})();
