// C.900 캡처·확인 (GDD 6-2·6-7·6-17 v6.613): 스토리 모험 = 바퀴 없음 · 적 고정 · 스테이지 창 '나오는 적'(고정 적 + 속성 로고).
// 1배 PC 844×390 · 폰 796×384. 실행: node scripts/c900-capture.cjs
// 01 스테이지 창 1-3(이벤트 칸 없음 = 타일 칸 잠김) · 02 스테이지 창 2-2(이벤트 칸 있음) · 03 걷는 중('m/N걸음', 바퀴 표기 없음) · 04 보스방 앞(5/5걸음 → 보스 출현) · 05 결과 창 + proof.json
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(__dirname, '../docs/captures/c900');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (page, fn, ms = 60000) => { for (let t = 0; t < ms / 200; t++) { const v = await page.evaluate(fn).catch(() => null); if (v) return v; await wait(200); } return null; };

/** scene: 'map' = 방(2챕터까지 깬 몸) · 'goal' = 스토리 1-2 보스방 한 칸 앞(자동 진행) */
async function boot(page, url, scene) {
  const base = `${url}?test=1`;
  await page.goto(base);
  await page.evaluate(() => localStorage.clear());
  const info = await page.evaluate(async ({ scene }) => {
    const slots = await import('/src/saveSlots.ts');
    const tm = await import('/src/engine/testMode.ts');
    const E = await import('/src/engine/expedition/index.ts');
    const G = await import('/src/game.ts');
    const C = await import('/src/engine/combat/index.ts');
    const now = Date.now();
    const store = tm.testStorage(localStorage);
    const s = tm.newTestSave('hollow', now);
    s.name = '검수'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const k of Object.keys(s.help.guides || {})) s.help.guides[k] = 'done';
    tm.setForm(s, 't4:blood:physical', now);
    tm.testClearChapters(s, 2);
    let out = null;
    if (scene === 'goal') {
      const exp = E.createExpedition({ factionId: 'hollow', seed: 4242, runId: G.nextRunId(s), hunger: s.nest.hunger, condition: s.nest.condition, deck: [], build: s.build, evolution: s.evolution, stage: { id: '1-2', diff: 'normal' }, branch: { auto: true } });
      const goal = E.branchMapOf(exp).goal;
      for (let g = 0; g < 2000 && exp.phase !== 'ended'; g++) {
        if (exp.phase === 'moving' && E.branchMapOf(exp).cells[exp.branch.at].next.includes(goal)) break;
        if (exp.phase === 'moving') E.advance(exp);
        else if (exp.phase === 'battle') { exp.hpFraction = 1; const b = E.startBattle(exp); C.playCombatBot(b); E.finishBattle(exp, b); exp.risk = 0; exp.riskPeak = 0; exp.breakthrough = null; }
        else if (exp.phase === 'absorb') E.chooseRelease(exp);
        else if (exp.phase === 'rest') E.finishRest(exp);
        else if (exp.phase === 'event') E.botEvent(exp);
      }
      exp.hpFraction = 1;
      E.drainEvents(exp);
      out = { phase: exp.phase, run: exp.stage.run ?? 1, foes: exp.battles.map((b) => b.enemyId), walked: exp.branch.visited.length - 1 };
      s.activeExpedition = E.serializeExpedition(exp, 1, now);
      s.lastScreen = 'expedition';
    }
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
    return out;
  }, { scene });
  await page.goto(base); await wait(1500);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 8000 }); await wait(1200);
  await page.evaluate(() => window.dispatchEvent(new Event('resize'))); await wait(400);
  return info;
}
const text = (page, sel) => page.evaluate((sel) => [...document.querySelectorAll(sel)].map((e) => e.textContent.replace(/\s+/g, ' ').trim()).join(' | '), sel);

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { errors: [], runs: {} };
  for (const [dev, vp] of [['pc', { width: 844, height: 390 }], ['phone', { width: 796, height: 384 }]]) {
    const run = {};
    try {
      // ── 스테이지 창 ──
      let ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1 });
      let page = await ctx.newPage();
      page.on('pageerror', (e) => proof.errors.push(`${dev}: ${e.message}`));
      await boot(page, srv.url, 'map');
      for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
      await page.locator('.bha-prop--outside').first().click(); await wait(2500);
      await page.locator('.bha-worldmap [data-place="adventure"]').click(); await wait(2500);
      for (let i = 0; i < 8; i++) await page.locator('[data-chapter-prev]').click({ timeout: 500 }).catch(() => {});
      await wait(400);
      const stageInfo = () => page.evaluate(() => {
        const d = document.querySelector('.bha-chmap__dialog');
        return d ? { title: d.querySelector('.bha-modal__title')?.textContent, foes: [...d.querySelectorAll('.bha-foefaces--stage [data-foe]')].map((b) => `${b.dataset.foe}(${b.dataset.foeElement})`), logos: d.querySelectorAll('.bha-foefaces--stage .bha-eldot').length, tileLock: d.querySelector('[data-tile-lock]')?.textContent.trim() ?? null, tileSlots: d.querySelectorAll('[data-tile-slot]').length, lapText: /바퀴/.test(d.textContent) } : null;
      });
      await page.locator('.bha-chmap__node[data-stage="1-3"]').click(); await wait(800);
      await page.evaluate(() => document.activeElement && document.activeElement.blur());
      run.stage13 = await stageInfo();
      await page.screenshot({ path: path.join(OUT, `01-stage-1-3-${dev}.png`) });
      await page.locator('[data-stage-close]').click(); await wait(400);
      await page.locator('[data-chapter-next]').click(); await wait(600);
      await page.locator('.bha-chmap__node[data-stage="2-2"]').click(); await wait(800);
      await page.evaluate(() => document.activeElement && document.activeElement.blur());
      run.stage22 = await stageInfo();
      await page.screenshot({ path: path.join(OUT, `02-stage-2-2-${dev}.png`) });
      // ── 걷는 중: [출발] → 걷기 화면 ──
      await page.locator('.bha-chmap__dialog [data-depart-go], .bha-chmap__dialog .bha-btn', { hasText: '출발' }).last().click(); await wait(600);
      await page.getByRole('button', { name: /^출발$/ }).last().click({ timeout: 800 }).catch(() => {}); // 체력 낮음 확인 창이 뜨면
      await until(page, () => !!document.querySelector('[data-screen="expedition"], .bha-exp'), 15000);
      await wait(900);
      run.walk = { meter: await text(page, '.bha-exp .bha-meter'), lapText: await page.evaluate(() => /바퀴/.test((document.querySelector('.bha-exp') ?? document.body).textContent)) };
      await page.screenshot({ path: path.join(OUT, `03-walk-2-2-${dev}.png`) });
      await ctx.close();
      // ── 결과: 1-2 보스방 한 칸 앞에서 이어 하기(자동 진행) → 보스 처치 → 결과 창 ──
      ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1 });
      page = await ctx.newPage();
      page.on('pageerror', (e) => proof.errors.push(`${dev}: ${e.message}`));
      run.engine = await boot(page, srv.url, 'goal');
      await wait(200);
      run.walkGoal = { meter: await text(page, '.bha-exp .bha-meter'), lapText: await page.evaluate(() => /바퀴/.test((document.querySelector('.bha-exp') ?? document.body).textContent)) };
      await page.screenshot({ path: path.join(OUT, `04-walk-1-2-${dev}.png`) });
      const got = await until(page, () => { const r = document.querySelector('.bha-result, [data-screen="result"]'); return r ? r.textContent.replace(/\s+/g, ' ').trim().slice(0, 400) : null; }, 120000);
      await wait(1200);
      run.result = { text: got, runline: await text(page, '.bha-result__runline'), lapText: got ? /바퀴/.test(got) : null };
      await page.screenshot({ path: path.join(OUT, `05-result-1-2-${dev}.png`) });
      await ctx.close();
    } catch (e) { proof.errors.push(`${dev}: ${String(e).slice(0, 400)}`); }
    proof.runs[dev] = run;
  }
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(proof, null, 2));
  await browser.close();
  await srv.close?.();
  process.exit(0);
})();
