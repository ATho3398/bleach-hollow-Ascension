// C.855 확인 캡처: 전설 장비 창(방어구·장신구) · 상태 창(호로·사신) · 원정 걷기/전투 왼쪽 위 판 (844×390 1배)
// 실행: node scripts/c855-capture.cjs [출력 폴더]
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(process.argv[2] || 'docs/captures/c855');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function seed(page, url, faction, tier, extra) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async ([faction, tier, extra, extra2]) => {
    const g = await import('/src/game.ts'); const slots = await import('/src/saveSlots.ts'); const tut = await import('/src/engine/tutorial.ts');
    const tm = await import('/src/engine/testMode.ts');
    const store = tm.testStorage(localStorage); const now = Date.now(); const s = g.newSaveData(faction, now);
    s.name = '테스트'; s.gender = 'male'; s.help.tutorialSeen = true; for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.evolution.tierIndex = tier; s.shared.unlocks.gear = now; s.shared.unlocks.pet = now;
    if (extra === 'gear') tm.createTestGearAll(s, { grade: 'legendary', plus: 0 }, now);
    if (extra === 'walk') {
      const E = await import('/src/engine/expedition/index.ts');
      const exp = E.createExpedition({ factionId: faction, seed: 11, runId: 1, hunger: 80, condition: 90, deck: [], build: s.build, evolution: s.evolution });
      exp.risk = 100; // 세 자리 수 (자릿수 바뀌어도 판 폭 고정 확인)
      exp.build.slots = exp.build.slots.map((x, i) => (i < extra2.n ? extra2.trait : x));
      s.activeExpedition = E.serializeExpedition(exp, 1); s.lastScreen = 'expedition';
    }
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, [faction, tier, extra, { n: Number(process.env.SLOTS ?? 2), trait: process.env.TRAIT || 't-blood' }]);
  await page.goto(`${url}?test=1`);
  await wait(1200);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2200);
  for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
  const want = (k) => !only || only.includes(k);
  try {
    if (want('legend')) {
      await seed(page, srv.url, 'hollow', 3);
      for (const lg of (process.env.LG || 'lg-ouken,lg-soul-king-body').split(',')) {
        await page.evaluate(async (lg) => {
          const g = await import('/src/game.ts'); const eq = await import('/src/ui/equipView.ts'); const f = await import('/src/data/factions/index.ts');
          const tm = await import('/src/engine/testMode.ts');
          const s = g.newSaveData('hollow', Date.now()); s.evolution.tierIndex = 3; s.shared.unlocks.gear = Date.now();
          tm.createTestGearAll(s, { grade: 'legendary', plus: 0 }, Date.now());
          const it = lg === 'normal' ? s.shared.gear.items.find((x) => !x.legend && x.kind === 'armor') : s.shared.gear.items.find((x) => x.legend === lg);
          document.querySelectorAll('.bha-itemdialog').forEach((d) => d.remove());
          eq.openGear(f.getFaction('hollow'), s, it.uid, () => {}, true);
        }, lg).catch((e) => console.log('open fail', e.message));
        await wait(500);
        // 넘침 검사: 오른쪽 칸 안 글자·버튼이 칸 밖으로 나가지 않는다
        const bad = await page.evaluate(() => {
          const out = []; const right = document.querySelector('.bha-legendmodal .bha-itemmodal__right'); if (!right) return ['창 없음'];
          const R = right.getBoundingClientRect();
          for (const e of right.querySelectorAll('*')) { const r = e.getBoundingClientRect(); if (r.width && (r.right > R.right + 1 || r.bottom > R.bottom + 1 || r.left < R.left - 1)) out.push(e.className); }
          // 고유 효과 칸 글자 (C.855 마스터: 빈 칸이 통과하면 안 된다)
          const u = document.querySelector('.bha-legendmodal [data-legend-unique]');
          if (!u) out.push('고유 효과 칸 없음');
          if (u && u.scrollHeight > u.clientHeight + 1 && getComputedStyle(u).overflowY !== 'auto') out.push('고유 효과 넘침');
          // 고유 효과 칸이 ⓘ·✕ 버튼 자리와 겹치지 않는다
          const ur = u?.getBoundingClientRect();
          for (const b of document.querySelectorAll('.bha-legendmodal .bha-itemmodal__headrow .bha-btn')) { const r = b.getBoundingClientRect(); if (ur && r.bottom + 8 > ur.top && r.left < ur.right && r.right > ur.left) out.push(`버튼 겹침 ${Math.round(r.bottom)}>${Math.round(ur.top)}`); }
          const art = document.querySelector('.bha-legendmodal .bha-itemmodal__art'); const ic = art?.querySelector('.bha-icon, img');
          if (art && ic) out.push(`그림 ${Math.round(ic.getBoundingClientRect().width)}×${Math.round(ic.getBoundingClientRect().height)} / 칸 ${Math.round(art.getBoundingClientRect().width)}×${Math.round(art.getBoundingClientRect().height)}`);
          return out;
        });
        console.log(lg, bad.length ? bad.slice(0, 5) : 'ok');
        if (!process.env.NOSHOT) await page.screenshot({ path: path.join(OUT, `legend-${lg}.png`) });
      }
    }
    for (const fac of ['hollow', 'shinigami']) {
      if (!want(`care-${fac}`)) continue;
      await seed(page, srv.url, fac, fac === 'hollow' ? 1 : 1);
      await page.locator('.bha-room__status, [data-sc="status"]').first().click({ timeout: 3000 }).catch(() => console.log('no status btn'));
      await page.mouse.move(5, 385);
      await wait(800);
      await page.screenshot({ path: path.join(OUT, `care-${fac}.png`) });
      const info = await page.evaluate(() => { const r = document.querySelector('.bha-care__scroll'); const ev = document.querySelector('[data-evolution]'); if (r) { r.scrollTop = 99999; r.dispatchEvent(new Event('scroll')); } return r ? { top: r.scrollTop, h: r.clientHeight, sh: r.scrollHeight } : null; });
      console.log(fac, info);
      await wait(200);
      await page.screenshot({ path: path.join(OUT, `care-${fac}-evo.png`) });
    }
    if (want('walk')) {
      await seed(page, srv.url, 'hollow', 1, 'walk');
      await wait(800);
      await page.screenshot({ path: path.join(OUT, `walk.png`) });
    }
  } finally { await browser.close(); srv.stop(); }
})();
