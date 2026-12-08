// C.692 proof (GDD 6-2 일반 모험 챕터 맵 — 사용자 고른 B안 '지도 + 아래 띠 + 가운데 창'): 1배 PC 844×390.
// 01 새 몸 일반 1챕터 · 02 3챕터 노드 → 가운데 스테이지 창(적 얼굴) · 02b 적 정보 창 · 03 챕터 선택(일반) · 03b [어려움] 전환 · 04 잠긴 ▶ 한 줄 · 05 모험 준비(적 얼굴 바둑판) · 06 어려움 1챕터 지도 · 07 어려움 가운데 창. 실행: node scripts/c692-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c692'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const PH = { viewport: { width: 796, height: 384 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function loadSave(page, url, fi, tier) {
  await page.goto(url);
  await wait(600);
  await page.evaluate(async ([fi, tier]) => {
    localStorage.clear();
    const g = await import('/src/game.ts');
    const F = await import('/src/data/factions/index.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const s = g.newSaveData(F.FACTIONS[fi].id, Date.now());
    s.name = '권영'; s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    for (const id of ['tiles', 'gear', 'battleItem', 'instinct', 'rankBattle', 'pet', 'weapon']) s.shared.unlocks[id] = 0;
    s.hogyoku.tabNotice = false; s.trackNotice = null;
    s.evolution.tierIndex = tier;
    s.evolution.formHistory = tier >= 3 ? ['t2:base', 't3:fire', 't4:fire:physical'] : ['t2:base', 't3:fire'];
    s.evolution.formId = s.evolution.formHistory[s.evolution.formHistory.length - 1];
    s.difficulty.unlocked = tier + 1;
    if (tier >= 2) { const A = await import('/src/engine/adventure.ts'); A.migrateStarsToAdventure(s.adventure, 4); for (const id of ['1-1','1-2']) A.settleStageClear(s.adventure, id, 'hard'); }
    s.tiles.unlocked = true;
    g.writeSave(localStorage, s);
  }, [fi, tier]);
  await page.goto(url);
  await wait(1200);
  await page.getByRole('button', { name: /이어하기/ }).first().click({ timeout: 5000 }).catch(() => {});
  await wait(1200);
}

async function toMap(page) {
  for (let t = 0; t < 12; t++) {
    if (await page.locator('[data-screen="chapter-map"]').count()) return true;
    await page.getByRole('button', { name: /건너뛰기/ }).first().click({ timeout: 300 }).catch(() => {});
    await wait(300);
    await page.locator('.bha-prop--outside, .bha-worldmap [data-place="adventure"]').first().click({ timeout: 2000 }).catch(() => {});
    await wait(900);
    await page.getByRole('button', { name: /^(확인|나간다)$/ }).first().click({ timeout: 300 }).catch(() => {});
  }
  return false;
}
const st = (page) => page.evaluate(() => ({
  screen: document.querySelector('[data-screen]')?.dataset.screen,
  title: document.querySelector('.bha-chmap__title')?.textContent,
  nodes: [...document.querySelectorAll('.bha-chmap__node')].map((n) => n.dataset.stage + (n.classList.contains('is-locked') ? ':lock' : n.classList.contains('is-clear') ? ':clear' : ':open')).join(' '),
  panel: document.querySelector('.bha-chmap__panel')?.innerText?.replace(/\s+/g, ' '),
  mode: document.querySelector('[data-screen="chapter-map"]')?.dataset.mode ?? null,
  modes: [...document.querySelectorAll('[data-mode]')].filter((b) => b.tagName === 'BUTTON').map((b) => b.dataset.mode + (b.disabled ? ':lock' : '') + (b.classList.contains('is-on') ? ':on' : '')).join(' '),
  strip: document.querySelector('.bha-chmap__strip')?.innerText?.replace(/\s+/g, ' '),
  faces: document.querySelectorAll('.bha-foefaces__cell').length,
  dialog: document.querySelector('.bha-dexmodal')?.innerText?.replace(/\s+/g, ' ') ?? null,
  planText: document.querySelector('[data-plan-prep]')?.innerText?.replace(/\s+/g, ' ') ?? null,
  note: document.querySelector('.bha-chmap__locknote:not([hidden])')?.textContent ?? null,
  info: document.querySelector('[data-stage-title]')?.textContent ?? null,
  overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
}));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const server = await startServer();
  const browser = await chromium.launch();
  const proof = { errors: [], shots: [], steps: {} };
  const shot = async (page, f, tag) => { await wait(400); proof.steps[tag] = await st(page); await page.screenshot({ path: path.join(OUT, f) }); proof.shots.push(f); };
  try {
    {
      const ctx = await browser.newContext(PC); const page = await ctx.newPage();
      page.on('pageerror', (e) => proof.errors.push(`new: ${e.message}`));
      await loadSave(page, server.url, 0, 0);
      if (!(await toMap(page))) throw new Error('챕터 맵에 못 감');
      await shot(page, '01-pc-hollow-ch1-new.png', 'new');
      await page.locator('[data-chapter-next]').click(); await shot(page, '04-pc-next-locked.png', 'locked');
      await ctx.close();
    }
    {
      const ctx = await browser.newContext(PC); const page = await ctx.newPage();
      page.on('pageerror', (e) => proof.errors.push(`mid: ${e.message}`));
      await loadSave(page, server.url, 1, 2);
      if (!(await toMap(page))) throw new Error('챕터 맵에 못 감');
      await page.locator('[data-stage="3-1"]').first().click(); await wait(300);
      await shot(page, '02-pc-shinigami-ch3-stage-dialog.png', 'mid');
      await page.locator('.bha-chmap__panel .bha-foefaces__cell').first().click(); await shot(page, '02b-pc-foe-info.png', 'foe');
      await page.keyboard.press('Escape'); await wait(400);
      await page.keyboard.press('Escape'); await wait(400);
      await page.locator('[data-chapter-list]').click(); await shot(page, '03-pc-chapter-list.png', 'list');
      await page.locator('[data-mode="hard"]').click(); await shot(page, '03b-pc-chapter-list-hard.png', 'listHard');
      await page.locator('[data-chapter="1"]').click(); await wait(500); await shot(page, '06-pc-hard-map-ch1.png', 'hardMap');
      await page.locator('[data-stage="1-3"]').first().click(); await wait(300); await shot(page, '07-pc-hard-stage-dialog.png', 'hardDialog');
      await page.keyboard.press('Escape'); await wait(400);
      await page.locator('[data-chapter-list]').click(); await wait(300);
      await page.locator('[data-mode="normal"]').click(); await wait(300);
      await page.locator('[data-chapter="3"]').click(); await wait(500);
      await page.locator('[data-stage="3-2"]').first().click(); await wait(400);
      await page.getByRole('button', { name: '출발 준비' }).click(); await wait(1200);
      await shot(page, '05-pc-plan-3-2.png', 'plan');
      await page.keyboard.press('Escape'); await wait(900);
      proof.steps.backFromPlan = await st(page);
      await page.keyboard.press('Escape'); await wait(900);
      proof.steps.backFromMap = await page.evaluate(() => document.documentElement.dataset.bhaNav);
      await ctx.close();
    }
  } finally {
    await browser.close();
    server.stop();
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 2));
  }
})().catch((e) => { console.error(e); process.exit(1); });
