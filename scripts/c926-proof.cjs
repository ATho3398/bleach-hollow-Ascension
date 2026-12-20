// C.926 음식 도트 17장·소모품 상점·가라퐁·월드맵 그림 연결 캡처 (1배): 가로 844×390 · 세로 384×796
// 방 식사칸(특식·일반·보급) · 가방 먹이 · 시장(소모품 상점·가라퐁·월드맵 나가기). 실행: node scripts/c926-proof.cjs → docs/captures/c926/
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c926');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const VPS = [['land', { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 }], ['port', { viewport: { width: 384, height: 796 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }]];

async function seed(page, url) {
  await page.goto(url);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async () => {
    const G = await import('/src/game.ts');
    const K = await import('/src/tutorialSkip.ts');
    const slots = await import('/src/saveSlots.ts');
    const cs = await import('/src/cloudSave.ts');
    const now = Date.now();
    const s = G.newSaveData('hollow', now);
    s.name = '시험'; s.gender = 'male';
    K.skipTutorial(s, now, 7);
    for (const k of Object.keys(s.help.guides || {})) s.help.guides[k] = 'done';
    for (const f of Object.keys(s.shared.food)) s.shared.food[f] = 3;
    s.shared.food.tutorial = 0;
    localStorage.setItem(cs.CLOUD_GATE_KEY, JSON.stringify({ at: now }));
    localStorage.setItem(slots.TUTORIAL_DONE_KEY, '1');
    slots.writeSlotSave(localStorage, s, 1); slots.touchSlot(localStorage, 1, now);
  });
}
const closeAll = async (page) => { for (let i = 0; i < 4; i++) await page.locator('.bha-confirm .bha-btn, .bha-tut__card .bha-btn--primary').filter({ hasText: /나중에|닫기|확인|아니오|시작/ }).first().click({ timeout: 300 }).catch(() => {}); };

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const facts = {}; const errors = [];
  try {
    for (const [ori, opt] of VPS) {
      const ctx = await browser.newContext(opt);
      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(`${ori}: ${e.message}`));
      const shot = async (n) => { await wait(500); await page.screenshot({ path: path.join(OUT, `${ori}-${n}.png`) }); };
      const step = async (label, fn) => { try { await fn(); } catch (e) { errors.push(`${ori} ${label}: ${String(e.message).split('\n')[0]}`); } };
      await seed(page, srv.url);
      await page.goto(srv.url); await wait(1500);
      await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(3500);
      await closeAll(page);
      await step('feed', async () => {
        await page.locator('[data-care="feed"], .bha-homedock__carebtn--feed').first().click({ timeout: 3000 }); await wait(500);
        const kinds = ori === 'land' ? ['special', 'normal', 'cheap'] : ['special', 'normal'];
        for (const k of kinds) {
          for (let i = 0; i < 3 && (await page.locator('.bha-homedock__foodkind').getAttribute('data-food-kind')) !== k; i++) { await page.locator('.bha-homedock__foodkind').click(); await wait(250); }
          facts[`${ori}-${k}`] = await page.evaluate(() => [...document.querySelectorAll('.bha-homedock__foodart')].map((i) => `${i.getAttribute('src').split('/').pop()} ${i.naturalWidth}→${Math.round(i.getBoundingClientRect().width)}x${Math.round(i.getBoundingClientRect().height)}`));
          await shot(`food-${k}`);
        }
        await page.locator('.bha-homedock__carebtn--feed').first().click({ timeout: 2000 }).catch(() => {}); await wait(300);
      });
      await step('bag', async () => {
        await page.locator('.bha-room__scene .bha-prop[data-prop="chest"]').first().click({ timeout: 3000 }); await wait(800);
        await page.locator('[data-tab="food"]').first().click({ timeout: 2000 }).catch(() => {}); await wait(400);
        facts[`${ori}-bag`] = await page.evaluate(() => [...document.querySelectorAll('.bha-itemart--food')].slice(0, 20).map((i) => `${(i.getAttribute('src') || '').split('/').pop()} ${Math.round(i.getBoundingClientRect().width)}x${Math.round(i.getBoundingClientRect().height)}`));
        await shot('bag-food');
        await page.keyboard.press('Escape'); await wait(300);
        await page.getByRole('button', { name: /닫기|뒤로/ }).first().click({ timeout: 800 }).catch(() => {}); await wait(400);
      });
      await step('market', async () => {
        await page.locator('.bha-prop--outside').first().click({ timeout: 3000 }); await wait(900);
        await page.locator('.bha-worldmap [data-place="market"]').first().click({ timeout: 3000 }); await wait(2200);
        await closeAll(page);
        facts[`${ori}-market`] = await page.evaluate(() => [...document.querySelectorAll('.bha-market .bha-prop img, .bha-market img')].map((i) => (i.getAttribute('src') || '').split('/').pop()).filter((s) => /prop-(shop|traitShop|worldmap|gearShop)/.test(s)));
        await shot('market');
      });
      await ctx.close();
    }
  } finally {
    await browser.close(); srv.stop();
  }
  console.log(JSON.stringify({ facts, errors }, null, 1));
})();
