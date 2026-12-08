// C.713 proof (떠오르는 글자 겹침 비키기 — 마스터AW 2026-12-08 '지침!/협공!' 겹침): 1배 844×390.
// 01·02(0.3초 뒤) 호로 전투: 진화체 발동 글자 '지침!'·'협공!'(+피해 숫자)을 0.1초 간격으로 연달아 — 겹치지 않고 위아래로 비킴(proof.json overlaps = 0)
// 실행: node scripts/c713-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c713'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const vis = (loc) => loc.filter({ visible: true });

async function seed(page, url, o) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async (o) => {
    const g = await import('/src/game.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const store = o.test ? tm.testStorage(localStorage) : localStorage;
    const now = Date.now();
    const s = g.newSaveData(o.faction, now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.nest.hunger = 30; s.nest.condition = 90;
    if (o.test) { tm.fillAllUnlocked(s); if (o.form) tm.setForm(s, o.form); }
    if (o.slots) { s.build.slots = [...o.slots, ...s.build.slots.slice(o.slots.length)].slice(0, s.build.slots.length); s.build.owned = [...new Set([...(s.build.owned ?? []), ...o.slots.filter(Boolean), ...(o.owned ?? [])])]; }
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  }, o);
  await page.goto(`${url}${o.test ? '?test=1' : ''}`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  for (let i = 0; i < 4; i++) { await page.keyboard.press('Escape'); await wait(250); }
}

async function enterTestBattle(page) {
  await page.getByRole('button', { name: /더보기/ }).first().click({ timeout: 3000 });
  await wait(400);
  await page.getByRole('button', { name: '테스트', exact: true }).first().click({ timeout: 3000 });
  await wait(700);
  await page.locator('.bha-test-page .bha-viewtitle, .bha-test-page [aria-haspopup]').first().click({ timeout: 2000 }).catch(() => {});
  await wait(300);
  await page.getByRole('option', { name: '바로 전투' }).first().click({ timeout: 3000 });
  await wait(600);
  await page.getByRole('button', { name: '전투 들어가기' }).first().click({ timeout: 3000 });
  await wait(800);
  const ok = page.getByRole('button', { name: '확인', exact: true }).filter({ visible: true });
  if (await ok.count()) await ok.last().click({ timeout: 3000 });
  await page.waitForFunction(() => !!window.__bhaCombat && window.__bhaCombat.tick > 40, null, { timeout: 15000 });
  await page.evaluate(() => {
    const s = window.__bhaCombat;
    s.enemy.maxHp *= 50; s.enemy.hp = s.enemy.maxHp; s.player.maxHp *= 3; s.player.hp = s.player.maxHp;
    s.spawnTimer = 1e9; s.enemy.attackTimer = 1e9; s.enemy.actionTimer = 1e9; s.params.timeLimitSeconds = 1e6; s.player.attackTimer = 1e9;
  });
}



const overlaps = (page) => page.evaluate(() => {
  const fl = [...document.querySelectorAll('.bha-battle__floats > .bha-float')].filter((n) => !n.hidden && n.getBoundingClientRect().width > 0);
  const r = fl.map((n) => {
    // 도트 숫자 = 지금 캔버스에 실제로 칠해진 점의 상자 (캡처 순간 그대로), 글자 = 요소 상자
    const cv = n.querySelector('canvas');
    if (cv) {
      const q = cv.getBoundingClientRect(), d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
      let x0 = cv.width, x1 = -1, y0 = cv.height, y1 = -1;
      for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 < 0) return null;
      const kx = q.width / cv.width, ky = q.height / cv.height;
      return { t: '(숫자)', b: { left: q.left + x0 * kx, right: q.left + (x1 + 1) * kx, top: q.top + y0 * ky, bottom: q.top + (y1 + 1) * ky } };
    }
    return { t: n.textContent, b: n.getBoundingClientRect() };
  }).filter(Boolean);
  const pairs = [];
  for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) {
    const a = r[i].b, b = r[j].b;
    if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) pairs.push([r[i].t, r[j].t]);
  }
  const hp = document.querySelector('.bha-v2hp')?.getBoundingClientRect();
  const onHp = hp ? r.filter((x) => x.b.bottom > hp.top && x.b.top < hp.bottom && x.b.right > hp.left && x.b.left < hp.right).map((x) => x.t) : [];
  return { onHpBar: onHp, shown: r.map((x) => `${x.t} ${Math.round(x.b.left)},${Math.round(x.b.top)}-${Math.round(x.b.right)},${Math.round(x.b.bottom)}`), overlaps: pairs };
});

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const page = await browser.newPage(PC);
  page.on('pageerror', (e) => proof.errors.push(e.message.slice(0, 200)));
  try {
    await seed(page, srv.url, { faction: 'hollow', test: true, form: 't3:fire' });
    await enterTestBattle(page);
    await wait(500);
    await page.evaluate(async () => {
      const c = await import('/src/engine/combat/combat.ts');
      const s = window.__bhaCombat;
      // 큰 기술 이름(체인3)이 떠 있는 동안 — 묶음이 모두 그 아래 같은 높이로 내려가 겹치던 경우
      s.tray = [0, 1, 2].map(() => ({ uid: s.nextUid++, kind: 'skill', traitId: c.BASIC_SKILL_ID, family: 'family-a' }));
      await new Promise((r) => setTimeout(r, 300));
      c.applyInput(s, { type: 'use', cell: 0 });
      await new Promise((r) => setTimeout(r, 650));
      s.events.push({ kind: 'evo-proc', text: '지침!', damage: 0 });
      await new Promise((r) => setTimeout(r, 120));
      s.events.push({ kind: 'evo-proc', text: '협공!', damage: 37 });
      await new Promise((r) => setTimeout(r, 120));
      s.events.push({ kind: 'evo-proc', text: '사냥!', damage: 12 });
      await new Promise((r) => setTimeout(r, 150));
    });
    await page.evaluate(() => { for (const a of document.getAnimations()) a.pause(); window.__bhaPauseRaf = true; });
    proof.checks.floats = await overlaps(page);
    await page.screenshot({ path: path.join(OUT, '01-hollow-procs-no-overlap.png') });
    proof.shots.push('01-hollow-procs-no-overlap.png');
    // 02: 0.3초 뒤(도트 숫자가 떠오르는 중) — 떠오른 숫자도 이름 글자를 덮지 않는지
    await page.evaluate(() => { for (const a of document.getAnimations()) a.play(); });
    await wait(300);
    await page.evaluate(() => { for (const a of document.getAnimations()) a.pause(); });
    proof.checks.floatsLater = await overlaps(page);
    await page.screenshot({ path: path.join(OUT, '02-hollow-procs-rising.png') });
    proof.shots.push('02-hollow-procs-rising.png');
  } catch (e) { proof.errors.push(String(e && e.stack || e).slice(0, 400)); }
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(proof, null, 2));
  await browser.close();
  srv.stop();
})();
