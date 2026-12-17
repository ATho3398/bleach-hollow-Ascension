// C.911 검수490 화면·로그인 5건 캡처·측정 (1배): 가로 844×390 · 세로 폰 390×844(터치, 기기 90° 회전 출력)
// ① 첫 로그인 창(게스트/로그인 없이 안내) ② 이메일 칸 게임 자판(세로) ③ 세이브 가져오기 확인 [덮어쓰기] ④ 소모품 상점 전투 소모품 '잠김' 배지 ⑤ 가방 알림 띠 자리
// 실행: node scripts/c911-proof.cjs [before|after]  → docs/captures/c911/<tag>/
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const TAG = process.argv[2] || 'after';
const OUT = path.resolve(__dirname, '../docs/captures/c911', TAG);
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const VPS = [['land', { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 }], ['port', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }]];

async function seed(page, url, kind) {
  await page.goto(url);
  await page.evaluate(() => localStorage.clear());
  return page.evaluate(async (kind) => {
    const G = await import('/src/game.ts');
    const slots = await import('/src/saveSlots.ts');
    const U = await import('/src/engine/unlocks.ts');
    const cs = await import('/src/cloudSave.ts');
    const now = Date.now();
    const s = G.newSaveData('hollow', now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of U.FEATURE_IDS) if (id !== 'battleItem' && id !== 'sortie') s.shared.unlocks[id] ??= now;
    const T = await import('/src/engine/tutorial.ts');
    for (const g of T.GUIDE_IDS) s.help.guides[g] = 'done';
    s.shared.tradeCoins = 500;
    localStorage.setItem(cs.CLOUD_GATE_KEY, JSON.stringify({ at: now }));
    slots.writeSlotSave(localStorage, s, 1); slots.touchSlot(localStorage, 1, now);
    return (await import('/src/saveBackup.ts')).serializeSave(s);
  }, kind);
}
async function enter(page, url) {
  await page.goto(url); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
  for (let i = 0; i < 5; i++) await page.locator('.bha-confirm .bha-btn, .bha-overlay .bha-btn').filter({ hasText: /^(나중에|닫기|확인|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
}
const lcdRect = (page) => page.evaluate(() => { const r = document.querySelector('.bha-lcd').getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; });

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const facts = {}; const errors = [];
  try {
    for (const [ori, opt] of VPS) {
      const ctx = await browser.newContext(opt);
      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(`${ori}: ${e.message}`));
      // ① 첫 로그인 창
      await page.goto(srv.url + '?cloudfake'); await page.evaluate(() => localStorage.clear()); await page.goto(srv.url + '?cloudfake'); await wait(2000);
      facts[`${ori}-gate`] = await page.evaluate(() => ({ notes: [...document.querySelectorAll('[data-set="gate-notes"] p')].map((p) => p.textContent) }));
      await page.screenshot({ path: path.join(OUT, `${ori}-1-login-gate.png`) });
      // ② 이메일 칸 자판 (세로만 게임 자판)
      if (ori === 'port') {
        await page.locator('[data-set="gate-email"]').first().click(); await wait(800);
        await page.locator('input[type="email"]').first().click(); await wait(600);
        facts.emailKb = await page.evaluate(() => ({ first: document.querySelector('.bha-vkb [data-vkb-key]')?.dataset.vkbKey, label: document.querySelector('.bha-vkb__shown')?.textContent }));
        await page.screenshot({ path: path.join(OUT, `${ori}-2-email-keyboard.png`) });
      }
      // ③ 세이브 가져오기 확인
      const text = await seed(page, srv.url, 'backup');
      await enter(page, srv.url);
      const file = path.join(OUT, '..', `save-${ori}.json`);
      if (text) fs.writeFileSync(file, text);
      await page.locator('[aria-label="더보기"]').first().click({ timeout: 1000 }).catch(() => {});
      await wait(600);
      await page.getByText('백업·불러오기').first().click({ timeout: 2000 }).catch(() => {}); await wait(900);
      const fc = page.waitForEvent('filechooser', { timeout: 3000 }).catch(() => null);
      await page.locator('.bha-btn').filter({ hasText: /파일 선택/ }).first().click({ timeout: 2000 }).catch(() => {});
      const ch = await fc;
      if (ch && text) { await ch.setFiles(file); await wait(900); }
      facts[`${ori}-import`] = await page.evaluate(() => {
        const lcd = document.querySelector('.bha-lcd').getBoundingClientRect();
        const b = [...document.querySelectorAll('.bha-btn')].find((x) => x.textContent.trim() === '덮어쓰기');
        if (!b) return { found: false };
        const r = b.getBoundingClientRect();
        const col = b.closest('.bha-lcdpage__col'); const cr = col.getBoundingClientRect(); const body = col.parentElement.getBoundingClientRect();
        const R = (x) => Math.round(x);
        return { found: true, col: { h: col.clientHeight, sh: col.scrollHeight, b: R(cr.bottom), r: R(cr.right), l: R(cr.left) }, body: { b: R(body.bottom), r: R(body.right), l: R(body.left) }, lcd: { b: R(lcd.bottom), r: R(lcd.right), l: R(lcd.left) }, outL: Math.round(lcd.left - r.left), outR: Math.round(r.right - lcd.right), outT: Math.round(lcd.top - r.top), outB: Math.round(r.bottom - lcd.bottom) };
      });
      await page.screenshot({ path: path.join(OUT, `${ori}-3-import-overwrite.png`) });
      // ④ 소모품 상점 전투 소모품
      await seed(page, srv.url, 'shop');
      await enter(page, srv.url);
      await page.locator('.bha-prop--outside').first().click({ timeout: 3000 }).catch(() => {}); await wait(900);
      await page.locator('.bha-worldmap [data-place="market"]').first().click({ timeout: 3000 }).catch(() => {}); await wait(1500);
      await page.locator('.bha-market [data-spot="shop"]').first().click({ timeout: 3000 }).catch(() => {}); await wait(1200);
      await page.locator('.bha-shop [data-tab="consumable"]').first().click({ timeout: 2000 }).catch(() => {}); await wait(600);
      facts[`${ori}-shop`] = await page.evaluate(() => [...document.querySelectorAll('.bha-itemcard__badge')].slice(0, 4).map((b) => {
        const r = b.getBoundingClientRect(); const c = b.closest('.bha-itemcard').getBoundingClientRect();
        return { text: b.textContent, clip: b.scrollHeight - b.clientHeight, topGap: Math.round(r.top - c.top) };
      }));
      await page.screenshot({ path: path.join(OUT, `${ori}-4-shop-locked.png`) });
      // ⑤ 가방 알림 띠
      await enter(page, srv.url);
      await page.locator('.bha-room__scene .bha-prop[data-prop="chest"]').first().click({ timeout: 3000 }).catch(() => {}); await wait(800);
      await page.locator('[data-tab="consumable"]').first().click({ timeout: 1500 }).catch(() => {}); await wait(400);
      await page.evaluate(async () => { const n = await import('/src/ui/bha/nest.ts'); n.showToast({ eyebrow: '가방', title: '빈사가 풀렸다' }, 0, 6000); });
      await wait(700);
      facts[`${ori}-bagToast`] = await page.evaluate(() => {
        const t = document.querySelector('.bha-toast'); if (!t) return null;
        const tr = t.getBoundingClientRect();
        const hitAny = [...document.querySelectorAll('.bha-lcdpage__head, .bha-tabs, [role="tablist"], .bha-lcdpage__foot .bha-btn')].filter((x) => { const r = x.getBoundingClientRect(); return r.width && tr.left < r.right && tr.right > r.left && tr.top < r.bottom && tr.bottom > r.top; }).map((x) => x.className.split(' ')[0]);
        return { overlaps: hitAny };
      });
      await page.screenshot({ path: path.join(OUT, `${ori}-5-bag-toast.png`) });
      await ctx.close();
    }
  } finally {
    await browser.close();
    srv.stop?.();
  }
  fs.writeFileSync(path.join(OUT, 'measure.json'), JSON.stringify({ facts, errors }, null, 2));
  console.log(JSON.stringify({ facts, errors }, null, 1));
})();
