// C.875 proof (사용자 2026-12-15 "호로 스킨 기본 하나만 놔두고 눌러서 색 지정가능한 방식으로 수정" · "스킨창도 뱀형같은거 중간 안맞음"). 1배 844×390.
// 01 스킨 창 = 호로 카드 하나 · 02 색 고르기 열림(청해 고름 + 잠긴 홍염 조건 줄) · 03 색 바꾼 홈 · 04 아쥬커스 탭(뱀형 가운데) · 05 '새 색!' 창
// proof.json = 카드마다 그림 보이는 부분 가운데 ↔ 그림 칸 가운데 오차(px) · 칩·버튼 자리(색 바꿔도 같음)
// 실행: node scripts/c875-proof.cjs   (MEASURE_ONLY=1 → 오차 표만, 캡처 없음)
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c875');
const ONLY = !!process.env.MEASURE_ONLY;
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function seed(page, mode) {
  await page.evaluate(async (mode) => {
    localStorage.clear();
    const g = await import('/src/game.ts');
    const F = await import('/src/data/factions/index.ts');
    const S = await import('/src/data/skins/index.ts');
    const shop = await import('/src/data/shop/index.ts');
    const slots = await import('/src/saveSlots.ts');
    const now = Date.now();
    const s = g.newSaveData('hollow', now);
    g.applyStartLook(s, F.getFaction('hollow'), 0.5);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true; s.help.guides = {};
    s.runLog.runs.push({ at: now - 600_000 });
    s.nest.bond = 100; s.nest.hunger = 0; s.nest.weakened = false;
    if (mode === 'colors') {
      s.shared.cosmetics.push(shop.skinItemId('hollowwater')); // 이미 얻은 속성 스킨 = 열린 색
      s.evolution.lifeElementAbsorbs = { water: 15, fire: 7 };
    } else {
      for (const d of S.skinsFor('hollow')) if (!s.shared.cosmetics.includes(shop.skinItemId(d.id))) s.shared.cosmetics.push(shop.skinItemId(d.id));
      s.evolution.lifeElementAbsorbs = {};
    }
    slots.writeSlotSave(localStorage, s, 1); slots.touchSlot(localStorage, 1, now); slots.markTutorialDoneHere(localStorage, now);
  }, mode);
}
async function enter(page, url) {
  await page.goto(url); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
  for (let i = 0; i < 3; i++) await page.locator('.bha-confirm .bha-btn').filter({ hasText: /^(나중에|확인)$/ }).first().click({ timeout: 300 }).catch(() => {});
}
async function openSkinTab(page) {
  await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 }); await wait(900);
  await page.locator('[role="tab"]').filter({ hasText: /^스킨/ }).first().click({ timeout: 3000 }); await wait(600);
  await page.locator('[role="tab"]').filter({ hasText: /^캐릭터/ }).first().click({ timeout: 3000 }).catch(() => {}); await wait(900);
}
// 카드 그림: 보이는 부분(알파 > 8) 상자 가운데 ↔ 그림 칸 가운데
const measure = (page) => page.evaluate(() => [...document.querySelectorAll('.bha-skinpick .bha-itemcard')].map((c) => {
  const box = c.querySelector('.bha-itemcard__art'), img = box?.querySelector('img');
  if (!img || !img.naturalWidth) return { name: c.querySelector('.bha-itemcard__name')?.textContent, art: false };
  const nw = img.naturalWidth, nh = img.naturalHeight;
  const cv = document.createElement('canvas'); cv.width = nw; cv.height = nh;
  const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0);
  const d = cx.getImageData(0, 0, nw, nh).data;
  let x0 = nw, y0 = nh, x1 = -1, y1 = -1;
  for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) if (d[(y * nw + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const ir = img.getBoundingClientRect(), br = box.getBoundingClientRect();
  const k = ir.width / nw;
  const cxv = ir.left + ((x0 + x1 + 1) / 2) * k, cyv = ir.top + ((y0 + y1 + 1) / 2) * k;
  const r1 = (v) => Math.round(v * 10) / 10;
  return { name: c.querySelector('.bha-itemcard__name')?.textContent, dx: r1(cxv - (br.left + br.width / 2)), dy: r1(cyv - (br.top + br.height / 2)), over: r1(Math.max(0, br.left - (ir.left + x0 * k), ir.left + (x1 + 1) * k - br.right, br.top - (ir.top + y0 * k), ir.top + (y1 + 1) * k - br.bottom)), z: r1(k * 100) / 100 };
}));

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [];
  const facts = { center: {} };
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => errors.push(e.message));
    const url = srv.url;
    await page.goto(url);

    if (!ONLY) {
      // ── 색 고르기 ──
      await seed(page, 'colors');
      await enter(page, url);
      await openSkinTab(page);
      facts.cards = await page.evaluate(() => [...document.querySelectorAll('.bha-skinpick .bha-itemcard')].map((c) => c.innerText.replace(/\n/g, ' ')));
      await page.screenshot({ path: path.join(OUT, '01-skin-one-card.png') });
      await page.locator('.bha-skinpick .bha-itemcard').filter({ hasText: '호로' }).first().click(); await wait(900);
      const rects = () => page.evaluate(() => ({
        chips: [...document.querySelectorAll('.bha-skinpick__chips--color .bha-skinpick__chip')].map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height), b.innerText.trim(), b.classList.contains('is-locked')]; }),
        btn: (() => { const b = document.querySelector('[data-act="skin-equip"]'); const r = b?.getBoundingClientRect(); return r ? [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height), b.textContent] : null; })(),
        note: document.querySelector('.bha-skinpick__note--fixed')?.textContent ?? null,
      }));
      facts.pickOpen = await rects();
      await page.locator('.bha-skinpick__chip').filter({ hasText: '청해' }).first().click(); await wait(500);
      facts.afterWater = await rects();
      facts.savedSkin = await page.evaluate(async () => { const g = await import('/src/game.ts'); const slots = await import('/src/saveSlots.ts'); return g.loadSave(localStorage, slots.slotKey(1))?.skin; });
      await page.locator('.bha-skinpick__chip').filter({ hasText: '홍염' }).first().click(); await wait(400);
      facts.afterLocked = await rects();
      await page.screenshot({ path: path.join(OUT, '02-color-pick-open.png') });
      facts.sameLayout = JSON.stringify(facts.pickOpen.chips.map((c) => c.slice(0, 4))) === JSON.stringify(facts.afterLocked.chips.map((c) => c.slice(0, 4)))
        && JSON.stringify(facts.pickOpen.btn.slice(0, 4)) === JSON.stringify(facts.afterLocked.btn.slice(0, 4));
      await page.keyboard.press('Escape'); await wait(400);
      await page.locator('.bha-itemdialog .bha-itemmodal__close').first().click({ timeout: 800 }).catch(() => {}); await wait(400);
      await enter(page, url); await wait(800);
      await page.screenshot({ path: path.join(OUT, '03-home-water.png') });
      // 05 '새 색!' 창: 불 누적 흡수 = 기준 → 홈
      await page.evaluate(async () => {
        const slots = await import('/src/saveSlots.ts'); const g = await import('/src/game.ts');
        const s = g.loadSave(localStorage, slots.slotKey(1)); s.evolution.lifeElementAbsorbs = { water: 15, fire: 15 }; slots.writeSlotSave(localStorage, s, 1);
      });
      await enter(page, url); await wait(900);
      facts.unlockPopup = await page.locator('.bha-skinunlock').first().innerText({ timeout: 3000 }).catch(() => '');
      await page.screenshot({ path: path.join(OUT, '05-new-color-popup.png') });
    }

    // ── 가운데 맞춤: 모든 스킨 보유 ──
    await seed(page, 'all');
    await enter(page, url);
    await openSkinTab(page);
    for (const cls of ['진화체', '특수', '한정']) {
      await page.locator('.bha-skinpick__cls [role="tab"]').filter({ hasText: cls }).first().click().catch(() => {}); await wait(600);
      const subs = await page.locator('.bha-skinpick__sub [role="tab"]').allInnerTexts().catch(() => []);
      const list = subs.length ? subs : [''];
      for (let i = 0; i < list.length; i++) {
        if (subs.length) { await page.locator('.bha-skinpick__sub [role="tab"]').nth(i).click(); await wait(900); }
        const label = `${cls}/${list[i].replace(/\s+/g, ' ').trim()}`;
        // 격자가 스크롤되면 끝까지 내리며 잰다
        const seen = new Map();
        for (let k = 0; k < 8; k++) {
          for (const r of await measure(page)) seen.set(r.name + ':' + seen.size, r);
          const more = await page.evaluate(() => { const g = document.querySelector('.bha-skinpick .bha-itemgrid'); if (!g || g.scrollTop + g.clientHeight >= g.scrollHeight - 2) return false; g.scrollTop += g.clientHeight; return true; });
          if (!more) break;
          await wait(500);
        }
        const uniq = [...new Map([...seen.values()].map((r) => [r.name, r])).values()];
        facts.center[label] = uniq;
        if (!ONLY && /아쥬커스/.test(label)) {
          await page.evaluate(() => { const g = document.querySelector('.bha-skinpick .bha-itemgrid'); if (g) g.scrollTop = 0; }); await wait(400);
          await page.screenshot({ path: path.join(OUT, '04-ajuchas-centered.png') });
        }
      }
    }
    const all = Object.values(facts.center).flat().filter((r) => r.art !== false);
    facts.maxErr = { dx: Math.max(...all.map((r) => Math.abs(r.dx))), dy: Math.max(...all.map((r) => Math.abs(r.dy))), count: all.length, maxOver: Math.max(...all.map((r) => r.over)) };
    await page.close();
  } finally {
    await browser.close();
    srv.stop();
  }
  facts.errors = errors;
  fs.writeFileSync(path.join(OUT, ONLY ? 'measure-only.json' : 'proof.json'), JSON.stringify(facts, null, 2));
  console.log(JSON.stringify({ cards: facts.cards, pickOpen: facts.pickOpen?.chips?.length, afterWater: facts.afterWater?.note, savedSkin: facts.savedSkin, afterLocked: facts.afterLocked?.note, sameLayout: facts.sameLayout, unlockPopup: facts.unlockPopup, maxErr: facts.maxErr, errors }, null, 1));
})();
