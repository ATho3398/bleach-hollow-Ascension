// UI 전수조사 배치 검사 (C.770, 사용자 2026-12-09 "싹 전수조사해"). scripts/ui-audit.cjs 가 page.evaluate 로 부른다.
// 순수 DOM 측정 — 종족·화면을 모른다. 결과 = [{ kind, key, detail, rect }].
// 검사: ① 보이는 글자·아이콘·버튼끼리 겹침 ② 글자가 자기 상자(버튼·칩·카드) 밖으로 넘침·잘림(말줄임 아닌 것) ③ 화면(뷰포트) 밖
//       ④ 버튼 가운데를 다른 요소가 덮음(눌리지 않음) ⑤ 터치 영역 작음 ⑥ 투명·빈 요소가 클릭 가로챔 ⑦ 짧은 글자가 두 줄로 꺾임
// 세로 폰(기기 90° 회전)도 그대로 — 90° 회전은 사각형을 사각형으로 옮기므로 화면 좌표 그대로 잰다(크기 판정만 w·h 를 바꿔 본다).

function layoutInPage(cfg) {
  const MIN_TOUCH = cfg?.minTouch ?? 24;
  const out = [];
  const lcd = document.querySelector('.bha-lcd');
  if (!lcd) return out;
  const VW = innerWidth, VH = innerHeight;
  const ROT = !!document.querySelector('.bha-dev.is-rotated');
  const CTRL = 'button, a[href], input, select, textarea, summary, [role="tab"], [role="button"], [role="option"], [role="switch"], [data-dev-press]';
  const SKIP = '.bha-dev__side, .bha-testband, [data-audit-skip], .bha-toast, .bha-toasts';
  const csCache = new Map();
  const cs = (e) => { let s = csCache.get(e); if (!s) { s = getComputedStyle(e); csCache.set(e, s); } return s; };
  const bhaCls = (e) => [...(e.classList || [])].filter((c) => c.startsWith('bha-') && c !== 'bha-sel').slice(0, 2).join('.');
  const label = (e) => (e.getAttribute?.('aria-label') || e.textContent || e.getAttribute?.('alt') || '').replace(/\s+/g, ' ').trim().slice(0, 24);
  const keyOf = (e) => `${e.tagName.toLowerCase()}.${bhaCls(e) || bhaCls(e.parentElement || e) || '?'}|${label(e)}`;
  const R = (r) => ({ l: Math.round(r.left), t: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) });
  const push = (kind, e, detail, rect) => out.push({ kind, key: e ? keyOf(e) : '', detail, rect: rect ? R(rect) : null, path: e ? pathOf(e) : '' });
  const pathOf = (e) => {
    const parts = [];
    for (let p = e; p && p !== document.body && parts.length < 4; p = p.parentElement) { const c = bhaCls(p); if (c) parts.unshift(c.split('.')[0]); }
    const app = e.closest('.bha-app');
    return parts.join(' > ') + (app ? ` @${[...app.classList].filter((c) => c.startsWith('bha-')).join('.')}` : '');
  };

  /** 보이는가: hidden·display none·visibility hidden·조상 투명도 0 이면 아님 */
  const shownMemo = new Map();
  const shown = (e) => {
    if (shownMemo.has(e)) return shownMemo.get(e);
    let ok = true;
    if (e.closest(SKIP) || e.closest('[hidden]')) ok = false;
    else {
      const s = cs(e);
      if (s.visibility === 'hidden' || s.display === 'none' || e.getClientRects().length === 0) ok = false;
      else for (let p = e; p && p !== document.documentElement; p = p.parentElement) {
        const ps = cs(p);
        if (Number(ps.opacity) < 0.05 || ps.display === 'none') { ok = false; break; }
        // 뒤집힌 카드 뒷면(backface-visibility: hidden 인데 등을 돌린 면)은 안 보인다
        if (ps.backfaceVisibility === 'hidden') {
          let m = new DOMMatrix();
          for (let q = p; q && q !== document.documentElement; q = q.parentElement) { const t = cs(q).transform; if (t && t !== 'none') m = new DOMMatrix(t).multiply(m); }
          if (m.m33 < 0) { ok = false; break; }
        }
      }
    }
    shownMemo.set(e, ok);
    return ok;
  };

  /** 조상 overflow 로 잘린 뒤 보이는 사각형. scrollable = 스크롤로 닿는 상자는 창 자리로 옮김(잘림 판정용) */
  const clip = (e, r0, reachScroll) => {
    let x1 = r0.left, y1 = r0.top, x2 = r0.right, y2 = r0.bottom;
    let mode = cs(e).position;
    let clippedBy = null;
    let capW = r0.right - r0.left, capH = r0.bottom - r0.top; // 스크롤 창 크기로 줄인 '한 번에 볼 수 있는' 크기
    for (let p = e.parentElement; p && p !== document.documentElement; p = p.parentElement) {
      const s = cs(p);
      if (s.display === 'contents') continue;
      // 픽셀 스킨 계단 모서리(C.842): clip-path 는 위치 방식과 상관없이 자손 전부를 자기 상자로 자른다(삐져나온 배지·커서가 잘림)
      if (s.clipPath && s.clipPath !== 'none') {
        const pr = p.getBoundingClientRect();
        const b = [x1, y1, x2, y2].join();
        x1 = Math.max(x1, pr.left); x2 = Math.min(x2, pr.right); y1 = Math.max(y1, pr.top); y2 = Math.min(y2, pr.bottom);
        if (b !== [x1, y1, x2, y2].join() && !clippedBy) clippedBy = p;
      }
      const positioned = s.position !== 'static' || s.transform !== 'none' || s.contain.includes('paint') || s.filter !== 'none';
      if (mode === 'absolute' && !positioned) continue;
      if (mode === 'fixed' && s.transform === 'none' && !s.contain.includes('paint') && s.filter === 'none') continue;
      mode = s.position;
      const ox = s.overflowX, oy = s.overflowY;
      if (ox === 'visible' && oy === 'visible') continue;
      const pr = p.getBoundingClientRect();
      let sx = reachScroll && /auto|scroll/.test(ox) && p.scrollWidth > p.clientWidth + 1;
      let sy = reachScroll && /auto|scroll/.test(oy) && p.scrollHeight > p.clientHeight + 1;
      // 세로 폰(기기 90° 회전): 스크롤 축이 화면에선 옆으로 눕는다 — 스크롤되는 상자면 두 축 다 창 안으로 옮겨 본다
      if (ROT && (sx || sy)) sx = sy = true;
      const b = [x1, y1, x2, y2].join();
      // 스크롤되는 상자 안의 것은 스크롤로 그 상자 창에 들어온다고 보고 창 자리로 옮긴다(창보다 크면 창 크기만큼만 보인다)
      // 창 안쪽 여백 안으로(열의 음수 바깥 여백 + 안쪽 여백 틀에서 바깥 상자에 다시 잘리지 않게)
      const pl = parseFloat(s.paddingLeft) || 0, prr = parseFloat(s.paddingRight) || 0, pt = parseFloat(s.paddingTop) || 0, pb = parseFloat(s.paddingBottom) || 0;
      // 세로 폰은 화면 축이 돌아가 있어 안쪽 여백 축을 가리지 않고 가장 작은 값만 쓴다
      const ipx = ROT ? Math.min(pl, prr, pt, pb) : Math.min(pl, prr), ipy = ROT ? Math.min(pl, prr, pt, pb) : Math.min(pt, pb);
      if (sx) { const w = Math.min(x2 - x1, pr.width - pl - prr); x1 = pr.left + ipx; x2 = x1 + w; capW = Math.min(capW, w); }
      else if (ox !== 'visible') { x1 = Math.max(x1, pr.left); x2 = Math.min(x2, pr.right); }
      if (sy) { const hh = Math.min(y2 - y1, pr.height - pt - pb); y1 = pr.top + ipy; y2 = y1 + hh; capH = Math.min(capH, hh); }
      else if (oy !== 'visible') { y1 = Math.max(y1, pr.top); y2 = Math.min(y2, pr.bottom); }
      if (b !== [x1, y1, x2, y2].join() && !clippedBy) clippedBy = p;
    }
    return { left: x1, top: y1, right: x2, bottom: y2, width: Math.max(0, x2 - x1), height: Math.max(0, y2 - y1), clippedBy, want: Math.max(0, capW) * Math.max(0, capH) };
  };
  const area = (r) => Math.max(0, r.width) * Math.max(0, r.height);
  const inter = (a, b) => {
    const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    return w > 0 && h > 0 ? { left: Math.max(a.left, b.left), top: Math.max(a.top, b.top), right: Math.min(a.right, b.right), bottom: Math.min(a.bottom, b.bottom), width: w, height: h } : null;
  };

  // 맨 위 층: 기기 레이어(창·ⓘ·확인 창)가 열려 있으면 그것, 아니면 LCD. 아래 층 것은 덮인 게 맞으니 겹침·가려짐은 맨 위 층만
  const layers = [...lcd.querySelectorAll('[data-dev-layer], .bha-stage.bha-layer > *')].filter(shown);
  const topLayer = layers[layers.length - 1] || null;
  const inTop = (e) => (topLayer ? topLayer.contains(e) : !e.closest('[data-dev-layer], .bha-stage.bha-layer'));
  const scope = topLayer || lcd;

  // ── 원자 모으기: 글자(직접 글자를 가진 요소의 글자 상자) · 작은 그림(아이콘) · 조작 요소 ──
  const atoms = [];
  const all = [...scope.querySelectorAll('*')];
  for (const e of all) {
    if (!inTop(e) || !shown(e)) continue;
    if (e.closest('svg') && e.tagName.toLowerCase() !== 'svg') continue;
    const tag = e.tagName.toLowerCase();
    const hasText = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (hasText) {
      const range = document.createRange();
      let rr = null;
      for (const n of e.childNodes) {
        if (n.nodeType !== 3 || !n.textContent.trim()) continue;
        // 앞뒤 빈칸은 글자 상자에서 뺀다(' / 108' 의 앞 빈칸이 '108' 에 붙은 것처럼 재지 않게)
        const tx = n.textContent, st = tx.search(/\S/), en = tx.length - (tx.match(/\s*$/)?.[0].length ?? 0);
        range.setStart(n, st); range.setEnd(n, en);
        for (const q of range.getClientRects()) {
          if (q.width < 1 || q.height < 1) continue;
          rr = rr ? { left: Math.min(rr.left, q.left), top: Math.min(rr.top, q.top), right: Math.max(rr.right, q.right), bottom: Math.max(rr.bottom, q.bottom) } : { left: q.left, top: q.top, right: q.right, bottom: q.bottom };
        }
      }
      const er = e.getBoundingClientRect();
      if (rr && er.width > 1 && er.height > 1) {
        rr.width = rr.right - rr.left; rr.height = rr.bottom - rr.top;
        // 글자 상자는 글꼴 줄 높이라 위아래가 넉넉하다 — 겹침 판정은 위아래 20% 씩 줄인 실제 글자 몸통으로
        // 세로 폰(90° 회전)이면 글자 줄 높이가 화면 가로축 — 줄이는 축도 바꾼다
        const ROTt = !!document.querySelector('.bha-dev.is-rotated');
        const pad = (ROTt ? rr.width : rr.height) * 0.18;
        let body = ROTt ? { left: rr.left + pad, right: rr.right - pad, top: rr.top, bottom: rr.bottom, width: rr.width - 2 * pad, height: rr.height }
          : { left: rr.left, right: rr.right, top: rr.top + pad, bottom: rr.bottom - pad, width: rr.width, height: rr.height - 2 * pad };
        // 자기 상자가 넘침을 자르면(말줄임) 글자 상자도 자기 상자 안까지만
        const es = getComputedStyle(e);
        if (es.overflowX !== 'visible' || es.overflowY !== 'visible') {
          const l = Math.max(body.left, er.left), t = Math.max(body.top, er.top), r2 = Math.min(body.right, er.right), b2 = Math.min(body.bottom, er.bottom);
          body = { left: l, top: t, right: r2, bottom: b2, width: Math.max(0, r2 - l), height: Math.max(0, b2 - t) };
        }
        atoms.push({ e, type: 'text', r: rr, body });
      }
    }
    const isIcon = tag === 'img' || tag === 'canvas' || (tag === 'svg' && !e.parentElement.closest('svg')) || e.classList.contains('bha-icon');
    if (isIcon) {
      const r = e.getBoundingClientRect();
      if (r.width >= 4 && r.height >= 4 && r.width <= 56 && r.height <= 56) atoms.push({ e, type: 'icon', r, body: r });
    }
    if (e.matches(CTRL) && !e.closest('[inert]')) {
      const r = e.getBoundingClientRect();
      if (r.width >= 2 && r.height >= 2) atoms.push({ e, type: 'ctrl', r, body: r });
    }
  }
  for (const a of atoms) a.v = clip(a.e, a.body, false);
  // 투명 덮개 버튼(칸 전체를 누르게 하려고 inset:0 으로 깐 글자·그림 없는 버튼)은 겹침에서 뺀다 — 가려짐 검사는 따로 본다
  const clear = (c) => !c || c === 'transparent' || /rgba\(.*,\s*0\)$/.test(c);
  for (const a of atoms) {
    if (a.type !== 'ctrl') continue;
    const s = cs(a.e);
    const ownText = (a.e.textContent || '').trim() && [...a.e.querySelectorAll('*')].some((c) => shown(c) && c.textContent.trim()) || [...a.e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    const ownArt = [...a.e.querySelectorAll('img, svg, canvas')].some((c) => shown(c));
    a.ghost = clear(s.backgroundColor) && s.backgroundImage === 'none' && !(s.borderStyle !== 'none' && parseFloat(s.borderTopWidth) > 0) && !ownText && !ownArt;
  }
  // 그림 버튼: bha-art 이거나, 안의 img·canvas 가 버튼 넓이 절반 이상을 차지하는 것
  // 그림 버튼: bha-art 이거나, 자기 글자 없이 img·canvas 를 품은 버튼(붕옥 그림 등) — 세로 폰(회전)은 픽셀 좌표를 돌려 재지 않으므로 가로 검사에 맡긴다
  const isArt = (t) => t.type === 'ctrl' && (t.e.classList.contains('bha-art') || (!(t.e.textContent || '').trim() && !!t.e.querySelector('img, canvas')));
  const pixCache = window.__auditPix || (window.__auditPix = new Map());
  /** el 안 그림(img·canvas)의 픽셀 판정기: (x, y) 화면 점이 칠해졌는가. 읽을 수 없으면 null(= 칠했다고 본다) */
  const alphaFn = (el) => {
    const draws = [...el.querySelectorAll('img, canvas')].filter((d) => d.getClientRects().length);
    if (!draws.length) return null;
    const maps = [];
    for (const d of draws) {
      const r = d.getBoundingClientRect();
      let data, W, H;
      try {
        if (d.tagName === 'CANVAS') {
          const ctx = d.getContext('2d', { willReadFrequently: true });
          if (!ctx) return null;
          W = d.width; H = d.height; data = ctx.getImageData(0, 0, W, H).data;
        } else {
          if (!d.complete || !d.naturalWidth) return null;
          W = d.naturalWidth; H = d.naturalHeight;
          data = pixCache.get(d.currentSrc);
          if (!data) { const c = document.createElement('canvas'); c.width = W; c.height = H; const x2 = c.getContext('2d'); x2.drawImage(d, 0, 0); data = x2.getImageData(0, 0, W, H).data; pixCache.set(d.currentSrc, data); }
        }
      } catch { return null; }
      let sx = W / r.width, sy = H / r.height, ox = 0, oy = 0;
      const fit = d.tagName === 'IMG' ? cs(d).objectFit : 'fill';
      if (fit === 'contain' || fit === 'scale-down') { const k = Math.min(r.width / W, r.height / H); sx = sy = 1 / k; ox = (r.width - W * k) / 2; oy = (r.height - H * k) / 2; }
      maps.push({ r, data, W, H, sx, sy, ox, oy });
    }
    return (x, y) => maps.some((m) => {
      const px = Math.floor((x - m.r.left - m.ox) * m.sx), py = Math.floor((y - m.r.top - m.oy) * m.sy);
      return px >= 0 && py >= 0 && px < m.W && py < m.H && m.data[(py * m.W + px) * 4 + 3] > 40;
    });
  };
  /** 겹친 자리 ix 에서 두 원자가 실제로 같은 점을 칠하는가 — 그림 원자는 칠한 픽셀만, 나머지는 상자 전체 */
  const paintsTogether = (a, b, ix) => {
    const fa = isArt(a) ? alphaFn(a.e) : null, fb = isArt(b) ? alphaFn(b.e) : null;
    if (!fa && !fb) return true;
    for (let y = ix.top; y < ix.bottom; y += 2) for (let x = ix.left; x < ix.right; x += 2) if ((!fa || fa(x, y)) && (!fb || fb(x, y))) return true;
    return false;
  };
  /** 두 원자가 겹친 점에서 아래쪽 것이 그 사이 불투명한 다른 요소(펼친 줄·창 바탕)에 덮였는가 — 덮였으면 눈에 보이는 겹침이 아니다 */
  const occluded = (a, b, x) => {
    const cx = (x.left + x.right) / 2, cy = (x.top + x.bottom) / 2;
    const hits = document.elementsFromPoint(cx, cy);
    const idx = (t) => hits.findIndex((h) => h === t.e || t.e.contains(h));
    const ia = idx(a), ib = idx(b);
    if (ia < 0 || ib < 0) return false;
    const [up, lo, iu, il] = ia < ib ? [a, b, ia, ib] : [b, a, ib, ia];
    for (let i = iu + 1; i < il; i++) {
      const m = hits[i];
      if (m.contains(lo.e) || m.contains(up.e) && m !== up.e && !m.contains(lo.e) && false) continue;
      if (m.contains(lo.e)) continue;
      const ms = cs(m);
      const bg = ms.backgroundColor.match(/rgba?\(([^)]+)\)/);
      const alpha = bg ? (bg[1].split(',')[3] === undefined ? 1 : Number(bg[1].split(',')[3])) : 0;
      if (alpha >= 0.85 || ms.backgroundImage !== 'none' || m.tagName === 'IMG') return true;
    }
    return false;
  };

  // ① 겹침: 서로 조상·자손이 아닌 두 원자의 보이는 몸통이 겹침
  // 의도된 겹침(배지·알림 점·그림 위 이름표 등)은 클래스 단위 화이트리스트로 뺀다(scripts/ui-audit/whitelist.cjs, 여기선 cfg.overlapOk 정규식)
  const okRe = cfg?.overlapOk ? new RegExp(cfg.overlapOk) : null;
  // 그리는 순서를 알려고 잠깐 모든 요소를 눌림 판정에 넣는다(pointer-events: none 인 글자·배지도 elementsFromPoint 에 나오게) — 겹침 검사 뒤 바로 뺀다
  const peStyle = document.createElement('style');
  peStyle.textContent = '*{pointer-events:auto !important}';
  document.head.append(peStyle);
  const vis = atoms.filter((a) => a.v.width >= 2 && a.v.height >= 2);
  const seenPair = new Set();
  for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) {
    const a = vis[i], b = vis[j];
    if (a.e === b.e || a.e.contains(b.e) || b.e.contains(a.e)) continue;
    if (a.ghost || b.ghost) continue;
    // 조작 요소 안의 것끼리(같은 버튼 안 글자·아이콘)는 원자끼리 본다 — 조작 요소 상자와 그 안 것은 위에서 뺐다
    if (a.type === 'ctrl' && b.type === 'ctrl') {
      // 버튼끼리는 실제 상자로(조금 닿는 건 테두리 공유 — 2px 넘게)
    }
    const x = inter(a.v, b.v);
    if (!x || x.width <= 2 || x.height <= 2) continue;
    const small = Math.min(area(a.v), area(b.v));
    if (area(x) < small * 0.12) continue;
    // 글자 vs 글자가 아니면서 한쪽이 조작 요소인 경우: 버튼이 글자를 감싸는 배치(라벨 위 투명 버튼)는 가려짐 검사가 맡는다 — 글자가 버튼 위로 그려지는지만
    if (occluded(a, b, x)) continue;
    // 장면 그림(소품·캐릭터 = img/canvas) 상자는 투명 여백을 품는다 — 겹친 자리의 그림 픽셀이 실제로 칠해져 있을 때만 겹침
    if (ROT && (isArt(a) || isArt(b))) continue;
    if (!paintsTogether(a, b, x)) continue;
    const ka = keyOf(a.e), kb = keyOf(b.e);
    const pa = pathOf(a.e), pb = pathOf(b.e);
    if (okRe && (okRe.test(`${pa}|${ka}`) || okRe.test(`${pb}|${kb}`))) continue;
    // 한쪽이 다른 쪽 그림 위에 쌓이도록 만든 묶음(같은 부모 안 절대 위치 배지)은 pointer-events none + 절대 위치면 배지로 본다
    const badge = (e) => { const s = cs(e); return (s.position === 'absolute' || s.position === 'fixed') && e.closest('button, [role="button"], [role="tab"]') && s.pointerEvents === 'none'; };
    // 배지가 그림(아이콘) 위에 얹힌 것만 의도된 겹침 — 배지끼리·배지와 글자가 맞붙는 건 문제다(스킨 카드 '착용 중' ↔ '기본 제공')
    if ((badge(a.e) && b.type === 'icon') || (badge(b.e) && a.type === 'icon')) continue;
    const pk = [ka, kb].sort().join('↔');
    if (seenPair.has(pk)) continue;
    seenPair.add(pk);
    out.push({ kind: '겹침', key: `${ka} ↔ ${kb}`, detail: `${a.type}/${b.type} 겹친 넓이 ${Math.round((100 * area(x)) / small)}%`, rect: R(x), path: `${pa} ↔ ${pb}` });
  }

  peStyle.remove();

  // ② 글자 넘침·잘림
  for (const a of atoms) {
    if (a.type !== 'text') continue;
    const e = a.e;
    if (e.closest('.bha-marquee, svg')) continue;
    let ell = false;
    for (let p = e; p && p !== document.body; p = p.parentElement) { const s = cs(p); if (s.textOverflow === 'ellipsis' || (s.webkitLineClamp && s.webkitLineClamp !== 'none')) { ell = true; break; } }
    // (a) 조상 overflow 로 잘림 (스크롤로 닿는 건 뺀다)
    const v = clip(e, a.r, true);
    const vv = { left: Math.max(v.left, 0), top: Math.max(v.top, 0), right: Math.min(v.right, VW), bottom: Math.min(v.bottom, VH) };
    const va = Math.max(0, vv.right - vv.left) * Math.max(0, vv.bottom - vv.top);
    // 스크롤 창보다 긴 글은 창 하나만큼 보이면 된다(스크롤로 나머지를 본다)
    const full = Math.min(area(a.r), v.want);
    if (!ell && full > 4 && va < full * 0.92) {
      const off = v.right > VW + 1 || v.bottom > VH + 1 || v.left < -1 || v.top < -1;
      push(off ? '화면 밖' : '글자 잘림', e, `보이는 글자 ${Math.round((100 * va) / full)}%${v.clippedBy ? ` (자른 상자 ${bhaCls(v.clippedBy) || v.clippedBy.tagName.toLowerCase()})` : ''}`, a.r);
      continue;
    }
    if (ell) continue;
    // (b) 자기 상자 넘침 숨김 (scrollWidth > clientWidth, 말줄임 아님)
    const s = cs(e);
    if (/hidden|clip/.test(s.overflowX) && e.scrollWidth > e.clientWidth + 1 && !/auto|scroll/.test(s.overflowX)) { push('글자 잘림', e, `넘침 숨김 ${e.scrollWidth - e.clientWidth}px (말줄임 없음)`, a.r); continue; }
    // (c) 글자가 테두리·배경이 있는 상자(버튼·칩·카드)를 넘어 그려짐
    let box = null;
    for (let p = e; p && p !== scope.parentElement; p = p.parentElement) {
      const ps = cs(p);
      // 스크롤 칸을 지나면 그 밖 상자와는 견주지 않는다(스크롤로 밀려난 글자는 잘린 게 아니다 — 잘림은 (a)가 본다)
      if (p !== e && (/auto|scroll/.test(ps.overflowY) || /auto|scroll/.test(ps.overflowX))) break;
      const bg = ps.backgroundColor && !/rgba\(.*,\s*0\)$|transparent/.test(ps.backgroundColor);
      const bd = ps.borderStyle !== 'none' && parseFloat(ps.borderTopWidth) > 0;
      if ((bg || bd || ps.backgroundImage !== 'none') && p.getBoundingClientRect().width < VW * 0.9) { box = p; break; }
      if (p.matches(CTRL)) { box = p; break; }
    }
    // 일부러 상자 밖에 둔 글자(position:absolute 이름표 — 챕터 맵 노드 아래 이름 등)는 넘침이 아니다
    let placed = false;
    for (let p = e; p && p !== box; p = p.parentElement) if (/absolute|fixed/.test(cs(p).position)) placed = true;
    if (box && !placed) {
      const br = box.getBoundingClientRect();
      const over = Math.max(br.left - a.r.left, a.r.right - br.right, 0);
      const overY = Math.max(br.top - (a.r.top + a.r.height * 0.2), (a.r.bottom - a.r.height * 0.2) - br.bottom, 0);
      if (over > 2 || overY > 2) push('글자 상자 밖', e, `${bhaCls(box) || box.tagName.toLowerCase()} 밖으로 가로 ${Math.round(over)}px 세로 ${Math.round(overY)}px`, a.r);
    }
    // (d) 짧은 글자(버튼·탭·칩 이름)가 두 줄로 꺾임
    const txt = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
    if (txt.length >= 2 && txt.length <= 8 && !/\n/.test(txt) && s.whiteSpace !== 'pre-line' && s.whiteSpace !== 'pre-wrap') {
      const range = document.createRange();
      const tops = new Set();
      for (const n of e.childNodes) { if (n.nodeType !== 3) continue; range.selectNodeContents(n); for (const q of range.getClientRects()) if (q.width > 1) tops.add(Math.round((ROT ? q.right : q.top) / 3)); }
      const lh = parseFloat(s.lineHeight) || parseFloat(s.fontSize) * 1.2;
      if (tops.size > 1 && (ROT ? a.r.width : a.r.height) > lh * 1.5 && !(s.writingMode || '').startsWith('vertical')) push('짧은 글자 줄바꿈', e, `"${txt}" 이 ${tops.size}줄`, a.r);
    }
  }

  // ③ 화면 밖: 아이콘·조작 요소가 뷰포트 밖으로 (조상에게 안 잘리고)
  for (const a of atoms) {
    if (a.type === 'text') continue;
    const v = clip(a.e, a.r, true);
    if (area(v) < 4) continue;
    if (v.right > VW + 1 || v.bottom > VH + 1 || v.left < -1 || v.top < -1) push('화면 밖', a.e, `${a.type} 이 뷰포트(${VW}×${VH}) 밖 (${Math.round(v.left)},${Math.round(v.top)})~(${Math.round(v.right)},${Math.round(v.bottom)})`, a.r);
    else if (a.type === 'ctrl') {
      const v2 = clip(a.e, a.r, true);
      if (area(v2) < Math.min(area(a.r), v2.want) * 0.9) push('버튼 잘림', a.e, `보이는 넓이 ${Math.round((100 * area(v2)) / area(a.r))}%${v2.clippedBy ? ` (자른 상자 ${bhaCls(v2.clippedBy)})` : ''}`, a.r);
    }
  }

  // ④⑤⑥ 조작 요소: 가려짐·터치 영역·투명 가로챔
  const rotated = !!document.querySelector('.bha-dev.is-rotated');
  for (const a of atoms) {
    if (a.type !== 'ctrl') continue;
    const e = a.e;
    if (e.disabled || e.getAttribute('aria-disabled') === 'true' || cs(e).pointerEvents === 'none') continue;
    const v = clip(e, a.r, false);
    if (v.width < 4 || v.height < 4) continue; // 스크롤 밖 — 지금 안 보이는 게 맞다
    const pts = [[0.5, 0.5]];
    let coveredBy = null;
    for (const [fx, fy] of pts) {
      const x = Math.min(Math.max(v.left + v.width * fx, 1), VW - 1), y = Math.min(Math.max(v.top + v.height * fy, 1), VH - 1);
      const hit = document.elementFromPoint(x, y);
      if (!hit || e.contains(hit) || hit.contains(e)) continue;
      if (hit.closest('.bha-toast, .bha-toasts, .bha-dev__side')) continue;
      let sticky = false;
      for (let q = hit; q && q !== lcd; q = q.parentElement) if (cs(q).position === 'sticky') sticky = true;
      if (sticky) continue;
      // 버튼에 연결된 label(체크박스 등)은 같은 조작
      if (hit.closest('label') && hit.closest('label').contains(e)) continue;
      coveredBy = hit;
    }
    if (coveredBy) {
      let op = 1;
      for (let p = coveredBy; p && p !== document.documentElement; p = p.parentElement) op *= Number(cs(p).opacity);
      const hs = cs(coveredBy);
      const empty = !coveredBy.textContent.trim() && !coveredBy.querySelector('img,svg,canvas') && /rgba\(.*,\s*0\)$|transparent/.test(hs.backgroundColor) && hs.backgroundImage === 'none' && hs.borderStyle === 'none';
      push(op < 0.05 || empty ? '투명 요소 가로챔' : '가려짐', e, `가운데를 ${keyOf(coveredBy)} (${pathOf(coveredBy)}) 가 덮음${op < 0.05 ? ' (투명)' : empty ? ' (빈 상자)' : ''}`, a.r);
    }
    // 누르는 자리 = 상자 + ::before/::after 로 넓힌 자리(button.bha-info::before 처럼 보이는 원보다 넓게 깐 것)
    let tw = a.r.width, th = a.r.height;
    for (const pe of ['::before', '::after']) {
      const ps = getComputedStyle(e, pe);
      if (ps.content === 'none' || ps.display === 'none' || ps.position !== 'absolute' || ps.pointerEvents === 'none') continue;
      const L = parseFloat(ps.left), Rt = parseFloat(ps.right), T = parseFloat(ps.top), B = parseFloat(ps.bottom);
      if ([L, Rt, T, B].some((v) => Number.isNaN(v))) continue;
      tw = Math.max(tw, a.r.width - L - Rt); th = Math.max(th, a.r.height - T - B);
    }
    const w = rotated ? th : tw, hgt = rotated ? tw : th;
    if (Math.min(tw, th) < MIN_TOUCH - 0.5 && !e.matches('input[type="range"]')) push('터치 영역 작음', e, `${Math.round(w)}×${Math.round(hgt)} (< ${MIN_TOUCH}px)`, a.r);
  }

  // ⑧ 형제 카드 들쭉날쭉 (C.780, 사용자 2026-12-09 "스텟창 존나 중구난방됐네"): 같은 부모·같은 클래스의 테두리/바탕 있는 형제 카드(3개 이상)
  //   - 같은 행(위 끝이 겹치는 것)인데 높이·위 끝이 다름(행 경계 어긋남)
  //   - 카드 안 같은 클래스 요소(이름·값·보조 줄)의 세로 자리가 카드마다 다름 · 가로로 왼쪽·오른쪽 어느 쪽에도 안 맞음
  const boxy = (e) => { const s2 = cs(e); return (s2.backgroundColor && !/rgba\(.*,\s*0\)$|transparent/.test(s2.backgroundColor)) || (s2.borderStyle !== 'none' && parseFloat(s2.borderTopWidth) > 0) || (s2.boxShadow && s2.boxShadow !== 'none'); };
  const parents = new Set();
  for (const a of atoms) { const c = a.e.closest('[class*="bha-"]'); if (c?.parentElement) parents.add(c.parentElement); }
  for (const e of scope.querySelectorAll('*')) if (e.children.length >= 3) parents.add(e);
  for (const par of (ROT ? [] : parents)) { // 세로 폰은 같은 배치를 돌린 것 — 가로에서 본다
    if (!inTop(par) || !shown(par)) continue;
    const groups = new Map();
    for (const c of par.children) {
      if (!shown(c) || !boxy(c)) continue;
      // 변형 클래스(--)까지 같은 것만 형제 — 변형은 일부러 다른 모양(예: 속도 칸 두 줄)
      const k = [...c.classList].filter((x) => x.startsWith('bha-') && x !== 'bha-sel').sort().join('.');
      if (!k) continue;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(c);
    }
    for (const [k, cards] of groups) {
      if (cards.length < 3) continue;
      const rs = cards.map((c) => c.getBoundingClientRect()).map((r) => (ROT ? { top: r.left, bottom: r.right, left: r.top, right: r.bottom, h: r.width, w: r.height } : { top: r.top, bottom: r.bottom, left: r.left, right: r.right, h: r.height, w: r.width }));
      if (rs.some((r) => r.h < 12 || r.w < 12)) continue;
      if (cards.some((c) => /absolute|fixed/.test(cs(c).position))) continue; // 지도 노드처럼 자리를 따로 정한 것은 줄 맞춤 대상 아님
      // 행: 세로로 겹치는 카드끼리(가로로 나란히)
      const seenRow = new Set();
      for (let i = 0; i < cards.length; i++) for (let j = i + 1; j < cards.length; j++) {
        const A = rs[i], B = rs[j];
        const vo = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top);
        if (vo <= 0 || Math.abs(A.left - B.left) < 2) continue; // 같은 열(위아래)은 행 비교 아님
        if (Math.abs(A.top - B.top) > 2 || Math.abs(A.h - B.h) > 2) {
          const key = `${k}|${Math.round(A.top)}`;
          if (seenRow.has(key)) continue; seenRow.add(key);
          push('형제 카드 행 어긋남', cards[j], `${k} 같은 행 두 칸: 위 ${Math.round(A.top)}/${Math.round(B.top)} 높이 ${Math.round(A.h)}/${Math.round(B.h)}`, cards[j].getBoundingClientRect());
        }
      }
      // 카드 안 같은 클래스 요소의 자리
      const inner = new Map();
      cards.forEach((c, ci) => {
        for (const d of c.querySelectorAll('[class*="bha-"]')) {
          if (!shown(d) || d.closest('svg') || d.closest('.bha-card, .bha-statrow, [class*="card"]') !== c && d.closest('.bha-card, .bha-statrow, [class*="card"]') !== null && d.closest('.bha-card, .bha-statrow, [class*="card"]') !== c) continue;
          const dk = [...d.classList].filter((x) => x.startsWith('bha-') && !x.includes('--')).sort().join('.');
          if (!dk || !(d.textContent || '').trim()) continue;
          const r = d.getBoundingClientRect();
          const R2 = ROT ? { top: r.left, left: r.top, right: r.bottom } : { top: r.top, left: r.left, right: r.right };
          if (!inner.has(dk)) inner.set(dk, []);
          inner.get(dk).push({ ci, d, dy: R2.top - rs[ci].top, dl: R2.left - rs[ci].left, dr: rs[ci].right - R2.right });
        }
      });
      for (const [dk, list] of inner) {
        const per = new Map(); for (const x of list) if (!per.has(x.ci)) per.set(x.ci, x);
        const xs = [...per.values()];
        if (xs.length < 3) continue;
        const dys = xs.map((x) => x.dy);
        const spread = Math.max(...dys) - Math.min(...dys);
        const lSpread = Math.max(...xs.map((x) => x.dl)) - Math.min(...xs.map((x) => x.dl));
        const rSpread = Math.max(...xs.map((x) => x.dr)) - Math.min(...xs.map((x) => x.dr));
        if (spread > 3) push('형제 카드 안 세로 자리 다름', xs[0].d, `${k} 안 ${dk}: 카드 위에서 ${Math.round(Math.min(...dys))}~${Math.round(Math.max(...dys))}px`, xs[0].d.getBoundingClientRect());
        const cSpread = Math.max(...xs.map((x) => x.dl - x.dr)) - Math.min(...xs.map((x) => x.dl - x.dr));
        if (spread <= 3 && lSpread > 3 && rSpread > 3 && cSpread > 4) push('형제 카드 안 가로 정렬 다름', xs[0].d, `${k} 안 ${dk}: 왼쪽 차 ${Math.round(lSpread)} · 오른쪽 차 ${Math.round(rSpread)}`, xs[0].d.getBoundingClientRect());
      }
    }
  }

  // ⑨ 반쯤 보이는 글자 줄 (C.782, 마스터 지시 — 스크롤 칸 첫 화면은 줄 경계에서 끝나야 한다): 스크롤 칸(맨 위에 있을 때)의 아래 끝이나
  //    그 칸 아래 화살표 띠(.bha-more--down)의 위 끝에 글자 몸통이 걸려 10~90%만 보이는 줄
  const scOf = (e) => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const q = cs(p); if (/auto|scroll/.test(q.overflowY) && p.scrollHeight > p.clientHeight + 1) return p; } return null; };
  const halfSeen = new Set();
  for (const a of atoms) {
    if (a.type !== 'text' || ROT) continue;
    const sc = scOf(a.e);
    if (!sc || sc.scrollTop > 2) continue;
    const sr = sc.getBoundingClientRect();
    let limit = sr.top + sc.clientTop + sc.clientHeight;
    const band = [...(sc.parentElement?.querySelectorAll(':scope > .bha-more--down') ?? [])].find((b) => shown(b) && !b.hidden);
    if (band) { const br = band.getBoundingClientRect(); if (br.left < a.body.right && br.right > a.body.left && br.top < limit) limit = br.top; }
    // 줄마다 본다(여러 줄 문단은 띠에 걸친 그 줄만): 글자 범위의 줄 상자, 위아래 18% 는 줄 간격이라 뺀다
    const rg = document.createRange();
    let frac = null;
    for (const n of a.e.childNodes) {
      if (n.nodeType !== 3 || !n.textContent.trim()) continue;
      rg.selectNodeContents(n);
      for (const q of rg.getClientRects()) {
        if (q.width < 1 || q.height < 4) continue;
        const pad = q.height * 0.18, t0 = q.top + pad, b1 = q.bottom - pad;
        if (t0 >= limit || b1 <= limit + 1) continue;
        const f = (limit - t0) / (b1 - t0);
        if (f >= 0.1 && f <= 0.9) frac = f;
      }
    }
    if (frac === null) continue;
    const hk = keyOf(a.e);
    if (halfSeen.has(hk)) continue; halfSeen.add(hk);
    push('반쯤 보이는 글자 줄', a.e, `스크롤 칸 첫 화면 ${band ? '화살표 띠' : '아래 끝'}에 글자 ${Math.round(frac * 100)}%만 보임`, a.r);
  }

  // ⑩ 글자 붙음 (C.782): 같은 카드(테두리·바탕 있는 상자) 안, 다른 칸(블록)에 든 두 글자가 같은 줄에서 4px 보다 가깝다(이름↔값 맞붙음)
  const blockOf = (e) => { for (let p = e; p; p = p.parentElement) if (!/^inline/.test(cs(p).display) || p.matches(CTRL)) return p; return e; };
  const cardOf = (e) => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) if (boxy(p)) return p; return null; };
  const texts = atoms.filter((a) => a.type === 'text' && a.v.width > 1 && a.v.height > 1);
  const tightSeen = new Set();
  for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
    const A = texts[i], B = texts[j];
    if (A.e.contains(B.e) || B.e.contains(A.e)) continue;
    const ca = cardOf(A.e); if (!ca || ca !== cardOf(B.e)) continue;
    if (blockOf(A.e) === blockOf(B.e)) continue;
    if (A.e.closest('.bha-more') || B.e.closest('.bha-more')) continue; // 스크롤 화살표 띠는 내용 위에 얹는 안내
    const vo = Math.min(A.body.bottom, B.body.bottom) - Math.max(A.body.top, B.body.top);
    if (vo < Math.min(A.body.height, B.body.height) * 0.5) continue;
    const gap = Math.max(B.body.left - A.body.right, A.body.left - B.body.right);
    if (gap >= 4 || gap < -2) continue; // 겹침(−2 아래)은 ① 이 본다
    const tk = [keyOf(A.e), keyOf(B.e)].sort().join('↔');
    if (tightSeen.has(tk)) continue; tightSeen.add(tk);
    out.push({ kind: '글자 붙음', key: `${keyOf(A.e)} ↔ ${keyOf(B.e)}`, detail: `같은 칸 안 두 글자 사이 ${Math.round(gap)}px (< 4px)`, rect: R(A.r), path: pathOf(A.e) });
  }

  // ⑪ 카드 안 그림이 작음 (C.809, 사용자 2026-12-10 "그림 들어가고 블록형태인건 사진 다 크게 보이게 해"): 테두리·바탕 있는 카드(가로세로 비 0.5~2, 48px 이상)에
  //    그림(img·canvas·svg)과 글자가 함께 있는데 가장 큰 그림이 카드 안쪽 넓이의 35% 미만이거나 높이가 카드 높이의 55% 미만
  const cardSeen = new Set();
  for (const c of scope.querySelectorAll('button, [role="button"], div, li, section')) {
    if (!inTop(c) || !shown(c) || !boxy(c)) continue;
    if (c.matches('.bha-btn, .bha-chip, .bha-tag, .bha-info, .bha-panel, .bha-actfx, .bha-actfx *, [data-audit-skip]') || c.closest('.bha-dev__side')) continue;
    const r = c.getBoundingClientRect();
    const w = ROT ? r.height : r.width, h = ROT ? r.width : r.height;
    if (w < 48 || h < 48 || w / h > 2 || h / w > 2) continue;
    if (!(c.textContent || '').trim()) continue;
    const arts = [...c.querySelectorAll('img, canvas, svg, .bha-scenebg')].filter((d) => !d.parentElement.closest('svg') && shown(d)); // .bha-scenebg = 배경 그림 층으로 그린 장면(특수던전 종류 카드)
    if (!arts.length) continue;
    // 카드 안에 다른 카드가 있으면(묶음 판) 카드가 아니다
    if ([...c.querySelectorAll('button, [role="button"]')].some((x) => x !== c && boxy(x) && x.getBoundingClientRect().width > 40)) continue;
    const cs2 = cs(c);
    const iw = r.width - parseFloat(cs2.paddingLeft) - parseFloat(cs2.paddingRight), ih = r.height - parseFloat(cs2.paddingTop) - parseFloat(cs2.paddingBottom);
    let best = null;
    for (const d of arts) { const q = d.getBoundingClientRect(); if (!best || q.width * q.height > best.width * best.height) best = q; }
    // 그림이 주인공인 카드만: 가장 큰 그림이 24px 이상(작은 아이콘 + 글 카드 — 타일 카드·상태 박스 등은 대상 아님)
    if (Math.min(best.width, best.height) < 24) continue;
    const ah = ROT ? best.width : best.height;
    const fa = (best.width * best.height) / Math.max(1, iw * ih), fh = ah / h;
    const aw = ROT ? best.height : best.width, cw = ROT ? ih : iw;
    // 높이 기준은 높이에 막힌 그림만 — 가로로 긴 그림(까마귀 등)이 카드 안쪽 폭을 90% 넘게 쓰면 더 키울 수 없다.
    // 넓이 기준도 같은 식 — 세로로 긴 그림(지옥나비 등)이 카드 높이의 60% 넘게 쓰면 더 키울 수 없다
    // 도트 그림이 이미 칸에 들어가는 가장 큰 정수 배율이면(한 배 더 키우면 안쪽을 넘침) 더 키울 수 없다
    const bestEl = arts.find((d) => { const q = d.getBoundingClientRect(); return q.width === best.width && q.height === best.height; });
    const nat = bestEl && bestEl.tagName === 'IMG' && bestEl.naturalWidth ? (ROT ? { w: bestEl.naturalHeight, h: bestEl.naturalWidth } : { w: bestEl.naturalWidth, h: bestEl.naturalHeight }) : null; // 화면 좌표(회전한 세로 폰은 가로·세로가 바뀜)
    const intMax = !!nat && best.width >= nat.w && (best.width + nat.w > iw + 1 || best.height + nat.h > ih + 1);
    const wideMax = aw >= cw * 0.9 || intMax;
    if ((fh >= 0.55 || wideMax) && (fa >= 0.35 || fh >= 0.6 || wideMax)) continue;
    const ck = [...c.classList].filter((x) => x.startsWith('bha-') && !x.startsWith('is-')).slice(0, 3).join('.');
    if (cardSeen.has(ck)) continue; cardSeen.add(ck);
    push('카드 그림 작음', c, `그림 ${Math.round(best.width)}×${Math.round(best.height)} · 카드 ${Math.round(r.width)}×${Math.round(r.height)} (넓이 ${Math.round(fa * 100)}% · 높이 ${Math.round(fh * 100)}%)`, r);
  }

  // ⑮ 그림 사라짐 (C.847, 사용자 신고 '월드맵 장소 그림이 전부 사라짐 — 이름표·자물쇠만'): 그림 칸(bha-art-img·has-art)의 그림이 안 보인다 —
  //    원본 img 가 못 받았거나(naturalWidth 0) 숨었는데(is-baked) 대신 얹을 구운 캔버스가 없거나 크기 0 · 투명뿐(32×32 로 줄여 알파 0)
  for (const shape of scope.querySelectorAll('.has-art')) {
    const img = shape.querySelector(':scope > img');
    if (!img) continue;
    const box = shape.getBoundingClientRect();
    if (!box.width || !box.height) continue; // 숨긴 칸
    const cv = img.classList.contains('is-baked') ? shape.querySelector(':scope > canvas.bha-art-baked') : null;
    const shown = cv ?? img;
    const r = shown.getBoundingClientRect();
    let why = '';
    if (!img.complete) continue; // 아직 받는 중
    if (!img.naturalWidth) why = '원본 그림을 못 받음';
    else if (img.classList.contains('is-baked') && !cv) why = '원본 숨김 · 구운 캔버스 없음';
    else if (!r.width || !r.height || getComputedStyle(shown).visibility === 'hidden') why = '보이는 크기 0 · 숨김';
    else {
      try {
        const c = document.createElement('canvas'); c.width = 32; c.height = 32;
        const g = c.getContext('2d'); g.drawImage(shown, 0, 0, 32, 32);
        const d = g.getImageData(0, 0, 32, 32).data;
        let any = false;
        for (let i = 3; i < d.length; i += 4) if (d[i] > 0) { any = true; break; }
        if (!any) why = '투명 그림뿐';
      } catch { /* 못 읽음 = 판정 안 함 */ }
    }
    if (why) push('그림 사라짐', shape.closest('button') ?? shape, why, box);
  }

  // 페이지 가로 스크롤
  if (document.documentElement.scrollWidth > VW + 1) out.push({ kind: '화면 밖', key: 'document', detail: `문서 폭 ${document.documentElement.scrollWidth} > ${VW}`, rect: null, path: '' });
  // ⑮ 짧은 수치 줄바꿈 (사용자 2026-12-22 "줄바꿈 제대로 하고" — 챕터 목록 '10/10' 이 '10/1'+'0' 두 줄): 'n/m'·골드·개수·레벨·퍼센트 한 덩어리가 두 줄에 걸치면 문제.
  //    글 전체가 짧은 수치 라벨('보유 999'·'Lv.10'·'클리어 10/10', 12자 이하)이면 띄어쓰기에서 꺾여도 문제. 세로 폰(90° 회전)은 줄이 화면 x 로 쌓인다
  const NUM = /(?:Lv\.?\s?|[+\-−×x★])?\d[\d,.]*(?:\s?\/\s?\d[\d,.]*)?(?:%|개|회|단계|레벨|초|분|G)?/g;
  const linesOf = (rg) => new Set([...rg.getClientRects()].filter((q) => q.width > 0.5 && q.height > 0.5).map((q) => Math.round((ROT ? q.right : q.top) / 4))).size;
  for (const e of lcd.querySelectorAll('*')) {
    for (const n of e.childNodes) {
      if (n.nodeType !== 3 || !/\d/.test(n.textContent) || !shown(e)) continue;
      const rg = document.createRange();
      rg.selectNodeContents(n);
      if (linesOf(rg) < 2) continue;
      const t = n.textContent;
      if (t.trim().length <= 12) { push('짧은 수치 줄바꿈', e, `'${t.trim()}' 이 두 줄`, e.getBoundingClientRect()); continue; }
      for (const m of t.matchAll(NUM)) {
        rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length);
        if (m[0].length > 1 && linesOf(rg) > 1) { push('짧은 수치 줄바꿈', e, `'${m[0]}' 이 두 줄 (${t.trim().slice(0, 30)})`, e.getBoundingClientRect()); break; }
      }
    }
  }
  return out;
}

