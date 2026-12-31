// C.1010 실측 (GDD 8-5): 만해 구상화 필드를 처음부터 끝까지 넘기며 칼 12자루가 바닥에 꽂혀 있는지 + 세로 폰
// 실행: node scripts/c1010-proof.cjs (SHOT = 저장 폴더)
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(process.env.SHOT || path.join(__dirname, '../docs/captures/c1010'));
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const check = (ok, what) => { if (!ok) bad++; console.log(ok ? 'OK ' : 'NG ', what); };

async function field(browser, url, fid, view) {
  const page = await browser.newPage(view);
  page.on('pageerror', (e) => check(false, `오류 ${e.message.slice(0, 160)}`));
  await page.goto(`${url}?test=1`);
  await page.evaluate(async ({ fid, seed }) => {
    localStorage.clear();
    const [g, tut, tm, slots, tr] = await Promise.all(['/src/game.ts', '/src/engine/tutorial.ts', '/src/engine/testMode.ts', '/src/saveSlots.ts', '/src/engine/ascensionTrial.ts'].map((x) => import(x)));
    const store = tm.testStorage(localStorage), now = Date.now(), s = g.newSaveData(fid, now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.nest.hunger = 30; s.nest.condition = 90; tm.fillAllUnlocked(s); tm.setForm(s, 't4:fire:physical');
    s.evolution.trial = tr.newTrial(seed, 0, now);
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, { fid, seed: Number(process.env.SEED || 4) });
  await page.goto(`${url}?test=1`);
  const go = page.getByRole('button', { name: '이어하기' });
  await go.waitFor({ timeout: 25000 }); await wait(350);
  await go.evaluate((b) => b.click());
  await page.locator('.bha-trial__spot').first().waitFor({ timeout: 15000 }); await wait(6000); // 알림이 사라질 때까지
  await page.evaluate(() => document.querySelectorAll('.bha-trial__answer').forEach((x) => (x.style.visibility = 'hidden')));
  return page;
}

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  try {
    const [p, v] = await Promise.all([{ viewport: { width: 844, height: 390 } }, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }].map((x) => field(browser, srv.url, 'shinigami', x)));
    const info = await p.evaluate(() => {
      const land = document.querySelector('.bha-trial__land').getBoundingClientRect();
      return [...document.querySelectorAll('.bha-trial__spot')].map((b) => {
        const r = b.getBoundingClientRect(), i = b.querySelector('.bha-trial__sword img').getBoundingClientRect();
        return { ground: +(((land.bottom - r.bottom) / land.height) * 100).toFixed(1), w: +(r.width / r.height).toFixed(3), under: +((i.bottom - r.bottom) / i.height).toFixed(2), plant: b.style.getPropertyValue('--plant') };
      });
    });
    console.log(JSON.stringify(info));
    check(info.length === 12, '칼 12자루');
    check(info.every((x) => x.ground >= 7.9 && x.ground <= 18.1), '꽂힌 자리가 모두 바닥(8~18%) 안');
    check(info.every((x) => x.plant && x.under > 0), '날 끝이 모두 땅속');
    const max = await p.locator('.bha-trial__row').evaluate((r) => r.scrollWidth - r.clientWidth);
    for (let i = 0; i < 3; i++) {
      await p.locator('.bha-trial__row').evaluate((r, x) => { r.scrollLeft = x; }, (max * i) / 2); await wait(250);
      await p.screenshot({ path: path.join(OUT, `field-${i + 1}.png`) });
    }
    await v.screenshot({ path: path.join(OUT, 'portrait.png') });
  } finally { await browser.close(); srv.stop(); }
  console.log(bad ? `문제 ${bad}` : '모두 통과'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
