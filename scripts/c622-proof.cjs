// 계정 = 세이브 전체의 주인 (GDD 16-4 v6.336) proof: 실제 Firebase 대신 dev 서버 가짜 클라우드(`?cloudfake`, src/cloudFake.ts) 화면.
// 01 ③ 경고 창 (로그인 없이 만든 진행이 있는 기기 → 진행이 있는 계정으로 Google 로그인) · 02 [계속] 뒤 불러오기 슬롯 화면(계정 슬롯 2개) · 03 설정 > 기타 로그인 줄([로그아웃][계정 바꾸기])
// 1배 844×390. 실행: node scripts/c622-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer, newGame } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c622'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  try {
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => proof.errors.push(e.message));
    const shot = async (n) => { await wait(300); await page.screenshot({ path: path.join(OUT, `${n}.png`) }); proof.shots.push(`${n}.png`); };
    await newGame(page, srv.url, 0); // 이 기기: 로그인 없이 만든 슬롯 1
    await wait(1200);
    // 서버: 'fake-uid'(Google) 계정에 다른 기기에서 만든 진행 2슬롯
    await page.evaluate(async () => {
      const g = await import('/src/game.ts');
      const b = await import('/src/saveBackup.ts');
      const c = await import('/src/cloudSave.ts');
      const mk = (fid, tier, at) => { const s = g.newSaveData(fid, at); s.name = '계정캐릭'; s.gender = 'male'; s.evolution.tierIndex = tier; return s; };
      const saves = [[1, mk('shinigami', 2, 1_700_000_000_000)], [3, mk('hollow', 3, 1_700_000_500_000)]];
      const slots = saves.map(([n, s]) => ({ slot: n, format: g.SAVE_FORMAT_VERSION, savedAt: s.lastSeenAt ?? 1, text: b.serializeSave(s) }));
      const meta = { v: c.CLOUD_ACCOUNT_VERSION, format: g.SAVE_FORMAT_VERSION, savedAt: 1_700_000_600_000, device: 'other-device', build: 'other', base: null,
        slots: saves.map(([n, s], i) => ({ slot: n, savedAt: 1_700_000_000_000 + i * 500_000, format: g.SAVE_FORMAT_VERSION, summary: c.summaryOf(s), hash: c.textHash(slots[i].text) })), common: {} };
      for (const k of ['bha-cloud', 'bha-cloud-gate', 'bha-cloud-sync', 'bha-cloud-owner']) localStorage.removeItem(k);
      localStorage.setItem('bha-cloud-fake', JSON.stringify({ user: null, accounts: { 'fake-uid': { meta, slots } }, legacy: {}, active: {} }));
    });
    await page.goto(`${srv.url}?cloudfake`);
    await wait(1500);
    proof.checks.gate = await page.evaluate(() => !!document.querySelector('.bha-cloud-gate'));
    await page.locator('[data-set="gate-google"]').click();
    await page.waitForFunction(() => [...document.querySelectorAll('.bha-modal__title')].some((t) => t.textContent.includes('계정의 진행으로 바꾼다')), null, { timeout: 8000 });
    await wait(300);
    proof.checks.discard = await page.evaluate(() => {
      const m = [...document.querySelectorAll('.bha-modal')].find((x) => x.querySelector('.bha-modal__title')?.textContent.includes('계정의 진행으로'));
      return { body: m?.querySelector('.bha-modal__body')?.textContent.trim(), buttons: [...(m?.querySelectorAll('.bha-btn') ?? [])].map((b) => b.textContent.trim()), focused: document.activeElement?.textContent?.trim() };
    });
    await shot('01-discard-warning');
    await page.getByRole('button', { name: '계속', exact: true }).click();
    await wait(1500);
    proof.checks.storage = await page.evaluate(() => ({ owner: localStorage.getItem('bha-cloud-owner'), s1: !!localStorage.getItem('bleach-hollow-ascension.save'), s2: !!localStorage.getItem('bleach-hollow-ascension.save.slot2'), s3: !!localStorage.getItem('bleach-hollow-ascension.save.slot3') }));
    await page.getByRole('button', { name: '불러오기' }).first().click({ timeout: 4000 });
    await wait(900);
    proof.checks.slots = await page.evaluate(() => [...document.querySelectorAll('.bha-slotcard, [data-slot]')].map((e) => e.textContent.replace(/\s+/g, ' ').trim()).slice(0, 6));
    await shot('02-slots-after-account');
    await page.keyboard.press('Escape');
    await wait(500);
    await page.getByRole('button', { name: '설정' }).first().click();
    await wait(500);
    await page.locator('.bha-tab[data-tab="etc"]').click();
    await wait(400);
    proof.checks.row = await page.evaluate(() => ({
      login: document.querySelector('[data-set="cloud-login"]')?.textContent.trim(),
      second: document.querySelector('[data-set="cloud-email"]')?.textContent.trim(),
      hint: document.querySelector('[data-set="cloud-login"]')?.closest('.bha-setrow')?.querySelector('.bha-settings__hint')?.textContent.trim(),
    }));
    await page.locator('[data-set="cloud-login"]').scrollIntoViewIfNeeded();
    await shot('03-settings-login-row');
  } catch (e) {
    proof.errors.push(String(e && e.stack || e));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
  }
})();
