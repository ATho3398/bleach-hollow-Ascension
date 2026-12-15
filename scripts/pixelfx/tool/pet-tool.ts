// 이펙트 배치 도구 '펫' 탭 (C.485 → C.877 몸 형태별, 사용자 2026-12-15 "펫 배치도구 ㅇㅇ" · 12-14 "내가 잡아놓은대로 하면 되는데"):
// 몸 형태(place.json bodyForms — 호로형·인간형)마다 방 화면 1배 캡처 위에 펫을 얹고, 끌거나 버튼으로 자리를 잡는다.
// 형태 자리 = 펫 발바닥 가운데(보이는 몸 아래 가운데) − 캐릭터 발 가운데·발바닥 줄 (CSS px, 무대 캐릭터 키 = refTall). 게임은 그 형태의 방·원정·전투에 그대로 쓴다(키 비례).
// 형태 자리를 안 잡은 펫은 게임 자동 자리(파란 점선)를 그대로 쓴다. 크기·좌우 반전은 두 형태 공통.
// 저장 = 아티팩트 db `fx/pets-editor`(편집 중)·`fx/pets-fixed`(확정), 문서 필드 json = { stamp: "p3", places: { "<그림 키>": { scale, flip, forms: { "<형태>": { dx, dy } } } }, at }
// (p1·p2 = 형태 칸 없던 옛 값 — 크기·반전만 읽는다). 사용자가 "ㅇㅋ" 하면 Claude 가 apply-pets.mjs 로 `src/data/pets/place.json` 에 넣는다 (README.md).
// fx-tool.ts 와는 #modes 줄의 '펫' 칩 하나로만 이어진다(누르면 body.petmode — 다른 편집 칸은 CSS 로 숨김).
type Box = { x: number; y: number; w: number; h: number };
export interface PetToolData {
  stamp: string;
  scale: number; // 게임의 그림 펫 기본 표시 배율
  forms: Record<string, { name: string; bg: string; foot: number; feet: number; tall: number; ref: number; autos: Record<string, { dx: number; dy: number }> }>;
  pets: { key: string; label: string; art: string; box: Box | null }[];
  defaults: Record<string, { dx: number; dy: number; scale?: number; flip?: boolean; forms?: Record<string, { dx: number; dy: number }> }>;
}
type XY = { dx: number; dy: number };
type Place = { scale: number; flip: boolean; forms: Record<string, XY> };
type DocRef = { get(): Promise<{ exists: boolean; data(): Record<string, unknown> | undefined }>; set(d: Record<string, unknown>): Promise<void> };
declare const claude: { use(name: 'db'): Promise<{ doc(path: string): DocRef } | null> } | undefined;

