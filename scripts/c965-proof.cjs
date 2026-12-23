// C.965 확인 캡처: 가방 장비 목록 전투력 변화 · 비교 창(방어구 전설 / 장신구 칸 고르기) · 테스트 모드 장비 고르기 — 844×390 과 세로로 든 폰(390×844)
// 실행: node scripts/c965-proof.cjs [출력 폴더]
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(process.argv[2] || 'docs/captures/c965');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function seed(page, url, faction) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async (faction) => {
    const slots = await import('/src/saveSlots.ts'); const tm = await import('/src/engine/testMode.ts'); const g = await import('/src/game.ts');
    const now = Date.now(); const s = tm.newTestSave(faction);
    s.name = '테스트'; s.gender = 'male'; s.help.tutorialSeen = true;
    const tut = await import('/src/engine/tutorial.ts'); for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.shared.gear.items = []; for (const k of Object.keys(s.shared.gear.equipped)) s.shared.gear.equipped[k] = null;
    tm.createTestGearList(s, tm.testGearChoices(), { plus: 5 }, now, () => 0.6);
    const at = (id) => s.shared.gear.items.find((x) => x.legend === id).uid;
    Object.assign(s.shared.gear.equipped, { armor: at('lg-ouken'), acc1: at('lg-soul-king-body'), acc2: at('lg-kenseikan'), acc3: s.shared.gear.items.find((x) => x.opt === 'atk' && x.grade === 'normal').uid });
    slots.writeSlotSave(tm.testStorage(localStorage), s, 1); slots.touchSlot(tm.testStorage(localStorage), 1, now); void g;
  }, faction);
  await page.goto(`${url}?test=1`);
  await wait(1200);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.first().click({ timeout: 5000 });
  await wait(2200);
  for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
}

/** 칸 밖으로 나간 글자·잘린 글자 (rot = 화면이 90° 돌아간 세로 폰 — offset 크기로 잰다) */
const overflow = (page, root) => page.evaluate((root) => {
  const out = [];
  for (const e of document.querySelectorAll(`${root} .bha-gearchg, ${root} .bha-gearcmp__num, ${root} .bha-gearcmp__label, ${root} .bha-gearcmp__who, ${root} .bha-gearcmp__val, ${root} .bha-itemmodal__acts .bha-btn`)) {
    if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth) out.push(`${e.className}: ${e.textContent} ${e.scrollWidth}>${e.clientWidth}`);
    const p = e.parentElement; if (e.offsetWidth > p.clientWidth + 1) out.push(`부모 넘침 ${e.className}: ${e.textContent}`);
  }
  return out.slice(0, 8);
}, root);

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  try {
    for (const [name, vp, faction] of [['land', { width: 844, height: 390 }, 'hollow'], ['port', { width: 390, height: 844 }, 'shinigami']]) {
      const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 1, hasTouch: true });
      page.on('pageerror', (e) => console.log('pageerror', e.message));
      const shot = async (k, root) => { await page.screenshot({ path: path.join(OUT, `${name}-${k}.png`) }); console.log(name, k, await overflow(page, root)); };
      const js = (sel) => page.locator(sel).first().evaluate((e) => e.click());
      await seed(page, srv.url, faction);
      await js(process.env.CHEST || '[data-act="chest"], [data-prop="chest"], [data-dock="chest"]');
      await wait(900);
      await js('[role="tab"][data-tab="gear"]');
      await wait(3500);
      await page.evaluate(() => { document.querySelector('.bha-itemgrid--equip').scrollTop = 84; });
      await wait(300);
      await shot('list', '.bha-itemgrid--equip');
      // 큰 수(쉼표 포함)도 카드 안에 드나
      await page.evaluate(() => document.querySelectorAll('.bha-itemcard__power b').forEach((b, i) => { b.dataset.was = b.textContent; if (i < 2) b.textContent = i ? '−12,345' : '+123,456'; }));
      console.log(name, 'big', await page.evaluate(() => [...document.querySelectorAll('.bha-itemcard__power')].slice(0, 2).map((m) => `${m.offsetWidth}/${m.parentElement.clientWidth}`)), await overflow(page, '.bha-itemgrid--equip'));
      await page.evaluate(() => document.querySelectorAll('.bha-itemcard__power b').forEach((b) => { b.textContent = b.dataset.was; }));
      const open = async (id) => {
        await page.evaluate(async (id) => { const w = [...document.querySelectorAll('.bha-itemgrid--equip .bha-itemcard')].find((c) => c.textContent.includes(id)); w.click(); }, id);
        await wait(400);
      };
      await open(name === 'land' ? '어딘가 이상한 도복' : '향전의 발톱');
      if (name === 'land') await shot('detail', '.bha-itemdialog');
      await js('[data-act="compare"]');
      await wait(400);
      await shot('compare', '.bha-gearcmpmodal');
      if (name === 'land') { await page.evaluate(() => document.querySelectorAll('.bha-itemdialog [data-act="close"]').forEach((b) => b.click())); await wait(300); await open('향전의 발톱'); await js('[data-act="compare"]'); await wait(400); await shot('compare-acc', '.bha-gearcmpmodal'); }
      if (name === 'land') { // 테스트 모드 장비 생성: 장신구 · 전설만
        await page.goto(`${srv.url}?test=1`); await wait(1200);
        const cont = page.getByRole('button', { name: '이어하기' }); if (await cont.count()) await cont.first().click({ timeout: 5000 });
        await wait(2200);
        await page.getByRole('button', { name: '더보기', exact: true }).first().click(); await wait(500);
        await page.locator('.bha-homedock__tray').getByRole('button', { name: '테스트', exact: true }).first().click(); await wait(800);
        await page.locator('.bha-lcd .bha-viewtitle__btn').first().click(); await wait(400);
        await page.locator('.bha-viewtitle__list').getByRole('option', { name: '아이템 생성', exact: true }).click(); await wait(500);
        const pick = async (label, opt) => { await page.locator(`[aria-label="${label}"]`).first().click(); await wait(300); await page.getByRole('option', { name: opt, exact: true }).first().click(); await wait(300); };
        await pick('종류', '장신구'); await pick('등급', '전설');
        await page.locator('[aria-label="품목"]').first().click(); await wait(400);
        await shot('testgear', '.bha-lcd');
      }
      await page.close();
    }
  } finally { await browser.close(); await srv.close?.(); }
  process.exit(0);
})();
