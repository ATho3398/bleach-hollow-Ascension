// C.901 일반 적 강공격 캡처 (GDD 7-10 v6.614, 1배): PC 844×390 · 폰 796×384 — ① 일반 적 강공격 예고 순간 ② 막기 성공. 저장 = docs/captures/c901/
// 실행: node scripts/c901-proof.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c901');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function prepare(page, url, seed) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  return page.evaluate(async (seed) => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const E = await import('/src/engine/expedition/index.ts');
    const G = await import('/src/game.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave('hollow', now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    tm.testClearChapters(s, 1);
    const exp = E.createExpedition({ factionId: 'hollow', seed, runId: G.nextRunId(s), hunger: s.nest.hunger, condition: s.nest.condition, deck: [], build: s.build, evolution: s.evolution, stage: { id: '1-1', diff: 'normal', mode: 'endless', level: 1 }, branch: { auto: false } });
    for (let g = 0; g < 3000 && exp.phase !== 'ended'; g++) {
      if (exp.phase === 'moving') { if (E.advance(exp) === null && exp.phase === 'moving' && E.branchChoices(exp).length > 0) E.enterBranchNode(exp, E.branchChoices(exp)[0]); }
      else break;
    }
    exp.hpFraction = 1;
    E.drainEvents(exp);
    s.activeExpedition = E.serializeExpedition(exp, 1, now);
    s.lastScreen = 'expedition';
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
    return exp.phase;
  }, seed);
}

async function run(browser, url, tag, viewport, touch = false) {
  const facts = { tag };
  for (let seed = 4243; seed < 4263; seed++) {
    const page = await (await browser.newContext({ viewport, isMobile: touch, hasTouch: touch, deviceScaleFactor: 1 })).newPage();
    facts.phase = await prepare(page, url, seed);
    await page.goto(`${url}?test=1`); await wait(1500);
    await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }).catch(() => {});
    for (let t = 0; t < 80; t++) { if (await page.evaluate(() => !!window.__bhaCombat)) break; await (touch ? page.touchscreen.tap(viewport.width / 2, viewport.height / 2) : page.mouse.click(viewport.width / 2, viewport.height / 2)).catch(() => {}); await wait(200); }
    const cls = await page.evaluate(() => window.__bhaCombat?.enemy.def.class ?? null);
    if (cls !== 'normal') { await page.close(); continue; }
    facts.seed = seed;
    facts.enemy = await page.evaluate(() => { const d = window.__bhaCombat.enemy.def; return { id: d.id, pattern: d.pattern }; });
    // ① 예고 순간: 시전이 시작되고 0.8초쯤
    for (let t = 0; t < 300; t++) { if (await page.evaluate(() => !!window.__bhaCombat?.enemy.cast)) break; await wait(50); }
    await wait(800);
    facts.cast = await page.evaluate(() => { const c = window.__bhaCombat; return c.enemy.cast ? { ticks: c.enemy.cast.ticks, total: c.enemy.cast.total, guardReady: c.guardFilled } : null; });
    await page.screenshot({ path: path.join(OUT, `${tag}-01-normal-heavy-cast.png`) });
    // ② 막기: 남은 예고가 0.4초 아래가 되면 [막기]
    for (let t = 0; t < 200; t++) { const left = await page.evaluate(() => window.__bhaCombat?.enemy.cast?.ticks ?? 0); if (left > 0 && left <= 4) break; await wait(20); }
    await page.locator('.bha-v2role--guard').first()[touch ? 'tap' : 'click']({ timeout: 1000 }).catch(() => {});
    for (let t = 0; t < 60; t++) { if (await page.evaluate(() => (window.__bhaCombat?.guardSuccesses ?? 0) > 0)) break; await wait(20); }
    await wait(120);
    await page.screenshot({ path: path.join(OUT, `${tag}-02-guard-success.png`) });
    facts.hit = await page.evaluate(() => (window.__bhaCombat.guardSuccesses ?? 0));
    await page.close();
    return facts;
  }
  return facts;
}

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const out = [];
  try {
    out.push(await run(browser, srv.url, 'pc', { width: 844, height: 390 }));
    out.push(await run(browser, srv.url, 'phone', { width: 796, height: 384 }, true));
  } finally {
    await browser.close();
    srv.close?.();
    srv.stop?.();
  }
  fs.writeFileSync(path.join(OUT, 'facts.json'), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
  process.exit(0);
})();
