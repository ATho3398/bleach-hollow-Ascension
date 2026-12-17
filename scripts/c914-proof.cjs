// C.914 proof: 홈 독(교감 버튼 없음) · 전투 화면(블록 생성 게이지 없음) · 식사칸 특식/일반 칸 좌표 — 1배, 가로 844×390 + 세로 384×796(화면 90° 돌림)
// 실행: node scripts/c914-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c914'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const VIEWS = { land: { width: 844, height: 390 }, port: { width: 384, height: 796 } };

async function seed(page, url) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async () => {
    const g = await import('/src/game.ts'); const tut = await import('/src/engine/tutorial.ts'); const tm = await import('/src/engine/testMode.ts'); const slots = await import('/src/saveSlots.ts'); const F = await import('/src/engine/faction.ts');
    const store = tm.testStorage(localStorage); const now = Date.now();
    const s = g.newSaveData('hollow', now); s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.nest.hunger = 60; s.nest.condition = 70; tm.fillAllUnlocked(s);
    for (const id of F.FOOD_IDS) s.shared.food[id] = 3;
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  });
  await page.goto(`${url}?test=1`); await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' }); if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
}

/** 화면 좌표 → 게임 좌표(세로는 90° 돌린 화면): 칸 안 그림·이름·효과의 칸 기준 위치 */
const measure = (page) => page.evaluate(() => {
  const card = document.querySelector('.bha-homedock__foodrow .bha-homedock__food');
  if (!card) return null;
  const r0 = card.getBoundingClientRect();
  const W = card.offsetWidth, H = card.offsetHeight;
  const rel = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    // 돌린 화면에서도 칸 기준 비율로 → 칸 크기(offset)로 되돌린다
    const sx = W / (Math.abs(r0.width - W) < 1 ? r0.width : r0.height), sy = H / (Math.abs(r0.width - W) < 1 ? r0.height : r0.width);
    const rot = Math.abs(r0.width - W) >= 1;
    const x = rot ? (r.top - r0.top) : (r.left - r0.left), y = rot ? (r0.right - r.right) : (r.top - r0.top);
    const w = rot ? r.height : r.width, h = rot ? r.width : r.height;
    return { x: Math.round(x * sx), y: Math.round(y * sy), w: Math.round(w * sx), h: Math.round(h * sy) };
  };
  return {
    kind: document.querySelector('.bha-homedock__foodrow')?.dataset.foodKind,
    card: { w: W, h: H },
    art: rel(card.querySelector('.bha-homedock__foodart, .bha-homedock__foodicon')),
    name: rel(card.querySelector('.bha-homedock__foodlabel')),
    count: rel(card.querySelector('.bha-homedock__foodname > .bha-num')),
    fx: rel(card.querySelector('.bha-homedock__foodfx')),
    // 줄 전체: 칸 높이 모음 · 효과 줄이 칸 안쪽 폭을 넘는 칸
    heights: [...new Set([...document.querySelectorAll('.bha-homedock__foodrow .bha-homedock__food')].map((b) => b.offsetHeight))],
    fxOverflow: [...document.querySelectorAll('.bha-homedock__foodrow .bha-homedock__food')].filter((b) => { const f = b.querySelector('.bha-homedock__foodfx'); return f && f.scrollWidth > b.clientWidth - 2; }).map((b) => b.dataset.food),
    trayH: document.querySelector('.bha-homedock__tray')?.offsetHeight,
  };
});

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  try {
    for (const [vk, vp] of Object.entries(VIEWS)) {
      const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 1 });
      page.on('pageerror', (e) => proof.errors.push(`${vk}: ${e.message.slice(0, 200)}`));
      await seed(page, srv.url);
      const shot = async (name) => { const f = `${vk}-${name}.png`; await page.screenshot({ path: path.join(OUT, f) }); proof.shots.push(f); };
      proof.checks[`${vk}.dock`] = await page.evaluate(() => [...document.querySelectorAll('.bha-homedock__carebtn')].map((b) => b.dataset.care ?? b.dataset.dock));
      await shot('01-home-dock');
      await page.locator('.bha-homedock__carebtn--feed').click(); await wait(400);
      for (const want of ['special', 'normal']) {
        for (let i = 0; i < 3; i++) {
          const k = await page.evaluate(() => document.querySelector('.bha-homedock__foodrow')?.dataset.foodKind);
          if (k === want) break;
          await page.locator('.bha-homedock__foodkind').click(); await wait(300);
        }
        proof.checks[`${vk}.${want}`] = await measure(page);
        await shot(`${want === 'special' ? '02' : '03'}-food-${want}`);
      }
      await page.locator('.bha-homedock__carebtn--feed').click(); await wait(300);
      // 전투 화면: 블록 생성 게이지 없음
      await page.getByRole('button', { name: /더보기/ }).first().click({ timeout: 3000 }); await wait(400);
      await page.getByRole('button', { name: '테스트', exact: true }).first().click({ timeout: 3000 }); await wait(700);
      await page.locator('.bha-test-page .bha-viewtitle, .bha-test-page [aria-haspopup]').first().click({ timeout: 2000 }).catch(() => {}); await wait(300);
      await page.getByRole('option', { name: '바로 전투' }).first().click({ timeout: 3000 }); await wait(600);
      await page.getByRole('button', { name: '전투 들어가기' }).first().click({ timeout: 3000 }); await wait(800);
      const ok = page.getByRole('button', { name: '확인', exact: true }).filter({ visible: true }); if (await ok.count()) await ok.last().click({ timeout: 3000 });
      await page.waitForFunction(() => !!window.__bhaCombat && window.__bhaCombat.tick > 30, null, { timeout: 15000 });
      proof.checks[`${vk}.battle`] = await page.evaluate(() => ({ spawnPill: document.querySelectorAll('.bha-v2role--spawn').length, roles: [...document.querySelectorAll('.bha-v2roles > .bha-v2role')].filter((x) => x.style.display !== 'none').map((x) => x.className.split(' ').find((c) => c.startsWith('bha-v2role--'))) }));
      await shot('04-battle');
      await page.close();
    }
  } catch (e) { proof.errors.push(String(e.stack || e).slice(0, 600)); }
  finally { await browser.close(); srv.stop(); }
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(proof, null, 1));
})();
