// C.1006 실측 (GDD 7-4·7-7·8-1·8-3·14-8): 844×390 두 종족 — ① [막기] 누르는 범위 ② 강공격 예고·막음 글자 ③ '<해방 이름> 가능!' 겹침 ④ 훈련 인형 종족 글자
// ⑤ 흡수 카드 공통 강화 줄 ⑥ 성장 결과 전투력 ⑦ 진화체 상세 조건 글 줄 수. 실행: node scripts/c1006-proof.cjs (ONLY=1,3 식으로 일부만 · C276_URL)
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(process.env.SHOT || path.join(__dirname, '../docs/captures/c1006'));
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const only = process.env.ONLY?.split(',');
let bad = 0;
const check = (ok, ...t) => { if (!ok) bad++; console.log(ok ? 'OK ' : '문제', ...t); };
const shot = (page, n) => page.screenshot({ path: path.join(OUT, `${n}.png`) });

async function room(browser, url, fid, form) {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
  page.on('pageerror', (e) => check(false, fid, e.message.slice(0, 200)));
  await page.goto(`${url}?test=1`);
  await page.evaluate(async ({ fid, form }) => {
    localStorage.clear();
    const [g, tut, tm, slots] = await Promise.all(['/src/game.ts', '/src/engine/tutorial.ts', '/src/engine/testMode.ts', '/src/saveSlots.ts'].map((x) => import(x)));
    const store = tm.testStorage(localStorage), now = Date.now(), s = g.newSaveData(fid, now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.nest.hunger = 30; s.nest.condition = 90; tm.fillAllUnlocked(s); tm.setForm(s, form);
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, { fid, form });
  await page.goto(`${url}?test=1`);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 20000 });
  await page.locator('.bha-room__hudname').waitFor({ timeout: 15000 }); await wait(1200);
  for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
  return page;
}
const fighting = (page) => page.waitForFunction(() => !!window.__bhaCombat && window.__bhaCombat.tick > 12, null, { timeout: 15000 });
async function arena(page) {
  await page.getByRole('button', { name: /더보기/ }).first().click({ timeout: 3000 }); await wait(400);
  await page.getByRole('button', { name: '테스트', exact: true }).first().click({ timeout: 3000 }); await wait(700);
  await page.locator('.bha-test-page .bha-viewtitle, .bha-test-page [aria-haspopup]').first().click({ timeout: 2000 }).catch(() => {}); await wait(300);
  await page.getByRole('option', { name: '바로 전투' }).first().click({ timeout: 3000 }); await wait(600);
  await page.getByRole('button', { name: '전투 들어가기' }).first().click({ timeout: 3000 }); await wait(800);
  await startArena(page);
}
async function startArena(page) {
  const ok = page.getByRole('button', { name: '확인', exact: true }).filter({ visible: true }); if (await ok.count()) await ok.last().click({ timeout: 3000 });
  await fighting(page);
  await page.evaluate(() => { const s = window.__bhaCombat; s.enemy.maxHp *= 200; s.enemy.hp = s.enemy.maxHp; s.player.maxHp *= 9; s.player.hp = s.player.maxHp; s.params.timeLimitSeconds = 1e6; s.enemy.attackTimer = s.enemy.actionTimer = s.player.attackTimer = 1e9; });
}

