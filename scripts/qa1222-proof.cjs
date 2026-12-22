// 3차 검수(docs/qa/qa-1222.md) 수정 확인: 번호별로 저장을 만들어 넣고 화면에서 눌러 본다 (1배, 가로 844×390 · 세로 390×844)
// 실행: node scripts/qa1222-proof.cjs [번호 …] → 캡처·결과 = docs/captures/qa-1222-fix/ (OUT 으로 바꿈). 번호가 없으면 전부
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.env.OUT || path.join(__dirname, '../docs/captures/qa-1222-fix'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** seed(s, M, now) = 브라우저 안에서 세이브를 고치는 함수 (M = game·slots·unlocks·tutorial·balance·transcend 모듈). 돌려준 값이 있으면 그것을 저장 */
async function enter(browser, url, { fid = 'hollow', tall = false, seed, resume = true, settle = 2500 } = {}) {
  const ctx = await browser.newContext({ deviceScaleFactor: 1, viewport: tall ? { width: 390, height: 844 } : { width: 844, height: 390 } });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message.slice(0, 200)));
  await page.goto(url);
  await page.evaluate(async ([fid, seed]) => {
    const [game, slots, unlocks, cloud, tutorial, balance, transcend] = await Promise.all(['/src/game.ts', '/src/saveSlots.ts', '/src/engine/unlocks.ts', '/src/cloudSave.ts', '/src/engine/tutorial.ts', '/src/config/balance.ts', '/src/engine/transcend.ts'].map((x) => import(x)));
    const now = Date.now();
    let s = game.newSaveData(fid, now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of unlocks.FEATURE_IDS) s.shared.unlocks[id] ??= now;
    for (const g of tutorial.GUIDE_IDS) s.help.guides[g] = 'done';
    game.grantStarterTiles(s);
    s.shared.tradeCoins = 200000; s.shared.jade = 500;
    localStorage.clear();
    localStorage.setItem(cloud.CLOUD_GATE_KEY, JSON.stringify({ at: now }));
    if (seed) s = (await (0, eval)(`(${seed})`)(s, { game, slots, unlocks, tutorial, balance, transcend }, now)) ?? s;
    slots.writeSlotSave(localStorage, s, 1); slots.touchSlot(localStorage, 1, now);
  }, [fid, seed ? seed.toString() : null]);
  await page.goto(url);
  if (resume) {
    await page.getByRole('button', { name: '이어하기' }).click({ timeout: 15000 });
    await wait(settle);
  }
  return page;
}
const saved = (page) => page.evaluate(async () => { const g = await import('/src/game.ts'); const sl = await import('/src/saveSlots.ts'); return g.loadSave(localStorage, sl.slotKey(1)); });
const txt = (page, sel) => page.locator(sel).allInnerTexts();

const cases = {
  1: async ({ open, shot, fact }) => {
    for (const [fid, tall] of [['hollow', false], ['shinigami', true]]) {
      const page = await open({ fid, tall, seed: (s, M, now) => { M.game.meetWanderer(s, { seed: 1, runId: 1 }, { lap: 1, cell: 3, at: now - 15 * 60_000 + 6000 }); s.help.guides['wanderer-intro'] = 'pending'; } });
      await wait(6500); // 떠날 시각(6초 뒤)을 넘긴다
      fact(`${fid} 안내`, await txt(page, '.bha-tut__step'));
      fact(`${fid} 건너뛰기`, await page.locator('.bha-tut__actions button', { hasText: '건너뛰기' }).count());
      await shot(page, `${fid}-guide`);
      await page.locator('.bha-prop--outside').first().click({ timeout: 4000 }); await wait(1200);
      await page.locator('.bha-worldmap [data-place="market"]').first().click({ timeout: 4000 }); await wait(2200);
      await shot(page, `${fid}-market`);
      await page.locator('[data-spot="wanderer"]').first().click({ timeout: 4000 }); await wait(1800);
      fact(`${fid} 우라하라 창`, await txt(page, '.bha-tut__step'));
      await page.locator('.bha-tut__actions button', { hasText: '알겠어요' }).click({ timeout: 4000 }); await wait(700);
      fact(`${fid} 끝난 뒤 카드`, await page.locator('.bha-tut__step').count());
    }
  },
  2: async ({ open, shot, fact }) => {
    const page = await open({ settle: 1800, seed: (s, M, now) => {
      const { game: g } = M;
      const o = { ...g.newTrack('shinigami', now, 1), parkedAt: now };
      s.otherTracks = [o];
      s.hogyoku.tabOpen = true; s.hogyoku.appearedAt = now; s.hogyoku.resonance = true; s.hogyoku.resonatedAt = now;
      for (const k of Object.keys(s.hogyoku.tracks)) s.hogyoku.tracks[k] = M.balance.BALANCE.provisional.hogyoku.trackMax;
      for (const t of [s, o]) {
        t.evolution.tierIndex = 3; t.evolution.formId = 't4:normal:physical'; t.evolution.formHistory = ['t4:normal:physical']; t.evolution.ev.atk = 120;
        t.rank.ladder = ['player', ...t.rank.ladder.filter((x) => x !== 'player')]; t.rank.history.everRanked = true;
        g.syncTrackFormMain(t);
      }
      const r = g.performFusion(s, now);
      if (!r.ok) throw new Error(`합체 실패 ${r.missing}`);
      g.switchTrack(s, 'hollow', now);
      s.otherTracks = s.otherTracks.filter((t) => !t.transcendentId); // 옛 버그로 사라진 꼴
    } });
    await shot(page, 'restored-toast');
    fact('트랙', (await saved(page)).otherTracks.map((t) => [t.transcendentId ?? t.factionId, t.evolution.tierIndex, t.evolution.formId]));
    await page.getByRole('button', { name: '더보기' }).first().click({ timeout: 4000 }); await wait(500);
    await page.locator('button', { hasText: '캐릭터 변경' }).first().click({ timeout: 4000 }); await wait(900);
    await shot(page, 'characters');
  },
};
module.exports = { cases, enter, saved, txt, wait };

if (require.main === module) (async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const want = process.argv.slice(2);
  const file = path.join(OUT, 'result.json');
  const all = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  const queue = Object.entries(cases).filter(([k]) => want.length === 0 || want.includes(k));
  const worker = async () => {
    for (let c = queue.shift(); c; c = queue.shift()) {
      const [k, fn] = c;
      const r = (all[k] = {}); const pages = [];
      try {
        await fn({
          open: async (o) => { const p = await enter(browser, srv.url, o); pages.push(p); return p; },
          shot: (p, n) => p.screenshot({ path: path.join(OUT, `${k}-${n}.png`) }),
          fact: (n, v) => { r[n] = v; },
        });
      } catch (e) {
        r.failed = String(e.message).slice(0, 400);
        await pages.at(-1)?.screenshot({ path: path.join(OUT, `${k}-failed.png`) }).catch(() => {});
      }
      const errs = pages.flatMap((p) => p.errors);
      if (errs.length) r.errors = errs;
      for (const p of pages) await p.context().close();
      console.log(k, JSON.stringify(r));
    }
  };
  try { await Promise.all([worker(), worker(), worker()]); } finally { fs.writeFileSync(file, `${JSON.stringify(all, null, 1)}\n`); await browser.close(); srv.stop(); }
})();
