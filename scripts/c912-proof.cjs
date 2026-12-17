// C.912 상황 안내 합니다체 캡처 (1배): 가로 844×390 · 세로 터치 384×796 (C.911 스크립트 바탕)
// ① 첫 로그인 창 ② 사망 → 부활 확인 창 ③ 세이브 가져오기 덮어쓰기 확인 ④ 가방 알림 띠(빈사가 풀렸습니다)
// 실행: node scripts/c912-proof.cjs  → docs/captures/c912/
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c912');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const VPS = [['land', { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 }], ['port', { viewport: { width: 384, height: 796 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true }]];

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
    if (kind === 'dead') { s.nest.dead = true; s.nest.collapsed = false; }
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
      // ② 사망 → 부활 확인 창
      await seed(page, srv.url, 'dead');
      await enter(page, srv.url);
      await page.locator('.bha-room__revive').first().click({ timeout: 3000 }).catch(() => {}); await wait(800);
      facts[`${ori}-revive`] = await page.evaluate(() => document.querySelector('.bha-confirm')?.innerText ?? null);
      await page.screenshot({ path: path.join(OUT, `${ori}-2-revive-confirm.png`) });
      // ③ 세이브 가져오기 확인
      const text = await seed(page, srv.url, 'backup');
      await enter(page, srv.url);
      const file = path.join(require('node:os').tmpdir(), `c912-save-${ori}.json`);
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
      // ④ 가방 알림 띠
      await enter(page, srv.url);
      await page.locator('.bha-room__scene .bha-prop[data-prop="chest"]').first().click({ timeout: 3000 }).catch(() => {}); await wait(800);
      await page.locator('[data-tab="consumable"]').first().click({ timeout: 1500 }).catch(() => {}); await wait(400);
      await page.evaluate(async () => { const n = await import('/src/ui/bha/nest.ts'); n.showToast({ eyebrow: '가방', title: '빈사가 풀렸습니다' }, 0, 6000); });
      await wait(700);
      facts[`${ori}-bagToast`] = await page.evaluate(() => {
        const t = document.querySelector('.bha-toast'); if (!t) return null;
        const tr = t.getBoundingClientRect();
        const hitAny = [...document.querySelectorAll('.bha-lcdpage__head, .bha-tabs, [role="tablist"], .bha-lcdpage__foot .bha-btn')].filter((x) => { const r = x.getBoundingClientRect(); return r.width && tr.left < r.right && tr.right > r.left && tr.top < r.bottom && tr.bottom > r.top; }).map((x) => x.className.split(' ')[0]);
        return { overlaps: hitAny };
      });
      await page.screenshot({ path: path.join(OUT, `${ori}-4-bag-toast.png`) });
      await ctx.close();
    }
  } finally {
    await browser.close();
    srv.stop?.();
  }
  fs.writeFileSync(path.join(OUT, 'measure.json'), JSON.stringify({ facts, errors }, null, 2));
  console.log(JSON.stringify({ facts, errors }, null, 1));
})();
