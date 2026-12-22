// C.947 무기 스킨 (GDD 5-2): 무기 탭 · 나뭇가지를 든 사신도복(방·전투) · 호로 쪽 · 세로 · 동작 모음
// 실행: node scripts/c947-proof.cjs → docs/captures/c947/ (1배 844×390, 전투 공격 순간·동작 모음 포함)
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const { openBattle, wait } = require('../docs/design/pixel-skin-draft/battle-setup.cjs');
const OUT = path.resolve(__dirname, '../docs/captures/c947');
fs.mkdirSync(OUT, { recursive: true });

async function enter(browser, url, o) {
  const page = await (await browser.newContext({ deviceScaleFactor: 1, viewport: o.viewport ?? { width: 844, height: 390 } })).newPage();
  await page.goto(url);
  await page.evaluate(async (o) => {
    const G = await import('/src/game.ts');
    const slots = await import('/src/saveSlots.ts');
    const U = await import('/src/engine/unlocks.ts');
    const cs = await import('/src/cloudSave.ts');
    const T = await import('/src/engine/tutorial.ts');
    const now = Date.now();
    const s = G.newSaveData(o.fid, now);
    s.name = '시험'; s.gender = o.gender ?? 'male'; s.help.tutorialSeen = true;
    for (const id of U.FEATURE_IDS) s.shared.unlocks[id] ??= now;
    for (const g of T.GUIDE_IDS) s.help.guides[g] = 'done';
    G.grantStarterTiles(s);
    s.evolution.tierIndex = o.tier;
    if (o.two) s.otherTracks = [{ ...G.newTrack(o.two, now, 1), parkedAt: now }];
    s.weaponSkin = o.weapon ?? null;
    localStorage.clear();
    localStorage.setItem(cs.CLOUD_GATE_KEY, JSON.stringify({ at: now }));
    slots.writeSlotSave(localStorage, s, 1); slots.touchSlot(localStorage, 1, now);
  }, o);
  await page.goto(url);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 20000 }); await wait(2500);
  for (let i = 0; i < 4; i++) await page.locator('.bha-confirm .bha-btn, .bha-overlay .bha-btn').filter({ hasText: /^(나중에|닫기|확인|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
  return page;
}
const tab = (page, re) => page.locator('[role="tab"]').filter({ hasText: re }).first().click({ timeout: 4000 });
async function skins(page, sub) {
  await page.getByRole('button', { name: '가방' }).first().click({ timeout: 4000 }); await wait(900);
  await tab(page, /^스킨/); await wait(500); await page.locator('.bha-skinbox [role="tab"]').filter({ hasText: sub }).first().click({ timeout: 4000 }); await wait(700);
}
const cards = (page) => page.evaluate(() => [...document.querySelectorAll('.bha-skinbox .bha-itemcard')].map((c) => [c.dataset.item, c.innerText.replace(/\n+/g, ' ')]));

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const facts = {}, errors = [];
  const run = async (key, fn) => { if (process.env.ONLY && !key.startsWith(process.env.ONLY)) return; try { await fn((page, n) => page.screenshot({ path: path.join(OUT, `${n}.png`) })); } catch (e) { errors.push(`${key}: ${e.message.split('\n')[0]}`); } };
  const watch = (page, key) => page.on('pageerror', (e) => errors.push(`${key}: ${e.message}`));
  try {
    await Promise.all([
      run('shinigami', async (shot) => {
        const page = await enter(browser, srv.url, { fid: 'shinigami', tier: 3 }); watch(page, 'shinigami');
        await skins(page, /^무기/); facts.weaponCards = await cards(page);
        await page.locator('[data-item="weapon-skin-branch"]').click(); await wait(500); await shot(page, '01-weapon-tab');
        await page.locator('.bha-skinbox [role="tab"]').filter({ hasText: /^캐릭터/ }).first().click(); await wait(700);
        facts.bodyCards = await cards(page); await shot(page, '02-body-skin');
        await page.keyboard.press('Escape'); await wait(1500); await shot(page, '03-room-branch');
      }),
      run('hollow', async (shot) => {
        const page = await enter(browser, srv.url, { fid: 'hollow', tier: 3, two: 'shinigami', gender: 'female', weapon: 'branch' }); watch(page, 'hollow');
        await shot(page, '04-hollow-arrancar-branch');
        const low = await enter(browser, srv.url, { fid: 'hollow', tier: 0, two: 'shinigami', weapon: 'branch' }); watch(low, 'hollow-low');
        await skins(low, /^무기/); facts.hollowLow = await cards(low); await shot(low, '05-hollow-no-weapon-body');
      }),
      run('portrait', async (shot) => {
        const page = await enter(browser, srv.url, { fid: 'shinigami', tier: 2, gender: 'female', weapon: 'branch', viewport: { width: 390, height: 844 } }); watch(page, 'portrait');
        await skins(page, /^무기/); await shot(page, '06-portrait');
      }),
      run('motions', async (shot) => {
        const page = await browser.newPage({ viewport: { width: 1520, height: 1330 }, deviceScaleFactor: 1 }); watch(page, 'motions');
        await page.goto(srv.url);
        facts.motions = await page.evaluate(async () => {
          const P = await import('/src/data/art/rig/pose.ts');
          await P.loadRigMotions();
          const looks = ['shinigami-base', 'shinigami-base--branch', 'shinigami-base-f--branch', 'shinigami-soul-f--sword', 'arrancar-base--branch', 'arrancar-base-f--branch', 'shinigami-student--branch'];
          const ids = Object.keys(P.MOTIONS);
          const pick = ['move', 'attack', 'attack2', 'skill', 'skill2', 'ultimate', 'hit', 'down', 'headbutt', 'homeIdle'].filter((m) => ids.includes(m));
          // 칼끝이 쉬는 자세에서 가장 멀리 간 순간 = 그 동작의 대표 장면
          const peak = (ms, body) => { let best = 0, far = -1; const at = (t) => P.apply(P.boneMatrices(P.HUMANOID, P.samplePose(P.HUMANOID, ms, t), body).weapon, [14, 92]); const z = at(0);
            for (let i = 1; i < 40; i++) { const q = at((ms.duration * i) / 40), d = Math.hypot(q[0] - z[0], q[1] - z[1]); if (d > far) { far = d; best = i / 40; } } return best; };
          const cv = document.createElement('canvas'); cv.width = 1520; cv.height = 1330;
          const c = cv.getContext('2d'); c.fillStyle = '#7a8690'; c.fillRect(0, 0, 1520, 1330); c.imageSmoothingEnabled = false;
          const imgs = {};
          const load = (a) => (imgs[a] ??= new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = `/art/rig/humanoid/${a}.png`; }));
          const cols = pick.map((m) => [m, peak(P.resolveMotions(P.HUMANOID, P.MOTIONS, P.MOTION_SETS, 'shinigami')[m], 'shinigami')]), w = 1520 / cols.length, k = 1.4;
          for (const [row, look] of looks.entries()) {
            const body = P.HUMANOID.looks[look].body, ms = P.resolveMotions(P.HUMANOID, P.MOTIONS, P.MOTION_SETS, body);
            for (const [col, [m, u]] of cols.entries()) {
              const mats = P.boneMatrices(P.HUMANOID, P.samplePose(P.HUMANOID, ms[m], ms[m].duration * u), body);
              for (const l of P.orderLayers(P.lookLayers(P.HUMANOID, look), ms[m])) {
                const x = P.layerMatrix(P.HUMANOID, mats, l, ms[m]);
                c.setTransform(x[0] * k, x[1] * k, x[2] * k, x[3] * k, x[4] * k + col * w + 62, x[5] * k + row * 190 + 60);
                c.drawImage(await load(l.art), 0, 0);
              }
            }
          }
          document.body.replaceChildren(cv); document.body.style.cssText = 'margin:0;overflow:auto';
          return { ids, cols };
        });
        await page.screenshot({ path: path.join(OUT, '08-motions.png'), clip: { x: 0, y: 0, width: 1520, height: 1330 } });
      }),
      run('battle', async (shot) => {
        const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 }); watch(page, 'battle');
        // 전투를 여는 도우미가 저장한 테스트 세이브에 무기 스킨만 끼운다
        await page.addInitScript(() => { const k = Storage.prototype.setItem; Storage.prototype.setItem = function (a, b) { k.call(this, a, typeof b === 'string' ? b.replace('"weaponSkin":null', '"weaponSkin":"branch"') : b); }; });
        await openBattle(page, srv.url, 'shinigami');
        const dir = process.env.FRAMES || path.join(require('node:os').tmpdir(), 'c947-frames'); fs.mkdirSync(dir, { recursive: true });
        await page.screenshot({ path: path.join(dir, 'start.png') });
        const box = await page.locator('.bha-hero').first().boundingBox({ timeout: 3000 });
        for (let i = 0; i < 24; i++) { await page.screenshot({ path: path.join(dir, `${String(i).padStart(2, '0')}.png`) }); await wait(60); }
        facts.battle = box;
      }),
    ]);
  } finally { await browser.close(); srv.stop(); }
  console.log(JSON.stringify({ facts, errors }, null, 1));
})();
