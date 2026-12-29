// 블록 교체 규칙 실측 (GDD 8-3, C.996): 방 상태 화면 → 진짜 모험 첫 흡수 — 노멀 블록과 교체되는지 · 모험 중 블록 칸이 늘 차 있는지. 1단계 새 몸(호로) / 4단계 노멀 + 빈 블록(사신). 실행: OUT=c<번호> node scripts/block-absorb-proof.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(__dirname, '../docs/captures', process.env.OUT || 'c996');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const CASES = [{ key: 't1', fid: 'hollow', form: null, tier: 0 }, { key: 't4n', fid: 'shinigami', form: 't4:normal:physical', tier: 3 }];
(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  await Promise.all(CASES.map(async (c) => {
    const page = await (await browser.newContext({ viewport: { width: 844, height: 390 } })).newPage();
    const errors = [], log = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${srv.url}?test=1`);
    await page.evaluate(async (c) => {
      localStorage.clear();
      const slots = await import('/src/saveSlots.ts'), tm = await import('/src/engine/testMode.ts'), ab = await import('/src/engine/absorb/index.ts'), kit = await import('/src/game/kit.ts');
      const now = Date.now(), store = tm.testStorage(localStorage), s = tm.newTestSave(c.fid, now);
      s.name = '검수'; s.gender = 'male'; s.help.tutorialSeen = true;
      for (const k of Object.keys(s.help.guides || {})) s.help.guides[k] = 'done';
      s.evolution.tierIndex = c.tier; s.evolution.formId = c.form;
      s.build = ab.newBuild();
      kit.syncTrackFormMain(s);
      if (c.tier) { s.shared.blankBlock = now; ab.setBlank(s.build, 3); }
      slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
    }, c);
    await page.goto(`${srv.url}?test=1`); await wait(1200);
    await page.getByRole('button', { name: '이어하기' }).click({ timeout: 8000 }); await wait(1800);
    for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
    log.push('방 ' + await page.evaluate(() => document.body.innerText.match(/공격 분류[^\n]*/)?.[0] ?? '-'));
    await page.locator('[data-prop=outside]').first().click(); await wait(900);
    await page.locator('[data-place=adventure]').first().click(); await wait(2300);
    await page.keyboard.press('Enter'); await wait(900);
    await page.locator('.bha-chmap__node:not([disabled])').first().click(); await wait(700);
    await page.locator('.bha-chmap__dialog [data-sc="go"]').click(); await wait(1800);
    let step = '';
    const t0 = Date.now();
    while (Date.now() - t0 < (Number(process.env.T) || 60000)) {
      const st = await page.evaluate(() => ({
        absorb: !!document.querySelector('.bha-absorbv2, [data-absorb-go]'),
        hud: [...document.querySelectorAll('.bha-exp__slots')].map((e) => e.innerHTML.replace(/<svg.*?svg>/g, '').slice(0, 500)),
        text: document.querySelector('.bha-absorbv2')?.innerText.replace(/\s+/g, ' ').slice(0, 400) ?? '',
      }));
      const k = JSON.stringify(st);
      if (k !== step) { log.push(k); step = k; }
      if (st.absorb) {
        if (!log.shot) { log.shot = 1; await page.screenshot({ path: path.join(OUT, `absorb-${c.key}-1.png`) }); }
        const go = page.locator('[data-absorb-go]').first();
        if (await go.count()) { await go.click({ timeout: 800 }).catch(() => {}); await wait(700); }
        const cand = page.locator('[data-cand]').first();
        if (await cand.count()) { if (log.shot < 2) { log.shot = 2; await page.screenshot({ path: path.join(OUT, `absorb-${c.key}-2.png`) }); } await cand.click({ timeout: 800 }).catch(() => {}); await wait(500); }
        for (const n of [/^고르기/, /^확인$/, /^다음$/, /^계속$/]) await page.getByRole('button', { name: n }).first().click({ timeout: 250 }).catch(() => {});
        log.done = 1;
      } else if (log.done) { await wait(900); await page.screenshot({ path: path.join(OUT, `absorb-${c.key}-3.png`) }); const h = await page.evaluate(() => [...document.querySelectorAll('.bha-exp__slots')].map((e) => e.innerText + ' ' + (e.getAttribute('aria-label') ?? e.title))); log.push('끝 ' + JSON.stringify(h)); break; }
      else { await page.mouse.click(700, 330); await wait(160); const p = await page.evaluate(() => { const b = [...document.querySelectorAll('button')].filter((x) => x.getClientRects().length && !x.disabled).find((x) => /^(다음|계속|닫기|결과 보기|흡수하러 가기|직진|왼쪽|오른쪽)/.test(x.textContent.trim()) || /하러 가기$/.test(x.textContent.trim())); if (b) b.click(); return b?.textContent; }); if (p) log.push('버튼 ' + p); }
    }
    console.log(c.key, log.join('\n  ').slice(0, 3500), errors);
  }));
  await browser.close(); srv.stop();
})();
