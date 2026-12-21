// C.930 캡처 (검수504 결정 C·D, GDD 6-2·6-8 v6.647): 1배 PC 844×390 — 사신 상태 화면 머리 줄 · 사신 챕터 맵(6챕터) · 6-1 스테이지 창 '해방·장비 권장'.
// 실행: node scripts/c930-capture.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c930');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 })).newPage();
  const errors = [];
  const facts = {};
  page.on('pageerror', (e) => errors.push(e.message));
  const base = `${srv.url}?test=1`;
  await page.goto(base);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async () => {
    const slots = await import('/src/saveSlots.ts');
    const tm = await import('/src/engine/testMode.ts');
    const now = Date.now();
    const store = tm.testStorage(localStorage);
    const s = tm.newTestSave('shinigami', now);
    s.name = '검수'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const k of Object.keys(s.help.guides || {})) s.help.guides[k] = 'done';
    tm.testClearChapters(s, 5);
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  });
  await page.goto(base); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 8000 }); await wait(2000);
  const dismiss = async () => { for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {}); };
  await dismiss();
  await page.locator('.bha-room__status').first().click(); await wait(1200);
  facts.careHead = await page.evaluate(() => [...document.querySelectorAll('.bha-lcd *')].map((e) => e.textContent).find((t) => t && t.startsWith('스토리 ')) ?? null);
  await page.screenshot({ path: path.join(OUT, '01-shinigami-status-head.png') });
  await page.goto(base); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 8000 }); await wait(2000);
  await dismiss();
  await page.locator('.bha-prop--outside').first().click(); await wait(2500);
  await page.locator('.bha-worldmap [data-place="adventure"]').click(); await wait(2500);
  facts.band = await page.evaluate(() => document.querySelector('.bha-chmap')?.innerText.split('\n').filter((t) => /·/.test(t)).slice(0, 4));
  await page.screenshot({ path: path.join(OUT, '02-shinigami-chapter-map.png') });
  await page.locator('.bha-chmap__node[data-stage="6-1"]').click(); await wait(800);
  facts.rec = await page.evaluate(() => { const r = document.querySelector('.bha-chmap__rec'); const m = []; for (const ss of document.styleSheets) { try { for (const ru of ss.cssRules) if (ru.selectorText && ru.style.whiteSpace && r.matches(ru.selectorText)) m.push(ru.selectorText + ' => ' + ru.style.whiteSpace); } catch (e) {} } return r && [r.textContent, getComputedStyle(r).whiteSpace, r.getBoundingClientRect().height, m]; });
  await page.screenshot({ path: path.join(OUT, '03-stage-6-1-gear-hint.png') });
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify({ facts, errors }, null, 2));
  console.log(JSON.stringify({ facts, errors }, null, 1));
  await browser.close(); srv.close?.();
  process.exit(0);
})();