export function mountPetTool(P: PetToolData): void {
  const $ = (id: string) => document.getElementById(id)!;
  const h = (tag: string, cls: string, text = ''): HTMLElement => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
  const LS = 'fx-pet-places-p3';
  const FORMS = Object.keys(P.forms);
  const def = (k: string): Place => {
    const d = P.defaults[k];
    return { scale: d?.scale ?? P.scale, flip: !!d?.flip, forms: Object.fromEntries(Object.entries(d?.forms ?? {}).map(([f, v]) => [f, { dx: v.dx, dy: v.dy }])) };
  };
  const places: Record<string, Place> = Object.fromEntries(P.pets.map((p) => [p.key, def(p.key)]));
  let cur = P.pets[0]!.key;
  let form = FORMS[0]!;
  let db: { doc(path: string): DocRef } | null = null;
  let timer = 0;
  const status = (t: string) => { $('petstatus').textContent = t; };
  const body = () => ({ stamp: P.stamp, places, at: Date.now() });
  const clampS = (v: number) => Math.max(0.5, Math.min(4, Math.round(v * 100) / 100));
  const auto = (k: string, f = form): XY => P.forms[f]!.autos[k] ?? { dx: 0, dy: 0 };
  /** 지금 형태 자리 (안 잡았으면 자동 자리) */
  const pos = (k: string, f = form): XY => places[k]!.forms[f] ?? auto(k, f);
  const load = (raw: unknown): boolean => {
    try {
      const j = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (!j || !['p1', 'p2', P.stamp].includes(j.stamp) || typeof j.places !== 'object') return false;
      for (const p of P.pets) {
        const v = j.places[p.key];
        if (!v) continue;
        const pl = places[p.key]!;
        if (Number.isFinite(v.scale)) pl.scale = clampS(v.scale);
        if (typeof v.flip === 'boolean') pl.flip = v.flip;
        if (j.stamp === P.stamp && v.forms && typeof v.forms === 'object') {
          pl.forms = {};
          for (const f of FORMS) { const q = v.forms[f]; if (q && Number.isFinite(q.dx) && Number.isFinite(q.dy)) pl.forms[f] = { dx: Math.round(q.dx), dy: Math.round(q.dy) }; }
        }
      }
      return true;
    } catch { return false; }
  };

  // 펫 그림 맨 아래 보이는 줄 (게임 footFromMask 와 같이 첫 장 실제 발바닥) — 그림별 캐시
  const bottoms = new Map<string, number>();
  const bottomOf = (im: HTMLImageElement, key: string, box: Box | null): number => {
    if (bottoms.has(key)) return bottoms.get(key)!;
    const w = im.naturalWidth, hh = im.naturalHeight;
    let low = box ? box.y + box.h : hh; // 못 읽으면 합집합 상자 아래
    try {
      const c = document.createElement('canvas'); c.width = w; c.height = hh;
      const ctx = c.getContext('2d')!; ctx.drawImage(im, 0, 0);
      const d = ctx.getImageData(0, 0, w, hh).data;
      let l = 0;
      for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3]! > 60) l = y + 1;
      if (l > 0) low = l;
    } catch { /* 못 읽음 */ }
    if (w) bottoms.set(key, low);
    return low;
  };

  // ── 무대: 방 캡처(844×390)에서 캐릭터 둘레만 잘라 크게 ──
  const VIEW = { x: 240, y: 70, w: 420, h: 240 };
  const stage = $('petstage'), world = $('petworld'), bg = $('petbg') as HTMLImageElement, img = $('petimg') as HTMLImageElement, base = $('petbase');
  let k = 1;
  const fit = () => { k = stage.clientWidth / VIEW.w; stage.style.height = `${Math.round(VIEW.h * k)}px`; world.style.transform = `scale(${k}) translate(${-VIEW.x}px, ${-VIEW.y}px)`; };
  /** 펫 그림 상자 자리 (무대 px): 발바닥 가운데 = 캐릭터 발 가운데·발바닥 + 값 × (무대 키 ÷ refTall) — 게임 formShift 와 같은 식 */
  const boxAt = (v: XY, nw: number, nh: number, sc: number, flip: boolean, low: number, box: Box | null) => {
    const F = P.forms[form]!, kk = F.tall / F.ref;
    const b = box ?? { x: 0, y: 0, w: nw, h: nh };
    const visL = flip ? nw - (b.x + b.w) : b.x;
    return { left: F.foot + v.dx * kk - (visL + b.w / 2) * sc, top: F.feet + v.dy * kk - low * sc, w: nw * sc, h: nh * sc };
  };
  const draw = () => {
    const F = P.forms[form]!, pl = places[cur]!, pet = P.pets.find((p) => p.key === cur)!;
    if (bg.dataset.form !== form) { bg.src = F.bg; bg.dataset.form = form; }
    if (img.dataset.key !== cur) { img.src = pet.art; img.dataset.key = cur; }
    const nw = img.naturalWidth || 48, nh = img.naturalHeight || 48;
    const low = img.naturalWidth ? bottomOf(img, cur, pet.box) : nh;
    const v = pos(cur), a = auto(cur);
    for (const [el, xy] of [[img, v], [base, a]] as [HTMLElement, XY][]) {
      const r = boxAt(xy, nw, nh, pl.scale, pl.flip, low, pet.box);
      el.style.left = `${r.left}px`; el.style.top = `${r.top}px`; el.style.width = `${r.w}px`; el.style.height = `${r.h}px`;
    }
    const mine = !!pl.forms[form];
    $('petval').textContent = `${pet.label} · ${F.name}: 오른쪽 ${v.dx} · 아래 ${v.dy}${mine ? '' : ' (자동 자리 — 옮기면 내 자리)'} · 크기 ${pl.scale}배${pl.flip ? ' · 좌우 반전' : ''}`;
    ($('petscale') as HTMLInputElement).value = String(pl.scale);
    img.style.transform = pl.flip ? 'scaleX(-1)' : '';
    ($('petflip') as HTMLInputElement).checked = pl.flip;
    ($('petdx') as HTMLInputElement).value = String(v.dx); ($('petdy') as HTMLInputElement).value = String(v.dy);
    for (const b of $('petlist').querySelectorAll<HTMLElement>('.chip')) { const q = places[b.dataset.key!]!; b.setAttribute('aria-pressed', String(b.dataset.key === cur)); b.classList.toggle('has-ov', !!q.forms[form]); }
    for (const b of $('petrooms').querySelectorAll<HTMLElement>('.chip')) b.setAttribute('aria-pressed', String(b.dataset.form === form));
    $('petsummary').textContent = FORMS.map((f) => `[${P.forms[f]!.name}]\n` + P.pets.map((p) => { const q = places[p.key]!.forms[f]; return `  ${p.label}  ${q ? `${q.dx}, ${q.dy}` : '자동'}`; }).join('\n')).join('\n')
      + '\n[공통]\n' + P.pets.map((p) => `  ${p.label}  ${places[p.key]!.scale}배${places[p.key]!.flip ? ' · 반전' : ''}`).join('\n');
  };
  const changed = () => {
    draw();
    try { localStorage.setItem(LS, JSON.stringify(body())); } catch { /* 저장소 없음 */ }
    window.clearTimeout(timer);
    timer = window.setTimeout(async () => {
      if (!db) return;
      try { await db.doc('fx/pets-editor').set({ json: JSON.stringify(body()) }); status('편집 값 저장됨 (확정 전)'); } catch { status('서버 저장 실패 — 이 기기에만 남았다'); }
    }, 700);
  };
  const setPos = (dx: number, dy: number) => { places[cur]!.forms[form] = { dx: Math.max(-300, Math.min(300, Math.round(dx))), dy: Math.max(-250, Math.min(150, Math.round(dy))) }; changed(); };
  const move = (dx: number, dy: number) => { const v = pos(cur); setPos(v.dx + dx, v.dy + dy); };

  // 목록
  for (const [id, F] of Object.entries(P.forms)) { const b = h('button', 'chip', F.name) as HTMLButtonElement; b.type = 'button'; b.dataset.form = id; b.setAttribute('role', 'tab'); b.onclick = () => { form = id; draw(); }; $('petrooms').append(b); }
  for (const p of P.pets) {
    const b = h('button', 'chip', p.label) as HTMLButtonElement; b.type = 'button'; b.dataset.key = p.key;
    b.onclick = () => { cur = p.key; draw(); };
    $('petlist').append(b);
  }
  // 끌기 (무대 px → 값: 무대 키 ÷ refTall 로 나눔)
  let drag: { x: number; y: number; dx: number; dy: number } | null = null;
  stage.addEventListener('pointerdown', (ev) => { const v = pos(cur); drag = { x: ev.clientX, y: ev.clientY, dx: v.dx, dy: v.dy }; stage.setPointerCapture(ev.pointerId); });
  stage.addEventListener('pointermove', (ev) => { if (!drag) return; const F = P.forms[form]!, kk = F.tall / F.ref; setPos(drag.dx + (ev.clientX - drag.x) / k / kk, drag.dy + (ev.clientY - drag.y) / k / kk); });
  const end = () => { drag = null; };
  stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
  // 버튼·숫자 칸
  for (const b of $('petnudge').querySelectorAll<HTMLButtonElement>('button')) b.onclick = () => move(Number(b.dataset.dx ?? 0), Number(b.dataset.dy ?? 0));
  for (const [id, key] of [['petdx', 'dx'], ['petdy', 'dy']] as [string, 'dx' | 'dy'][]) ($(id) as HTMLInputElement).onchange = (ev) => { const n = Number((ev.target as HTMLInputElement).value); if (Number.isFinite(n)) { const v = pos(cur); setPos(key === 'dx' ? n : v.dx, key === 'dy' ? n : v.dy); } };
  const size = (v: number) => { if (Number.isFinite(v)) { places[cur]!.scale = clampS(v); changed(); } };
  ($('petscale') as HTMLInputElement).onchange = (ev) => size(Number((ev.target as HTMLInputElement).value));
  ($('petflip') as HTMLInputElement).onchange = (ev) => { places[cur]!.flip = (ev.target as HTMLInputElement).checked; changed(); };
  $('petsmaller').onclick = () => size(places[cur]!.scale - 0.1);
  $('petbigger').onclick = () => size(places[cur]!.scale + 0.1);
  $('petall').onclick = () => { const v = pos(cur); for (const p of P.pets) places[p.key]!.forms[form] = { ...v }; changed(); status(`모든 펫에 같은 자리를 넣었다 (${P.forms[form]!.name})`); };
  $('petallsize').onclick = () => { const v = places[cur]!; for (const p of P.pets) places[p.key]!.scale = v.scale; changed(); status('모든 펫에 같은 크기를 넣었다'); };
  $('petauto').onclick = () => { delete places[cur]!.forms[form]; changed(); status(`${P.forms[form]!.name}: 자동 자리로 되돌렸다`); };
  $('petzero').onclick = () => { places[cur] = { scale: P.scale, flip: false, forms: {} }; changed(); };
  $('petreset').onclick = () => { for (const p of P.pets) places[p.key] = def(p.key); changed(); status('게임 값으로 되돌렸다'); };
  img.addEventListener('load', () => draw());
  $('petcopy').onclick = async () => { try { await navigator.clipboard.writeText(JSON.stringify(body())); status('값을 복사했다'); } catch { status('복사 실패'); } };
  $('petfix').onclick = async () => {
    if (!db) return status('서버에 연결되지 않아 확정을 못 남겼다. [값 복사] 를 채팅에 붙여 보내 줘');
    try { const b = JSON.stringify(body()); await db.doc('fx/pets-fixed').set({ json: b }); await db.doc('fx/pets-editor').set({ json: b }); status('확정했다 — 채팅에 "ㅇㅋ" 라고 알려 주면 게임에 넣는다'); } catch { status('확정 저장 실패'); }
  };

  // '펫' 칩: fx-tool 의 캐릭터/몬스터 칩 옆에. 다른 칩을 누르면 펫 탭을 닫는다
  const chip = h('button', 'chip', '펫') as HTMLButtonElement; chip.type = 'button'; chip.setAttribute('role', 'tab');
  const setOn = (on: boolean) => { document.body.classList.toggle('petmode', on); chip.setAttribute('aria-pressed', String(on)); if (on) { for (const b of $('modes').querySelectorAll<HTMLElement>('.chip')) if (b !== chip) b.setAttribute('aria-pressed', 'false'); fit(); draw(); } };
  chip.onclick = (ev) => { ev.stopPropagation(); setOn(true); };
  $('modes').addEventListener('click', (ev) => { if (ev.target !== chip && (ev.target as HTMLElement).closest('.chip')) setOn(false); }, true);
  $('modes').append(chip);
  window.addEventListener('resize', () => { if (document.body.classList.contains('petmode')) { fit(); draw(); } });
  // 확인용 (캡처 스크립트): ?pet=<형태> 로 열면 펫 탭을 바로 연다
  const q = new URLSearchParams(location.search).get('pet');
  if (q !== null) { if (P.forms[q]) form = q; setOn(true); }

  try { const s = localStorage.getItem(LS); if (s) load(s); } catch { /* 저장소 없음 */ }
  draw();
  void (async () => {
    if (typeof claude === 'undefined') return status('이 기기에만 저장된다 (서버 없음)');
    db = await claude.use('db').catch(() => null);
    if (!db) return status('이 기기에만 저장된다 (서버 없음)');
    try { const d = await db.doc('fx/pets-editor').get(); if (d.exists && load(d.data()?.json)) { draw(); status('서버에 저장된 편집 값을 불러왔다'); } else status('게임 값에서 시작'); } catch { status('서버를 못 읽었다 — 게임 값에서 시작'); }
  })();
}
