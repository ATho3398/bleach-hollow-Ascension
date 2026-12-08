// C.696 proof (GDD 13-4 — 사용자 2026-12-08 "이거 포식 4개 설명할 때, 4번만 위치 살짝 오른쪽으로 이동되거든? 4번째도 1~3번 설명하는 위치에 맞춰서 배치"): 1배 PC 844×390.
// 새 캐릭터 튜토리얼 → 첫 흡수 화면 안내: 갈래 설명 4장(포식·속성 포식·능력치 포식·놓아주기)의 카드 x 위치·첫 포식 창 x 위치를 proof.json 에 남긴다
// 실행: node scripts/c696-proof.cjs [저장 폴더]   (C276_URL 이 있으면 그 서버)
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');

const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'docs/captures/c696'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer();
  const browser = await chromium.launch();
  const proof = { shots: [], errors: [], cards: [] };
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => proof.errors.push(e.message));
  try {
    await page.goto(srv.url);
    await page.evaluate(() => localStorage.clear());
    await page.goto(srv.url);
    await wait(1200);
    await page.getByRole('button', { name: '새로 시작' }).click();
    await wait(300);
    await page.locator('.bha-slot').first().click();
    await page.getByRole('button', { name: '확인' }).click();
    await wait(300);
    await page.locator('.bha-species__card').nth(Number(process.env.FI ?? 0)).click();
    await wait(300);
    const yes = page.getByRole('button', { name: '네', exact: true });
    if (await yes.count()) await yes.first().click();
    await wait(400);
    await page.locator('.bha-ident__gender').nth(0).click();
    await page.locator('[data-ident="done"]').click();
    await wait(2500);
    // 첫 흡수 안내가 뜰 때까지 튜토리얼 진행 (카드가 가리키는 대상 · 카드 버튼 · 갈림길 카드 · 진행 버튼)
    for (let i = 0; i < 600; i++) {
      const at = await page.evaluate(() => document.querySelector('.bha-tut')?.dataset.tutorial ?? null);
      if (at === 'first-absorb') break;
      await page.evaluate(() => {
        const vis = (e) => e && e.getClientRects().length > 0 && !e.disabled;
        const tut = [...document.querySelectorAll('.bha-tut')].pop();
        if (tut) {
          const sel = tut.dataset.devOnly;
          if (sel) {
            const all = [...document.querySelectorAll(sel)].filter(vis);
            if (/block\./.test(sel)) { for (const c of all) c.dispatchEvent(new CustomEvent('bha-press')); if (all.length) return; }
            if (all[0]) return all[0].click();
          }
          const nb = [...tut.querySelectorAll('.bha-tut__card button')].filter(vis).filter((b) => !/이전|건너뛰기/.test(b.textContent)).pop();
          if (nb) return nb.click();
        }
        const card = document.querySelector('.bha-mazecard');
        if (card) return card.click();
        const b = [...document.querySelectorAll('.bha-lcd button')].filter(vis).find((x) => /^(확인|계속|닫기|흡수하러 가기|포식하러 가기|결과 보기|챙긴다|받기)/.test(x.textContent.trim()));
        if (b) b.click();
      });
      await wait(350);
    }
    // 첫 카드(갈래 소개) → 다음 → 갈래 설명 4장
    const card = () => page.evaluate(() => {
      const c = document.querySelector('.bha-tut__card');
      const app = document.querySelector('.bha-lcd .bha-app');
      const lcd = document.querySelector('.bha-lcd').getBoundingClientRect();
      const r = c?.getBoundingClientRect();
      return { title: c?.querySelector('.bha-tut__title, h2, b')?.textContent?.trim() ?? '', x: r ? Math.round(r.left - lcd.left) : null, w: r ? Math.round(r.width) : null, y: r ? Math.round(r.top - lcd.top) : null, tail: c ? getComputedStyle(c).getPropertyValue('--tail').trim() : '', appX: app ? Math.round(app.getBoundingClientRect().left - lcd.left) : null };
    });
    const next = () => page.locator('.bha-tut__card button').filter({ hasText: '다음' }).last().click();
    await wait(800);
    await next();
    for (let k = 0; k < 4; k++) {
      await wait(900);
      const c = await card();
      proof.cards.push(c);
      const name = `0${k + 1}-mode-${k + 1}`;
      await page.screenshot({ path: path.join(OUT, `${name}.png`) });
      proof.shots.push(`${name}.png`);
      if (k < 3) await next();
    }
    proof.sameX = proof.cards.every((c) => c.x === proof.cards[0].x);
    proof.sameAppX = proof.cards.every((c) => c.appX === proof.cards[0].appX);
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
