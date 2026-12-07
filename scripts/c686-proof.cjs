// C.686 proof (GDD 13절 v6.414 — 사용자 2026-12-07 "이름 없이 시작하면 걍 랜덤이름으로 ㄱㄱ … 호로는 스페인식 사신은 일본실"): 1배 PC 844×390.
// 종족마다: 01 이름 칸 비움 + 성별 고름(안내 '비워 두면 무작위 이름으로 시작한다', [시작] 켜짐) → 02 시작 뒤 방(이름표 = 무작위 이름). 03 🎲 로 채운 이름 칸
// 실행: node scripts/c686-proof.cjs [저장 폴더]   (C276_URL 이 있으면 그 서버)
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c686'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], facts: {} };
  for (const [fi, tag] of [[0, 'hollow'], [1, 'shinigami']]) {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => proof.errors.push(`${tag}: ${e.message}`));
    const shot = async (name) => { await wait(400); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
    try {
      await page.goto(srv.url);
      await page.evaluate(() => localStorage.clear());
      await page.goto(srv.url);
      await wait(1200);
      await page.getByRole('button', { name: '새로 시작' }).click();
      await wait(300);
      await page.locator('.bha-slot').first().click();
      await page.getByRole('button', { name: '확인' }).click();
      await wait(300);
      await page.locator('.bha-species__card').nth(fi).click();
      await wait(300);
      const yes = page.getByRole('button', { name: '네', exact: true });
      if (await yes.count()) await yes.first().click(); else await page.getByRole('button', { name: '시작', exact: true }).click();
      await wait(500);
      if (fi === 1) {
        await page.locator('[data-ident="dice"]').click();
        await wait(200);
        proof.facts.diceFilled = await page.locator('[data-ident="name"]').inputValue();
        await shot('03-shinigami-dice');
        await page.locator('[data-ident="name"]').fill('');
      }
      await page.locator('.bha-ident__gender').nth(0).click();
      await wait(200);
      proof.facts[`${tag}-msg`] = await page.locator('.bha-ident__msg').textContent();
      proof.facts[`${tag}-startEnabled`] = await page.locator('[data-ident="done"]').isEnabled();
      await page.locator('[data-ident="name"]').fill(''); // 비운 채
      await page.locator('.bha-ident__gender').nth(0).click();
      proof.facts[`${tag}-msg`] = await page.locator('.bha-ident__msg').textContent();
      await shot(`01-${tag}-empty-name`);
      await page.locator('[data-ident="done"]').click();
      await page.waitForFunction(() => document.documentElement.dataset.bhaNav === 'room', null, { timeout: 10000 });
      await wait(2500);
      proof.facts[`${tag}-name`] = await page.evaluate(() => {
        for (const k of Object.keys(localStorage)) { try { const s = JSON.parse(localStorage.getItem(k)); if (s && s.name && s.factionId) return s.name; } catch { /* */ } }
        return null;
      });
      await shot(`02-${tag}-room`);
    } catch (e) {
      proof.errors.push(`${tag}: ${String(e.message).split('\n')[0]}`);
    }
    await page.close();
  }
  await browser.close();
  srv.stop?.();
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(proof));
  process.exit(0);
})();
