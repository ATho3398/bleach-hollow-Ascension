// C.985 블록 시간줄 실측 (GDD 7절): 계열 셋 × 1~3체인 + 메인 블록 — 누름 → 몸이 움직임 → 피해 → 첫 이펙트 → 몸 원래 자세 → 마지막 이펙트 → 다음 블록 가능 (ms)
// 실행: node scripts/c985-block-timing.cjs [종족] [진화체 id ... | base = 1단계 | max = 시험 모드 기본 몸]  (C276_URL=<주소> 면 떠 있는 서버를 쓴다)
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const FACTION = process.argv[2] || 'hollow';
const FORMS = process.argv.slice(3).length ? process.argv.slice(3) : ['base'];
(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const out = { rows: [], errors: [] };
  for (const FORM of FORMS) try {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
    page.on('pageerror', (e) => out.errors.push(e.message.slice(0, 200)));
    await page.goto(`${srv.url}?test=1`);
    await page.evaluate(() => localStorage.clear());
    await page.evaluate(async ({ form, faction }) => {
      const g = await import('/src/game.ts'); const tut = await import('/src/engine/tutorial.ts'); const tm = await import('/src/engine/testMode.ts'); const slots = await import('/src/saveSlots.ts');
      const store = tm.testStorage(localStorage); const now = Date.now();
      const s = g.newSaveData(faction, now); s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
      for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
      s.nest.hunger = 30; s.nest.condition = 90; tm.fillAllUnlocked(s); if (form !== 'max') tm.setForm(s, form === 'base' ? null : form);
      slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
    }, { form: FORM, faction: FACTION });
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
    const main = await page.evaluate(() => { const m = window.__bhaCombat.params.skills.find((k) => k.main); return m ? { id: m.id ?? m.traitId, family: m.family ?? null } : null; });
    const cases = ['family-a', 'family-b', 'family-c'].flatMap((fam) => [1, 2, 3].map((chain) => ({ fam, chain, id: null })));
    if (main?.family) cases.push({ fam: main.family, chain: 1, id: main.id });
    for (const { fam, chain, id } of cases) {
      const uid = await page.evaluate(async ({ fam, chain, id }) => {
        const c = await import('/src/engine/combat/combat.ts'); const s = window.__bhaCombat;
        s.player.attackTimer = 1e9; s.spawnTimer = 1e9; s.params.critChance = 0;
        s.tray = Array.from({ length: chain }, () => ({ uid: s.nextUid++, kind: 'skill', traitId: id ?? c.BASIC_SKILL_ID, family: fam }));
        return s.tray[0].uid;
      }, { fam, chain, id });
      await wait(300);
      const m = page.evaluate(() => new Promise((res) => {
        const a = window.__bhaHeroAnim; const s = window.__bhaCombat; let t0 = null, last = s.enemy.hp, tick0 = 0; const r = { body: null, hit: null, fxStart: null, bodyEnd: null, fxEnd: null, next: null, drops: [] };
        document.addEventListener('pointerdown', () => { t0 ??= performance.now(); tick0 = s.tick; }, { capture: true, once: true });
        const loop = () => {
          if (t0 !== null) {
            const t = Math.round(performance.now() - t0); const p = a?.playing; const moving = !!p && p !== 'idle' && p !== 'walk';
            const fx = [...document.querySelectorAll('.bha-pxfx-wrap')].some((w) => Number(getComputedStyle(w.firstElementChild ?? w).opacity) > 0);
            if (moving) r.body ??= t; else if (r.body !== null) r.bodyEnd ??= t;
            if (s.enemy.hp < last) { r.drops.push(`${t}:${Math.round(last - s.enemy.hp)}@${s.tick - tick0}`); last = s.enemy.hp; if (t < 1200) r.hit = t; } // 마지막 피해 = 블록 (앞은 몸 능력의 추가 타격)
            if (fx) { r.fxStart ??= t; r.fxEnd = null; } else if (r.fxStart !== null) r.fxEnd ??= t;
            if (s.motion?.cur) r.busy = true; else if (r.busy) r.next ??= t;
            if (t > 4500 || (r.bodyEnd !== null && r.fxEnd !== null && r.next !== null && r.hit !== null && t > r.fxEnd + 250)) { delete r.busy; return res(r); }
          }
          requestAnimationFrame(loop);
        };
        loop();
      }));
      await page.locator(`.bha-block[data-uid="${uid}"]`).click();
      out.rows.push({ form: FORM, fam: id ? `메인(${fam.slice(-1)})` : fam, chain, ...(await m) });
    }
    await page.close();
  } catch (e) { out.errors.push(String(e.stack || e).slice(0, 500)); }
  await browser.close();
  srv.stop();
  for (const r of out.rows) console.log([FACTION, r.form, r.fam, r.chain, `몸 ${r.body}`, `피해 ${r.hit}`, `이펙트 ${r.fxStart}~${r.fxEnd}`, `몸 끝 ${r.bodyEnd}`, `다음 ${r.next}`, r.drops.join(' ')].join(' | '));
  if (out.errors.length) console.log(out.errors);
})();