const PARTS = {
  // ①②③ 전투
  1: async (browser, url, fid) => {
    const page = await room(browser, url, fid, fid === 'hollow' ? 'h4:fusion:water+earth' : 't4:fire:mixed'); await arena(page); await wait(600);
    const hit = await page.evaluate(() => {
      const g = document.querySelector('[data-sc="guard"]'), r = g.getBoundingClientRect(), box = (q) => { const e = document.querySelector(q); if (!e) return null; const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map((v) => +v.toFixed(1)); };
      const mine = (x, y) => { const e = document.elementFromPoint(x, y); return !!e?.closest('.bha-v2rolehit, [data-sc="guard"]'); };
      const col = (x) => { const ys = []; for (let y = r.top - 30; y < r.bottom + 30; y += 0.5) if (mine(x, y)) ys.push(y); return [ys[0], ys.at(-1)]; };
      const row = []; for (let x = r.left - 20; x < r.right + 20; x += 0.5) if (mine(x, r.top + r.height / 2)) row.push(x);
      const cols = [0.1, 0.5, 0.9].map((k) => col(r.left + r.width * k));
      return { guard: box('[data-sc="guard"]'), item: box('[data-sc="item"]'), tray: box('.bha-v2tray'), risk: box('.bha-riskchip'), lib: box('.bha-v2herolib'), cols, row: [row[0], row.at(-1)] };
    });
    const h = Math.min(...hit.cols.map(([a, b]) => b - a + 0.5));
    check(h >= 40 && hit.row[1] <= hit.guard[2] + 0.5 && hit.cols.every(([, b]) => b <= hit.tray[1] + 0.5), fid, `막기 누르는 세로 ${h}px`, JSON.stringify(hit));
    // 넓힌 자리를 진짜로 눌러 본다
    for (const [n, y] of [['위', hit.cols[1][0] + 1], ['아래', hit.cols[1][1] - 1]]) {
      await page.evaluate(() => { const s = window.__bhaCombat; s.guardGauge = 1; s.guard.ticks = 0; }); await wait(80);
      await page.mouse.click((hit.guard[0] + hit.guard[2]) / 2, y); await wait(120);
      const on = await page.evaluate(() => window.__bhaCombat.guard.ticks > 0 || window.__bhaCombat.guardGauge < 1);
      check(on, fid, `${n} 가장자리 누름 → 막기`);
    }
    await wait(900);
    // ② 예고: 막대가 85% 찬 때
    await page.evaluate(() => { window.__bhaCombat.enemy.cast = { ticks: 17, total: 100, hitsLeft: 0 }; }); await wait(150);
    if (fid === 'hollow') await shot(page, `cast-${fid}`);
    // 막음: 진짜로 막는다
    await page.evaluate(async () => {
      const s = window.__bhaCombat, { ENEMIES } = await import('/src/data/enemies/index.ts');
      s.enemy.def = { ...s.enemy.def, pattern: ENEMIES.find((e) => e.pattern && 'heavyInAttacks' in e.pattern).pattern };
      s.guard.ticks = 60; s.enemy.actionTimer = 1e9; s.enemy.cast = { ticks: 3, total: 60, hitsLeft: 0 };
    });
    const done = await page.waitForSelector('.bha-hgauge--cast.is-done', { timeout: 4000, state: 'attached' }).catch(() => null);
    check(!!done, fid, '막음 글자:', done ? await done.textContent() : '없음'); if (done && fid === 'hollow') await shot(page, 'blocked-hollow');
    await wait(1500);
    // ③ 해방 알림 + 가장 긴 블록 이름 + 안내 칩
    const own = await page.evaluate(async ({ fid }) => {
      const s = window.__bhaCombat, f = s.params.formBlock, form = (await import('/src/data/evolution/index.ts')).FORM_TABLE;
      s.player.attackTimer = s.spawnTimer = s.enemy.attackTimer = s.enemy.actionTimer = 1e9;
      const tid = (await import('/src/engine/evolution/formBlock.ts')).formMainTraitId(fid === 'hollow' ? 'h4:fusion:water+earth' : 't4:fire:mixed', fid); void form;
      s.tray = Array.from({ length: 3 }, () => ({ uid: s.nextUid++, kind: 'skill', traitId: tid, family: f.family, element: f.element })); s.liberation.gauge = 0; s.guard.ticks = 0; s.enemy.actionTimer = 1e9; s.enemy.cast = null;
      return s.tray[0].uid;
    }, { fid });
    await wait(400);
    await page.locator(`.bha-block[data-uid="${own}"]`).click();
    await page.evaluate(() => { const s = window.__bhaCombat; s.liberation.gauge = 100; });
    await page.waitForSelector('.bha-libready.is-on', { timeout: 3000 }); await wait(300);
    const lib = await page.evaluate(() => {
      const b = (e) => { const g = document.createRange(); g.selectNodeContents(e); const r = g.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
      const t = document.querySelector('.bha-libready__text'), T = b(t), hits = [], seen = {};
      for (const q of ['.bha-v2fieldtags > *', '.bha-afx-name', '.bha-unit__hp', '.bha-hgauge:not(.is-idle):not([hidden])', '.bha-v2toprow']) for (const e of document.querySelectorAll(q)) { if (e.hidden || !e.getClientRects().length) continue; const B = q.includes('afx') ? b(e) : (() => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); })(); seen[`${q} ${e.textContent.slice(0, 14)}`] = B; if (T[0] < B[2] && T[2] > B[0] && T[1] < B[3] && T[3] > B[1]) hits.push(q); }
      return { text: t.textContent, T, hits, seen };
    });
    check(!lib.hits.length, fid, '해방 알림', JSON.stringify(lib)); await shot(page, `libready-${fid}`);
    await page.close();
  },
  // ④ 훈련 인형
  4: async (browser, url, fid) => {
    const page = await room(browser, url, fid, 't4:fire:mixed');
    await page.locator('[data-prop="altar"], .bha-prop--altar').first().click({ timeout: 4000 }); await wait(700);
    await page.locator('[data-hall="practice"]').click({ timeout: 4000 }); await wait(900);
    await startArena(page);
    const name = await page.locator('.bha-v2foename').textContent();
    check(name === '훈련 인형', fid, '인형 이름 줄:', name); if (fid === 'hollow') await shot(page, 'dummy-hollow');
    await page.close();
  },
  // ⑤ 후보마다 강화 값이 다를 때 · ⑥ 성장 결과 (화면을 바로 띄운다)
  5: async (browser, url, fid) => {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
    page.on('pageerror', (e) => check(false, fid, e.message.slice(0, 200)));
    await page.goto(url); await page.getByRole('button', { name: '새로 시작' }).waitFor({ timeout: 20000 }); await wait(500);
    const place = [];
    for (const c of [['t-earth-a'], ['t-earth-a', 't-earth-b'], ['t-earth-a', 't-earth-b', 't-earth-c'], ['t-earth-a', 't-earth-b', 'boss-sand-maw', 't-fire-a']]) {
      await page.evaluate(async ({ fid, c }) => {
        const [x, g, ab, en, rng, F, V, T] = await Promise.all(['/src/engine/expedition/index.ts', '/src/game.ts', '/src/engine/absorb/index.ts', '/src/data/enemies/index.ts', '/src/engine/rng.ts', '/src/data/factions/index.ts', '/src/ui/absorbView.ts', '/src/ui/bha/theme.ts'].map((p) => import(p)));
        const s = g.newSaveData(fid, Date.now()); s.build.enhance.earth = 98; s.build.enhance.fire = 12;
        const exp = x.createExpedition({ factionId: fid, seed: 5, hunger: 80, condition: 90, risk: 20, deck: [], build: s.build, evolution: s.evolution });
        exp.absorbOffer = ab.buildOffer(rng.createRng(3), en.ENEMIES.find((e) => e.class !== 'elite' && !e.id.startsWith('test')), exp.build, { status: 'won', finisher: null, chain3Count: 0, weakChain3Count: 0 });
        exp.absorbOffer.candidates = c; exp.phase = 'absorb'; T.applyTheme(F.getFaction(fid));
        const lcd = document.querySelector('.bha-lcd'); V.absorbView(lcd.querySelector('.bha-lcd__view') ?? lcd, F.getFaction(fid), exp, () => {});
      }, { fid, c });
      await page.locator('[data-absorb-go]').first().click({ timeout: 5000 }); await page.locator('.bha-cand--card').first().waitFor(); await wait(200);
      place.push(await page.evaluate(() => { const y = (q) => [...document.querySelectorAll(q)].map((e) => Math.round(e.getBoundingClientRect().top)); return { shared: document.querySelector('.bha-absorb__sharedenh').textContent, sharedY: y('.bha-absorb__sharedenh'), cardY: [...new Set(y('.bha-cand--card'))], pickY: [...new Set(y('.bha-cand__pick'))], own: [...document.querySelectorAll('.bha-cand--card .bha-cand__enh')].map((e) => e.textContent) }; }));
    }
    check(new Set(place.map((p) => JSON.stringify([p.sharedY, p.cardY, p.pickY]))).size === 1 && place.slice(0, 3).every((p) => !p.own.length) && place[3].own.length === 1, fid, '흡수 카드', JSON.stringify(place));
    await shot(page, `absorb-${fid}`);
    // ⑥ 첫 흡수 연습 결과 → 모험 결과
    const p = await page.evaluate(async ({ fid }) => {
      const [x, g, ab, en, rng, F, G, H, CP] = await Promise.all(['/src/engine/expedition/index.ts', '/src/game.ts', '/src/engine/absorb/index.ts', '/src/data/enemies/index.ts', '/src/engine/rng.ts', '/src/data/factions/index.ts', '/src/ui/guideView.ts', '/src/home.ts', '/src/ui/resultView.ts'].map((q) => import(q)));
      const s = g.newSaveData(fid, Date.now());
      const exp = x.createExpedition({ factionId: fid, seed: 5, hunger: 80, condition: 90, risk: 0, deck: [], build: s.build, evolution: s.evolution, tutorial: true });
      exp.absorbOffer = ab.buildOffer(rng.createRng(3), en.ENEMIES[0], exp.build, { status: 'won', finisher: null, chain3Count: 0, weakChain3Count: 0 }); exp.phase = 'absorb';
      const root = document.querySelector('.bha-lcd__view') ?? document.querySelector('.bha-lcd');
      const same = H.growthPowerOf(s, exp);
      window.__res = () => { const power = H.growthPowerOf(s, exp); g.recordExpedition(s, exp, Date.now(), { holdEvolution: true }); CP.resultView(root, F.getFaction(fid), exp, () => {}, { newTraits: 1, evolvedTo: null, newTitles: [], power }); return { power, room: H.combatPowerOfSave(s) }; };
      G.tutorialAbsorbView(root, F.getFaction(fid), exp, () => {}, () => H.growthPowerOf(s, exp));
      return same;
    }, { fid });
    check(p.from === p.to, fid, '흡수 전 = 변화 없음', JSON.stringify(p));
    await wait(300); await page.evaluate(() => document.querySelectorAll('.bha-tut, [data-tut-layer]').forEach((e) => e.remove()));
    await page.evaluate(() => document.querySelector('[data-absorb-go]').click()); await wait(300);
    check((await page.locator('[data-power-gain]').count()) === 1, fid, '첫 흡수 결과:', await page.locator('[data-power-gain]').textContent()); if (fid === 'hollow') await shot(page, `growth-first-${fid}`);
    const r = await page.evaluate(() => window.__res()); await wait(300);
    check(r.power.to === r.room, fid, '모험 결과:', await page.locator('[data-power-gain]').textContent(), JSON.stringify(r)); 
    // 흡수가 많은 진짜 모험 + 보상 칸이 있는 결과
    const q = await page.evaluate(async ({ fid }) => {
      const [E, g, F, R, RI, H] = await Promise.all(['/src/engine/expedition/index.ts', '/src/game.ts', '/src/data/factions/index.ts', '/src/ui/resultView.ts', '/src/ui/rewardItems.ts', '/src/home.ts'].map((p) => import(p)));
      const s = g.newSaveData(fid, Date.now()), fac = F.getFaction(fid);
      const exp = E.createExpedition({ factionId: fid, seed: 5000, runId: 1, hunger: 0, condition: 100, deck: [], build: s.build, evolution: s.evolution, stage: { id: '1-1', diff: 'normal' }, branch: { auto: true } });
      E.playExpedition(exp, { returnAfterLap: 1, absorb: 'absorb', absorbWanted: () => true });
      const power = H.growthPowerOf(s, exp); g.recordExpedition(s, exp, Date.now(), { holdEvolution: true });
      R.resultView(document.querySelector('.bha-lcd__view') ?? document.querySelector('.bha-lcd'), fac, exp, () => {}, { newTraits: E.summarize(exp).keptTraits.length, evolvedTo: null, newTitles: [], power }, undefined, RI.rewardItemsOf(fac, s, RI.expeditionRewardSpecs(exp, fac)));
      return { power, room: H.combatPowerOfSave(s), h: document.querySelector('[data-power-gain]')?.offsetHeight };
    }, { fid });
    await wait(400); check(q.power.to === q.room && q.h < 24, fid, '진짜 모험 결과:', JSON.stringify(q)); if (fid === 'shinigami') await shot(page, 'growth-result-shinigami');
    await page.close();
  },
  // ⑦ 도감 상세
  7: async (browser, url, fid) => {
    const page = await room(browser, url, fid, 't4:fire:mixed');
    await page.locator('.bha-prop--book').click(); await wait(900);
    const n = await page.locator('.bha-dexcard').count(), rows = {};
    for (let i = 0; i < n; i++) {
      await page.locator('.bha-dexcard').nth(i).evaluate((e) => e.click()); await page.locator('.bha-dexmodal .bha-mddetail__body').first().waitFor({ timeout: 3000 }).catch(() => {});
      const r = await page.evaluate(() => { const t = document.querySelector('.bha-dexmodal .bha-mddetail__body')?.firstChild; if (!t || t.nodeType !== 3) return null; const g = document.createRange(); g.selectNodeContents(t); return [t.textContent, new Set([...g.getClientRects()].map((x) => Math.round(x.top))).size]; });
      if (r) rows[r[0]] = r[1];
      if (r?.[0].startsWith('노멀 블록') && fid === 'shinigami') await shot(page, 'dex-shinigami');
      await page.evaluate(() => document.querySelector('.bha-dexmodal .bha-itemmodal__closebtn')?.click());
    }
    check(Object.keys(rows).length > 5 && Object.values(rows).every((v) => v <= 2), fid, `조건 글 ${Object.keys(rows).length}종`, JSON.stringify(Object.entries(rows).filter(([, v]) => v > 2)));
    await page.close();
  },
};
(async () => {
  const srv = await startServer(), browser = await chromium.launch();
  const jobs = Object.entries(PARTS).filter(([k]) => !only || only.includes(k)).flatMap(([k, f]) => ['hollow', 'shinigami'].map((fid) => () => f(browser, srv.url, fid).catch((e) => check(false, k, fid, String(e.stack || e).slice(0, 500)))));
  await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) await jobs.shift()(); }));
  await browser.close(); srv.stop(); console.log(bad ? `문제 ${bad}` : '문제 0');
})();
