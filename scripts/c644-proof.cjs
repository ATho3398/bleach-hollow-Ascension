// C.644 proof (GDD 6-17 v6.371 첫 갈림길 = 출발 뒤 1칸 이상 · 길 앞 상자 = 캐릭터 뒤 층 · 7-2 각본 전투도 모션 중 평타 없음): 1배.
// 01 일반 모험 미로 첫 갈림길(PC) — 갈림길 카드·지도 '1걸음 이상' · 02 상자가 캐릭터 옆을 지나가는 장면(PC 844×390) · 03 같은 장면(폰 796×384)
// 04 튜토리얼 각본 전투 처치 슬로우 끝 무렵(PC) + proof.json 에 블록 뒤 평타 간격(몰아치기 없음)
// 실행: node scripts/c644-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c644'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const PHONE = { viewport: { width: 796, height: 384 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** mode: 'maze' = 일반 모험 미로 첫 갈림길 · 'tutorial' = 튜토리얼 미로 갈림길 · 'home' = 튜토리얼 끝난 기본 몸 */
async function seed(page, url, mode) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  const info = await page.evaluate(async ({ mode }) => {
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
    let out = null;
    if (mode === 'maze') {
      for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
      s.evolution.tierIndex = 1;
      // 시드 하나: 출발 → 첫 갈림길까지 (예전 규칙이면 시드 3분의 1은 출발 칸이 바로 갈림길)
      // 첫 갈림길까지 빈 길만 걷는 시드 중 가장 가까운 것 (1칸 걸은 바로 뒤 갈림길이 보이게)
      let exp = null;
      let firstCards = 0;
      for (let seed = 1; seed < 400; seed++) {
        const e = E.createExpedition({ factionId: 'hollow', seed, runId: 1, hunger: s.nest.hunger, condition: s.nest.condition, deck: [], build: s.build, evolution: s.evolution, branch: true });
        const c0 = E.branchChoices(e).length;
        for (let k = 0; k < 40 && e.phase === 'moving' && E.branchChoices(e).length === 0; k++) E.advance(e);
        if (e.phase !== 'moving' || E.branchChoices(e).length === 0) continue;
        if (!exp || e.branch.visited.length < exp.branch.visited.length) { exp = e; firstCards = c0; }
        if (exp.branch.visited.length === 2) break;
      }
      s.activeExpedition = E.serializeExpedition(exp, 1);
      s.lastScreen = 'expedition';
      out = { seed: exp.seed, cardsAtStart: firstCards, steps: exp.branch.visited.length - 1, at: exp.branch.at, cards: E.branchChoices(exp).length, phase: exp.phase };
    } else if (mode === 'tutorial') {
      const exp = E.createExpedition({ factionId: 'hollow', seed: 7, runId: 1, hunger: s.nest.hunger, condition: s.nest.condition, deck: [], build: s.build, evolution: s.evolution, tutorial: true, branch: { dungeon: 'tutorial' } });
      for (let k = 0; k < 10 && exp.phase === 'moving' && E.branchChoices(exp).length === 0; k++) E.advance(exp);
      s.activeExpedition = E.serializeExpedition(exp, 1);
      s.lastScreen = 'expedition';
      out = { at: exp.branch.at, cards: E.branchChoices(exp).length };
    } else {
      for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    }
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
    return out;
  }, { mode });
  await page.goto(`${url}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  return info;
}

/** 튜토리얼 미로: 갈림길 안내 → 카드 → 상자 조우·열림 → 결과 [확인] → 상자가 캐릭터 옆을 지나 뒤로 */
async function chestPass(page, url, name, shot) {
  const info = await seed(page, url, 'tutorial');
  const guide = page.locator('[data-tutorial="first-junction"]');
  for (let i = 0; i < 12 && !(await guide.count()); i++) {
    if (await page.locator('.bha-tut').count()) await page.getByRole('button', { name: /걷기 시작|다음|확인|알겠어요/ }).first().click({ timeout: 800 }).catch(() => {});
    await wait(500);
  }
  await guide.waitFor({ timeout: 8000 });
  await wait(800);
  await guide.getByRole('button', { name: /알겠어요/ }).click({ timeout: 3000 });
  await wait(400);
  await page.locator('.bha-mazecard').first().click();
  await page.locator('.bha-lootsheet').waitFor({ timeout: 12000 });
  await wait(600);
  await page.locator('.bha-lootsheet').getByRole('button', { name: '확인' }).click({ timeout: 3000 });
  await page.locator('.bha-ahead--chest.is-leaving').waitFor({ timeout: 4000 });
  // 상자가 캐릭터 몸과 겹치는 순간까지 (상자 가운데가 캐릭터 상자 안)
  let over = null;
  for (let i = 0; i < 80; i++) {
    over = await page.evaluate(() => {
      const c = document.querySelector('.bha-ahead--chest')?.getBoundingClientRect();
      const w = document.querySelector('.bha-walker')?.getBoundingClientRect();
      if (!c || !w) return null;
      const cx = c.left + c.width / 2;
      return { cx: Math.round(cx), wl: Math.round(w.left), wr: Math.round(w.right), overlap: cx > w.left + w.width * 0.3 && cx < w.right - w.width * 0.2 };
    });
    if (over?.overlap) break;
    await wait(25);
  }
  // 겹친 점에서 위에 그려진 것 = 캐릭터 (상자 아님)
  const top = await page.evaluate(() => {
    const c = document.querySelector('.bha-ahead--chest')?.getBoundingClientRect();
    if (!c) return null;
    const hit = document.elementsFromPoint(c.left + c.width / 2, c.top + c.height * 0.6).map((e) => e.className && typeof e.className === 'string' ? e.className.split(' ')[0] : e.tagName);
    const z = (sel) => getComputedStyle(document.querySelector(sel)).zIndex;
    return { stack: hit.slice(0, 6), laneZ: z('.bha-walk__ahead'), walkerZ: z('.bha-walker') };
  });
  await shot(page, name);
  return { info, over, top };
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const shot = async (page, name, ms = 0) => { if (ms) await wait(ms); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  try {
    // 01 첫 갈림길 (일반 모험 미로)
    {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(e.message));
      proof.checks.maze = await seed(page, srv.url, 'maze');
      await page.locator('.bha-mazecard').first().waitFor({ timeout: 10000 });
      await wait(800);
      proof.checks.mazeSheet = await page.evaluate(() => ({ steps: document.querySelector('.bha-mazesheet__steps')?.textContent ?? null, cards: document.querySelectorAll('.bha-mazecard').length }));
      await shot(page, '01-maze-first-junction');
      await page.close();
    }
    // 02·03 상자 지나감 (PC · 폰)
    for (const [ctx, name] of [[PC, '02-chest-pass-pc'], [PHONE, '03-chest-pass-phone']]) {
      const c = await browser.newContext(ctx);
      const page = await c.newPage();
      page.on('pageerror', (e) => proof.errors.push(e.message));
      proof.checks[name] = await chestPass(page, srv.url, name, shot).catch((e) => ({ err: String(e).slice(0, 300) }));
      await c.close();
    }
    // 04 튜토리얼 각본 전투 (도움말 → 다시 보기 → 튜토리얼 다시 보기): 처치 슬로우 끝 무렵 + 블록 뒤 평타 간격
    {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(e.message));
      await seed(page, srv.url, 'home');
      for (let i = 0; i < 4 && (await page.locator('.bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(300); }
      await page.locator('.bha-lcd').getByRole('button', { name: '더보기' }).click();
      await wait(500);
      await page.locator('.bha-homedock__tray').getByRole('button', { name: '도움말' }).click();
      await wait(700);
      await page.getByRole('button', { name: '다시 보기' }).first().click();
      await wait(500);
      await page.getByRole('button', { name: '튜토리얼 다시 보기' }).first().click();
      await page.locator('.bha-battle').waitFor({ timeout: 20000 });
      const t0 = Date.now();
      let won = false;
      while (Date.now() - t0 < 90000) {
        const L = await page.evaluate(() => {
          const s = window.__bhaCombat;
          const card = document.querySelector('.bha-tut');
          const next = card ? [...card.querySelectorAll('button')].some((b) => /다음|확인|✓/.test(b.textContent || '') || /다음/.test(b.getAttribute('aria-label') || '')) : false;
          return { stage: s?.script?.stage ?? null, status: s?.status, card: !!card, next };
        });
        if (L.status === 'won') { won = true; break; }
        if (L.card && L.next) {
          await page.evaluate(() => { const c = document.querySelector('.bha-tut'); [...c.querySelectorAll('button')].find((x) => /다음|확인|✓/.test(x.textContent || '') || /다음/.test(x.getAttribute('aria-label') || ''))?.click(); });
          await wait(250);
          continue;
        }
        if (L.stage === 'guard-now') { await page.locator('[data-sc="guard"]').first().click({ timeout: 2000, force: true }).catch(() => {}); await wait(250); continue; }
        if (L.stage === 'lib-now') { await page.locator('[data-sc="liberate"]').first().click({ timeout: 2000, force: true }).catch(() => {}); await wait(250); continue; }
        if (L.stage === 'hurt' || L.stage === 'chain-use') { await page.evaluate(() => document.querySelector('[data-sc="block.1"]')?.dispatchEvent(new Event('bha-press'))); await wait(250); continue; }
        await wait(30);
      }
      await shot(page, '04-tutorial-kill-slow-end', 1300); // 처치 슬로우 1.6초 끝 무렵
      const P = await page.evaluate(() => window.__bhaProbe || []);
      const swings = P.filter((x) => x.type === 'swing-frame' && x.side === 'player');
      const block = P.find((x) => x.type === 'event' && x.kind === 'block' && x.stage === 'skill-hold');
      const basics = swings.filter((x) => x.tier === 'basic').map((x) => Math.round(x.t));
      const gaps = basics.slice(1).map((t, i) => t - basics[i]);
      proof.checks.tutorial = { won, blockAt: block ? Math.round(block.t) : null, basicSwingMs: basics, minGapMs: gaps.length ? Math.min(...gaps) : null, afterBlock: block ? basics.filter((t) => t > block.t).slice(0, 2).map((t) => t - Math.round(block.t)) : null };
      await page.close();
    }
  } catch (err) {
    proof.errors.push(String((err && err.stack) || err).slice(0, 600));
  } finally {
    await browser.close();
    srv.stop?.();
  }
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(proof, null, 2));
  process.exit(0);
})();
