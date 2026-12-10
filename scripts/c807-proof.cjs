// C.807 proof (GDD 8-3 v6.525 흡수 블록 후보 = 카드형): 1배 — 후보 3장·2장 × 호로·사신 × 가로 844×390·세로 360×780(화면 90° 회전). 잘림·겹침 수치도 남긴다
// 실행: node scripts/c807-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c807'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function toAbsorb(page, url, factionId, n) {
  await page.goto(url);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ({ factionId, n }) => {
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
    exp.absorbOffer.candidates = ['t-fire-a', 't-fire-b', 't-fire-c'].slice(0, n);
    exp.phase = 'absorb';
    s.activeExpedition = x.serializeExpedition(exp, 1, now);
    s.lastScreen = 'expedition';
    slots.writeSlotSave(localStorage, s, 1);
    slots.touchSlot(localStorage, 1, now);
  }, { factionId, n });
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
  const cases = [
    ['01-hollow-3-landscape', 'hollow', 3, { width: 844, height: 390 }],
    ['02-shinigami-2-landscape', 'shinigami', 2, { width: 844, height: 390 }],
    ['03-shinigami-3-landscape', 'shinigami', 3, { width: 844, height: 390 }],
    ['04-hollow-2-portrait', 'hollow', 2, { width: 360, height: 780 }],
    ['05-shinigami-3-portrait', 'shinigami', 3, { width: 360, height: 780 }],
    ['06-hollow-3-portrait', 'hollow', 3, { width: 360, height: 780 }],
    ['07-shinigami-2-portrait', 'shinigami', 2, { width: 360, height: 780 }],
    ['08-hollow-2-landscape', 'hollow', 2, { width: 844, height: 390 }],
  ];
  try {
    for (const [name, fid, n, viewport] of cases) {
      const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
      page.on('pageerror', (e) => proof.errors.push(`${name}: ${e.message}`));
      await toAbsorb(page, srv.url, fid, n);
      proof.checks[name] = await page.evaluate(() => {
        const list = document.querySelector('.bha-absorb__cands--cards');
        const cards = [...document.querySelectorAll('.bha-cand--card')];
        const clip = (e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1;
        const rects = cards.map((c) => c.getBoundingClientRect());
        let overlap = false;
        for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) { const a = rects[i], b = rects[j]; if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) overlap = true; }
        return {
          count: cards.length,
          sameRow: new Set(rects.map((r) => Math.round(r.top))).size === 1,
          listScroll: list ? clip(list) : null,
          cardClipped: cards.map((c) => clip(c)),
          overlap,
          text: cards.map((c) => c.textContent.replace(/\s+/g, ' ').trim()),
          dense: cards.map((c) => c.classList.contains('is-dense')),
          pickAtBottom: cards.map((c) => { const p = c.querySelector('.bha-cand__pick').getBoundingClientRect(); const r = c.getBoundingClientRect(); return Math.round(r.bottom - p.bottom); }),
          foe: document.querySelector('.bha-absorb__left')?.textContent.replace(/\s+/g, ' ').trim().slice(0, 40),
          size: cards.map((c) => [Math.round(c.getBoundingClientRect().width), Math.round(c.getBoundingClientRect().height)]),
        };
      });
      await page.evaluate(() => document.activeElement && document.activeElement.blur());
      await page.waitForTimeout(200);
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
