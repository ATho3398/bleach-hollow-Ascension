// C.1007 실측 (GDD 8-5·11·14): 844×390 두 종족 — 저장 없는 시작 화면 첫 선택, 4단계 잠김 월드맵, 성공 뒤 등급 상세의 전투력 줄, 둔도 구상화 확인 창·완료 글.
// 실행: node scripts/c1007-proof.cjs (SHOT = 저장 폴더)
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(process.env.SHOT || path.join(__dirname, '../docs/captures/c1007'));
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const check = (ok, what) => { if (!ok) bad++; console.log(ok ? 'OK ' : 'NG ', what); };

async function open(browser, url, fid, form, ascended) {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
  page.setDefaultTimeout(12000);
  page.on('pageerror', (e) => check(false, `${fid} 오류 ${e.message.slice(0, 160)}`));
  await page.goto(`${url}?test=1`);
  if (fid) {
    await page.evaluate(async ({ fid, form, ascended }) => {
      localStorage.clear();
      const [g, tut, tm, slots] = await Promise.all(['/src/game.ts', '/src/engine/tutorial.ts', '/src/engine/testMode.ts', '/src/saveSlots.ts'].map((x) => import(x)));
      const store = tm.testStorage(localStorage), now = Date.now(), s = g.newSaveData(fid, now);
      s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
      for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
      s.nest.hunger = 30; s.nest.condition = 90; tm.fillAllUnlocked(s); tm.setForm(s, form);
      if (ascended) s.evolution.ascended = true;
      slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
    }, { fid, form, ascended });
  } else await page.evaluate(() => localStorage.clear());
  await page.goto(`${url}?test=1`);
  await page.getByRole('button', { name: '새로 시작' }).waitFor({ timeout: 20000 }); await wait(600);
  if (!fid) return page;
  await page.getByRole('button', { name: '이어하기' }).click(); await wait(2200);
  for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
  return page;
}
const selected = (page) => page.evaluate(() => document.querySelector('.bha-start__menu .bha-sel')?.textContent?.trim() ?? null);
const world = async (page) => { await page.locator('.bha-prop--outside').first().click(); await wait(900); };

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  try {
    await Promise.all([
      (async () => {
        const p = await open(browser, srv.url, null);
        const sel = await selected(p); check(sel === '새로 시작', `저장 없음 첫 선택 = ${sel}`);
        await p.screenshot({ path: path.join(OUT, '1-start-empty.png') });
      })(),
      ...['hollow', 'shinigami'].map(async (fid) => {
        const p = await open(browser, srv.url, fid, 't4:fire:physical', false);
        await world(p);
        await p.locator('[data-place="rank"]').first().click({ force: true }); await wait(500);
        const t = await p.evaluate(() => document.body.innerText); check(/(아란칼화|만해 구상화) 클리어 후 해방/.test(t), `${fid} 잠김 글`);
        await p.screenshot({ path: path.join(OUT, `2-locked-${fid}.png`) });
        await p.close();
        const q = await open(browser, srv.url, fid, 't4:fire:physical', true);
        await world(q);
        await q.locator('[data-place="rank"]').first().click(); await wait(900);
        const line = q.locator('.bha-recpower').first(); const txt = await line.innerText(); const b1 = await line.boundingBox();
        check(/내 전투력\s*[\d,]+\s*\/ 권장\s*[\d,]+/.test(txt.replace(/\n/g, ' ')), `${fid} ${txt.replace(/\n/g, ' ')}`);
        await q.screenshot({ path: path.join(OUT, `3-rank-${fid}.png`) });
        await q.locator('.bha-rankseat').first().click(); await wait(300);
        const b2 = await q.locator('.bha-recpower').first().boundingBox(); check(b1.y === b2.y && b1.x === b2.x && b1.height === b2.height, `${fid} 줄 자리 고정 ${b1.x},${b1.y} → ${b2.x},${b2.y}`);
      }),
      (async () => {
        const p = await open(browser, srv.url, 'shinigami', 'h4:fail', false);
        await p.locator('.bha-prop--altar').first().click(); await wait(800);
        await p.locator('[data-hall="ascend"]').click(); await wait(500);
        await p.screenshot({ path: path.join(OUT, '4-dundo-ask.png') });
        await p.getByRole('button', { name: '도전', exact: true }).last().click();
        await p.waitForFunction(() => !!window.__bhaCombat && window.__bhaCombat.tick > 12, null, { timeout: 20000 });
        await p.evaluate(() => { const s = window.__bhaCombat; s.player.maxHp *= 50; s.player.hp = s.player.maxHp; s.enemy.hp = 1; });
        for (let i = 0; i < 60 && !(await p.locator('.bha-resultpage').count()); i++) {
          const b = p.locator('.bha-battle-ov__actions button').first(); if (await b.count()) await b.click({ timeout: 800 }).catch(() => {});
          await wait(400);
        }
        const t = await p.locator('.bha-resultpage').innerText();
        check(t.includes('이 참백도에는 만해가 없습니다.') && !t.includes('쓸 수 있'), `둔도 완료 글: ${t.replace(/\n/g, ' | ')}`);
        await wait(700); await p.screenshot({ path: path.join(OUT, '5-dundo-result.png') });
      })(),
    ]);
  } finally { await browser.close(); srv.stop(); }
  console.log(bad ? `문제 ${bad}` : '모두 통과'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
