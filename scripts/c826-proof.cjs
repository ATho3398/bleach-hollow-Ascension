// C.826 proof (GDD 7절 v6.544 '모든 전투에 복귀'): 전투 종류별 일시정지 창 1배 844×390 — 복귀 버튼([그만두기] 또는 [귀환]) 확인.
// 실행: node scripts/c826-proof.cjs   (저장 = docs/captures/c826/, proof.json = 종류별 일시정지 창 버튼)
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '..', 'docs/captures/c826');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ONLY = process.argv[2] || '';

async function seed(page, url, faction, opts = {}) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ({ faction, opts }) => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const g = await import('/src/game.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    let s;
    if (opts.fresh) {
      s = g.newSaveData(faction, now);
      s.name = '시험'; s.gender = 'male';
    } else {
      s = tm.newTestSave(faction, now);
      s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
      for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
      tm.fillAllUnlocked(s, now);
      tm.setForm(s, opts.form || 't4:fire:physical', now);
      s.tower.best = opts.towerBest ?? Math.max(s.tower.best, 3);
    }
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, { faction, opts });
  await page.goto(`${url}?test=1`); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 5000 }); await wait(2500);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
}

async function pauseShot(page, proof, id, name, waitMs = 15000) {
  for (let t = 0; t < waitMs && !(await page.locator('.bha-battle').count()); t += 1000) {
    const b = page.locator('button:visible').filter({ hasText: /^\s*(알겠어요|건너뛰기|확인|걷기 시작|그대로 출발|출발)\s*$/ }).first();
    if (await b.count()) await b.click({ timeout: 500 }).catch(() => {});
    else await page.locator('button:visible[aria-label$="쪽 길"]').first().click({ timeout: 500 }).catch(() => {});
    await wait(800);
  }
  await page.waitForSelector('.bha-battle', { timeout: 2000 });
  await wait(2600); // 조우 연출
  // 전투 튜토리얼(첫 모험): [다음]을 넘기고, 행동을 요구하면 블록 칸을 눌러 본다
  for (let i = 0; i < 20 && (await page.locator('.bha-tut, [data-tut]').count()); i++) {
    const next = page.locator('button:visible').filter({ hasText: /^\s*(다음|알겠어요|시작|확인|끝)\s*$/ }).first();
    if (await next.count()) await next.click({ timeout: 500 }).catch(() => {});
    else await page.locator('[data-dev-start], .bha-tray__cell').first().click({ timeout: 500, force: true }).catch(() => {});
    await wait(700);
  }
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: /^(건너뛰기|닫기)$/ }).first().click({ timeout: 300 }).catch(() => {});
  await page.locator('.bha-battle').first().click({ position: { x: 5, y: 5 }, force: true }).catch(() => {});
  await wait(400);
  await page.getByRole('button', { name: '일시정지' }).first().click({ timeout: 4000 });
  await wait(500);
  const actions = await page.evaluate(() => [...document.querySelectorAll('.bha-battle-ov__actions .bha-btn')].map((b) => b.textContent.trim()));
  proof.modes[id] = { name, actions, exit: actions.some((a) => a === '그만두기' || a === '귀환') };
  const f = `${id}.png`;
  await page.screenshot({ path: path.join(OUT, f) }); proof.shots.push(f);
}

const toWorld = async (page) => { await page.getByRole('button', { name: '월드맵' }).first().click({ timeout: 4000 }); await wait(1200); };

