// C.665 proof (GDD 7-2·7-6·7-7 v6.392 — 사용자 2026-12-06): 1배 844×390.
// 01·02 블록 사용 후딜 중 몸동작이 이어지는 연속 3프레임(호로·사신, 타격 뒤 25·50·75%) — rAF 마다 내 몸 재생기 playing·playbackRate 기록(멈춤 = 0 이 없어야)
// 03 블록 생성 직후(등장 연출 중) 체인 판 없음 / 04 연출 끝난 뒤 체인 판 · 05·06 그림 없는 블록 글자(호로·사신)
// 실행: node scripts/c665-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c665'));
const TMP = path.join(OUT, '_tmp');
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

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
  for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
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


const setTray = (page, list) => page.evaluate(async (list) => {
  const c = await import('/src/engine/combat/combat.ts');
  const T = await import('/src/data/traits/index.ts');
  const s = window.__bhaCombat;
  s.tray = list.map((k) => {
    const uid = s.nextUid++;
    if (k === 'void') return { uid, kind: 'void' };
    if (k.startsWith('combo')) return { uid, kind: 'combo', traitId: k };
    if (k.length === 1) return { uid, kind: 'skill', traitId: c.BASIC_SKILL_ID, family: `family-${k}` };
    const t = T.getTrait(k);
    return { uid, kind: 'skill', traitId: k, family: t.family, element: t.element };
  });
}, list);

const trayInfo = (page) => page.evaluate(() => ({
  blocks: [...document.querySelectorAll('.bha-v2tray__grid .bha-block')].map((b) => ({ kind: b.dataset.kind, art: b.querySelector('.bha-btile')?.dataset.art ?? null, text: b.querySelector('.bha-btile__text')?.textContent ?? null, label: b.getAttribute('aria-label') })),
  chains: [...document.querySelectorAll('.bha-v2chain')].map((c) => c.textContent),
}));

