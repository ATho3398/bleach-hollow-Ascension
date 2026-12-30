// 블록 그림 시트 (GDD 7-6, C.998): 배정한 모든 블록을 실제 칸 크기(전투 62 · 장착 31 · 모험 20)로 한 장에 모아 캡처. 실행: OUT=c<번호> node scripts/block-icons/sheet.cjs
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('../c276-proof.cjs');
const OUT = path.resolve(__dirname, '../../docs/captures', process.env.OUT || 'block-icons');
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const srv = await startServer();
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 2 });
  await page.goto(`${srv.url}?test=1`);
  const res = await page.evaluate(async (map) => {
    const [F, art, tile, tr, fb, evo] = await Promise.all(['/src/data/factions/index.ts', '/src/ui/blockArt.ts', '/src/ui/bha/blockTile.ts', '/src/data/traits/index.ts', '/src/engine/evolution/formBlock.ts', '/src/data/evolution/index.ts'].map((p) => import(p)));
    const { v2AttackKind } = await import('/src/ui/bha/v2/battle.ts');
    const box = document.createElement('div');
    box.className = 'bha-root'; box.id = 'sheet';
    box.style.cssText = 'position:absolute;left:0;top:0;width:1500px;height:auto;z-index:99999;background:var(--bha-bg-1);padding:10px;overflow:visible;transform:none';
    document.body.replaceChildren(box);
    document.documentElement.style.overflow = document.body.style.overflow = 'visible';
    const text = [];
    for (const f of F.FACTIONS) {
      const cells = [];
      for (const t of tr.TRAITS.filter((t) => t.kind === 'skill' && t.role === 'attack')) cells.push([t.boss ? tr.traitName(t.id, f.id) : tr.traitNameWithElement(t.id, f.id), v2AttackKind(t.element), art.traitBlockArt(f, t.id)]);
      const forms = [...Object.keys(map.forms), ...Object.keys(map.phys).map((e) => `t4:${e}:physical`), 't4:kyo:mixed'];
      for (const id of forms) { const m = fb.formMainTraitId(id, f.id); if (m) cells.push([fb.formBlockOfTrait(id, f.id, m)?.name ?? id, v2AttackKind(tr.getTrait(m).element), art.traitBlockArt(f, m, id)]); }
      for (const form of evo.formsOfTier(4)) { const r = evo.formRelease(form, f.id); if (r) cells.push([`해방 ${r.name}`, 'release', r.blockArt]); }
      const h = document.createElement('h3'); h.textContent = `${f.name} ${cells.length}칸`; h.style.cssText = 'margin:6px 0;font-size:16px;color:var(--bha-text-1)';
      const grid = document.createElement('div'); grid.style.cssText = 'display:grid;grid-template-columns:repeat(12,1fr);gap:8px 4px';
      for (const [name, kind, key] of cells) {
        const c = document.createElement('div'); c.style.cssText = 'font-size:11px;text-align:center;color:var(--bha-text-1)';
        const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:3px;align-items:end;justify-content:center';
        row.append(...['md', 'sm', 'xs'].map((s) => tile.blockTileEl(kind, key, s, name)));
        c.append(row, name); grid.append(c);
        if (!row.querySelector('img')) text.push(`${f.name} ${name}`);
      }
      box.append(h, grid);
    }
    await Promise.all([...box.querySelectorAll('img')].map((i) => i.decode()));
    return { text, broken: [...box.querySelectorAll('img')].filter((i) => !i.naturalWidth).length };
  }, JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../src/data/blockArtMap.json'), 'utf8')));
  await page.locator('#sheet').screenshot({ path: path.join(OUT, 'sheet.png') });
  console.log('글자로 남은 블록:', res.text.join(' · '), '\n깨진 그림:', res.broken);
  await browser.close(); srv.stop();
})();
