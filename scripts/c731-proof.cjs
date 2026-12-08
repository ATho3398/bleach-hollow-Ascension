// C.731 proof (GDD 6-17 자동 진행 ② 자동 블록): 1배 PC 844×390.
// 01 자동 진행 설정 창의 '자동 블록' 켜기/끄기 줄 · 02 자동 진행 전투 중 내 블록 3체인을 쓰는 순간(.is-chain3 플래시)
// 실행: node scripts/c731-proof.cjs [저장 폴더]   (C276_URL 이 있으면 그 서버)
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const { seedSave } = require('./back-audit.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c731'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], facts: {} };
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => proof.errors.push(e.message));
  const shot = async (name, delay = 400) => { await wait(delay); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); proof.shots.push(`${name}.png`); };
  const q = await seedSave(page, srv.url, 'full');
  try {
    await page.goto(`${srv.url}${q}`);
    await page.getByRole('button', { name: '이어하기' }).first().click({ timeout: 6000 });
    await page.waitForFunction(() => document.documentElement.dataset.bhaNav === 'room', null, { timeout: 8000 });
    await wait(1000);
    for (let i = 0; i < 4; i++) await page.locator('[data-dev-layer] button').filter({ hasText: /^(확인|닫기|나중에)$/ }).first().click({ timeout: 400 }).catch(() => {});
    await page.evaluate(() => document.querySelectorAll('.bha-toast').forEach((t) => t.remove()));
    await page.locator('[data-prop=outside]').click();
    await wait(900);
    await page.locator('[data-place=adventure]').click();
    await wait(2300);
    await page.locator('[data-stage="1-1"]').first().click();
    await wait(700);
    await page.getByRole('button', { name: '출발 준비' }).last().click();
    await wait(1200);
    await page.locator('[data-auto-start]').click();
    await wait(700);
    const line = page.locator('[data-auto-blocks]');
    proof.facts.autoBlocksLine = { count: await line.count(), text: (await line.textContent())?.trim(), checked: await line.getAttribute('aria-checked') };
    await line.click();
    proof.facts.afterToggleOff = await line.getAttribute('aria-checked');
    await line.click();
    proof.facts.afterToggleOn = await line.getAttribute('aria-checked');
    await shot('01-auto-blocks-switch');
    await page.locator('[data-dev-layer] button').filter({ hasText: /^진행$/ }).click();
    // 자동 진행 전투에서 3체인 순간: 전투가 시작되면 테스트 모드 훅(__bhaCombat)으로 바 끝에 '내 블록'(진화체 속성 장착 공격 블록) 3개를 붙여 둔다 —
    // 쓰는 것은 자동 조종(createAutoPilot)이 사람 누름과 같은 입력으로 (결과 창은 첫 버튼으로 넘김)
    let got = false;
    for (let i = 0; i < 120 && !got; i++) {
      const placed = await page.evaluate(() => {
        const c = window.__bhaCombat;
        if (!c || c.status !== 'playing' || c.tick < 3 || c.__c731) return null;
        const els = c.params.playerElements.filter((e) => e !== 'normal');
        const atk = c.params.skills.filter((k) => k.role === 'attack' && k.id !== 'basic-skill');
        const sk = atk.find((k) => k.element && els.includes(k.element)) ?? atk[0];
        if (!sk) return null;
        c.__c731 = true;
        c.tray = c.tray.filter((b) => b.kind !== 'skill' || b.traitId !== sk.id || b.fixed).slice(0, Math.max(0, c.params.trayCapacity - 3));
        for (let k = 0; k < 3; k++) c.tray.push({ uid: 990000 + k + Math.floor(Math.random() * 1000) * 10, kind: 'skill', traitId: sk.id, family: sk.family ?? null, element: sk.element });
        return sk.id;
      });
      if (placed) proof.facts.placedMine = placed;
      got = await page.waitForFunction(() => !!document.querySelector('.is-chain3'), null, { timeout: 1000, polling: 'raf' }).then(() => true).catch(() => false);
      if (got) break;
      const ov = page.locator('.bha-battle-ov button').first();
      if (await ov.count()) await ov.click({ timeout: 300 }).catch(() => {});
    }
    proof.facts.chain3Seen = got;
    if (got) await shot('02-auto-chain3', 120);
    proof.facts.saveAutoBlocks = await page.evaluate(() => {
      for (const k of Object.keys(localStorage)) { try { const s = JSON.parse(localStorage.getItem(k)); if (s && 'autoBlocks' in s) return s.autoBlocks; } catch { /* */ } }
      return null;
    });
  } catch (e) {
    proof.errors.push(String(e.message).split('\n')[0]);
  } finally {
    await browser.close();
    srv.stop?.();
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof));
    process.exit(0);
  }
})();
