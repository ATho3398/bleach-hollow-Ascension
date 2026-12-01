// C.599 proof (GDD 6-17 갈래 지도 다듬기 — 마스터AT: 타일 칩 잘림·자동 중 흐림·지도 끝 잘림): 1배 844×390.
// 01 모험 준비 = '이번 모험 타일 고르기'(최대 5) · 02 지도 출발(오른쪽 출발 → 왼쪽 보스, 갈 수 있는 칸 강조) · 03 지도 중간(지나온 길) ·
// 04 자동 켠 지도 · 05 이벤트 칸 = 고른 타일 중 하나 · 06 휴식 칸 창(귀환/계속)
// 실행: node scripts/c599-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c599'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const TILES = { 'prey-nest-a': 2, 'elite-den-a': 1, 'rest-a': 1, 'env-fog': 1, 'env-training': 1 };

/** 2단계 호로 · 타일 열림 · (mid 면) 지도 n칸 진행한 원정 중간 저장 */
async function seed(page, url, mid) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ({ TILES, mid }) => {
    const g = await import('/src/game.ts');
    const slots = await import('/src/saveSlots.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const tm = await import('/src/engine/testMode.ts');
    const E = await import('/src/engine/expedition/index.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = g.newSaveData('hollow', now);
    s.name = '호영';
    s.gender = 'male';
    s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.evolution.tierIndex = 1;
    s.tiles.unlocked = true;
    s.tiles.collection = { ...TILES };
    s.nest.hunger = 20;
    s.nest.condition = 90;
    if (mid) {
      const exp = E.createExpedition({ factionId: 'hollow', seed: 4242, runId: 1, hunger: 20, condition: 90, deck: Object.entries(TILES).flatMap(([k, n]) => Array(n).fill(k)), build: s.build, evolution: s.evolution, difficulty: 2, branch: { auto: mid.auto } });
      E.pickBranchTiles(exp, mid.picks);
      const m = E.branchMapOf(exp);
      for (let k = 0; k < mid.steps; k++) {
        const ch = E.branchChoices(exp);
        // 다음 칸 종류를 고른다(가능하면): mid.prefer[k]
        const want = mid.prefer?.[k];
        const id = ch.find((c) => m.nodes[c].kind === want) ?? ch[0];
        E.enterBranchNode(exp, id);
        for (let g2 = 0; g2 < 8 && exp.phase !== 'moving'; g2++) {
          if (exp.phase === 'battle') { const b = E.startBattle(exp); b.enemy.hp = 0; b.status = 'won'; E.finishBattle(exp, b); }
          else if (exp.phase === 'absorb') E.chooseRelease(exp);
          else if (exp.phase === 'rest') E.finishRest(exp);
          else if (exp.phase === 'nest-choice') E.chooseContinue(exp);
          else if (exp.phase === 'event') { if (!E.resolveEvent(exp, 0).ok) E.resolveEvent(exp, null); }
        }
      }
      exp.hpFraction = 0.72;
      exp.risk = 10;
      exp.breakthrough = null;
      exp.events = [];
      s.activeExpedition = E.serializeExpedition(exp, 1);
      s.lastScreen = 'expedition';
    }
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  }, { TILES, mid });
  await page.goto(`${url}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
}

async function toDepart(page) {
  for (let t = 0; t < 12; t++) {
    if (await page.locator('[data-screen="expedition-plan"]').count()) return true;
    await page.getByRole('button', { name: /건너뛰기/ }).first().click({ timeout: 300 }).catch(() => {});
    await wait(300);
    await page.locator('.bha-prop--outside, .bha-worldmap [data-place="adventure"]').first().click({ timeout: 2000 }).catch(() => {});
    await wait(900);
    await page.getByRole('button', { name: /^(확인|나간다)$/ }).first().click({ timeout: 300 }).catch(() => {});
  }
  return false;
}

const mapState = (page) => page.evaluate(() => {
  const e = window.__bhaExp;
  return {
    screen: document.querySelector('[data-screen]')?.getAttribute('data-screen') ?? null,
    sheet: document.querySelector('[data-branch-sheet]')?.getAttribute('data-branch-sheet') ?? null,
    choices: [...document.querySelectorAll('.bha-bmap__node.is-choice')].map((n) => `${n.dataset.node}:${n.dataset.kind}`),
    here: document.querySelector('.bha-bmap__node.is-here')?.getAttribute('data-node') ?? null,
    visited: e?.branch?.visited ?? null, phase: e?.phase ?? null, picked: e?.branch?.picked ?? null,
    title: document.querySelector('.bha-sheet__title')?.textContent ?? null,
    msg: document.querySelector('.bha-exp__msg')?.textContent ?? null,
  };
});

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const shot = async (page, name) => { await wait(300); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  try {
    // 01·02 출발 전 타일 고르기 → 출발 → 지도 출발
    {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(`01: ${e.message}`));
      await seed(page, srv.url, null);
      if (!(await toDepart(page))) throw new Error('모험 준비 화면에 못 감');
      const chips = page.locator('[data-branch-pick] .bha-bmappick__chip');
      proof.checks.pickChips = await chips.count();
      for (const id of ['prey-nest-a', 'env-training', 'rest-a']) await page.locator(`[data-branch-pick] [data-tile="${id}"]`).click();
      proof.checks.pickCount = await page.locator('[data-branch-pick] .bha-num').first().textContent();
      proof.checks.pickRow = await page.locator('.bha-bmappick').evaluate((r) => ({ cls: r.className, scrollW: r.scrollWidth, clientW: r.clientWidth, left: r.getBoundingClientRect().left, parentLeft: r.parentElement.parentElement.getBoundingClientRect().left }));
      await shot(page, '01-depart-tile-pick');
      await page.getByRole('button', { name: '출발' }).last().click();
      await wait(2500);
      proof.checks.start = await mapState(page);
      await shot(page, '02-map-start');
      await page.close();
    }
    // 03 지도 중간 (지나온 길) · 06 휴식 창
    {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(`03: ${e.message}`));
      await seed(page, srv.url, { auto: false, steps: 6, picks: ['env-training', 'rest-a'] });
      proof.checks.mid = await mapState(page);
      proof.checks.midBox = await page.locator('.bha-bmap').evaluate((b) => ({ cls: b.className, scrollLeft: b.scrollLeft, clientW: b.clientWidth }));
      await shot(page, '03-map-mid');
      // 이벤트 칸이 선택지에 있으면 눌러서 결과(고른 타일 중 하나)를 본다
      const ev = page.locator('.bha-bmap__node.is-choice[data-kind="event"]');
      if (await ev.count()) {
        await ev.first().click();
        await wait(450);
        proof.checks.event = await mapState(page);
        await shot(page, '05-event-node');
      }
      await page.close();
    }
    // 04 자동 켬
    {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(`04: ${e.message}`));
      await seed(page, srv.url, { auto: false, steps: 3, picks: ['prey-nest-a'] });
      await page.locator('[data-branch-auto]').click();
      await wait(500); // 자동 켠 뒤 다음 걸음(1.25초) 전 — 지도 창이 또렷한지(다시 그릴 때 튀어나오는 애니 없음)
      await page.screenshot({ path: path.join(OUT, '04-map-auto.png') });
      proof.shots.push('04-map-auto.png');
      proof.checks.auto = await mapState(page);
      await page.close();
    }
    // 06 휴식 칸 창 (휴식 칸을 골라 쉰 뒤)
    {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(`06: ${e.message}`));
      await seed(page, srv.url, { auto: false, steps: 9, picks: ['rest-a'] });
      const rest = page.locator('.bha-bmap__node.is-choice[data-kind="rest"]');
      proof.checks.restChoices = await rest.count();
      if (await rest.count()) {
        await rest.first().click();
        for (let i = 0; i < 20 && !(await page.locator('.bha-lapend').count()); i++) await wait(500);
        proof.checks.rest = await mapState(page);
        await shot(page, '06-rest-window');
      }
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
