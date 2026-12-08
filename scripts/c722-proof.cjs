// C.722 proof: ① 적 미니 얼굴 = 가면(얼굴) 전체 — 모든 적 40px 칸 바둑판(왼쪽 = 실제 칸, 오른쪽 = 원본 그림) ② 스테이지 창 첫 클리어 보상 받은 칸 = 덮개 + '수령'.
// 고치기 전(C722_BEFORE = 옛 커밋 vite 주소)·고친 뒤(C722_AFTER) 같은 순서. PC 844×390 1배(바둑판만 넓은 창).
// 실행: C722_BEFORE=http://localhost:5391/ C722_AFTER=http://localhost:5390/ node scripts/c722-proof.cjs [저장 폴더]
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c722'));
const RUNS = [['before', process.env.C722_BEFORE || 'http://localhost:5391/'], ['after', process.env.C722_AFTER || 'http://localhost:5390/']];
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** 테스트 세이브 — 1-1 일반 깸 + 영옥 받음 */
async function seed(page, url, faction) {
  await page.goto(`${url}?test=1`);
  await page.evaluate(() => localStorage.clear());
  await page.evaluate(async (fac) => {
    const tm = await import('/src/engine/testMode.ts');
    const slots = await import('/src/saveSlots.ts');
    const adv = await import('/src/data/adventure/index.ts');
    const store = tm.testStorage(localStorage);
    const now = Date.now();
    const s = tm.newTestSave(fac, now);
    s.name = '시험'; s.gender = 'male'; s.help.tutorialSeen = true;
    s.adventure.cleared[adv.FIRST_STAGE_ID] = 2;
    s.adventure.jadeTaken[adv.FIRST_STAGE_ID] = 2;
    slots.writeSlotSave(store, s, 1);
    slots.touchSlot(store, 1, now);
  }, faction);
  await page.goto(`${url}?test=1`);
  await wait(1500);
  const cont = page.getByRole('button', { name: '이어하기' });
  if (await cont.count()) await cont.click({ timeout: 5000 });
  await wait(2500);
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: /^(확인|닫기|건너뛰기)$/ }).first().click({ timeout: 300 }).catch(() => {});
}

async function stagePanel(page) {
  await page.locator('.bha-prop--outside').first().click(); await wait(900);
  await page.locator('.bha-worldmap [data-place="adventure"]').first().click(); await wait(1800);
  await page.locator('.bha-chmap__node').filter({ hasText: '1-1' }).first().click().catch(() => {}); await wait(800);
  return page.evaluate(() => {
    const r = (s) => document.querySelector(s)?.getBoundingClientRect();
    const rew = r('.bha-chmap__reward'); const foes = r('.bha-chmap__foes');
    const badge = r('.bha-chmap__taken');
    return {
      takenCover: [...document.querySelectorAll('.bha-chmap__reward .bha-rewards__taken')].map((n) => n.textContent),
      oldBadge: badge ? { right: Math.round(badge.right), bottom: Math.round(badge.bottom), rewRight: Math.round(rew.right), rewBottom: Math.round(rew.bottom), foesLeft: Math.round(foes.left) } : null,
      faces: document.querySelectorAll('.bha-chmap__foes .bha-foeface img').length,
    };
  });
}

async function faceSheet(page, url, file) {
  await page.goto(url); await wait(2500);
  const n = await page.evaluate(async () => {
    const { enemyFaceBox } = await import('/src/ui/enemyFace.ts');
    const { ENEMIES } = await import('/src/data/enemies/index.ts');
    const { BOSSES } = await import('/src/data/bosses/index.ts');
    const { foeArtOf } = await import('/src/ui/bha/battle.ts');
    const ids = [...ENEMIES.map((e) => e.id), ...BOSSES.map((x) => x.id)].filter((id) => foeArtOf(id)?.src);
    const root = document.createElement('div');
    root.className = document.querySelector('.bha-root')?.className || 'bha-root bha-hollow';
    root.style.cssText = 'position:fixed;left:0;top:0;width:844px;height:390px;box-sizing:border-box;z-index:99999;background:#222;display:grid;grid-template-columns:repeat(8,104px);gap:2px 2px;padding:4px;align-content:start;overflow:hidden';
    for (const id of ids) {
      const c = document.createElement('div');
      c.style.cssText = 'display:flex;flex-direction:column;align-items:center;font:8px sans-serif;color:#ddd';
      const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:2px';
      const cell = document.createElement('div'); cell.className = 'bha-foefaces__cell'; cell.append(enemyFaceBox(id, 'bha-foefaces__art'));
      const full = document.createElement('img'); full.src = foeArtOf(id).src; full.style.cssText = 'width:40px;height:40px;object-fit:contain;image-rendering:pixelated;background:#333';
      row.append(cell, full);
      const t = document.createElement('span'); t.textContent = id;
      c.append(row, t); root.append(c);
    }
    document.body.append(root);
    return ids.length;
  });
  await wait(1200);
  await page.screenshot({ path: path.join(OUT, file) });
  return n;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], facts: {} };
  for (const [when, url] of RUNS) {
    for (const fac of when === 'before' ? ['hollow'] : ['hollow', 'shinigami']) {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(`${when}-${fac}: ${e.message}`));
      try {
        await seed(page, url, fac);
        proof.facts[`${when}-${fac}-stage`] = await stagePanel(page);
        const f = `${when}-stage-${fac}.png`; await page.screenshot({ path: path.join(OUT, f) }); proof.shots.push(f);
        if (fac === 'hollow') {
          proof.facts[`${when}-sheetEnemies`] = await faceSheet(page, url, `${when}-faces-all.png`);
          proof.shots.push(`${when}-faces-all.png`);
        }
      } catch (e) { proof.errors.push(`${when}-${fac}: ${String((e && e.stack) || e)}`); }
      await page.close();
    }
  }
  fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
  await browser.close();
  console.log(JSON.stringify(proof, null, 2));
})();
