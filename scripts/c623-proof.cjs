// C.623 proof (GDD 13-1 v6.334 튜토리얼 건너뛰기): 1배 844×390, 테스트 모드 아님(진짜 새 게임).
// 이 기기에서 튜토리얼을 한 번 마친 기록(슬롯 공용)을 켜 두고 새 슬롯을 만든다 → 01 홈 안내 중 왼쪽 아래 [튜토리얼 건너뛰기] · 02 확인 창 '정말 건너뛰겠습니까?'
// → [건너뛰기] → 03 끝까지 한 방(안내 없음·버튼 없음) · 04 가방(구급상자·치료제 등). 05 처음 하는 기기(기록 없음) 새 게임 = 버튼 없음
// 실행: node scripts/c623-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c623'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function newGame(page, url, doneBefore) {
  await page.goto(url);
  await page.evaluate(() => localStorage.clear());
  if (doneBefore) await page.evaluate(async () => { (await import('/src/saveSlots.ts')).markTutorialDoneHere(localStorage); });
  await page.goto(url);
  await wait(1500);
  for (const name of ['로그인 없이 하기', '로그인 없이 시작']) {
    const b = page.getByRole('button', { name });
    if (await b.count()) { await b.first().click({ timeout: 2000 }).catch(() => {}); await wait(500); }
  }
  await page.getByRole('button', { name: '새로 시작' }).click({ timeout: 5000 });
  await wait(300);
  await page.locator('.bha-slot').first().click();
  await page.getByRole('button', { name: '확인' }).click();
  await wait(300);
  await page.locator('.bha-species__card').nth(0).click();
  await wait(300);
  await page.getByRole('button', { name: '네', exact: true }).click();
  await wait(400);
  const nm = page.locator('[data-ident="name"]');
  await nm.fill('권영');
  await nm.press('Enter');
  await wait(300);
  await page.locator('.bha-ident__gender[data-gender="male"]').click();
  await page.locator('.bha-ident .bha-btn--primary').last().click();
  await wait(5500); // 탄생 연출 → 홈 안내
}
const saveFacts = (page) => page.evaluate(async () => {
  const g = await import('/src/game.ts');
  const slots = await import('/src/saveSlots.ts');
  const s = g.loadSave(localStorage, slots.slotKey(1));
  if (!s) return null;
  return {
    inProgress: g.tutorialInProgress(s), finished: g.tutorialFinished(s), skipped: s.runLog.tutorialSkipped ?? null,
    ev: s.evolution.ev, items: s.shared.items, food: Object.fromEntries(Object.entries(s.shared.food).filter(([, n]) => n > 0)),
    collapsed: s.nest.collapsed, hunger: s.nest.hunger, gold: s.shared.tradeCoins, jade: s.shared.jade, runs: s.runLog.runs.length,
  };
});

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const C = proof.checks;
  const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  try {
    {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(`A: ${e.message.slice(0, 200)}`));
      await newGame(page, srv.url, true);
      C.before = await saveFacts(page);
      C.button = await page.evaluate(() => { const b = document.querySelector('[data-tut-skip]'); const r = b?.getBoundingClientRect(); return b ? { text: b.textContent, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null; });
      C.cardOpen = await page.locator('.bha-tut').count();
      await shot(page, '01-skip-button-during-tutorial');
      await page.locator('[data-tut-skip]').click({ timeout: 3000 });
      await wait(500);
      C.confirm = await page.evaluate(() => document.querySelector('.bha-confirm')?.textContent ?? null);
      await shot(page, '02-skip-confirm');
      await page.getByRole('button', { name: '건너뛰기', exact: true }).click({ timeout: 3000 });
      await wait(2500);
      C.after = await saveFacts(page);
      C.afterUi = await page.evaluate(() => ({ tutCards: document.querySelectorAll('.bha-tut').length, button: !!document.querySelector('[data-tut-skip]'), screen: document.querySelector('[data-screen]')?.getAttribute('data-screen') ?? null }));
      await shot(page, '03-room-after-skip');
      // 가방
      const bag = page.locator('[data-dock="bag"], [data-act="bag"], .bha-dock [aria-label*="가방"]').first();
      if (await bag.count()) await bag.click({ timeout: 3000 }).catch(() => {});
      else await page.getByRole('button', { name: /가방/ }).first().click({ timeout: 3000 }).catch(() => {});
      await wait(900);
      await shot(page, '04-bag-after-skip');
      await page.close();
    }
    {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(`B: ${e.message.slice(0, 200)}`));
      await newGame(page, srv.url, false);
      C.firstDevice = await page.evaluate(() => ({ button: !!document.querySelector('[data-tut-skip]'), tutCards: document.querySelectorAll('.bha-tut').length }));
      await shot(page, '05-first-device-no-button');
      await page.close();
    }
  } catch (e) {
    proof.errors.push(String((e && e.stack) || e).slice(0, 600));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
    console.log(JSON.stringify(proof, null, 2));
  }
})();
