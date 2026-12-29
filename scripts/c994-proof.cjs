// C.994 실측 (GDD 14-8): ① 도감 연출 다시 보기 중 누름·뒤로 4가지가 재생만 닫는지 ② 도감 탭 5개에서 뒤로 = 방 ③ 카드 이름 한 줄 ④ 진화체 상세 그림의 보이는 몸 높이
// 실행: node scripts/c994-proof.cjs (C276_URL=<주소>) → docs/captures/c994/measure.json (tests/c994.test.ts 가 읽는다) + 캡처
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(__dirname, '../docs/captures/c994');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const TABS = ['진화체 도감', '칭호 도감', '적 도감', '일러스트', '애니메이션'];

async function boot(page, url, faction, emptyDex = false) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(async ({ faction, emptyDex }) => {
    localStorage.clear();
    const g = await import('/src/game.ts'), tut = await import('/src/engine/tutorial.ts'), tm = await import('/src/engine/testMode.ts'), slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage), now = Date.now();
    const s = g.newSaveData(faction, now); s.name = '백련'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.nest.hunger = 30; s.nest.condition = 90; tm.fillAllUnlocked(s); tm.setForm(s, 'adj-fire-hp');
    s.titles = (await import('/src/data/titles/index.ts')).TITLES.filter((t) => t.effects?.length && !t.hidden).slice(0, 3).map((t) => ({ titleId: t.id, at: now, seen: true }));
    if (emptyDex) { s.formDex = []; s.lookDex = []; }
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, { faction, emptyDex });
  await enter(page, url);
}
async function enter(page, url) {
  await page.goto(`${url}?test=1`);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 20000 });
  await page.locator('.bha-room__hudname').waitFor({ timeout: 15000 }); await wait(1500);
  for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
}
const state = (page) => page.evaluate(() => {
  const top = [...document.querySelectorAll('[data-dev-layer]')].pop();
  const app = document.querySelector('.bha-lcd .bha-app');
  return [document.documentElement.dataset.bhaNav, app?.classList.contains('bha-room') ? '방' : document.querySelector('.bha-viewtitle__btn')?.textContent.trim() ?? '?', top ? (top.classList.contains('bha-replay') || top.classList.contains('bha-birth') ? '재생' : `창:${top.getAttribute('aria-label') ?? top.textContent.slice(0, 12)}`) : ''].join('|');
});
async function openTab(page, tab) {
  await page.locator('.bha-prop--book').click(); await wait(350);
  if (tab === TABS[0]) return;
  await page.locator('.bha-viewtitle__btn').click(); await wait(120);
  await page.locator('.bha-viewtitle__list').getByText(tab, { exact: true }).click(); await wait(300);
}
const BACK = {
  tap: (p, touch) => (touch ? p.touchscreen.tap(400, 220) : p.mouse.click(400, 220)),
  esc: (p) => p.keyboard.press('Escape'),
  phone: (p) => p.evaluate(() => history.back()),
  device: (p) => p.locator('.bha-dev__btn[aria-label="취소"]').first().click({ timeout: 2000 }),
  ok: (p) => p.locator('.bha-dev__btn[aria-label="확정"]').first().click({ timeout: 2000 }),
};

async function replay(browser, url, f, touch) {
  const c = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: touch, isMobile: touch });
  const p = await c.newPage(); const errors = []; p.on('pageerror', (e) => errors.push(e.message));
  await boot(p, url, f);
  const rows = {};
  await openTab(p, TABS[4]);
  const n = await p.locator('.bha-gallery__anim').count();
  const keys = Object.keys(BACK);
  for (let i = 0; i < Math.max(n, keys.length); i++) {
    const k = keys[i % keys.length], card = p.locator('.bha-gallery__anim').nth(i % n);
    const name = await card.getAttribute('aria-label');
    await (touch ? card.tap() : card.click()); await wait(500);
    const during = await state(p);
    if (!touch && f === 'hollow' && i === 1) await p.screenshot({ path: `${OUT}/replay-${f}.png` });
    await BACK[k](p, touch); await wait(500);
    rows[`${k}: ${name}`] = [during, await state(p)];
  }
  await p.keyboard.press('Escape'); await wait(400);
  rows['재생 뒤 Esc'] = [await state(p)];
  await (touch ? p.touchscreen.tap(400, 60) : p.mouse.click(400, 60)); await wait(300);
  rows['방 누름'] = [await state(p)];
  await c.close();
  return { rows, errors };
}

