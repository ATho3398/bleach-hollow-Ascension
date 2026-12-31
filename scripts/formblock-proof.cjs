// 진화체 고유 블록 proof (GDD 8-7 진화체 고유 블록 — 대응표): PC 844×390 1배
// 01 불 조(불 물리 블록)를 낀 채 불·물리 진화체(호로 소로) → 가방 슬롯 칸 이름 '푸에고 파투오' · 02 같은 상세 창 · 03 환생 뒤(진화체 초기화) → 원래 이름 '불 조'
// · 04 불·물리 진화체 원정 흡수 후보: 원래 블록(불 조) = '가진 블록' + 바뀐 이름 + 강화 n → n+1
// 실행: node scripts/formblock-proof.cjs <저장 폴더>
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/formblock'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** mode: 'form' = 불·물리 4단계 · 'rebirth' = 같은 몸에서 환생(불 조 이어받기) · 'absorb' = 불·물리 몸 원정 흡수 화면 */
async function seed(page, url, mode) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  const info = await page.evaluate(async (mode) => {
    const g = await import('/src/game.ts');
    const slots = await import('/src/saveSlots.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const tm = await import('/src/engine/testMode.ts');
    const x = await import('/src/engine/expedition/index.ts');
    const ab = await import('/src/engine/absorb/index.ts');
    const en = await import('/src/data/enemies/index.ts');
    const rng = await import('/src/engine/rng.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = g.newSaveData('hollow', now);
    s.name = '테스트'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.evolution.tierIndex = 3;
    s.evolution.formId = 't4:fire:physical';
    s.evolution.formHistory = ['t1:base', 't2:base', 't3:fire', 't4:fire:physical'];
    s.build = { owned: ['t-fire-a', 't-water-b', 't-fire-c'], slots: ['t-fire-a', 't-water-b', null, null], equipOrder: ['t-fire-a', 't-water-b'], enhance: { fire: 7, water: 2 } };
    // 이름 칸 캡처 (C.758): mode 'name:<factionId>:<formId>:<traitId>' = 그 진화체 몸에 그 블록을 낀 슬롯 탭
    if (mode.startsWith('name:')) {
      const [, fac, formId, traitId] = mode.split(':').length > 4 ? [null, mode.split(':')[1], mode.split(':').slice(2, -1).join(':'), mode.split(':').at(-1)] : mode.split(':');
      const t = g.newSaveData(fac, now);
      Object.assign(s, { ...t, name: '테스트', gender: 'male', help: s.help, nest: s.nest });
      s.evolution.tierIndex = 3; s.evolution.formId = formId; s.evolution.formHistory = ['t2:base', formId];
      s.build = { owned: [traitId, 't-fire-a'], slots: [traitId, 't-fire-a', null, null], equipOrder: [traitId, 't-fire-a'], enhance: { fire: 3, water: 4, earth: 2 } };
    }
    s.nest.hunger = 80; s.nest.condition = 90;
    let note = null;
    if (mode === 'rebirth') {
      const r = g.performRebirth(s, 't-fire-a', now);
      note = r.ok ? 'rebirth ok' : `rebirth ${r.reason}`;
      if (!r.ok) { s.evolution.tierIndex = 0; s.evolution.formId = null; s.evolution.formHistory = []; }
      s.build.enhance = { ...(s.build.enhance ?? {}), fire: 7 };
    }
    if (mode === 'absorb') {
      const exp = x.createExpedition({ factionId: 'hollow', seed: 5, hunger: 80, condition: 90, risk: 20, deck: ['prey-nest-a', 'rest-a'], build: s.build, evolution: s.evolution });
      const foe = { ...(en.ENEMIES.find((e) => e.element === 'fire' && e.class !== 'elite' && !e.id.startsWith('test')) ?? en.ENEMIES[0]), element: 'fire' };
      exp.absorbOffer = ab.buildOffer(rng.createRng(3), foe, exp.build, { status: 'won', finisher: null, chain3Count: 0, weakChain3Count: 0 }, 0, null, 1, ['fire']);
      if (!exp.absorbOffer.candidates.includes('t-fire-a')) exp.absorbOffer.candidates = ['t-fire-a', ...exp.absorbOffer.candidates.filter((c) => c !== 't-fire-a')].slice(0, 3);
      exp.phase = 'absorb';
      s.activeExpedition = x.serializeExpedition(exp, 1, now);
      s.lastScreen = 'expedition';
    }
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
    return { note, formId: s.evolution.formId, build: s.build };
  }, mode);
  await page.goto(`${url}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
  return info;
}

async function openSlots(page) {
  await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 });
  await wait(600);
  await page.locator('.bha-chest-page [role="tab"][data-tab="slots"]').first().click();
  await wait(900);
}
const cellNames = (page) => page.evaluate(() => [...document.querySelectorAll('.bha-sgcell')].map((b) => b.querySelector('.bha-sgcell__name')?.textContent ?? null));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, name) }); proof.shots.push(name); };
  try {
    let page = await browser.newPage(PC);
    page.on('pageerror', (e) => proof.errors.push(e.message));
    proof.checks.form = await seed(page, srv.url, 'form');
    await openSlots(page);
    proof.checks.formCells = await cellNames(page);
    await shot(page, '01-fire-physical-slots.png');
    await page.locator('.bha-sgcell').first().click(); await wait(700);
    proof.checks.formDetail = await page.evaluate(() => document.querySelector('.bha-itemmodal')?.innerText);
    await shot(page, '02-fire-physical-detail.png');
    await page.close();

    page = await browser.newPage(PC);
    page.on('pageerror', (e) => proof.errors.push(e.message));
    proof.checks.rebirth = await seed(page, srv.url, 'rebirth');
    await openSlots(page);
    proof.checks.rebirthCells = await cellNames(page);
    await shot(page, '03-after-rebirth-slots.png');
    await page.close();

    for (const [i, m] of (process.env.FB_NAMES ?? '').split(',').filter(Boolean).entries()) {
      page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(e.message));
      await seed(page, srv.url, `name:${m}`);
      await openSlots(page);
      (proof.checks.names ??= {})[m] = await cellNames(page);
      await shot(page, `0${5 + i}-name-${m.split(':')[0]}-${m.split(':').slice(1, -1).join('-').replace(/\+/g, '-')}.png`);
      await page.close();
    }
    page = await browser.newPage(PC);
    page.on('pageerror', (e) => proof.errors.push(e.message));
    await seed(page, srv.url, 'absorb');
    await page.waitForSelector('.bha-absorb__go, [data-absorb-go]', { timeout: 8000 }).catch(() => {});
    await wait(600);
    if (await page.locator('.bha-absorb__actions--modes').count()) {
      await page.locator('.bha-absorb__actions--modes [data-mode="both"]').click({ timeout: 3000 }).catch(() => {});
      await wait(300);
      await page.locator('[data-absorb-go]').click({ timeout: 3000 }).catch(() => {});
    }
    await page.waitForSelector('.bha-cand', { timeout: 8000 }).catch(() => {});
    await wait(700);
    proof.checks.cands = await page.evaluate(() => [...document.querySelectorAll('.bha-cand')].map((c) => c.textContent.replace(/\s+/g, ' ').trim()));
    await shot(page, '04-absorb-owned-candidate.png');
    await page.close();
  } catch (err) {
    proof.errors.push(String(err && err.stack || err));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop?.();
    console.log(JSON.stringify(proof, null, 1));
    process.exit(0);
  }
})();
