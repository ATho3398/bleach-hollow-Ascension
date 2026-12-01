// C.602 proof (모험 준비 머리 줄 = header — 오른쪽 위 재화 칩이 줄 안 끝자리, 탭·버튼을 가리지 않음): 1배 844×390.
// 호로·사신 [준비] 화면(갈래 지도 뒤로 [타일 배치] 탭 없음). 실행: node scripts/c602-proof.cjs <저장 폴더> <접두사(before|after)>
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c602'));
const PRE = process.argv[3] || 'after';
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function loadSave(page, url, fid) {
  await page.goto(url); await wait(600);
  await page.evaluate(async (fid) => {
    localStorage.clear();
    const g = await import('/src/game.ts');
    const s = g.newSaveData(fid, Date.now());
    s.name = '시험'; s.help.tutorialSeen = true;
    for (const id of ['birth', 'home-intro', 'first-run', 'recover', 'first-run-room', 'first-absorb', 'tile-plan']) s.help.guides[id] = 'done';
    s.evolution.tierIndex = 1; s.tiles.unlocked = true; s.shared.tradeCoins = 12345; s.shared.jade = 67;
    g.writeSave(localStorage, s);
  }, fid);
  await page.goto(url); await wait(1200);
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
    for (const [fid, tab, name] of [['hollow', 'prep', '01-hollow-prep'], ['shinigami', 'prep', '02-shinigami-prep']]) {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(e.message.slice(0, 200)));
      await loadSave(page, srv.url, fid);
      await toDepart(page);
      if (tab === 'place') await page.locator('[data-plan-side="place"]').click({ timeout: 3000 }).catch(() => {});
      await wait(700);
      proof.checks[`${PRE}.${fid}`] = await page.evaluate(() => {
        const c = document.querySelector('.bha-corner');
        const head = document.querySelector('.bha-exp__head');
        return { cornerInHead: !!(c && head && head.contains(c)), float: c?.classList.contains('is-float') ?? null, headTag: head?.tagName ?? null };
      });
      const file = `${PRE}-${name}.png`;
      await page.screenshot({ path: path.join(OUT, file) }); proof.shots.push(file);
      await page.close();
    }
  } catch (e) { proof.errors.push(String(e && e.stack || e).slice(0, 400)); }
  finally {
    fs.writeFileSync(path.join(OUT, `proof-${PRE}.json`), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 2));
    await browser.close(); srv.stop();
  }
})();
