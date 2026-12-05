// C.646 proof (GDD 7절 v6.373 속도 두 단계): 1배 PC 844×390.
// 01 상태 화면 — 4단계 호로, 공격속도·블록속도 노력치 최대(능력치 999): 공격속도 '0.50초에 1번' · 블록속도 칸 + 공격속도 칸 상세(능력치만 끝 0.50초 · 능력치 999 + 지금 특성·장비 · 모든 수 끝 0.30초)
// 실행: node scripts/c646-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c646'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  try {
    const page = await browser.newPage(PC);
    page.on('pageerror', (e) => proof.errors.push(e.message));
    await page.goto(`${srv.url}?test=1`);
    await page.evaluate(() => localStorage.clear());
    proof.checks.seed = await page.evaluate(async () => {
      const g = await import('/src/game.ts');
      const slots = await import('/src/saveSlots.ts');
      const tut = await import('/src/engine/tutorial.ts');
      const tm = await import('/src/engine/testMode.ts');
      const evo = await import('/src/engine/evolution/index.ts');
      const store = tm.testStorage(localStorage);
      const now = Date.now();
      const s = g.newSaveData('hollow', now);
      s.name = '호영'; s.gender = 'male'; s.help.tutorialSeen = true;
      for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
      const e = s.evolution;
      e.tierIndex = 3; e.formHistory = ['t2:base', 't3:fire', 'h4:stable']; e.formId = 'h4:stable';
      const base = evo.currentStats(e, 'hollow');
      e.ev.aspd = 999 - base.aspd; e.ev.bspd = 999 - base.bspd;
      s.nest.hunger = 80; s.nest.condition = 90;
      g.checkUnlocks?.(s, now);
      slots.writeSlotSave(store, s, 1);
      slots.touchSlot(store, 1, now);
      const st = evo.currentStats(e, 'hollow');
      return { aspd: st.aspd, bspd: st.bspd };
    });
    await page.goto(`${srv.url}?test=1`);
    await wait(1500);
    const cont = page.getByRole('button', { name: '이어하기' });
    if (await cont.count()) await cont.click({ timeout: 5000 });
    await wait(2500);
    for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
    await page.locator('.bha-room__status').first().click({ timeout: 4000 });
    await wait(1000);
    proof.checks.rows = await page.locator('.bha-statrow').evaluateAll((els) => els.map((el) => el.textContent.replace(/\s+/g, ' ').trim()));
    // 공격속도 칸 상세 열기
    const row = page.locator('.bha-statrow.has-celltip').filter({ hasText: '초에 1번' }).first();
    await row.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await row.locator('.bha-care__celltip').first().click({ timeout: 3000 }).catch((err) => proof.errors.push('tip: ' + String(err).slice(0, 200)));
    await wait(600);
    proof.checks.tip = await page.evaluate(() => [...document.querySelectorAll('[role="dialog"], [role="tooltip"], .bha-infotip__body, .bha-tip')].map((el) => el.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 3));
    await page.screenshot({ path: path.join(OUT, '01-status-speed-cap.png') });
    proof.shots.push('01-status-speed-cap.png');
    await page.close();
  } catch (err) {
    proof.errors.push(String(err).slice(0, 400));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    await browser.close();
    await srv.close?.();
    console.log(JSON.stringify(proof, null, 2));
    process.exit(0);
  }
})();
