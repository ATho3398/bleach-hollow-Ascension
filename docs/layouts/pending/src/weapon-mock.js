// L3 무기 강화 화면 시안 (목업 — 게임 코드 아님). weapon-capture.cjs 가 실제 게임 가방 '무기' 탭을 띄운 뒤 이 파일을 넣고
// window.weaponMock(안, 화면, 데이터) 로 탭 본문(.bha-lcdpage__body)만 바꿔 그린다. 칼 그림 = 지금 게임 무기 탭의 그 SVG(.bha-wpboard__art)를 복제.
// 꾸밈은 bha 클래스·토큰만(배치용 규칙만 아래 CSS — 새 색·간격 값 없음, 전부 var(--bha-*)).
(() => {
  const CSS = `
  .wmk { position: absolute; inset: 0; }
  .wmk-art { position: absolute; overflow: hidden; }
  .wmk-art > svg { position: absolute; left: 0; top: 0; width: var(--s); height: var(--s); max-width: none; max-height: none; }
  .wmk-art .bha-wpboard__line { display: none; }
  .wmk-art.wmk-focus .bha-wpart, .wmk-art.wmk-focus .bha-wpart__wrap, .wmk-art.wmk-focus .bha-wpart__edge, .wmk-art.wmk-focus .bha-wpart__mark { opacity: 0.28; }
  .wmk-art.wmk-focus [data-p].wmk-hl { opacity: 1; stroke: var(--bha-accent); stroke-width: 2.5; }
  .wmk-art.wmk-focus .bha-wpart__mark.wmk-hl { stroke: var(--bha-accent); stroke-width: 3; }
  .wmk-who { position: absolute; left: var(--bha-sp-4); top: var(--bha-sp-3); display: flex; flex-direction: column; gap: var(--bha-sp-1); z-index: 3; }
  .wmk-who b { font: var(--bha-fw-heavy) var(--bha-fs-lg)/1.1 var(--bha-font-display); color: var(--bha-text-1); }
  .wmk-who small { font-size: var(--bha-fs-xs); color: var(--bha-text-3); }
  .wmk .bha-wpability { position: absolute; z-index: 3; }
  /* A: 표시점 + 이름표 */
  .wmk-dot { position: absolute; z-index: 3; transform: translate(-50%, -50%); width: 22px; height: 22px; border-radius: 50%; border: 0; padding: 0;
    background: var(--bha-bg-0); box-shadow: 0 0 0 2px var(--bha-accent), 0 0 0 5px var(--bha-accent-soft); color: var(--bha-accent); font: var(--bha-fw-heavy) var(--bha-fs-xs)/22px var(--bha-font-num); text-align: center; }
  .wmk-tag { position: absolute; z-index: 3; display: flex; align-items: baseline; gap: var(--bha-sp-2); padding: var(--bha-sp-2) var(--bha-sp-4); border: 0; border-radius: var(--bha-r-sm);
    background: var(--bha-bg-2); box-shadow: inset 0 0 0 1px var(--bha-line-2); color: var(--bha-text-1); font: var(--bha-fw-bold) var(--bha-fs-sm)/1.1 var(--bha-font-body); white-space: nowrap; }
  .wmk-tag b { color: var(--bha-accent); font-family: var(--bha-font-num); }
  .wmk-tick { position: absolute; z-index: 2; height: 0; border-top: 1px solid var(--bha-line-2); transform-origin: 0 0; }
  /* B: 지시선 + 부위 카드 */
  .wmk-card { position: absolute; z-index: 3; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; gap: var(--bha-sp-1); width: 112px; padding: var(--bha-sp-3) var(--bha-sp-2);
    border: 0; border-radius: var(--bha-r-sm); background: var(--bha-bg-2); box-shadow: inset 0 0 0 1px var(--bha-line-2); color: var(--bha-text-1); font: inherit; line-height: 1.1; }
  .wmk-card small { font-size: var(--bha-fs-xs); color: var(--bha-text-2); }
  .wmk-card b { font: var(--bha-fw-heavy) var(--bha-fs-md)/1.1 var(--bha-font-num); color: var(--bha-accent); }
  .wmk-card span { font-size: var(--bha-fs-xs); color: var(--bha-good); font-weight: var(--bha-fw-bold); }
  .wmk-lead { position: absolute; z-index: 2; width: 0; border-left: 1px dashed var(--bha-line-2); }
  .wmk-lead::after { content: ''; position: absolute; left: -4px; bottom: -4px; width: 7px; height: 7px; border-radius: 50%; background: var(--bha-accent); }
  /* C: 부위 영역 하이라이트 */
  .wmk-zone { position: absolute; z-index: 3; border: 0; padding: 0; border-radius: var(--bha-r-sm); background: var(--bha-accent-soft); box-shadow: inset 0 0 0 1px var(--bha-accent); }
  .wmk-zone.is-on { box-shadow: inset 0 0 0 2px var(--bha-accent-hi); }
  .wmk-zlabel { position: absolute; z-index: 3; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; gap: var(--bha-sp-1); color: var(--bha-text-1); font: var(--bha-fw-bold) var(--bha-fs-sm)/1.1 var(--bha-font-body); white-space: nowrap; }
  .wmk-zlabel b { color: var(--bha-accent); font-family: var(--bha-font-num); }
  .wmk-zlabel.is-up { flex-direction: column-reverse; }
  /* 상세 창 공통: 반은 그림, 반은 숫자 */
  .wmk-scrim { position: absolute; inset: 0; z-index: 10; background: var(--bha-scrim); }
  .wmk-win { position: absolute; z-index: 11; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); overflow: hidden; padding: 0; }
  .wmk-pic { position: relative; min-width: 0; background: var(--bha-bg-0); }
  .wmk-pic__t { position: absolute; left: var(--bha-sp-4); top: var(--bha-sp-3); z-index: 3; font: var(--bha-fw-heavy) var(--bha-fs-xl)/1 var(--bha-font-display); color: var(--bha-text-1); }
  .wmk-info { display: flex; flex-direction: column; gap: var(--bha-sp-3); min-width: 0; padding: var(--bha-sp-5) var(--bha-sp-5) var(--bha-sp-4); }
  .wmk-info__head { display: flex; align-items: baseline; justify-content: space-between; gap: var(--bha-sp-4); }
  .wmk-info__head h2 { margin: 0; font: var(--bha-fw-heavy) var(--bha-fs-lg)/1.1 var(--bha-font-display); color: var(--bha-text-1); }
  .wmk-info__lv { font: var(--bha-fw-heavy) var(--bha-fs-xl)/1 var(--bha-font-num); color: var(--bha-accent); }
  .wmk-info__lv small { font-size: var(--bha-fs-sm); color: var(--bha-text-3); }
  .wmk-pips { display: grid; grid-template-columns: repeat(10, 1fr); gap: var(--bha-sp-1); }
  .wmk-pips i { height: 5px; border-radius: 1px; background: var(--bha-bg-3); }
  .wmk-pips i.is-on { background: var(--bha-accent); }
  .wmk-pips i.is-next { background: var(--bha-accent-soft); box-shadow: inset 0 0 0 1px var(--bha-accent); }
  .wmk-step { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: var(--bha-sp-3); padding: var(--bha-sp-3) var(--bha-sp-4); border-radius: var(--bha-r-sm); background: var(--bha-bg-0); }
  .wmk-step > div { display: flex; flex-direction: column; gap: var(--bha-sp-1); min-width: 0; }
  .wmk-step > div:last-child { text-align: right; }
  .wmk-step small { font-size: var(--bha-fs-xs); color: var(--bha-text-3); }
  .wmk-step b { font: var(--bha-fw-bold) var(--bha-fs-sm)/1.2 var(--bha-font-body); color: var(--bha-text-1); word-break: keep-all; }
  .wmk-step > div:last-child b { color: var(--bha-good); }
  .wmk-step .bha-icon { color: var(--bha-text-3); }
  .wmk-cost { display: flex; gap: var(--bha-sp-3); flex-wrap: wrap; }
  .wmk-cost .bha-chip b { font-family: var(--bha-font-num); }
  .wmk-cost .bha-chip small { color: var(--bha-text-3); font-size: var(--bha-fs-xs); }
  .wmk-info .bha-btn { margin-top: auto; }
  .wmk-x { position: absolute; z-index: 12; }
  .wmk-eng { display: flex; gap: var(--bha-sp-4); }
  .wmk-eng .bha-eqslot { width: 64px; height: 52px; }
  .wmk-eng .bha-eqslot.is-locked { opacity: 0.55; }
  .wmk-eng .bha-eqslot .bha-icon { width: 20px; height: 20px; }
  /* B 상세: 화면 전체 전환 */
  .wmk-bar { position: absolute; left: 0; right: 0; top: 0; height: 40px; display: flex; align-items: center; gap: var(--bha-sp-4); z-index: 4; }
  .wmk-bar .bha-tabs { flex: 1 1 auto; }
  /* C 상세: 오른쪽 반쪽이 미끄러져 들어옴 */
  .wmk-sheet { position: absolute; top: 0; bottom: 0; right: 0; width: 50%; z-index: 11; border-radius: var(--bha-r-md) 0 0 var(--bha-r-md); box-shadow: var(--bha-shadow-2); }
  .wmk-grab { position: absolute; left: -14px; top: 50%; transform: translateY(-50%); z-index: 12; width: 14px; height: 56px; border: 0; padding: 0; border-radius: var(--bha-r-sm) 0 0 var(--bha-r-sm); background: var(--bha-bg-2); box-shadow: inset 0 0 0 1px var(--bha-line-2); color: var(--bha-text-2); }
  .wmk-grab .bha-icon { width: 14px; height: 14px; }
  .wmk-mini { position: absolute; left: var(--bha-sp-4); bottom: var(--bha-sp-4); z-index: 4; display: flex; gap: var(--bha-sp-2); }
  .wmk-mini button { border: 0; padding: var(--bha-sp-2) var(--bha-sp-3); border-radius: var(--bha-r-sm); background: var(--bha-bg-2); box-shadow: inset 0 0 0 1px var(--bha-line-2); color: var(--bha-text-2); font: var(--bha-fw-bold) var(--bha-fs-xs)/1.1 var(--bha-font-body); }
  .wmk-mini button.is-on { color: var(--bha-text-1); box-shadow: inset 0 0 0 2px var(--bha-accent); }
  `;
  const h = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const PARTS = ['handle', 'guard', 'blade', 'engrave'];
  /** 부위 → 칼 축 위 거리 t (weaponView.ts PART_SPOTS 와 같은 값) · 하이라이트할 SVG 조각 */
  const T = { handle: 18, guard: 36, blade: 70, engrave: 96 };
  const PIECES = { handle: ['bha-wpart--handle', 'bha-wpart--pommel', 'bha-wpart__wrap'], guard: ['bha-wpart--guard', 'bha-wpart--collar'], blade: ['bha-wpart--blade', 'bha-wpart__edge'], engrave: ['bha-wpart__mark'] };
  /** 상세 그림 확대 크기(정사각 S px) — 긴 칼날은 덜, 작은 코등이·각인은 더 당긴다 */
  const ZOOM = { handle: 520, guard: 720, blade: 330, engrave: 720 };
  const ZONE = { handle: [0, 34.5], guard: [34.5, 41.5], blade: [41.5, 89], engrave: [89, 102] };

  /** 칼 그림 상자: 지금 게임 SVG(0~100 좌표)를 정사각 S px 로 그려, 축 위 점 t 가 상자 안 (cx, cy) 에 오게 놓고 deg 만큼 돌린다 */
  function art(D, { w, h: hh, S, t, cx = w / 2, cy = hh / 2, deg = 0, focus = null }) {
    const box = h('div', 'wmk-art');
    box.style.width = `${w}px`; box.style.height = `${hh}px`;
    const svg = D.svg.cloneNode(true);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.removeAttribute('class'); // 게임 판 크기 규칙(.bha-wpboard__art 100%)을 떼고 정사각 S px 로
    box.style.setProperty('--s', `${S}px`);
    const px = ((8 + Math.SQRT1_2 * t) / 100) * S, py = ((92 - Math.SQRT1_2 * t) / 100) * S;
    svg.style.left = `${cx - px}px`; svg.style.top = `${cy - py}px`;
    svg.style.transformOrigin = `${px}px ${py}px`; svg.style.transform = `rotate(${deg}deg)`;
    for (const p of PARTS) for (const c of PIECES[p]) svg.querySelectorAll(`.${c}`).forEach((n) => { n.dataset.p = p; if (p === focus) n.classList.add('wmk-hl'); });
    if (focus) box.classList.add('wmk-focus');
    box.append(svg);
    /** 축 위 점 t2 의 상자 안 좌표 (돌림 반영) */
    box.at = (t2, off = 0) => {
      const a = (deg * Math.PI) / 180, d = ((t2 - t) * S) / 100, o = (off * S) / 100;
      const x = Math.SQRT1_2 * d + Math.SQRT1_2 * o; // 축 방향(오른쪽 위) + 축에 수직(날 쪽)
      const y = -Math.SQRT1_2 * d + Math.SQRT1_2 * o;
      return { x: cx + x * Math.cos(a) - y * Math.sin(a), y: cy + x * Math.sin(a) + y * Math.cos(a) };
    };
    return box;
  }
  const place = (n, x, y) => { n.style.left = `${x}px`; n.style.top = `${y}px`; return n; };

  function who(D) {
    const w = h('div', 'wmk-who');
    w.append(h('b', '', D.weaponName), h('small', '', `부위 강화 합 +${D.sum} · 각인 칸 ${D.slots}`));
    return w;
  }
  function ability(D, css) {
    const a = D.ability.cloneNode(true);
    Object.assign(a.style, css);
    return a;
  }

  /** 설명 반쪽: 이름 · +n/10 · 칸 10개 · 지금 → 다음 · 비용(가진 것) · [강화] · 각인이면 각인 칸 3개. 설명 문장 없음 */
  function info(D, part) {
    const P = D.parts[part];
    const box = h('div', 'wmk-info');
    const head = h('div', 'wmk-info__head');
    const lv = h('span', 'wmk-info__lv', `+${P.lv}`);
    lv.append(h('small', '', ` / ${D.max}`));
    head.append(h('h2', '', P.name), lv);
    const pips = h('div', 'wmk-pips');
    for (let i = 1; i <= D.max; i++) pips.append(h('i', i <= P.lv ? 'is-on' : i === P.lv + 1 ? 'is-next' : ''));
    const step = h('div', 'wmk-step');
    const a = h('div'); a.append(h('small', '', `지금 +${P.lv}`), h('b', '', P.now));
    const b = h('div'); b.append(h('small', '', `다음 +${P.lv + 1}`), h('b', '', P.next));
    step.append(a, D.icon('i-chevron-right'), b);
    const cost = h('div', 'wmk-cost');
    const g = h('span', 'bha-chip bha-chip--gold'); g.append(D.icon('v2-coin'), h('b', '', String(P.cost.gold)), h('small', '', `/ ${D.have.gold}`));
    const s = h('span', 'bha-chip'); s.append(D.icon('v2-refine'), h('b', '', `${D.stoneName} ${P.cost.stones}`), h('small', '', `/ ${D.have.stones}`));
    cost.append(g, s);
    box.append(head, pips, step);
    if (part === 'engrave') {
      const eng = h('div', 'wmk-eng');
      for (const e of D.engr) {
        const b2 = h('button', `bha-eqslot bha-wpengrave${e.grade ? ` is-grade-${e.grade}` : ' is-empty'}${e.locked ? ' is-locked' : ''}`);
        b2.append(D.icon(e.locked ? 'i-lock' : 'i-rare'), h('span', 'bha-eqslot__name', e.label));
        eng.append(b2);
      }
      box.append(eng);
    }
    const btn = h('button', 'bha-btn bha-btn--primary bha-btn--block');
    btn.append(D.icon('i-plus'), `강화 +${P.lv + 1}`);
    box.append(cost, btn);
    return box;
  }

  /* ───────── A: 표시점 + 이름표 → 가운데 창 (그림 = 그 부위 확대) ───────── */
  function mainA(root, D, W, H) {
    const S = 470, deg = 27;
    const sw = art(D, { w: W, h: H, S, t: 60.5, cx: W * 0.47, cy: H * 0.5, deg });
    root.append(sw, who(D));
    const tagAt = { handle: [-6, 'below'], guard: [6, 'below'], blade: [-6, 'above'], engrave: [8, 'above'] };
    PARTS.forEach((p, i) => {
      const c = sw.at(T[p]);
      root.append(place(h('button', 'wmk-dot', String(i + 1)), c.x, c.y));
      const P = D.parts[p];
      const tag = h('button', 'wmk-tag', `${P.name} `); tag.append(h('b', '', `+${P.lv}`));
      const [dx, side] = tagAt[p];
      const ty = side === 'above' ? c.y - 52 : c.y + 30;
      root.append(place(tag, c.x + dx - 36, ty));
      const tk = h('i', 'wmk-tick'); const y0 = side === 'above' ? ty + 26 : ty; tk.style.width = `${Math.abs(y0 - c.y) - 11}px`;
      tk.style.transform = `rotate(${side === 'above' ? 90 : -90}deg)`; root.append(place(tk, c.x, side === 'above' ? y0 : y0));
    });
    root.append(ability(D, { right: '0', bottom: '0', width: '44%', height: '86px' }));
  }
  function detailA(root, D, W, H, part) {
    mainA(root, D, W, H);
    root.append(h('div', 'wmk-scrim'));
    const win = h('section', 'bha-panel bha-panel--raised wmk-win');
    Object.assign(win.style, { left: '20px', right: '20px', top: '6px', bottom: '6px' });
    const pic = h('div', 'wmk-pic');
    const pw = (W - 40) / 2, ph = H - 12;
    pic.append(art(D, { w: pw, h: ph, S: ZOOM[part], t: part === 'blade' ? 80 : T[part], deg: 27, focus: part }), h('span', 'wmk-pic__t', D.parts[part].name));
    const inf = info(D, part); inf.querySelector('.wmk-info__head').style.marginRight = '40px';
    win.append(pic, inf);
    root.append(win);
    const x = h('button', 'bha-btn bha-btn--ghost bha-btn--sm wmk-x'); x.append(D.icon('i-close'));
    root.append(place(x, W - 20 - 44, 10));
  }

  /* ───────── B: 지시선 + 부위 카드 → 화면 전체 전환 (그림 = 칼 전체에 부위 강조) ───────── */
  function mainB(root, D, W, H) {
    const S = 494;
    const sw = art(D, { w: W, h: H, S, t: 60.5, cx: W / 2 - 6, cy: 128, deg: 45 });
    root.append(sw);
    const cardY = 2;
    const xs = { handle: sw.at(T.handle).x, guard: sw.at(T.guard).x, blade: sw.at(T.blade).x, engrave: sw.at(T.engrave).x };
    // 카드 x: 손잡이·코등이가 가까워 칸끼리 겹치지 않게 벌린다(지시선은 부위 바로 위로)
    const cx = { handle: 70, guard: 196, blade: 360, engrave: 520 };
    PARTS.forEach((p) => {
      const P = D.parts[p];
      const c = h('button', 'wmk-card');
      c.append(h('small', '', P.name), h('b', '', `+${P.lv}/${D.max}`), h('span', '', P.now));
      root.append(place(c, cx[p], cardY));
      const top = cardY + 66, y = sw.at(T[p]).y - 12;
      // 카드 아래 → 부위 위: 꺾임 1번(세로 → 가로 → 세로 대신, 가로 어긋남은 위쪽 가로선으로)
      const v1 = h('i', 'wmk-lead'); v1.style.height = `${y - top}px`; root.append(place(v1, xs[p], top));
      if (Math.abs(cx[p] - xs[p]) > 2) {
        const hz = h('i', 'wmk-tick'); hz.style.width = `${Math.abs(cx[p] - xs[p])}px`; hz.style.borderTopStyle = 'dashed';
        root.append(place(hz, Math.min(cx[p], xs[p]), top));
      }
    });
    root.append(who(D));
    root.querySelector('.wmk-who').style.cssText = 'left:auto;right:8px;top:auto;bottom:92px;align-items:flex-end;';
    root.append(ability(D, { left: '0', right: '0', bottom: '0', height: '86px' }));
  }
  function detailB(root, D, W, H, part) {
    const bar = h('div', 'wmk-bar');
    const back = h('button', 'bha-btn bha-btn--ghost bha-btn--sm'); back.append(D.icon('i-chevron-left'), D.weaponName);
    const tabs = h('div', 'bha-tabs bha-itemtabs');
    PARTS.forEach((p) => { const t = h('button', `bha-tab bha-itemtab${p === part ? ' is-on bha-sel' : ''}`); t.append(h('span', 'bha-itemtab__label', `${D.parts[p].name} +${D.parts[p].lv}`)); tabs.append(t); });
    bar.append(back, tabs);
    root.append(bar);
    const pic = h('div', 'wmk-pic');
    Object.assign(pic.style, { position: 'absolute', left: '0', top: '46px', width: `${W / 2 - 4}px`, bottom: '0', borderRadius: 'var(--bha-r-md)' });
    const pw = W / 2 - 4, ph = H - 46;
    const sw = art(D, { w: pw, h: ph, S: 300, t: 60.5, cx: pw / 2 - 4, cy: ph / 2 + 4, deg: 0, focus: part });
    pic.append(sw);
    const c = sw.at(T[part]);
    const ring = h('i', 'wmk-dot'); ring.style.background = 'transparent'; ring.style.width = '40px'; ring.style.height = '40px';
    pic.append(place(ring, c.x, c.y));
    root.append(pic);
    const side = h('section', 'bha-panel wmk-sidepanel');
    Object.assign(side.style, { position: 'absolute', right: '0', top: '46px', bottom: '0', width: `${W / 2 - 4}px`, padding: '0', display: 'flex' });
    const inf = info(D, part); inf.style.flex = '1 1 auto';
    side.append(inf);
    root.append(side);
  }

  /* ───────── C: 부위 영역 하이라이트 → 반쪽 시트가 미끄러져 들어옴 (그림 = 칼 화면이 그 부위 확대로 당겨짐) ───────── */
  function zones(root, sw, D, sel) {
    PARTS.forEach((p, i) => {
      const [t0, t1] = ZONE[p];
      const a = sw.at(t0), b = sw.at(t1);
      const z = h('button', `wmk-zone${p === sel ? ' is-on' : ''}`);
      const pad = p === 'guard' ? 30 : p === 'engrave' ? 14 : 20;
      Object.assign(z.style, { left: `${a.x}px`, top: `${a.y - pad}px`, width: `${b.x - a.x}px`, height: `${pad * 2}px` });
      root.append(z);
      const P = D.parts[p];
      const up = i % 2 === 1;
      const lb = h('span', `wmk-zlabel${up ? ' is-up' : ''}`); lb.append(h('span', '', P.name), h('b', '', `+${P.lv}/${D.max}`));
      root.append(place(lb, (a.x + b.x) / 2, up ? a.y - pad - 40 : a.y + pad + 6));
    });
  }
  function mainC(root, D, W, H) {
    const S = 494;
    const sw = art(D, { w: W, h: H, S, t: 60.5, cx: W / 2 - 6, cy: 108, deg: 45 });
    root.append(sw);
    zones(root, sw, D, null);
    root.append(who(D));
    root.append(ability(D, { left: '0', right: '0', bottom: '0', height: '86px' }));
  }
  function detailC(root, D, W, H, part) {
    // 칼 화면이 왼쪽 반으로 밀리며 그 부위로 당겨짐(확대) — 영역 표시는 남아서 옆 부위를 바로 누를 수 있다
    const half = W / 2;
    const sw = art(D, { w: half, h: H, S: ZOOM[part], t: part === 'blade' ? 80 : T[part], cx: half / 2, cy: H / 2 - 10, deg: 45, focus: part });
    root.append(sw);
    const tag = h('span', 'wmk-pic__t', D.parts[part].name); root.append(tag);
    const mini = h('div', 'wmk-mini');
    PARTS.forEach((p) => mini.append(h('button', p === part ? 'is-on' : '', `${D.parts[p].name} +${D.parts[p].lv}`)));
    root.append(mini);
    const sheet = h('section', 'bha-panel bha-panel--raised wmk-sheet');
    Object.assign(sheet.style, { padding: '0', display: 'flex' });
    const inf = info(D, part); inf.style.flex = '1 1 auto';
    const grab = h('button', 'wmk-grab'); grab.append(D.icon('i-chevron-right'));
    sheet.append(grab, inf);
    root.append(sheet);
  }

  window.weaponMock = (variant, mode, D, part) => {
    if (!document.getElementById('wmk-css')) { const st = h('style'); st.id = 'wmk-css'; st.textContent = CSS; document.head.append(st); }
    const body = document.querySelector('.bha-weapon-page .bha-lcdpage__body');
    const r = body.getBoundingClientRect();
    const root = h('div', 'wmk');
    body.style.position = 'relative';
    body.replaceChildren(root);
    const W = r.width, H = r.height;
    ({ A: { main: mainA, detail: detailA }, B: { main: mainB, detail: detailB }, C: { main: mainC, detail: detailC } })[variant][mode](root, D, W, H, part);
  };
})();
