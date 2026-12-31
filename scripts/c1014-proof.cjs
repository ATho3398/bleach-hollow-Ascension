// C.1014 속성 블록 = 계열 기본 그림 + 속성 색 바탕 proof (GDD 7-6): 가방 블록 탭 + 수련장 전투 블록 바, 두 종족. 844×390 1배.
// 실행: SHOT=<저장 폴더> node scripts/c1014-proof.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(process.env.SHOT || path.join(__dirname, '../docs/captures/c1014'));
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const seed = (page, c) => page.evaluate(async (c) => {
  localStorage.clear();
  const [slots, tm, ab, kit] = await Promise.all([import('/src/saveSlots.ts'), import('/src/engine/testMode.ts'), import('/src/engine/absorb/index.ts'), import('/src/game/kit.ts')]);
  const now = Date.now(), store = tm.testStorage(localStorage), s = tm.newTestSave(c.fid, now);
  s.name = '검수'; s.gender = 'male'; s.help.tutorialSeen = true;
  for (const k of Object.keys(s.help.guides || {})) s.help.guides[k] = 'done';
  s.evolution.tierIndex = c.tier; s.evolution.formId = c.form;
  s.build = ab.newBuild();
  kit.syncTrackFormMain(s);
  for (const id of c.own) ab.gainTrait(s.build, id, 'owned');
  if (c.run) c.own.slice(0, 3).forEach((id, i) => { const n = s.build.slots.length; for (let k = i + 1; k < n; k++) if (!s.build.slots[k] || k === i + 1) { s.build.slots[k] = id; break; } });
  if (c.offer) { // 속성 적을 이긴 뒤의 흡수 후보 화면 그대로
    const [x, en, rng] = await Promise.all([import('/src/engine/expedition/index.ts'), import('/src/data/enemies/index.ts'), import('/src/engine/rng.ts')]);
    const exp = x.createExpedition({ factionId: c.fid, seed: 5, hunger: 80, condition: 90, risk: 20, deck: [], build: s.build, evolution: s.evolution });
    const foe = { ...en.ENEMIES.find((e) => e.class !== 'elite' && !e.id.startsWith('test')), element: c.offer[0].split('-')[1] };
    exp.absorbOffer = ab.buildOffer(rng.createRng(3), foe, exp.build, { status: 'won', finisher: null, chain3Count: 0, weakChain3Count: 0 }, 0, null, 1, [foe.element]);
    exp.absorbOffer.candidates = c.offer; exp.phase = 'absorb';
    s.activeExpedition = x.serializeExpedition(exp, 1, now); s.lastScreen = 'expedition';
  }
  slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
}, c);
const CASES = [['hollow', 'h4:awakened'], ['shinigami', 't4:water:physical']].flatMap(([fid, form]) => ['bag', 'battle'].map((k) => ({ key: `${k}-${fid}`, k, fid, form, tier: 3, run: true, own: ['t-fire-a', 't-earth-b', 't-thunder-c', 't-water-a', 't-water-b', 't-fire-b'] })));
// 보이는 블록 칸: 종류 · 그림 · 진한 바탕인가 · 바탕 색
const tiles = (page) => page.evaluate(() => [...document.querySelectorAll('.bha-btile')].filter((t) => t.getClientRects().length).map((t) => `${t.dataset.kind}/${t.dataset.art ?? '글자 ' + t.dataset.text}${t.dataset.tint ? '*' : ''} ${getComputedStyle(t, '::before').backgroundColor}`));
(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  await Promise.all(CASES.map(async (c) => {
    const page = await (await browser.newContext({ viewport: { width: 844, height: 390 } })).newPage();
    const errors = []; let seen = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
    const file = path.join(OUT, `${c.key}.png`);
    try {
      await page.goto(`${srv.url}?test=1`); await seed(page, c);
      await page.goto(`${srv.url}?test=1`); await wait(1200);
      await page.getByRole('button', { name: '이어하기' }).click({ timeout: 15000 }); await wait(1800);
      for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
      if (c.k === 'bag') {
        await page.locator('[data-prop=chest]').first().click(); await wait(800);
        await page.getByRole('tab', { name: /블록/ }).first().click(); await wait(2500);
        seen = await tiles(page); await page.screenshot({ path: file });
      } else {
        await page.locator('.bha-prop--altar').first().click({ timeout: 4000 }); await wait(1000);
        await page.locator('.bha-thall__card[data-hall="practice"]').first().click({ timeout: 4000 }); await wait(1400);
        await page.getByRole('button', { name: '확인', exact: true }).filter({ visible: true }).last().click({ timeout: 2000 });
        for (let i = 0; i < 25; i++) { // 블록 바에 가장 여러 속성이 보인 순간을 남긴다
          await wait(800); const now = await tiles(page);
          if (new Set(now).size > new Set(seen).size) { seen = now; await page.screenshot({ path: file }); }
        }
      }
    } catch (e) { errors.push(String(e).slice(0, 300)); }
    console.log(c.key, [...new Set(seen)].join('\n  '), errors);
  }));
  await browser.close(); srv.stop();
})();
