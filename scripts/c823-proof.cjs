// C.823 캡처·측정 (1배 844×390, ?test=1) — 인자: 저장 폴더 · 접두(00-before- / 01-after-). 서버 = C276_URL 이 있으면 그것(옛 코드 비교용)
// ① 소모품 0개: 장비 탭 소모품 칸 누름(고르기 창) · 상점 [판매] 분류 칩  ③ 전설 장비 창에서 공통 효과 줄 누름 → 프레임마다 창 불투명도(깜빡임)  ④ 대장장이 전설 제작 창 · 전설 [변환] 확인 창
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = process.argv[2]; const PRE = process.argv[3] || '';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  const facts = {};
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = async (n) => { await wait(350); await page.screenshot({ path: path.join(OUT, `${PRE}${n}.png`) }); };
  const seed = async (opt) => {
    await page.goto(`${srv.url}?test=1`);
    await page.evaluate(() => localStorage.clear());
    await page.evaluate(async (opt) => {
      const tm = await import('/src/engine/testMode.ts'); const slots = await import('/src/saveSlots.ts'); const gear = await import('/src/engine/gear.ts');
      const store = tm.testStorage(localStorage); const now = Date.now();
      const s = tm.newTestSave('hollow', now); s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
      if (opt.empty) { s.shared.items = {}; s.shared.battleItem = null; for (const k of Object.keys(s.shared.food)) s.shared.food[k] = 0; s.shared.food.basic = 3; }
      if (opt.legend) gear.grantGear(s.shared.gear, gear.rollGear({ grade: 'legendary', legend: 'lg-ouken', star: 3 }, () => 0.4), now);
      if (opt.mats) { s.shared.items['mat-cloth'] = 2; }
      slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
    }, opt);
    await page.goto(`${srv.url}?test=1`); await wait(1500);
    await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
    for (let i = 0; i < 4; i++) await page.locator('.bha-confirm .bha-btn').filter({ hasText: /^(나중에|닫기|확인)$/ }).first().click({ timeout: 300 }).catch(() => {});
  };
  const toMarket = async () => {
    await page.locator('.bha-prop--outside').first().click(); await wait(900);
    await page.locator('.bha-worldmap [data-place="market"]').first().click(); await wait(1500);
  };
  try {
    // ① 소모품 0개 — 장비 탭 소모품 칸
    await seed({ empty: true });
    await page.locator('.bha-room__scene .bha-prop[data-prop="chest"]').first().click({ timeout: 3000 }); await wait(800);
    await page.locator('[data-tab="gear"]').first().click(); await wait(400);
    await page.locator('.bha-eqslot--battle').first().click(); await wait(150);
    facts.battlePick = await page.evaluate(() => ({ dialog: !!document.querySelector('.bha-shoppick, [role="dialog"]'), toast: document.querySelector('.bha-toast')?.textContent?.trim() ?? null }));
    await shot('1a-battleslot-empty');
    // ① 상점 [판매] 분류 칩
    await seed({ empty: true });
    await toMarket();
    await page.locator('.bha-market [data-spot="shop"]').first().click(); await wait(1200);
    await page.locator('.bha-shop [role="tab"]').filter({ hasText: '판매' }).last().click(); await wait(500);
    facts.sellChips = await page.evaluate(() => [...document.querySelectorAll('.bha-itemtabs--sub [role="tab"], .bha-shop__sellhead [role="tab"]')].map((n) => n.textContent.trim()).join(' | '));
    await shot('1b-sell-chips');
    // ③ 전설 장비 창 — 공통 효과 줄 누름 → 프레임마다 불투명도
    await seed({ legend: true });
    await page.locator('.bha-room__scene .bha-prop[data-prop="chest"]').first().click({ timeout: 3000 }); await wait(800);
    await page.locator('[data-tab="gear"]').first().click(); await wait(400);
    await page.locator('.bha-itemgrid--equip .bha-itemcard').first().click(); await wait(800);
    await shot('3a-legend-open');
    facts.flicker = await page.evaluate(async () => {
      const frames = [];
      let stop = false;
      const tick = () => {
        const lay = document.querySelector('.bha-itemdialog');
        const mod = lay?.querySelector('.bha-modal');
        frames.push(lay ? Math.min(+getComputedStyle(lay).opacity, +getComputedStyle(mod).opacity) : 0);
        if (!stop) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      await new Promise((r) => setTimeout(r, 80));
      document.querySelector('[data-legend-line="1"]')?.click();
      await new Promise((r) => setTimeout(r, 500));
      stop = true;
      const under = frames.filter((v) => v < 0.999).length;
      return { frames: frames.length, framesBelowFull: under, minOpacity: Math.round(Math.min(...frames) * 1000) / 1000 };
    });
    await shot('3b-legend-line2');
    // ④ 전설 [변환] 확인 창 (재료)
    await page.locator('[data-opt-act="convert"]').first().click(); await wait(600);
    await shot('4b-legend-convert');
    // ④ 대장장이 전설 제작 창
    await seed({ mats: true });
    await toMarket();
    await page.locator('.bha-market [data-spot="smith"]').first().click(); await wait(1200);
    await page.locator('.bha-itemcard').first().click(); await wait(700);
    facts.smithDesc = await page.evaluate(() => document.querySelector('.bha-itemmodal')?.innerText.replace(/\n+/g, ' | ').slice(0, 300));
    await shot('4a-smith-legend');
  } catch (e) { errors.push(String(e && e.stack || e)); }
  finally { await browser.close(); srv.stop(); }
  console.log(JSON.stringify(facts, null, 1));
  if (errors.length) console.log(errors.join('\n'));
  process.exit(0);
})();
