// C.833 붕옥 강화 팝업 (GDD 12-3): 왼쪽 붕옥 그림 = 칸 짧은 변의 60~70%(16px 도트 정수 배율) · 그림 칸의 중복 트랙 이름('세공') 라벨 제거.
// 버튼([강화][일괄 강화]) x/y/폭 전후 같음 수치 확인 + 호로·사신 붕옥 팝업 · 비교용 장비(무기 칼날) 팝업 캡처 (844×390 1배).
// 실행: node scripts/c833-proof.cjs <before|after> [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const MODE = process.argv[2] || 'after';
const OUT = path.resolve(process.argv[3] || path.join(__dirname, '..', 'docs/captures/c833'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function boot(page, url, faction) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ({ faction }) => {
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
    for (const [t, n] of Object.entries({ soul: 18, shard: 22, essence: 20 })) for (let i = 0; i < n; i++) g.developHogyoku(s, t, now - 1000 + i);
    s.shared.soulCrystals = 300; s.shared.hogyokuShards = 40; s.shared.resonanceEssence = 5;
    s.weapon = { parts: { handle: 40, guard: 20, blade: 50 }, engraves: [null, null, null] };
    s.trackNotice = null;
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, { faction });
  await page.goto(`${url}?test=1`); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
}

/** 팝업 수치: 그림 칸 크기 · 그림(아이콘) 크기와 칸 짧은 변 대비 % · 버튼 x/y/폭 · 팝업 안 '세공' 같은 트랙 이름 개수 */
const measure = (page, act) => page.evaluate((act) => {
  const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; };
  const zoom = document.querySelector('.bha-wpwin .bha-wpzoom');
  const art = zoom?.querySelector('.bha-wpzoom__icon .bha-icon, .bha-wpzoom__img');
  const z = r(zoom), a = r(art);
  const name = document.querySelector('.bha-wpwin .bha-wpinfo__name')?.textContent ?? '';
  const win = document.querySelector('.bha-wpwin');
  const nameCount = win ? [...win.querySelectorAll('*')].filter((e) => e.children.length === 0 && e.textContent.trim() === name).length : 0;
  return {
    zoom: z, art: a, artPct: z && a ? Math.round((100 * Math.max(a.w, a.h)) / Math.min(z.w, z.h)) : null,
    enhance: r(document.querySelector(`[data-act="${act}"]`)), bulk: r(document.querySelector(`[data-act="${act}-bulk"]`)),
    name, nameCount,
  };
}, act);

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const server = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  const rows = {};
  try {
    for (const faction of ['hollow', 'shinigami']) {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
      await boot(page, server.url, faction);
      await page.locator('.bha-prop--hogyoku').first().click({ timeout: 5000 }); await wait(900);
      await page.locator('.bha-hgmat[data-material="soul"]').click(); await wait(600);
      rows[`hogyoku-${faction}`] = await measure(page, 'hogyoku-enhance');
      if (MODE === 'after') await page.screenshot({ path: path.join(OUT, `hogyoku-${faction}.png`) });
      await page.locator('[data-act="hogyoku-enhance"]').click(); await wait(400);
      rows[`hogyoku-${faction}-after+1`] = await measure(page, 'hogyoku-enhance');
      if (faction === 'hollow') {
        await page.locator('.bha-wpwin__x').click(); await wait(300);
        await page.keyboard.press('Escape'); await wait(500);
        for (let i = 0; i < 3 && !(await page.getByRole('button', { name: '가방' }).count()); i++) { await page.keyboard.press('Escape'); await wait(400); }
        await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 }); await wait(700);
        await page.locator('.bha-chest-page .bha-lcdpage__aside [role="tab"]', { hasText: '무기' }).first().click(); await wait(800);
        await page.locator('.bha-wpcard[data-part="blade"]').click(); await wait(800);
        rows[`weapon-${faction}`] = await measure(page, (await page.locator('.bha-wpwin .bha-wpacts [data-act]').first().getAttribute('data-act')));
        if (MODE === 'after') await page.screenshot({ path: path.join(OUT, `weapon-${faction}-blade.png`) });
      }
      await page.close();
    }
  } catch (e) { errors.push(String(e && e.stack || e)); }
  finally { await browser.close(); server.stop(); }
  fs.writeFileSync(path.join(OUT, `${MODE}.json`), JSON.stringify(rows, null, 1));
  console.log(JSON.stringify(rows, null, 1));
  console.log(errors.length ? errors.join('\n') : '오류 0');
  process.exit(0);
})();
