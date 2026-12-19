// C.925 튜토리얼 끝나면 [튜토리얼 건너뛰기]가 사라진다 (1배): 가로 844×390 · 세로 384×796
// 세이브 = 튜토리얼 마지막 안내('다음 할 일', first-run-room)만 남은 판 + 이 기기 '한 번 마침' 기록 → 방: 버튼 있음 → 마지막 카드 닫기 → 버튼 없음
// 실행: node scripts/c925-proof.cjs → docs/captures/c925/
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c925');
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
    s.help.guides['first-run-room'] = 'pending'; // 마지막 안내만 남김
    localStorage.setItem(cs.CLOUD_GATE_KEY, JSON.stringify({ at: now }));
    localStorage.setItem(slots.TUTORIAL_DONE_KEY, '1'); // 이 기기에서 한 번 마침 → 버튼이 뜨는 조건
    slots.writeSlotSave(localStorage, s, 1); slots.touchSlot(localStorage, 1, now);
  });
}
const skipShown = (page) => page.evaluate(() => { const b = document.querySelector('.bha-tutskip'); return !!b && !b.hidden; });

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
      await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(4000);
      facts[`${ori}-before`] = { skip: await skipShown(page), card: await page.evaluate(() => document.querySelector('.bha-tut__card')?.innerText.replace(/\s+/g, ' ').slice(0, 80) ?? null) };
      await page.locator('.bha-tut__card .bha-btn--primary').last().click({ timeout: 5000 }).catch((e) => errors.push(`${ori} close: ${e.message}`));
      await wait(1500);
      facts[`${ori}-after`] = { skip: await skipShown(page), card: await page.evaluate(() => !!document.querySelector('.bha-tut__card')) };
      await page.screenshot({ path: path.join(OUT, `${ori}-tutorial-done-home.png`) });
      await ctx.close();
    }
  } finally {
    await browser.close(); srv.stop();
  }
  console.log(JSON.stringify({ facts, errors }, null, 1));
})();
