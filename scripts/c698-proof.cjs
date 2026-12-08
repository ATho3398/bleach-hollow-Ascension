// C.698 proof (GDD 14-3 v6.426 — 둥지 [소모품] 줄 아래 글 '모험에서 사용 가능'·'○○ 치료'): 1배 PC 844×390. 01 둥지 소모품 줄
// 실행: node scripts/c698-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c698'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], facts: {} };
  const page = await browser.newPage(PC);
  page.on('pageerror', (e) => proof.errors.push(e.message));
  try {
    await page.clock.install({ time: new Date('2026-12-08T12:00:00+09:00') });
    await page.goto(`${srv.url}?test=1`);
    await page.evaluate(() => localStorage.clear());
    await page.evaluate(async () => {
      const tm = await import('/src/engine/testMode.ts');
      const slots = await import('/src/saveSlots.ts');
      const store = tm.testStorage(localStorage);
      const now = Date.now();
      const s = tm.newTestSave('hollow', now);
      s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
      tm.setForm(s, 't4:blood:physical', now);
      for (const id of ['heal-patch', 'battle-potion', 'heal-salve', 'med-cure', 'med-iv', 'med-energy']) s.shared.items[id] = 2;
      slots.writeSlotSave(store, s, 1);
      slots.touchSlot(store, 1, now);
    });
    await page.goto(`${srv.url}?test=1`);
    await wait(1500);
    await page.getByRole('button', { name: '이어하기' }).first().click({ timeout: 5000 }).catch(() => {});
    await wait(2500);
    for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
    await page.locator('[data-dock="items"]').first().click(); await wait(700);
    proof.facts.items = await page.evaluate(() => [...document.querySelectorAll('.bha-homedock__item')].map((b) => b.innerText.replace(/\s+/g, ' ').trim() + (b.disabled ? ' [흐림]' : '')));
    await page.mouse.move(842, 388); await wait(300);
    await page.screenshot({ path: path.join(OUT, '01-nest-items.png') }); proof.shots.push('01-nest-items.png');
  } catch (e) { proof.errors.push(String(e.message).split('\n')[0]); }
  finally {
    await browser.close(); srv.close?.();
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 1));
    process.exit(0);
  }
})();
