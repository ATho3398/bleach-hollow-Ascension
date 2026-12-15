// C.876 proof (사용자 "속성 15번 흡수 너무 빡세 한 5번으로 ㄱㄱ" · C.850 "조건은 공개하지 말고"). 1배 844×390.
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(__dirname, '../docs/captures/c876');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function seed(page, life) {
  await page.evaluate(async (life) => {
    localStorage.clear();
    const g = await import('/src/game.ts');
    const F = await import('/src/data/factions/index.ts');
    const slots = await import('/src/saveSlots.ts');
    const now = Date.now();
    const s = g.newSaveData('hollow', now);
    g.applyStartLook(s, F.getFaction('hollow'), 0.5);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true; s.help.guides = {};
    s.runLog.runs.push({ at: now - 600_000 });
    s.nest.bond = 100; s.nest.hunger = 0; s.nest.weakened = false;
    s.evolution.lifeElementAbsorbs = life; // 옛 세이브처럼 이미 흡수한 수만 있고 색은 아직 안 받음
    slots.writeSlotSave(localStorage, s, 1); slots.touchSlot(localStorage, 1, now); slots.markTutorialDoneHere(localStorage, now);
  }, life);
}
async function enter(page, url) {
  await page.goto(url); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
}
async function closeConfirms(page) {
  for (let i = 0; i < 3; i++) await page.locator('.bha-confirm .bha-btn').filter({ hasText: /^(나중에|확인)$/ }).first().click({ timeout: 300 }).catch(() => {});
}
async function openSkinTab(page) {
  await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 }); await wait(900);
  await page.locator('[role="tab"]').filter({ hasText: /^스킨/ }).first().click({ timeout: 3000 }); await wait(600);
  await page.locator('[role="tab"]').filter({ hasText: /^캐릭터/ }).first().click({ timeout: 3000 }).catch(() => {}); await wait(900);
}
// 실행: node scripts/c876-proof.cjs — 01 잠긴 색 누른 상태(조건 비공개) · 02 5회 흡수 세이브: 홈 '새 색!' 창 · 03 그 세이브 색 고르기(물·불 열림)
(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  const facts = {};
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => errors.push(e.message));
    const url = srv.url;
    await page.goto(url);
    await seed(page, { water: 7, fire: 5, earth: 4 });
    await enter(page, url);
    facts.popups = [];
    for (let i = 0; i < 4; i++) {
      const t = await page.locator('.bha-skinunlock').first().innerText({ timeout: 1500 }).catch(() => '');
      if (!t) break;
      facts.popups.push(t.replace(/\n+/g, ' '));
      if (i === 0) await page.screenshot({ path: path.join(OUT, '02-five-absorbs-new-color.png') });
      await page.locator('.bha-skinunlock .bha-btn').filter({ hasText: '닫기' }).first().click().catch(() => {}); await wait(700);
    }
    await closeConfirms(page);
    await openSkinTab(page);
    await page.locator('.bha-skinpick .bha-itemcard').filter({ hasText: '호로' }).first().click(); await wait(900);
    facts.chips = await page.evaluate(() => [...document.querySelectorAll('.bha-skinpick__chips--color .bha-skinpick__chip')].map((b) => [b.innerText.trim(), b.classList.contains('is-locked')]));
    await page.screenshot({ path: path.join(OUT, '03-five-absorbs-colors-open.png') });
    await page.locator('.bha-skinpick__chip').filter({ hasText: '황토' }).first().click(); await wait(400);
    facts.lockedNote = await page.locator('.bha-skinpick__note--fixed').first().innerText();
    await page.screenshot({ path: path.join(OUT, '01-locked-chip-hidden.png') });
    await page.close();
  } finally {
    await browser.close();
    srv.stop();
  }
  facts.errors = errors;
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(facts, null, 2));
  console.log(JSON.stringify(facts, null, 1));
})();
