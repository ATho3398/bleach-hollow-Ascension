// C.583 proof (GDD 8-7 v6.273 → v6.278 흙 속성 강화): 1배 844×390.
// 01 호로 흙·혼합(토르투가) 상태 화면 고유 능력 줄 — 반사 60% · 지각 파열(그 방어막 ×2 흙 피해 + 적 경직 0.4초)
// 02 전투 중 지각 파열 — 시간 방어막이 끝나는 순간(엔진 규칙 그대로): '지각 파열!' 글자·피해 숫자·흙 색 충격 도트(impacts-crit-hit-earth)·흔들림
// 실행: node scripts/c583-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c583'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const FORM = 't4:earth:mixed';

/** 4단계 호로 흙·혼합(토르투가) 세이브를 슬롯 1에 쓰고 이어하기 */
async function seed(page, url) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async (formId) => {
    const g = await import('/src/game.ts');
    const slots = await import('/src/saveSlots.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const tm = await import('/src/engine/testMode.ts');
    const evo = await import('/src/engine/evolution/index.ts');
    const data = await import('/src/data/evolution/index.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = g.newSaveData('hollow', now);
    s.name = '호영';
    s.gender = 'male';
    s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    const e = s.evolution;
    e.tierIndex = 3;
    e.formHistory = ['t2:base', 't3:earth', formId];
    e.formId = formId;
    e.ascended = true;
    const rep = evo.representativeAbility(data.getForm(formId), 'hollow');
    e.abilities = rep ? { owned: { [rep.id]: 1 }, equipped: [rep.id], slots: 2, tier4Ever: true } : { owned: {}, equipped: [], slots: 2, tier4Ever: true };
    while (s.build.slots.length < 6) s.build.slots.push(null);
    s.nest.hunger = 80;
    s.nest.condition = 90;
    g.checkUnlocks?.(s, now);
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  }, FORM);
  await page.goto(`${url}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  else {
    await page.getByRole('button', { name: '불러오기' }).click({ timeout: 5000 });
    await wait(500);
    await page.locator('.bha-slot').first().click();
    await page.getByRole('button', { name: '확인' }).click({ timeout: 3000 });
  }
  await wait(2500);
  for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
}

async function openTest(page, tabName) {
  await page.getByRole('button', { name: /더보기/ }).first().click({ timeout: 3000 });
  await wait(400);
  await page.getByRole('button', { name: '테스트', exact: true }).first().click({ timeout: 3000 });
  await wait(700);
  await page.locator('.bha-test-page .bha-viewtitle, .bha-test-page [aria-haspopup]').first().click({ timeout: 2000 }).catch(() => {});
  await wait(300);
  await page.getByRole('option', { name: tabName }).or(page.getByRole('menuitemradio', { name: tabName })).or(page.getByRole('button', { name: tabName })).first().click({ timeout: 3000 });
  await wait(600);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  try {
    // 01 상태 화면 고유 능력 줄
    {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(`01: ${e.message}`));
      await seed(page, srv.url);
      await page.locator('.bha-room__status').first().click({ timeout: 4000 });
      await wait(1000);
      const uniq = page.locator('[data-evo-unique]').first();
      await uniq.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await page.mouse.move(2, 2);
      await wait(400);
      proof.checks.uniqueText = await uniq.evaluate((el) => el.textContent.replace(/\s+/g, ' ').trim());
      await shot(page, '01-hollow-earth-mixed-ability-detail');
      await page.close();
    }
    // 02 전투 중 지각 파열
    {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(`02: ${e.message}`));
      await seed(page, srv.url);
      await openTest(page, '바로 전투');
      await page.getByRole('button', { name: '전투 들어가기' }).first().click({ timeout: 3000 });
      await wait(800);
      const ok = page.getByRole('button', { name: '확인', exact: true }).filter({ visible: true });
      if (await ok.count()) await ok.last().click({ timeout: 3000 });
      await page.waitForFunction(() => !!window.__bhaCombat && window.__bhaCombat.tick > 5, null, { timeout: 15000 });
      await wait(1200); // 도트 시트 받기
      proof.checks.before = await page.evaluate(() => {
        const s = window.__bhaCombat;
        s.enemy.maxHp *= 50; s.enemy.hp = s.enemy.maxHp; s.player.maxHp *= 3; s.player.hp = s.player.maxHp;
        s.spawnTimer = 1e9; s.enemy.attackTimer = 1e9; s.enemy.actionTimer = 1e9; s.params.timeLimitSeconds = 1e6; s.player.attackTimer = 1e9;
        // 토르투가 3체인 방어막(체인 수 × 7%)이 다음 틱에 시간이 다 된다 → 엔진 규칙 그대로 지각 파열
        const amt = s.player.maxHp * 0.21;
        s.player.shield = amt;
        s.evo.shields = [{ left: amt, until: s.tick + 2 }];
        window.__quake = [];
        const push = s.events.push.bind(s.events);
        s.events.push = (...xs) => { for (const x of xs) if (x.kind === 'evo-proc' || x.kind === 'evo-fx') window.__quake.push(x); return push(...xs); };
        return { evo: s.params.evo?.formId, shield: Math.round(amt), quakeRules: s.params.evo.ability.rules.filter((r) => r.proc === '지각 파열!').map((r) => r.on) };
      });
      await page.waitForFunction(() => (window.__quake ?? []).some((e) => e.kind === 'evo-fx'), null, { timeout: 5000 });
      await wait(180);
      proof.checks.events = await page.evaluate(() => window.__quake);
      proof.checks.fxOnScreen = await page.locator('.bha-pxfx-wrap[data-fx^="impacts-crit-hit"]').count();
      proof.checks.knockbackTicks = await page.evaluate(() => window.__bhaCombat.knockbackTicks ?? 0);
      await shot(page, '02-battle-crust-rupture');
      await page.close();
    }
  } catch (err) {
    proof.errors.push(String(err && err.stack || err));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop?.();
    process.exit(0);
  }
})();
