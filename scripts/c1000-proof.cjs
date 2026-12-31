// C.1000 진화체 고유 블록 이름 실측 (GDD 7-6·8-7): 진짜 전투에서 고유 블록 1·2·3체인을 눌러 크게 뜨는 이름·기록 줄·낭독 이름을 읽는다. 844×390
// 실행: node scripts/c1000-proof.cjs (SHOT = 저장 폴더 · BODIES = 다른 몸 JSON). 끝에 그 종족 고유 블록 이름 27개 × 1·2·3체인이 장면 폭 안인지 잰다 (C.1001)
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(process.env.SHOT || path.join(__dirname, '../docs/captures/c1000'));
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const BODIES = process.env.BODIES ? JSON.parse(process.env.BODIES) : [
  { fid: 'hollow', form: 't4:thunder:physical', id: 't-thunder-a', family: 'family-a', element: 'thunder', other: ['t-fire-b', 'family-b', 'fire'], shots: [1, 3] },
  { fid: 'shinigami', form: 't4:fire:mixed', id: 't-fire-a', family: 'family-a', element: 'fire', other: ['t-water-c', 'family-c', 'water'], shots: [2, 3] },
];
(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  await Promise.all(BODIES.map(async (B) => {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
    try {
      await page.goto(`${srv.url}?test=1`);
      await page.evaluate(async (B) => {
        localStorage.clear();
        const [g, tut, tm, slots, ab, kit] = await Promise.all([import('/src/game.ts'), import('/src/engine/tutorial.ts'), import('/src/engine/testMode.ts'), import('/src/saveSlots.ts'), import('/src/engine/absorb/index.ts'), import('/src/game/kit.ts')]);
        const store = tm.testStorage(localStorage), now = Date.now(), s = g.newSaveData(B.fid, now);
        s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
        for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
        s.nest.hunger = 30; s.nest.condition = 90; tm.fillAllUnlocked(s); tm.setForm(s, B.form);
        s.build = ab.newBuild(); kit.syncTrackFormMain(s); ab.gainTrait(s.build, B.other[0]);
        slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
      }, B);
      await page.goto(`${srv.url}?test=1`); await wait(1500);
      await page.getByRole('button', { name: '이어하기' }).click({ timeout: 15000 }); await wait(2500);
      for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
      await page.getByRole('button', { name: /더보기/ }).first().click({ timeout: 3000 }); await wait(400);
      await page.getByRole('button', { name: '테스트', exact: true }).first().click({ timeout: 3000 }); await wait(700);
      await page.locator('.bha-test-page .bha-viewtitle, .bha-test-page [aria-haspopup]').first().click({ timeout: 2000 }).catch(() => {}); await wait(300);
      await page.getByRole('option', { name: '바로 전투' }).first().click({ timeout: 3000 }); await wait(600);
      await page.getByRole('button', { name: '전투 들어가기' }).first().click({ timeout: 3000 }); await wait(800);
      const ok = page.getByRole('button', { name: '확인', exact: true }).filter({ visible: true }); if (await ok.count()) await ok.last().click({ timeout: 3000 });
      await page.waitForFunction(() => !!window.__bhaCombat && window.__bhaCombat.tick > 12, null, { timeout: 15000 });
      await page.evaluate(() => { const s = window.__bhaCombat; s.enemy.maxHp *= 200; s.enemy.hp = s.enemy.maxHp; s.player.maxHp *= 9; s.player.hp = s.player.maxHp; s.params.timeLimitSeconds = 1e6; });
      for (const [id, family, element, chain] of [[B.id, B.family, B.element, 1], [B.id, B.family, B.element, 2], [B.id, B.family, B.element, 3], [...B.other, 1], [...B.other, 3]]) {
        const uid = await page.evaluate(({ id, family, element, chain }) => {
          const s = window.__bhaCombat; s.player.attackTimer = 1e9; s.spawnTimer = 1e9; s.enemy.attackTimer = 1e9; s.enemy.actionTimer = 1e9;
          s.tray = Array.from({ length: chain }, () => ({ uid: s.nextUid++, kind: 'skill', traitId: id, family, element }));
          return s.tray[0].uid;
        }, { id, family, element, chain });
        await wait(400);
        const label = await page.locator(`.bha-block[data-uid="${uid}"]`).getAttribute('aria-label');
        await page.locator(`.bha-block[data-uid="${uid}"]`).click();
        const big = await page.waitForSelector('.bha-afx-name[data-side="player"]', { state: 'attached', timeout: 3000 }).then(async (n) => ({ text: await n.textContent(), box: await n.boundingBox() }), () => null);
        await wait(180);
        if (id === B.id && B.shots.includes(chain)) await page.screenshot({ path: path.join(OUT, `${B.fid}-chain${chain}.png`) });
        if (id === B.id && chain === 3) console.log(B.fid, '장면 밖으로 나간 이름:', JSON.stringify(await page.evaluate(async (fid) => {
          const [fb, ev] = await Promise.all([import('/src/engine/evolution/formBlock.ts'), import('/src/data/evolution/index.ts')]);
          const n = document.querySelector('.bha-afx-name[data-side="player"]'); if (!n) return '잴 글자 없음';
          const scene = (n.closest('.bha-battle') ?? document.querySelector('.bha-lcd')).getBoundingClientRect(), was = n.textContent, out = []; let max = 0, count = 0;
          n.style.animation = 'none'; n.style.opacity = '1';
          for (const f of ev.FORM_TABLE.filter((x) => x.tier === 4 && !x.retired)) for (const c of [1, 2, 3]) {
            n.textContent = fb.blockDisplayName(fid, fb.formMainTraitId(f.id, fid), f.id) + (c > 1 ? ` · ${c}체인` : ''); count++;
            const r = n.getBoundingClientRect(); max = Math.max(max, r.width); if (r.left < scene.left || r.right > scene.right) out.push(`${n.textContent} ${Math.round(r.width)}`);
          }
          n.textContent = was; return { count, max: Math.round(max), scene: Math.round(scene.width), out };
        }, B.fid)));
        await wait(1300);
        const log = await page.evaluate(() => [...document.querySelectorAll('[class*=logline], .bha-log *')].map((n) => n.textContent.trim()).filter((t) => /피해/.test(t)).slice(-6));
        console.log(B.fid, id, `${chain}체인 | 낭독: ${label} | 크게: ${big?.text} (${Math.round(big?.box?.width ?? 0)}px) | 기록: ${[...new Set(log)].join(' / ')}`);
      }
    } catch (e) { errors.push(String(e.stack || e).slice(0, 400)); }
    if (errors.length) console.log(B.fid, errors);
  }));
  await browser.close();
  srv.stop();
})();