/** 화면 지문: 맨 위 층의 bha- 클래스 집합 + 고른 탭 + 제목 글자 → 같은 화면을 두 번 찍지 않게 */
function fingerprintInPage() {
  const lcd = document.querySelector('.bha-lcd');
  if (!lcd) return 'none';
  const vis = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden], .bha-toast, .bha-toasts');
  const layers = [...lcd.querySelectorAll('[data-dev-layer], .bha-stage.bha-layer > *')].filter(vis);
  const top = layers[layers.length - 1] || lcd;
  const cls = new Set();
  for (const e of top.querySelectorAll('[class]')) {
    if (!vis(e)) continue;
    for (const c of e.classList) if (c.startsWith('bha-') && !/__(fx|anim|spark|glow)/.test(c) && c !== 'bha-sel') cls.add(c);
  }
  const sel = [...top.querySelectorAll('[aria-selected="true"], [aria-pressed="true"], .is-active[role="tab"]')].filter(vis).map((e) => (e.textContent || '').trim().slice(0, 12)).join(',');
  const heads = [...top.querySelectorAll('h1, h2, h3, [class*="title"]:not(button)')].filter(vis).slice(0, 3).map((e) => (e.textContent || '').trim().slice(0, 16)).join(',');
  return `${layers.length}|${[...cls].sort().join(' ')}|${sel}|${heads}`;
}

