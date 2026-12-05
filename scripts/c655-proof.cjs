// C.655 proof (GDD 7-2 v6.382 능력치 환산): 1배 PC 844×390 — 사신 한매(일반 공격 없음) 상태 화면 환산 줄 · 공격속도 칸 상세 · 무기 손잡이 상세 · 비교용 일반 몸(줄 없음).
// 실행: node scripts/c655-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c655'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => proof.errors.push(e.message));
    await page.goto(srv.url);
    const load = async (formId, prev) => {
      await page.goto(srv.url);
      await page.evaluate(() => localStorage.clear());
      await page.evaluate(async ([formId, prev]) => {
        const g = await import('/src/game.ts');
        const tut = await import('/src/engine/tutorial.ts');
        const slots = await import('/src/saveSlots.ts');
        const now = Date.now();
        const s = g.newSaveData('shinigami', now);
        s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
        for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
        s.evolution.tierIndex = 3; s.evolution.formHistory = ['t2:base', prev, formId]; s.evolution.formId = formId;
        s.evolution.ev = { ...s.evolution.ev, aspd: 300 };
        s.shared.unlocks = { ...(s.shared.unlocks ?? {}), gear: now, weapon: now };
        s.shared.tradeCoins = 3000; s.shared.refineStones = 24;
        s.weapon = { parts: { handle: 6, guard: 3, blade: 6, engrave: 1 }, engraves: [null] };
        slots.writeSlotSave(localStorage, s, 1);
        slots.touchSlot(localStorage, 1, now);
      }, [formId, prev]);
      await page.goto(srv.url);
      await wait(1500);
      await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 });
      await wait(2500);
    };
    const shot = async (name) => { await page.screenshot({ path: path.join(OUT, name) }); proof.shots.push(name); };
    const statusPage = async () => {
      await page.getByRole('button', { name: '상태' }).first().click({ timeout: 4000 });
      await wait(900);
      return page.evaluate(() => {
        const n = document.querySelector('[data-stat-convert]');
        return { note: n ? n.textContent.trim() : null, visible: !!n && n.getBoundingClientRect().bottom <= window.innerHeight && n.getBoundingClientRect().height > 0 };
      });
    };
    // ① 한매 (사신 h4:restraint — 일반 공격 없음)
    await load('h4:restraint', 't3:water');
    proof.checks.hanmaeStatus = await statusPage();
    await shot('01-status-convert.png');
    const row = page.locator('[aria-label="능력치"] .has-celltip').filter({ has: page.locator('[data-real="aspd"]') }).first();
    await row.locator('.bha-info').click({ timeout: 3000 });
    await wait(500);
    proof.checks.aspdTip = await page.evaluate(() => (document.querySelector('.bha-pop')?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 200));
    await shot('02-aspd-detail.png');
    await page.keyboard.press('Escape');
    await load('h4:restraint', 't3:water');
    await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 });
    await wait(700);
    await page.locator('.bha-chest-page .bha-lcdpage__aside [role="tab"]', { hasText: '무기' }).first().click();
    await wait(600);
    await page.locator('.bha-wpslot[data-part="handle"]').click();
    await wait(400);
    proof.checks.handle = await page.evaluate(() => (document.querySelector('.bha-hgdetail')?.textContent ?? '').replace(/\s+/g, ' ').trim());
    await shot('03-weapon-handle-convert.png');
    // ② 비교: 일반 몸(물 물리) — 환산 줄 없음
    await load('t4:water:physical', 't3:water');
    proof.checks.normalStatus = await statusPage();
    await shot('04-status-normal.png');
  } catch (e) {
    proof.errors.push(String(e && e.stack || e));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
  }
})();
