// C.864 proof (GDD 6-17 v6.577): 자동 진행 걷기 · 전투(같은 창 + 자동 블록 스위치, 더 어두운 막) · 스토리 보스 처치 = 바로 '모험 1-1 클리어'. PC 844×390 1배.
// 실행: C864_DEV=http://localhost:5173/ node scripts/c864-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const DEV = process.env.C864_DEV || 'http://localhost:5173/';
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c864'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const proof = { errors: [], shots: [] };
  const page = await browser.newPage(PC);
  page.on('pageerror', (e) => proof.errors.push(e.message));
  await page.goto(`${DEV}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async () => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave('hollow', now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    tm.setForm(s, 't4:blood:physical', now);
    s.rebirth.count = 1;
    s.autoRunStop = { urahara: true };
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  });
  await page.goto(`${DEV}?test=1`);
  await wait(2000);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
  await page.locator('.bha-prop--outside').first().click(); await wait(900);
  await page.locator('.bha-worldmap [data-place="adventure"]').first().click(); await wait(1800);
  await page.locator('.bha-chmap__node').filter({ hasText: '1-1' }).first().click({ timeout: 8000 }); await wait(900);
  await page.screenshot({ path: path.join(OUT, '00-stage-window.png') });
  await page.locator('[data-auto-start]').first().click(); await wait(1500);

  let walkShot = false, battleShot = false, clearShot = false;
  for (let t = 0; t < 3000 && !clearShot; t++) {
    const st = await page.evaluate(() => ({
      walkVeil: !!document.querySelector('.bha-exp .bha-autoveil:not([hidden])'),
      battle: !!document.querySelector('[data-auto-run="battle"]'),
      result: document.querySelector('.bha-result__title')?.textContent ?? null,
      auto: document.querySelector('[data-auto-result]')?.textContent ?? null,
    }));
    if (st.walkVeil && !walkShot && !st.battle) {
      await wait(400);
      await page.screenshot({ path: path.join(OUT, '01-auto-walk.png') });
      walkShot = true;
      proof.shots.push('01-auto-walk.png');
    }
    if (st.battle && !battleShot) {
      await wait(2800); // 조우 연출 뒤
      // 전투 중 '자동 블록' 끄기 → 켜기 (바로 반영 확인)
      const sw = page.locator('[data-auto-run="battle"] [data-auto-blocks="live"]');
      proof.battleSwitch = await sw.getAttribute('aria-checked');
      await sw.click(); await wait(200);
      proof.battleSwitchOff = await sw.getAttribute('aria-checked');
      proof.expBlocksOff = await page.evaluate(() => window.__bhaExp?.branch?.autoBlocks);
      await page.screenshot({ path: path.join(OUT, '02-auto-battle.png') });
      await sw.click(); await wait(200);
      proof.battleSwitchOn = await sw.getAttribute('aria-checked');
      battleShot = true;
      proof.shots.push('02-auto-battle.png');
    }
    if (st.result) {
      await wait(500);
      proof.resultTitle = st.result;
      proof.autoLine = st.auto;
      await page.screenshot({ path: path.join(OUT, '03-boss-clear.png') });
      clearShot = true;
      proof.shots.push('03-boss-clear.png');
    }
    await wait(150);
  }
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(proof));
})();
