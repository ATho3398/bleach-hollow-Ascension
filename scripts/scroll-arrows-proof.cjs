// 스토리 챕터 목록 줄바꿈 · 스크롤 화살표 · 끌어서 넘기기 실측 (사용자 2026-12-22, GDD 14절 '스크롤').
// 사용: URL=http://localhost:5311/ OUT=<폴더> node scripts/scroll-arrows-proof.cjs [land|port|pc2]
const { chromium } = require('playwright');
const fs = require('node:fs');
const URL_ = process.env.URL || 'http://localhost:5311/';
const OUT = process.env.OUT || 'docs/layouts/scroll-arrows';
const MODES = { land: { viewport: { width: 844, height: 390 } }, pc2: { viewport: { width: 1700, height: 800 } }, port: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } };
const which = process.argv[2] ? [process.argv[2]] : Object.keys(MODES);
fs.mkdirSync(OUT, { recursive: true });
const res = {};
const ok = (m, k, v, info = '') => { (res[m] ??= []).push([!!v, k, info]); console.log(`${v ? 'OK  ' : 'FAIL'} [${m}] ${k} ${info}`); };

async function run(browser, mode, faction) {
  const m = `${mode}-${faction}`;
  const ctx = await browser.newContext({ ...MODES[mode], deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  page.on('pageerror', (e) => ok(m, '페이지 오류', false, e.message.slice(0, 160)));
  await page.goto(URL_ + '?test=1');
  await page.evaluate(async ({ faction, pc2 }) => {
    localStorage.clear();
    if (pc2) localStorage.setItem('bha-view-scale', '2');
    const slots = await import('/src/saveSlots.ts');
    const tm = await import('/src/engine/testMode.ts');
    const { CHAPTERS } = await import('/src/data/adventure/index.ts');
    const w = await import('/src/engine/wanderer.ts');
    const now = Date.now(), store = tm.testStorage(localStorage), s = tm.newTestSave(faction, now);
    s.name = '흑월참마검사왕'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const k of Object.keys(s.help.guides || {})) s.help.guides[k] = 'done';
    s.shared.tradeCoins = 9999999; s.shared.jade = 3000000;
    const adv = s.adventure ?? s.shared.adventure;
    for (const c of CHAPTERS) for (const st of c.stages) adv.cleared[st.id] = 3;
    s.shared.wanderer = { met: true, visit: { at: now, runId: 1, tier: 4, stock: w.rollWandererStock(4, Math.random) } };
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, { faction, pc2: mode === 'pc2' });
  const port = mode === 'port';
  const shot = (n) => page.screenshot({ path: `${OUT}/${m}-${n}.png` });
  const room = async () => {
    await page.goto(URL_ + '?test=1');
    await page.getByRole('button', { name: '이어하기' }).click();
    await page.locator('.bha-lcd .bha-room').first().waitFor({ state: 'attached' }).catch(async (e) => { await shot('err-room'); throw e; });
    await page.waitForTimeout(900);
  };
  const rect = (sel, i = 0) => page.locator(sel).nth(i).evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; });
  const scroll = (sel) => page.locator(sel).first().evaluate((e) => ({ x: Math.round(e.scrollLeft), y: Math.round(e.scrollTop), mx: e.scrollWidth - e.clientWidth, my: e.scrollHeight - e.clientHeight }));
  const arrows = () => page.evaluate(() => [...document.querySelectorAll('.bha-lcd .bha-more')].filter((e) => !e.hidden && e.getClientRects().length).map((e) => e.className.match(/bha-more--(\w+)/)?.[1]).sort().join(','));
  const cdp = port ? await ctx.newCDPSession(page) : null;
  /** 기기 안 방향(dx,dy)으로 끈다 — 세로 폰(90° 회전)은 화면 좌표로 바꿔서 손가락으로 */
  const drag = async (at, dx, dy) => {
    if (!port) {
      const k = mode === 'pc2' ? 1.9 : 1;
      await page.mouse.move(at.x, at.y); await page.mouse.down();
      for (let i = 1; i <= 8; i++) await page.mouse.move(at.x + (dx * k * i) / 8, at.y + (dy * k * i) / 8);
      await page.mouse.up();
    } else {
      const sx = -dy, sy = dx; // 시계 방향 90°: 기기 오른쪽 = 화면 아래, 기기 아래 = 화면 왼쪽
      const p = (i) => [{ x: at.x + (sx * i) / 10, y: at.y + (sy * i) / 10 }];
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: p(0) });
      for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: p(i) }); await page.waitForTimeout(16); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
    await page.waitForTimeout(700);
  };
  const press = (at) => (port ? page.touchscreen.tap(at.x, at.y) : page.mouse.click(at.x, at.y));
  const go = async (sel, ms) => { await page.locator(sel).first().click(); await page.waitForTimeout(ms); };

  // ① 챕터 목록
  await room();
  await go('.bha-prop--outside', 700); await go('.bha-worldmap [data-place="adventure"]', 2000);
  await page.locator('.bha-lcd').getByRole('button', { name: '챕터 선택' }).click(); await page.waitForTimeout(600);
  const rows = await page.locator('.bha-chmap__chrow').evaluateAll((els) => els.map((e) => { const c = e.querySelector('.bha-chmap__chcount'); const r = document.createRange(); r.selectNodeContents(c); return { t: c.textContent, h: e.offsetHeight, lines: r.getClientRects().length, end: c.offsetLeft + c.offsetWidth, over: c.scrollWidth - c.clientWidth, name: [...e.querySelectorAll('b, small')].some((x) => x.offsetHeight > 24) }; }));
  ok(m, '챕터 줄: 모두 한 줄 · 높이 같음 · 숫자 끝 같음', rows.every((r) => r.lines === 1 && r.over <= 0 && !r.name) && new Set(rows.map((r) => r.h)).size === 1 && new Set(rows.map((r) => r.end)).size === 1, JSON.stringify(rows.map((r) => [r.t, r.h, r.end])));
  await shot('1-chapters');
  if (process.env.DBG) console.log(await page.evaluate(() => [...document.querySelectorAll('.bha-chmap__chbox, .bha-confirm .bha-more, .bha-confirm .bha-modal, .bha-chmap__chbox .bha-chmap__chrow:nth-child(7), .bha-chmap__chbox .bha-chmap__chrow:nth-child(7) *')].map((e) => { const r = e.getBoundingClientRect(); return `${e.className} ${[r.left, r.top, r.right, r.bottom].map(Math.round)} ${e.getAttribute('style') || ''} z${getComputedStyle(e).zIndex} ${getComputedStyle(e).position}`; }).join('\n')));
  const cb = await scroll('.bha-chmap__chbox');
  if (cb.my > 2) {
    ok(m, '챕터 목록 처음 = 아래 화살표만', (await arrows()) === 'down', await arrows());
    await drag(await rect('.bha-chmap__chrow', 2), 0, -90);
    const a = await scroll('.bha-chmap__chbox');
    ok(m, '챕터 목록 세로 끌기 · 창 그대로', a.y > 40 || a.y === a.my, JSON.stringify(a));
    ok(m, '끈 뒤 챕터가 골라지지 않음', await page.locator('.bha-chmap__chbox').isVisible());
    await page.locator('.bha-chmap__chbox').evaluate((e) => { e.scrollTop = 99999; }); await page.waitForTimeout(700);
    ok(m, '끝까지 = 위 화살표만', (await arrows()) === 'up', await arrows());
    await shot('2-chapters-end');
  }

  // ② 우라하라 상점
  await room();
  await go('.bha-prop--outside', 700); await go('.bha-worldmap [data-place="market"]', 2000); await go('.bha-market [data-spot="wanderer"]', 900);
  const G = '.bha-shop .bha-itemgrid', C = `${G} > .bha-itemcard`;
  ok(m, '상점 처음 = 오른쪽 화살표만', (await arrows()) === 'right', await arrows());
  await shot('3-shop');
  await drag(await rect(C, 2), -200, 0);
  const s1 = await scroll(G);
  ok(m, '카드 위에서 왼쪽으로 끌면 오른쪽 내용', s1.x > 100, JSON.stringify(s1));
  ok(m, '끈 뒤 상세 창 안 열림', !(await page.locator('.bha-itemdialog').count()));
  const mid = await arrows();
  ok(m, '가운데 = 양쪽 화살표(끝이면 왼쪽만)', mid === (s1.mx - s1.x > 2 ? 'left,right' : 'left'), mid);
  await shot('4-shop-dragged');
  for (let i = 0; i < 4; i++) await drag(await rect(G), -260, 0); // 보이는 칸 가운데(카드 위)를 잡는다
  const s2 = await scroll(G);
  if (process.env.DBG) console.log(await page.locator(G).evaluate((e) => { const cs = getComputedStyle(e); const o = [cs.scrollPaddingInlineEnd, cs.scrollSnapType, e.clientWidth, e.scrollWidth, ...[...e.children].map((c) => [c.offsetLeft, c.offsetWidth, getComputedStyle(c).scrollSnapAlign, getComputedStyle(c).scrollMarginRight].join('/'))]; e.style.scrollSnapType = 'none'; e.scrollLeft = 9999; o.push('raw', e.scrollLeft); e.style.scrollSnapType = ''; o.push('snap', e.scrollLeft); e.scrollLeft = 9999; o.push('set', e.scrollLeft); return o.join(' '); }));
  ok(m, '끝까지 = 왼쪽 화살표만', s2.mx - s2.x <= 2 && (await arrows()) === 'left', `${JSON.stringify(s2)} ${await arrows()}`);
  await drag(await rect(G), 250, 0);
  const s3 = await scroll(G);
  ok(m, '오른쪽으로 끌면 되돌아옴', s3.x < s2.x - 100, JSON.stringify(s3));
  await press(await rect(C, 4)); await page.waitForTimeout(500);
  ok(m, '짧게 누르면 상세 창', await page.locator('.bha-itemdialog').count());
  await shot('5-shop-detail');
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  if (!port) {
    await page.locator(G).evaluate((e) => { e.scrollLeft = 0; });
    const c = await rect(C, 1); await page.mouse.move(c.x, c.y); await page.mouse.wheel(0, 200); await page.waitForTimeout(700);
    const w = await scroll(G); ok(m, '휠로 옆으로', w.x > 80, JSON.stringify(w));
    await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(600);
    const k0 = await scroll(G); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(600);
    const k1 = await scroll(G); ok(m, '←→ 키로 옆으로', k0.x < w.x && k1.x > k0.x, `${w.x}→${k0.x}→${k1.x}`);
  }

  // ③ 세로 목록 두 가지: 장비 도감 격자 · 설정
  for (const [name, open, box, item] of [
    ['설정', async () => { await page.locator('.bha-lcd').getByRole('button', { name: '더보기' }).click(); await page.waitForTimeout(300); await page.locator('.bha-homedock__tray').getByRole('button', { name: '설정' }).click(); await page.waitForTimeout(800); }, '.bha-settings-page .bha-lcdpage__col', '.bha-setrow'],
    ['도감', async () => { await page.locator('.bha-prop--book').first().click(); await page.waitForTimeout(1200); }, '.bha-dexgrid', '.bha-dexgrid > button'],
  ]) {
    try {
      await room(); await open();
      const b0 = await scroll(box);
      await shot(`6-${name}`);
      if (b0.my <= 2) { console.log(`     [${m}] ${name}: 안 넘침`); continue; }
      ok(m, `${name} 처음 = 아래 화살표`, (await arrows()).includes('down'), await arrows());
      await drag(await rect(item, 0), 0, -80);
      const b1 = await scroll(box);
      ok(m, `${name} 세로 끌기`, b1.y > 30 || b1.y >= b1.my - 2, JSON.stringify(b1));
      ok(m, `${name} 끈 뒤 창 안 열림`, !(await page.locator('.bha-itemdialog, .bha-confirm').count()));
      await shot(`7-${name}-dragged`);
    } catch (e) { ok(m, `${name} 열기`, false, String(e.message).split('\n')[0]); await shot(`err-${name}`); }
  }
  await ctx.close();
}
(async () => {
  const browser = await chromium.launch();
  const jobs = which.flatMap((w) => ['hollow', 'shinigami'].map((f) => [w, f]));
  await Promise.all(jobs.map(([w, f]) => run(browser, w, f).catch((e) => ok(`${w}-${f}`, '멈춤', false, String(e.message).slice(0, 300)))));
  await browser.close();
  const all = Object.values(res).flat();
  console.log(`통과 ${all.filter((r) => r[0]).length}/${all.length}`);
  process.exitCode = all.every((r) => r[0]) ? 0 : 1;
})();
