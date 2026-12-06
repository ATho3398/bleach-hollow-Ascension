// C.660 proof (GDD 9-1·12-2 v6.387 연결선 = 꺾임 1번 직각 선): 1배 — 무기 탭·붕옥 화면, PC 844×390 + 폰 796×384. 선 꺾임 수·선끼리/칸 겹침 측정 → proof.json
// 실행: node scripts/c660-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c660'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const PHONE = { viewport: { width: 796, height: 384 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function seed(page, url) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async () => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave('shinigami', now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    tm.setForm(s, 't4:water:physical', now);
    s.weapon = { parts: { handle: 4, guard: 3, blade: 6, engrave: 1 }, engraves: [null] };
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  });
  await page.goto(`${url}?test=1`);
  await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 });
  await wait(2500);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
}

/** 선 검사: 꺾임 수(경로 점 3개 = 1번) · 선 쌍 겹침(같은 선분 위 겹침) */
const lineCheck = (page, sel) => page.evaluate((sel) => {
  const ps = [...document.querySelectorAll(sel)];
  const segs = ps.map((p) => { const n = (p.getAttribute('d') || '').match(/-?\d+(\.\d+)?/g).map(Number); const pts = []; for (let i = 0; i < n.length; i += 2) pts.push([n[i], n[i + 1]]); return pts; });
  const bends = segs.map((s) => s.length - 2);
  const axis = segs.every((s) => s.slice(1).every((q, i) => q[0] === s[i][0] || q[1] === s[i][1]));
  let overlap = 0;
  const parts = segs.flatMap((s, li) => s.slice(1).map((q, i) => ({ li, a: s[i], b: q })));
  for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
    const A = parts[i], B = parts[j]; if (A.li === B.li) continue;
    const hA = A.a[1] === A.b[1], hB = B.a[1] === B.b[1];
    if (hA && hB && A.a[1] === B.a[1]) { const [a1, a2] = [Math.min(A.a[0], A.b[0]), Math.max(A.a[0], A.b[0])]; const [b1, b2] = [Math.min(B.a[0], B.b[0]), Math.max(B.a[0], B.b[0])]; if (Math.min(a2, b2) - Math.max(a1, b1) > 0.5) overlap++; }
    if (!hA && !hB && A.a[0] === B.a[0]) { const [a1, a2] = [Math.min(A.a[1], A.b[1]), Math.max(A.a[1], A.b[1])]; const [b1, b2] = [Math.min(B.a[1], B.b[1]), Math.max(B.a[1], B.b[1])]; if (Math.min(a2, b2) - Math.max(a1, b1) > 0.5) overlap++; }
  }
  return { n: ps.length, bends, axis, overlap };
}, sel);

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const shot = async (page, name) => { await wait(350); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  try {
    for (const [tag, dev] of [['pc', PC], ['phone', PHONE]]) {
      const page = await browser.newPage(dev);
      page.on('pageerror', (e) => proof.errors.push(`${tag}: ${e.message}`));
      await seed(page, srv.url);
      await page.locator('.bha-prop--hogyoku').first().click({ timeout: 5000 });
      await wait(1200);
      proof.checks[`${tag}.hogyoku`] = await lineCheck(page, '.bha-hgorb__lines path');
      await shot(page, `${tag}-02-hogyoku`);
      await page.goto(`${srv.url}?test=1`); await wait(1500);
      await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
      await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 });
      await wait(700);
      await page.locator('.bha-chest-page .bha-lcdpage__aside [role="tab"]', { hasText: '무기' }).first().click();
      await wait(600);
      proof.checks[`${tag}.weapon`] = await lineCheck(page, '.bha-wpboard__line');
      await shot(page, `${tag}-01-weapon`);
      await page.close();
    }
  } catch (e) {
    proof.errors.push(String(e && e.stack || e));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
  }
})();
