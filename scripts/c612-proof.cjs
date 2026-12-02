// C.612 proof (GDD 14-4 v6.319 → v6.328): 오른쪽 위 재화 칩 = 모든 화면 같은 자리. 1배 844×390, 호로.
// 01 방(골드·영옥) · 02 가방(탭 머리 줄 — 오른쪽 끝을 칩 상자만큼 비움) · 03 수련장(수련권 칩 하나 — 오른쪽 끝 맞춤) · 04 모험 준비(버튼 머리 줄)
// 05-compare = 네 화면의 위 72px 띠를 위에서 아래로 쌓고, 칩 상자 왼·오른쪽 끝·아래 끝에 점선(증명용 표시, 게임 화면 아님). facts.json = 화면마다 칩 상자 사각형.
// 실행: node scripts/c612-proof.cjs [저장 폴더]
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c612'));
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function boot(page, url) {
  await page.goto(url); await wait(400);
  await page.evaluate(async () => {
    localStorage.clear();
    const g = await import('/src/game.ts'); const tut = await import('/src/engine/tutorial.ts'); const tm = await import('/src/engine/testMode.ts');
    const s = g.newSaveData('hollow', Date.now());
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true; s.lastSeenAt = Date.now();
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.evolution.tierIndex = 3; s.evolution.formHistory = ['t2:base', 't3:fire', 't4:fire:physical']; s.evolution.formId = 't4:fire:physical';
    s.difficulty.unlocked = 4; s.shared.tradeCoins = 12345; s.shared.jade = 678; s.training.tickets = 3;
    tm.fillAllUnlocked(s); s.hogyoku.tabNotice = false; s.trackNotice = null;
    localStorage.setItem('bha-fullscreen-start', '0');
    g.writeSave(localStorage, s);
  });
  await page.goto(url); await wait(900);
  await page.getByRole('button', { name: /이어하기/ }).first().click({ timeout: 5000 }).catch(() => {});
  await wait(1400);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
  await page.waitForFunction(() => !document.querySelector('.bha-toast'), null, { timeout: 12000 }).catch(() => {});
}
const box = (page) => page.evaluate(() => { const c = document.querySelector('.bha-corner'); if (!c) return null; const r = c.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map((v) => Math.round(v * 10) / 10); });

(async () => {
  const srv = await startServer();
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.log('ERR', e.message));
  const shots = [];
  const take = async (name) => {
    await wait(700);
    const r = await box(page);
    const file = path.join(OUT, `${name}.png`);
    await page.screenshot({ path: file });
    shots.push({ name, file, box: r, screen: await page.evaluate(() => document.querySelector('.bha-stage > .bha-app')?.dataset.screen ?? null) });
  };
  await boot(page, srv.url); await take('01-room');
  await page.locator('.bha-prop--chest').first().click(); await take('02-bag');
  await boot(page, srv.url); await page.locator('.bha-prop--altar').first().click(); await take('03-training');
  await boot(page, srv.url); await page.locator('.bha-prop--outside').first().click(); await wait(900); await page.locator('[data-place="adventure"]').first().click(); await wait(2200); await take('04-adventure-plan');
  // 겹쳐 보기: 위 72px 띠 4장 + 칩 상자 끝 점선
  const strip = 72;
  const data = shots.map((s) => 'data:image/png;base64,' + fs.readFileSync(s.file).toString('base64'));
  const b0 = shots[0].box;
  const png = await page.evaluate(async ({ data, strip, b0, names }) => {
    const imgs = await Promise.all(data.map((u) => { const i = new Image(); i.src = u; return i.decode().then(() => i); }));
    const W = imgs[0].width, cv = document.createElement('canvas'); cv.width = W; cv.height = strip * imgs.length; const g = cv.getContext('2d');
    imgs.forEach((im, i) => { g.drawImage(im, 0, 0, W, strip, 0, i * strip, W, strip); g.fillStyle = '#fff'; g.font = '12px sans-serif'; g.fillText(names[i], 110, i * strip + strip - 6); });
    g.strokeStyle = '#ff8c96'; g.setLineDash([4, 3]); g.lineWidth = 1;
    for (const x of [b0[0], b0[2]]) { g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, cv.height); g.stroke(); }
    for (let i = 0; i < imgs.length; i++) { const y = i * strip + b0[3]; g.beginPath(); g.moveTo(b0[0] - 20, y + 0.5); g.lineTo(W, y + 0.5); g.stroke(); }
    return cv.toDataURL('image/png');
  }, { data, strip, b0, names: shots.map((s) => s.name) });
  fs.writeFileSync(path.join(OUT, '05-compare.png'), Buffer.from(png.split(',')[1], 'base64'));
  // 오른쪽 끝·위·아래가 모든 화면에서 같은가 (폭은 칩 수만큼 다름)
  const same = shots.every((s) => s.box && s.box[1] === b0[1] && s.box[2] === b0[2] && s.box[3] === b0[3]);
  fs.writeFileSync(path.join(OUT, 'facts.json'), JSON.stringify({ shots: shots.map(({ file, ...s }) => s), sameRightTopBottom: same }, null, 2));
  console.log(JSON.stringify({ same, boxes: shots.map((s) => [s.name, s.screen, s.box]) }));
  await b.close(); srv.stop();
})();
