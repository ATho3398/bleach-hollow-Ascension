// 모험 카드 2장 화면 proof (GDD 6-2): 호로/사신 × 무한 잠김/열림 × 가로/세로 폰 — 카드·뒤로·기기 버튼·모험 기억·출발을 실제로 눌러 확인
// 실행: node scripts/adventure-hub-proof.cjs <캡처 폴더>  (C276_URL 이 있으면 그 서버)
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] ?? 'docs/captures/adventure-hub');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const nav = (page) => page.evaluate(() => document.documentElement.dataset.bhaNav);
const press = async (page, name) => { await page.locator(`.bha-dev__btn[aria-label="${name}"]`).first().click({ timeout: 2000 }); await wait(400); };

async function boot(page, url, fid, rebirth, mode) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(async ({ fid, rebirth, mode }) => {
    localStorage.clear();
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave(fid, now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    tm.setForm(s, fid === 'hollow' ? 't4:blood:physical' : 't4:fire:physical', now);
    tm.testClearChapters(s, 1);
    for (const g of Object.keys(s.help.guides)) s.help.guides[g] = 'done';
    s.rebirth.count = rebirth;
    s.adventure.memory = { mode, level: mode === 'endless' ? 6 : null, tiles: [] };
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, { fid, rebirth, mode });
  await page.goto(`${url}?test=1`); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2000);
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
  await toHub(page);
}
async function toHub(page) {
  await page.locator('.bha-prop--outside').first().click(); await wait(900);
  await page.locator('.bha-worldmap [data-place="adventure"]').first().click(); await wait(2000);
}
const facts = (page) => page.evaluate(() => ({
  nav: document.documentElement.dataset.bhaNav,
  cards: [...document.querySelectorAll('.bha-adv-hub [data-hub]')].map((b) => { const r = b.getBoundingClientRect(); return { id: b.dataset.hub, text: b.innerText.replace(/\s+/g, ' '), sel: b.classList.contains('bha-sel'), locked: b.classList.contains('is-locked'), rect: [r.x, r.y, r.width, r.height].map(Math.round) }; }),
  overflow: [...document.querySelectorAll('.bha-adv-hub, .bha-adv-hub .bha-thall__name, .bha-adv-hub .bha-thall__sub, .bha-adv-hub .bha-thall__lock')].some((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1),
}));

const CASES = [
  { key: 'hollow-open', fid: 'hollow', rebirth: 1, mode: 'endless', vp: { width: 844, height: 390 } },
  { key: 'shinigami-locked', fid: 'shinigami', rebirth: 0, mode: 'story', vp: { width: 844, height: 390 } },
  { key: 'shinigami-open-portrait', fid: 'shinigami', rebirth: 1, mode: 'story', vp: { width: 390, height: 844 }, touch: true },
  { key: 'hollow-locked-portrait', fid: 'hollow', rebirth: 0, mode: 'story', vp: { width: 390, height: 844 }, touch: true },
];

async function runCase(browser, url, c, proof) {
  const ctx = await browser.newContext({ viewport: c.vp, deviceScaleFactor: 1, isMobile: !!c.touch, hasTouch: !!c.touch });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => proof.errors.push(`${c.key}: ${e.message}`));
  const r = {};
  try {
    await boot(page, url, c.fid, c.rebirth, c.mode);
    r.hub = await facts(page);
    await page.screenshot({ path: path.join(OUT, `${c.key}.png`) });
    const card = (id) => page.locator(`.bha-adv-hub [data-hub="${id}"]`);
    // 무한 카드
    await card('endless').click(); await wait(500);
    r.endlessWindow = await page.locator('.bha-chmap__dialog').count();
    r.behindEndless = await page.evaluate(() => document.querySelector('.bha-lcd [data-screen]')?.dataset.screen);
    r.toast = await page.evaluate(() => [...document.querySelectorAll('[class*="toast"]')].map((e) => e.innerText.replace(/\s+/g, ' ')).filter(Boolean)[0] ?? null);
    if (r.endlessWindow) {
      r.level = await page.locator('[data-endless-level]').getAttribute('data-endless-level');
      if (c.key === 'hollow-open') await page.screenshot({ path: path.join(OUT, `${c.key}-window.png`) });
      await press(page, '취소');
      r.afterEndlessBack = { nav: await nav(page), windows: await page.locator('.bha-chmap__dialog').count() };
    }
    // 스토리 카드 → 챕터 맵 → 뒤로 = 카드 → 다시 → [월드맵으로] = 월드맵
    await card('story').click(); await wait(700);
    r.story = await nav(page);
    r.oldEndlessButton = await page.locator('.bha-chmap__tl').innerText();
    await press(page, '취소'); r.storyBack = await nav(page);
    await card('story').click(); await wait(700);
    await page.locator('[data-chapter-world]').click(); await wait(700);
    r.worldButton = await nav(page);
    await page.locator('.bha-worldmap [data-place="adventure"]').first().click(); await wait(2000);
    await press(page, '취소'); r.hubBack = await nav(page);
    await page.locator('.bha-worldmap [data-place="adventure"]').first().click(); await wait(2000);
    // 기기 버튼만으로: ▼ 로 옮기고 ✓ 로 들어간다
    const sel = () => page.evaluate(() => document.querySelector('.bha-adv-hub .bha-sel')?.dataset.hub ?? document.querySelector('.bha-adv-hub .bha-sel')?.getAttribute('aria-label') ?? null);
    r.keys = [await sel()];
    for (let i = 0; i < 3; i++) { await press(page, '아래'); r.keys.push(await sel()); }
    for (let i = 0; i < 4 && (await sel()) !== (c.rebirth ? 'endless' : 'story'); i++) await press(page, '아래');
    await press(page, '확정'); await wait(500);
    r.keyEnter = { nav: await nav(page), windows: await page.locator('.bha-chmap__dialog').count() };
    if (c.rebirth) {
      await page.locator('.bha-chmap__dialog [data-sc="go"]').click(); await wait(1500);
      r.afterGo = await nav(page);
      r.memory = await page.evaluate(async () => { const tm = await import('/src/engine/testMode.ts'); const slots = await import('/src/saveSlots.ts'); const s = slots.readSlotSave?.(tm.testStorage(localStorage), 1); return (s?.save ?? s)?.adventure?.memory ?? null; }).catch((e) => String(e));
      // 새로 고침 → 이어하던 모험이 카드 없이 바로
      await page.goto(`${url}?test=1`); await wait(1500);
      await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2000);
      r.resumeNav = await nav(page);
      r.resumeButtons = await page.evaluate(() => [...document.querySelectorAll('button')].map((b) => (b.innerText || b.ariaLabel || '').trim()).filter((t) => /이어/.test(t)));
      const rb = page.getByRole('button', { name: /모험 이어하기|이어하기/ }).first();
      if (await rb.count()) { await rb.click({ timeout: 1500 }).catch(() => {}); await wait(1200); r.resumed = await nav(page); }
    }
  } catch (e) { proof.errors.push(`${c.key}: ${e.message}`); await page.screenshot({ path: path.join(require('node:os').tmpdir(), `hub-${c.key}-fail.png`) }).catch(() => {}); }
  proof.runs[c.key] = r;
  await ctx.close();
}

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { errors: [], runs: {} };
  await Promise.all(CASES.map((c) => runCase(browser, srv.url, c, proof)));
  await browser.close();
  srv.stop();
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 1));
  console.log(JSON.stringify(proof, null, 1));
})();
