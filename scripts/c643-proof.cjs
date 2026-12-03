// C.643 proof (GDD 8-7 v6.370 진화체 능력 3차 ③ 호로 8종·실패형 2종 + 너프): 1배 PC 844×390.
// 01 호로 칼마 상태 화면 고유 능력 줄(블록 저절로 없음 · 평타 5번마다 블록 · 리스크 −1)
// 02 사신 둔도(실패형) 상태 화면 고유 능력 줄(실수 · 해방 없음)
// 03 전투 — 카사도르: 펫이 바꾼 사냥꾼 블록(테두리)·강화 블록 + 사냥꾼 3체인 「협공!」(펫 숫자)
// 04 전투 — 아라포: 지침 12 → 「지침!」 + 빈사 모션(쉼, 블록 잠김)
// 실행: node scripts/c643-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c643'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** 4단계 사신 세이브(formId, 장착 특성)를 슬롯 1에 쓰고 이어하기 */
async function seed(page, url, formId, traits, faction = 'shinigami') {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ({ formId, traits, faction }) => {
    const g = await import('/src/game.ts');
    const slots = await import('/src/saveSlots.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const tm = await import('/src/engine/testMode.ts');
    const evo = await import('/src/engine/evolution/index.ts');
    const data = await import('/src/data/evolution/index.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = g.newSaveData(faction, now);
    s.name = faction === 'hollow' ? '호영' : '사영';
    s.gender = 'male';
    s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    const e = s.evolution;
    e.tierIndex = 3;
    e.formHistory = ['t2:base', 't3:fire', formId];
    e.formId = formId;
    e.ascended = true;
    const rep = evo.representativeAbility(data.getForm(formId), faction);
    e.abilities = rep ? { owned: { [rep.id]: 1 }, equipped: [rep.id], slots: 2, tier4Ever: true } : { owned: {}, equipped: [], slots: 2, tier4Ever: true };
    while (s.build.slots.length < 6) s.build.slots.push(null);
    traits.forEach((t, i) => { s.build.slots[i] = t; if (!s.build.owned.includes(t)) s.build.owned.push(t); });
    s.build.equipOrder = [...traits];
    s.nest.hunger = 80;
    s.nest.condition = 90;
    g.checkUnlocks?.(s, now);
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  }, { formId, traits, faction });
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
  const statusShot = async (formId, faction, name) => {
    const page = await browser.newPage(PC);
    page.on('pageerror', (e) => proof.errors.push(`${name}: ${e.message}`));
    await seed(page, srv.url, formId, ['t-fire-a', 't-thunder-a'], faction);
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
    await statusShot('h4:stable', 'hollow', '01-hollow-kalma-status');
    await statusShot('h4:fail', 'shinigami', '02-shinigami-dundo-status');
    // 03 카사도르 전투: 사냥꾼 블록(펫이 바꾼 것) · 강화 · 사냥꾼 3체인 「협공!」
    {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(`03: ${e.message}`));
      await seed(page, srv.url, 'h4:hunter', ['t-fire-a', 't-thunder-a'], 'hollow');
      await battle(page);
      proof.checks.battle1 = await page.evaluate(async () => {
        const s = window.__bhaCombat;
        const { applyInput, BASIC_SKILL_ID } = await import('/src/engine/combat/index.ts');
        const pets = await import('/src/data/pets/index.ts');
        s.params.petAttack = { petId: (pets.PETS[0] || {}).id || 'pet', seconds: 3, fraction: 0.2 };
        let u = 992000;
        const nb = (extra) => ({ uid: u++, kind: 'skill', traitId: BASIC_SKILL_ID, family: 'family-a', element: 'normal', ...extra });
        const fb = () => ({ uid: u++, kind: 'skill', traitId: 't-fire-a', family: 'family-a', element: 'fire' });
        s.tray.length = 0;
        s.tray.push(nb({ mark: 'hunt' }), nb({ mark: 'hunt', markPlus: true }), nb({ mark: 'hunt' }), fb(), nb({ mark: 'hunt' }), nb(), fb());
        const used = applyInput(s, { type: 'use', cell: 0 }); // 사냥꾼 3체인(강화 1) → 협공
        return { evo: s.params.evo?.formId, used, tray: s.tray.map((x) => (x.mark ? (x.markPlus ? 'hunt+' : 'hunt') : x.element)) };
      });
      await page.waitForFunction(() => (window.__evo ?? []).some((e) => e.kind === 'evo-proc' && e.text === '협공!'), null, { timeout: 6000 }).catch(() => {});
      await wait(350);
      proof.checks.battle1Events = await page.evaluate(() => window.__evo.map((e) => e.text ?? e.sheet));
      proof.checks.markedOnScreen = await page.locator('.bha-block.is-mark').count();
      await shot(page, '03-battle-cazador-hunt');
      await page.close();
    }
    // 04 아라포 전투: 지침 → 쉼(빈사 모션)
    {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(`04: ${e.message}`));
      await seed(page, srv.url, 'h4:fail', ['t-fire-a', 't-thunder-a'], 'hollow');
      await battle(page);
      proof.checks.battle2 = await page.evaluate(async () => {
        const s = window.__bhaCombat;
        const { applyInput } = await import('/src/engine/combat/index.ts');
        let u = 993000;
        const fb = () => ({ uid: u++, kind: 'skill', traitId: 't-fire-a', family: 'family-a', element: 'fire' });
        s.tray.length = 0;
        s.tray.push(fb(), fb(), fb(), fb());
        s.evo.stacks.tired = { n: 11 };
        const used = applyInput(s, { type: 'use', cell: 0 });
        return { evo: s.params.evo?.formId, used, restUntil: s.evo.restUntil, tick: s.tick, maxHp: s.player.maxHp };
      });
      await page.waitForFunction(() => (window.__evo ?? []).some((e) => e.kind === 'evo-proc' && e.text === '지침!'), null, { timeout: 6000 }).catch(() => {});
      await wait(600);
      proof.checks.battle2Events = await page.evaluate(() => window.__evo.map((e) => e.text ?? e.sheet));
      proof.checks.restOnScreen = await page.locator('.bha-hero.is-rest').count();
      await shot(page, '04-battle-arapo-rest');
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
