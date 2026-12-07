// C.674 proof (GDD 6절 v6.401 — 목록 '…에 열린다' 잠김 글 삭제): 1배 PC 844×390.
// 01 스토리 화면(잠긴 장) · 02 잠긴 장의 화 목록 · 03 모험 사냥터 잠김 그림 칸
// 실행: node scripts/c674-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c674'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const MON = new Date('2026-12-07T12:00:00+09:00');

async function seed(page, url) {
  await page.clock.install({ time: MON });
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async () => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave('hollow', now);
    s.name = '시험';
    s.gender = 'male';
    s.help.tutorialSeen = true;
    tm.setForm(s, null, now);
    s.story = {}; // 스토리 처음부터 — 앞 화 잠김·높은 장 잠김이 보이게
    s.shared.tradeCoins = 99999;
    s.shared.wanderer.visit = { at: now, runId: 1, tier: 1, stock: [
      { itemId: 'w-med-cure', price: 210, sold: false }, { itemId: 'w-calm', price: 80, sold: false },
      { itemId: 'w-heal-patch', price: 20, sold: false }, { itemId: 'w-wake', price: 60, sold: false }] };
    s.shared.traits = ['sharpen', 'shell'];
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  });
  await page.goto(`${url}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], facts: {} };
  const page = await browser.newPage(PC);
  page.on('pageerror', (e) => proof.errors.push(e.message));
  const shot = async (name) => { await wait(450); await page.mouse.move(842, 388); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  try {
    await seed(page, srv.url);
    await page.locator('.bha-prop--outside').first().click(); await wait(900);
    await page.locator('.bha-worldmap [data-place="adventure"]').first().click(); await wait(1500);
    await page.locator('.bha-depart-tabs button').first().click(); await wait(400);
    await page.getByRole('option', { name: /스토리/ }).first().click({ timeout: 1500 }).catch(async () => { await page.getByText('스토리', { exact: true }).last().click({ timeout: 1500 }).catch(() => {}); });
    await wait(900);
    proof.facts.rows = await page.evaluate(() => [...document.querySelectorAll('.bha-story-row__txt')].map((t) => t.textContent.trim()));
    await shot('01-story-chapters');
    const locked = page.locator('.bha-mdrow.is-unknown, [class*="is-unknown"]').first();
    if (await locked.count()) { await locked.click(); await wait(700); }
    proof.facts.detail = await page.evaluate(() => (document.querySelector('.bha-story-ch')?.textContent ?? '') + ' | ' + [...document.querySelectorAll('.bha-story-ep')].slice(0, 3).map((r) => r.textContent.replace(/\s+/g, ' ').trim()).join(' / '));
    await shot('02-story-locked-chapter');
  } catch (e) { proof.errors.push(String(e.message).split('\n')[0]); }
  finally {
    await browser.close(); srv.close?.();
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 1));
    process.exit(0);
  }
})();
