// C.923 튜토리얼 카드 가로 꽉 참 + 네루 얼굴 2배 캡처 (1배): 가로 844×390 · 세로 터치 384×796
// 새 세이브 첫 진입 → ① 네루 환영 인사 ② 홈 안내 1장(방·상태) ③ 홈 안내 돌보기 카드
// 실행: node scripts/c923-proof.cjs  → docs/captures/c923/
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c923');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const VPS = [['land', { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 }], ['port', { viewport: { width: 384, height: 796 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }]];

async function seed(page, url) {
  await page.goto(url);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async () => {
    const G = await import('/src/game.ts');
    const slots = await import('/src/saveSlots.ts');
    const cs = await import('/src/cloudSave.ts');
    const now = Date.now();
    const s = G.newSaveData('hollow', now); // 새 세이브 = 홈 안내 차례 (환영 인사가 맨 앞)
    s.name = '시험'; s.gender = 'male';
    localStorage.setItem(cs.CLOUD_GATE_KEY, JSON.stringify({ at: now }));
    slots.writeSlotSave(localStorage, s, 1); slots.touchSlot(localStorage, 1, now);
  });
}
const card = (page) => page.evaluate(() => { const c = document.querySelector('[data-tutorial="home-intro"]'); return c ? c.innerText.replace(/\s+/g, ' ').slice(0, 200) : null; });
// 카드·얼굴·구멍(대상)·아래 버튼 줄 자리 — 겹침 확인
const geo = (page) => page.evaluate(() => {
  const r = (q) => { const n = document.querySelector(q); if (!n) return null; const b = n.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
  return { card: r('.bha-tut__card'), face: r('.bha-tut__faceimg'), hole: document.querySelector('.bha-tut__hole.is-none') ? null : r('.bha-tut__hole'), dock: r('.bha-homedock'), host: r('.bha-tut') };
});
const next = (page) => page.locator('[data-tutorial="home-intro"] .bha-btn').filter({ hasText: /^다음$/ }).first().click({ timeout: 3000 });

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const facts = {}; const errors = [];
  try {
    for (const [ori, opt] of VPS) {
      const ctx = await browser.newContext(opt);
      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(`${ori}: ${e.message}`));
      await seed(page, srv.url);
      await page.goto(srv.url); await wait(1500);
      await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(5000);
      for (let i = 0; i < 4; i++) {
        facts[`${ori}-${i + 1}`] = { text: await card(page), geo: await geo(page) };
        await page.screenshot({ path: path.join(OUT, `${ori}-${i + 1}-${['welcome', 'home-intro', 'home-care', 'home-target'][i]}.png`) });
        await next(page).catch((e) => errors.push(`${ori} next ${i}: ${e.message}`)); await wait(900);
      }
      await ctx.close();
    }
  } finally {
    await browser.close(); srv.stop();
  }
  console.log(JSON.stringify({ facts, errors }, null, 1));
})();
