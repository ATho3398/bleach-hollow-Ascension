// 착용 화면 네 개(장비·각인·펫·블록) 실측 (GDD 9-3, 844×390 호로·사신): ① 카드·칸의 배지·숫자·그림·이름 상자가 서로 겹치거나 카드 밖으로 나가는 곳 0 · 목록 두 줄이 온전히
// ② 위에 뜬 창(강화·합성·상세·비교…)을 Esc·폰 뒤로·기기 ◀ 로 닫으면 그 창만 닫히고 원래 화면이 남는지. 실행: node scripts/wear-overlap-proof.cjs <저장 폴더> [layout|close]
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('./c276-proof.cjs');
const { seed, load, SCREENS, wait } = require('./wear-pick-proof.cjs');
const OUT = process.argv[2] || 'docs/captures/wear-overlap', ONLY = process.argv[3];
const audit=(p)=>p.evaluate(()=>{
 const root=[...document.querySelectorAll('.bha-equip-page')].at(-1);
 const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0;};
 const text=(e)=>{const g=document.createRange();g.selectNodeContents(e);const fs=parseFloat(getComputedStyle(e).fontSize);return [...g.getClientRects()].map(r=>{const m=(r.top+r.bottom)/2;return {left:r.left,right:r.right,top:m-fs/2,bottom:m+fs/2};}).reduce((a,r)=>a?{l:Math.min(a.l,r.left),t:Math.min(a.t,r.top),r:Math.max(a.r,r.right),b:Math.max(a.b,r.bottom)}:{l:r.left,t:r.top,r:r.right,b:r.bottom},null);};
 const box=(e)=>{const r=e.getBoundingClientRect();return {l:r.left,t:r.top,r:r.right,b:r.bottom};};
 const out=[];let n=0,cards=0;
 for(const c of root.querySelectorAll('.bha-itemcard,.bha-eqslot')){cards++;
  const R=c.getBoundingClientRect(),parts=[];
  for(const e of c.querySelectorAll('.bha-itemcard__badge,.bha-eqslot__on'))parts.push([e.className.split(' ').pop(),box(e)]);
  for(const e of c.querySelectorAll('.bha-itemcard__nums>b,.bha-itemcard__power,.bha-itemcard__name,.bha-itemcard__foot,.bha-eqslot__name,.bha-eqslot__plus,.bha-blkslot__share,.bha-blkslot__no')){const b=text(e);if(b){parts.push([e.className||'num',b]);const o=box(e);if(e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).overflow==='hidden')out.push(`${c.title||c.getAttribute('aria-label')} 줄임 ${e.textContent}`);}}
  for(const e of c.querySelectorAll(':scope>.bha-eldot'))parts.push(['dot',box(e)]);
  const area=c.querySelector('.bha-itemcard__art');const arts=[...c.querySelectorAll('.bha-btile,.bha-icon,img,canvas')].filter(e=>vis(e)&&!e.closest('.bha-itemcard__power,.bha-itemcard__badge')&&!(e.closest('.bha-btile')&&!e.matches('.bha-btile')));
  for(const e of arts){let b=box(e);if(e.matches('img')){const h=(area||e.parentElement).getBoundingClientRect();b={l:Math.max(b.l,h.left),t:Math.max(b.t,h.top),r:Math.min(b.r,h.right),b:Math.min(b.b,h.bottom)};}const h=(area||e.parentElement).getBoundingClientRect();if(!e.matches('img')&&area&&(b.t<h.top-.6||b.b>h.bottom+.6||b.l<h.left-.6||b.r>h.right+.6))out.push(`${c.getAttribute('aria-label')} 그림 잘림 ${Math.round(b.b-b.t)}/${Math.round(h.height)}`);parts.push(['art',b]);}
  for(const [k,b] of parts)if(b.l<R.left-.6||b.r>R.right+.6||b.t<R.top-.6||b.b>R.bottom+.6)out.push(`${c.title||c.getAttribute('aria-label')} 밖 ${k} ${[b.l-R.left,R.right-b.r,b.t-R.top,R.bottom-b.b].map(x=>x.toFixed(1))}`);
  for(let i=0;i<parts.length;i++)for(let j=i+1;j<parts.length;j++){const [a,x]=parts[i],[b,y]=parts[j];if(a==='art'&&b==='art')continue;n++;const w=Math.min(x.r,y.r)-Math.max(x.l,y.l),h=Math.min(x.b,y.b)-Math.max(x.t,y.t);if(w>.6&&h>.6)out.push(`${c.title||c.getAttribute('aria-label')} 겹침 ${a}×${b} ${w.toFixed(1)}x${h.toFixed(1)}`);}
 }
 const g=root.querySelector('.bha-itemgrid');const G=g.getBoundingClientRect();const arrow=[...g.parentElement.querySelectorAll(':scope>.bha-more')].find(e=>!e.hidden&&e.className.includes('down'));
 const limit=arrow&&getComputedStyle(arrow).backgroundColor!=='rgba(0, 0, 0, 0)'?arrow.getBoundingClientRect().top:G.bottom;
 const tops=[...new Set([...g.querySelectorAll('.bha-itemcard')].map(c=>Math.round(c.getBoundingClientRect().bottom)))].sort((a,b)=>a-b);
 for(const e of root.querySelectorAll('.bha-itemtab,.bha-eqright__head,.bha-eqfoot *,.bha-eqcol__cap'))if(e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline')out.push(`줄 잘림 ${e.className} ${e.textContent}`);
 return {cards,pairs:n,rows:tops.filter(b=>b<=limit+.6).length,of:tops.length,rowBottoms:tops.slice(0,3),limit:Math.round(limit),art:Math.round(Math.min(...[...g.querySelectorAll('.bha-itemcard__art')].map(a=>a.getBoundingClientRect().height))),bad:out};
});
const st=(p)=>p.evaluate(()=>({dlg:[...document.querySelectorAll('.bha-itemdialog,.bha-wpmodal,.bha-confirm')].map(d=>d.dataset.itemDialog||d.className),wear:[...document.querySelectorAll('[data-wear-page]')].map(d=>d.dataset.wearPage),bag:!!document.querySelector('.bha-chest-page')}));
const CLOSE={esc:p=>p.keyboard.press('Escape'),back:p=>p.evaluate(()=>history.back()),dev:p=>p.locator('.bha-dev__btn--back').first().click()};
const CASES=[
  ['engrave','각인 강화',p=>p.locator('[data-act="engrave-enhance"]').click()],
  ['engrave','각인 합성',p=>p.locator('[data-act="engrave-fuse-open"]').click()],
  ['engrave','부위 강화',p=>p.locator('[data-wear-page] .bha-eqslot.is-fixed').first().click()],
  ['engrave','각인 상세',p=>p.locator('[data-wear-page] .bha-itemcard').last().click()],
  ['engrave','각인 비교',async p=>{await p.locator('[data-wear-page] .bha-itemcard:not(.is-worn)').first().click();await wait(300);await p.locator('.bha-itemdialog [data-act="compare"]').click();},1],
  ['pet','펫 강화',p=>p.locator('[data-act="pet-enhance"]').click()],
  ['pet','고정 특성',p=>p.locator('[data-wear-page] .bha-eqslot.is-fixed').first().click()],
  ['pet','고정 특성→펫 강화',async p=>{await p.locator('[data-wear-page] .bha-eqslot[data-pet-up-row="atk"]').click();await wait(300);await p.locator('.bha-itemdialog [data-act="pet-enhance"]').click();}],
  ['pet','특성 상세',p=>p.locator('[data-wear-page] .bha-itemcard').last().click()],
  ['pet','특성 비교',async p=>{await p.locator('[data-wear-page] .bha-itemcard:not(.is-worn)').first().click();await wait(300);await p.locator('.bha-itemdialog [data-act="compare"]').click();},1],
  ['pet','노말 판매',p=>p.locator('[data-act="pet-trait-sell"]').click()],
  ['gear','장비 상세',p=>p.locator('.bha-chest-page .bha-itemcard').last().click()],
  ['gear','장비 비교',async p=>{await p.locator('.bha-chest-page .bha-itemcard:not(.is-worn)').first().click();await wait(300);await p.locator('.bha-itemdialog [data-act="compare"]').click();},1],
  ['gear','자동 착용',p=>p.locator('.bha-chest-page .bha-eqfoot .bha-btn--primary').click()],
  ['block','블록 상세',p=>p.locator('.bha-eqfoot [data-act="detail"]').click()],
  ['block','메인 칸',p=>p.locator('.bha-blkslot--main').click()],
];
const seedBlocks=(p,f)=>p.evaluate(async(f)=>{const sl=await import('/src/saveSlots.ts'),tm=await import('/src/engine/testMode.ts'),ab=await import('/src/engine/absorb/index.ts'),kit=await import('/src/game/kit.ts'),tr=await import('/src/data/traits/index.ts').catch(()=>null);
     const st=tm.testStorage(localStorage),s=tm.newTestSave(f,Date.now());s.name='검수';s.gender='male';s.help.tutorialSeen=true;for(const k of Object.keys(s.help.guides||{}))s.help.guides[k]='done';
     s.evolution.tierIndex=3;s.evolution.formId=f==='hollow'?'t4:fire:physical':'t4:water:physical';s.build=ab.newBuild();s.shared.blankBlock=Date.now();kit.syncTrackFormMain(s);
     const ids=['water','fire','earth','thunder'].flatMap(e=>['a','b','c'].map(k=>`t-${e}-${k}`)).concat(['t-blood','t-poison','t-kyo','boss-sand-maw','boss-canyon-king','boss-forest-lord']);
     for(const id of ids)ab.gainTrait(s.build,id,'owned');for(const k of ['water','fire','earth','thunder','blood','poison','kyo','void'])s.build.enhance[k]=100;sl.writeSlotSave(st,s,1);sl.touchSlot(st,1,Date.now());},f);
