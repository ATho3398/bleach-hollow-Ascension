// C.987 실측 (GDD 3-2·7-7): ① 체인 판·이름표가 블록과 같은 프레임에 뜨고 사라지는지 매 프레임 기록 ② 상태창 진화체 이름 폭(모든 이름) ③ 캡처
// 실행: node scripts/c987-proof.cjs → docs/captures/c987/measure.json (테스트 tests/c987-chain-name-terms.test.ts 가 읽는다)
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const OUT = path.resolve(__dirname, '../docs/captures/c987');
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function boot(page, url, faction, form, look) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(async ({ faction, form, look }) => {
    localStorage.clear();
    const g = await import('/src/game.ts'), tut = await import('/src/engine/tutorial.ts'), tm = await import('/src/engine/testMode.ts'), slots = await import('/src/saveSlots.ts');
    const store = tm.testStorage(localStorage), now = Date.now();
    const s = g.newSaveData(faction, now); s.name = '백련'; s.gender = 'male'; s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.nest.hunger = 30; s.nest.condition = 90; tm.fillAllUnlocked(s); tm.setForm(s, form);
    if (look) s.evolution.look = look;
    slots.writeSlotSave(store, s, 1); slots.touchSlot(store, 1, now);
  }, { faction, form, look });
  await page.goto(`${url}?test=1`);
  await page.getByRole('button', { name: '이어하기' }).click({ timeout: 20000 });
  await page.locator('.bha-room__hudname').waitFor({ timeout: 15000 }); await wait(2000);
  for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
}

/** 가능한 모든 진화체 이름을 HUD 첫 줄에 넣고 잘림·상자 넘침을 잰다 */
const hudWidths = (page, faction) => page.evaluate(async (faction) => {
  const { FORM_TABLE } = await import('/src/data/evolution/index.ts'), evo = await import('/src/engine/evolution/index.ts'), ld = await import('/src/engine/evolution/lookDex.ts');
  const { getFaction } = await import('/src/data/factions/index.ts'), { shownName } = await import('/src/ui/displayName.ts'), { fitFootName } = await import('/src/ui/bha/statusBox.ts');
  const fac = getFaction(faction), names = new Map(fac.tierNames.map((n, i) => [n, i + 1]));
  for (const f of FORM_TABLE) for (const ascended of [false, true]) names.set(shownName(evo.formDisplayName({ ...evo.newEvolution(), formId: f.id, formHistory: [f.id], tierIndex: f.tier - 1, ascended }, faction)), f.tier);
  for (const t of [1, 2, 3, 4]) if (ld.lookUnitTable(fac, t)?.lookUnit) for (const c of ld.lookCells(fac, t)) names.set(shownName(ld.cellName(fac, c)), t);
  const line = document.querySelector('.bha-room__hudname'), tag = line.querySelector('.bha-room__footname'), stage = line.querySelector('.bha-room__hudstage'), box = document.querySelector('.bha-room__status');
  const { TRANSCENDENTS } = await import('/src/data/transcendents/index.ts'); for (const t of Object.values(TRANSCENDENTS)) names.set(t.name, null);
  const before = [tag.textContent, stage.textContent], rows = [];
  for (const [name, tier] of names) {
    tag.textContent = name; stage.textContent = tier ? `· ${tier}단계` : ''; fitFootName(tag);
    const b = box.getBoundingClientRect(), r = stage.getBoundingClientRect(), n = tag.getBoundingClientRect();
    rows.push({ name, small: tag.classList.contains('is-small'), cut: tag.scrollWidth > tag.clientWidth + 1, over: Math.round(r.right - b.right), gap: Math.round(r.left - n.right), w: box.offsetWidth });
  }
  tag.textContent = before[0]; stage.textContent = before[1]; fitFootName(tag);
  return rows;
}, faction);

