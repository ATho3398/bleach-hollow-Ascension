// C.606 proof (GDD 15-2 v6.318 — 만해 구상화 · 바스트로데 = 임시 아란칼 모델): 1배 844×390.
// ① 호로 4단계(바스트로데) 남·여 방 화면 = 아란칼 모델(arrancar-base / -f) ② 사신 4단계 수련장 = 승급 카드 이름 '만해 구상화'.
// 실행: node scripts/c606-proof.cjs <저장 폴더>
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c606'));
const PC = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function loadSave(page, url, fid, gender) {
  await page.goto(url); await wait(600);
  await page.evaluate(async ([fid, gender]) => {
    localStorage.clear();
    const g = await import('/src/game.ts');
    const tm = await import('/src/engine/testMode.ts');
    const gd = await import('/src/engine/gender.ts');
    gd.setActiveGender(gender);
    const s = g.newSaveData(fid, Date.now());
    s.name = '시험'; s.help.tutorialSeen = true; s.gender = gender;
    s.evolution.ev = { ...s.evolution.ev, atk: 40, aspd: 30 }; // 노력치 0 이면 실패형 — 보통 진화체로
    for (let t = 0; t < 3; t++) tm.testEvolveNext(s, 700 + t);
    if (fid === 'hollow') Object.assign(s.evolution, { formId: 't4:fire:mixed', formHistory: ['t2:base', 't3:fire', 't4:fire:mixed'], look: null }); // 보통 4단계 진화체(브라사)
    for (const id of Object.keys(s.help.guides ?? {})) s.help.guides[id] = 'done';
    for (const id of ['birth', 'home-intro', 'first-run', 'recover', 'first-run-room', 'first-absorb', 'tile-plan']) s.help.guides[id] = 'done';
    s.tiles.unlocked = true; s.shared.tradeCoins = 12345; s.shared.jade = 67;
    g.writeSave(localStorage, s);
  }, [fid, gender]);
  await page.goto(url); await wait(1200);
  await page.getByRole('button', { name: /이어하기/ }).first().click({ timeout: 5000 }).catch(() => {});
  await wait(1500);
  for (let i = 0; i < 4; i++) {
    await page.getByRole('button', { name: /^(건너뛰기|확인|닫기)$/ }).first().click({ timeout: 300 }).catch(() => {});
    await wait(300);
  }
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], checks: {} };
  try {
    for (const [gender, name] of [['male', '01-hollow-t4-male-room'], ['female', '02-hollow-t4-female-room']]) {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(e.message.slice(0, 200)));
      await loadSave(page, srv.url, 'hollow', gender);
      await wait(800);
      proof.checks[name] = await page.evaluate(() => {
        const imgs = [...document.querySelectorAll('img')].map((i) => i.getAttribute('src') || '').filter((s) => /arrancar|brute|char-hollow/.test(s));
        const rigs = [...document.querySelectorAll('[data-rig-look],[data-look]')].map((e) => e.getAttribute('data-rig-look') || e.getAttribute('data-look'));
        const lab = document.querySelector('.bha-room__name, .bha-nameplate, [class*="name"]');
        return { label: lab ? lab.textContent : null, imgs: [...new Set(imgs)].slice(0, 6), rigs: [...new Set(rigs)].slice(0, 6), text: (document.querySelector('.bha-room, main, body')?.textContent || '').includes('바스트로데') };
      });
      const file = `${name}.png`;
      await page.screenshot({ path: path.join(OUT, file) }); proof.shots.push(file);
      await page.close();
    }
    {
      const page = await browser.newPage(PC);
      page.on('pageerror', (e) => proof.errors.push(e.message.slice(0, 200)));
      await loadSave(page, srv.url, 'shinigami', 'male');
      await page.locator('.bha-prop[data-prop="altar"]').first().click({ timeout: 4000 }).catch((e) => proof.errors.push('altar ' + String(e).slice(0, 120)));
      await wait(1200);
      proof.checks.hall = await page.evaluate(() => {
        const c = document.querySelector('[data-hall="ascend"]');
        return { ascendCard: c ? c.textContent : null, old: document.body.textContent.includes('참백도 구상화') };
      });
      const file = '03-shinigami-hall-ascension-name.png';
      await page.screenshot({ path: path.join(OUT, file) }); proof.shots.push(file);
      await page.close();
    }
  } catch (e) { proof.errors.push(String(e && e.stack || e).slice(0, 400)); }
  finally {
    fs.writeFileSync(path.join(OUT, 'proof.json'), JSON.stringify(proof, null, 2));
    console.log(JSON.stringify(proof, null, 2));
    await browser.close(); srv.stop();
  }
})();