SCREENS.block = { open: async (p) => { await SCREENS.gear.open(p); await p.locator('.bha-chest-page [role="tab"][data-tab="slots"]').first().click(); await wait(700); }, slots: [] };
const start = async (b, url, f, n, bad) => {
  const p = await b.newPage({ viewport: { width: 844, height: 390 } });
  p.on('pageerror', (e) => bad.push(`오류 ${f} ${n} ${e.message}`));
  await seed(p, url, f);
  if (n === 'block') { await seedBlocks(p, f); await load(p, url); }
  await SCREENS[n].open(p);
  return p;
};
const layout = async (b, url, f, n, bad) => {
  const p = await start(b, url, f, n, bad);
  const say = async (t) => { const r = await audit(p); if (r.bad.length || r.rows < Math.min(2, r.of)) bad.push(`${f} ${n} ${t} ${JSON.stringify(r)}`); console.log(f, n, t, `카드·칸 ${r.cards} 짝 ${r.pairs} 온전한 줄 ${r.rows}/${r.of} 문제 ${r.bad.length}`); };
  if (n === 'block') {
    await p.locator('[data-item="boss-forest-lord"]').click(); await wait(300); await say('보스 고름');
    await p.locator('.bha-eqfoot [data-act="equip"]').click(); await wait(400); await p.locator('.bha-blkslot[data-slot="2"]').click(); await p.locator('[data-item="t-water-c"]').click();
  } else await p.locator(`.bha-eqslot[data-slot="${SCREENS[n].slots[1]}"]`).last().click();
  await wait(500); await say('첫 화면'); await p.screenshot({ path: `${OUT}/${n}-${f}.png` });
  await p.locator('.bha-equip-page').last().locator('.bha-itemgrid').evaluate((g) => { g.scrollTop = 9999; }); await wait(400); await say('목록 끝');
  await p.close();
};
const closing = async (b, url, f, n, bad) => {
  const p = await start(b, url, f, n, bad);
  let ok = 0;
  for (const [, name, go, deep] of CASES.filter((x) => x[0] === n)) for (const k of Object.keys(CLOSE)) {
    try {
      const was = await st(p); await go(p); await wait(350); const mid = await st(p); await CLOSE[k](p); await wait(400); const end = await st(p);
      if (mid.dlg.length === (deep ? 2 : 1) && end.dlg.length === mid.dlg.length - 1 && JSON.stringify(end.wear) === JSON.stringify(was.wear) && end.bag) ok++;
      else bad.push(`${f} ${n} ${name} ${k} ${JSON.stringify([was, mid, end])}`);
      for (let i = 0; i < 3 && (await st(p)).dlg.length; i++) { await p.keyboard.press('Escape'); await wait(250); }
    } catch (e) { bad.push(`${f} ${n} ${name} ${k} ${e.message.slice(0, 200)}`); await p.goto('about:blank'); await seed(p, url, f); await SCREENS[n].open(p); }
  }
  console.log(f, n, '창 닫기 정상', ok);
  await p.close();
};
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await startServer(), b = await chromium.launch(), bad = [];
  const each = (fn) => ['hollow', 'shinigami'].flatMap((f) => ['gear', 'engrave', 'pet', 'block'].map((n) => fn(b, srv.url, f, n, bad).catch((e) => bad.push(`${f} ${n} ${e.message.slice(0, 300)}`))));
  await Promise.all([...(ONLY !== 'close' ? each(layout) : []), ...(ONLY !== 'layout' ? each(closing) : [])]);
  await b.close(); srv.stop();
  console.log(bad.length ? bad.join('\n') : '문제 0');
})();
