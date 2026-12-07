// C.682 proof (GDD 14-4 v6.410 — 사용자 2026-12-07 "캐릭 첨만들고 튜토 이후에 뒤로가기키가 안먹네 … 함 껏다 켜야 먹어"): 1배 PC 844×390.
// 이 기기에서 튜토리얼을 마친 기록 → 새 슬롯 → 안내 카드가 뜬 뒤 [튜토리얼 건너뛰기] → 방(1) → 가방 열고 기기 ◀(2) · Esc · Backspace · 폰 뒤로
// 실행: U=<서버 주소> TAG=before|after node scripts/c682-proof.cjs [저장 폴더]   (고치기 전 빌드 = before, 지금 = after)
const { chromium } = require('playwright');
const OUT = require('path').resolve(process.argv[2] || require('path').join(__dirname, '..', 'docs/captures/c682'));
require('fs').mkdirSync(OUT, { recursive: true });
const { newGame } = require('./c276-proof.cjs');
const URL=process.env.U||'http://localhost:5199/'; const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:844,height:390},isMobile:!!process.env.TOUCH,hasTouch:!!process.env.TOUCH}); const page=await ctx.newPage();
  page.on('pageerror',e=>console.log('ERR',e.message));
  await page.goto(URL); await page.evaluate(()=>localStorage.clear());
  await page.evaluate(async()=>{ const s=await import('/src/saveSlots.ts'); s.markTutorialDoneHere(localStorage); });
  // newGame clears storage → set flag again after clear: replicate newGame steps without clear
  await page.goto(URL); await wait(1200);
  await page.getByRole('button', { name: '새로 시작' }).click(); await wait(300);
  await page.locator('.bha-slot').first().click(); await page.getByRole('button', { name: '확인' }).click(); await wait(300);
  await page.locator('.bha-species__card').nth(0).click(); await wait(300);
  const yes = page.getByRole('button', { name: '네', exact: true }); if (await yes.count()) await yes.first().click(); else await page.getByRole('button', { name: '시작', exact: true }).click();
  await wait(300); await page.locator('[data-ident="name"]').fill('시험'); await page.locator('.bha-ident__gender').nth(0).click(); await page.getByRole('button',{name:'시작',exact:true}).click().catch(()=>{});
  await wait(3000);
  const H=()=>page.evaluate(()=>({nav:document.documentElement.dataset.bhaNav, L:document.documentElement.dataset.bhaLayers, tut:document.querySelectorAll('.bha-tut').length, dl:document.querySelectorAll('[data-dev-layer]').length}));
  console.log('start', JSON.stringify(await H()));
  for (let i=0;i<20 && !(await page.locator('[data-tut-skip]').count());i++) await wait(500);
  for (let i=0;i<20 && !(await page.locator('.bha-tut[data-dev-layer]').count());i++) await wait(400);
  await page.locator('[data-tut-skip]').first().click(); await wait(600);
  await page.getByRole('button',{name:'건너뛰기',exact:true}).last().click(); await wait(2500);
  for (let i=0;i<4;i++) await page.locator('[data-dev-layer] button').filter({hasText:/^(확인|닫기|나중에)$/}).first().click({timeout:400}).catch(()=>{});
  console.log('after skip', JSON.stringify(await H()));
  await page.screenshot({path:require('path').join(OUT, `${process.env.TAG||'after'}-1-after-skip.png`)});
  for (const how of ['back','esc','bksp','pop']) {
    await page.locator('[data-prop=chest]').click(); await wait(900);
    const a=await H();
    if (how==='back') await page.locator('.bha-dev__btn--back').first().click(); else if (how==='esc') await page.keyboard.press('Escape'); else if (how==='bksp') await page.keyboard.press('Backspace'); else await page.evaluate(()=>history.back());
    await wait(1000);
    console.log(how, a.nav, '->', JSON.stringify(await H()));
    if (how==='back') await page.screenshot({path:require('path').join(OUT, `${process.env.TAG||'after'}-2-chest-then-back.png`)});
    for (let k=0;k<3 && (await H()).nav!=='room';k++){ await page.evaluate(()=>{ for (const e of document.querySelectorAll('.bha-lcd [data-space-back], .bha-lcd button')) if (/돌아가기|방으로/.test(e.textContent)) { e.click(); break; } }); await wait(800);} 
  }
  await b.close();
})();
