// C.704 proof: 적 미니 얼굴 공용(얼굴 쪽 확대) 모든 적 한 장 · 흡수 화면 상대 초상 · 전투 적 칩(약점 없음) · 일시정지 창 — 1배
// 실행: node scripts/c703-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c704'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => proof.errors.push(e.message));
    await page.goto(`${srv.url}?test=1`);
    await wait(1500);
    proof.checks.count = await page.evaluate(async () => {
      const en = await import('/src/data/enemies/index.ts');
      const bo = await import('/src/data/bosses/index.ts');
      const f = await import('/src/ui/enemyFace.ts');
      const d = await import('/src/ui/enemyDexView.ts');
      const ids = [...en.ENEMIES.filter((e) => !e.testOnly).map((e) => e.id), ...bo.BOSSES.map((b) => b.id)];
      const wrap = document.createElement('div');
      wrap.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#1a1716;overflow:auto;padding:8px;display:grid;grid-template-columns:repeat(auto-fill,140px);gap:6px;font:11px sans-serif;color:#ddd';
      for (const id of ids) {
        const cell = document.createElement('div');
        cell.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:2px';
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;gap:4px';
        const a = document.createElement('div'); a.style.cssText = 'width:40px;height:40px;border:1px solid #555;overflow:hidden';
        a.append(d.enemyArtBox(id, true, 'bha-foefaces__art'));
        const b = document.createElement('div'); b.style.cssText = 'width:40px;height:40px;border:1px solid #c84;overflow:hidden';
        b.append(f.enemyFaceBox(id));
        const c = document.createElement('div'); c.style.cssText = 'width:52px;height:52px;border:1px solid #c84;overflow:hidden';
        c.append(f.enemyFaceBox(id));
        row.append(a, b, c);
        const name = document.createElement('span'); name.textContent = id;
        cell.append(row, name);
        wrap.append(cell);
      }
      document.body.append(wrap);
      return ids.length;
    });
    await wait(1500);
    await page.screenshot({ path: path.join(OUT, '01-all-enemy-faces.png'), fullPage: false }); proof.shots.push('01-all-enemy-faces.png');
    await page.close();
    // 02 전투 위 줄 = 적 속성 칩(약점 없음) · 03 일시정지 창(설명 줄 없음) · 04 흡수 화면 상대 초상(얼굴)
    const pg = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    pg.on('pageerror', (e) => proof.errors.push(e.message));
    await pg.goto(`${srv.url}?test=1`);
    await pg.evaluate(() => localStorage.clear());
    await pg.evaluate(async () => {
      const tm = await import('/src/engine/testMode.ts');
      const slots = await import('/src/saveSlots.ts');
      const store = tm.testStorage(localStorage);
      const now = Date.now();
      const s = tm.newTestSave('hollow', now);
      s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
      slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
    });
    await pg.goto(`${srv.url}?test=1`); await wait(1500);
    const cont = pg.getByRole('button', { name: '이어하기' });
    if (await cont.count()) await cont.click({ timeout: 5000 });
    await wait(2500);
    for (let i = 0; i < 5; i++) await pg.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
    await pg.getByRole('button', { name: /더보기/ }).first().click({ timeout: 3000 });
    await wait(400);
    await pg.getByRole('button', { name: '테스트', exact: true }).first().click({ timeout: 3000 });
    await wait(700);
    await pg.locator('.bha-test-page .bha-viewtitle, .bha-test-page [aria-haspopup]').first().click({ timeout: 2000 }).catch(() => {});
    await wait(300);
    await pg.getByRole('option', { name: '바로 전투' }).or(pg.getByRole('button', { name: '바로 전투' })).first().click({ timeout: 3000 });
    await wait(600);
    await pg.getByRole('button', { name: '전투 들어가기' }).first().click({ timeout: 3000 });
    await wait(800);
    const ok = pg.getByRole('button', { name: '확인', exact: true }).filter({ visible: true });
    if (await ok.count()) await ok.last().click({ timeout: 3000 });
    await pg.waitForFunction(() => !!window.__bhaCombat && window.__bhaCombat.tick > 30, null, { timeout: 15000 });
    proof.checks.attrChip = await pg.evaluate(() => [...document.querySelectorAll('.bha-chip--attr')].map((n) => n.textContent.trim()));
    await pg.screenshot({ path: path.join(OUT, '02-battle-attr-chip.png') }); proof.shots.push('02-battle-attr-chip.png');
    await pg.keyboard.press('Escape'); await wait(700);
    proof.checks.pause = await pg.evaluate(() => document.querySelector('.bha-battle-ov')?.textContent.replace(/\s+/g, ' ').trim() ?? null);
    await pg.screenshot({ path: path.join(OUT, '03-pause.png') }); proof.shots.push('03-pause.png');
    await pg.close();
  } catch (e) {
    proof.errors.push(String(e && e.stack || e));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
  }
})();
