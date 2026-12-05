// C.647 proof (GDD 8-6 v6.374 4단계 특성 풀): 1배.
// 01·02 상태 화면 특성 칸 — 일반(완력)·히든(강타, '히든' 표시)·조건부(단짝 교감 70↑: 켜짐/꺼짐) · PC 844×390 + 폰 796×384(터치)
// 03 진화 결과 — 히든 특성을 받은 줄 '히든 특성!' (evolutionView 를 게임 화면 자리에 바로 열고 연출 끝에서 화면 터치)
// 실행: node scripts/c647-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c647'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const PHONE = { viewport: { width: 796, height: 384 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function seed(page, url, bond) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  return page.evaluate(async (bondValue) => {
    const g = await import('/src/game.ts');
    const slots = await import('/src/saveSlots.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const tm = await import('/src/engine/testMode.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = g.newSaveData('hollow', now);
    s.name = '호영'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    const e = s.evolution;
    e.tierIndex = 3; e.formHistory = ['t2:base', 't3:normal', 't4:normal:physical']; e.formId = 't4:normal:physical';
    e.abilities = { owned: { 't4:wanryeok': 1, 't4:kangta': 1, 't4:danjjak': 1 }, equipped: ['t4:wanryeok', 't4:kangta', 't4:danjjak'], slots: 3, tier4Ever: true };
    s.rebirth.count = 1;
    s.nest.bond = bondValue; s.nest.hunger = 20; s.nest.condition = 90;
    g.checkUnlocks?.(s, now);
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
    return { owned: Object.keys(e.abilities.owned), bond: s.nest.bond };
  }, bond);
}

async function openStatus(page, url, proof, name) {
  await page.goto(`${url}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
  await page.locator('.bha-room__status').first().click({ timeout: 4000 });
  await wait(1000);
  const box = page.locator('[data-ability-slots]').first();
  await box.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await wait(400);
  // 열려 있는 ⓘ 설명 창은 닫는다 (특성 칸이 보이게)
  for (let i = 0; i < 3 && (await page.locator('.bha-infotip__body, [role="tooltip"]').filter({ visible: true }).count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
  await box.locator('b').first().click({ timeout: 2000 }).catch(() => undefined);
  await wait(300);
  proof.checks[name] = await box.evaluate((el) => ({
    text: el.textContent.replace(/\s+/g, ' ').trim(),
    hidden: el.querySelectorAll('[data-trait-hidden]').length,
    cond: [...el.querySelectorAll('[data-trait-cond]')].map((x) => x.dataset.traitCond),
  }));
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  try {
    // 01 PC — 교감 80(단짝 켜짐)
    {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(`pc: ${e.message}`));
      proof.checks.seedPc = await seed(page, srv.url, 80);
      await openStatus(page, srv.url, proof, 'statusPc');
      await shot(page, '01-status-traits-pc');
      await page.close();
    }
    // 02 폰 — 교감 30(단짝 꺼짐)
    {
      const page = await browser.newPage(PHONE);
      page.on('pageerror', (e) => proof.errors.push(`phone: ${e.message}`));
      proof.checks.seedPhone = await seed(page, srv.url, 30);
      await openStatus(page, srv.url, proof, 'statusPhone');
      await shot(page, '02-status-traits-phone');
      await page.close();
    }
    // 03 진화 결과 — 히든 특성
    {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(`evolve: ${e.message}`));
      await page.goto(srv.url);
      await wait(1200);
      await page.evaluate(async () => {
        const fac = (await import('/src/data/factions/index.ts')).getFaction('hollow');
        const evo = await import('/src/data/evolution/index.ts');
        const panel = await import('/src/ui/evolutionPanel.ts');
        const room = await import('/src/engine/faction.ts');
        const battle = await import('/src/ui/bha/battle.ts');
        const art = battle.heroArtOf(room.roomOf(fac), 'hollow', 3, null);
        const fromArt = battle.heroArtOf(room.roomOf(fac), 'hollow', 2, null);
        const host = document.querySelector('.bha-stage')?.parentElement ?? document.body;
        panel.evolutionView(host, fac, 2, 3, evo.getForm('t4:normal:physical'), () => undefined, 4, {
          elements: [], ability: null, art, fromArt,
          abilityGain: { kind: 'replaced', id: 't4:kangta', from: 'el:normal', hidden: true }, abilityScale: 1, abilitySlotsAdded: 1, abilitySlots: 2,
        });
      });
      await page.locator('.bha-evolve__tapgo').waitFor({ state: 'visible', timeout: 15000 });
      await page.locator('.bha-evolve__tapgo').click({ timeout: 3000 });
      await wait(1200);
      proof.checks.evolveRows = await page.locator('.bha-evolve__info').first().evaluate((el) => el.textContent.replace(/\s+/g, ' ').trim()).catch((e) => String(e).slice(0, 200));
      const row = page.locator('.bha-evolve__info').getByText('히든 특성!').first();
      if (await row.count()) await row.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await wait(300);
      await shot(page, '03-evolve-hidden-trait');
      await page.close();
    }
  } catch (err) {
    proof.errors.push(String(err && err.stack || err).slice(0, 600));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop?.();
    srv.close?.();
    console.log(JSON.stringify(proof, null, 2));
    process.exit(0);
  }
})();
