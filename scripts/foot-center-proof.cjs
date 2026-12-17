// C.841 방 발밑 한 줄 [이름][짧은 체력 막대] 자리·폭 측정 + 홈 소모품(에너지 드링크) 사용 → 피곤 풀림(1분 틱 뒤에도) 캡처 (1배). 저장 = docs/captures/c872-foot/
// 실행: node scripts/foot-center-proof.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c872-foot');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  const rows = {};
  const open = async (name, setup, clock) => {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
    if (clock) await page.clock.install();
    await page.goto(`${srv.url}?test=1`);
    await page.evaluate(() => localStorage.clear());
    await page.evaluate(setup);
    await page.goto(`${srv.url}?test=1`); await wait(1500);
    await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
    for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
    await wait(400);
    return page;
  };
  const measure = (page) => page.evaluate(() => {
    const hp = document.querySelector('.bha-room__hp');
    const ch = document.querySelector('.bha-room .bha-char, .bha-char');
    const nm = hp?.querySelector('.bha-room__footname');
    const bar = hp?.querySelector('.bha-meter__track');
    if (!hp || !ch || !bar) return null;
    const cr = ch.getBoundingClientRect(), br = bar.getBoundingClientRect();
    const nr = nm && getComputedStyle(nm).display !== 'none' ? nm.getBoundingClientRect() : null;
    const left = nr ? nr.left : br.left;
    const dx = parseFloat(getComputedStyle(hp).getPropertyValue('--foot-dx')) || 0;
    const footX = cr.left + cr.width / 2 + dx;
    const r = (v) => Math.round(v * 10) / 10;
    return { name: nm?.textContent ?? '', nameW: nr ? r(nr.width) : 0, gapNameBar: nr ? r(br.left - nr.right) : null, barW: r(br.width),
      groupCenter: r((left + br.right) / 2), charCenter: r(cr.left + cr.width / 2), footDx: dx, footX: r(footX), off: r((left + br.right) / 2 - footX) };
  });
  const mk = (fac, nm, extra, form = 't3:normal') => new Function(`return (async () => {
      const tm = await import('/src/engine/testMode.ts');
      const slots = await import('/src/saveSlots.ts');
      const store = tm.testStorage(localStorage);
      const now = Date.now();
      const s = tm.newTestSave('${fac}', now);
      s.name = ${JSON.stringify(nm)}; s.gender = 'male'; s.help.tutorialSeen = true;
      tm.fillAllUnlocked(s, now);
      tm.setForm(s, '${form}', now);
      ${extra ?? ''}
      slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
    })()`);
  try {
    const cases = [
      ['hollow-t1-short', 'hollow', '가', 't1:normal'], ['hollow-t3-long', 'hollow', '가나다라마바사', 't3:normal'], ['hollow-t3-mid', 'hollow', '백련', 't3:normal'],
      ['shinigami-t1-mid', 'shinigami', '이치', 't1:normal'], ['shinigami-t3-latin', 'shinigami', 'ABCDEFGH', 't3:normal'], ['shinigami-noname', 'shinigami', '', 't3:normal'],
    ];
    for (const [k, fac, nm, form] of cases) {
      const page = await open(k, mk(fac, nm, '', form));
      rows[k] = await measure(page);
      console.log(k, JSON.stringify(rows[k]));
      if (k === 'hollow-t3-mid') await page.screenshot({ path: path.join(OUT, '01-hollow-home.png') });
      if (k === 'shinigami-t1-mid') await page.screenshot({ path: path.join(OUT, '02-shinigami-home.png') });
      await page.close();
    }
  } catch (e) { errors.push(String(e && e.stack || e)); }
  finally { await browser.close(); srv.stop(); }
  fs.writeFileSync(path.join(OUT, 'measure.json'), JSON.stringify(rows, null, 2));
  if (errors.length) console.log(errors.join('\n'));
  process.exit(0);
})();
