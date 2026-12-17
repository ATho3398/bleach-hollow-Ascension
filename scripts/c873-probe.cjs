// C.873 ui:audit 남은 항목 확인용: 세이브를 넣고 라벨 길을 밟은 뒤 캡처 + 검사(layoutInPage·scrollSpillInPage). node scripts/c873-probe.cjs <late|early> <hollow|shinigami> '방길>…' <out.png>
const { chromium } = require('playwright');
const path = require('node:path');
const { layoutInPage, scrollSpillInPage, clickablesInPage, markInPage } = require('./ui-audit/layout-checks.cjs');
const WL = require('./ui-audit/whitelist.cjs');
const DENY = '로그아웃|새로고침|전체 화면';
(async () => {
  const [profile, faction, route, out, evalJs] = process.argv.slice(2);
  const url = process.env.URL || 'http://localhost:5199/';
  const testOn = profile === 'late';
  const base = `${url}${testOn ? '?test=1' : ''}`;
  const b = await chromium.launch();
  const page = await (await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: Number(process.env.DSF || 1) })).newPage();
  const wait = (ms) => page.waitForTimeout(ms);
  await page.goto(base);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ({ profile, faction, testOn }) => {
    const slots = await import('/src/saveSlots.ts');
    const now = Date.now();
    let s, store;
    if (testOn) { const tm = await import('/src/engine/testMode.ts'); store = tm.testStorage(localStorage); s = tm.newTestSave(faction, now); }
    else { const g = await import('/src/game.ts'); store = localStorage; s = g.newSaveData(faction, now); }
    s.gender = 'male'; s.help.tutorialSeen = true;
    for (const k of Object.keys(s.help.guides || {})) s.help.guides[k] = 'done';
    if (profile === 'late') {
      s.name = '흑월참마검사왕'; const sh = s.shared; sh.tradeCoins = 9999999; sh.jade = 9999999;
      for (const id of Object.keys(sh.food || {})) sh.food[id] = 999;
    } else s.name = '검수';
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, { profile, faction, testOn });
  await page.goto(base);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 8000 });
  await wait(1500);
  for (const lab of route.split('>').filter(Boolean)) {
    const list = await page.evaluate(clickablesInPage, DENY);
    const c = list.find((x) => x.label === lab) || list.find((x) => x.label.includes(lab));
    if (!c) { console.log('없음:', lab, '| 후보:', list.map((x) => x.label).slice(0, 40).join(' / ')); break; }
    await page.evaluate(markInPage, c);
    const loc = page.locator('[data-audit-go]').first();
    await loc.click({ timeout: 1500 }).catch(async () => { await loc.evaluate((e) => e.click()).catch(() => {}); });
    await wait(900);
  }
  await wait(800);
  const issues = [...(await page.evaluate(layoutInPage, { minTouch: 24, overlapOk: WL.overlapOkRe })), ...(await page.evaluate(scrollSpillInPage))].filter((i) => !WL.match(i));
  for (const i of issues) console.log(`- ${i.kind} ${i.key} — ${i.detail || ''} @ ${i.path || ''}`);
  if (!issues.length) console.log('문제 0');
  if (evalJs) console.log(await page.evaluate(evalJs));
  if (out) await page.screenshot({ path: out });
  await b.close();
})();
