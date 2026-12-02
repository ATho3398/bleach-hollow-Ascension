// C.610 proof (GDD 7절 v6.320 정정 · 3절 빈사 체력 v6.320): 1배 844×390.
// 01 전투 시작 띵·띵·띵 중(블록이 하나씩 보이는 중) · 02~04 바라·조·교 = 준비 / 타격 / 돌아옴 (한 장에 세 칸, 칸마다 1배 자르기)
// 05 예약 뒤 바가 빈 모습(누른 블록이 바로 빠짐) · 06 빈사 전투 체력 막대(지금 / 원래 최대 + 막힌 구간) · 07 빈사 원정 걷기 체력 막대(10% + 막힌 구간)
// 실행: node scripts/c610-proof.cjs [저장 폴더]  (02~04 묶음은 python3 + PIL 로 붙인다 — 없으면 칸마다 따로 남긴다)
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c610'));
const TMP = path.join(OUT, '.parts');
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** 테스트 칸 세이브: 호로 3단계 불 몸 · dying 이면 빈사 · exp 면 빈사 원정 중 */
async function seed(page, url, o = {}) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async (o) => {
    const g = await import('/src/game.ts');
    const tut = await import('/src/engine/tutorial.ts');
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const E = await import('/src/engine/expedition/index.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = g.newSaveData('hollow', now);
    s.name = '시험';
    s.gender = 'male';
    s.help.tutorialSeen = true;
    for (const id of tut.GUIDE_IDS) s.help.guides[id] = 'done';
    s.nest.hunger = 30;
    s.nest.condition = 90;
    tm.fillAllUnlocked(s);
    tm.setForm(s, 't3:fire');
    if (o.dying) {
      s.nest.collapsed = true;
      s.nest.collapsedAt = now;
      s.nest.hpFraction = 0.1;
    }
    if (o.exp) {
      const exp = E.createExpedition({ factionId: 'hollow', seed: 77, runId: 1, hunger: 30, condition: 90, deck: [], build: s.build, evolution: s.evolution, difficulty: 3, care: { weak: false, tired: false, dying: true }, hpFraction: 0.8 });
      exp.events = [];
      s.activeExpedition = E.serializeExpedition(exp, 1);
      s.lastScreen = 'expedition';
    }
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  }, o);
  await page.goto(`${url}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  for (let i = 0; i < 4 && (await page.locator('[data-dev-layer], .bha-tut').count()); i++) { await page.keyboard.press('Escape'); await wait(250); }
}

async function enterTestBattle(page, early) {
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
  if (early) return;
  await page.waitForFunction(() => !!window.__bhaCombat && window.__bhaCombat.tick > 12, null, { timeout: 15000 });
}

/** 전투를 멈춰 세운다 (적 공격·생성·평타) */
const calm = (page) => page.evaluate(() => {
  const s = window.__bhaCombat;
  s.enemy.maxHp *= 50; s.enemy.hp = s.enemy.maxHp; s.player.maxHp *= 3; s.player.hp = s.player.maxHp;
  s.spawnTimer = 1e9; s.enemy.attackTimer = 1e9; s.enemy.actionTimer = 1e9; s.params.timeLimitSeconds = 1e6; s.player.attackTimer = 1e9;
});

(async () => {
  fs.mkdirSync(TMP, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  const C = proof.checks;
  const shot = async (page, name, clip) => { await page.screenshot({ path: path.join(OUT, `${name}.png`), ...(clip ? { clip } : {}) }); proof.shots.push(`${name}.png`); };
  try {
    // 01 띵·띵·띵 · 02~04 리듬 · 05 예약
    {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(`A: ${e.message.slice(0, 200)}`));
      await seed(page, srv.url);
      await enterTestBattle(page, true);
      await page.waitForFunction(() => !!window.__bhaCombat && window.__bhaCombat.tick >= 3, null, { timeout: 15000 });
      C.startReveal = await page.evaluate(() => ({ tick: window.__bhaCombat.tick, engineTray: window.__bhaCombat.tray.length, shown: document.querySelectorAll('.bha-v2tray__grid .bha-block').length }));
      await shot(page, '01-start-blocks-popping');
      await page.waitForFunction(() => window.__bhaCombat.tick > 12, null, { timeout: 15000 });
      await calm(page);
      C.rhythm = {};
      const names = { 'family-c': '바라', 'family-a': '조', 'family-b': '교' };
      for (const [k, fam] of [['02', 'family-c'], ['03', 'family-a'], ['04', 'family-b']]) {
        const info = await page.evaluate(async (fam) => {
          const c = await import('/src/engine/combat/combat.ts');
          const s = window.__bhaCombat;
          const b = { uid: s.nextUid++, kind: 'skill', traitId: c.BASIC_SKILL_ID, family: fam };
          s.tray = [b];
          return { uid: b.uid, motion: c.blockMotionOf(s.params, `${fam}:1`, 1), nat: s.params.motion.blockBy[`${fam}:1`] };
        }, fam);
        await wait(500);
        const m = info.motion;
        const hold = m.hold ?? 0;
        const at = { windup: m.hit * 500, hit: m.hit * 1000 + 60, back: (m.hit + hold + (m.total - m.hit - hold) * 0.5) * 1000 };
        C.rhythm[names[fam]] = { motion: m, natural: info.nat, shotAtMs: at };
        const t0 = Date.now();
        await page.locator(`.bha-block[data-uid="${info.uid}"]`).click();
        for (const [part, ms] of Object.entries(at)) {
          await wait(Math.max(0, ms - (Date.now() - t0)));
          await page.screenshot({ path: path.join(TMP, `${k}-${part}.png`), clip: { x: 150, y: 50, width: 560, height: 210 } });
        }
        await wait(1500);
      }
      // 05 예약: 셋 연달아 → 첫 블록만 쓰이고 나머지 둘은 바에서 바로 빠짐
      const uids = await page.evaluate(async () => {
        const c = await import('/src/engine/combat/combat.ts');
        const s = window.__bhaCombat;
        s.tray = ['family-c', 'family-a', 'family-b'].map((family) => ({ uid: s.nextUid++, kind: 'skill', traitId: c.BASIC_SKILL_ID, family }));
        return s.tray.map((b) => b.uid);
      });
      await wait(400);
      for (const u of uids) {
        await wait(60);
        const bb = await page.locator(`.bha-block[data-uid="${u}"]`).boundingBox();
        if (!bb) continue;
        await page.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
      }
      await wait(600); // 빠진 블록이 날아가는 연출(fireAway)이 끝난 뒤
      C.reserve = await page.evaluate(() => ({ engineTray: window.__bhaCombat.tray.length, reserved: (window.__bhaCombat.useQueue ?? []).map((r) => r.blocks.map((b) => b.family)), shown: document.querySelectorAll('.bha-v2tray__grid .bha-block').length, badges: document.querySelectorAll('.bha-block__queue').length }));
      await shot(page, '05-reserved-bar-empty');
      await page.close();
    }
    // 06 빈사 전투 체력
    {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(`B: ${e.message.slice(0, 200)}`));
      await seed(page, srv.url, { dying: true });
      await enterTestBattle(page, false);
      await wait(400);
      C.dyingBattle = await page.evaluate(() => {
        const s = window.__bhaCombat;
        const row = document.querySelector('.bha-v2hp [aria-label="내 체력"]')?.closest('.bha-v2hp');
        return { engineMax: Math.round(s.player.maxHp), hp: Math.round(s.player.hp), shownMult: s.params.playerHpShown ?? null, text: row?.textContent ?? null, cap: !!row?.querySelector('.bha-gauge__cap') };
      });
      await shot(page, '06-dying-battle-hp');
      await page.close();
    }
    // 07 빈사 원정 걷기 체력
    {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(`C: ${e.message.slice(0, 200)}`));
      await seed(page, srv.url, { exp: true, dying: true });
      await wait(800);
      C.dyingWalk = await page.evaluate(() => {
        const m = document.querySelector('[data-gauge="hp"], .bha-meter--player');
        return { value: m?.textContent ?? null, cap: !!document.querySelector('.bha-meter__cap'), screen: document.querySelector('[data-screen]')?.getAttribute('data-screen') ?? null };
      });
      await shot(page, '07-dying-walk-hp');
      await page.close();
    }
  } catch (e) {
    proof.errors.push(String((e && e.stack) || e).slice(0, 600));
  } finally {
    await browser.close();
    srv.stop();
  }
  // 02~04 묶음: 준비 · 타격 · 돌아옴 세 칸을 가로로 (칸마다 1배 그대로)
  for (const k of ['02', '03', '04']) {
    const name = { '02': '02-bara-windup-hit-return', '03': '03-jo-windup-hit-return', '04': '04-gyo-windup-hit-return' }[k];
    const parts = ['windup', 'hit', 'back'].map((p) => path.join(TMP, `${k}-${p}.png`));
    if (!parts.every((p) => fs.existsSync(p))) continue;
    try {
      execFileSync('python3', ['-I', '-c', 'import sys\nfrom PIL import Image\nims=[Image.open(p) for p in sys.argv[2:]]\nw=sum(i.width for i in ims)+8*(len(ims)-1)\nout=Image.new("RGB",(w,max(i.height for i in ims)),(20,18,16))\nx=0\nfor i in ims:\n    out.paste(i,(x,0)); x+=i.width+8\nout.save(sys.argv[1])', path.join(OUT, `${name}.png`), ...parts]);
      proof.shots.push(`${name}.png`);
    } catch (e) {
      proof.errors.push(`묶음 ${k}: ${String(e).slice(0, 200)}`);
    }
  }
  fs.rmSync(TMP, { recursive: true, force: true });
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  console.log(JSON.stringify(proof, null, 2));
})();
