// C.982 proof (GDD 8-3): 가방 [블록] 탭 — 흐린 노멀 자리 · 덮어씀 · 착용 불가 · 메인 잠금 칸 · 빈 블록 · 등장 확률 전→후. 실제로 눌러 끼우고 뺀다. 실행: node scripts/c982-proof.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(__dirname, '../docs/captures/c982');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const CASES = [
  { key: 't1-empty', fid: 'shinigami', form: null, tier: 0, fill: [], own: ['t-water-b'], blank: false },
  { key: 't3', fid: 'hollow', form: 't3:fire', tier: 2, fill: ['t-fire-a', 't-water-c', 't-earth-b', 't-thunder-c'], own: ['t-blood'], blank: true },
  { key: 't4-fire', fid: 'hollow', form: 't4:fire:physical', tier: 3, fill: ['t-water-b', 't-earth-c', 't-thunder-a'], own: ['t-blood'], blank: true },
  { key: 't4-normal', fid: 'shinigami', form: 't4:normal:physical', tier: 3, fill: ['t-fire-a', 't-water-c'], own: ['t-earth-a', 't-thunder-b'], blank: true },
];
async function boot(page, url, c) {
  const base = `${url}?test=1`;
  await page.goto(base);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async (c) => {
    const slots = await import('/src/saveSlots.ts');
    const tm = await import('/src/engine/testMode.ts');
    const ab = await import('/src/engine/absorb/index.ts');
    const kit = await import('/src/game/kit.ts');
    const now = Date.now();
    const store = tm.testStorage(localStorage);
    const s = tm.newTestSave(c.fid, now);
    s.name = '검수'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const k of Object.keys(s.help.guides || {})) s.help.guides[k] = 'done';
    s.evolution.tierIndex = c.tier; s.evolution.formId = c.form;
    s.build = ab.newBuild();
    if (!c.blank) delete s.shared.blankBlock; else s.shared.blankBlock = now;
    kit.syncTrackFormMain(s);
    for (const id of c.fill) ab.gainTrait(s.build, id);
    for (const id of c.own) ab.gainTrait(s.build, id, 'owned');
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, c);
  await page.goto(base); await wait(1200);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 8000 }); await wait(1800);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
  await page.locator('[data-prop=chest]').first().click(); await wait(900);
  await page.getByRole('tab', { name: /블록/ }).first().click(); await wait(500);
}
const cells = (page) => page.evaluate(() => [...document.querySelectorAll('.bha-sgcell')].map((e) => ({ kind: e.dataset.kind, label: e.getAttribute('aria-label'), text: e.innerText.replace(/\n/g, '|'), over: [...e.querySelectorAll('.bha-sgcell__name, .bha-sgcell__enh')].some((x) => x.scrollWidth > x.clientWidth + 1), clip: e.scrollHeight > e.clientHeight + 1 })));
(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { errors: [], runs: {} };
  await Promise.all(CASES.map(async (c) => {
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => proof.errors.push(`${c.key}: ${e.message}`));
    const r = (proof.runs[c.key] = {});
    try {
      await boot(page, srv.url, c);
      r.start = await cells(page);
      await page.screenshot({ path: path.join(OUT, `${c.key}-1.png`) });
      await page.locator(`[data-trait="${c.own[0]}"]`).click(); await wait(400);
      r.detail = await page.locator('.bha-itemdialog').innerText();
      if (c.key !== 't3') await page.screenshot({ path: path.join(OUT, `${c.key}-2-detail.png`) });
      await page.getByRole('button', { name: '칸 고르기' }).click(); await wait(400);
      r.held = await cells(page);
      if (c.key === 't4-normal') await page.screenshot({ path: path.join(OUT, `${c.key}-3-held.png`) });
      await page.locator('.bha-sgcell.is-target').first().click(); await wait(400);
      r.placed = await cells(page);
      await page.locator('[data-item="blank"]').click(); await wait(400);
      r.blank = await page.locator('.bha-itemdialog').innerText();
      if (c.blank) {
        await page.getByRole('button', { name: '칸 고르기' }).click(); await wait(300);
        await page.locator('.bha-sgcell.is-target').nth(1).click(); await wait(400);
        r.withBlank = await cells(page);
        await page.screenshot({ path: path.join(OUT, `${c.key}-4-blank.png`) });
        const lock = page.locator('.bha-sgcell--locked').first();
        if (await lock.count()) { await lock.click(); await wait(300); r.lock = await page.locator('.bha-itemdialog').innerText(); await page.keyboard.press('Escape'); await wait(300); }
        await page.locator('.bha-sgcell--blank').click(); await wait(300);
        await page.getByRole('button', { name: '빼기' }).click(); await wait(300);
        r.removed = (await cells(page)).filter((x) => x.kind === 'blank').length;
      } else await page.screenshot({ path: path.join(OUT, `${c.key}-3-cond.png`) });
    } catch (e) { proof.errors.push(`${c.key}: ${e.message.slice(0, 400)}`); }
    await ctx.close();
  }));
  await browser.close();
  srv.stop();
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  for (const [k, r] of Object.entries(proof.runs)) for (const [kk, v] of Object.entries(r)) console.log(k, kk, Array.isArray(v) ? '\n  ' + v.map((x) => `${x.kind} | ${x.text}${x.over ? ' [잘림]' : ''}${x.clip ? ' [넘침]' : ''}`).join('\n  ') : JSON.stringify(v));
  console.log(proof.errors);
})();
