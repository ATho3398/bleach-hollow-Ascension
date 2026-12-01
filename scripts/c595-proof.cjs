// C.595 proof (GDD 7절 v6.295 전투 시작 블록 3개 · 블록 시간줄 선딜/타격/후딜 · 연속 사용 줄 순서): 1배 844×390.
// 01 전투 시작 직후 블록 3개 · 02~04 블록 하나 = 선딜레이·타격·후딜레이(몸동작이 기준 길이를 꽉 채움) · 05 블록 3개 연달아 → 줄 순서 숫자 1·2
// 실행: node scripts/c595-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c595'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const PHONE = { viewport: { width: 796, height: 384 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function seed(page, url, flip) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async (flip) => {
    const m = { g: await import('/src/game.ts'), tut: await import('/src/engine/tutorial.ts'), tm: await import('/src/engine/testMode.ts') };
    const slots = await import('/src/saveSlots.ts');
    const store = m.tm.testStorage(localStorage);
    const now = Date.now();
    const s = m.g.newSaveData('hollow', now);
    s.name = '시험';
    s.gender = 'male';
    s.help.tutorialSeen = true;
    for (const id of m.tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.nest.hunger = 30;
    s.nest.condition = 90;
    m.tm.fillAllUnlocked(s);
    m.tm.setForm(s, 't3:fire');
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
    if (flip) localStorage.setItem('bha-tray-flip', '1');
  }, flip);
  await page.goto(`${url}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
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

async function enterBattle(page) {
  await openTest(page, '바로 전투');
  await page.getByRole('button', { name: '전투 들어가기' }).first().click({ timeout: 3000 });
  await wait(800);
  const ok = page.getByRole('button', { name: '확인', exact: true }).filter({ visible: true });
  if (await ok.count()) await ok.last().click({ timeout: 3000 });
  await page.waitForFunction(() => !!window.__bhaCombat && window.__bhaCombat.tick > 5, null, { timeout: 15000 });
}


/** 전투를 멈춰 세우고(적 공격·생성·평타 멈춤) 계열이 다른 블록 3개 (체인 아님) */
async function setTray(page) {
  return page.evaluate(async () => {
    const c = await import('/src/engine/combat/combat.ts');
    const s = window.__bhaCombat;
    s.enemy.maxHp *= 50; s.enemy.hp = s.enemy.maxHp; s.player.maxHp *= 3; s.player.hp = s.player.maxHp;
    s.spawnTimer = 1e9; s.enemy.attackTimer = 1e9; s.enemy.actionTimer = 1e9; s.params.timeLimitSeconds = 1e6; s.player.attackTimer = 1e9;
    const b = (family) => ({ uid: s.nextUid++, kind: 'skill', traitId: c.BASIC_SKILL_ID, family }); // 기본 공격 블록 (계열만 다르게 — 체인 아님)
    s.tray = [b('family-a'), b('family-c'), b('family-b')];
    return s.tray.map((x) => x.uid);
  });
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const C = proof.checks;
  try {
    const page = await browser.newPage(PC);
    page.on('pageerror', (e) => proof.errors.push(e.message.slice(0, 200)));
    const shot = async (name) => { await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
    await seed(page, srv.url, false);
    await enterBattle(page);
    C.startTray = await page.evaluate(() => ({ tick: window.__bhaCombat.tick, blocks: window.__bhaCombat.tray.length, cells: document.querySelectorAll('.bha-v2tray__grid .bha-block').length }));
    await shot('01-battle-start-3-blocks');
    // 블록 하나: 시간줄 길이·타격 시각(엔진 값)
    const uids = await setTray(page);
    await wait(400);
    const tl = await page.evaluate(async () => {
      const c = await import('/src/engine/combat/combat.ts');
      const s = window.__bhaCombat;
      return { total: c.blockMotionTarget(s.params.motion, 1), hit: c.blockHitDelayOf(s.params, 'family-c:1', 1), rate: c.blockMotionOf(s.params, 'family-c:1', 1)?.rate ?? null };
    });
    C.timeline = tl;
    const t0 = Date.now();
    await page.locator(`.bha-block[data-uid="${uids[1]}"]`).click();
    const at = async (ms, name) => { await wait(Math.max(0, ms - (Date.now() - t0))); await shot(name); };
    await at(Math.round(tl.hit * 1000 * 0.45), '02-block-windup');
    await at(Math.round(tl.hit * 1000) + 30, '03-block-hit');
    await at(Math.round((tl.hit + (tl.total - tl.hit) * 0.6) * 1000), '04-block-recovery');
    C.busyAtRecovery = await page.evaluate(async () => (await import('/src/engine/combat/combat.ts')).blockMotionBusy(window.__bhaCombat));
    await wait(1500);
    // 3개 연달아 → 줄 순서
    const u2 = await setTray(page);
    C.u2 = u2;
    await wait(300);
    // 빠르게 세 번 (실제 손가락처럼 한 프레임 안팎 간격) — 블록 칸 가운데를 마우스로
    for (const u of u2) {
      await wait(40); // 바가 다시 그려질 틈 (앞 블록이 빠지면 칸이 당겨진다)
      const bb = await page.locator(`.bha-block[data-uid="${u}"]`).boundingBox();
      await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
      await page.mouse.down();
      await page.mouse.up();
    }
    await wait(120);
    C.queue = await page.evaluate(() => ({ useQueue: [...(window.__bhaCombat.useQueue ?? [])], badges: [...document.querySelectorAll('.bha-block__queue')].map((n) => n.textContent) }));
    await shot('05-queued-order-numbers');
  } catch (e) {
    proof.errors.push(String((e && e.stack) || e).slice(0, 600));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
    console.log(JSON.stringify(proof, null, 2));
  }
})();
