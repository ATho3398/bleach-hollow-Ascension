// 세이브 손실 막기 확인 (GDD 16-4): 1배 844×390, dev 가짜 클라우드(`?cloudfake`). 로그인 없이 만든 진행 + 진행이 있는 계정 →
// 01 확인 창 → 새로고침 → 02 처음 화면 위에 다시 뜬 창 → [계속] → 03 계정 진행 · 04 가져오기 화면의 '계정을 바꾸기 전 세이브'
// 실행: node scripts/save-loss-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/save-loss'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const out = { errors: [], checks: {} };
  const C = out.checks;
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => out.errors.push(e.message.slice(0, 200)));
  const shot = (n) => page.screenshot({ path: path.join(OUT, `${n}.png`) });
  const state = () => page.evaluate(async () => {
    const { allSlotSummaries, readRescues } = await import('/src/saveSlots.ts');
    return { tiers: allSlotSummaries(localStorage).map((s) => (s.state === 'ok' ? `${s.factionId}:${s.tierIndex}` : s.state)), owner: localStorage.getItem('bha-cloud-owner'), rescues: readRescues(localStorage).length,
      server: JSON.parse(localStorage.getItem('bha-cloud-fake')).accounts['fake-uid'].meta.slots.map((s) => `${s.summary.factionId}:${s.summary.tierIndex}`) };
  });
  const yes = page.getByRole('button', { name: '계속', exact: true });
  try {
    await page.goto(srv.url);
    await page.evaluate(async () => {
      localStorage.clear();
      const g = await import('/src/game.ts');
      const b = await import('/src/saveBackup.ts');
      const c = await import('/src/cloudSave.ts');
      const sl = await import('/src/saveSlots.ts');
      const s = g.newSaveData('hollow', 1_700_000_000_000);
      s.name = '계정'; s.gender = 'male'; s.evolution.tierIndex = 3;
      const text = b.serializeSave(s);
      const meta = { v: c.CLOUD_ACCOUNT_VERSION, format: g.SAVE_FORMAT_VERSION, savedAt: 1_700_000_600_000, device: 'pc', build: 'old', base: null,
        slots: [{ slot: 1, savedAt: 1_700_000_000_000, format: g.SAVE_FORMAT_VERSION, summary: c.summaryOf(s), hash: c.textHash(text) }], common: {} };
      localStorage.setItem('bha-cloud-fake', JSON.stringify({ user: null, accounts: { 'fake-uid': { meta, slots: [{ slot: 1, format: g.SAVE_FORMAT_VERSION, savedAt: 1_700_000_000_000, text }] } }, legacy: {}, active: {} }));
      const mine = g.newSaveData('shinigami', Date.now());
      mine.name = '기기'; mine.gender = 'male';
      sl.writeSlotSave(localStorage, mine, 1);
      sl.touchSlot(localStorage, 1);
    });
    await page.goto(`${srv.url}?cloudfake`);
    await page.locator('[data-set="gate-google"]').click({ timeout: 20000 });
    await yes.waitFor({ timeout: 10000 });
    await shot('01-ask');
    C.asked = await state();
    await page.reload();
    await yes.waitFor({ timeout: 20000 });
    await wait(2500);
    await shot('02-ask-after-reload');
    C.reloaded = await state();
    await yes.click({ timeout: 5000 });
    await wait(1500);
    await shot('03-account');
    C.after = await state();
    await page.getByRole('button', { name: '불러오기' }).first().click({ timeout: 5000 });
    await wait(500);
    await page.getByRole('button', { name: /가져오기/ }).first().click({ timeout: 5000 });
    await wait(500);
    await page.locator('.bha-slot[data-slot="2"]').click();
    await wait(200);
    await shot('04-slot');
    await page.getByRole('button', { name: '확인', exact: true }).click({ timeout: 3000 });
    await wait(500);
    await page.getByRole('button', { name: /계정을 바꾸기 전 세이브/ }).click({ timeout: 5000 });
    await wait(300);
    await shot('05-rescue-list');
    await page.getByRole('button', { name: '가져오기', exact: true }).last().click({ timeout: 5000 });
    await wait(300);
    await shot('06-rescue-confirm');
    await page.getByRole('button', { name: '덮어쓰기' }).click({ timeout: 5000 });
    await wait(2000);
    C.restored = await state();
  } catch (e) {
    out.errors.push(String((e && e.stack) || e).slice(0, 600));
    await shot('99-error');
  }
  console.log(JSON.stringify(out, null, 2));
  await browser.close();
  srv.stop?.();
  process.exit(out.errors.length ? 1 : 0);
})();
