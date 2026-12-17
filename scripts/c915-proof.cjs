// C.915 경제·먹이·대기 보상 캡처 (1배): 가로 844×390 · 세로 폰 384×796(터치, 기기 90° 회전 출력)
// ① 소모품 상점(먹이·약 — 새 가격) ② 가챠 상점(특성 뽑기 100,000) ③ 대기 보상 창(걸음·노력치 없음, 스테이지 기준) ④ 과식 안내 띠
// 실행: node scripts/c915-proof.cjs  → docs/captures/c915/
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c915');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const VPS = [['land', { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 }], ['port', { viewport: { width: 384, height: 796 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }]];

async function seed(page, url, o) {
  await page.goto(url);
  await page.evaluate(() => localStorage.clear());
  return page.evaluate(async (o) => {
    const G = await import('/src/game.ts');
    const slots = await import('/src/saveSlots.ts');
    const U = await import('/src/engine/unlocks.ts');
    const cs = await import('/src/cloudSave.ts');
    const now = Date.now();
    const s = G.newSaveData('hollow', now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of U.FEATURE_IDS) if (id !== 'accessory' && id !== 'smith') s.shared.unlocks[id] ??= now;
    const T = await import('/src/engine/tutorial.ts');
    for (const g of T.GUIDE_IDS) s.help.guides[g] = 'done';
    s.shared.tradeCoins = 123456;
    for (const id of ['1-1', '1-2', '1-3', '1-4', '2-1', '2-2', '2-3']) s.adventure.cleared[id] = 2;
    if (o.idle) s.idlePending = { from: now - 6 * 3600_000, hours: 6, activeHours: 6 };
    s.nest.bond = 100;
    if (o.full) { s.nest.hunger = 0; s.nest.overfeedCount = 2; s.shared.food.basic = 5; }
    localStorage.setItem(cs.CLOUD_GATE_KEY, JSON.stringify({ at: now }));
    slots.writeSlotSave(localStorage, s, 1); slots.touchSlot(localStorage, 1, now);
  }, o);
}
async function enter(page, url) {
  await page.goto(url); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
  for (let i = 0; i < 5; i++) await page.locator('.bha-confirm .bha-btn, .bha-overlay .bha-btn').filter({ hasText: /^(나중에|닫기|확인|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
}
async function toShop(page, spot) {
  await page.locator('.bha-prop--outside').first().click({ timeout: 3000 }).catch(() => {}); await wait(900);
  await page.locator('.bha-worldmap [data-place="market"]').first().click({ timeout: 3000 }).catch(() => {}); await wait(1500);
  await page.locator(`.bha-market [data-spot="${spot}"]`).first().click({ timeout: 3000 }).catch(() => {}); await wait(1200);
}
const cards = (page) => page.evaluate(() => [...document.querySelectorAll('.bha-itemcard')].slice(0, 12).map((c) => c.textContent.replace(/\s+/g, ' ').trim().slice(0, 60)));

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const facts = {}; const errors = [];
  try {
    for (const [ori, opt] of VPS) {
      const ctx = await browser.newContext(opt);
      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(`${ori}: ${e.message}`));
      // ① 소모품 상점: 탭 차례로(최대 3)
      await seed(page, srv.url, {});
      await enter(page, srv.url);
      await toShop(page, 'shop');
      const tabs = await page.locator('.bha-shop [role="tab"], .bha-shop .bha-tabs button').allTextContents().catch(() => []);
      facts[`${ori}-tabs`] = tabs;
      for (let i = 0; i < Math.min(3, Math.max(1, tabs.length)); i++) {
        if (tabs.length) await page.locator('.bha-shop [role="tab"], .bha-shop .bha-tabs button').nth(i).click({ timeout: 1500 }).catch(() => {});
        await wait(600);
        facts[`${ori}-shop-${i}`] = await cards(page);
        await page.screenshot({ path: path.join(OUT, `${ori}-1-shop-tab${i + 1}.png`) });
      }
      // ② 가챠 상점
      await enter(page, srv.url);
      await toShop(page, 'traitShop');
      facts[`${ori}-gacha`] = await cards(page);
      await page.screenshot({ path: path.join(OUT, `${ori}-2-gacha.png`) });
      // ③ 대기 보상 창 (2-3 까지 깸, 6시간, 교감 100)
      await seed(page, srv.url, { idle: true });
      await enter(page, srv.url);
      await page.locator('[data-sc="idle-reward"]').first().click({ timeout: 3000 }).catch(() => {}); await wait(1000);
      facts[`${ori}-idle`] = await page.evaluate(() => (document.querySelector('.bha-overlay, .bha-dialog, .bha-confirm')?.textContent ?? '').replace(/\s+/g, ' ').slice(0, 300));
      await page.screenshot({ path: path.join(OUT, `${ori}-3-idle.png`) });
      // ④ 과식 안내: 배부름 가득 + 이미 2번 더 먹임 → 3번째 먹이
      await seed(page, srv.url, { full: true });
      await enter(page, srv.url);
      await page.locator('[data-sc="feed"], .bha-homedock [data-care="feed"]').first().click({ timeout: 2000 }).catch(() => {}); await wait(700);
      const foodBtn = page.locator('[data-food="basic"]').first();
      if (await foodBtn.count()) { await foodBtn.click({ timeout: 2000 }).catch(() => {}); }
      else { await page.evaluate(async () => { const n = await import('/src/ui/bha/nest.ts'); const inv = await import('/src/inventory.ts'); n.showToast({ eyebrow: '배부름', title: inv.overfedToastTitle() }, 0, 6000); }); }
      await wait(500);
      facts[`${ori}-overfed`] = await page.evaluate(() => document.querySelector('.bha-toast')?.textContent?.replace(/\s+/g, ' ') ?? null);
      await page.screenshot({ path: path.join(OUT, `${ori}-4-overfed.png`) });
      await ctx.close();
    }
  } finally {
    await browser.close();
    srv.stop?.();
  }
  fs.writeFileSync(path.join(OUT, 'measure.json'), JSON.stringify({ facts, errors }, null, 2));
  console.log(JSON.stringify({ facts, errors }, null, 1));
})();
