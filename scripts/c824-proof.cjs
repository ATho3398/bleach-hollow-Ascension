// C.824 붕옥 강화 흐름 전·후 캡처 (before = C.824 이전 코드에서 찍은 것 — 지금 코드로는 after 만) (1배 844×390, 호로·사신): before = 옛 [강화하기] 창 · after = 재료 칸 → 강화 팝업 → [강화 +n] → [일괄 강화] 창 → 강화 뒤 팝업.
// 실행: node scripts/c824-proof.cjs <before|after> <저장 폴더>
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const MODE = process.argv[2] || 'after';
const OUT = path.resolve(process.argv[3] || path.join(__dirname, '..', 'docs/captures/c824'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const DONE = ['first-run', 'first-run-room', 'birth', 'recover', 'home-intro', 'recover-cure', 'tile-intro', 'tile-plan', 'tile-draw', 'unlock-gear', 'unlock-battle-item', 'unlock-instinct', 'unlock-rank', 'unlock-accessory', 'unlock-pet', 'unlock-sortie', 'hogyoku-appear', 'hogyoku-resonance'];

const body = (o) => o;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function boot(page, url, o, faction) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ({ o, faction }) => {
    const g = await import('/src/game.ts');
    const tm = await import('/src/engine/testMode.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave(faction, now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.shared.soulCrystals = 9999; s.shared.hogyokuShards = 9999; s.shared.resonanceEssence = 9999;
    for (const [t, n] of Object.entries(o.tracks)) for (let i = 0; i < n; i++) g.developHogyoku(s, t, now - 1000 + i);
    s.shared.soulCrystals = o.mat[0]; s.shared.hogyokuShards = o.mat[1]; s.shared.resonanceEssence = o.mat[2];
    s.trackNotice = null;
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, { o, faction });
  await page.goto(`${url}?test=1`); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const server = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  try {
    for (const faction of ['hollow', 'shinigami']) {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
      const shot = async (name, wait = 400) => { await page.waitForTimeout(wait); await page.screenshot({ path: path.join(OUT, `${MODE}-${faction}-${name}.png`) }); };
      // 세공 18강 · 정제 30강 · 주입 20강, 공명 없음이면 25강 막힘 — 재료: 세공 많음, 정제 적음
      await boot(page, server.url, body({ tracks: { soul: 18, shard: 22, essence: 20 }, mat: [300, 40, 5] }), faction);
      await page.locator('.bha-prop--hogyoku').first().click({ timeout: 5000 }); await page.waitForTimeout(900);
      await shot('1-main');
      await page.locator('.bha-hgmat[data-material="soul"]').click(); await page.waitForTimeout(500);
      if (MODE === 'before') {
        await shot('2-select');
        await page.locator('[data-sc="hogyoku-develop"]').click(); await page.waitForTimeout(500);
        await shot('3-develop-dialog');
      } else {
        await shot('2-popup');
        await page.locator('[data-act="hogyoku-enhance"]').click(); await page.waitForTimeout(400);
        await shot('3-after-plus1');
        await page.locator('[data-act="hogyoku-enhance-bulk"]').click(); await page.waitForTimeout(400);
        await page.locator('[data-bulk-step="max"]').click(); await page.waitForTimeout(200);
        await shot('4-bulk-max');
        console.log(faction, '목표', await page.locator('.bha-bulk__num').getAttribute('data-target'), await page.locator('.bha-bulk__cap').textContent().catch(() => ''));
        await page.locator('[data-act="bulk-enhance"]').click(); await page.waitForTimeout(500);
        await shot('5-after-bulk');
        console.log(faction, '팝업 강', await page.locator('.bha-wpinfo').getAttribute('data-level'), '| 판', await page.locator('.bha-hgmat[data-material="soul"]').getAttribute('data-level'));
      }
      await page.close();
    }
  } catch (e) { errors.push(String(e && e.stack || e)); }
  finally { await browser.close(); server.stop(); }
  console.log(errors.length ? errors.join('\n') : '오류 0');
  process.exit(0);
})();
