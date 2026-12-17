// C.789 적 도감 카드 티어 테두리 캡처 (1배, ?test=1): 호로·사신 × 가로(844×390)·세로(390×844) — 잡기 전/후 섞인 화면(카드 반은 잡음). 저장 = docs/captures/c789/
// 실행: node scripts/c789-proof.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c789');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  const facts = {};
  try {
    for (const fac of ['hollow', 'shinigami']) {
      for (const [ori, vp] of [['land', { width: 844, height: 390 }], ['port', { width: 390, height: 844 }]]) {
        const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 1 });
        page.on('pageerror', (e) => errors.push(e.message));
        await page.goto(`${srv.url}?test=1`);
        await page.evaluate(() => localStorage.clear());
        await page.evaluate(async (fac) => {
          const tm = await import('/src/engine/testMode.ts');
          const slots = await import('/src/saveSlots.ts');
          const ed = await import('/src/engine/enemyDex.ts');
          const store = tm.testStorage(localStorage);
          const now = Date.now();
          const s = tm.newTestSave(fac, now);
          s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
          s.enemyDex = {};
          // 종류마다 앞쪽 카드는 잡음, 뒤쪽은 잡기 전 — 한 화면에 섞이게
          const byKind = {};
          for (const c of ed.ENEMY_CARDS) { const i = (byKind[c.kind] = (byKind[c.kind] ?? 0) + 1); if (i % 2 === 1) ed.noteEnemyBattle(s.enemyDex, c.id, true, null, now); }
          for (const e of Object.values(s.enemyDex)) e.fresh = false;
          s.dexSort = { ...s.dexSort };
          slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
        }, fac);
        await page.goto(`${srv.url}?test=1`); await wait(1500);
        await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
        for (let i = 0; i < 4; i++) await page.locator('.bha-confirm .bha-btn').filter({ hasText: /^(나중에|닫기|확인)$/ }).first().click({ timeout: 300 }).catch(() => {});
        await page.locator('.bha-room__scene .bha-prop[data-prop="book"]').first().click({ timeout: 3000 }).catch((e) => errors.push('book ' + e.message)); await wait(900);
        // 제목 토글 → 적 도감
        await page.locator('[aria-haspopup="listbox"]').first().click({ timeout: 2000 }).catch((e) => errors.push('toggle ' + e.message)); await wait(400);
        await page.getByRole('option', { name: /적 도감/ }).first().click({ timeout: 2000 }).catch((e) => errors.push('enemy tab ' + e.message)); await wait(900);
        facts[`${fac}-${ori}`] = await page.evaluate(() => {
          const cards = [...document.querySelectorAll('.bha-dexframe')];
          const by = {};
          for (const c of cards) { const k = `${c.dataset.frame}${c.classList.contains('is-unknown') ? '?' : ''}`; by[k] = (by[k] ?? 0) + 1; }
          return by;
        });
        // 강적·보스가 보이게 조금 내림 (가로) / 그대로 (세로는 길다)
        await page.evaluate(() => { const g = document.querySelector('.bha-dexgrid'); const cap = [...document.querySelectorAll('.bha-dexgrid__cap')][1]; if (g && cap) g.scrollTop = cap.offsetTop - 140; });
        await wait(300);
        await page.screenshot({ path: path.join(OUT, `${fac}-${ori}.png`) });
        {
          await page.evaluate(() => { const g = document.querySelector('.bha-dexgrid'); const cap = [...document.querySelectorAll('.bha-dexgrid__cap')][2]; if (g && cap) g.scrollTop = cap.offsetTop - 30; });
          await wait(300);
          await page.screenshot({ path: path.join(OUT, `${fac}-${ori}-boss.png`) });
        }
        await page.close();
      }
    }
  } catch (e) { errors.push(String(e && e.stack || e)); }
  finally { await browser.close(); srv.stop(); }
  console.log(JSON.stringify(facts));
  if (errors.length) console.log(errors.join('\n'));
  process.exit(0);
})();
