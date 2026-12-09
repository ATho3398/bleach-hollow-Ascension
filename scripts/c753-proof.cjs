// C.753 proof (GDD 8-7 능력 설명 말투): PC 844×390 1배. 가방 무기 탭 무기 능력 상자 — 불(t4:fire:special 호로) · 독(t4:poison:special 사신) · 흙(t4:earth:physical 호로),
// 각 상자를 펼친 보기(-full, 스크롤 없이 전체 글) · 상태 화면 특성 칸(4단계 특성 풀·탈착 특성 '블록 치명 확률'). 실행: node scripts/c753-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c753'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function boot(page, url, faction, form) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ({ faction, form }) => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave(faction, now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    tm.setForm(s, form, now);
    if (s.evolution.abilities) {
      s.evolution.abilities.slots = Math.max(3, s.evolution.abilities.slots);
      s.evolution.abilities.owned['t4:suksung'] = 1;
      s.evolution.abilities.equipped = [...new Set([...s.evolution.abilities.equipped, 't4:suksung'])];
      s.evolution.abilities.detached = ['focus'];
    }
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, { faction, form });
  await page.goto(`${url}?test=1`); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
}
async function weaponTab(page) {
  await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 }); await wait(700);
  await page.locator('.bha-chest-page .bha-lcdpage__aside [role="tab"]', { hasText: '무기' }).first().click(); await wait(800);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  const texts = {};
  try {
    const cases = [['01-fire', 'hollow', 't4:fire:special'], ['02-poison', 'shinigami', 't4:poison:special'], ['03-earth', 'hollow', 't4:earth:physical']];
    for (const [name, fac, form] of cases) {
      const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
      page.on('pageerror', (e) => errors.push(e.message));
      await boot(page, srv.url, fac, form);
      await weaponTab(page);
      await wait(300); await page.screenshot({ path: path.join(OUT, `${name}-weapon.png`) });
      texts[name] = await page.locator('.bha-wpability__body').innerText();
      // 펼친 보기: 상자 안 스크롤을 풀어 글 전체를 한 장에
      await page.evaluate(() => { const b = document.querySelector('.bha-wpability'); b.style.cssText += ';position:fixed;left:8px;top:8px;width:600px;max-height:none;height:auto;z-index:999;background:var(--bha-bg-1)'; const d = b.querySelector('.bha-wpability__body'); d.style.overflow = 'visible'; d.style.maxHeight = 'none'; });
      await wait(200); await page.locator('.bha-wpability').screenshot({ path: path.join(OUT, `${name}-weapon-full.png`) });
      console.log('saved', name);
      await page.close();
    }
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => errors.push(e.message));
    await boot(page, srv.url, 'hollow', 't4:fire:special');
    await page.getByRole('button', { name: '상태' }).first().click({ timeout: 4000 }); await wait(1000);
    const slot = page.locator('[data-ability-slots]').first();
    await slot.scrollIntoViewIfNeeded().catch(() => {}); await wait(300);
    await page.screenshot({ path: path.join(OUT, '04-traits.png') });
    texts.traits = await slot.innerText().catch(() => '');
    console.log('saved 04-traits');
    await page.close();
  } catch (e) { errors.push(String(e && e.stack || e)); }
  finally { await browser.close(); srv.stop(); }
  fs.writeFileSync(path.join(OUT, 'texts.json'), JSON.stringify({ texts, errors }, null, 2));
  if (errors.length) console.log(errors.join('\n'));
  process.exit(0);
})();
