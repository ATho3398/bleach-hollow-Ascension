// C.805 proof (GDD 6절·7절 v6.528): 특수던전 첫 화면 = 종류 카드 4장 → 카드 누름 = 옛 탭 화면 · 적 정보 창 패턴 이름(데이터).
// 호로·사신 × 가로(844×390) + 세로(390×844 — 화면 90° 돌림) 1배. 실행: node scripts/c805-proof.cjs
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '..', 'docs/captures/c805');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function seed(page, url, faction) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async (faction) => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave(faction, now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    tm.fillAllUnlocked(s, now);
    tm.setForm(s, 't3:normal', now);
    s.tower.best = Math.max(s.tower.best, 7);
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, faction);
  await page.goto(`${url}?test=1`); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const views = [[{ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 }, 'land'], [{ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }, 'port']];
  try {
    for (const [faction, fx] of [['hollow', 'h'], ['shinigami', 's']]) {
      for (const [view, vx] of views) {
        const page = await browser.newPage(view);
        page.on('pageerror', (e) => proof.errors.push(`${fx}-${vx}: ${e.message}`));
        const shot = async (name) => { await wait(300); const f = `${fx}-${vx}-${name}.png`; await page.screenshot({ path: path.join(OUT, f) }); proof.shots.push(f); };
        await seed(page, srv.url, faction);
        await page.getByRole('button', { name: '월드맵' }).first().click({ timeout: 4000 }); await wait(1200);
        await page.getByRole('button', { name: '특수던전' }).first().click({ timeout: 4000 }); await wait(1500);
        proof.checks[`${fx}-${vx}-hub`] = await page.evaluate(() => {
          const app = document.querySelector('.bha-app');
          const cards = [...document.querySelectorAll('[data-sdg-hub] .bha-thall__card')];
          const vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
          return { screen: app?.dataset.screen, cards: cards.map((c) => `${c.dataset.hub}:${c.querySelector('.bha-thall__name')?.textContent}|${c.querySelector('.bha-thall__sub')?.textContent}`),
            clipped: cards.filter((c) => { const r = c.getBoundingClientRect(); return r.width < 40 || r.height < 40; }).length };
        });
        await shot('01-hub');
        if (vx === 'land') {
          await page.locator('[data-hub="daily"]').click(); await wait(1200);
          proof.checks[`${fx}-${vx}-daily`] = await page.evaluate(() => ({ screen: document.querySelector('.bha-app')?.dataset.screen, go: !!document.querySelector('[data-go="daily"]'), rec: document.querySelector('.bha-sdg__info')?.textContent?.slice(0, 120) }));
          await shot('02-daily');
          await page.keyboard.press('Escape'); await wait(1000);
          proof.checks[`${fx}-${vx}-back`] = await page.evaluate(() => document.querySelector('.bha-app')?.dataset.screen);
          // 적 정보 창 = 패턴 이름 (모험 → 스테이지 창 → 적 얼굴)
          await page.keyboard.press('Escape'); await wait(1000);
          await page.getByRole('button', { name: '모험' }).first().click({ timeout: 4000 }).catch(() => {}); await wait(1500);
          await page.locator('.bha-chmap__node, [data-stage]').first().click({ timeout: 3000 }).catch(() => {}); await wait(900);
          proof.checks[`${fx}-adv`] = await page.evaluate(() => ({ screen: document.querySelector('.bha-app')?.dataset.screen, faces: [...document.querySelectorAll('.bha-foefaces__cell')].map((c) => c.dataset.foe) }));
          const face = page.locator('.bha-foefaces__cell[data-foe$="-sturdy"]').first();
          if (await face.count()) {
            await face.click(); await wait(700);
            proof.checks[`${fx}-foe`] = await page.evaluate(() => [...document.querySelectorAll('.bha-edex__line')].map((l) => l.textContent).join(' / '));
            await shot('03-foe-pattern');
          } else proof.errors.push(`${fx}: 적 얼굴 없음`);
        }
        await page.close();
      }
    }
  } catch (e) { proof.errors.push(String(e && e.stack || e)); }
  finally { await browser.close(); srv.stop(); }
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 1));
  console.log(JSON.stringify(proof, null, 1));
  process.exit(0);
})();