async function openBattle(page) {
  // 전투 시작 띵·띵·띵 동안: 빈 칸 위에 판이 먼저 뜬 프레임 수
  await page.evaluate(() => {
    window.__start = { frames: 0, early: 0, reveal: [] };
    const loop = () => {
      const cells = [...document.querySelectorAll('.bha-v2cell')];
      if (cells.length && !window.__startDone) {
        const st = window.__start, n = cells.filter((c) => c.querySelector('.bha-block')).length;
        st.frames++; if (st.reveal.at(-1) !== n) st.reveal.push(n);
        for (const c of document.querySelectorAll('.bha-v2chain')) { const [a, len] = c.style.gridColumn.split(' / span ').map(Number); if (a + len - 1 > n) st.early++; }
      }
      if (!window.__startDone) requestAnimationFrame(loop);
    };
    loop();
  });
  await page.getByRole('button', { name: /더보기/ }).first().click({ timeout: 3000 }); await wait(400);
  await page.getByRole('button', { name: '테스트', exact: true }).first().click({ timeout: 3000 }); await wait(700);
  await page.locator('.bha-test-page .bha-viewtitle, .bha-test-page [aria-haspopup]').first().click({ timeout: 2000 }).catch(() => {}); await wait(300);
  await page.getByRole('option', { name: '바로 전투' }).first().click({ timeout: 3000 }); await wait(600);
  await page.getByRole('button', { name: '전투 들어가기' }).first().click({ timeout: 3000 }); await wait(800);
  const ok = page.getByRole('button', { name: '확인', exact: true }).filter({ visible: true }); if (await ok.count()) await ok.last().click({ timeout: 3000 });
  await page.waitForFunction(() => window.__bhaCombat?.tick > 12, null, { timeout: 15000 });
  await page.evaluate(async () => {
    window.__c = await import('/src/engine/combat/combat.ts');
    const s = window.__bhaCombat; s.enemy.maxHp *= 200; s.enemy.hp = s.enemy.maxHp; s.player.maxHp *= 9; s.player.hp = s.player.maxHp;
    window.__quiet = () => { s.spawnTimer = 1e9; s.enemy.attackTimer = 1e9; s.enemy.actionTimer = 1e9; s.player.attackTimer = 1e9; };
    window.__put = (fams) => fams.map((f) => ({ uid: s.nextUid++, kind: 'skill', traitId: window.__c.BASIC_SKILL_ID, family: `family-${f}` }));
    window.__fam = {};
    // 매 프레임: 칸에 보이는 블록(계열·불투명도) · 판(자리·글자) · 발동 중 블록. 바뀐 프레임만 남긴다
    window.__rec = (run) => new Promise((res) => {
      window.__quiet();
      const t0 = performance.now(), log = []; let last = '';
      run?.(s);
      const loop = () => {
        window.__quiet();
        for (const b of s.tray) window.__fam[b.uid] = b.family?.slice(-1) ?? '?';
        const cells = [...document.querySelectorAll('.bha-v2cell')].map((c) => { const b = c.querySelector('.bha-block'); return b ? window.__fam[b.dataset.uid] ?? '?' : '-'; }).join('').replace(/-+$/, '');
        const hidden = [...document.querySelectorAll('.bha-v2cell .bha-block')].filter((b) => Number(getComputedStyle(b).opacity) < 0.99).length;
        const chains = [...document.querySelectorAll('.bha-v2chain')].map((c) => `${c.style.gridColumn.replace(' / span ', '+')} ${c.textContent}`);
        const row = { cells, hidden, chains }, k = JSON.stringify(row);
        if (k !== last) { last = k; log.push({ t: Math.round(performance.now() - t0), ...row }); }
        if (performance.now() - t0 > 1500) return res(log);
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    });
    window.__startDone = true; window.__quiet(); s.tray = [];
  });
  await wait(1200);
}

async function chainFrames(page) {
  const out = { start: await page.evaluate(() => window.__start) };
  const put = async (fams) => { await page.evaluate((f) => { window.__quiet(); window.__bhaCombat.tray = window.__put(f); }, fams); await wait(1800); };
  const click = async (i) => { const r = page.evaluate(() => window.__rec()); await wait(60); await page.locator('.bha-v2cell .bha-block').nth(i).click(); return r; };
  await put(['a']);
  out.spawn = await page.evaluate(() => window.__rec((s) => s.tray.push(...window.__put(['a'])))); // 블록 하나가 새로 생겨 체인2
  out.use = await click(0); // 체인2 사용
  await put(['a', 'b', 'a']);
  out.pull = await click(1); // 사이 블록 사용 → 양옆이 당겨져 체인2
  await put(['a', 'a', 'a', 'b', 'b']);
  out.useNext = await click(4); // 체인3 사용(칸 DOM 은 뒤에서부터라 끝쪽 = 앞 블록) → 뒤 체인2 가 앞으로
  return out;
}

(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const errors = [], out = { frames: {}, hud: {} };
  await Promise.all([['hollow', 't3:normal'], ['shinigami', 't2:base']].map(async ([fac, form]) => {
    const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
    page.on('pageerror', (e) => errors.push(`${fac}: ${e.message.slice(0, 200)}`));
    try {
      await boot(page, srv.url, fac, form);
      out.hud[fac] = await hudWidths(page, fac);
      out.hud[`${fac}-real`] = await page.evaluate(() => ({ hud: document.querySelector('.bha-room__hudname').innerText.replace(/\s+/g, ' '), foot: document.querySelector('.bha-room__hp .bha-room__footname').textContent }));
      await page.screenshot({ path: path.join(OUT, `home-${fac}.png`) });
      await openBattle(page);
      out.frames[fac] = await chainFrames(page);
      await page.evaluate(() => { window.__bhaCombat.tray = window.__put(['a', 'a', 'b']); }); await wait(80);
      await page.screenshot({ path: path.join(OUT, `battle-${fac}.png`) });
    } catch (e) { errors.push(`${fac}: ${String(e.stack || e).slice(0, 500)}`); await page.screenshot({ path: path.join(OUT, `error-${fac}.png`) }); }
  }));
  await browser.close(); srv.stop?.();
  fs.writeFileSync(path.join(OUT, 'measure.json'), `${JSON.stringify(out, null, 1)}\n`);
  console.log(JSON.stringify(out.frames), JSON.stringify(Object.fromEntries(Object.entries(out.hud).map(([k, v]) => [k, Array.isArray(v) ? { n: v.length, small: v.filter((x) => x.small).length, bad: v.filter((x) => x.cut || x.over > 0), longest: [...v].sort((a, b) => b.over - a.over)[0] } : v]))));
  if (errors.length) console.log('오류', errors);
  process.exit(errors.length ? 1 : 0);
})();
