// C.648 proof (GDD 9-1·6-6·5절·14절 v6.375 — 사용자 2026-12-05 UI 9건): 1배, PC 844×390 + 폰 796×384.
// 05 캐릭터 변경 카드(아이젠·이치고 그림 칸 안) · 09 가방 스킨 초월자 카드
// 01/02 무기 탭(대각선 칼·부위 칸 제각각·무기 능력 칸) · 03/04 타일 합성 창(같은 3장 → +, 다른 3장 → ?) · 05 스킨 고르기(초월자 카드 그림 칸 안) · 06 타일 배치 머리줄([?]·골드 칩)
// 07 장비 칸 누르기 → 그 분류 탭(옵션 창 없음) · 08 소모품 카드('사용' 칩 없음)
// 실행: node scripts/c648-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c648'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const PHONE = { viewport: { width: 796, height: 384 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function seed(page, url, factionId) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ({ factionId }) => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const gear = await import('/src/engine/gear.ts');
    const wp = await import('/src/engine/weapon.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave(factionId, now);
    s.name = '시험';
    s.gender = 'male';
    s.help.tutorialSeen = true;
    tm.setForm(s, factionId === 'shinigami' ? 't4:water:physical' : 't4:blood:physical', now);
    for (const id of ['aizen', 'ichigo']) tm.testGrantTranscendent(s, id, now);
    s.skin = 'trskin:ichigo:bloodchain'; // 지금 트랙 = 이치고(혈쇄) — 캐릭터 변경 카드에 칼 그림
    const add = (o) => gear.grantGear(s.shared.gear, gear.rollGear(o, Math.random), now);
    const a = add({ kind: 'armor', grade: 'epic', star: 4 });
    add({ kind: 'shoes', grade: 'rare', star: 3 });
    add({ kind: 'accessory', grade: 'rare', star: 4 });
    gear.equipGear(s.shared.gear, a.uid);
    s.weapon = { parts: { handle: 3, guard: 2, blade: 6, engrave: 5 }, engraves: [wp.engraveId('sp-elite', 'epic'), null] };
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  }, { factionId });
  await page.goto(`${url}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
}

async function openBag(page, tabText) {
  await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 });
  await wait(700);
  if (tabText) {
    await page.locator('.bha-chest-page .bha-lcdpage__aside [role="tab"]', { hasText: tabText }).first().click();
    await wait(600);
  }
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const shot = async (page, name) => { await wait(350); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  const overlaps = (page, a, b) => page.evaluate(([a, b]) => {
    const A = document.querySelector(a)?.getBoundingClientRect(); const B = document.querySelector(b)?.getBoundingClientRect();
    if (!A || !B) return null;
    return !(A.right <= B.left || B.right <= A.left || A.bottom <= B.top || B.bottom <= A.top);
  }, [a, b]);
  try {
    for (const [tag, dev] of [['pc', PC], ['phone', PHONE]]) {
      const page = await browser.newPage(dev);
      page.on('pageerror', (e) => proof.errors.push(`${tag}: ${e.message}`));
      await seed(page, srv.url, 'shinigami');
      // 무기 탭
      await openBag(page, '무기');
      proof.checks[`${tag}.weaponSlots`] = await page.evaluate(() => [...document.querySelectorAll('.bha-wpslot')].map((b) => { const r = b.getBoundingClientRect(); return { part: b.dataset.part, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; }));
      proof.checks[`${tag}.slotOverlap`] = await page.evaluate(() => {
        const rs = [...document.querySelectorAll('.bha-wpslot, .bha-wpboard__who, .bha-wpability')].map((b) => b.getBoundingClientRect());
        let n = 0; for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) { const A = rs[i], B = rs[j]; if (!(A.right <= B.left || B.right <= A.left || A.bottom <= B.top || B.bottom <= A.top)) n++; } return n;
      });
      proof.checks[`${tag}.ability`] = await page.evaluate(() => (document.querySelector('.bha-wpability')?.textContent ?? '').slice(0, 120));
      await shot(page, `${tag}-01-weapon`);
      // 장비 탭 → 장착 칸 누르기
      await page.locator('.bha-chest-page .bha-lcdpage__aside [role="tab"]', { hasText: '장비' }).first().click();
      await wait(600);
      await page.locator('.bha-eqslot[data-slot="shoes"]').click();
      await wait(500);
      proof.checks[`${tag}.slotClick`] = await page.evaluate(() => ({ dialog: !!document.querySelector('.bha-itemdialog'), tab: document.querySelector('.bha-eqright [role="tab"].is-on, [aria-label="장비 분류"] .is-on')?.textContent?.trim() ?? null, empty: document.querySelector('.bha-itemgrid__empty')?.textContent?.trim() ?? null }));
      await page.locator('.bha-eqslot[data-slot="armor"]').click();
      await wait(500);
      proof.checks[`${tag}.wornSlotClick`] = await page.evaluate(() => ({ dialog: !!document.querySelector('.bha-itemdialog'), tab: document.querySelector('[aria-label="장비 분류"] .is-on')?.textContent?.trim() ?? null }));
      if (tag === 'pc') await shot(page, `${tag}-07-equip-slot-tab`);
      // 소모품 탭
      await page.locator('.bha-chest-page .bha-lcdpage__aside [role="tab"]', { hasText: '소모품' }).first().click();
      await wait(600);
      proof.checks[`${tag}.useChips`] = await page.evaluate(() => [...document.querySelectorAll('.bha-itemcard__foot')].filter((f) => f.textContent.trim() === '사용').length);
      if (tag === 'pc') await shot(page, `${tag}-08-consumables`);
      // 타일 합성 창
      await page.locator('.bha-chest-page .bha-lcdpage__aside [role="tab"]', { hasText: '타일' }).first().click();
      await wait(600);
      await page.locator('[data-sc="synth"]').click();
      await wait(500);
      const items = page.locator('.bha-tsynth__item:not(.is-off)');
      const first = await items.first().getAttribute('data-add');
      for (let i = 0; i < 3; i++) { await page.locator(`.bha-tsynth__item[data-add="${first}"]`).click(); await wait(120); }
      proof.checks[`${tag}.synthSame`] = await page.evaluate(() => ({ kind: document.querySelector('[data-result]')?.dataset.result, tile: document.querySelector('[data-result]')?.dataset.tile, text: document.querySelector('.bha-tsynth__result')?.textContent }));
      await shot(page, `${tag}-03-synth-same`);
      await page.locator('[data-act="synth-clear"]').click();
      await wait(200);
      const ids = await page.evaluate(() => [...document.querySelectorAll('.bha-tsynth__item:not(.is-off)')].map((b) => b.dataset.add).slice(0, 3));
      for (const id of ids) { await page.locator(`.bha-tsynth__item[data-add="${id}"]`).click(); await wait(120); }
      proof.checks[`${tag}.synthDiff`] = await page.evaluate(() => ({ kind: document.querySelector('[data-result]')?.dataset.result, text: document.querySelector('.bha-tsynth__result')?.textContent }));
      await shot(page, `${tag}-04-synth-diff`);
      await page.locator('[data-act="synth-go"]').click();
      await wait(500);
      proof.checks[`${tag}.synthDone`] = await page.evaluate(() => document.querySelector('.bha-toast, [role="status"]')?.textContent?.replace(/\s+/g, ' ').trim() ?? null);
      await page.keyboard.press('Escape');
      await wait(300);
      // 스킨 고르기 — 초월자 분류
      await page.locator('.bha-chest-page .bha-lcdpage__aside [role="tab"]', { hasText: '스킨' }).first().click();
      await wait(600);
      await wait(1500); // 합성 알림 띠가 걷힌 뒤
      const tsub = page.locator('.bha-skinpick__sub [role="tab"]', { hasText: '초월자' });
      if (await tsub.count()) { await tsub.first().click(); await wait(800); }
      proof.checks[`${tag}.skinOverflow`] = await page.evaluate(() => [...document.querySelectorAll('.bha-itemcard')].map((c) => {
        const a = c.querySelector('.bha-itemcard__art')?.getBoundingClientRect(); const im = c.querySelector('.bha-itemcard__art img, .bha-itemcard__art canvas')?.getBoundingClientRect();
        return a && im ? { name: c.querySelector('.bha-itemcard__name')?.textContent, over: im.left < a.left - 0.5 || im.right > a.right + 0.5 || im.top < a.top - 0.5 || im.bottom > a.bottom + 0.5, art: [Math.round(a.width), Math.round(a.height)], img: [Math.round(im.width), Math.round(im.height)] } : null;
      }).filter(Boolean));
      if (tag === 'pc') await shot(page, `${tag}-09-skins`);
      // 타일 배치 머리줄
      await page.locator('.bha-chest-page .bha-lcdpage__aside [role="tab"]', { hasText: '타일' }).first().click();
      await wait(500);
      await page.locator('[data-sc="tile-place"]').click();
      await wait(1200);
      proof.checks[`${tag}.helpVsCorner`] = await overlaps(page, '.bha-exp__head [aria-label="도움말"]', '.bha-corner');
      await shot(page, `${tag}-06-tile-place-head`);
      await page.close();
      // 캐릭터 변경 카드 (사진 5): 그림이 카드 칸 안에 다 (배율 없음)
      const cp = await browser.newPage(dev);
      cp.on('pageerror', (e) => proof.errors.push(`${tag}: ${e.message}`));
      await seed(cp, srv.url, 'shinigami');
      await cp.getByRole('button', { name: /더보기/ }).first().click();
      await wait(500);
      await cp.getByRole('button', { name: '캐릭터 변경' }).first().click();
      await wait(1500);
      proof.checks[`${tag}.charpick`] = await cp.evaluate(() => [...document.querySelectorAll('.bha-charpick__card')].map((c) => {
        const a = c.querySelector('.bha-dexart')?.getBoundingClientRect(); const n = c.querySelector('.bha-dexart > img, .bha-dexart > canvas');
        const r = n?.getBoundingClientRect();
        return { name: c.querySelector('.bha-dexcard__name, .bha-itemcard__name')?.textContent, transform: n ? getComputedStyle(n).transform : null, inside: !r || !a ? null : r.left >= a.left - 0.5 && r.right <= a.right + 0.5 && r.top >= a.top - 0.5 && r.bottom <= a.bottom + 0.5 };
      }));
      await shot(cp, `${tag}-05-charpick`);
      await cp.close();
    }
  } catch (e) {
    proof.errors.push(String(e && e.stack || e));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
  }
})();
