// C.773 일괄 판매 = 상점 [판매] 탭에만 · 대기 보상 100% 캡처 (1배 844×390, ?test=1): 01 가방 장비 탭(버튼 없음) · 02 판매 탭 [일괄 판매] · 03 일괄 판매 모드(등급 체크·선택·합계) · 04 확인 창 · 05 대기 보상 창. 저장 = docs/captures/c773/
// 실행: node scripts/c773-proof.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c773');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  const facts = {};
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => errors.push(e.message));
    const shot = async (name) => { await wait(400); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); console.log('saved', name); };
    const url = srv.url;
    const seed = async () => {
      await page.goto(`${url}?test=1`);
      await page.evaluate(() => localStorage.clear());
      await page.evaluate(async () => {
        const tm = await import('/src/engine/testMode.ts');
        const slots = await import('/src/saveSlots.ts');
        const gear = await import('/src/engine/gear.ts');
        const store = tm.testStorage(localStorage);
        const now = Date.now();
        const s = tm.newTestSave('hollow', now);
        s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
        tm.setForm(s, 't4:blood:physical', now);
        s.help.guides.recover = 'done';
        let r = 0.1;
        const rnd = () => { r = (r * 9301 + 0.4929) % 1; return r; };
        for (const [grade, n] of [['normal', 4], ['rare', 3], ['epic', 2], ['legendary', 1]]) for (let i = 0; i < n; i++) gear.grantGear(s.shared.gear, gear.rollGear({ grade, star: 1, kind: i % 2 ? 'accessory' : 'armor' }, rnd), now);
        const first = s.shared.gear.items.find((g) => g.grade === 'normal');
        gear.equipGear(s.shared.gear, first.uid);
        s.shared.items['med-cure'] = 3;
        s.idlePending = { from: now - 6 * 3600_000, hours: 6, activeHours: 6 };
        slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
      });
      await page.goto(`${url}?test=1`); await wait(1500);
      await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
      for (let i = 0; i < 4; i++) await page.locator('.bha-confirm .bha-btn').filter({ hasText: /^(나중에|닫기|확인)$/ }).first().click({ timeout: 300 }).catch(() => {});
    };
    await seed();
    // 01 가방 장비 탭
    await page.locator('.bha-room__scene .bha-prop[data-prop="chest"]').first().click({ timeout: 3000 }).catch(() => {}); await wait(800);
    await page.locator('[data-tab="gear"]').first().click().catch(() => {}); await wait(500);
    facts.bagBulk = await page.locator('[data-act="bulk-sell"]').count();
    facts.bagFoot = await page.locator('.bha-eqfoot').innerText().catch(() => '');
    await shot('01-bag-gear');
    // 02~04 상점 판매 탭
    await seed();
    await page.locator('.bha-prop--outside').first().click(); await wait(900);
    await page.locator('.bha-worldmap [data-place="market"]').first().click(); await wait(1500);
    await page.locator('.bha-market [data-spot="shop"]').first().click(); await wait(1500);
    await page.locator('.bha-shop [role="tab"]').filter({ hasText: '판매' }).last().click(); await wait(600);
    await shot('02-sell-tab');
    await page.locator('[data-act="bulk-sell"]').click(); await wait(500);
    facts.gradeChips = await page.locator('[data-bulk-grade]').count();
    facts.checkedAtStart = await page.locator('[data-bulk-grade][aria-checked="true"]').count();
    await page.locator('[data-bulk-grade="normal"]').click(); await wait(300);
    await page.locator('[data-bulk-grade="epic"]').click(); await wait(300);
    // 소모품 하나 손으로 더하기
    await page.locator('.bha-itemcard[data-item="med-cure"]').click().catch(() => {}); await wait(300);
    facts.sum = await page.locator('[data-bulk-sum]').getAttribute('data-bulk-sum');
    facts.picked = await page.locator('.bha-itemcard.is-picked').count();
    await shot('03-bulk-mode');
    await page.locator('[data-act="bulk-sell-go"]').click(); await wait(500);
    facts.confirmFocus = await page.evaluate(() => document.activeElement && document.activeElement.textContent);
    facts.warn = await page.locator('.bha-shop__bulkwarn').innerText().catch(() => '');
    await shot('04-confirm');
    const gold0 = await page.evaluate(async () => (await import('/src/engine/testMode.ts')) && null);
    await page.locator('.bha-confirm .bha-btn').filter({ hasText: /^판매$/ }).click(); await wait(600);
    facts.afterBulkMode = await page.locator('[data-bulk-grade]').count();
    // 05 대기 보상 창
    await seed();
    await page.getByRole('button', { name: '대기 보상' }).first().click({ timeout: 3000 }).catch(() => {}); await wait(800);
    facts.idleText = (await page.locator('.bha-confirm').first().innerText().catch(() => '')).slice(0, 200);
    await shot('05-idle');
    await page.close();
  } catch (e) { errors.push(String(e && e.stack || e)); }
  finally { await browser.close(); srv.stop(); }
  console.log(JSON.stringify(facts, null, 1));
  if (errors.length) console.log(errors.join('\n'));
  process.exit(0);
})();
