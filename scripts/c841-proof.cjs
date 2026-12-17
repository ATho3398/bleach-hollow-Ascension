// C.841 방 발밑 한 줄 [이름][짧은 체력 막대] 자리·폭 측정 + 홈 소모품(에너지 드링크) 사용 → 피곤 풀림(1분 틱 뒤에도) 캡처 (1배). 저장 = docs/captures/c841/
// 실행: node scripts/c841-proof.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c841');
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
    const sc = document.querySelector('.bha-room__scene, .bha-room')?.getBoundingClientRect();
    const hp = document.querySelector('.bha-room__hp')?.getBoundingClientRect();
    const bar = document.querySelector('.bha-room__hp .bha-meter__track')?.getBoundingClientRect();
    const nm = document.querySelector('.bha-room__hp .bha-room__footname');
    const val = document.querySelector('.bha-room__hp .bha-meter__value');
    const r = (v) => Math.round(v);
    return { name: nm?.textContent, nameW: nm ? r(nm.getBoundingClientRect().width) : null, nameCut: nm ? nm.scrollWidth > nm.clientWidth : null,
      barX: bar && hp ? r(bar.left - hp.left) : null, barW: bar ? r(bar.width) : null, barH: bar ? r(bar.height) : null, barTop: bar && hp ? r(bar.top - hp.top) : null,
      nameTop: nm && hp ? r(nm.getBoundingClientRect().top - hp.top) : null,
      rowW: hp ? r(hp.width) : null, val: val?.textContent, valTextW: val ? (() => { const g = document.createRange(); g.selectNodeContents(val); return r(g.getBoundingClientRect().width); })() : null,
      sceneX: bar && sc ? r(bar.left - sc.left) : null,
      status: document.querySelector('.bha-room__status')?.textContent.replace(/\s+/g, ' ').trim() };
  });
  const mk = (fac, nm, extra) => new Function(`return (async () => {
      const tm = await import('/src/engine/testMode.ts');
      const slots = await import('/src/saveSlots.ts');
      const store = tm.testStorage(localStorage);
      const now = Date.now();
      const s = tm.newTestSave('${fac}', now);
      s.name = ${JSON.stringify(nm)}; s.gender = 'male'; s.help.tutorialSeen = true;
      tm.fillAllUnlocked(s, now);
      tm.setForm(s, 't3:normal', now);
      ${extra ?? ''}
      slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
    })()`);
  try {
    // 측정만 (캡처 안 함): 이름 1자 / 8자(영문), 체력 1자리 / 4자리
    for (const [k, fac, nm, extra] of [
      ['name1', 'hollow', '가', ''], ['name8', 'hollow', 'ABCDEFGH', ''], ['name7hangul', 'hollow', '가나다라마바사', ''],
      ['hp1digit', 'shinigami', '혼백', 'tm.setCustomStats(s, { hp: 9 }); s.nest.hpFraction = 0.3;'], ['hp4digit', 'shinigami', '혼백', 'tm.setCustomStats(s, { hp: 9999 });'],
    ]) {
      const page = await open(k, mk(fac, nm, extra));
      rows[k] = await measure(page);
      console.log(k, JSON.stringify(rows[k]));
      await page.close();
    }
    // 캡처 1·2: 호로 홈 · 사신 홈
    for (const [file, fac, nm] of [['01-hollow-home', 'hollow', '가나다라마바사'], ['02-shinigami-home', 'shinigami', '이치']]) {
      const page = await open(file, mk(fac, nm));
      rows[file] = await measure(page);
      await page.screenshot({ path: path.join(OUT, `${file}.png`) });
      await page.close();
    }
    // 캡처 3·4: 피곤(컨디션 20 — 문턱 아래 그대로) → [소모품] 에너지 드링크 → 2분 뒤(1분 틱 2번)에도 피곤 없음
    const ail = "s.nest.condition = 20; s.nest.tired = true; s.nest.lastTickMs = now; s.shared.items['med-energy'] = 2;";
    const page = await open('ail', mk('hollow', '백련', ail), true);
    rows.before = await measure(page);
    await page.screenshot({ path: path.join(OUT, '03-tired-before.png') });
    await page.getByRole('button', { name: /^소모품/ }).first().click({ timeout: 4000 }); await wait(600);
    await page.getByText('에너지 드링크').first().click({ timeout: 4000 }); await wait(400);
    await page.getByRole('button', { name: /^사용/ }).first().click({ timeout: 1500 }).catch(() => {});
    await wait(1500);
    await page.getByRole('button', { name: /^소모품/ }).first().click({ timeout: 2000 }).catch(() => {}); await wait(400);
    await page.clock.fastForward('02:00'); await wait(1500);
    for (let i = 0; i < 3; i++) await page.getByRole('button', { name: /^(확인|닫기)$/ }).first().click({ timeout: 300 }).catch(() => {});
    rows.after = await measure(page);
    await page.screenshot({ path: path.join(OUT, '04-tired-after-use.png') });
    await page.close();
    console.log('before', JSON.stringify(rows.before)); console.log('after', JSON.stringify(rows.after));
  } catch (e) { errors.push(String(e && e.stack || e)); }
  finally { await browser.close(); srv.stop(); }
  fs.writeFileSync(path.join(OUT, 'measure.json'), JSON.stringify(rows, null, 2));
  if (errors.length) console.log(errors.join('\n'));
  process.exit(0);
})();