/** 블록 하나를 쓰고 rAF 마다 몸 재생기를 기록 — 타격 뒤 구간 3곳에서 캡처 */
async function recovery(page, fam, tag, C) {
  const info = await page.evaluate(async (fam) => {
    const c = await import('/src/engine/combat/combat.ts');
    const A = await import('/src/ui/bha/animPlayer.ts');
    const s = window.__bhaCombat;
    const me = [...document.querySelectorAll('.bha-unit--me, .bha-unit--me *, .bha-hero, .bha-hero *')];
    const owner = me.find((el) => A.animOf(el));
    const pl = owner ? A.animOf(owner) : null;
    const b = { uid: s.nextUid++, kind: 'skill', traitId: c.BASIC_SKILL_ID, family: fam };
    s.tray = [b];
    await new Promise((r) => setTimeout(r, 400));
    const m = c.blockMotionOf(s.params, `${fam}:1`, 1);
    window.__c665 = { samples: [], p0: performance.now() };
    const loop = () => {
      const x = window.__c665;
      if (!x || performance.now() - x.p0 > 2500) return;
      if (pl) x.samples.push({ ms: Math.round(performance.now() - x.p0), playing: pl.playing, rate: Math.round((pl.playbackRate ?? 1) * 1000) / 1000 });
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    c.applyInput(s, { type: 'use', cell: 0, uid: b.uid });
    return { motion: m, natural: s.params.motion.blockBy[`${fam}:1`] ?? null, hasPlayer: !!pl };
  }, fam);
  const m = info.motion;
  const files = [];
  if (m) {
    const post = m.total - m.hit;
    for (const f of [0.25, 0.5, 0.75]) {
      const at = (m.hit + post * f) * 1000;
      const now = await page.evaluate(() => performance.now() - window.__c665.p0);
      await wait(Math.max(0, at - now));
      const file = path.join(TMP, `${tag}-${f}.png`);
      await page.screenshot({ path: file, clip: { x: 150, y: 40, width: 560, height: 230 } });
      files.push(file);
    }
  }
  await wait(1500);
  const samples = await page.evaluate(() => window.__c665.samples);
  const total = (m?.total ?? 0) * 1000;
  const during = samples.filter((x) => x.ms < total - 40);
  const afterHit = during.filter((x) => x.ms > (m?.hit ?? 0) * 1000 + 20);
  C[tag] = {
    ...info,
    bodyActions: [...new Set(during.map((x) => x.playing))],
    idleBeforeEnd: during.filter((x) => x.ms > 40 && x.playing === 'idle').length,
    afterHitRates: [...new Set(afterHit.map((x) => x.rate))],
    zeroRateFrames: afterHit.filter((x) => x.rate === 0).length,
  };
  return files;
}

const strip = (files, out) => execFileSync('python3', ['-I', '-c', 'import sys\nfrom PIL import Image\nims=[Image.open(p) for p in sys.argv[2:]]\nw=sum(i.width for i in ims)+8*(len(ims)-1)\nout=Image.new("RGB",(w,max(i.height for i in ims)),(20,18,16))\nx=0\nfor i in ims:\n    out.paste(i,(x,0)); x+=i.width+8\nout.save(sys.argv[1])', out, ...files]);

(async () => {
  fs.mkdirSync(TMP, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const C = proof.checks;
  const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  const run = async (tag, fn) => {
    const page = await browser.newPage(PC);
    page.on('pageerror', (e) => proof.errors.push(`${tag}: ${e.message.slice(0, 200)}`));
    try { await fn(page); } catch (e) { proof.errors.push(`${tag}: ${String(e && e.stack || e).slice(0, 400)}`); }
    await page.close();
  };
  try {
    await run('hollow', async (page) => {
      await seed(page, srv.url, { faction: 'hollow', test: true, form: 't3:fire' });
      await enterTestBattle(page);
      const f = await recovery(page, 'family-a', 'hollow-jo', C);
      if (f.length) { strip(f, path.join(OUT, '01-hollow-jo-recovery-25-50-75.png')); proof.shots.push('01-hollow-jo-recovery-25-50-75.png'); }
      // 체인 판: 블록 하나 → 같은 블록 새로 생김(등장 연출 중엔 판 없음 → 끝나면 판)
      await setTray(page, ['a']);
      await wait(600);
      await page.evaluate(async () => {
        const c = await import('/src/engine/combat/combat.ts');
        const s = window.__bhaCombat;
        s.tray.push({ uid: s.nextUid++, kind: 'skill', traitId: c.BASIC_SKILL_ID, family: 'family-a' });
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      });
      const during = await page.evaluate(() => ({ chains: document.querySelectorAll('.bha-v2chain').length, popin: document.querySelectorAll('.bha-block.is-popin').length }));
      await shot(page, '03-chain-during-popin');
      await wait(500);
      const after = await page.evaluate(() => ({ chains: document.querySelectorAll('.bha-v2chain').length, popin: document.querySelectorAll('.bha-block.is-popin').length }));
      await shot(page, '04-chain-after-popin');
      C.chainPlate = { during, after };
      await setTray(page, ['a', 'b', 'c', 't-fire-a', 't-water-b', 'void', 'combo-t2', 'a']);
      await wait(700);
      C.hollowText = await trayInfo(page);
      await shot(page, '05-hollow-text-blocks');
    });
    await run('shinigami', async (page) => {
      await seed(page, srv.url, { faction: 'shinigami', test: true, form: 't3:water' });
      await enterTestBattle(page);
      const f = await recovery(page, 'family-b', 'shinigami-gwon', C);
      if (f.length) { strip(f, path.join(OUT, '02-shinigami-gwon-recovery-25-50-75.png')); proof.shots.push('02-shinigami-gwon-recovery-25-50-75.png'); }
      await setTray(page, ['a', 'b', 'c', 't-fire-a', 'a', 'void', 'combo-t3', 'c']);
      await wait(700);
      C.shinigamiText = await trayInfo(page);
      await shot(page, '06-shinigami-text-blocks');
    });
  } finally {
    fs.rmSync(TMP, { recursive: true, force: true });
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
  }
})();