/** 지금 누를 수 있는 것(맨 위 층) 목록: { key, idx, label } — key = 태그.bha클래스|이름, idx = 같은 key 중 순서 */
function clickablesInPage(deny) {
  const lcd = document.querySelector('.bha-lcd');
  if (!lcd) return [];
  const re = deny ? new RegExp(deny) : null;
  const CTRL = 'button, a[href], summary, [role="tab"], [role="button"], [role="option"], [role="switch"], input[type="checkbox"], input[type="radio"], [data-dev-press]';
  const vis = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden], [inert], .bha-dev__side, .bha-testband, .bha-toast, .bha-toasts') && !e.disabled && e.getAttribute('aria-disabled') !== 'true';
  const layers = [...lcd.querySelectorAll('[data-dev-layer], .bha-stage.bha-layer > *')].filter(vis);
  const top = layers[layers.length - 1] || lcd;
  const inTop = (e) => (layers.length ? top.contains(e) : !e.closest('[data-dev-layer], .bha-stage.bha-layer'));
  const seen = new Map();
  const res = [];
  for (const e of lcd.querySelectorAll(CTRL)) {
    if (!vis(e) || !inTop(e)) continue;
    const r = e.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    const lab = (e.getAttribute('aria-label') || e.textContent || e.getAttribute('title') || '').replace(/\s+/g, ' ').trim().slice(0, 30);
    const cls = [...e.classList].filter((c) => c.startsWith('bha-') && c !== 'bha-sel' && !c.startsWith('is-')).join('.');
    const key = `${e.tagName.toLowerCase()}.${cls}|${lab}`;
    const idx = seen.get(key) || 0;
    seen.set(key, idx + 1);
    if (e.matches('a[href]') && !/^#/.test(e.getAttribute('href') || '')) continue;
    if (re && re.test(lab)) continue;
    const isTab = e.getAttribute('role') === 'tab' || e.matches('.bha-seg__item, .bha-itemtab, .bha-tab');
    const box = isTab ? (e.closest('[role="tablist"], .bha-seg, .bha-itemtabs, .bha-tabs') || e.parentElement) : null;
    const grp = box ? `${[...box.classList].filter((c) => c.startsWith('bha-')).join('.')}|${box.getAttribute('aria-label') || ''}` : '';
    res.push({ key, idx, label: lab, tab: isTab, grp });
  }
  return res;
}

