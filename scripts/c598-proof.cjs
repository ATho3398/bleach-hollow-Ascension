// C.598 proof (GDD 6-17 v6.294 자동 흡수 옵션): 1배 844×390.
// 01 모험 준비 화면 머리 줄 [자동 흡수 설정] · 02 자동 흡수 설정 창(속성 칩·능력치 칩, 몇 개 끈 상태) · 03 사신 창(종족 설정 이름, 능력치 칩 묶음까지 스크롤)
// 실행: node scripts/c598-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c598'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function loadSave(page, url, fid) {
  await page.goto(url);
  await wait(600);
  await page.evaluate(async (fid) => {
    localStorage.clear();
    const g = await import('/src/game.ts');
    const s = g.newSaveData(fid, Date.now());
    s.name = '시험'; s.help.tutorialSeen = true;
    for (const id of ['birth', 'home-intro', 'first-run', 'recover', 'first-run-room', 'first-absorb', 'tile-plan']) s.help.guides[id] = 'done';
    s.evolution.tierIndex = 1;
    s.tiles.unlocked = true;
    s.autoAbsorb = { elements: ['normal', 'water', 'fire', 'earth', 'thunder'], stats: ['hp', 'atk', 'int', 'def'] };
    g.writeSave(localStorage, s);
  }, fid);
  await page.goto(url);
  await wait(1200);
  await page.getByRole('button', { name: /이어하기/ }).first().click({ timeout: 5000 }).catch(() => {});
  await wait(1200);
}

async function toDepart(page) {
  for (let t = 0; t < 12; t++) {
    if (await page.locator('[data-screen="expedition-plan"]').count()) return true;
    await page.getByRole('button', { name: /건너뛰기/ }).first().click({ timeout: 300 }).catch(() => {});
    await wait(300);
    await page.locator('.bha-prop--outside, .bha-worldmap [data-place="adventure"]').first().click({ timeout: 2000 }).catch(() => {});
    await wait(900);
    await page.getByRole('button', { name: /^(확인|나간다)$/ }).first().click({ timeout: 300 }).catch(() => {});
  }
  return false;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  try {
    for (const [fid, shots] of [['hollow', ['01-depart-auto-absorb-button', '02-auto-absorb-settings']], ['shinigami', [null, '03-shinigami-auto-absorb-settings']]]) {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(e.message.slice(0, 200)));
      await loadSave(page, srv.url, fid);
      proof.checks[`${fid}.depart`] = await toDepart(page);
      await wait(600);
      if (shots[0]) { await page.screenshot({ path: path.join(OUT, `${shots[0]}.png`) }); proof.shots.push(`${shots[0]}.png`); }
      await page.locator('[data-auto-absorb-open]').first().click({ timeout: 4000 });
      await wait(700);
      proof.checks[`${fid}.dialog`] = await page.evaluate(() => ({
        text: (document.querySelector('.bha-itemdialog')?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 400),
        on: [...document.querySelectorAll('[data-auto-absorb][aria-checked="true"]')].map((b) => b.dataset.autoAbsorb),
      }));
      // 사신 = 능력치 칩 묶음까지 스크롤한 상태 (창 본문이 고정 높이 스크롤 칸이라)
      if (fid === 'shinigami') { await page.locator('[data-auto-absorb="spr"]').first().scrollIntoViewIfNeeded(); await wait(400); }
      await page.screenshot({ path: path.join(OUT, `${shots[1]}.png`) }); proof.shots.push(`${shots[1]}.png`);
      await page.close();
    }
  } catch (e) {
    proof.errors.push(String(e && e.stack || e).slice(0, 500));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
  }
})();
