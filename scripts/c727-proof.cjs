// C.727 proof: 첫 갈림길 = 출발 뒤 2칸을 다 걸은 뒤 (GDD 6-17 v6.457). PC 844×390 1배.
// 세이브는 dev 서버(C725_DEV)에서 testMode 로 만들고 localStorage 째 배포 빌드(C725_URL = vite preview)로 옮겨 찍는다.
// 실행: C725_DEV=http://localhost:5173/ C725_URL=http://localhost:4173/ node scripts/c727-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const DEV = process.env.C725_DEV || 'http://localhost:5173/';
const URL_ = process.env.C725_URL || 'http://localhost:4173/';
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c727'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function makeStore(browser, chaptersCleared) {
  const page = await browser.newPage(PC);
  await page.goto(`${DEV}?test=1`);
  await page.evaluate(() => localStorage.clear());
  const dump = await page.evaluate(async (n) => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave('hollow', now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    tm.setForm(s, 't4:blood:physical', now);
    tm.testClearChapters(s, n);
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
    return Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)]));
  }, chaptersCleared);
  await page.close();
  return dump;
}

async function run(browser, stage, cleared, proof) {
  const dump = await makeStore(browser, cleared);
  const page = await browser.newPage(PC);
  page.on('pageerror', (e) => proof.errors.push(`${stage}: ${e.message}`));
  await page.goto(`${URL_}?test=1`);
  await page.evaluate((d) => { localStorage.clear(); for (const [k, v] of Object.entries(d)) localStorage.setItem(k, v); }, dump);
  await page.goto(`${URL_}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
  await page.locator('.bha-prop--outside').first().click(); await wait(900);
  await page.locator('.bha-worldmap [data-place="adventure"]').first().click(); await wait(1800);
  await page.locator('.bha-chmap__node').filter({ hasText: stage }).first().click(); await wait(700);
  await page.getByRole('button', { name: '출발 준비' }).first().click(); await wait(1500);
  await page.getByRole('button', { name: /^출발$/ }).first().click(); await wait(300);
  const tag = stage.replace('-', '_');
  const facts = [];
  const state = () => page.evaluate(() => {
    const e = window.__bhaExp; const b = e && e.branch;
    return b ? { at: b.at, visited: b.visited.length, phase: e.phase, cards: document.querySelectorAll('.bha-mazecard').length } : null;
  });
  // 출발 칸(0) · 1걸음 · 2걸음 · 3걸음 칸에 들어선 순간
  let want = 1;
  for (let t = 0; t < 600 && want <= 4; t++) {
    const s = await state();
    if (s && s.visited >= want) {
      await page.screenshot({ path: path.join(OUT, `${tag}-step${want - 1}.png`) });
      facts.push({ step: want - 1, ...s });
      want++;
    }
    await wait(100);
  }
  // 첫 갈림길 카드 창 (3걸음째 칸 이후 처음 뜨는 곳) — 1장만
  let fork = null;
  for (let t = 0; t < 600 && !fork; t++) {
    const s = await state();
    if (!s || s.phase !== 'moving') break;
    if (s.cards > 0) { fork = s; await page.screenshot({ path: path.join(OUT, `${tag}-first-fork.png`) }); }
    await wait(100);
  }
  await page.close();
  return { facts, fork, done: want > 4 };
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const proof = { errors: [], facts: {} };
  // 출발 직후 3걸음 안에 전투 칸이 걸리면(전투 화면으로 바뀜) 새 판으로 다시 — 원정 시드는 판마다 다름
  for (const [stage, n] of [['1-1', 0], ['4-1', 3]]) {
    for (let k = 0; k < 10; k++) {
      try {
        const r = await run(browser, stage, n, proof);
        proof.facts[stage] = { ...r, tries: k + 1 };
        if (r.done && r.facts.every((f) => f.phase === 'moving')) break;
      } catch (e) { proof.errors.push(`${stage}: ${String(e).slice(0, 300)}`); }
    }
  }
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(proof, null, 2));
  await browser.close();
})();
