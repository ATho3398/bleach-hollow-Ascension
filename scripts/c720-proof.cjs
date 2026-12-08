// C.720 proof (검수 1208 고침): 1배 PC 844×390. 고치기 전·후를 같은 순서로 찍는다.
// 실행: C276_URL=<떠 있는 vite 주소> node scripts/c720-proof.cjs <저장 폴더> <앞 글자(before|after)> [장면,…]
// 장면: settings(설정 값 바꿈 → 머리 줄) · sell(우라하라 [판매]) · buy(우라하라 [사기] 폰 796×384) · prep(1-1 출발 준비 머리) · hard(챕터 선택 [어려움] 누름) · result(튜토리얼 첫 모험 결과)
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const URL_ = process.env.C276_URL || 'http://localhost:5173/';
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c720'));
const PRE = process.argv[3] || 'after';
const ONLY = (process.argv[4] || '').split(',').filter(Boolean);
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const PHONE = { viewport: { width: 796, height: 384 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** 테스트 세이브(4단계·우라하라 와 있음) 로 방까지 */
async function seed(page, opt = {}) {
  await page.goto(`${URL_}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async (o) => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave(o.faction || 'hollow', now);
    s.name = '시험';
    s.gender = 'male';
    s.help.tutorialSeen = true;
    if (o.tier !== false) tm.setForm(s, 't4:blood:physical', now);
    if (o.wanderer) tm.testCallWanderer(s, 2);
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  }, opt);
  await page.goto(`${URL_}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
}

async function more(page, label) {
  await page.getByRole('button', { name: '더보기' }).first().click(); await wait(500);
  await page.locator('.bha-homedock__tray').getByRole('button', { name: label }).first().click(); await wait(900);
}

const SCENES = {
  async settings(page, shot, facts) {
    await seed(page);
    await more(page, '설정');
    const tabsBox = page.locator('.bha-settings__tabs');
    const b0 = await tabsBox.boundingBox();
    // 다마고치 모드(첫 스위치) 켜기
    await page.locator('.bha-lcd .bha-setswitch, .bha-lcd [role="switch"]').filter({ visible: true }).first().click(); await wait(400);
    const b1 = await tabsBox.boundingBox();
    facts.settingsTabsMove = { dx: Math.round((b1.x - b0.x) * 10) / 10, dy: Math.round((b1.y - b0.y) * 10) / 10 };
    facts.settingsSub = await page.evaluate(() => document.querySelector('.bha-settings .bha-lcdpage__sub, .bha-lcdpage__head small, .bha-lcdpage__sub')?.textContent ?? null);
    await shot('settings-changed');
  },
  async sell(page, shot, facts) {
    await seed(page, { wanderer: true });
    await page.locator('.bha-prop--outside').first().click(); await wait(900);
    await page.locator('.bha-worldmap [data-place="market"]').first().click(); await wait(1500);
    await page.locator('.bha-market [data-spot="wanderer"]').first().click(); await wait(900);
    await page.locator('.bha-lcd').getByRole('tab', { name: /판매/ }).first().click().catch(() => page.getByText('판매', { exact: true }).first().click()); await wait(700);
    facts.sellPriceVisible = await page.evaluate(() => {
      const more = [...document.querySelectorAll('.bha-itemmore')].find((m) => !m.hidden);
      const mt = more ? more.getBoundingClientRect().top : Infinity;
      const p = document.querySelector('.bha-itemgrid .bha-itemcard__price');
      const grid = document.querySelector('.bha-itemgrid').getBoundingClientRect();
      if (!p) return null;
      const r = p.getBoundingClientRect();
      return r.bottom <= Math.min(mt, grid.bottom) + 0.5;
    });
    await shot('urahara-sell');
  },
  async buy(page, shot, facts) {
    await seed(page, { wanderer: true });
    await page.locator('.bha-prop--outside').first().click(); await wait(900);
    await page.locator('.bha-worldmap [data-place="market"]').first().click(); await wait(1500);
    await page.locator('.bha-market [data-spot="wanderer"]').first().click(); await wait(1200);
    facts.buyMore = await page.evaluate(() => [...document.querySelectorAll('.bha-itemmore')].filter((m) => !m.hidden).map((m) => m.textContent.trim()));
    await shot('urahara-buy-phone');
  },
  async prep(page, shot, facts) {
    await seed(page);
    await page.locator('.bha-prop--outside').first().click(); await wait(900);
    await page.locator('.bha-worldmap [data-place="adventure"]').first().click(); await wait(1800);
    await page.locator('.bha-chmap__node').filter({ hasText: '1-1' }).first().click().catch(() => {}); await wait(700);
    await page.getByRole('button', { name: '출발 준비' }).first().click(); await wait(1500);
    facts.prepHead = await page.evaluate(() => document.querySelector('.bha-exp__head')?.textContent.replace(/\s+/g, ' ').trim());
    await shot('stage-prep');
  },
  async hard(page, shot, facts) {
    await seed(page);
    await page.locator('.bha-prop--outside').first().click(); await wait(900);
    await page.locator('.bha-worldmap [data-place="adventure"]').first().click(); await wait(1800);
    await page.getByRole('button', { name: /챕터 선택/ }).first().click(); await wait(700);
    await page.locator('.bha-chmap__modes [data-mode="hard"]').first().click({ force: true }); await wait(300);
    facts.hardToast = await page.evaluate(() => [...document.querySelectorAll('.bha-toast')].map((t) => t.textContent.replace(/\s+/g, ' ').trim()));
    await shot('chapter-hard-locked');
  },
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], facts: {} };
  for (const [name, fn] of Object.entries(SCENES)) {
    if (ONLY.length && !ONLY.includes(name)) continue;
    const page = await browser.newPage(name === 'buy' ? PHONE : PC);
    page.on('pageerror', (e) => proof.errors.push(`${name}: ${e.message}`));
    const shot = async (n) => { const f = `${PRE}-${n}.png`; await page.screenshot({ path: path.join(OUT, f) }); proof.shots.push(f); };
    try { await fn(page, shot, proof.facts); } catch (err) { proof.errors.push(`${name}: ${String(err).slice(0, 300)}`); }
    await page.close();
  }
  fs.writeFileSync(path.join(OUT, `proof-${PRE}.json`), JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(proof, null, 2));
  await browser.close();
})();
