// C.939 각인석 새 값(300만)이 우라하라 카드·상세 창·확인 창·재화 칩·뽑기 버튼에서 안 잘리는지 (1배 844×390)
// 실행: node scripts/c939-proof.cjs → docs/captures/c939/
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const { enter, toMarket } = require('./c938-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c939');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** 숫자가 든 요소 중 두 줄이 됐거나 칸 밖으로 잘린 것 */
const audit = (page) => page.evaluate(() => {
  const bad = [];
  for (const e of document.querySelectorAll('.bha-lcd *, .bha-corner *, .bha-confirm *, .bha-itemdialog *')) {
    if (e.children.length || !/\d{5,}/.test(e.textContent)) continue;
    const r = e.getBoundingClientRect(); if (!r.width) continue;
    const n = document.createRange(); n.selectNodeContents(e);
    const lines = new Set([...n.getClientRects()].map((x) => Math.round(x.top))).size;
    if (lines > 1 && e.tagName !== 'P') bad.push(`두 줄 ${e.className} ${e.textContent}`);
    for (let p = e; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX === 'hidden' && p.scrollWidth > p.clientWidth + 1) { bad.push(`잘림 ${p.className} ${e.textContent}`); break; }
  }
  return bad;
});

(async () => {
  const srv = await startServer(); const browser = await chromium.launch(); const facts = {};
  try {
    const page = await enter(browser, srv.url, 'hollow', false);
    await page.evaluate(async () => {
      const slots = await import('/src/saveSlots.ts'); const G = await import('/src/game.ts'); const W = await import('/src/engine/wanderer.ts');
      const key = Object.keys(localStorage).find((k) => /save/.test(k) && localStorage[k].includes('"tradeCoins"'));
      const s = slots.readSlotSave ? slots.readSlotSave(localStorage, 1) : G.loadSave(localStorage);
      const ids = ['w-engrave-int-legend', 'w-engrave-atk-epic', 'w-engrave-aspd-rare', 'w-snack-crate', 'w-refine-10', 'w-calm-deep', 'w-med-cure'];
      s.shared.tradeCoins = 12345678; s.shared.wanderer.visits = 3;
      s.shared.wanderer.visit = { ...(s.shared.wanderer.visit ?? {}), at: Date.now(), runId: 1, tier: 4, stock: ids.map((itemId) => ({ itemId, price: W.wandererPrice(itemId), sold: false })) };
      window.__save = JSON.stringify(s); sessionStorage.setItem('c939', window.__save); void key;
    });
    await page.addInitScript(() => { const s = sessionStorage.getItem('c939'); if (s) window.__c939 = s; });
    await page.goto('about:blank'); await page.goto(srv.url);
    await page.evaluate(async () => { const slots = await import('/src/saveSlots.ts'); slots.writeSlotSave(localStorage, JSON.parse(sessionStorage.getItem('c939')), 1); });
    await page.goto(srv.url); await page.getByRole('button', { name: '이어하기' }).click({ timeout: 15000 }); await wait(2500);
    for (let i = 0; i < 3; i++) await page.locator('.bha-confirm .bha-btn, .bha-overlay .bha-btn').filter({ hasText: /^(나중에|닫기|확인|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
    await toMarket(page);
    await page.locator('[data-spot="wanderer"]').click({ timeout: 4000 }); await wait(1200);
    facts.cards = await audit(page); await page.screenshot({ path: path.join(OUT, 'wanderer.png') });
    await page.getByText('3000000').first().click({ timeout: 4000 }); await wait(600);
    facts.detail = await audit(page); await page.screenshot({ path: path.join(OUT, 'detail.png') });
    await page.locator('.bha-itemdialog button').filter({ hasText: '골드 3000000' }).last().click({ timeout: 4000 }); await wait(500);
    facts.after = await page.evaluate(() => document.querySelector('.bha-corner')?.textContent); await page.screenshot({ path: path.join(OUT, 'after.png') });
  } catch (e) { facts.error = String(e.message).slice(0, 400); } finally { await browser.close(); srv.stop(); }
  console.log(JSON.stringify(facts, null, 1));
})();
