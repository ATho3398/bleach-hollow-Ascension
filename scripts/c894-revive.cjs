// C.894 부활 확인 창 (GDD 3-6·14절 v6.605) 캡처 (1배) + 창 글자 기록. 저장 = docs/captures/c894/
// 화면: 사망 이유 2가지(빈사 시간 초과 · 빈사 중 탑 전투 패배 = 체력 0) × PC 844×390 · 폰 796×384(터치). 교감도 바꿔 % 확인(50% · 40%)
// 실행: node scripts/c894-revive.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c894');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const MODES = { pc: { viewport: { width: 844, height: 390 }, touch: false }, phone: { viewport: { width: 796, height: 384 }, touch: true } };

const mk = (fac, bond, death) => new Function(`return (async () => {
  const tm = await import('/src/engine/testMode.ts');
  const slots = await import('/src/saveSlots.ts');
  const store = tm.testStorage(localStorage);
  const now = Date.now();
  const s = tm.newTestSave('${fac}', now);
  s.name = '백련'; s.gender = 'male';
  s.help.tutorialSeen = true; tm.fillAllUnlocked(s, now); tm.setForm(s, 't3:normal', now);
  s.nest.dead = true; s.nest.collapsed = true; s.nest.bond = ${bond};
  s.runLog.vitals.push({ at: now, factionId: '${fac}', bond: ${bond}, kind: 'death', ${death} });
  slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
})()`);

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  const rows = {};
  const run = async (key, mode, setup) => {
    const m = MODES[mode];
    const ctx = await browser.newContext({ viewport: m.viewport, isMobile: m.touch, hasTouch: m.touch, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`${key}: ${e.message}`));
    await page.goto(`${srv.url}?test=1`);
    await page.evaluate(() => localStorage.clear());
    await page.evaluate(setup);
    await page.goto(`${srv.url}?test=1`); await wait(1500);
    await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }).catch(() => {}); await wait(2500);
    for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
    await wait(400);
    await page.locator('.bha-room__revive').click();
    await wait(500);
    rows[key] = await page.evaluate(() => {
      const d = document.querySelector('.bha-confirm .bha-modal');
      if (!d) return null;
      const t = (q) => [...d.querySelectorAll(q)].map((e) => e.textContent.trim());
      const vis = (e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0; };
      const box = d.getBoundingClientRect();
      return {
        title: t('.bha-modal__title')[0], body: t('.bha-modal__body')[0], label: t('.bha-riskexplain__label')[0], lines: t('.bha-riskexplain__list li'),
        buttons: t('.bha-modal__actions button'), focus: document.activeElement?.textContent?.trim() ?? '',
        allVisible: [...d.querySelectorAll('.bha-modal__title, .bha-modal__body, .bha-riskexplain__label, li, button')].every(vis),
        inside: box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight,
      };
    });
    console.log(key, JSON.stringify(rows[key]));
    await page.screenshot({ path: path.join(OUT, `${key}.png`) });
    await ctx.close();
  };
  try {
    await run('time-pc', 'pc', mk('hollow', 20, 'hours: 30'));
    await run('time-phone', 'phone', mk('shinigami', 20, 'hours: 30'));
    await run('hp-pc', 'pc', mk('hollow', 60, "cause: 'defeat', where: 'tower'"));
    await run('hp-phone', 'phone', mk('shinigami', 60, "cause: 'defeat', where: 'tower'"));
  } catch (e) { errors.push(String((e && e.stack) || e)); }
  finally { await browser.close(); srv.stop(); }
  fs.writeFileSync(path.join(OUT, 'dialog.json'), JSON.stringify(rows, null, 2));
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
})();
