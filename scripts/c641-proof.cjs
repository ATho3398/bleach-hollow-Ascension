// C.641 proof (GDD 8-7 v6.368 진화체 능력 3차 ② 사신 8종): 1배 PC 844×390.
// 01 사신 벽력화륜 상태 화면 고유 능력 줄(섞인 체인 · 3체인 구성 4종 · 불 공통 화상 한 줄)
// 02 사신 정심 상태 화면 고유 능력 줄(해방 없음 · 명경)
// 03 전투 — 벽력화륜: 불·뇌 섞인 3체인 묶음 표시 + 적 화상 스택 네모 + 「화륜!」(불3) 발동
// 04 전투 — 운중뢰: 1→2→3체인 「벽력 낙뢰!」 글자·뇌 충격 도트
// 실행: node scripts/c639-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c641'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** 4단계 사신 세이브(formId, 장착 특성)를 슬롯 1에 쓰고 이어하기 */
async function seed(page, url, formId, traits) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ({ formId, traits }) => {
    const g = await import('/src/game.ts');
    const slots = await import('/src/saveSlots.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const tm = await import('/src/engine/testMode.ts');
    const evo = await import('/src/engine/evolution/index.ts');
    const data = await import('/src/data/evolution/index.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = g.newSaveData('shinigami', now);
    s.name = '사영';
    s.gender = 'male';
    s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    const e = s.evolution;
    e.tierIndex = 3;
    e.formHistory = ['t2:base', 't3:fire', formId];
    e.formId = formId;
    e.ascended = true;
    const rep = evo.representativeAbility(data.getForm(formId), 'shinigami');
    e.abilities = rep ? { owned: { [rep.id]: 1 }, equipped: [rep.id], slots: 2, tier4Ever: true } : { owned: {}, equipped: [], slots: 2, tier4Ever: true };
    while (s.build.slots.length < 6) s.build.slots.push(null);
    traits.forEach((t, i) => { s.build.slots[i] = t; if (!s.build.owned.includes(t)) s.build.owned.push(t); });
    s.build.equipOrder = [...traits];
    s.nest.hunger = 80;
    s.nest.condition = 90;
    g.checkUnlocks?.(s, now);
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  }, { formId, traits });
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

async function battle(page) {
  await openTest(page, '바로 전투');
  await page.getByRole('button', { name: '전투 들어가기' }).first().click({ timeout: 3000 });
  await wait(800);
  const ok = page.getByRole('button', { name: '확인', exact: true }).filter({ visible: true });
  if (await ok.count()) await ok.last().click({ timeout: 3000 });
  await page.waitForFunction(() => !!window.__bhaCombat && window.__bhaCombat.tick > 5, null, { timeout: 15000 });
  await wait(1200); // 도트 시트 받기
  await page.evaluate(() => {
    const s = window.__bhaCombat;
    s.enemy.maxHp *= 50; s.enemy.hp = s.enemy.maxHp; s.player.maxHp *= 3; s.player.hp = s.player.maxHp;
    s.spawnTimer = 1e9; s.enemy.attackTimer = 1e9; s.enemy.actionTimer = 1e9; s.params.timeLimitSeconds = 1e6; s.player.attackTimer = 1e9;
    window.__evo = [];
    const push = s.events.push.bind(s.events);
    s.events.push = (...xs) => { for (const x of xs) if (x.kind === 'evo-proc' || x.kind === 'evo-fx') window.__evo.push(x); return push(...xs); };
  });
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  const statusShot = async (formId, name) => {
    const page = await browser.newPage(PC);
    page.on('pageerror', (e) => proof.errors.push(`${name}: ${e.message}`));
    await seed(page, srv.url, formId, ['t-fire-a', 't-thunder-a']);
    await page.locator('.bha-room__status').first().click({ timeout: 4000 });
    await wait(1000);
    const uniq = page.locator('[data-evo-unique]').first();
    await uniq.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.mouse.move(2, 2);
    await wait(400);
    proof.checks[name] = await page.locator('[data-evo-unique]').evaluateAll((els) => els.map((el) => el.textContent.replace(/\s+/g, ' ').trim()));
    await shot(page, name);
    await page.close();
  };
  try {
    await statusShot('h4:fusion:fire+thunder', '01-shinigami-byeokryeok-status');
    await statusShot('h4:stable', '02-shinigami-jeongsim-status');
    // 03 벽력화륜 전투: 섞인 체인 묶음 + 화상 스택 → 불3 「화륜!」
    {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(`03: ${e.message}`));
      await seed(page, srv.url, 'h4:fusion:fire+thunder', ['t-fire-a', 't-thunder-a']);
      await battle(page);
      proof.checks.battle1 = await page.evaluate(async () => {
        const s = window.__bhaCombat;
        const { applyInput } = await import('/src/engine/combat/index.ts');
        let u = 990000;
        const b = (t, el) => ({ uid: u++, kind: 'skill', traitId: t, family: 'family-a', element: el });
        s.tray.length = 0;
        s.evo.stacks.burn = { n: 6 };
        s.tray.push(b('t-fire-a', 'fire'), b('t-fire-a', 'fire'), b('t-fire-a', 'fire'), b('t-fire-a', 'fire'), b('t-thunder-a', 'thunder'), b('t-fire-a', 'fire'));
        const r1 = applyInput(s, { type: 'use', cell: 0 }); // 불3 — 화상 6 을 다 써서 위력 +
        return { evo: s.params.evo?.formId, chainMix: s.params.evo?.ability.chainMix, used: r1, tray: s.tray.map((x) => x.element) };
      });
      await page.waitForFunction(() => (window.__evo ?? []).some((e) => e.kind === 'evo-proc' && e.text === '화륜!'), null, { timeout: 5000 });
      await wait(250);
      proof.checks.battle1Events = await page.evaluate(() => window.__evo.map((e) => e.text ?? e.sheet));
      await shot(page, '03-battle-byeokryeok-mix-chain');
      await page.close();
    }
    // 04 운중뢰 전투: 1 → 2 → 3체인 「벽력 낙뢰!」
    {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(`04: ${e.message}`));
      await seed(page, srv.url, 't4:thunder:special', ['t-thunder-c', 't-thunder-a']);
      await battle(page);
      proof.checks.battle2 = await page.evaluate(async () => {
        const s = window.__bhaCombat;
        const { applyInput } = await import('/src/engine/combat/index.ts');
        let u = 991000;
        const b = () => ({ uid: u++, kind: 'skill', traitId: 't-thunder-c', family: 'family-c', element: 'thunder' });
        s.tray.length = 0;
        s.tray.push(b());
        applyInput(s, { type: 'use', cell: 0 });
        s.tray.push(b(), b());
        applyInput(s, { type: 'use', cell: 0 });
        s.tray.push(b(), b(), b(), { ...b(), traitId: 't-thunder-a', family: 'family-a' });
        applyInput(s, { type: 'use', cell: 0 });
        return { evo: s.params.evo?.formId, queue: (s.useQueue ?? []).length };
      });
      await page.waitForFunction(() => (window.__evo ?? []).some((e) => e.kind === 'evo-proc' && e.text === '벽력 낙뢰!'), null, { timeout: 12000 });
      await wait(200);
      proof.checks.battle2Events = await page.evaluate(() => window.__evo.map((e) => e.text ?? e.sheet));
      proof.checks.fxOnScreen = await page.locator('.bha-pxfx-wrap[data-fx^="impacts-crit-hit"]').count();
      await shot(page, '04-battle-unjungroe-bolt');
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