/** key·idx 로 요소를 찾아 data-audit-go 표시 (Playwright 가 눌러 준다) */
function markInPage({ key, idx }) {
  const lcd = document.querySelector('.bha-lcd');
  for (const e of document.querySelectorAll('[data-audit-go]')) e.removeAttribute('data-audit-go');
  if (!lcd) return false;
  const CTRL = 'button, a[href], summary, [role="tab"], [role="button"], [role="option"], [role="switch"], input[type="checkbox"], input[type="radio"], [data-dev-press]';
  const vis = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden], [inert], .bha-dev__side, .bha-testband, .bha-toast, .bha-toasts') && !e.disabled && e.getAttribute('aria-disabled') !== 'true';
  const layers = [...lcd.querySelectorAll('[data-dev-layer], .bha-stage.bha-layer > *')].filter(vis);
  const top = layers[layers.length - 1] || lcd;
  const inTop = (e) => (layers.length ? top.contains(e) : !e.closest('[data-dev-layer], .bha-stage.bha-layer'));
  let n = 0;
  for (const e of lcd.querySelectorAll(CTRL)) {
    if (!vis(e) || !inTop(e)) continue;
    const r = e.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    const lab = (e.getAttribute('aria-label') || e.textContent || e.getAttribute('title') || '').replace(/\s+/g, ' ').trim().slice(0, 30);
    const cls = [...e.classList].filter((c) => c.startsWith('bha-') && c !== 'bha-sel' && !c.startsWith('is-')).join('.');
    if (`${e.tagName.toLowerCase()}.${cls}|${lab}` !== key) continue;
    if (n++ === idx) { e.setAttribute('data-audit-go', '1'); return true; }
  }
  return false;
}


