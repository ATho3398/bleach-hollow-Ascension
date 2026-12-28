// C.983 proof (GDD 7-6·8-3): 가방 [블록] 탭 등장 % — 기본 40/20/20/20 · 빈 블록 60/20/20 · 노멀 진화체 50/25/25 · 실제 장비 풀셋 100%. 실행: node scripts/c983-proof.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(__dirname, '../docs/captures/c983');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const CASES = [
  { key: '1-basic', form: 't4:fire:physical', fill: ['t-water-b'], own: ['t-blood'], blank: null },
  { key: '2-blank', form: 't4:fire:physical', fill: ['t-water-b'], own: [], blank: 3 },
  { key: '3-normal', form: 't4:normal:physical', fill: ['t-fire-b'], own: [], blank: null },
  { key: '4-full', form: 't4:fire:physical', fill: ['t-water-b'], own: [], blank: 3, gear: true },
];
async function boot(page, url, c) {
  const base = `${url}?test=1`;
  await page.goto(base);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async (c) => {
    const slots = await import('/src/saveSlots.ts');
    const tm = await import('/src/engine/testMode.ts');
    const ab = await import('/src/engine/absorb/index.ts');
    const kit = await import('/src/game/kit.ts');
    const now = Date.now();
    const store = tm.testStorage(localStorage);
    const s = tm.newTestSave('hollow', now);
    s.name = '검수'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const k of Object.keys(s.help.guides || {})) s.help.guides[k] = 'done';
    s.evolution.tierIndex = 3; s.evolution.formId = c.form;
    s.weapon.parts.guard = c.gear ? 100 : 0; s.weapon.engraves = s.weapon.engraves.map(() => null);
    s.build = ab.newBuild();
    s.shared.blankBlock = now;
    kit.syncTrackFormMain(s);
    for (const id of c.fill) ab.gainTrait(s.build, id);
    for (const id of c.own) ab.gainTrait(s.build, id, 'owned');
    if (c.blank !== null) { const r = ab.setBlank(s.build, c.blank); if (!r.ok) throw new Error(r.reason); }
    const g = await import('/src/engine/gear.ts');
    for (const k of Object.keys(s.shared.gear.equipped)) s.shared.gear.equipped[k] = null;
    if (c.gear) { // 코등이 100강 + 전설 각인석 3 + 전설 장신구 3 (블록 줄 최대, 줄 강화 0)
      const w = await import('/src/engine/weapon.ts'), d = await import('/src/data/gear/index.ts');
      s.weapon.engraves = s.weapon.engraves.map(() => w.engraveId('blockShare', 'legendary'));
      const list = d.GEAR_LEGENDS.filter((x) => x.kind === 'accessory' && x.id !== 'lg-kenseikan').slice(0, 3);
      s.shared.gear.items = [];
      list.forEach((l, i) => {
        const it = g.grantGear(s.shared.gear, g.rollGear({ grade: 'legendary', star: 4, legend: l.id }, () => 0.5), now);
        it.opts[0] = { key: 'block', q: 1, up: 0 }; it.opts[1] = { key: 'hp', q: 0.5, up: 0 }; it.opts[2] = { key: 'atk', q: 0.5, up: 0 };
        g.syncLegendStats(it);
        g.equipGear(s.shared.gear, it.uid, `acc${i + 1}`);
      });
    }
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, c);
  await page.goto(base); await wait(1200);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 8000 }); await wait(1800);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
  await page.locator('[data-prop=chest]').first().click(); await wait(900);
  await page.getByRole('tab', { name: /블록/ }).first().click(); await wait(500);
}
const cells = (page) => page.evaluate(() => [...document.querySelectorAll('.bha-sgcell')].map((e) => e.getAttribute('aria-label')));
(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  for (const c of CASES) {
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`${c.key}: ${e.message}`));
    try {
      await boot(page, srv.url, c);
      console.log(c.key, await cells(page));
      if (c.own.length) { // 빈 블록을 손에 들고 상세: 메인 40% → 60%
        await page.locator('[data-item="blank"]').click(); await wait(300);
        console.log('  빈 블록 상세', JSON.stringify(await page.locator('.bha-itemdialog').innerText()));
        await page.getByRole('button', { name: '칸 고르기' }).click(); await wait(300);
        console.log('  빈 블록을 든 채', await cells(page));
        await page.keyboard.press('Escape'); await wait(300);
        await page.reload(); await wait(1200);
        await boot(page, srv.url, c);
      }
      await page.screenshot({ path: path.join(OUT, `${c.key}.png`) });
      if (c.gear) {
        await page.locator('.bha-sgcell').first().click(); await wait(300);
        console.log('  메인 상세', JSON.stringify(await page.locator('.bha-itemdialog').innerText()));
      }
    } catch (e) { errors.push(`${c.key}: ${e.message.slice(0, 400)}`); }
    await ctx.close();
  }
  await browser.close();
  srv.stop();
  console.log('오류', errors);
})();
