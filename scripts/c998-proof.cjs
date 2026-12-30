// C.998 블록 그림 proof (GDD 7-6): 가방 블록 탭(진화체 여럿) · 진짜 모험의 전투 블록 바 · 모험 블록 칸 · 흡수 후보. 844×390 1배.
// 실행: SHOT=<저장 폴더> node scripts/c998-proof.cjs (T = 모험 돌리는 시간 ms)
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(process.env.SHOT || path.join(__dirname, '../docs/captures/c998'));
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const EL = ['water', 'fire', 'earth', 'thunder'];
const ALL = [...EL.flatMap((e) => ['a', 'b', 'c'].map((f) => `t-${e}-${f}`)), 't-blood', 't-poison', 't-kyo', 't-prism', 'boss-sand-maw', 'boss-canyon-king', 'boss-forest-lord'];
const T4 = ['t4:water:special', 't4:fire:mixed', 't4:earth:special', 't4:thunder:mixed', 't4:blood:physical', 't4:poison:special', 'h4:frenzy'];
const T4S = ['t4:water:physical', 't4:fire:special', 't4:earth:mixed', 't4:thunder:special', 't4:blood:physical', 'h4:restraint', 'h4:fusion:fire+thunder'];
const BAG = [
  { key: 'bag-hollow-t1', fid: 'hollow', form: null, tier: 0, own: [] }, { key: 'bag-shinigami-t1', fid: 'shinigami', form: null, tier: 0, own: [] },
  ...T4.map((form) => ({ key: `bag-hollow-${form.replace(/\W/g, '-')}`, fid: 'hollow', form, tier: 3, own: ALL })),
  ...T4S.map((form) => ({ key: `bag-shinigami-${form.replace(/\W/g, '-')}`, fid: 'shinigami', form, tier: 3, own: ALL })),
];
const RUN = [
  { key: 'run-hollow', fid: 'hollow', form: 't4:water:special', tier: 3, own: ['t-fire-c', 't-thunder-b', 't-earth-a'], run: true },
  { key: 'run-shinigami', fid: 'shinigami', form: 't4:fire:special', tier: 3, own: ['t-water-a', 't-thunder-c', 't-poison'], run: true },
];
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
const broken = (page) => page.evaluate(() => [...document.querySelectorAll('img')].filter((i) => /block-/.test(i.src) && i.complete && !i.naturalWidth).map((i) => i.src));
const pics = (page, sel) => page.evaluate((sel) => [...document.querySelectorAll(`${sel} img`)].filter((i) => /block-/.test(i.src)).map((i) => { const r = i.closest('.bha-blktile, [class*=blktile]')?.getBoundingClientRect() ?? i.getBoundingClientRect(); return `${i.src.split('/').pop().replace(/\.webp.*/, '')} ${Math.round(r.width)}`; }), sel);
(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const one = async (c) => {
    const page = await (await browser.newContext({ viewport: { width: 844, height: 390 } })).newPage();
    const errors = [], log = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
    const shot = (n) => page.screenshot({ path: path.join(OUT, `${n}.png`) });
    try {
      await page.goto(`${srv.url}?test=1`); await seed(page, c);
      await page.goto(`${srv.url}?test=1`); await wait(1200);
      await page.getByRole('button', { name: '이어하기' }).click({ timeout: 15000 }); await wait(1800);
      for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
      if (c.battle) {
        await page.locator('.bha-prop--altar').first().click({ timeout: 4000 }); await wait(1000);
        await page.locator('.bha-thall__card[data-hall="practice"]').first().click({ timeout: 4000 }); await wait(1400);
        await page.getByRole('button', { name: '확인', exact: true }).filter({ visible: true }).last().click({ timeout: 2000 });
        for (let i = 0; i < 6; i++) { await wait(3000); await shot(`${c.key}-${i}`); }
        log.push((await pics(page, 'body')).join(', '));
      } else if (c.look) {
        await page.locator('[data-prop=chest]').first().click(); await wait(800);
        await page.getByRole('tab', { name: /무기/ }).first().click(); await wait(1500); await shot(`${c.key}-weapon`); log.push('무기 ' + (await pics(page, 'body')).join(', '));
        await page.locator('.bha-dev__btn[aria-label="취소"]').first().click(); await wait(900);
        await page.getByRole('button', { name: '책장' }).first().click({ timeout: 4000 }); await wait(1200);
        await page.locator('.bha-dexgrid > *').nth(8).click().catch(() => {}); await wait(700); await shot(`${c.key}-dex`); log.push('도감 ' + (await pics(page, 'body')).join(', '));
      } else if (c.offer) {
        for (let i = 0; i < 6 && !(await page.locator('[data-cand]').count()); i++) { await page.locator('[data-absorb-go]').first().click({ timeout: 800 }).catch(() => {}); await wait(700); }
        await wait(3200); await shot(c.key); log.push((await pics(page, 'body')).join(', '));
      } else if (!c.run) {
        await page.locator('[data-prop=chest]').first().click(); await wait(800);
        await page.getByRole('tab', { name: /블록/ }).first().click(); await wait(2800);
        await shot(c.key); log.push((await pics(page, '.bha-chest-page')).join(', '));
      } else {
        await page.locator('[data-prop=outside]').first().click(); await wait(900);
        await page.locator('[data-place=adventure]').first().click(); await wait(2300);
        await page.keyboard.press('Enter'); await wait(900);
        await page.locator('.bha-chmap__node:not([disabled])').first().click(); await wait(700);
        await page.locator('.bha-chmap__dialog [data-sc="go"]').click(); await wait(1500);
        await shot(`${c.key}-exp`);
        const t0 = Date.now(), seen = {};
        while (Date.now() - t0 < (Number(process.env.T) || 45000) && !(seen.absorb && seen.battle > 5)) {
          const st = await page.evaluate(() => ({ absorb: !!document.querySelector('[data-cand]'), intro: !!document.querySelector('[data-absorb-go]'), tray: [...document.querySelectorAll('img')].filter((i) => /block-/.test(i.src) && i.getBoundingClientRect().width >= 40).length }));
          if (st.absorb) { if (!seen.absorb) { seen.absorb = 1; await wait(500); await shot(`${c.key}-absorb`); log.push('흡수 ' + (await pics(page, 'body')).join(', ')); } await page.locator('[data-cand]').first().click({ timeout: 800 }).catch(() => {}); for (const n of [/^고르기/, /^확인$/, /^다음$/, /^계속$/]) await page.getByRole('button', { name: n }).first().click({ timeout: 250 }).catch(() => {}); continue; }
          if (st.intro) { await page.locator('[data-absorb-go]').first().click({ timeout: 800 }).catch(() => {}); await wait(700); continue; }
          if (st.tray >= 3 && !(seen.battle > 5)) { seen.battle = (seen.battle ?? 0) + 1; await shot(`${c.key}-battle${seen.battle}`); await wait(250); continue; }
          await page.mouse.click(700, 330); await wait(160);
          await page.evaluate(() => { const b = [...document.querySelectorAll('button')].filter((x) => x.getClientRects().length && !x.disabled).find((x) => /^(다음|계속|닫기|결과 보기|흡수하러 가기|직진|왼쪽|오른쪽)/.test(x.textContent.trim()) || /하러 가기$/.test(x.textContent.trim())); if (b) b.click(); });
        }
        log.push(JSON.stringify(seen)); await shot(`${c.key}-end`);
      }
      const b = await broken(page); if (b.length) errors.push('깨짐 ' + b);
    } catch (e) { errors.push(String(e).slice(0, 300)); await shot(`${c.key}-fail`).catch(() => {}); }
    await page.close();
    console.log(c.key, log.join('\n  '), errors);
  };
  const OFFER = [
    { key: 'offer-hollow', fid: 'hollow', form: 't4:fire:physical', tier: 3, own: ['t-fire-a'], offer: ['t-fire-a', 't-fire-b', 't-fire-c'] },
    { key: 'offer-shinigami', fid: 'shinigami', form: 't4:earth:mixed', tier: 3, own: ['t-thunder-a'], offer: ['t-thunder-a', 't-thunder-b', 't-thunder-c'] },
  ];
  const mk = (k, extra) => RUN.map((c) => ({ ...c, key: `${k}-${c.fid}`, [k]: true, ...extra }));
  const q = [...mk('battle'), ...mk('look'), ...(process.env.T ? RUN : []), ...OFFER, ...BAG.filter((c) => !process.env.ONLY || c.key.includes(process.env.ONLY))];
  await Promise.all([0, 1, 2, 3].map(async () => { while (q.length) await one(q.shift()); }));
  await browser.close(); srv.stop();
})();
