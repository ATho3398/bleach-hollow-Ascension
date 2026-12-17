// C.914 탄 블록 모션 실측: 호로 계열 조·교·탄 × 1~3체인 — 엔진 몸동작 길이(블록 모션 줄)와 화면 몸 재생(종이인형 playing 이 idle 로 돌아오기까지)·도트 이펙트가 남아 있는 시간
// 실행: node scripts/c914-tan-measure.cjs [form]
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const FORM = process.argv[2] || 't1';
(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const out = { form: FORM, rows: [], errors: [] };
  try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
    page.on('pageerror', (e) => out.errors.push(e.message.slice(0, 200)));
    await page.goto(`${srv.url}?test=1`);
    await page.evaluate(() => localStorage.clear());
    await page.evaluate(async (form) => {
      const g = await import('/src/game.ts'); const tut = await import('/src/engine/tutorial.ts'); const tm = await import('/src/engine/testMode.ts'); const slots = await import('/src/saveSlots.ts');
      const store = tm.testStorage(localStorage); const now = Date.now();
      const s = g.newSaveData('hollow', now); s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
      for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
      s.nest.hunger = 30; s.nest.condition = 90; tm.fillAllUnlocked(s); if (form !== 't1') tm.setForm(s, form);
      slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
    }, FORM);
    await page.goto(`${srv.url}?test=1`); await wait(1500);
    const cont = page.getByRole('button', { name: '이어하기' }); if (await cont.count()) await cont.click({ timeout: 5000 });
    await wait(2500);
    for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
    await page.getByRole('button', { name: /더보기/ }).first().click({ timeout: 3000 }); await wait(400);
    await page.getByRole('button', { name: '테스트', exact: true }).first().click({ timeout: 3000 }); await wait(700);
    await page.locator('.bha-test-page .bha-viewtitle, .bha-test-page [aria-haspopup]').first().click({ timeout: 2000 }).catch(() => {}); await wait(300);
    await page.getByRole('option', { name: '바로 전투' }).first().click({ timeout: 3000 }); await wait(600);
    await page.getByRole('button', { name: '전투 들어가기' }).first().click({ timeout: 3000 }); await wait(800);
    const ok = page.getByRole('button', { name: '확인', exact: true }).filter({ visible: true }); if (await ok.count()) await ok.last().click({ timeout: 3000 });
    await page.waitForFunction(() => !!window.__bhaCombat && window.__bhaCombat.tick > 12, null, { timeout: 15000 });
    await page.evaluate(() => { const s = window.__bhaCombat; s.enemy.maxHp *= 200; s.enemy.hp = s.enemy.maxHp; s.player.maxHp *= 9; s.player.hp = s.player.maxHp; s.spawnTimer = 1e9; s.enemy.attackTimer = 1e9; s.enemy.actionTimer = 1e9; s.params.timeLimitSeconds = 1e6; s.player.attackTimer = 1e9; });
    await wait(1500);
    for (const fam of ['family-a', 'family-b', 'family-c']) for (const chain of [1, 2, 3]) {
      const info = await page.evaluate(async ({ fam, chain }) => {
        const c = await import('/src/engine/combat/combat.ts'); const s = window.__bhaCombat;
        s.player.attackTimer = 1e9;
        const bs = Array.from({ length: chain }, () => ({ uid: s.nextUid++, kind: 'skill', traitId: c.BASIC_SKILL_ID, family: fam }));
        s.tray = bs;
        return { uid: bs[0].uid, motion: c.blockMotionOf(s.params, `${fam}:${chain}`, chain), nat: s.params.motion.blockBy[`${fam}:${chain}`] ?? null };
      }, { fam, chain });
      await wait(400);
      await page.locator(`.bha-block[data-uid="${info.uid}"]`).click();
      const m = await page.evaluate(() => new Promise((res) => {
        const t0 = performance.now(); const a = window.__bhaHeroAnim; let bodyEnd = null, fxEnd = null, sawBody = false, sawFx = false, engEnd = null, eng = null;
        const loop = () => {
          const t = performance.now() - t0; const s = window.__bhaCombat;
          const p = a?.playing; const fx = document.querySelectorAll('.bha-pxfx-wrap').length;
          if (s.motion?.cur && !eng) eng = (s.motion.cur.endTick - s.tick) * s.params.tickSeconds * 1000;
          if (p && p !== 'idle' && p !== 'walk') sawBody = true; else if (sawBody && bodyEnd === null) bodyEnd = t;
          if (fx > 0) sawFx = true; else if (sawFx && fxEnd === null) fxEnd = t;
          if (t > 6000 || (bodyEnd !== null && (fxEnd !== null || !sawFx) && t > 300)) return res({ bodyMs: bodyEnd && Math.round(bodyEnd), fxMs: fxEnd && Math.round(fxEnd), engineMs: eng && Math.round(eng), last: p });
          requestAnimationFrame(loop);
        };
        loop();
      }));
      out.rows.push({ fam, chain, engine: info.motion, nat: info.nat, ...m });
      await wait(900);
    }
  } catch (e) { out.errors.push(String(e.stack || e).slice(0, 500)); }
  finally { await browser.close(); srv.stop(); }
  console.log(JSON.stringify(out, null, 1));
})();
