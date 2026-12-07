// C.650 proof (GDD 9-4 v6.377 펫 개편 · 5-2 펫 스킨): 1배 PC 844×390 + 폰 796×384.
// 01 펫 상세(PC) — 강화 4줄·고유 특성·공통 특성 3칸 · 02 같은 창(폰) · 03 공통 특성 칸 고르기 창 · 04 가방 스킨 탭 '펫' 분류 · 05 전투 중 펫 몸통박치기 순간(버프 빛남)
// 실행: node scripts/c650-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/pet-detail-mockups'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const PHONE = { viewport: { width: 796, height: 384 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function seed(page, url) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async () => {
    const g = await import('/src/game.ts');
    const slots = await import('/src/saveSlots.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const tm = await import('/src/engine/testMode.ts');
    const pet = await import('/src/engine/pet.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = g.newSaveData('hollow', now);
    s.name = '호영'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.evolution.tierIndex = 1; s.evolution.formHistory = ['t2:base']; s.evolution.formId = 't2:base';
    s.shared.unlocks.pet = now; s.shared.unlocks.gear = now; s.shared.unlocks.battleItem = now;
    const ps = s.shared.pets;
    for (const id of ['pet-gold', 'pet-seek', 'pet-kukkapuro', 'pet-yoruichi', 'pet-kon', 'pet-chappy', 'pet-wakame']) pet.grantPet(ps, id, now);
    ps.owned['pet-kukkapuro'].laps = 35;
    ps.owned['pet-kukkapuro'].up = { atk: 6, spd: 3, uval: 4, uspd: 2 };
    const a = pet.addPetTrait(ps, 'revive'); const b = pet.addPetTrait(ps, 'heal'); const c = pet.addPetTrait(ps, 'elem:fire');
    ps.traits.find((t) => t.uid === b).plus = 5; ps.traits.find((t) => t.uid === c).plus = 2;
    ps.owned['pet-kukkapuro'].slots = [a, b, null];
    pet.addPetTrait(ps, 'stat:atk');
    ps.active = 'pet-kukkapuro';
    s.shared.tradeCoins = 5000;
    s.nest.hunger = 80; s.nest.condition = 90;
    g.checkUnlocks?.(s, now);
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  });
  await page.goto(`${url}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
}

async function openPetDetail(page) {
  await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 });
  await wait(800);
  await page.getByRole('tab', { name: /^장비/ }).or(page.getByRole('button', { name: /^장비/ })).first().click({ timeout: 4000 });
  await wait(500);
  await page.getByRole('tab', { name: /^펫/ }).or(page.getByRole('button', { name: /^펫/ })).first().click({ timeout: 4000 });
  await wait(500);
  if (!(await page.locator('[data-item-dialog="pet-pet-kukkapuro"]').count())) await page.locator('.bha-itemcard').filter({ hasText: '쿠카푸로' }).first().click({ timeout: 4000 });
  await wait(700);
}

async function mock(page, variant) {
  await page.evaluate(async (v) => {
    const { pixelFit } = await import('/src/ui/bha/itemUi.ts');
    const layer = document.querySelector('[data-item-dialog="pet-pet-kukkapuro"]');
    const modal = layer.querySelector('.bha-itemmodal');
    const body = modal.querySelector('.bha-itemmodal__body');
    const right = body.querySelector('.bha-itemmodal__right');
    const info = body.querySelector('[data-pet-info]');
    const src = modal.querySelector('.bha-itemmodal__icon img').src;
    const rows = [...info.querySelectorAll('.bha-hgrow')].map((r) => ({ el: r, label: r.querySelector('.bha-hgrow__label')?.textContent ?? '', value: r.querySelector('.bha-hgrow__value')?.textContent ?? '' }));
    const mk = (tag, style, text) => { const e = document.createElement(tag); if (style) e.style.cssText = style; if (text != null) e.textContent = text; return e; };
    const artBox = (style) => { const b = mk('div', `position:relative;overflow:hidden;border-radius:var(--bha-r-md);background:var(--bha-bg-0);box-shadow:inset 0 0 0 1px var(--bha-line-1);${style}`); const img = mk('img', 'position:absolute;max-width:none;max-height:none;object-fit:fill;image-rendering:pixelated;'); img.className = 'bha-itemart bha-itemart--img'; img.src = src; b.className = 'bha-skinbox-mock'; b.append(img); return b; };
    const wrap = mk('div', 'display:grid;gap:var(--bha-sp-5);height:100%;min-height:0;');
    const aff = rows.find((r) => r.label === '친밀도');
    const rest = rows.filter((r) => r !== aff);
    if (v === 1) {
      // ① 그림 40% | 값 60% — 값 줄 그대로(라벨 왼쪽·값 오른쪽), 줄 간격 넓게
      wrap.style.gridTemplateColumns = '2fr 3fr';
      const a = artBox('height:100%;');
      const list = mk('div', 'display:flex;flex-direction:column;justify-content:space-between;min-width:0;');
      for (const r of rows) { r.el.style.padding = 'var(--bha-sp-2) 0'; list.append(r.el); }
      wrap.append(a, list);
    } else if (v === 2) {
      // ② 왼쪽 = 그림 + 이름·친밀도 묶음 / 오른쪽 = 값(라벨 위 · 값 아래 두 줄)
      wrap.style.gridTemplateColumns = '1fr 2fr';
      const left = mk('div', 'display:flex;flex-direction:column;gap:var(--bha-sp-2);min-height:0;');
      const a = artBox('flex:1 1 0;min-height:0;');
      const name = mk('b', 'font-size:var(--bha-fs-md);text-align:center;', modal.querySelector('.bha-itemmodal__name').textContent);
      const affLine = mk('small', 'text-align:center;color:var(--bha-text-2);font-size:var(--bha-fs-xs);', aff.value);
      left.append(a, name, affLine);
      const list = mk('div', 'display:flex;flex-direction:column;gap:var(--bha-sp-2);min-width:0;overflow:auto;');
      for (const r of rest) {
        const c = mk('div', 'display:flex;flex-direction:column;gap:0;padding-bottom:var(--bha-sp-1);border-bottom:1px solid var(--bha-line-1);');
        c.append(mk('small', 'color:var(--bha-text-2);font-size:var(--bha-fs-xs);', r.label));
        const val = mk('span', `font-size:var(--bha-fs-sm);color:${r.el.classList.contains('bha-hgrow--good') ? 'var(--bha-good)' : r.el.classList.contains('bha-hgrow--em') ? 'var(--bha-warn)' : 'var(--bha-text-3)'};`, r.value);
        c.append(val); list.append(c);
      }
      wrap.append(left, list);
    } else {
      // ③ 왼쪽 = 그림 + 친밀도 막대 / 오른쪽 = 값 카드(펫 공격·고유 = 넓은 카드 2장, 공통 특성 = 작은 카드 3장)
      wrap.style.gridTemplateColumns = '30% 1fr';
      const left = mk('div', 'display:flex;flex-direction:column;gap:var(--bha-sp-2);min-height:0;');
      const a = artBox('flex:1 1 0;min-height:0;');
      const m = /(\d+)\/(\d+)\)/.exec(aff.value); const lv = /친밀도 (\d)\/(\d)/.exec(aff.value);
      const g = mk('div', ''); g.className = 'bha-gauge'; const fill = mk('i', `right:${100 - (m ? (Number(m[1]) / Number(m[2])) * 100 : 0)}%;--c:var(--bha-accent);`); g.append(fill);
      left.append(a, mk('small', 'display:flex;justify-content:space-between;font-size:var(--bha-fs-xs);color:var(--bha-text-2);', null));
      left.lastChild.append(mk('b', 'color:var(--bha-text-1);', lv ? `친밀도 ${lv[1]}/${lv[2]}` : '친밀도'), mk('span', '', m ? `${m[1]}/${m[2]} 바퀴` : ''));
      left.append(g);
      const right2 = mk('div', 'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-rows:min-content;gap:var(--bha-sp-3);min-width:0;align-content:start;');
      const card = (r, span) => {
        const c = mk('div', `grid-column:span ${span};display:flex;flex-direction:column;gap:var(--bha-sp-1);padding:var(--bha-sp-3);border-radius:var(--bha-r-sm);background:var(--bha-bg-1);box-shadow:0 0 0 1px var(--bha-line-1),inset 0 1px 0 var(--bha-hi);min-width:0;`);
        c.append(mk('small', 'color:var(--bha-text-2);font-size:var(--bha-fs-xs);', r.label));
        const empty = r.value === '—';
        const [nm, ...tx] = r.value.split(' · ');
        c.append(mk('b', `font-size:var(--bha-fs-sm);color:${empty ? 'var(--bha-text-3)' : r.el.classList.contains('bha-hgrow--em') ? 'var(--bha-warn)' : 'var(--bha-good)'};`, span === 3 ? r.value : empty ? '비어 있음' : nm));
        if (span !== 3 && tx.length) c.append(mk('span', 'font-size:var(--bha-fs-xs);color:var(--bha-text-2);line-height:1.3;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;', tx.join(' · ')));
        return c;
      };
      for (const r of rest) right2.append(card(r, r.label.startsWith('공통') ? 1 : 3));
      wrap.append(left, right2);
    }
    right.replaceChildren(wrap);
    right.style.cssText = 'flex:1 1 auto;min-height:0;display:flex;flex-direction:column;';
    right.firstChild.style.flex = '1 1 auto';
    pixelFit(wrap);
  }, variant);
  await wait(500);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  try {
    for (const v of [1, 2, 3]) {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(e.message));
      await seed(page, srv.url);
      await openPetDetail(page);
      if (v === 1) await shot(page, '00-now');
      await mock(page, v);
      await shot(page, `0${v}-plan-${v}`);
      await page.close();
    }
  } catch (err) {
    proof.errors.push(String(err).slice(0, 400));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    await browser.close();
    await srv.close?.();
    console.log(JSON.stringify(proof, null, 2));
  }
})();
