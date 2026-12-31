// C.1013 실측 (GDD 8-5): 필드 양 끝 화살표 — 맨 끝에서 사라짐, 누르면 넘어감, 화살표 위에서 끌기, 선택 유지, 세로 폰 방향
// 실행: node scripts/c1013-proof.cjs (SHOT = 저장 폴더)
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(process.env.SHOT || path.join(__dirname, '../docs/captures/c1013'));
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const check = (ok, what) => { if (!ok) bad++; console.log(ok ? 'OK ' : 'NG ', what); };

async function field(browser, url, fid, view) {
  const page = await browser.newPage(view);
  page.on('pageerror', (e) => check(false, `오류 ${e.message.slice(0, 160)}`));
  await page.goto(`${url}?test=1`);
  await page.evaluate(async ({ fid, seed }) => {
    localStorage.clear();
    const [g, tut, tm, slots, tr] = await Promise.all(['/src/game.ts', '/src/engine/tutorial.ts', '/src/engine/testMode.ts', '/src/saveSlots.ts', '/src/engine/ascensionTrial.ts'].map((x) => import(x)));
    const store = tm.testStorage(localStorage), now = Date.now(), s = g.newSaveData(fid, now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.nest.hunger = 30; s.nest.condition = 90; tm.fillAllUnlocked(s); tm.setForm(s, 't4:fire:physical');
    s.evolution.trial = tr.newTrial(seed, 0, now);
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, { fid, seed: Number(process.env.SEED || 4) });
  await page.goto(`${url}?test=1`);
  const go = page.getByRole('button', { name: '이어하기' });
  await go.waitFor({ timeout: 25000 }); await wait(350);
  await go.evaluate((b) => b.click());
  await page.locator('.bha-trial__spot').first().waitFor({ timeout: 15000 }); await wait(6000); // 알림이 사라질 때까지
  await page.evaluate(() => document.querySelectorAll('.bha-trial__answer').forEach((x) => (x.style.visibility = 'hidden')));
  return page;
}

const at = (p) => p.evaluate(() => {
  const r = document.querySelector('.bha-trial__row'), on = (s) => !document.querySelector(`.bha-trial__edge--${s}`).hidden;
  return { x: Math.round(r.scrollLeft), max: r.scrollWidth - r.clientWidth, w: r.clientWidth, l: on('left'), r: on('right'), sel: document.querySelector('.bha-trial__spot.bha-sel')?.dataset.spot };
});
const mid = async (p, side) => { const b = await p.locator(`.bha-trial__edge--${side}`).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2, b.width, b.height]; };
const shot = (p, n) => p.screenshot({ path: path.join(OUT, `${n}.png`) });

async function wide(browser, url, fid) {
  const p = await field(browser, url, fid, { viewport: { width: 844, height: 390 } });
  let a = await at(p);
  check(a.x === 0 && !a.l && a.r, `${fid} 왼쪽 끝: 오른쪽 화살표만 ${JSON.stringify(a)}`);
  if (fid === 'shinigami') await shot(p, '1-left');
  let [x, y, w, h] = await mid(p, 'right');
  check(w >= 43.9 && h >= 43.9, `${fid} 누르는 범위 ${w}×${h}`);
  await p.mouse.click(x, y); await wait(1000);
  const b = await at(p);
  check(Math.abs(b.x - a.w * 0.8) < 3 && b.l && b.r && b.sel === a.sel, `${fid} 한 번 누름 ${a.x} → ${b.x}, 양쪽 화살표, 선택 그대로 ${b.sel}`);
  check(!(await p.locator('.bha-confirm').count()), `${fid} 화살표를 눌러도 창 안 열림`);
  await shot(p, fid === 'shinigami' ? '2-middle' : '4-hollow');
  // 화살표 위에서 끌기 = 필드가 따라오고 누름으로 안 친다
  await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x - 200, y, { steps: 8 }); await p.mouse.up(); await wait(800);
  const c = await at(p); check(Math.abs(c.x - b.x - 200) < 12, `${fid} 화살표 위에서 끌기 ${b.x} → ${c.x}`);
  for (let i = 0; i < 6 && (await at(p)).r; i++) { [x, y] = await mid(p, 'right'); await p.mouse.click(x, y); await wait(900); }
  a = await at(p); check(a.max - a.x <= 2 && a.l && !a.r, `${fid} 오른쪽 끝: 왼쪽 화살표만 ${JSON.stringify(a)}`);
  if (fid === 'shinigami') await shot(p, '3-right');
  [x, y] = await mid(p, 'left'); await p.mouse.click(x, y); await wait(1000);
  check((await at(p)).x < a.x - 400, `${fid} 왼쪽 화살표 = 왼쪽으로`);
  // 기기 버튼: 화살표에 멈추지 않고 대상만 차례로
  await p.evaluate(() => document.querySelector('.bha-trial__spot').focus({ preventScroll: true })); await wait(200);
  const seen = [(await at(p)).sel];
  for (let i = 0; i < 11; i++) { await p.keyboard.press('ArrowDown'); await wait(90); seen.push((await at(p)).sel); }
  check(seen.join() === [...Array(12).keys()].join(), `${fid} 기기 버튼 순서 ${seen}`);
  await p.close();
}
async function portrait(browser, url) {
  const p = await field(browser, url, 'shinigami', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const box = await p.locator('.bha-trial__row').boundingBox();
  const s = await p.locator('.bha-trial__spot').evaluateAll((bs) => bs.slice(0, 2).map((b) => { const q = b.getBoundingClientRect(); return q.top + q.height / 2; }));
  const dir = Math.sign(s[1] - s[0]); // 필드 오른쪽 = 화면 세로 어느 쪽
  const [x, y] = await mid(p, 'right');
  check(Math.sign(y - (box.y + box.height / 2)) === dir, '세로 폰: 오른쪽 화살표가 필드 오른쪽 끝에');
  await p.touchscreen.tap(x, y); await wait(1000);
  const a = await at(p); check(a.x > 400 && a.l && a.r, `세로 폰: 눌러서 오른쪽으로 ${a.x}`);
  await p.close();
}

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  try {
    await Promise.all([wide(browser, srv.url, 'shinigami'), wide(browser, srv.url, 'hollow'), portrait(browser, srv.url)].map((x) => x.catch((e) => check(false, e.message.slice(0, 300)))));
  } finally { await browser.close(); srv.stop(); }
  console.log(bad ? `문제 ${bad}` : '모두 통과'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
