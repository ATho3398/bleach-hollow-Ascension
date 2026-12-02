// C.608 proof (GDD 6-17 v6.311~v6.313 사각 미로 — 원정 연결·화면): 1배 844×390.
// 01 모험 준비 타일 고르기 · 02 미로 걷는 중(오른쪽 위 안개 지도·[자동]) · 03 갈림길 카드 2장 · 04 갈림길 카드 3장 · 05 고정 던전 재방문(전에 간 칸 보임) ·
// 06 체크포인트 창(귀환하면 다음에 여기서)
// 실행: node scripts/c608-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c608'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const TILES = { 'prey-nest-a': 2, 'elite-den-a': 1, 'rest-a': 1, 'env-fog': 1, 'env-training': 1 };

/** 2단계 호로 · 타일 열림 · (mid 면) 미로 원정 중간 저장: mid = { want: 'junction2'|'junction3'|'walk'|'checkpoint', dungeon?, knownFrom? } */
async function seed(page, url, mid) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  const info = await page.evaluate(async ({ TILES, mid }) => {
    const g = await import('/src/game.ts');
    const slots = await import('/src/saveSlots.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const tm = await import('/src/engine/testMode.ts');
    const E = await import('/src/engine/expedition/index.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = g.newSaveData('hollow', now);
    s.name = '호영';
    s.gender = 'male';
    s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.evolution.tierIndex = 1;
    s.tiles.unlocked = true;
    s.tiles.collection = { ...TILES };
    s.nest.hunger = 20;
    s.nest.condition = 90;
    let out = null;
    if (mid) {
      const deck = Object.entries(TILES).flatMap(([k, n]) => Array(n).fill(k));
      const settle = (exp) => {
        for (let g2 = 0; g2 < 8 && exp.phase !== 'moving' && exp.phase !== 'ended' && exp.phase !== 'nest-choice'; g2++) {
          if (exp.phase === 'battle') { const b = E.startBattle(exp); b.enemy.hp = 0; b.status = 'won'; E.finishBattle(exp, b); }
          else if (exp.phase === 'absorb') E.chooseRelease(exp);
          else if (exp.phase === 'rest') E.finishRest(exp);
          else if (exp.phase === 'event') { if (!E.resolveEvent(exp, 0).ok) E.resolveEvent(exp, null); }
        }
      };
      /** 조건이 맞는 곳까지 걷는다 (갈림길에서는 첫 카드) */
      const walkTo = (exp, done) => {
        for (let k = 0; k < 600 && exp.phase !== 'ended'; k++) {
          settle(exp);
          if (done(exp)) return true;
          if (exp.phase === 'nest-choice') { E.chooseContinue(exp); continue; }
          const ch = E.branchChoices(exp);
          if (ch.length) E.enterBranchNode(exp, ch[0]); else E.advance(exp);
        }
        return false;
      };
      const mk = (seed, extra) => E.createExpedition({ factionId: 'hollow', seed, runId: 1, hunger: 20, condition: 90, deck, build: s.build, evolution: s.evolution, difficulty: 2, branch: { auto: false, ...extra } });
      let exp = null;
      const nCards = mid.want === 'junction3' ? 3 : 2;
      for (let sd = 4242; sd < 4342 && !exp; sd++) {
        const e = mk(sd, mid.dungeon ? { dungeon: mid.dungeon } : {});
        E.pickBranchTiles(e, ['rest-a', 'env-training']);
        const ok = mid.want === 'checkpoint'
          ? walkTo(e, (x) => x.phase === 'nest-choice' && E.branchMapOf(x).cells[x.branch.at].kind === 'checkpoint')
          : mid.want === 'walk'
            ? walkTo(e, (x) => x.phase === 'moving' && x.branch.visited.length >= 9 && E.branchChoices(x).length === 0)
            : walkTo(e, (x) => x.phase === 'moving' && x.branch.visited.length >= (mid.dungeon ? 6 : 4) && E.branchChoices(x).length === nCards);
        if (ok) exp = e;
      }
      if (!exp) throw new Error(`못 찾음 ${JSON.stringify(mid)}`);
      // 고정 던전 재방문: 전에 간 칸 = 같은 던전을 다른 길로 끝까지 간 한 판
      if (mid.dungeon && mid.knownFrom) {
        const before = mk(777, { dungeon: mid.dungeon });
        for (let k = 0; k < 600 && before.phase !== 'ended'; k++) {
          settle(before);
          if (before.phase === 'nest-choice') { E.chooseContinue(before); continue; }
          const ch = E.branchChoices(before);
          if (ch.length) E.enterBranchNode(before, ch[ch.length - 1]); else E.advance(before);
        }
        exp.branch.known = [...before.branch.visited];
        s.mazeMemory = { [mid.dungeon]: { known: [...before.branch.visited], checkpoint: null } };
      }
      exp.hpFraction = 0.78;
      exp.risk = 10;
      exp.breakthrough = null;
      exp.events = [];
      s.activeExpedition = E.serializeExpedition(exp, 1);
      s.lastScreen = 'expedition';
      out = { at: exp.branch.at, visited: exp.branch.visited.length, cards: E.branchChoices(exp).length, known: exp.branch.known.length, phase: exp.phase };
    }
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
    return out;
  }, { TILES, mid });
  await page.goto(`${url}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(mid && mid.want === 'walk' ? 900 : 2500);
  for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
  return info;
}

async function toDepart(page) {
  for (let t = 0; t < 12; t++) {
    if (await page.locator('[data-screen="expedition-plan"]').count()) return true;
    await page.getByRole('button', { name: /건너뛰기/ }).first().click({ timeout: 300 }).catch(() => {});
    await wait(300);
    await page.locator('.bha-prop--outside, .bha-worldmap [data-place="adventure"]').first().click({ timeout: 2000 }).catch(() => {});
    await wait(900);
    await page.getByRole('button', { name: /^(확인|나간다)$/ }).first().click({ timeout: 300 }).catch(() => {});
  }
  return false;
}

const state = (page) => page.evaluate(() => {
  const e = window.__bhaExp;
  return {
    phase: e?.phase ?? null, at: e?.branch?.at ?? null, steps: e?.branch ? e.branch.visited.length - 1 : null,
    cards: [...document.querySelectorAll('.bha-mazecard')].map((c) => `${c.dataset.dir}:${c.querySelector('.bha-mazecard__hint')?.textContent ?? '-'}${c.querySelector('.bha-mazecard__goal') ? ':보스쪽' : ''}`),
    hud: !!document.querySelector('.bha-mazehud:not([hidden])'),
    seen: document.querySelectorAll('.bha-maze__cell.is-seen').length,
    fog: document.querySelectorAll('.bha-maze__cell.is-fog').length,
    title: document.querySelector('.bha-sheet__title')?.textContent ?? null,
  };
});

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const shot = async (page, name, ms = 300) => { await wait(ms); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  const scene = async (name, mid, fn) => {
    const page = await browser.newPage(PC);
    page.on('pageerror', (e) => proof.errors.push(`${name}: ${e.message}`));
    try {
      proof.checks[`${name}-seed`] = await seed(page, srv.url, mid);
      await fn(page);
    } catch (err) {
      proof.errors.push(`${name}: ${String(err && err.message || err)}`);
    }
    await page.close();
  };
  try {
    await scene('01', null, async (page) => {
      if (!(await toDepart(page))) throw new Error('모험 준비 화면에 못 감');
      for (const id of ['prey-nest-a', 'env-training', 'rest-a']) await page.locator(`[data-branch-pick] [data-tile="${id}"]`).click();
      await page.locator('.bha-bmappick').evaluate((r) => { r.scrollLeft = 0; });
      await shot(page, '01-depart-tile-pick');
    });
    await scene('02', { want: 'walk' }, async (page) => {
      await page.screenshot({ path: path.join(OUT, '02-maze-walk.png') });
      proof.shots.push('02-maze-walk.png');
      proof.checks.walk = await state(page);
    });
    await scene('03', { want: 'junction2' }, async (page) => {
      proof.checks.j2 = await state(page);
      await shot(page, '03-junction-2cards');
    });
    await scene('04', { want: 'junction3' }, async (page) => {
      proof.checks.j3 = await state(page);
      await shot(page, '04-junction-3cards');
    });
    await scene('05', { want: 'junction2', dungeon: 'test-vault', knownFrom: true }, async (page) => {
      proof.checks.fixed = await state(page);
      await shot(page, '05-fixed-revisit');
    });
    await scene('06', { want: 'checkpoint', dungeon: 'test-vault' }, async (page) => {
      proof.checks.checkpoint = await state(page);
      await shot(page, '06-checkpoint-window');
    });
  } catch (err) {
    proof.errors.push(String(err && err.stack || err));
  } finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 2));
    await browser.close();
    srv.stop?.();
    process.exit(0);
  }
})();
