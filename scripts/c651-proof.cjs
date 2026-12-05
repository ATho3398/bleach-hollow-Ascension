// C.651 proof (GDD 5절·9-5 v6.378 — 사용자 2026-12-05 품목 설명 정리 + 소모품 보유 상한 삭제): 1배, PC 844×390.
// 호로·사신 각각: 상점 약 탭(약 카드 한 줄 '상태이상(빈사)를 해제한다' · 붕대 등 왼쪽 위 n/m · 오른쪽 위 '보유 n') · 정화제 상세 · 가방 소모품('보유 n', 9개 넘게)
// + 초월체(아이젠) 트랙: 정화제 상세가 '붕옥 감응도' 아닌 종족 기본 이름
// 실행: node scripts/c651-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c651'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function seed(page, url, factionId, transcendent) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ({ factionId, transcendent }) => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave(factionId, now);
    s.name = '시험';
    s.gender = 'male';
    s.help.tutorialSeen = true;
    tm.setForm(s, factionId === 'shinigami' ? 't4:water:physical' : 't4:blood:physical', now);
    if (transcendent) tm.testGrantTranscendent(s, transcendent, now);
    s.shared.tradeCoins = 99999;
    Object.assign(s.shared.items, { calm: 14, wake: 3, 'med-cure': 2, 'heal-patch': 11 });
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  }, { factionId, transcendent });
  await page.goto(`${url}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const shot = async (page, name) => { await wait(400); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  try {
    for (const [tag, fid, tr] of [['hollow', 'hollow', null], ['shinigami', 'shinigami', null], ['aizen', 'hollow', 'aizen']]) {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(`${tag}: ${e.message}`));
      const lcd = page.locator('.bha-lcd');
      const esc = async () => { await page.keyboard.press('Escape'); await wait(300); };
      try {
        await seed(page, srv.url, fid, tr);
        await page.locator('.bha-prop--outside').first().click();
        await wait(900);
        await page.locator('.bha-worldmap [data-place="market"]').first().click();
        await wait(2000);
        await page.locator('.bha-market [data-spot="shop"]').first().click();
        await wait(900);
        await lcd.locator('[role="tab"]', { hasText: '약' }).first().click();
        await wait(500);
        proof.checks[`${tag}.cards`] = await page.evaluate(() => [...document.querySelectorAll('.bha-itemcard')].map((c) => ({ id: c.dataset.item, line: c.querySelector('.bha-itemcard__detail')?.textContent, badge: c.querySelector('.bha-itemcard__badge')?.textContent, limit: c.querySelector('.bha-itemcard__limit')?.textContent ?? null })));
        if (tag !== 'aizen') await shot(page, `${tag}-01-shop-medicine`);
        await lcd.locator('.bha-itemcard[data-item="calm"]').first().click();
        await wait(600);
        proof.checks[`${tag}.calmDetail`] = await page.evaluate(() => document.querySelector('.bha-itemdialog')?.innerText ?? null);
        await shot(page, `${tag}-02-calm-detail`);
        await esc();
        if (tag === 'aizen') { await page.close(); continue; }
        await esc(); await esc();
        await page.goto(`${srv.url}?test=1`);
        await wait(1200);
        await page.getByRole('button', { name: '이어하기' }).first().click().catch(() => {});
        await wait(2200);
        await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 });
        await wait(700);
        await page.locator('.bha-chest-page [role="tab"]', { hasText: '소모품' }).first().click();
        await wait(600);
        await page.locator('.bha-chest-page [role="tab"]').filter({ hasText: /^약/ }).first().click({ timeout: 5000 });
        await wait(600);
        proof.checks[`${tag}.bag`] = await page.evaluate(() => [...document.querySelectorAll('.bha-itemcard')].map((c) => ({ id: c.dataset.item, line: c.querySelector('.bha-itemcard__detail')?.textContent, badge: c.querySelector('.bha-itemcard__badge')?.textContent })));
        await shot(page, `${tag}-03-bag-consumable`);
      } catch (e) {
        proof.errors.push(`${tag}: ${String(e.message).split('\n')[0]}`);
        await page.screenshot({ path: path.join(OUT, `${tag}-fail.png`) }).catch(() => {});
      }
      await page.close();
    }
  } finally {
    await browser.close();
    srv.close?.();
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 1));
    process.exit(0);
  }
})();
