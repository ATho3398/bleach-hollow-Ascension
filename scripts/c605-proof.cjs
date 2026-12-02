// C.605 proof (GDD 17절 v6.313 테스트 패널 '진화' 하나): 1배 844×390.
// 01 합쳐진 '진화' 패널(3단계 몸, 4단계 히든 진화체를 고름 — 방법 줄 '진화 연출') · 02 고른 진화체로 진화 연출 중 · 03 연출 끝(화면을 누르면 계속) · 04 결과 창(새 진화체 = 고른 것) · 05 [둥지로] 뒤 테스트 패널 지금 몸.
// 실행: node scripts/c605-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c605'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function skipTut(page) {
  for (let t = 0; t < 40 && (await page.locator('.bha-tut').count()); t++) {
    const go = page.locator('.bha-tut button.bha-btn--primary:not([disabled])').filter({ visible: true });
    if (await go.count()) await go.first().click({ timeout: 2000 }).catch(() => {});
    else await page.locator('.bha-lcd').first().click({ timeout: 2000 }).catch(() => {});
    await wait(400);
  }
}
async function newGame(page, url) {
  const u = `${url}?test=1`;
  await page.goto(u);
  await page.evaluate(() => localStorage.clear());
  await page.goto(u);
  await wait(1200);
  await page.getByRole('button', { name: '새로 시작' }).click();
  await wait(300);
  await page.locator('.bha-slot').first().click();
  await page.getByRole('button', { name: '확인' }).click();
  await wait(300);
  await page.locator('.bha-species__card').nth(0).click();
  await wait(300);
  await page.getByRole('button', { name: '네', exact: true }).click();
  await wait(400);
  const nm = page.locator('[data-ident="name"]');
  if (await nm.count()) {
    await nm.fill('권영');
    await nm.press('Enter');
    await wait(300);
    await page.locator('.bha-ident__gender[data-gender="male"]').click();
    await page.locator('.bha-ident .bha-btn--primary').last().click();
  }
  await wait(2500);
  await skipTut(page);
}
async function openTest(page) {
  await page.getByRole('button', { name: /더보기/ }).first().click({ timeout: 3000 });
  await wait(400);
  await page.getByRole('button', { name: '테스트', exact: true }).first().click({ timeout: 3000 });
  await wait(800);
}
/** 진화체 고르기 목록: 묶음 머리(group)·이름(label)으로 고른다 — test(group, label) 가 참인 첫 항목. 돌려줌 = "묶음 · 이름" */
async function pickForm(page, test) {
  await page.getByRole('button', { name: '진화체', exact: true }).click({ timeout: 3000 });
  await wait(300);
  const items = await page.evaluate(() => {
    const box = document.querySelector('.bha-pick__list');
    let group = '';
    const out = [];
    for (const n of box ? box.querySelectorAll('*') : []) {
      if (n.getAttribute('role') === 'option') out.push({ group, label: (n.textContent ?? '').trim() });
      else if (n.children.length === 0 && !n.closest('[role="option"]') && (n.textContent ?? '').trim()) group = (n.textContent ?? '').trim();
    }
    return out;
  });
  const k = items.findIndex((x) => test(x.group, x.label));
  if (k < 0) throw new Error(`항목 없음 (${items.length}개)`);
  await page.locator('.bha-pick__list [role="option"]').nth(k).click();
  await wait(300);
  return `${items[k].group} · ${items[k].label}`;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const server = await startServer();
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const facts = {};
  try {
    await newGame(page, server.url);
    await openTest(page);
    facts.tabs = await page.evaluate(() => document.querySelector('.bha-test-page .bha-viewtitle')?.textContent ?? '');
    // 3단계 몸으로 바로 바꾸기
    facts.swapTo = await pickForm(page, (g, l) => /^3단계/.test(g) && !/히든/.test(l));
    facts.swapHow = await page.locator('.bha-test__grid .bha-test__label').last().textContent();
    await page.getByRole('button', { name: '이 진화체로' }).click();
    await wait(800);
    // 다음 진화(4단계) 히든 진화체를 고름
    facts.target = await pickForm(page, (g, l) => /다음 진화/.test(g) && /히든/.test(l));
    facts.how = await page.locator('.bha-test__grid .bha-test__label').last().textContent();
    facts.panelOptions = await page.evaluate(() => document.querySelectorAll('.bha-test-page .bha-panel').length);
    await page.screenshot({ path: path.join(OUT, '01-merged-evolve-panel.png') });
    await page.getByRole('button', { name: '이 진화체로' }).click();
    await wait(1600);
    facts.cutscene = await page.evaluate(() => !!document.querySelector('.bha-evolve, [class*="bha-evo"]'));
    await page.screenshot({ path: path.join(OUT, '02-evolving-to-picked-form.png') });
    // 연출 끝까지 (화면을 누르면 계속)
    for (let i = 0; i < 40; i++) {
      const txt = await page.evaluate(() => document.body.innerText);
      if (/화면을 누르면 계속/.test(txt)) break;
      await wait(500);
    }
    await wait(600);
    facts.resultText = (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, 300);
    await page.screenshot({ path: path.join(OUT, '03-evolved-result.png') });
    // 이어서: 화면을 눌러 결과 창(새 진화체 이름) → [둥지로] → 테스트 패널 '지금 몸'
    await page.locator('.bha-lcd').first().click({ timeout: 2000 }).catch(() => {});
    await wait(1200);
    facts.result = (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').match(/새 진화체: [^ ]+ ?[^ ]*/)?.[0] ?? null;
    await page.screenshot({ path: path.join(OUT, '04-result-picked-form.png') });
    await page.getByRole('button', { name: '둥지로' }).click({ timeout: 3000 });
    await wait(1200);
    facts.backTo = (await page.locator('.bha-test-page').count()) ? 'test-panel' : (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, 80);
    await page.screenshot({ path: path.join(OUT, '05-after-evolve.png') });
    facts.summaryForm = await page.evaluate(() => [...document.querySelectorAll('.bha-test-page *')].map((n) => n.textContent).find((t) => /^\d단계 · [^·]+$/.test(t ?? '')) ?? null); // 오른쪽 '지금 몸' 진화체 줄 (고르기 단추 글은 '· 방법 ·' 이 들어가 빠짐)
  } catch (e) {
    errors.push(String(e));
    await page.screenshot({ path: path.join(OUT, 'error.png') }).catch(() => {});
  }
  facts.errors = errors;
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(facts, null, 2));
  console.log(JSON.stringify(facts, null, 2));
  await browser.close();
  server.stop();
  process.exit(0);
})();
