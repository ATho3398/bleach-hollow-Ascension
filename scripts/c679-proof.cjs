// C.679 proof (GDD 8-1·11-4·12-3 v6.406 — 환생 노력치 상한 · 붕옥 데미지): 1배 PC 844×390.
// 01 붕옥 창(트랙 효과 줄·지금 얻는 효과) · 02 상태 화면(노력치 n / 4220 · 붕옥 데미지 줄) · 03 전투(평타 숫자 = 붕옥 몫 포함 한 숫자)
// 실행: node scripts/c679-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c679'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const DONE = ['first-run', 'first-run-room', 'birth', 'recover', 'home-intro', 'recover-cure', 'tile-intro', 'tile-plan', 'tile-draw', 'unlock-gear', 'unlock-battle-item', 'unlock-instinct', 'unlock-rank', 'unlock-accessory', 'unlock-pet', 'unlock-sortie', 'hogyoku-appear', 'hogyoku-resonance'];
const BODY = `
  const clear = (fid) => { const p = (s.story[fid] ??= g.newStoryProgress()); for (const c of st.STORY_CHAPTERS) { const ct = st.chapterContent(fid, c.id); for (const e of ct.episodes) p.cleared[st.episodeKey(c.id, e.id)] = { firstAt: 1, clears: 1 }; if (!p.chapters.includes(c.id)) p.chapters.push(c.id); } };
  s.evolution.tierIndex = 3; s.evolution.formHistory = ['t2:base', 't3:fire', 't4:fire:physical']; s.evolution.formId = 't4:fire:physical';
  for (const id of ['tiles','gear','battleItem','instinct','rankBattle']) s.shared.unlocks[id] = 0;
  clear('hollow'); g.checkTrackOpen(s, 1000);
  clear('shinigami'); g.checkTrackOpen(s, 1100);
  s.rebirth.count = 3;
  for (const t of ['soul', 'shard', 'essence']) s.hogyoku.tracks[t] = t === 'essence' ? 20 : t === 'shard' ? 30 : 33;
  for (const id of done) s.help.guides[id] = 'done';
  s.hogyoku.tabNotice = false; s.trackNotice = null;
`;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], facts: {} };
  const F = proof.facts;
  const page = await browser.newPage(PC);
  page.on('pageerror', (e) => proof.errors.push(e.message.slice(0, 200)));
  const shot = async (name) => { await page.waitForTimeout(400); await page.mouse.move(842, 388); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  const txt = (q) => page.evaluate((q) => document.querySelector(q)?.textContent.replace(/\s+/g, ' ').trim().slice(0, 300) ?? null, q);
  const boot = async () => {
    await page.goto(`${srv.url}?test=1`); await page.waitForTimeout(600);
    await page.evaluate(async ([b, done]) => {
      localStorage.clear();
      const g = await import('/src/game.ts');
      const st = await import('/src/data/story/index.ts');
      const tm = await import('/src/engine/testMode.ts');
      const slots = await import('/src/saveSlots.ts');
      const store = tm.testStorage(localStorage);
      const now = Date.now();
      const s = tm.newTestSave('hollow', now);
      s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true; s.lastSeenAt = now;
      await new Function('s', 'g', 'st', 'done', b)(s, g, st, done);
      slots.writeSlotSave(store, s, 1);
      slots.touchSlot(store, 1, now);
    }, [BODY, DONE]);
    await page.goto(`${srv.url}?test=1`); await page.waitForTimeout(1200);
    await page.getByRole('button', { name: /이어하기/ }).first().click({ timeout: 5000 }); await page.waitForTimeout(1800);
    for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
  };
  const step = async (label, fn) => { try { await fn(); } catch (e) { proof.errors.push(`${label}: ${String(e.message).split('\n')[0]}`); } };
  try {
    await boot();
    await step('hogyoku', async () => {
      await page.locator('.bha-prop--hogyoku').first().click({ timeout: 5000 }); await page.waitForTimeout(900);
      F.hgTotal = await txt('.bha-hgorb__total');
      F.hgItem = await txt('.bha-hgitem__now');
      await shot('01-hogyoku');
    });
    await step('status', async () => {
      await boot();
      await page.getByRole('button', { name: '상태' }).first().click({ timeout: 4000 }); await page.waitForTimeout(900);
      await page.mouse.move(842, 388); await page.waitForTimeout(300);
      await page.evaluate(() => { const b = document.querySelector('[data-ev-cap]'); const sc = b?.closest('.bha-care__scroll') ?? document.querySelector('.bha-care__scroll'); if (b && sc) sc.scrollTop = Math.max(0, b.offsetTop - 40); });
      F.evLine = await page.evaluate(() => document.querySelector('[data-ev-cap]')?.textContent.replace(/\s+/g, ' ').trim() ?? null);
      F.hgRows = await page.evaluate(() => [...document.querySelectorAll('[data-hit$=":hogyoku"]')].map((r) => r.textContent.replace(/\s+/g, ' ').trim()));
      await shot('02-status');
    });
    await step('battle', async () => {
      await boot();
      await page.getByRole('button', { name: /더보기/ }).first().click({ timeout: 3000 }); await page.waitForTimeout(400);
      await page.getByRole('button', { name: '테스트', exact: true }).first().click({ timeout: 3000 }); await page.waitForTimeout(700);
      await page.locator('.bha-test-page .bha-viewtitle, .bha-test-page [aria-haspopup]').first().click({ timeout: 2000 }).catch(() => {});
      await page.waitForTimeout(300);
      await page.getByRole('option', { name: '바로 전투' }).or(page.getByRole('menuitemradio', { name: '바로 전투' })).or(page.getByRole('button', { name: '바로 전투' })).first().click({ timeout: 3000 });
      await page.waitForTimeout(600);
      await page.getByRole('button', { name: '전투 들어가기' }).first().click({ timeout: 3000 });
      await page.waitForTimeout(800);
      const ok = page.getByRole('button', { name: '확인', exact: true }).filter({ visible: true });
      if (await ok.count()) await ok.last().click({ timeout: 3000 });
      await page.waitForFunction(() => !!window.__bhaCombat && window.__bhaCombat.tick > 5, null, { timeout: 15000 });
      F.hogyokuDamage = await page.evaluate(() => window.__bhaCombat.params.hogyokuDamage ?? null);
      await page.evaluate(() => { const s = window.__bhaCombat; s.enemy.maxHp *= 50; s.enemy.hp = s.enemy.maxHp; s.player.maxHp *= 3; s.player.hp = s.player.maxHp; s.spawnTimer = 1e9; s.enemy.attackTimer = 1e9; s.enemy.actionTimer = 1e9; s.params.timeLimitSeconds = 1e6; s.petTimer = 1e9; s.params.critChance = 0; s.params.critChanceMax = 0; });
      // 같은 평타를 붕옥 있음·없음으로 재 본다 (피해 차 = 붕옥 몫)
      const hit = async (hg) => {
        await page.evaluate((hg) => { const s = window.__bhaCombat; s.params.hogyokuDamage = hg; s.__hp0 = s.enemy.hp; s.player.attackTimer = 1; }, hg);
        await page.waitForFunction(() => window.__bhaCombat.enemy.hp < window.__bhaCombat.__hp0, null, { timeout: 10000 });
        await page.waitForTimeout(160);
        return page.evaluate(() => { const s = window.__bhaCombat; s.player.attackTimer = 1e9; return Math.round(s.__hp0 - s.enemy.hp); });
      };
      F.hitWithout = await hit(0);
      await page.waitForTimeout(1200);
      F.hitWith = await hit(F.hogyokuDamage);
      F.floats = await page.evaluate(() => [...document.querySelectorAll('.bha-battle__floats > *:not([hidden])')].map((n) => n.textContent));
      await page.getByRole('button', { name: '로그' }).first().click({ timeout: 3000 }); await page.waitForTimeout(500);
      F.log = await page.evaluate(() => [...document.querySelectorAll('.bha-battlelog li, [class*="log"] li')].slice(-4).map((n) => n.textContent.replace(/\s+/g, ' ').trim()));
      await shot('03-battle-log');
    });
  } catch (e) { proof.errors.push(String(e && e.stack || e)); } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop();
  }
})();