/** 표시(data-audit-go)된 탭과 같은 탭 줄에서 지금 켜진 탭의 { key, idx } — 탭을 눌러 본 뒤 원래 탭으로 되돌릴 때 */
function selectedTabInPage() {
  const go = document.querySelector('[data-audit-go]');
  if (!go) return null;
  const box = go.closest('[role="tablist"], .bha-seg, .bha-itemtabs, .bha-tabs') || go.parentElement;
  const on = [...box.querySelectorAll('[aria-selected="true"], .is-on, .is-active, [aria-pressed="true"]')].find((e) => e !== go && e.getClientRects().length);
  if (!on) return null;
  const lcd = document.querySelector('.bha-lcd');
  const CTRL = 'button, a[href], summary, [role="tab"], [role="button"], [role="option"], [role="switch"], input[type="checkbox"], input[type="radio"], [data-dev-press]';
  const vis = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden], [inert], .bha-dev__side, .bha-testband, .bha-toast, .bha-toasts') && !e.disabled && e.getAttribute('aria-disabled') !== 'true';
  const layers = [...lcd.querySelectorAll('[data-dev-layer], .bha-stage.bha-layer > *')].filter(vis);
  const top = layers[layers.length - 1] || lcd;
  const inTop = (e) => (layers.length ? top.contains(e) : !e.closest('[data-dev-layer], .bha-stage.bha-layer'));
  const seen = new Map();
  for (const e of lcd.querySelectorAll(CTRL)) {
    if (!vis(e) || !inTop(e)) continue;
    const r = e.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    const lab = (e.getAttribute('aria-label') || e.textContent || e.getAttribute('title') || '').replace(/\s+/g, ' ').trim().slice(0, 30);
    const cls = [...e.classList].filter((c) => c.startsWith('bha-') && c !== 'bha-sel' && !c.startsWith('is-')).join('.');
    const key = `${e.tagName.toLowerCase()}.${cls}|${lab}`;
    const idx = seen.get(key) || 0;
    seen.set(key, idx + 1);
    if (e === on) return { key, idx };
  }
  return null;
}

