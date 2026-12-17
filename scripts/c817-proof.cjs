// C.817 방 발밑 가볍게 [이름][얇은 막대][숫자] — 이전 ' [이름][체력 막대] · 머리 위 상자 = 전투력 + 막대 3줄 캡처 (1배): 사신·호로 · 긴 이름(한글 7자·영문 12자) · 초월자 · 세로 폰 · 온천. 저장 = docs/captures/c817/
// 실행: node scripts/c817-proof.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c817');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  const run = async (name, viewport, setup, after) => {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
    const url = srv.url;
    await page.goto(`${url}?test=1`);
    await page.evaluate(() => localStorage.clear());
    await page.evaluate(setup);
    await page.goto(`${url}?test=1`); await wait(1500);
    await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
    for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
    await wait(400);
    const info = await page.evaluate(() => {
      const hp = document.querySelector('.bha-room__hp'); const nm = document.querySelector('.bha-room__footname');
      const sc = document.querySelector('.bha-room__scene, .bha-room');
      const r = hp?.getBoundingClientRect(); const s = sc?.getBoundingClientRect();
      return { cls: nm?.className, nameRight: nm && s ? Math.round(nm.getBoundingClientRect().right - s.left) : null, hpW: r ? Math.round(r.width) : null, hpBottom: r && s ? Math.round(s.bottom - r.bottom) : null, dx: hp ? getComputedStyle(hp).getPropertyValue('--foot-dx') : null, charW: Math.round(document.querySelector('.bha-char')?.getBoundingClientRect().width ?? 0), name: nm?.textContent, nameW: nm?.scrollWidth, nameClip: nm ? nm.scrollWidth > nm.clientWidth : null, hpL: r && s ? Math.round(r.left - s.left) : null, hpR: r && s ? Math.round(s.right - r.right) : null, boxName: !!document.querySelector('.bha-room__status .bha-room__name') };
    });
    console.log(name, JSON.stringify(info));
    await page.screenshot({ path: path.join(OUT, `${name}.png`) });
    if (after) await after(page);
    await page.close();
  };
  const mk = (fac, nm, extra) => new Function(`return (async () => {
      const tm = await import('/src/engine/testMode.ts');
      const slots = await import('/src/saveSlots.ts');
      const store = tm.testStorage(localStorage);
      const now = Date.now();
      const s = tm.newTestSave('${fac}', now);
      s.name = ${JSON.stringify(nm)}; s.gender = 'male'; s.help.tutorialSeen = true;
      tm.fillAllUnlocked(s, now);
      ${extra === undefined ? "tm.setForm(s, 't3:normal', now);" : extra}
      slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
    })()`);
  try {
    const L = { width: 844, height: 390 };
    await run('01-shinigami-short', L, mk('shinigami', 'dsq'));
    await run('02-hollow-long-hangul', L, mk('hollow', '가나다라마바사'));
    await run('03-shinigami-W12', L, mk('shinigami', 'WWWWWWWWWWWW', "tm.setForm(s, 't3:normal', now); s.rebirth.count = 2;"));
    await run('04-hollow-brute-small', L, mk('hollow', '백련', "s.evolution.look = 'brute';"));
    await run('05-hollow-gillian-big', L, mk('hollow', '길리안왕', "tm.setForm(s, 't2:base', now);"));
    await run('06-shinigami-t1', L, mk('shinigami', '이치', ''));
    await run('07-portrait-hollow', { width: 390, height: 844 }, mk('hollow', '가나다라마바사'));
    await run('08-low-hp', L, mk('shinigami', '혼백', "tm.setForm(s, 't3:normal', now); s.nest.hpFraction = 0.2;"));
    await run('09-spa', L, mk('shinigami', '가나다라마바사'), async (page) => {
      await page.getByRole('button', { name: '월드맵' }).first().click({ timeout: 4000 }); await wait(1200);
      await page.getByRole('button', { name: '온천' }).first().click({ timeout: 4000 }); await wait(2500);
      await page.screenshot({ path: path.join(OUT, '09-spa.png') });
    });
  } catch (e) { errors.push(String(e && e.stack || e)); }
  finally { await browser.close(); srv.stop(); }
  if (errors.length) console.log(errors.join('\n'));
  process.exit(0);
})();
