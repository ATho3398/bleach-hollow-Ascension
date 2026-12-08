// C.699 proof (GDD 8-3 v6.427 흡수 후보 설명 줄 삭제): 1배 PC 844×390 — 01 호로 · 02 사신 흡수 후보 카드(이름·칩·강화·[고르기]만)
// 실행: node scripts/c695-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c699'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function toAbsorb(page, url, factionId) {
  await page.goto(url);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async (factionId) => {
    const g = await import('/src/game.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const x = await import('/src/engine/expedition/index.ts');
    const ab = await import('/src/engine/absorb/index.ts');
    const en = await import('/src/data/enemies/index.ts');
    const rng = await import('/src/engine/rng.ts');
    const slots = await import('/src/saveSlots.ts');
    const now = Date.now();
    const s = g.newSaveData(factionId, now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.nest.hunger = 30; s.nest.condition = 90;
    const exp = x.createExpedition({ factionId, seed: 5, hunger: 30, condition: 90, risk: 20, deck: ['prey-nest-a', 'rest-a'], build: s.build, evolution: s.evolution });
    const foe = { ...(en.ENEMIES.find((e) => e.element === 'fire' && e.class !== 'elite' && !e.id.startsWith('test')) ?? en.ENEMIES[0]), element: 'fire' };
    exp.absorbOffer = ab.buildOffer(rng.createRng(3), foe, exp.build, { status: 'won', finisher: null, chain3Count: 0, weakChain3Count: 0 }, 0, null, 1, ['fire']);
    exp.phase = 'absorb';
    s.activeExpedition = x.serializeExpedition(exp, 1, now);
    s.lastScreen = 'expedition';
    slots.writeSlotSave(localStorage, s, 1);
    slots.touchSlot(localStorage, 1, now);
  }, factionId);
  await page.goto(url);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await page.waitForSelector('.bha-absorb__go, [data-absorb-go]', { timeout: 8000 }).catch(() => {});
  await wait(600);
  if (await page.locator('.bha-absorb__actions--modes').count()) {
    await page.locator('.bha-absorb__actions--modes [data-mode="both"]').click({ timeout: 3000 }).catch(() => {});
    await wait(300);
    await page.locator('[data-absorb-go]').click({ timeout: 3000 }).catch(() => {});
  }
  await page.waitForSelector('.bha-cand', { timeout: 8000 }).catch(() => {});
  await wait(600);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  try {
    for (const [i, fid] of [[1, 'hollow'], [2, 'shinigami']]) {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(`${fid}: ${e.message}`));
      await toAbsorb(page, srv.url, fid);
      proof.checks[fid] = await page.evaluate(() => [...document.querySelectorAll('.bha-cand')].map((c) => c.querySelector('.bha-cand__body')?.textContent.replace(/\s+/g, ' ').trim()));
      const name = `0${i}-${fid}-absorb-cands`;
      await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`);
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