/** ⑫ 스크롤 뒤 바깥 칸 넘침 · ⑬ 막대 자리 안 비움 (C.809 — 사용자 2026-12-10 "옆에 바 누르고 드래그하니까 갑자기 오른쪽 긴 바 하나 더 생겼거든??",
 *  "에픽은 … 바 떠서 왼쪽으로 밀리고, 히든은 … 길게 나오잖아"). 비동기 — 스크롤 칸을 여러 자리로 옮겨 보고 원래 자리로 되돌린다.
 *  ⑫ = 안쪽 칸을 스크롤했을 때 바깥 스크롤 칸(조상)이 새로 넘치거나(막대가 생김) 같이 스크롤됨.
 *  ⑬ = 세로 스크롤 칸이 막대가 있든 없든 내용 폭이 같도록 막대 자리를 늘 비워 두지 않음(scrollbar-gutter: stable 아님 · 막대 숨김도 아님) */
async function scrollSpillInPage() {
  const out = [];
  const lcd = document.querySelector('.bha-lcd');
  if (!lcd) return out;
  const SKIP = '.bha-dev__side, .bha-testband, [data-audit-skip], .bha-toast, .bha-toasts, .bha-test';
  const bhaCls = (e) => [...(e.classList || [])].filter((c) => c.startsWith('bha-') && c !== 'bha-sel').slice(0, 2).join('.');
  const keyOf = (e) => `${e.tagName.toLowerCase()}.${bhaCls(e) || bhaCls(e.parentElement || e) || '?'}`;
  const pathOf = (e) => { const parts = []; for (let p = e; p && p !== document.body && parts.length < 4; p = p.parentElement) { const c = bhaCls(p); if (c) parts.unshift(c.split('.')[0]); } return parts.join(' > '); };
  const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const scrollY = (e) => { const s = getComputedStyle(e); return /auto|scroll/.test(s.overflowY); };
  const scrollAny = (e) => { const s = getComputedStyle(e); return /auto|scroll/.test(s.overflowY) || /auto|scroll/.test(s.overflowX); };
  const visible = (e) => { if (e.closest(SKIP) || e.closest('[hidden]')) return false; const r = e.getBoundingClientRect(); if (r.width < 40 || r.height < 40) return false; for (let p = e; p; p = p.parentElement) { const s = getComputedStyle(p); if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < 0.05) return false; } return true; };
  const boxes = [...lcd.querySelectorAll('*')].filter((e) => scrollAny(e) && visible(e));
  // ⑬ 막대 자리
  for (const e of boxes) {
    if (!scrollY(e)) continue;
    const s = getComputedStyle(e);
    if (s.scrollbarWidth === 'none' || /stable/.test(s.scrollbarGutter)) continue;
    if (e.scrollHeight <= e.clientHeight + 1) continue; // 지금 넘치는(막대가 생기는) 칸만 — 같은 칸이 탭·내용에 따라 넘치면 그 상태에서 잡힌다
    out.push({ kind: '막대 자리 안 비움', key: keyOf(e), detail: `overflow-y ${s.overflowY} · scrollbar-gutter ${s.scrollbarGutter} — 막대가 생기면 내용 폭이 줄어든다`, rect: null, path: pathOf(e) });
  }
  // ⑫ 스크롤 뒤 바깥 칸
  const inner = boxes.filter((e) => e.scrollHeight > e.clientHeight + 2 || e.scrollWidth > e.clientWidth + 2);
  const seen = new Set();
  for (const e of inner) {
    const anc = [];
    for (let p = e.parentElement; p && p !== document.documentElement; p = p.parentElement) if (p === document.body || scrollAny(p)) anc.push(p);
    if (!anc.length) continue;
    const before = anc.map((a) => ({ a, oy: a.scrollHeight > a.clientHeight, ox: a.scrollWidth > a.clientWidth, st: a.scrollTop, sl: a.scrollLeft }));
    const st0 = e.scrollTop, sl0 = e.scrollLeft;
    const maxY = e.scrollHeight - e.clientHeight, maxX = e.scrollWidth - e.clientWidth;
    let bad = null;
    for (const f of [0.13, 0.37, 0.5, 0.71, 1]) {
      if (maxY > 2) e.scrollTop = Math.round(maxY * f);
      if (maxX > 2) e.scrollLeft = Math.round(maxX * f);
      e.dispatchEvent(new Event('scroll'));
      await frame();
      for (const b of before) {
        const oy = b.a.scrollHeight > b.a.clientHeight, ox = b.a.scrollWidth > b.a.clientWidth;
        if ((oy && !b.oy) || (ox && !b.ox) || b.a.scrollTop !== b.st || b.a.scrollLeft !== b.sl) { bad = { a: b.a, f, h: `${b.a.scrollHeight}/${b.a.clientHeight}`, w: `${b.a.scrollWidth}/${b.a.clientWidth}`, st: b.a.scrollTop }; break; }
      }
      if (bad) break;
    }
    e.scrollTop = st0; e.scrollLeft = sl0; e.dispatchEvent(new Event('scroll'));
    for (const b of before) { b.a.scrollTop = b.st; b.a.scrollLeft = b.sl; }
    if (bad) {
      const k = `${keyOf(e)}→${keyOf(bad.a)}`;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push({ kind: '스크롤 뒤 바깥 칸 넘침', key: k, detail: `안쪽을 ${Math.round(bad.f * 100)}% 내리자 바깥 칸 높이 ${bad.h} · 폭 ${bad.w} · scrollTop ${bad.st} (막대가 생김)`, rect: null, path: pathOf(e) });
    }
  }
  await frame();
  return out;
}

