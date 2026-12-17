// C.896 proof: ① 잠긴 '가져갈 타일' = 칸 5개 대신 가로 바 하나 + 자물쇠 + '2단계 도달 후 해금' (스토리 스테이지 창, 타일 잠김)
// ② 골드 설명 = '다양한 용도에 사용되는 기본 재화' (보상 칸 말풍선). 캡처 1배 PC 844×390 · 폰 796×384. 실행: node scripts/c896-proof.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c896');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function boot(page, url, fid) {
  const base = `${url}?test=1`;
  await page.goto(base);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ({ fid }) => {
    const slots = await import('/src/saveSlots.ts');
    const tm = await import('/src/engine/testMode.ts');
    const now = Date.now();
    const store = tm.testStorage(localStorage);
    const s = tm.newTestSave(fid, now);
    tm.testClearChapters(s, 1);
    s.tiles.unlocked = false;
    s.name = '검수'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const k of Object.keys(s.help.guides || {})) s.help.guides[k] = 'done';
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, { fid });
  await page.goto(base); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 8000 }); await wait(2000);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
  await page.locator('.bha-prop--outside').first().click(); await wait(2500);
}

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { errors: [], runs: {} };
  for (const [dev, vp] of [['pc', { width: 844, height: 390 }], ['phone', { width: 796, height: 384 }]]) {
    const fid = 'hollow';
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => proof.errors.push(`${dev}: ${e.message}`));
    const run = {};
    try {
      await boot(page, srv.url, fid);
      await page.locator('.bha-worldmap [data-place="adventure"]').click(); await wait(2500);
      await page.locator('.bha-chmap__node:not([disabled])').first().click(); await wait(800);
      await page.evaluate(() => document.activeElement && document.activeElement.blur());
      run.lock = await page.evaluate(() => {
        const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; };
        const bar = document.querySelector('.bha-chmap__dialog [data-tile-lock]');
        return { bar: r(bar), text: bar?.textContent.trim(), icon: !!bar?.querySelector('svg'), slots: document.querySelectorAll('.bha-chmap__dialog [data-tile-slot]').length, autoText: document.querySelector('.bha-chmap__dialog [data-auto-run-lock]')?.textContent.trim() };
      });
      await page.screenshot({ path: path.join(OUT, `01-tiles-locked-${dev}.png`) });
      await page.locator('[data-stage-close]').click(); await wait(400);
      // ② 골드 보상 칸 말풍선 (실제 rewardItemOf·rewardGrid 부품)
      await page.evaluate(async () => {
        const ri = await import('/src/ui/rewardItems.ts');
        const rg = await import('/src/ui/bha/rewardGrid.ts');
        const cd = await import('/src/ui/confirmDialog.ts');
        const { getFaction } = await import('/src/data/factions/index.ts');
        const f = getFaction('hollow');
        const grid = rg.rewardGrid(ri.rewardItemsOf(f, null, [{ kind: 'gold', n: 500 }, { kind: 'jade', n: 1 }]));
        cd.confirmDialog({ title: '보상', content: grid, onYes: () => {} });
      });
      await wait(500);
      await page.locator('.bha-rewards__cell').first().click(); await wait(400);
      run.gold = await page.evaluate(() => document.querySelector('.bha-rewardtip')?.textContent.trim());
      await page.screenshot({ path: path.join(OUT, `02-gold-desc-${dev}.png`) });
    } catch (e) { proof.errors.push(`${dev}: ${e.message}`); }
    proof.runs[dev] = run;
    await ctx.close();
  }
  await browser.close();
  srv.stop();
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(proof, null, 1));
})();