async function tabs(browser, url, f) {
  const c = await browser.newContext({ viewport: { width: 844, height: 390 } });
  const p = await c.newPage(); const errors = []; p.on('pageerror', (e) => errors.push(e.message));
  await boot(p, url, f);
  const back = {}, lines = {};
  for (const k of ['esc', 'phone', 'device']) for (const t of TABS) { await openTab(p, t); const a = await state(p); await BACK[k](p); await wait(350); back[`${k}: ${t}`] = [a, await state(p)]; }
  await openTab(p, TABS[4]);
  await p.screenshot({ path: `${OUT}/anims-${f}.png` });
  lines.cards = await p.evaluate(() => [...document.querySelectorAll('.bha-gallery__anim')].map((e) => {
    const n = e.querySelector('.bha-dexcard__name'), a = e.querySelector('.bha-dexcard__art'), r = e.getBoundingClientRect();
    return { name: n.textContent, h: Math.round(r.height), nameH: n.offsetHeight, artTop: Math.round(a.getBoundingClientRect().top - r.top), cut: n.scrollWidth > n.clientWidth + 1 || n.getBoundingClientRect().width > r.width };
  }));
  await p.keyboard.press('Escape'); await wait(300);
  await openTab(p, TABS[1]);
  const txt = {};
  for (const [k, tab] of [['hidden', 2], ['open', 0], ['open', 1], ['open', 3], ['open', 4]]) {
    await p.locator('.bha-titles__tabs').locator('button').nth(tab).click({ timeout: 3000 }); await wait(150);
    const row = p.locator(k === 'open' ? '.bha-mdrow--unlocked' : '.bha-mdrow--hidden').first();
    if (txt[k] || !(await row.count())) continue;
    await row.click({ timeout: 3000 }); await wait(200);
    if (k === 'open') { await p.locator('[data-wear-title]').click(); await wait(200); }
    txt[k] = await p.locator('.bha-mddetail__body').allTextContents();
    if ((k === 'open') === (f === 'hollow')) await p.screenshot({ path: `${OUT}/title-${k}.png` });
  }
  await p.reload(); await wait(1500);
  back['새로고침 뒤'] = [await p.evaluate(() => document.documentElement.dataset.bhaNav)];
  await c.close();
  return { back, lines, titles: txt, errors };
}

/** 진화체 상세: 카드를 하나씩 열어 화면에 보이는 몸 높이 / 그림 칸 높이. known = 연 것 · locked = 도감을 비워 실루엣 */
async function detail(browser, url, f, locked) {
  const c = await browser.newContext({ viewport: { width: 844, height: 390 } });
  const p = await c.newPage();
  await boot(p, url, f, locked);
  await openTab(p, TABS[0]); await wait(600);
  const n = await p.locator('.bha-dexcard').count(), rows = [];
  for (let i = 0; i < n; i++) {
    await p.locator('.bha-dexcard').nth(i).evaluate((e) => e.click());
    await p.waitForFunction(() => document.querySelector('.bha-dexhero img')?.style.width, null, { timeout: 5000 });
    rows.push(await p.evaluate(async () => {
      const { opaqueBox } = await import('/src/ui/bha/itemUi.ts');
      const art = document.querySelector('.bha-dexmodal .bha-itemmodal__art'), img = art.querySelector('img'), m = document.querySelector('.bha-dexmodal');
      const o = opaqueBox(img), z = parseFloat(img.style.width) / img.naturalWidth;
      const y = parseFloat(img.style.top) + o.y * z, x = parseFloat(img.style.left) + o.x * z;
      return { name: m.querySelector('.bha-itemmodal__name').textContent, look: art.querySelector('.bha-dexart').dataset.look, sil: !!art.querySelector('.is-silhouette'), z: +z.toFixed(3), body: Math.round(o.h * z), pane: art.clientHeight, share: +(o.h * z / art.clientHeight).toFixed(3), inside: y >= 0 && x >= 0 && y + o.h * z <= art.clientHeight && x + o.w * z <= art.clientWidth, paneShare: +(art.clientWidth / m.clientWidth).toFixed(2) };
    }));
    if (i === 1 && !(locked && f === 'hollow')) await p.screenshot({ path: `${OUT}/detail-${f}${locked ? '-locked' : ''}.png` });
    await p.evaluate(() => document.querySelector('.bha-dexmodal .bha-itemmodal__closebtn').click());
  }
  await c.close();
  return rows;
}

(async () => {
  const srv = await startServer(); const b = await chromium.launch();
  try {
    const M = { replay: {}, tabs: {}, detail: {} };
    const jobs = [];
    for (const f of ['hollow', 'shinigami']) {
      jobs.push(async () => { M.tabs[f] = await tabs(b, srv.url, f); });
      for (const t of [false, true]) jobs.push(async () => { M.replay[`${f}-${t ? 'touch' : 'mouse'}`] = await replay(b, srv.url, f, t); });
      for (const l of [false, true]) jobs.push(async () => { M.detail[`${f}-${l ? 'locked' : 'known'}`] = await detail(b, srv.url, f, l); });
    }
    await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) await jobs.shift()(); }));
    fs.writeFileSync(`${OUT}/measure.json`, `${JSON.stringify(M, null, 1)}\n`);
    for (const [k, v] of Object.entries(M.detail)) console.log(k, v.length, '최소', Math.min(...v.map((r) => r.share)), '밖', v.filter((r) => !r.inside).length, '칸', v[0].pane, v[0].paneShare);
    for (const [k, v] of Object.entries(M.replay)) console.log(k, JSON.stringify(v, null, 0));
    for (const [k, v] of Object.entries(M.tabs)) console.log(k, JSON.stringify(v, null, 0));
  } finally { await b.close(); srv.stop(); }
})();
