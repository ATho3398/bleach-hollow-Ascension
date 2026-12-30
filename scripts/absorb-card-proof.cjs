// 흡수 후보 카드 실측 (GDD 8-3, C.999): 844×390 호로·사신 × 진화체 × 후보 1~5장 — [고르기]가 카드 안에 온전히·같은 높이인지, 줄 겹침·수치 줄 꺾임. 실행: OUT=c<번호> node scripts/absorb-card-proof.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(__dirname, '../docs/captures', process.env.OUT || 'c999');
fs.mkdirSync(OUT, { recursive: true });
const SETS = [
  { form: 't4:earth:mixed', c: ['boss-sand-maw'] }, { form: 't4:earth:physical', c: ['t-earth-a', 'boss-sand-maw'] },
  { form: 't4:fire:physical', c: ['t-fire-a', 't-fire-b', 't-fire-c'] }, { form: 't4:earth:physical', c: ['boss-sand-maw', 't-earth-a', 't-earth-b'] },
  { form: 'h4:void', c: ['t-kyo', 'boss-forest-lord', 't-blood'] }, { form: 't4:blood:physical', c: ['t-blood', 't-poison', 't-normal-b'] },
  { form: 't4:thunder:mixed', c: ['boss-forest-lord', 't-thunder-a', 't-thunder-b', 't-thunder-c'] }, { form: 't4:earth:physical', c: ['boss-sand-maw', 't-earth-a', 't-earth-b', 't-earth-c'], shot: 1 },
  { form: 't4:fire:mixed', c: ['boss-canyon-king', 't-fire-a', 't-fire-b', 't-fire-c', 't-earth-a'] }, { form: null, c: ['boss-canyon-king', 'boss-forest-lord', 'boss-sand-maw'], shot: 2 },
];
(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  let bad = 0;
  await Promise.all(['hollow', 'shinigami'].map(async (fid) => {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
    page.on('pageerror', (e) => { bad++; console.log(fid, e.message); });
    await page.goto(srv.url); await page.getByRole('button', { name: '새로 시작' }).waitFor({ timeout: 20000 }); await page.waitForTimeout(500); // 타이틀이 늦게 떠서 흡수 화면을 덮지 않게
    for (const enh of [0, 98, 100]) for (const [i, set] of SETS.entries()) {
      await page.evaluate(async ({ fid, set, enh }) => {
        const [x, g, ab, en, rng, F, V] = await Promise.all(['/src/engine/expedition/index.ts', '/src/game.ts', '/src/engine/absorb/index.ts', '/src/data/enemies/index.ts', '/src/engine/rng.ts', '/src/data/factions/index.ts', '/src/ui/absorbView.ts'].map((p) => import(p)));
        const s = g.newSaveData(fid, Date.now());
        s.evolution.tierIndex = set.form ? 3 : 0; s.evolution.formId = set.form;
        for (const e of ['normal', 'water', 'fire', 'earth', 'thunder', 'blood', 'poison', 'kyo']) s.build.enhance[e] = enh;
        s.build.owned.push(set.c[0]);
        const exp = x.createExpedition({ factionId: fid, seed: 5, hunger: 80, condition: 90, risk: 20, deck: [], build: s.build, evolution: s.evolution });
        const foe = en.ENEMIES.find((e) => e.class !== 'elite' && !e.id.startsWith('test'));
        exp.absorbOffer = ab.buildOffer(rng.createRng(3), foe, exp.build, { status: 'won', finisher: null, chain3Count: 0, weakChain3Count: 0 });
        exp.absorbOffer.candidates = set.c; exp.phase = 'absorb';
        (await import('/src/ui/bha/theme.ts')).applyTheme(F.getFaction(fid));
        const lcd = document.querySelector('.bha-lcd') ?? document.body;
        V.absorbView(lcd.querySelector('.bha-lcd__view') ?? lcd, F.getFaction(fid), exp, () => {});
      }, { fid, set, enh });
      await page.locator('[data-absorb-go]').first().click({ timeout: 5000 });
      await page.locator('.bha-cand--card').first().waitFor({ timeout: 5000 });
      await page.waitForTimeout(200); // 글자 크기 맞춤(다음 프레임) 뒤
      const r = await page.evaluate(() => {
        const out = [], cards = [...document.querySelectorAll('.bha-cand--card')], tops = [];
        const list = document.querySelector('.bha-absorb__cands--cards');
        for (const c of cards) {
          const R = c.getBoundingClientRect(), p = c.querySelector('.bha-cand__pick').getBoundingClientRect(), n = c.querySelector('.bha-cand__name').textContent;
          tops.push(p.top - R.top);
          const more = [...document.querySelectorAll('.bha-more')].filter((e) => e.getClientRects().length).map((e) => e.getBoundingClientRect()).find((b) => b.top < p.bottom - 1 && b.bottom > p.top + 1 && b.left < p.right && b.right > p.left && R.top < b.top);
          if (more) out.push(`${n}: 화살표가 고르기 가림`);
          if (p.bottom > R.bottom - 1) out.push(`${n}: 고르기 잘림 ${(p.bottom - R.bottom).toFixed(1)}`);
          const kids = [...c.querySelectorAll('.bha-cand__name, .bha-cand__tags, .bha-cand__descline, .bha-cand__numline, .bha-cand__enh, .bha-cand__pick')].map((e) => { const g = document.createRange(); g.selectNodeContents(e); return [e.className.split(' ')[0], g.getBoundingClientRect()]; });
          kids.forEach(([k, b], i) => { if (i && b.top < kids[i - 1][1].bottom - 1) out.push(`${n}: ${k} 겹침 ${(kids[i - 1][1].bottom - b.top).toFixed(1)}`); if (b.left < R.left + 1 || b.right > R.right - 1) out.push(`${n}: ${k} 옆으로 넘침 ${b.width.toFixed(0)}/${R.width.toFixed(0)}`); });
          for (const e of c.querySelectorAll('.bha-cand__numline')) if (e.getBoundingClientRect().height > 20) out.push(`${n}: 수치 두 줄`);
        }
        if (Math.max(...tops) - Math.min(...tops) > 1) out.push(`고르기 높이 다름 ${tops}`);
        return { n: cards.length, w: Math.round(cards[0]?.getBoundingClientRect().width ?? 0), h: Math.round(cards[0]?.getBoundingClientRect().height ?? 0), dense: cards.some((c) => c.classList.contains('is-dense')), out };
      });
      if (r.out.length || r.n !== set.c.length) { bad++; console.log(fid, enh, set.form, JSON.stringify(r)); } else if (enh === 98) console.log(fid, set.form, r.n, `${r.w}x${r.h}`, r.dense ? '작게' : '');
      if (process.env.ALL ? enh === 98 : set.shot && enh === 98 && (set.shot === 1) === (fid === 'hollow')) await page.screenshot({ path: path.join(process.env.ALL || OUT, `absorb-cards-${fid}-${set.c.length}${process.env.ALL ? '-' + i : ''}.png`) });
    }
  }));
  console.log('문제', bad);
  await browser.close(); srv.stop();
})();
