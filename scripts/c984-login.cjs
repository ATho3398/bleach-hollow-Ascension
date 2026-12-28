// C.984 로그인하면 로딩 다시 (GDD 16-4) 확인: dev 가짜 클라우드(`?cloudfake`, 느린 읽기). 방 설정에서 로그인 → 로딩이 뜨고 누름·키가 아무 일도 안 함 → 처음 화면.
// 확인 창 취소 · 실패 뒤 [돌아가기]/[다시 시도]. 실행: node scripts/c984-login.cjs [저장 폴더]
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '../docs/captures/c984'));
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const seed = async (page, o) => page.evaluate(async (o) => {
  localStorage.clear();
  const g = await import('/src/game.ts'); const b = await import('/src/saveBackup.ts'); const c = await import('/src/cloudSave.ts'); const sl = await import('/src/saveSlots.ts');
  const s = g.newSaveData('hollow', 1_700_000_000_000);
  s.name = '계정'; s.gender = 'male'; s.evolution.tierIndex = 3; s.help.tutorialSeen = true;
  const text = b.serializeSave(s);
  const meta = { v: c.CLOUD_ACCOUNT_VERSION, format: g.SAVE_FORMAT_VERSION, savedAt: 1_700_000_600_000, device: 'pc', build: 'old', base: null, slots: [{ slot: 1, savedAt: 1_700_000_000_000, format: g.SAVE_FORMAT_VERSION, summary: c.summaryOf(s), hash: c.textHash(text) }], common: {} };
  localStorage.setItem('bha-cloud-fake', JSON.stringify({ user: null, accounts: { 'fake-uid': { meta, slots: [{ slot: 1, format: g.SAVE_FORMAT_VERSION, savedAt: 1_700_000_000_000, text }] } }, legacy: {}, active: {}, ...o }));
  localStorage.setItem('bha-cloud-gate', '1');
  c.markLoginGateDone(localStorage);
  const { newTestSave, fillAllUnlocked } = await import('/src/engine/testMode.ts');
  const mine = newTestSave('shinigami', Date.now()); fillAllUnlocked(mine, Date.now());
  mine.name = '기기'; mine.gender = 'male'; mine.help.tutorialSeen = true;
  sl.writeSlotSave(localStorage, mine, 1); sl.touchSlot(localStorage, 1);
}, o);
const state = (page) => page.evaluate(async () => {
  const { allSlotSummaries } = await import('/src/saveSlots.ts');
  return { nav: document.documentElement.dataset.bhaNav, slots: allSlotSummaries(localStorage).filter((s) => s.state === 'ok').map((s) => `${s.factionId}:${s.tierIndex}`), user: JSON.parse(localStorage.getItem('bha-cloud-fake')).user?.uid ?? null };
});
const patch = (page, o) => page.evaluate((o) => localStorage.setItem('bha-cloud-fake', JSON.stringify({ ...JSON.parse(localStorage.getItem('bha-cloud-fake')), ...o })), o);
(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const out = {}, errors = [];
  const run = async (key, view, seedO, go) => {
    const ctx = await browser.newContext({ deviceScaleFactor: 1, ...view });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`${key}: ${e.message}`));
    const r = (out[key] = {});
    try {
      await page.goto(`${srv.url}src/version.ts`);
      await seed(page, seedO);
      await page.goto(`${srv.url}?cloudfake`);
      await page.getByRole('button', { name: '이어하기' }).click({ timeout: 20000 });
      await page.locator('.bha-room__scene .bha-char').first().waitFor({ timeout: 15000 }); await wait(800);
      await page.click('[aria-label="더보기"]'); await wait(300);
      await page.getByRole('button', { name: '설정' }).last().click({ timeout: 5000 }); await wait(300);
      await page.getByRole('tab', { name: '기타' }).click({ timeout: 5000 }); await wait(200);
      await page.locator('[data-set="cloud-login"]').click({ timeout: 5000 });
      await page.locator('.bha-boot').waitFor({ timeout: 8000 });
      await go(page, r);
      r.end = await state(page);
    } catch (e) { errors.push(`${key}: ${String(e.message || e).slice(0, 300)}`); }
    await page.screenshot({ path: path.join(OUT, `login-${key}.png`) });
    await ctx.close();
  };
  const pc = { viewport: { width: 844, height: 390 } };
  const phone = { viewport: { width: 384, height: 796 }, isMobile: true, hasTouch: true };
  const poke = async (page) => { // 화면·기기 버튼·키를 마구 누른다
    for (const b of await page.locator('.bha-dev__btn').all()) await b.click({ timeout: 800 }).catch(() => {});
    for (const [x, y] of [[422, 195], [200, 330], [650, 80]]) await page.mouse.click(x, y);
    for (const k of ['Escape', 'Enter', 'Space', 'KeyQ', 'KeyE', 'Digit1', 'ArrowDown', 'ArrowRight', 'Backspace']) await page.keyboard.press(k);
  };
  const yes = (p) => p.getByRole('button', { name: '계속', exact: true });
  await Promise.all([
    run('slow-yes', pc, { slow: 3500 }, async (p, r) => {
      r.before = await state(p); await poke(p); r.poked = await state(p);
      await p.screenshot({ path: path.join(OUT, 'login-loading.png') });
      await yes(p).waitFor({ timeout: 9000 }); await p.screenshot({ path: path.join(OUT, 'login-ask.png') });
      await yes(p).click(); await p.getByRole('button', { name: '이어하기' }).waitFor({ timeout: 12000 });
    }),
    run('ask-no', phone, { slow: 500 }, async (p) => { await p.locator('.bha-lcd').getByRole('button', { name: '취소', exact: true }).click({ timeout: 9000 }); // 기기 버튼도 이름이 '취소'라 창 안에서만 찾는다
      await p.getByRole('button', { name: '이어하기' }).waitFor({ timeout: 8000 }); }),
    run('fail', phone, { slow: 300, fail: 'unavailable' }, async (p, r) => {
      await p.locator('[data-set="account-load-retry"]').waitFor({ timeout: 9000 }); await wait(300); await p.screenshot({ path: path.join(OUT, 'login-failed.png') });
      r.failed = await state(p); await patch(p, { fail: null });
      await p.locator('[data-set="account-load-retry"]').click(); await yes(p).waitFor({ timeout: 9000 }); r.asked = await state(p);
      await yes(p).click(); await p.getByRole('button', { name: '이어하기' }).waitFor({ timeout: 12000 });
    }),
    run('fail-back', pc, { slow: 300, fail: 'unavailable' }, async (p) => { await p.locator('[data-set="account-load-back"]').click({ timeout: 9000 }); await p.getByRole('button', { name: '이어하기' }).waitFor({ timeout: 8000 }); }),
  ]);
  console.log(JSON.stringify(out, null, 1)); if (errors.length) console.log('오류', errors.join('\n'));
  await browser.close(); srv.stop(); process.exit(0);
})();
