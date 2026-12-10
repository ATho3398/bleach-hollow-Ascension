// C.813 proof (불 해방 블록 그림 5장 — GDD 7-6): 1배 844×390. 사신 불+물리·불+특수·불+혼합 · 호로 불+물리·불+혼합 × 전투 블록 바(해방 블록) + 해방 블록 칸
// 실행: node scripts/c813-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c813'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const vis = (loc) => loc.filter({ visible: true });

async function seed(page, url, o) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async (o) => {
    const g = await import('/src/game.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const store = o.test ? tm.testStorage(localStorage) : localStorage;
    const now = Date.now();
    const s = g.newSaveData(o.faction, now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.nest.hunger = 30; s.nest.condition = 90;
    if (o.test) { tm.fillAllUnlocked(s); if (o.form) tm.setForm(s, o.form); }
    if (o.slots) { s.build.slots = [...o.slots, ...s.build.slots.slice(o.slots.length)].slice(0, s.build.slots.length); s.build.owned = [...new Set([...(s.build.owned ?? []), ...o.slots.filter(Boolean), ...(o.owned ?? [])])]; }
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  }, o);
  await page.goto(`${url}${o.test ? '?test=1' : ''}`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
}

async function enterTestBattle(page) {
  await page.getByRole('button', { name: /더보기/ }).first().click({ timeout: 3000 });
  await wait(400);
  await page.getByRole('button', { name: '테스트', exact: true }).first().click({ timeout: 3000 });
  await wait(700);
  await page.locator('.bha-test-page .bha-viewtitle, .bha-test-page [aria-haspopup]').first().click({ timeout: 2000 }).catch(() => {});
  await wait(300);
  await page.getByRole('option', { name: '바로 전투' }).first().click({ timeout: 3000 });
  await wait(600);
  await page.getByRole('button', { name: '전투 들어가기' }).first().click({ timeout: 3000 });
  await wait(800);
  const ok = page.getByRole('button', { name: '확인', exact: true }).filter({ visible: true });
  if (await ok.count()) await ok.last().click({ timeout: 3000 });
  await page.waitForFunction(() => !!window.__bhaCombat && window.__bhaCombat.tick > 40, null, { timeout: 15000 });
  await page.evaluate(() => {
    const s = window.__bhaCombat;
    s.enemy.maxHp *= 50; s.enemy.hp = s.enemy.maxHp; s.player.maxHp *= 3; s.player.hp = s.player.maxHp;
    s.spawnTimer = 1e9; s.enemy.attackTimer = 1e9; s.enemy.actionTimer = 1e9; s.params.timeLimitSeconds = 1e6; s.player.attackTimer = 1e9;
  });
}

/** 바에 블록을 놓는다: 'a'|'b'|'c' = 그 계열 기본 블록, 't-…' = 그 특성 블록, 'lib' = 해방 블록 */
const setTray = (page, list) => page.evaluate(async (list) => {
  const c = await import('/src/engine/combat/combat.ts');
  const T = await import('/src/data/traits/index.ts');
  const s = window.__bhaCombat;
  s.tray = list.map((k) => {
    const uid = s.nextUid++;
    if (k === 'lib') return { uid, kind: 'liberation' };
    if (k.length === 1) return { uid, kind: 'skill', traitId: c.BASIC_SKILL_ID, family: `family-${k}` };
    const t = T.getTrait(k);
    return { uid, kind: 'skill', traitId: k, family: t.family, element: t.element };
  });
}, list);

const trayInfo = (page) => page.evaluate(() => ({
  blocks: [...document.querySelectorAll('.bha-v2tray__grid .bha-block')].map((b) => ({ kind: b.dataset.kind, art: b.querySelector('.bha-btile')?.dataset.art ?? null, glyph: b.querySelector('.bha-block__glyph')?.textContent ?? null, label: b.getAttribute('aria-label') })),
  chains: [...document.querySelectorAll('.bha-v2chain')].map((c) => ({ tab: c.textContent, plate: getComputedStyle(c, '::before').backgroundColor })),
  tileSize: (() => { const t = document.querySelector('.bha-v2tray__grid .bha-btile'); const r = t?.getBoundingClientRect(); return r ? [r.width, r.height] : null; })(),
}));

async function toAbsorb(page) {
  await page.locator('.bha-prop--outside').first().click({ timeout: 4000 });
  await wait(1000);
  await page.locator('.bha-worldmap [data-place="adventure"]').first().click({ timeout: 4000 });
  await wait(1800);
  for (let i = 0; i < 6 && (await page.locator('.bha-lcd [data-dev-layer]').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
  await page.locator('.bha-lcd').getByRole('button', { name: '★1', exact: true }).first().click({ timeout: 3000 }).catch(() => {});
  await wait(400);
  await page.locator('.bha-lcd').getByRole('button', { name: '출발', exact: true }).first().click({ timeout: 3000 }).catch(() => {});
  await wait(1200);
  for (let t = 0; t < 300 && !(await page.locator('.bha-absorb__actions--modes, .bha-cand').count()); t++) {
    const depart = vis(page.getByRole('button', { name: /출발$/ }));
    if (await depart.count()) { await depart.first().click({ timeout: 2000 }).catch(() => {}); await wait(800); continue; }
    const eat = vis(page.getByRole('button', { name: /하러 가기$/ }));
    const layerGo = vis(page.locator('.bha-lcd [data-dev-layer] button.bha-btn--primary'));
    if (await eat.count()) await eat.first().click({ timeout: 2000 }).catch(() => {});
    else if (await layerGo.count()) await layerGo.first().click({ timeout: 2000 }).catch(() => {});
    await wait(500);
  }
  if (await page.locator('.bha-absorb__actions--modes').count()) {
    await page.locator('.bha-absorb__actions--modes [data-mode="both"]').click({ timeout: 3000 }).catch(() => {});
    await wait(300);
    await page.locator('[data-absorb-go]').click({ timeout: 3000 }).catch(() => {});
  }
  await wait(1200);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  const zoom = async (page, sel, name) => { const el = page.locator(sel).first(); if (!(await el.count())) return; const b = await el.boundingBox(); const p2 = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 4 }); await p2.close(); await el.screenshot({ path: path.join(OUT, `${name}.png`), scale: 'css' }); proof.shots.push(`${name}.png`); };
  let n = 1;
  try {
    for (const [faction, tag, form] of [['shinigami', 's-physical', 't4:fire:physical'], ['shinigami', 's-special', 't4:fire:special'], ['shinigami', 's-mixed', 't4:fire:mixed'], ['hollow', 'h-physical', 't4:fire:physical'], ['hollow', 'h-mixed', 't4:fire:mixed']]) {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(`${tag}: ${e.message.slice(0, 200)}`));
      try {
        await seed(page, srv.url, { faction, test: true, form });
        await enterTestBattle(page);
        await setTray(page, ['lib', 'a', 'b', 'c', 'lib', 'a', 'a', 'a']);
        await wait(600);
        proof.checks[tag] = await trayInfo(page);
        await shot(page, `${String(n++).padStart(2, '0')}-battle-${tag}`);
        await page.locator('.bha-v2tray__grid .bha-block[data-kind="release"]').first().screenshot({ path: path.join(OUT, `${String(n++).padStart(2, '0')}-tile-${tag}.png`) });
      } catch (e) { proof.errors.push(`${tag}: ${String(e && e.stack || e).slice(0, 400)}`); }
      await page.close();
    }
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof.checks, null, 1).slice(0, 1500), proof.errors);
    await browser.close();
    srv.stop();
  }
})();
