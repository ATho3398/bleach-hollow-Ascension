// C.777 대기 보상 효율(교감 0 → 60% · 최대 → 100%) · 가방이 차서 남긴 장비 캡처 (1배 844×390, ?test=1): 01 교감 0 · 02 교감 최대 · 03 가방 꽉 참(받기 전) · 04 받은 뒤 남긴 장비만. 저장 = docs/captures/c777/
// 실행: node scripts/c777-proof.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c777');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  const facts = {};
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => errors.push(e.message));
    const shot = async (name) => { await wait(400); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); console.log('saved', name); };
    const url = srv.url;
    const seed = async (bond, full) => {
      await page.goto(`${url}?test=1`);
      await page.evaluate(() => localStorage.clear());
      await page.evaluate(async ([bond, full]) => {
        const tm = await import('/src/engine/testMode.ts');
        const slots = await import('/src/saveSlots.ts');
        const gear = await import('/src/engine/gear.ts');
        const store = tm.testStorage(localStorage);
        const now = Date.now();
        const s = tm.newTestSave('hollow', now);
        s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
        tm.setForm(s, 't4:blood:physical', now);
        s.nest.bond = bond; s.nest.hunger = 0; s.nest.weakened = false;
        if (full) while (s.shared.gear.items.length < 40) gear.grantGear(s.shared.gear, gear.rollGear({ grade: 'normal', star: 1 }, Math.random), now);
        s.idlePending = { from: now - 6 * 3600_000, hours: 6, activeHours: 6 };
        slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
      }, [bond, full]);
      await page.goto(`${url}?test=1`); await wait(1500);
      await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
      for (let i = 0; i < 4; i++) await page.locator('.bha-confirm .bha-btn').filter({ hasText: /^(나중에|닫기|확인)$/ }).first().click({ timeout: 300 }).catch(() => {});
    };
    const openIdle = async () => { await page.getByRole('button', { name: '대기 보상' }).first().click({ timeout: 3000 }).catch(() => {}); await wait(800); };
    const txt = async () => (await page.locator('.bha-confirm').first().innerText().catch(() => '')).replace(/\n/g, ' | ').slice(0, 260);
    await seed(0, false); await openIdle(); facts.bond0 = await txt(); await shot('01-bond0');
    await seed(100, false); await openIdle(); facts.bondMax = await txt(); await shot('02-bondmax');
    await seed(100, true); await openIdle(); facts.full = await txt(); await shot('03-bag-full');
    await page.locator('.bha-confirm .bha-btn').filter({ hasText: /^받기$/ }).click().catch(() => {}); await wait(800);
    facts.held = await page.evaluate(async () => { const slots = await import('/src/saveSlots.ts'); const tm = await import('/src/engine/testMode.ts'); return null; });
    await openIdle(); facts.after = await txt(); await shot('04-held-only');
    await page.close();
  } catch (e) { errors.push(String(e && e.stack || e)); }
  finally { await browser.close(); srv.stop(); }
  console.log(JSON.stringify(facts, null, 1));
  if (errors.length) console.log(errors.join('\n'));
  process.exit(0);
})();
