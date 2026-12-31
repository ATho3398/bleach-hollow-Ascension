// C.1002 크게 뜨는 블록 이름 실측 (GDD 7-7): 844×390 진짜 전투 두 종족 — 보스 블록 3종 1·3체인, 허무형 오리지널 블록(낙화무흔·실렌시오), 가장 긴 이름 3체인을 눌러
// 뜨는 글자·기록 줄을 읽고, 이름 글자 상자가 두 몸의 '칠해진' 자리(투명 여백 제외)와 겹치는지 잰다. 실행: node scripts/c1002-proof.cjs (SHOT = 저장 폴더)
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(process.env.SHOT || path.join(__dirname, '../docs/captures/c1002'));
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const BOSS = [['boss-sand-maw', 'earth'], ['boss-canyon-king', 'fire'], ['boss-forest-lord', 'thunder']];
let bad = 0;

async function enter(browser, url, fid, form) {
  const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
  page.on('pageerror', (e) => { bad++; console.log(fid, form, e.message.slice(0, 200)); });
  await page.goto(`${url}?test=1`);
  await page.evaluate(async ({ fid, form }) => {
    localStorage.clear();
    const [g, tut, tm, slots, ab, kit] = await Promise.all(['/src/game.ts', '/src/engine/tutorial.ts', '/src/engine/testMode.ts', '/src/saveSlots.ts', '/src/engine/absorb/index.ts', '/src/game/kit.ts'].map((x) => import(x)));
    const store = tm.testStorage(localStorage), now = Date.now(), s = g.newSaveData(fid, now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.nest.hunger = 30; s.nest.condition = 90; tm.fillAllUnlocked(s); tm.setForm(s, form);
    s.build = ab.newBuild(); kit.syncTrackFormMain(s); for (const id of ['boss-sand-maw', 'boss-canyon-king', 'boss-forest-lord']) ab.gainTrait(s.build, id);
    s.build.slots = [s.build.slots[0], 'boss-sand-maw', 'boss-canyon-king', 'boss-forest-lord'];
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, { fid, form });
  await page.goto(`${url}?test=1`); await wait(1500);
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
  return page;
}

/** 가만히 선 두 몸의 칠해진 자리 (캔버스·그림의 투명 여백 제외, 화면 px) */
const bodies = (page) => page.evaluate(async () => {
  const one = async (sel) => {
    let box = null;
    for (const n of document.querySelectorAll(`${sel} canvas, ${sel} img`)) {
      const r = n.getBoundingClientRect(), w = n.naturalWidth ?? n.width, h = n.naturalHeight ?? n.height; if (!r.width || !w || getComputedStyle(n).visibility === 'hidden') continue;
      const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(n, 0, 0); const d = g.getImageData(0, 0, w, h).data;
      let a = w, b = -1, t = h, e = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 40) { a = Math.min(a, x); b = Math.max(b, x); t = Math.min(t, y); e = Math.max(e, y); }
      if (b < 0) continue;
      const flip = new DOMMatrix(getComputedStyle(n).transform).a < 0; if (flip) [a, b] = [w - 1 - b, w - 1 - a];
      const q = { left: r.left + (a / w) * r.width, right: r.left + ((b + 1) / w) * r.width, top: r.top + (t / h) * r.height, bottom: r.top + ((e + 1) / h) * r.height };
      box = box ? { left: Math.min(box.left, q.left), right: Math.max(box.right, q.right), top: Math.min(box.top, q.top), bottom: Math.max(box.bottom, q.bottom) } : q;
    }
    const el = document.querySelector(sel)?.getBoundingClientRect();
    return { ...(box ?? {}), elLeft: el?.left, elRight: el?.right, elTop: el?.top, elBottom: el?.bottom };
  };
  return { foe: await one('.bha-foe__body'), me: await one('.bha-hero__body') };
});

/** 블록을 깔고 눌러 이름을 읽는다 */
async function use(page, tag, B, block, chain, shot, hpPct) {
  const uid = await page.evaluate(({ block, chain, hpPct }) => {
    const s = window.__bhaCombat; s.player.attackTimer = 1e9; s.spawnTimer = 1e9; s.enemy.attackTimer = 1e9; s.enemy.actionTimer = 1e9;
    if (hpPct) { s.evo.stacks.hollow = { ...(s.evo.stacks.hollow ?? {}), n: 60 }; s.enemy.hp = s.enemy.maxHp * hpPct; }
    s.tray = Array.from({ length: chain }, () => ({ uid: s.nextUid++, kind: 'skill', ...block }));
    return s.tray[0].uid;
  }, { block, chain, hpPct });
  await wait(400);
  await page.locator(`.bha-block[data-uid="${uid}"]`).click();
  // 뜬 뒤 0.2초(제자리에 선 때)에 페이지 안에서 바로 잰다 — 느린 기계에서 재기 전에 사라지지 않게
  const m = await page.waitForFunction(() => {
    const q = document.querySelector('.bha-afx-name[data-side="player"]'); if (!q || !((q.getAnimations()[0]?.currentTime ?? 0) > 200)) return null;
    const r = q.getBoundingClientRect(); return { html: q.innerHTML, fs: getComputedStyle(q).fontSize, left: r.left, right: r.right, top: r.top, bottom: r.bottom, floats: [...document.querySelectorAll('.bha-float')].filter((x) => !x.hidden && x.textContent).map((x) => x.textContent) };
  }, null, { timeout: 2500 }).then((h) => h.jsonValue(), () => null);
  if (!m) { bad++; console.log(tag, block.traitId, chain, '이름 없음'); return; }
  if (shot) await page.screenshot({ path: path.join(OUT, `${shot}.png`) });
  const hit = [['적', B.foe], ['나', B.me]].filter(([, b]) => m.left < b.right && m.right > b.left && m.top < b.bottom && m.bottom > b.top).map(([k, b]) => `${k} ${Math.round(Math.min(m.right, b.right) - Math.max(m.left, b.left))}px`);
  if (hit.length) bad++;
  await wait(1200);
  const log = await page.evaluate(() => [...new Set([...document.querySelectorAll('.bha-log > *')].map((x) => x.textContent.trim()))].slice(-3));
  console.log(`${tag} | ${m.html} (${m.fs}, ${Math.round(m.left)}~${Math.round(m.right)}) | 몸 덮음: ${hit.join('·') || '없음'} | 글자: ${m.floats.join(' ')} | 기록: ${log.join(' / ')}`);
}

/** 그 종족의 크게 뜨는 이름 전부(고유 27 · 보스 3 · 계열 기술 9) × 체인을 진짜 연출기(showName)로 놓고 몸 상자와 겹치는지 */
const all = (page, fid) => page.evaluate(async (fid) => {
  const [fb, ev, tr, F, sp] = await Promise.all(['/src/engine/evolution/formBlock.ts', '/src/data/evolution/index.ts', '/src/data/traits/index.ts', '/src/data/factions/index.ts', '/src/ui/attackFx.ts'].map((x) => import(x)));
  const layer = document.querySelector('.bha-afx-layer, .bha-battle [class*="fxlayer"]') ?? window.__layer; if (!layer) return '레이어 없음';
  const body = (s) => ({ root: document.querySelector(s), body: document.querySelector(s) });
  const me = body('.bha-hero__body'), foe = body('.bha-foe__body');
  const d = sp.attackFx({ player: { ...me, dir: -1 }, enemy: { ...foe, dir: 1 }, top: 3, mode: 'full', layer });
  const names = [...ev.FORM_TABLE.filter((x) => x.tier === 4 && !x.retired).map((f) => fb.blockDisplayName(fid, fb.formMainTraitId(f.id, fid), f.id)), ...tr.TRAITS.filter((t) => t.boss).map((t) => tr.traitName(t.id, fid))];
  const list = [...names.flatMap((name) => [1, 2, 3].map((c) => ({ name, sub: c > 1 ? `${c}체인` : undefined, stage: c }))), ...F.getFaction(fid).families.flatMap((f) => f.tiers.map((t, i) => ({ name: t.name, stage: i + 1 })))];
  const E = foe.body.getBoundingClientRect(), H = me.body.getBoundingClientRect(), out = [], fits = {};
  for (const n of list) {
    d.showName(n); const q = layer.querySelector('.bha-afx-name:last-of-type') ?? [...layer.querySelectorAll('.bha-afx-name')].at(-1);
    const k = `${q.dataset.fit ?? '그대로'}${q.classList.contains('is-stacked') ? '+아래줄' : ''}${q.classList.contains('is-wrapped') ? '+줄바꿈' : ''}`; (fits[k] ??= []).push(n.name + (n.sub ? n.sub[0] : ''));
    const L = q.offsetParent.getBoundingClientRect(), l = L.left + q.offsetLeft - q.offsetWidth / 2, r = l + q.offsetWidth;
    if (l < E.right - 5 || r > H.left + 5) out.push(`${n.name}${n.sub ?? ''} ${Math.round(l)}~${Math.round(r)}`);
    q.remove();
  }
  return { count: list.length, out, fits };
}, fid);

(async () => {
  const srv = await startServer(), browser = await chromium.launch();
  const jobs = [
    ...[['hollow', 'h4:fusion:water+earth'], ['shinigami', 't4:fire:mixed']].map(([fid, form]) => async () => {
        const page = await enter(browser, srv.url, fid, form), B = await bodies(page);
        console.log(fid, '몸', JSON.stringify(B));
        for (const [id, element] of BOSS) for (const c of [1, 3]) await use(page, fid, B, { traitId: id, family: 'family-a', element }, c, id === 'boss-sand-maw' && c === 3 && fid === 'shinigami' ? 'shinigami-boss3' : null);
        // 모든 이름: 가장 긴 고유 이름은 진짜로 눌러 띄우고, 나머지는 같은 배치 함수(nameFit)로 놓아 잰다
        const own = await page.evaluate(async () => { const f = window.__bhaCombat.params.formBlock; return { name: f.name, element: f.element, family: f.family }; });
        const tid = await page.evaluate(async ({ fid, form }) => (await import('/src/engine/evolution/formBlock.ts')).formMainTraitId(form, fid), { fid, form });
        for (const c of [1, 2, 3]) await use(page, fid, B, { traitId: tid, family: own.family, element: own.element }, c, fid === 'hollow' && c === 3 ? 'hollow-longest3' : null);
        const a = await all(page, fid); if (a.out?.length || typeof a === 'string') bad++; console.log(fid, '전수', JSON.stringify(a));
        await page.close();
    }),
    ...[['shinigami', 'nil', 'shinigami-nil'], ['hollow', 'silence', 'hollow-silence']].map(([fid, sp, name]) => async () => {
        const page = await enter(browser, srv.url, fid, 'h4:void'), B = await bodies(page);
        await use(page, `${fid} 허무형`, B, { traitId: `evo:${sp}`, family: null, element: null, solo: true }, 1, name, sp === 'nil' ? 0.2 : 0);
        await page.close();
    }),
  ];
  await Promise.all(jobs.map((j) => j().catch((e) => { bad++; console.log(String(e.stack || e).slice(0, 500)); })));
  await browser.close(); srv.stop();
  console.log(bad ? `문제 ${bad}` : '문제 0');
})();