/** ⑭ 상태가 바뀌어도 버튼 자리 고정 (C.816 — 사용자 2026-12-10 "버튼 위치가 바뀌는건 uiux적으로 최악 … 몇번을 강조하냐"). 비동기.
 *  ◀ n ▶ · [−][+] 같은 스테퍼는 값을 끝까지 올렸다 끝까지 내려 보고(원래 값으로 되돌림), 탭 줄은 탭을 하나씩 눌러 보고(원래 탭으로 되돌림)
 *  묶음 안 버튼들의 x·y·폭이 조금이라도(0.5px 넘게) 바뀌면 문제 */
async function stableControlsInPage() {
  const out = [];
  const lcd = document.querySelector('.bha-lcd');
  if (!lcd) return out;
  const SKIP = '.bha-dev__side, .bha-testband, [data-audit-skip], .bha-toast, .bha-toasts, .bha-test, .bha-dev__nav';
  const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 40))));
  const bhaCls = (e) => [...(e.classList || [])].filter((c) => c.startsWith('bha-') && c !== 'bha-sel').slice(0, 2).join('.');
  const keyOf = (e) => `${e.tagName.toLowerCase()}.${bhaCls(e) || bhaCls(e.parentElement || e) || '?'}`;
  const pathOf = (e) => { const parts = []; for (let p = e; p && p !== document.body && parts.length < 4; p = p.parentElement) { const c = bhaCls(p); if (c) parts.unshift(c.split('.')[0]); } return parts.join(' > '); };
  const vis = (e) => { if (!e || !e.isConnected || e.closest(SKIP) || e.closest('[hidden]')) return false; const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false; for (let p = e; p; p = p.parentElement) { const st = getComputedStyle(p); if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) < 0.05) return false; } return true; };
  const off = (b) => b.disabled || b.getAttribute('aria-disabled') === 'true' || b.classList.contains('is-disabled');
  // 묶음을 다시 찾는 길(다시 그려져도): .bha-lcd 아래 자식 번호 사슬
  const cssPath = (e) => { const seg = []; for (let p = e; p && p !== lcd; p = p.parentElement) { const i = [...p.parentElement.children].indexOf(p); seg.unshift(i); } return seg; };
  const byPath = (seg) => { let p = lcd; for (const i of seg) { p = p && p.children[i]; } return p || null; };
  const label = (b) => (b.getAttribute('aria-label') || b.textContent || '').replace(/\s+/g, ' ').trim();
  const icon = (b) => [...b.querySelectorAll('use')].map((u) => `${u.getAttribute('href') || ''} ${u.dataset.i || ''}`).join(' ');
  // 스테퍼 버튼 = 보이는 글이 화살표·± 기호뿐(또는 아이콘만)인 버튼. 뒤로·닫기·화면 이동 버튼('◀ 돌아가기' 등)은 아님 — 눌러 보면 화면을 떠난다
  const stepGlyph = (b) => { const t = (b.textContent || '').replace(/\s+/g, ''); return t === '' || /^(◀|▶|<|>|‹|›|−|-|－|\+|＋)$/.test(t); };
  const navAway = (b) => /뒤로|돌아가|닫기|월드맵|나가기|취소/.test(`${b.getAttribute('aria-label') || ''} ${b.textContent || ''}`);
  const isPrev = (b) => stepGlyph(b) && !navAway(b) && (/^(◀|<|‹|−|-|－)$/.test(label(b)) || /이전|줄이기|내리기|낮추|왼쪽으로/.test(b.getAttribute('aria-label') || '') || /chevron-left|i-minus|i-left|arrow-left|v2-minus/.test(icon(b)));
  const isNext = (b) => stepGlyph(b) && !navAway(b) && (/^(▶|>|›|\+|＋)$/.test(label(b)) || /다음|늘리기|올리기|높이|오른쪽으로/.test(b.getAttribute('aria-label') || '') || /chevron-right|i-plus|i-right|arrow-right|v2-plus/.test(icon(b)));
  const measure = (g) => [...g.querySelectorAll('button, [role="tab"]')].filter(vis).map((b) => { const r = b.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, t: label(b).slice(0, 16) }; });
  const compare = (g, snaps, why) => {
    const n = snaps[0].length;
    if (snaps.some((s) => s.length !== n)) { out.push({ kind: '버튼 자리 바뀜', key: keyOf(g), detail: `${why}: 버튼 수가 ${[...new Set(snaps.map((s) => s.length))].join('/')} 로 바뀜`, rect: null, path: pathOf(g) }); return; }
    for (let k = 0; k < n; k++) {
      const xs = snaps.map((s) => s[k].x), ys = snaps.map((s) => s[k].y), ws = snaps.map((s) => s[k].w);
      const d = (a) => Math.max(...a) - Math.min(...a);
      if (d(xs) > 0.5 || d(ys) > 0.5 || d(ws) > 0.5) { out.push({ kind: '버튼 자리 바뀜', key: `${keyOf(g)}|${snaps[0][k].t}`, detail: `${why}: '${snaps[0][k].t}' 버튼 x ${d(xs).toFixed(1)} · y ${d(ys).toFixed(1)} · 폭 ${d(ws).toFixed(1)}px 움직임`, rect: null, path: pathOf(g) }); return; }
    }
  };
  const seen = new Set();
  // ── 스테퍼 ──
  const prevs = [...lcd.querySelectorAll('button')].filter((b) => vis(b) && isPrev(b));
  for (const p0 of prevs) {
    let g = null;
    for (let a = p0.parentElement, d = 0; a && a !== lcd && d < 3 && !a.matches('.bha-app, .bha-lcdpage__body, .bha-lcdpage__col, .bha-stage'); a = a.parentElement, d++) {
      const nx = [...a.querySelectorAll('button')].find((b) => b !== p0 && vis(b) && isNext(b));
      if (nx) { g = a; break; }
    }
    if (!g || seen.has(g)) continue;
    seen.add(g);
    const seg = cssPath(g);
    const orig = g.textContent;
    const btn = (want) => { const gg = byPath(seg); if (!gg) return null; return [...gg.querySelectorAll('button')].find((b) => vis(b) && (want === 'next' ? isNext(b) : isPrev(b))) || null; };
    const snaps = [measure(g)];
    let ups = 0, lost = false;
    for (let i = 0; i < 12; i++) { const b = btn('next'); if (!b || off(b)) break; b.click(); ups++; await frame(); const gg = byPath(seg); if (!gg) { lost = true; break; } snaps.push(measure(gg)); }
    if (!lost) for (let i = 0; i < ups + 12; i++) { const b = btn('prev'); if (!b || off(b)) break; b.click(); await frame(); const gg = byPath(seg); if (!gg) { lost = true; break; } snaps.push(measure(gg)); }
    // 되돌리기: 처음 글이 될 때까지 다음
    for (let i = 0; i < 30 && !lost; i++) { const gg = byPath(seg); if (!gg || gg.textContent === orig) break; const b = btn('next'); if (!b || off(b)) break; b.click(); await frame(); }
    if (snaps.length > 1) compare(byPath(seg) || g, snaps, '값을 바꿔 가며');
  }
  // ── 탭 줄 ──
  for (const tl of [...lcd.querySelectorAll('[role="tablist"]')].filter(vis)) {
    const tabs = [...tl.querySelectorAll('[role="tab"]')].filter(vis);
    if (tabs.length < 2 || seen.has(tl)) continue;
    seen.add(tl);
    const seg = cssPath(tl);
    const sel = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true' || t.classList.contains('is-active'));
    const snaps = [measure(tl)];
    for (let i = 0; i < tabs.length && i < 8; i++) {
      if (i === sel) continue;
      const cur = byPath(seg); const t = cur && [...cur.querySelectorAll('[role="tab"]')].filter(vis)[i];
      if (!t || off(t)) continue;
      t.click(); await frame();
      const now = byPath(seg); if (!now) break;
      snaps.push(measure(now));
    }
    const cur = byPath(seg); const back = cur && [...cur.querySelectorAll('[role="tab"]')].filter(vis)[Math.max(0, sel)];
    if (back) { back.click(); await frame(); }
    if (snaps.length > 1) compare(byPath(seg) || tl, snaps, '탭을 바꿔 가며');
  }
  return out;
}

module.exports = { stableControlsInPage, scrollSpillInPage, layoutInPage, fingerprintInPage, clickablesInPage, markInPage, selectedTabInPage };
