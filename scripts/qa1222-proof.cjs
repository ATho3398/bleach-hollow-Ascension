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

/** 스토리를 stageId 바로 앞까지 깬 3단계 세이브 (첫 [장비] 등 안내는 이미 본 것) */
const clearTo = (stageId) => `async (s) => {
  const { CHAPTERS } = await import('/src/data/adventure/index.ts');
  for (const c of CHAPTERS) for (const st of c.stages) { if (st.id === '${stageId}') { s.evolution.tierIndex = Math.max(s.evolution.tierIndex, 2); return; } s.adventure.cleared[st.id] = 2; }
}`;
const openStage = async (page, id) => {
  await page.locator('.bha-prop--outside').first().click({ timeout: 4000 }); await wait(1000);
  await page.locator('.bha-worldmap [data-place="adventure"]').first().click({ timeout: 4000 }); await wait(1500);
  for (let i = 0; i < 12 && !(await page.locator(`[data-stage="${id}"]`).count()); i++) { await page.locator('.bha-chmap__strip button').last().click({ timeout: 2000 }).catch(() => {}); await wait(350); }
  await page.locator(`[data-stage="${id}"]`).first().click({ timeout: 4000 }); await wait(900);
};

const cases = {
  // C.959: 장비 해금 전 탑 보상 문구
  33: async ({ open, shot, fact }) => {
    for (const [fid, tall] of [['hollow', false], ['shinigami', true]]) {
      const page = await open({ fid, tall, seed: (s) => { s.evolution.tierIndex = 1; delete s.shared.unlocks.gear; delete s.shared.unlocks.weapon; s.tower.best = 9; } });
      await page.locator('.bha-prop--outside').first().click({ timeout: 4000 }); await wait(1000);
      await page.locator('.bha-worldmap [data-place="tower"]').first().click({ timeout: 4000 }); await wait(1500);
      await page.locator('.bha-thall__cards > *').first().click({ timeout: 4000 }); await wait(1200);
      await shot(page, fid);
      fact(fid, (await page.locator('.bha-tower').innerText()).split('\n').filter((x) => x.includes('장신구')));
    }
  },
  // C.959: 각인석 판매 · 산 장비 옵션 알림
  92: async ({ open, shot, fact }) => {
    for (const [fid, tall] of [['hollow', false], ['shinigami', true]]) {
      const page = await open({ fid, tall, seed: async (s) => {
        s.shared.tradeCoins = 9e6; s.evolution.tierIndex = 3;
        const w = await import('/src/engine/weapon.ts');
        for (const g of ['normal', 'rare', 'epic', 'legendary']) s.shared.engraves[w.engraveId('atk', g)] = 2;
        s.shared.engraves[w.engraveId('aspd', 'rare', 1)] = 1;
      } });
      await page.locator('.bha-prop--outside').first().click({ timeout: 4000 }); await wait(1000);
      await page.locator('.bha-worldmap [data-place="market"]').first().click({ timeout: 4000 }); await wait(1500);
      await page.locator('.bha-market [data-spot="gearShop"]').first().click({ timeout: 4000 }); await wait(1000);
      const buy = page.locator('.bha-shop button, .bha-itemdialog button, .bha-confirm button').filter({ hasText: /^골드 [\d,]+$/ });
      await page.locator('.bha-shop .bha-itemcard, .bha-shop [data-item]').first().click({ timeout: 4000 }); await wait(500);
      for (let i = 0; i < 2 && await buy.count(); i++) { await buy.last().click({ timeout: 2000 }).catch(() => {}); await wait(500); }
      await shot(page, `${fid}-bought`);
      fact(`${fid} 알림`, await txt(page, '.bha-toast'));
      for (let i = 0; i < 4 && !(await page.locator('.bha-market [data-spot="shop"]').count()); i++) { await page.keyboard.press('Escape'); await wait(700); }
      await page.locator('.bha-market [data-spot="shop"]').first().click({ timeout: 4000 }); await wait(1000);
      await page.locator('.bha-shop [role="tab"]').filter({ hasText: '판매' }).last().click({ timeout: 4000 }).catch(() => {}); await wait(600);
      await page.locator('.bha-shop button').filter({ hasText: /^각인/ }).first().click({ timeout: 3000 }).catch(() => {}); await wait(500);
      await shot(page, `${fid}-sell`);
      await page.locator('[data-act="bulk-sell"]').first().click({ timeout: 3000 }).catch(() => {}); await wait(500);
      await shot(page, `${fid}-bulk`);
    }
  },
  // C.959: 상태 화면 왼쪽 칸 넘침 · 챕터 지도 글자 (두 종족 × 가로·세로)
  status: async ({ open, shot, fact }) => {
    for (const fid of ['hollow', 'shinigami']) for (const tall of [false, true]) {
      const page = await open({ fid, tall, seed: async (s) => {
        s.shared.tradeCoins = 1012740; s.evolution.tierIndex = 2; for (const k in s.evolution.ev) s.evolution.ev[k] = 120;
        s.adventure.last.stage = '5-3';
        const g = await import('/src/engine/gear.ts');
        for (const kind of (await import('/src/data/gear/index.ts')).GEAR_ITEM_KINDS) for (let i = 0; i < 2; i++) { const it = g.grantGear(s.shared.gear, g.rollGear({ kind, grade: 'epic', star: 5 }, () => Math.random()), 1); if (it) { it.stats = { hp: 0.1, str: 0.1, int: 0.1, def: 0.1, spi: 0.1, aspd: 0.1, bspd: 0.1 }; } if (it) g.equipGear(s.shared.gear, it.uid); }
      } });
      await page.locator('.bha-room__status').first().click({ timeout: 4000 }); await wait(1200);
      const n = `${fid}${tall ? '-tall' : ''}`;
      await shot(page, n);
      fact(n, await page.evaluate(() => {
        const g = document.querySelector('[data-act="gear-screen"]'); if (!g) return null;
        const chain = []; for (let p = g.parentElement; p && chain.length < 7; p = p.parentElement) chain.push([p.className.slice(0, 50), p.clientHeight, p.scrollHeight, getComputedStyle(p).overflowY]);
        return { h: g.offsetHeight, 합계: g.parentElement.textContent, chain: chain.slice(0, 2) };
      }));
    }
  },
  chmap: async ({ open, shot }) => {
    for (const fid of ['hollow', 'shinigami']) for (const tall of [false, true]) {
      const page = await open({ fid, tall, seed: clearTo('5-3') });
      await page.locator('.bha-prop--outside').first().click({ timeout: 4000 }); await wait(1000);
      await page.locator('.bha-worldmap [data-place="adventure"]').first().click({ timeout: 4000 }); await wait(1500);
      await shot(page, `${fid}${tall ? '-tall' : ''}`);
    }
  },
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
  // 3 타일 고르기 창 · 4 자동 진행 중 앱 이탈 · 8 장비 안내 · 10 그림 없는 스킨 환불 · 11 무기 능력
  3: async ({ open, shot, fact }) => {
    for (const [fid, tall] of [['hollow', false], ['shinigami', true]]) {
      const page = await open({ fid, tall, seed: clearTo('3-1') });
      await openStage(page, '3-1');
      await page.locator('.bha-chmap__dialog button', { hasText: /^\+$/ }).or(page.locator('.bha-chmap__dialog [data-act*="tile"], .bha-chmap__dialog .bha-tileslot')).first().click({ timeout: 4000 }); await wait(700);
      fact(`${fid} 맨 위`, await page.evaluate(() => { const w = document.querySelector('.bha-tpick__win'); if (!w) return null; const r = w.getBoundingClientRect(); return !!document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('.bha-tpick'); }));
      await shot(page, `${fid}`);
    }
  },
  4: async ({ open, shot, fact }) => {
    const page = await open({ seed: `async (s, M, now) => { await (${clearTo('2-4')})(s, M, now); s.rebirth.count = 1; s.evolution.ev.hp = 200; }` });
    await openStage(page, '2-4');
    await page.locator('.bha-chmap__dialog button', { hasText: '자동 진행' }).first().click({ timeout: 4000 }); await wait(800);
    await page.locator('.bha-confirm .bha-btn, .bha-overlay .bha-btn').filter({ hasText: /^(시작|출발|자동 진행)$/ }).first().click({ timeout: 1500 }).catch(() => {});
    await page.locator('.bha-battle').first().waitFor({ timeout: 40000 }); await wait(3500);
    const hide = (v) => page.evaluate((v) => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => v === 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); }, v);
    await hide('hidden'); await wait(400); await hide('visible'); await wait(600);
    await shot(page, 'paused');
    await page.locator('.bha-battle-ov__actions button', { hasText: '계속' }).click({ timeout: 3000 }); await wait(500);
    fact('이어서', await page.evaluate(() => ({ paused: !!document.querySelector('.bha-battle.is-paused'), auto: !!document.querySelector('.bha-battle.is-autorun') })));
    await shot(page, 'resumed');
  },
  8: async ({ open, shot, fact }) => {
    for (const [fid, tall] of [['hollow', false], ['shinigami', true]]) {
      const page = await open({ fid, tall, seed: async (s, M, now) => {
        const g = await import('/src/engine/gear.ts');
        s.help.guides['unlock-gear'] = 'pending';
        const it = g.grantGear(s.shared.gear, g.rollGear({ kind: 'armor', grade: 'normal', star: 1 }, () => 0.5), now); it.name = '낡은 방어구';
      } });
      await page.locator('.bha-prop--chest').first().click({ timeout: 4000 }); await wait(1200);
      await shot(page, `${fid}-1`);
      await page.locator('.bha-equip-page .bha-eqright .bha-itemcard').first().click({ timeout: 4000 }); await wait(1200);
      await shot(page, `${fid}-2`);
      const cover = await page.evaluate(() => { const hit = (n) => { const r = n.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e && (e === n || n.contains(e)); }; const b = document.querySelector('.bha-itemdialog [data-act="equip"]'); const k = [...document.querySelectorAll('.bha-tut__actions button')].find((x) => x.textContent.includes('건너뛰기')); return { equip: b && hit(b), skip: k && hit(k) }; });
      fact(`${fid} 눌리나`, cover);
      await page.locator('.bha-itemdialog [data-act="equip"]').click({ timeout: 4000 }); await wait(1000);
      await shot(page, `${fid}-3`);
      await page.locator('.bha-tut__actions button', { hasText: '다음' }).click({ timeout: 4000 }); await wait(900);
      await page.locator('.bha-tut__actions button', { hasText: '알겠어요' }).click({ timeout: 4000 }); await wait(700);
      fact(`${fid} 끝`, await page.locator('.bha-tut__step').count());
    }
  },
  10: async ({ open, shot, fact }) => {
    const page = await open({ settle: 1700, seed: (s) => { s.shared.jade = 10; s.shared.cosmetics.push('skin-grandfisher'); s.skin = 'grandfisher'; s.runLog.shopPurchases.push({ at: 1, factionId: 'hollow', itemId: 'skin-grandfisher', currency: 'jade', price: 30 }); } });
    await shot(page, 'refund');
    fact('영옥', await page.locator('.bha-corner').textContent());
    await page.locator('.bha-prop--outside').first().click({ timeout: 4000 }); await wait(1000);
    await page.locator('.bha-worldmap [data-place="market"]').first().click({ timeout: 4000 }); await wait(1800);
    await page.locator('[data-spot="skinShop"]').click({ timeout: 4000 }); await wait(900);
    await shot(page, 'shop');
  },
  11: async ({ open, shot }) => {
    const page = await open({ fid: 'shinigami', seed: (s, M) => { s.evolution.tierIndex = 3; s.evolution.formId = 't4:water:physical'; s.evolution.formHistory = ['t4:water:physical']; for (const k in s.evolution.ev) s.evolution.ev[k] = 200; M.game.syncTrackFormMain(s); } });
    await page.locator('.bha-prop--chest').first().click({ timeout: 4000 }); await wait(900);
    await page.locator('button', { hasText: /^무기$/ }).first().click({ timeout: 4000 }); await wait(700);
    await shot(page, 'weapon');
  },
  // ── 중 ──
  15: async ({ open, shot, fact }) => {
    const page = await open({ seed: (s) => { s.shared.items['heal-salve'] = 2; } });
    fact('결과 줄', await page.evaluate(async () => {
      const [v, e, w, f, g] = await Promise.all(['/src/ui/engraveView.ts', '/src/config/balance.ts', '/src/engine/weapon.ts', '/src/data/factions/index.ts', '/src/game.ts'].map((x) => import(x)));
      const sl = await import('/src/saveSlots.ts');
      const s = g.loadSave(localStorage, sl.slotKey(1));
      const ids = w.ENGRAVE_IDS;
      const id = ids.find((x) => w.engraveFuseGrade([x, x, x]) !== null) ?? null;
      if (!id) return 'id 없음';
      s.shared.engraves[id] = 6; s.shared.tradeCoins = 9e6;
      v.openEngraveFuse(f.getFaction('hollow'), s, () => {}, () => 0.999);
      for (let i = 0; i < 3; i++) document.querySelector('[data-fuse-stone]').click();
      document.querySelector('[data-act="engrave-fuse"]').click();
      return document.querySelector('[data-fuse-result]')?.textContent;
    }));
    await shot(page, 'fuse');
  },
  16: async ({ open, shot, fact }) => {
    for (const [fid, tall] of [['hollow', false], ['hollow', true], ['shinigami', false]]) {
      const page = await open({ fid, tall });
      await page.locator('.bha-prop--outside').first().click({ timeout: 4000 }); await wait(900);
      await page.locator('.bha-worldmap [data-place="market"]').first().click({ timeout: 4000 }); await wait(1500);
      fact(`${fid}${tall ? ' 세로' : ''} 이름표 위`, await page.evaluate(() => [...document.querySelectorAll('.bha-market .bha-prop__tag')].map((t) => { const r = t.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return [t.textContent, !!e && (t.closest('.bha-prop') === e.closest('.bha-prop'))]; })));
      await shot(page, `${fid}${tall ? '-tall' : ''}`);
    }
  },
  17: async ({ open, shot }) => {
    const page = await open();
    await page.locator('.bha-prop--outside').first().click({ timeout: 4000 }); await wait(900);
    await page.locator('.bha-worldmap [data-place="market"]').first().click({ timeout: 4000 }); await wait(1500);
    await page.locator('[data-spot="skinShop"]').click({ timeout: 4000 }); await wait(900);
    await page.locator('button', { hasText: /^꾸밈$/ }).first().click({ timeout: 4000 }); await wait(500);
    for (const t of ['공격 이펙트', '이동 이펙트', '연출·꾸밈']) { await page.locator('button', { hasText: t }).first().click({ timeout: 4000 }); await wait(500); await shot(page, t.replace(/[ ·]/g, '')); }
  },
  18: async ({ open, shot, fact }) => {
    for (const [fid, tall] of [['hollow', false], ['shinigami', true]]) {
      const page = await open({ fid, tall, settle: 900 });
      await page.evaluate(async (fid) => {
        const [p, f, e, g, h] = await Promise.all(['/src/ui/evolutionPanel.ts', '/src/data/factions/index.ts', '/src/engine/evolution/index.ts', '/src/game.ts', '/src/home.ts'].map((x) => import(x)));
        const fac = f.getFaction(fid); const s = g.newSaveData(fid, Date.now());
        const snap = () => h.evolutionStatSnapshot(s);
        const before = snap();
        s.evolution.tierIndex = 3; s.evolution.formId = 't4:thunder:physical'; g.syncTrackFormMain(s);
        for (const k in s.evolution.ev) s.evolution.ev[k] = 120;
        const rows = p.evolutionEffectRows;
        window.__rows = { rows, before, after: snap(), fac, s };
      }, fid);
      fact(fid, await page.evaluate(async () => {
        const d = await import('/src/data/evolution/index.ts'); const v2 = await import('/src/ui/evolutionPanel.ts');
        const { before, after, fac, s } = window.__rows;
        const form = d.tryGetForm(s.evolution.formId);
        const root = document.querySelector('.bha-app').parentElement;
        v2.evolutionView(root, fac, 1, 2, form, () => {}, 4, { elements: form.elements ?? ['thunder'], abilitySlotsAdded: 1, abilitySlots: 2, statsBefore: before, statsAfter: after });
        return 'ok';
      }).catch((e) => e.message.slice(0, 200)));
      await wait(4500); await page.locator('.bha-evolve').click({ position: { x: 60, y: 60 } }); await page.waitForFunction(() => document.querySelector('.bha-evolve__effects')?.clientHeight > 0, null, { timeout: 5000 }); await wait(900);
      fact(`${fid} 넘침`, await page.evaluate(() => { const e = document.querySelector('.bha-evolve__effects'); return e && [e.scrollHeight, e.clientHeight, [...e.querySelectorAll('.bha-evolve__stat')].filter((c) => c.getBoundingClientRect().right > e.getBoundingClientRect().right || c.scrollWidth > c.clientWidth + 1).map((c) => c.textContent)]; }));
      await shot(page, fid);
    }
  },
  20: async ({ open, shot }) => {
    for (const [fid, tall] of [['hollow', false], ['shinigami', true]]) {
      const page = await open({ fid, tall, seed: (s, M) => { s.evolution.tierIndex = 3; s.evolution.formId = 't4:water:physical'; s.evolution.formHistory = ['t4:water:physical']; for (const k in s.evolution.ev) s.evolution.ev[k] = 900; s.rebirth.count = 1; for (const k in s.evolution.ev) (s.evolution.carry ??= {})[k] = 100; s.shared.tradeCoins = 101274; M.game.syncTrackFormMain(s); } });
      await page.locator('[data-sc="status"]').first().click({ timeout: 4000 }); await wait(1500);
      await shot(page, `${fid}-care`);
      await page.locator('.bha-care-page button', { hasText: /환생|윤회|전생/ }).first().click({ timeout: 3000 }).catch(() => {}); await wait(900);
      await shot(page, `${fid}-rebirth`);
    }
  },
  22: async ({ open, shot }) => {
    for (const [fid, tall, h] of [['hollow', false, 24], ['shinigami', true, 49], ['hollow', false, 80]]) {
      const page = await open({ fid, tall, settle: 1800, seed: `(s, M, now) => { s.runLog.runs.push({ at: 1, runId: 1, laps: 1, outcome: 'returned', gained: [], lost: [], endReason: 'returned', seed: 1, factionId: '${fid}', cells: [] }); s.lastSeenAt = now - ${h} * 3600000; s.nest.lastTickAt = s.lastSeenAt; }` });
      await shot(page, `${fid}-${h}h`);
    }
  },
  25: async ({ open, shot }) => {
    for (const [fid, tall] of [['hollow', false], ['shinigami', true]]) {
      const page = await open({ fid, tall, seed: async (s) => { const { BALANCE } = await import('/src/config/balance.ts'); void BALANCE; for (const id of Object.keys(s.shared.food ?? {})) s.shared.food[id] = 5; for (const id of ['snack', 'normal', 'special', 'tonic', 'stew', 'heal', 'calm', 'party']) if (s.shared.foods) s.shared.foods[id] = 5; } });
      await page.locator('button', { hasText: /식사|먹이/ }).first().click({ timeout: 4000 }); await wait(700);
      await shot(page, `${fid}-1`);
      for (let i = 0; i < 4 && !(await page.locator('.bha-homedock__foodkind', { hasText: '특식' }).count()); i++) { await page.locator('.bha-homedock__foodkind').first().click({ timeout: 1500 }); await wait(400); }
      await shot(page, `${fid}-2`);
    }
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
