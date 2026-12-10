// C.803 proof (GDD 8-3 v6.527, 레이아웃 L5 B1): 가방 [슬롯] 탭 블록 장착 칸 = 가운데 큰 1번(진화체 메인 블록 잠금 — 겹테두리·'메인' 띠·자물쇠) + 둘레 작은 칸, 잇는 선 없음.
// 호로·사신 × 가로(844×390)·세로(390×844 — 화면 90° 돌림) × 빈 둘레·찬 둘레 1배. 실행: node scripts/c803-proof.cjs
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '..', 'docs/captures/c803');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function seed(page, url, faction, full) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ({ faction, full }) => {
    const g = await import('/src/game.ts');
    const slots = await import('/src/saveSlots.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const tm = await import('/src/engine/testMode.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = g.newSaveData(faction, now);
    s.name = '테스트'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.evolution.tierIndex = 3;
    s.evolution.formHistory = ['t2:base', 't3:fire', 't4:fire:physical'];
    s.evolution.formId = 't4:fire:physical';
    s.build.slots = [null, null, null, null, null, null];
    s.build.owned = ['t-water-a', 't-thunder-b', 't-earth-c', 't-water-c', 't-thunder-a'];
    if (full) s.build.slots = [null, 't-water-a', 't-thunder-b', 't-earth-c', 't-water-c', 't-thunder-a'];
    s.build.enhance = { fire: 12, water: 5, thunder: 3, earth: 1 };
    g.syncTrackFormMain(s);
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  }, { faction, full });
  await page.goto(`${url}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  try {
    for (const [faction, fx] of [['hollow', 'h'], ['shinigami', 's']]) {
      for (const [view, vx] of [[{ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 }, 'land'], [{ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }, 'port']]) {
        for (const full of [false, true]) {
          if (vx === 'port' && !full && fx === 's') continue; // 8장 이내
          const page = await browser.newPage(view);
          page.on('pageerror', (e) => proof.errors.push(`${fx}-${vx}: ${e.message}`));
          await seed(page, srv.url, faction, full);
          await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 });
          await wait(700);
          await page.locator('.bha-chest-page [role="tab"][data-tab="slots"], .bha-chest-page [role="tab"]:has-text("슬롯")').first().click(); await wait(900);
          const key = `${fx}-${vx}-${full ? 'full' : 'empty'}`;
          proof.checks[key] = await page.evaluate(() => {
            const cells = [...document.querySelectorAll('.bha-sgring .bha-sgcell')];
            const m = document.querySelector('.bha-sgcell--main');
            return { cells: cells.length, main: m?.classList.contains('is-locked') ?? false, band: !!m?.querySelector('.bha-sgcell__band'), lock: !!m?.querySelector('.bha-sgcell__lock'), mainBox: m ? (({ width, height }) => ({ w: Math.round(width), h: Math.round(height) }))(m.getBoundingClientRect()) : null, small: cells[1] ? (({ width, height }) => ({ w: Math.round(width), h: Math.round(height) }))(cells[1].getBoundingClientRect()) : null };
          });
          const f = `${fx}-${vx}-${full ? 'full' : 'empty'}.png`;
          await page.screenshot({ path: path.join(OUT, f) }); proof.shots.push(f);
          await page.close();
        }
      }
    }
  } catch (e) { proof.errors.push(String(e && e.stack || e)); }
  finally { await browser.close(); srv.stop(); }
  console.log(JSON.stringify(proof, null, 1));
  process.exit(0);
})();
