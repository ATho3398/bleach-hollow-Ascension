// C.928 캡처 (검수504 고칠 점 2·8): 1배 PC 844×390.
// 01 호로 4단계 상태 화면(소수 노력치 → 정수 표시) · 02 장비 안내 따라 하기 1/n 카드([건너뛰기])
// 실행: node scripts/c928-capture.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c928');
fs.mkdirSync(OUT, { recursive: true });
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function boot(page, url, scene) {
  const base = `${url}?test=1`;
  await page.goto(base);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ({ scene }) => {
    const slots = await import('/src/saveSlots.ts');
    const tm = await import('/src/engine/testMode.ts');
    const now = Date.now();
    const store = tm.testStorage(localStorage);
    const s = tm.newTestSave('hollow', now);
    s.name = '검수'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const k of Object.keys(s.help.guides || {})) s.help.guides[k] = 'done';
    if (scene === 'status') {
      tm.setForm(s, 't4:earth:mixed', now);
      Object.assign(s.evolution.ev, { hp: 496.40999999999985, atk: 180.51, int: 90.33, def: 120.2, spr: 110.07, aspd: 54.09, bspd: 50.2 });
    }
    if (scene === 'gear') s.help.guides['unlock-gear'] = 'pending';
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, { scene });
  await page.goto(base); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 8000 }); await wait(2200);
  if (scene !== 'gear') for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
}
const text = (page, sel) => page.evaluate((sel) => [...document.querySelectorAll(sel)].map((e) => e.textContent.replace(/\s+/g, ' ').trim()).join(' | '), sel);

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], facts: {} };
  const page = await browser.newPage(PC);
  page.on('pageerror', (e) => proof.errors.push(e.message));
  const shot = async (name) => { await wait(450); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  const step = async (label, fn) => { try { await fn(); } catch (e) { proof.errors.push(`${label}: ${String(e.message).split('\n')[0]}`); await page.screenshot({ path: path.join(OUT, `fail-${label}.png`) }).catch(() => {}); } };
  try {
    await step('status', async () => {
      await boot(page, srv.url, 'status');
      await page.locator('.bha-room__status').first().click(); await wait(1200);
      proof.facts.stats = await text(page, '.bha-stats .bha-ev');
      proof.facts.evline = await text(page, '.bha-care__evline');
      await shot('01-t4-status-ev-integer');
    });
    await step('gear', async () => {
      await boot(page, srv.url, 'gear');
      await wait(1500);
      proof.facts.gearCard = await text(page, '.bha-tut__actions');
      await shot('02-gear-guide-skip');
    });
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    await browser.close();
    srv.close?.();
    console.log(JSON.stringify(proof, null, 1));
    process.exit(0);
  }
})();
