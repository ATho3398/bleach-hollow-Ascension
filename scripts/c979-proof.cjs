// C.979 proof: 툴에서 화면 글 고치기 → 해보기 게임에 보임 → 게임에서 [글 고치기]로 찍어 고치기 → 툴이 받음 → 평소 게임은 그대로. 실제 main 에는 아무것도 올리지 않는다
// 실행: npm run build && npx vite preview --port 4399 & node scripts/c979-proof.cjs
const { execSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert');
const { chromium } = require('playwright');

const URL0 = process.env.URL0 ?? 'http://localhost:4399/';
const OUT = path.resolve(__dirname, '../docs/captures/c979');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const save = JSON.parse(/^SAVE(.*)$/m.exec(execSync('npx vite-node scripts/c979-save.ts', { encoding: 'utf8' }))[1]);
const body = (p) => p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));

async function home(p) {
  await p.getByRole('button', { name: '이어하기' }).click();
  await wait(2200);
  for (let i = 0; i < 4; i++) await p.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 250 }).catch(() => {});
}
async function edit(tool, find, to) {
  await tool.locator('.bha-pt-search').fill(find);
  await wait(500);
  await tool.locator(`[data-item="${`ui:${find}`.replace(/"/g, '\\"')}"]`).click();
  await tool.locator('.bha-pt-uirow textarea').first().fill(to);
  await wait(300);
  const now = await tool.locator('.bha-pt-card').innerText();
  const back = tool.locator('.bha-pt-back');
  if (await back.isVisible()) await back.click();
  return now;
}

async function run(browser, name, viewport, phone) {
  const ctx = await browser.newContext({ viewport, isMobile: phone, hasTouch: phone });
  await ctx.addInitScript((s) => { if (location.protocol !== 'http:' && location.protocol !== 'https:') return; if (!localStorage.getItem('__seed')) { for (const k in s) localStorage.setItem(k, s[k]); localStorage.setItem('__seed', '1'); } }, save);
  const errors = [];
  ctx.on('page', (p) => { p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && /Content Security/.test(m.text())) errors.push(m.text()); }); });
  const tool = await ctx.newPage();
  await tool.goto(`${URL0}tools/#values`);
  await tool.locator('.bha-pt-search').waitFor();
  // 자리표를 지우면 그 자리에서 막는다
  const lost = await edit(tool, '{숫자}단계', '단계');
  assert.match(lost, /\{숫자\} 자리가 빠졌습니다/);
  await edit(tool, '{숫자}단계', '제{숫자}단계');
  await edit(tool, '소모품', '회복품');
  if (!phone) await tool.screenshot({ path: `${OUT}/1-tool.png` });
  const [game] = await Promise.all([ctx.waitForEvent('page'), tool.getByRole('button', { name: '내 게임에서 해보기' }).click()]);
  await game.waitForLoadState();
  assert.match(game.url(), /try\.html/);
  await wait(2500);
  await home(game);
  const t = await body(game);
  assert.match(t, /회복품/);
  assert.match(t, /제4단계/);
  assert.doesNotMatch(t, /소모품/);
  await game.screenshot({ path: `${OUT}/${phone ? '4-phone' : '2-try'}.png` });
  // 찍어 고치기: 버튼 글 · 숫자 섞인 글
  await game.getByRole('button', { name: '글 고치기' }).click();
  const tap = async (text) => {
    const b = await game.getByText(text, { exact: false }).first().boundingBox();
    await (phone ? game.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2) : game.mouse.click(b.x + b.width / 2, b.y + b.height / 2));
    await wait(400);
    return game.locator('.bha-textpick').innerText();
  };
  const a = await tap('제4단계');
  assert.match(a, /\{숫자\}단계/);
  const box = game.locator('.bha-textpick__row').filter({ hasText: '{숫자}단계' }).first();
  await box.locator('textarea').fill('{숫자}번째 단계');
  if (!phone) await game.screenshot({ path: `${OUT}/3-pick.png` });
  await box.getByRole('button', { name: '바꾸기' }).click();
  await wait(300);
  assert.match(await body(game), /4번째 단계/);
  await game.locator('.bha-textpick').getByRole('button', { name: '닫기' }).click();
  const d = await tap('회복품');
  assert.match(d, /소모품/);
  assert.equal(await game.locator('.bha-modal').count(), 0, '켠 동안 누름은 게임으로 가지 않는다');
  // 툴이 받았다
  await tool.bringToFront();
  await wait(600);
  await tool.evaluate(() => { location.hash = 'publish'; });
  await wait(800);
  const pub = await tool.locator('.bha-pt-changes').innerText();
  assert.match(pub, /번째 단계/);
  assert.match(pub, /회복품/);
  // 평소 게임은 그대로 (같은 브라우저)
  const plain = await ctx.newPage();
  await plain.goto(URL0);
  await wait(2500);
  assert.doesNotMatch(await body(plain), /글 고치기|적용 중/);
  const keys = await plain.evaluate(() => Object.keys(localStorage).filter((k) => /^bha-save(?!-test)/.test(k)));
  assert.deepEqual(errors, []);
  console.log(name, '통과', { pub: pub.replace(/\s+/g, ' ').slice(0, 200), realSaves: keys });
  await ctx.close();
}
(async () => {
  const browser = await chromium.launch();
  try {
    await Promise.all([run(browser, 'PC', { width: 1280, height: 720 }, false), run(browser, '폰 가로', { width: 844, height: 390 }, true)]);
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
