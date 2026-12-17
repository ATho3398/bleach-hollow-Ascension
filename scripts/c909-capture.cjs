// C.909 캡처 (검수490 고칠 점 1·2·8·9·10, GDD v6.624): 1배 PC 844×390.
// 01 호로 소모품 상점 '약' 탭(구급상자 120) · 02 사신 소모품 상점 '약' 탭 · 03 사신 상태 화면 머리 줄(스토리 웨코문도 1 · 사막숲)
// 04 1-1 보스방 한 칸 앞(목적지 = 본크러셔) · 05 1-1 보스방 전투(그림 있는 강적) + proof.json (흡수 화면 '보스' 표기는 tests/c909.test.ts — 스토리 보스 흡수는 결과 창으로 바로 넘어가 캡처 안 함)
// 실행: node scripts/c909-capture.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c909');
fs.mkdirSync(OUT, { recursive: true });
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function boot(page, url, faction, scene) {
  const base = `${url}?test=1`;
  await page.goto(base);
  await page.evaluate(() => localStorage.clear());
  const info = await page.evaluate(async ({ faction, scene }) => {
    const slots = await import('/src/saveSlots.ts');
    const tm = await import('/src/engine/testMode.ts');
    const E = await import('/src/engine/expedition/index.ts');
    const G = await import('/src/game.ts');
    const C = await import('/src/engine/combat/index.ts');
    const now = Date.now();
    const store = tm.testStorage(localStorage);
    const s = tm.newTestSave(faction, now);
    s.name = '검수'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const k of Object.keys(s.help.guides || {})) s.help.guides[k] = 'done';
    s.shared.tradeCoins = 500;
    let out = null;
    if (scene === 'goal' || scene === 'absorb') {
      if (scene === 'absorb') tm.setForm(s, 't4:blood:physical', now);
      const id = scene === 'goal' ? '1-1' : '1-4';
      const exp = E.createExpedition({ factionId: faction, seed: 4242, runId: G.nextRunId(s), hunger: s.nest.hunger, condition: s.nest.condition, deck: [], build: s.build, evolution: s.evolution, stage: { id, diff: 'normal' }, branch: { auto: true } });
      const goal = E.branchMapOf(exp).goal;
      for (let g = 0; g < 2000 && exp.phase !== 'ended'; g++) {
        if (scene === 'goal' && exp.phase === 'moving' && E.branchMapOf(exp).cells[exp.branch.at].next.includes(goal)) break;
        if (scene === 'absorb' && exp.phase === 'absorb' && exp.battles[exp.battles.length - 1]?.enemyClass === 'boss') break;
        if (exp.phase === 'moving') E.advance(exp);
        else if (exp.phase === 'battle') { exp.hpFraction = 1; const b = E.startBattle(exp); C.playCombatBot(b); E.finishBattle(exp, b); exp.risk = 0; exp.riskPeak = 0; exp.breakthrough = null; }
        else if (exp.phase === 'absorb') E.chooseRelease(exp);
        else if (exp.phase === 'rest') E.finishRest(exp);
        else if (exp.phase === 'event') E.botEvent(exp);
        else break;
      }
      exp.hpFraction = 1;
      E.drainEvents(exp);
      out = { phase: exp.phase, foes: exp.battles.map((b) => `${b.enemyId}:${b.won ? 'W' : 'L'}`) };
      s.activeExpedition = E.serializeExpedition(exp, 1, now);
      s.lastScreen = 'expedition';
    }
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
    return out;
  }, { faction, scene });
  await page.goto(base); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 8000 }); await wait(2200);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
  return info;
}
const text = (page, sel) => page.evaluate((sel) => [...document.querySelectorAll(sel)].map((e) => e.textContent.replace(/\s+/g, ' ').trim()).join(' | '), sel);

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], facts: {} };
  const page = await browser.newPage(PC);
  page.on('pageerror', (e) => proof.errors.push(e.message));
  const shot = async (name) => { await wait(450); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  const step = async (label, fn) => { try { await fn(); } catch (e) { proof.errors.push(`${label}: ${String(e.message).split('\n')[0]}`); await page.screenshot({ path: path.join(OUT, `fail-${label}.png`) }).catch(() => {}); } };
  try {
    for (const [n, f] of [['01', 'hollow'], ['02', 'shinigami']]) {
      await step(`shop-${f}`, async () => {
        await boot(page, srv.url, f, 'room');
        await page.locator('.bha-prop--outside').first().click(); await wait(900);
        await page.locator('.bha-worldmap [data-place="market"]').first().click(); await wait(2000);
        await page.locator('.bha-market [data-spot="shop"]').first().click(); await wait(900);
        await page.getByRole('tab', { name: /^약/ }).first().click(); await wait(600);
        proof.facts[`shop-${f}`] = { tabs: await text(page, '.bha-lcd [role="tab"]'), cards: await text(page, '.bha-itemcard') };
        await shot(`${n}-${f}-shop-medicine-tab`);
      });
    }
    await step('care', async () => {
      await boot(page, srv.url, 'shinigami', 'room');
      await page.locator('.bha-room__status').first().click(); await wait(1200);
      proof.facts.careHead = await text(page, '.bha-lcd .bha-care, .bha-lcd header');
      await shot('03-shinigami-status-head');
    });
    await step('goal', async () => {
      proof.facts.goal = await boot(page, srv.url, 'hollow', 'goal');
      await wait(800);
      proof.facts.goalText = await text(page, '.bha-lcd');
      await shot('04-1-1-before-boss-room');
      await page.waitForSelector('.bha-battle, [class*="battle"]', { timeout: 30000 }).catch(() => {});
      await wait(3500);
      for (let i = 0; i < 3; i++) await page.getByRole('button', { name: /^(확인|닫기|다음|알겠어요)$/ }).first().click({ timeout: 300 }).catch(() => {});
      await wait(1500);
      await shot('05-1-1-boss-room-battle');
    });
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    await browser.close();
    srv.close?.();
    console.log(JSON.stringify(proof, null, 1).slice(0, 3000));
    process.exit(0);
  }
})();
