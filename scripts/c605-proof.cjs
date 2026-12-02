// C.605 proof (GDD 8-9 v6.316 기본 훈련 인형 = 수련장 짚 인형 그림 · 무적 · 공격 안 함): 1배 844×390, 두 종족.
// 01 설정 창 기본값(기본 훈련 인형 · 안 함 · 무적) · 02 훈련 인형 전투(짚 인형 그림 · 체력 ∞)
// 실행: node scripts/c605-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c605'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function newGame(page, url, fid) {
  await page.goto(url);
  await wait(600);
  await page.evaluate(async (fid) => {
    localStorage.clear();
    const g = await import('/src/game.ts');
    const now = Date.now();
    const s = g.newSaveData(fid, now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true; s.lastSeenAt = now;
    for (const id of Object.keys(s.help.guides ?? {})) s.help.guides[id] = 'done';
    for (const id of ['first-run', 'first-run-room', 'birth', 'recover', 'home-intro', 'recover-cure', 'tile-intro', 'tile-plan', 'tile-draw', 'unlock-gear', 'unlock-pet', 'practice', 'practice-intro']) s.help.guides[id] = 'done';
    s.nest.hunger = 30; s.nest.condition = 90;
    g.writeSave(localStorage, s);
  }, fid);
  await page.goto(url);
  await wait(1200);
  await page.getByRole('button', { name: /이어하기/ }).first().click({ timeout: 5000 }).catch(() => {});
  await wait(3000);
  for (const b of ['닫기', '확인', '나중에', '알겠어요']) { const x = page.getByRole('button', { name: b, exact: true }).filter({ visible: true }); if (await x.count()) await x.first().click({ timeout: 1500 }).catch(() => {}); }
  await wait(300);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  try {
    for (const [i, fid] of [[0, 'shinigami'], [1, 'hollow']]) {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(`${fid}: ${e.message}`));
      const shot = async (name) => { await wait(300); const f = `${name}-${fid}.png`; await page.screenshot({ path: path.join(OUT, f) }); proof.shots.push(f); };
      const C = (proof.checks[fid] = {});
      await newGame(page, srv.url, fid);
      await page.locator('.bha-prop--altar').first().click({ timeout: 4000 });
      await wait(1000);
      await page.locator('.bha-thall__card[data-hall="practice"]').first().click({ timeout: 4000 });
      await wait(1400);
      C.dialog = await page.evaluate(() => ({
        foe: document.querySelector('.bha-testarena .bha-test__select')?.textContent?.trim() ?? null,
        segs: [...document.querySelectorAll('.bha-testarena .bha-seg__item[aria-selected="true"]')].map((b) => b.textContent.trim()),
      }));
      if (i === 0) await shot('01-dialog-defaults');
      await page.getByRole('button', { name: '확인', exact: true }).filter({ visible: true }).last().click({ timeout: 2000 });
      await page.waitForFunction(() => !document.querySelector('.bha-unit--foe.is-empty') && !document.querySelector('.bha-testarena'), null, { timeout: 15000 });
      await wait(6000);
      C.battle = await page.evaluate(() => ({
        foeImg: document.querySelector('.bha-unit--foe img')?.getAttribute('src') ?? null,
        hp: document.querySelector('.bha-unit--foe .bha-v2hp')?.textContent?.trim() ?? null,
        immortal: document.querySelector('.bha-unit--foe .bha-v2hp')?.hasAttribute('data-immortal') ?? false,
        status: document.querySelector('.bha-battle-ov__title')?.textContent ?? null,
      }));
      await shot('02-dummy-battle');
      await page.close();
    }
  } catch (e) {
    proof.errors.push(String(e && e.stack || e));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
  }
})();