const CASES = {
  async tower(page, proof) {
    await toWorld(page); await page.locator('[data-place="tower"]').first().click(); await wait(1200);
    await page.locator('[data-hub="tower"]').click(); await wait(1000);
    await page.getByRole('button', { name: '도전', exact: true }).first().click(); await wait(800);
    await pauseShot(page, proof, '04-tower', '탑');
  },
  async daily(page, proof) {
    await toWorld(page); await page.locator('[data-place="tower"]').first().click(); await wait(1200);
    await page.locator('[data-hub="daily"]').click(); await wait(1000);
    await page.locator('[data-go="daily"]').click(); await wait(800);
    await pauseShot(page, proof, '05-daily', '요일던전');
  },
  async boss(page, proof) {
    await toWorld(page); await page.locator('[data-place="tower"]').first().click(); await wait(1200);
    await page.locator('[data-hub="boss"]').click(); await wait(1000);
    await page.locator('[data-go="boss"]').click(); await wait(800);
    await pauseShot(page, proof, '06-boss', '보스전');
  },
  async rank(page, proof) {
    await toWorld(page); await page.locator('[data-place="rank"]').first().click(); await wait(1200);
    await page.getByRole('button', { name: /에 도전$/ }).first().click({ timeout: 4000 }); await wait(800);
    await pauseShot(page, proof, '01-rank', '번호 쟁탈전');
    await page.getByRole('button', { name: '그만두기' }).last().click(); await wait(1200);
    proof.modes['01-rank'].afterQuit = await page.evaluate(() => document.querySelector('.bha-result__title')?.textContent + ' · ' + document.querySelector('.bha-result__reason')?.textContent);
    await page.screenshot({ path: path.join(OUT, '01b-rank-quit-result.png') }); proof.shots.push('01b-rank-quit-result.png');
  },
  async ascension(page, proof) {
    await page.locator('[data-prop="altar"], .bha-prop--altar').first().click({ timeout: 4000 }); await wait(1200);
    await page.locator('[data-hall="ascend"]').click(); await wait(800);
    await page.locator('.bha-confirm .bha-btn--primary, [role="dialog"] .bha-btn--primary').last().click({ timeout: 4000 }); await wait(800);
    await pauseShot(page, proof, '02-ascension', '아란칼화·만해 구상화');
  },
  async practice(page, proof) {
    await page.locator('[data-prop="altar"], .bha-prop--altar').first().click({ timeout: 4000 }); await wait(1200);
    await page.locator('[data-hall="practice"]').click(); await wait(1200);
    await page.getByRole('button', { name: '확인' }).last().click({ timeout: 4000 }); await wait(800);
    await pauseShot(page, proof, '07-practice', '수련장 훈련 인형');
  },
  async story(page, proof) {
    await toWorld(page); await page.locator('[data-place="adventure"]').first().click(); await wait(1500);
    await page.locator('.bha-chmap__node, [data-stage]').first().click({ timeout: 3000 }); await wait(900);
    await page.getByRole('button', { name: /출발|시작/ }).last().click({ timeout: 4000 }); await wait(1500);
    for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기|걷기 시작)$/ }).first().click({ timeout: 300 }).catch(() => {});
    await pauseShot(page, proof, '08-story', '스토리 모험', 90000);
  },
  async tutorialRun(page, proof) {
    for (let i = 0; i < 8; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기|다음|시작)$/ }).first().click({ timeout: 400 }).catch(() => {});
    await toWorld(page); await page.locator('[data-place="adventure"]').first().click(); await wait(2000);
    for (let i = 0; i < 6; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기|걷기 시작|다음|시작)$/ }).first().click({ timeout: 400 }).catch(() => {});
    await pauseShot(page, proof, '03-tutorial-run', '첫 모험 튜토리얼 전투', 90000);
    await page.getByRole('button', { name: '귀환' }).last().click(); await wait(600);
    await page.getByRole('button', { name: '귀환하기' }).last().click(); await wait(2000);
    proof.modes['03-tutorial-run'].afterReturn = await page.evaluate(() => ({ screen: document.querySelector('.bha-app')?.dataset.screen, text: (document.querySelector('.bha-app')?.textContent || '').replace(/\s+/g, ' ').slice(0, 120) }));
    await page.screenshot({ path: path.join(OUT, '03b-tutorial-return.png') }); proof.shots.push('03b-tutorial-return.png');
  },
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], modes: {} };
  const plan = [['tutorialRun', 'hollow', { fresh: true }], ['rank', 'hollow'], ['ascension', 'shinigami'], ['tower', 'hollow', { towerBest: 45 }], ['daily', 'shinigami'], ['boss', 'hollow'], ['practice', 'shinigami'], ['story', 'hollow']];
  try {
    for (const [k, faction, opts] of plan) {
      if (ONLY && ONLY !== k) continue;
      const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
      page.on('pageerror', (e) => proof.errors.push(`${k}: ${e.message}`));
      try { await seed(page, srv.url, faction, opts || {}); await CASES[k](page, proof); }
      catch (e) {
        proof.errors.push(`${k}: ${String(e.message || e).slice(0, 300)}`);
        await page.screenshot({ path: path.join(OUT, `debug-${k}.png`) });
        proof[`debug-${k}`] = await page.evaluate(() => ({ screen: document.querySelector('.bha-app')?.dataset.screen, btns: [...document.querySelectorAll('button')].map((b) => (b.getAttribute('aria-label') || b.textContent || '').trim()).filter(Boolean).slice(0, 40) }));
      }
      await page.close();
    }
  } finally { await browser.close(); srv.stop(); }
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 1));
  console.log(JSON.stringify(proof, null, 1));
  process.exit(0);
})();
