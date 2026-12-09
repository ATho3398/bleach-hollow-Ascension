// C.734 proof: 옛 스토리 삭제 → '스토리 모험' (GDD 6-1·6-15 v6.464). PC 844×390 1배.
// 세이브는 dev 서버(C725_DEV)에서 testMode 로 만들고 localStorage 째 배포 빌드(C725_URL = vite preview)로 옮겨 찍는다.
// 실행: C725_DEV=http://localhost:5173/ C725_URL=http://localhost:4173/ node scripts/c734-proof.cjs [저장 폴더]
// 01 챕터 맵(아래 띠 '스토리 모험') · 02 모험 준비 머리('스토리 모험 · 1-2 · …', [자유 모험|스토리] 탭 없음)
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const DEV = process.env.C725_DEV || 'http://localhost:5173/';
const URL_ = process.env.C725_URL || 'http://localhost:4173/';
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c734'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function makeStore(browser) {
  const page = await browser.newPage(PC);
  await page.goto(`${DEV}?test=1`);
  await page.evaluate(() => localStorage.clear());
  const dump = await page.evaluate(async () => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave('hollow', now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    tm.testClearChapters(s, 1);
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
    return Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)]));
  });
  await page.close();
  return dump;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const proof = { errors: [] };
  const dump = await makeStore(browser);
  const page = await browser.newPage(PC);
  page.on('pageerror', (e) => proof.errors.push(e.message));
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
  proof.chapterMap = { kind: (await page.locator('.bha-chmap__kind').first().textContent())?.trim(), strip: (await page.locator('.bha-chmap__stripmid').first().textContent())?.trim() };
  await page.screenshot({ path: path.join(OUT, '01-chapter-map.png') });
  await page.locator('.bha-chmap__node').filter({ hasText: '2-1' }).first().click({ timeout: 8000 }); await wait(700);
  await page.getByRole('button', { name: '출발 준비' }).first().click(); await wait(1500);
  proof.planHead = { title: (await page.locator('[data-stage-head]').first().textContent())?.trim(), departTabs: await page.locator('.bha-depart-tabs').count(), storyWord: (await page.locator('.bha-exp__head').first().textContent())?.includes('자유 모험') };
  await page.screenshot({ path: path.join(OUT, '02-plan-head.png') });
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(proof, null, 2));
  await browser.close();
})();
