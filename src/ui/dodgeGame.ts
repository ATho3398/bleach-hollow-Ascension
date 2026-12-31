// 미니게임 '피하기' 화면 (GDD 17-4, C.1009): 왼쪽 적의 바라·세로를 세 줄에서 피하고 검기로 적 체력을 깎는다. 규칙·시간·판정은 engine/minigame/dodge, 여기는 그리기와 입력만.
// 어디에도 묶이지 않는다: 단계·내 몸 그림을 받아 한 판을 돌리고, 끝나면 onDone(이겼나) 만 부른다. 저장·보상·기록은 부르는 쪽(수련 강화 = app/trainingUpgrade)이 onEnd 에서 한다.
// 조작: 기기 ▲▼ = 한 줄, ✓ = 공격(누르는 순간 — device.setPad) · 화면 누르기 = 내 줄보다 위/아래/내 줄(공격) · PC 방향키·W/S, Enter·Space·F.
import { BALANCE } from '../config/balance';
import look from '../data/minigames/dodge.json';
import type { ArtUrls } from '../data/art/manifest';
import { baraX, createDodge, DODGE_LANES, stepDodge, type DodgeEvent, type DodgeMove, type DodgeState } from '../engine/minigame/dodge';
import { animOf } from './bha/animPlayer';
import { isAppAway } from './bha/appAway';
import { foeArtOf, foeEl, heroEl } from './bha/battle';
import type { Device } from './bha/device';
import { button, el, icon, mountApp } from './bha/dom';
import { onHold } from './bha/hold';
import { framePos, loadPixelFx, playPixelFx, readyPixelFx } from './bha/pixelFx';
import { specialSceneBg, sceneBgEl } from './bha/sceneBg';
import { asBack } from './bha/screenBack';
import { v2Svg } from './bha/v2/components';
import { emitFeedback, hookAudioUnlock } from './fx';
import { loadFxSettings, motionReduced } from './fxSettings';
import { safeStorage } from './battle/text';

const DX = BALANCE.provisional.minigameDodge;

/** 끝난 뒤 이 시간(ms) 안의 ✓ 는 받지 않는다: 공격을 연타하던 손이 끝 창을 넘기지 않게 */
const END_GUARD_MS = 500;
/** 적 뒤쪽 여백 (칸) */
const FOE_PAD = 0.9;
/** 오른쪽 끝 여백: 내 뒤로 보이는 칸 */
const BEHIND = 0.75;
/** 바닥에 누운 격자: 발이 닿는 높이(장면 높이 비율, 먼 줄 → 가까운 줄) · 줄 하나 위로 갈 때 오른쪽으로 밀리는 칸 · 먼 줄 크기 */
const FLOOR = { far: 0.5, near: 0.88, slant: 0.5, farScale: 0.9 } as const;
/** 내 몸 상자 높이(장면 높이 비율) · 탄이 땅에서 뜬 높이(줄 간격 비율) */
const BODY = 0.44;
const FLY = 0.5;
/** 바라 둘레의 어두운 테두리 (px, dodge.css 의 inset 과 같다) */
const RIM = 2;
/** 줄을 옮기는 데 보이는 시간(초). 판정은 누르는 순간 바뀐다 */
const SLIDE_SECONDS = 0.09;
/** 검기 = 참격 시트의 이 프레임, 초승달 가운데 (그림 픽셀) */
const WAVE_FRAME = 2;
const WAVE_CENTER: readonly [number, number] = [58, 57];
/** 빛줄기 시트: 다 뻗은 첫 프레임 · 끝이 흐려지기 전까지 쓰는 폭 비율 · 보이는 시간(ms) */
const BEAM = { cero: { from: 1, use: 0.7, ms: 480 }, oscuras: { from: 6, use: 0.74, ms: 800 } } as const;
const WARN_TEXT = { cero: '세로', oscuras: '세로 오스큐라스' } as const;

export interface DodgeGameOptions {
  /** 1~5 */
  level: number;
  seed: number;
  /** 내 몸 그림 (전투와 같은 그림) */
  art: ArtUrls;
  /** 기기 버튼을 누르는 순간 받기 (없으면 화면 누르기·PC 키만) */
  dev?: Device;
  /** 승패가 정해진 순간(끝 창이 뜨기 전) 한 번. 돌려준 한 줄·버튼을 끝 창에 더한다 */
  onEnd?: (won: boolean) => { note?: string; retry?: { label: string; disabled: boolean; onClick: () => void } } | void;
  /** 한 판이 끝나고 [확인]을 누르면 */
  onDone: (won: boolean) => void;
}

export function dodgeGameView(root: HTMLElement, o: DodgeGameOptions): { state: DodgeState } {
  const s = createDodge(o.level, o.seed);
  const calm = motionReduced();
  const fxSet = loadFxSettings(safeStorage());
  if (fxSet.sound) hookAudioUnlock();

  // ── 머리: 적 체력 막대(세로·오스큐라스가 시작되는 자리 눈금) · 목숨 ──
  const head = el('header', 'bha-dodge__head');
  const hp = el('div', 'bha-dodge__hp');
  hp.setAttribute('role', 'progressbar');
  hp.setAttribute('aria-label', '적 체력');
  const hpFill = el('i');
  hp.append(hpFill, ...[DX.cero.hpShare, DX.oscuras.hpShare].map((p) => {
    const m = el('b');
    m.style.left = `${p * 100}%`;
    return m;
  }));
  const lives = el('div', 'bha-dodge__lives');
  const lifeEls = Array.from({ length: DX.lives }, () => v2Svg('v2-heart'));
  lives.append(...lifeEls);
  head.append(hp, lives);

  // ── 장면 ──
  const field = el('div', 'bha-dodge__field');
  field.classList.toggle('is-calm', calm);
  const bg = specialSceneBg(look.bg);
    const warn = el('div', 'bha-dodge__warn');
  const warnText = el('span', 'bha-dodge__warntext');
  const svg = (tag: string, cls?: string): SVGElement => {
    const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (cls) n.setAttribute('class', cls);
    return n;
  };
  // 바닥 띠: 지금 선 줄 · 경고 범위 · 경고가 찬 만큼 (모두 '/' 로 기운 평행사변형)
  const floor = svg('svg', 'bha-dodge__floor');
  const row = svg('polygon', 'bha-dodge__row');
  const warnArea = svg('polygon', 'bha-dodge__warnarea');
  const warnFill = svg('polygon', 'bha-dodge__warnfill');
  floor.append(row, warnArea, warnFill);
  warn.append(floor);
  warnText.hidden = true;
  const layer = el('div', 'bha-dodge__layer'); // 적 · 나 · 탄 · 검기 — 가까운 줄이 앞 (z-index = 줄)
  const foe = el('div', 'bha-dodge__foe');
  const foeBody = foeEl('foe-a', null, foeArtOf(look.enemy));
  foe.append(foeBody);
  const me = el('div', 'bha-dodge__me');
  const hero = heroEl(o.art);
  const charge = el('div', 'bha-dodge__charge');
  charge.append(el('i'), icon('i-check'));
  me.append(hero.root, charge);
  const meAnim = animOf(hero.root);
  const foeAnim = animOf(foeBody);
  if (!calm) meAnim?.setLoop('move');
  // 화면 누르기: 줄마다 투명한 칸 (좌표 계산 없이 — 돌린 화면에서도 맞다)
  const taps = el('div', 'bha-dodge__taps');
  taps.append(...DODGE_LANES.map((l) => {
    const t = el('div');
    t.dataset.lane = String(l);
    t.onpointerdown = (e) => {
      if (e.button > 0) return;
      e.preventDefault();
      press(l < s.lane ? 'up' : l > s.lane ? 'down' : 'attack');
    };
    return t;
  }));
  layer.append(foe, me);
  const scene = bg ? sceneBgEl(bg, false) : null;
  // 땅을 넓게: 배경의 땅 층을 키워 지평선을 올리고, 바위가 줄을 안 가리는 자리를 보인다
  const ground = scene?.querySelector<HTMLElement>('.bha-scenebg__layer:nth-last-of-type(2)');
  if (ground) {
    ground.style.setProperty('--layer-h', String(look.ground.height));
    ground.style.backgroundPositionX = `calc(var(--tile-w) * ${-look.ground.x})`;
  }
  field.append(...(scene ? [scene] : []), warn, layer, warnText, taps);
  const app = mountApp(root, { fixed: true, cls: 'bha-dodge' }, head, field);
  for (const n of [look.bara, look.cero, look.oscuras, look.strike, look.breakFx, look.enemyHitFx]) void loadPixelFx(n);

  let held = false;
  const halted = (): boolean => held || isAppAway();
  /** 누르는 순간 바로 반영한다 (프레임을 기다리지 않으니 연타가 빠지지 않는다) */
  function press(move: DodgeMove): void {
    if (s.status !== 'playing' || halted()) return;
    show(stepDodge(s, 0, move));
    draw();
  }

  // ── 자리: 나는 오른쪽(x = 0), 적 쪽이 왼쪽 ──
  let cell = 0;
  let W = 0;
  let H = 0;
  /** 줄 하나 사이의 높이 */
  let gap = 0;
  /** 엔진의 (칸 x, 줄) → 화면의 땅 위 한 점. 모든 그림이 이것만 쓴다. 줄은 옮기는 도중(소수)도 된다 */
  const at = (x: number, lane: number): { x: number; y: number; k: number } => ({
    x: (DX.enemyAt + FOE_PAD + (2 - lane) * FLOOR.slant - x) * cell,
    y: H * FLOOR.far + lane * gap,
    k: FLOOR.farScale + ((1 - FLOOR.farScale) * lane) / 2,
  });
  /** 뜬 것(탄·검기·빛줄기)의 가운데 높이 */
  const fly = (p: { y: number; k: number }): number => p.y - gap * FLY * p.k;
  /** 줄 a~b 를 덮는 바닥 띠. x 는 칸 */
  const strip = (a: number, b: number, x0: number, x1: number): string =>
    [at(x0, a), at(x1, a), at(x1, b), at(x0, b)].map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const BAND = { left: DX.enemyAt + FOE_PAD, right: -BEHIND + 0.1 } as const;
  const measure = (): void => {
    W = field.clientWidth;
    H = field.clientHeight;
    cell = W / (DX.enemyAt + FOE_PAD + BEHIND + 2 * FLOOR.slant);
    gap = (H * (FLOOR.near - FLOOR.far)) / 2;
    field.style.setProperty('--body', `${H * BODY}px`);
    // 누르는 칸: 줄과 줄 사이의 가운데에서 나눈다
    taps.style.gridTemplateRows = `${H * FLOOR.far + gap / 2}px ${gap}px minmax(0, 1fr)`;
  };
  /** 그림에 보이는 내 줄 (판정 줄을 따라 짧게 미끄러진다) */
  let shown: number = s.lane;
  let slidAt = 0;
  const slide = (): void => {
    const now = performance.now();
    const step = Math.max(1 / 60, Math.min(0.1, (now - slidAt) / 1000)) / SLIDE_SECONDS;
    slidAt = now;
    shown = calm ? s.lane : shown < s.lane ? Math.min(s.lane, shown + step) : Math.max(s.lane, shown - step);
  };

  // ── 도트 시트 그림 한 장 (직접 자리·프레임을 정한다) ──
  const nodes = new Map<string, HTMLElement>();
  const nodeOf = (key: string, cls: string): HTMLElement => {
    let n = nodes.get(key);
    if (!n) {
      n = el('i', `bha-dodge__fx ${cls}`);
      nodes.set(key, n);
      layer.append(n);
    }
    return n;
  };
  /** 시트의 프레임 f 를 k 배로, [cutX, cutX+w) 폭만 보인다 */
  const paint = (n: HTMLElement, name: string, f: number, k: number, cutX = 0, w = 0): boolean => {
    const sh = readyPixelFx(name);
    if (!sh) return false;
    const [fx, fy] = framePos(sh, f);
    if (!n.style.backgroundImage) {
      n.style.width = `${(w || sh.frame[0]) * k}px`;
      n.style.height = `${sh.frame[1] * k}px`;
      n.style.backgroundImage = `url("${ART_BASE}fx/${sh.image}")`;
      n.style.backgroundSize = `${sh.columns * sh.frame[0] * k}px auto`;
    }
    n.style.backgroundPosition = `${-(fx + cutX) * k}px ${-fy * k}px`;
    return true;
  };
  const once = (name: string, x: number, y: number, scale: number, flip = false): void => {
    const sheet = calm ? null : readyPixelFx(name);
    if (sheet) playPixelFx(layer, sheet, { x, y, scale, flip });
  };

  let beams: { kind: 'cero' | 'oscuras'; lane: number; at: number }[] = [];
  /** 일어난 일 → 동작·이펙트·소리 */
  function show(events: readonly DodgeEvent[]): void {
    for (const e of events) {
      if (e.kind === 'attack') {
        meAnim?.play('attack', { fromHit: true });
        emitFeedback('slash', fxSet);
      } else if (e.kind === 'break') {
        const p = at(e.x, e.lane);
        once(look.breakFx, p.x, fly(p), 2);
      }
      else if (e.kind === 'enemyHit') {
        if (s.status === 'playing') foeAnim?.play('hit');
        const p = at(DX.enemyAt, e.lane);
        once(look.enemyHitFx, p.x, fly(p), 1, true);
      } else if (e.kind === 'fire') {
        foeAnim?.play('attack', { fromHit: true });
        for (const lane of e.special === 'cero' ? [e.lane] : DODGE_LANES) beams.push({ kind: e.special, lane, at: s.t });
      } else if (e.kind === 'hurt') {
        if (s.status === 'playing') meAnim?.play('hit');
        emitFeedback('hurt', fxSet);
        const p = at(0, s.lane);
        once(look.breakFx, p.x, fly(p), 2);
        hurtAt = s.t;
      }
    }
  }
  let hurtAt = -9;

  function draw(): void {
    if (!cell) measure();
    if (!cell) return;
    slide();
    const mine = at(0, shown);
    me.style.transform = `translate3d(${mine.x}px, ${mine.y}px, 0) scale(${mine.k})`;
    me.style.zIndex = String(Math.round(shown) * 10 + 5);
    me.dataset.lane = String(s.lane);
    me.classList.toggle('is-hurt', s.t < s.safeUntil);
    field.classList.toggle('is-hurt', s.t - hurtAt < 0.2);
    row.setAttribute('points', strip(shown - 0.5, shown + 0.5, BAND.left, BAND.right));
    const f = at(DX.enemyAt, 1.75);
    foe.style.transform = `translate3d(${f.x}px, ${f.y}px, 0)`;
    charge.style.setProperty('--fill', s.charge.toFixed(3));
    charge.classList.toggle('is-full', s.charge >= 1);

    // 경고: 세로 = 그 줄 띠 하나, 오스큐라스 = 화면 전체 테두리 + 공격 표시. 안쪽 채움이 발사까지 남은 시간
    const w = s.warn;
    warnText.hidden = !w;
    warnArea.style.display = warnFill.style.display = w ? '' : 'none';
    if (!w) delete warn.dataset.kind;
    else {
      if (warn.dataset.kind !== w.kind) {
        warn.dataset.kind = warnText.dataset.kind = w.kind;
        warn.dataset.lane = String(w.lane);
        warnText.replaceChildren(...(w.kind === 'oscuras' ? [icon('i-attack')] : []), WARN_TEXT[w.kind]);
      }
      const part = Math.min(1, (s.t - w.from) / (w.fireAt - w.from));
      warn.dataset.part = part.toFixed(3);
      if (w.kind === 'cero') {
        warnArea.setAttribute('points', strip(w.lane - 0.5, w.lane + 0.5, BAND.left, BAND.right));
        warnFill.setAttribute('points', strip(w.lane - 0.5, w.lane + 0.5, BAND.left, BAND.left + (BAND.right - BAND.left) * part));
      } else {
        warnArea.setAttribute('points', strip(-0.5, 2.5, BAND.left, BAND.right));
        warnFill.setAttribute('points', strip(1 - 1.5 * part, 1 + 1.5 * part, BAND.left, BAND.right));
      }
      const c = at(2.6, w.lane);
      warnText.style.left = w.kind === 'cero' ? `${c.x}px` : '';
      warnText.style.top = w.kind === 'cero' ? `${c.y}px` : '';
    }

    const live = new Set<string>();
    const shadow = (key: string, p: { x: number; y: number; k: number }, half: number, lane: number): void => {
      live.add(key);
      const n = nodeOf(key, 'bha-dodge__shadow');
      n.style.width = `${2 * half}px`;
      n.style.height = `${half * 0.6}px`;
      n.style.zIndex = String(lane * 10 + 1);
      n.style.transform = `translate3d(${p.x - half}px, ${p.y - half * 0.3}px, 0) scale(${p.k})`;
    };
    for (const b of s.baras) {
      const key = `b${b.id}`;
      const x = baraX(s, b);
      if (x > DX.spawnAt) continue;
      live.add(key);
      // 둥근 기탄: 보이는 반지름 = 맞는 폭(hitHalf). 공이 내 몸 가운데 선에 걸칠 때만 맞는다. 땅 그림자가 어느 줄인지 알려 준다
      const p = at(x, b.lane);
      const R = DX.hitHalf * cell;
      const sh = readyPixelFx(look.bara);
      const n = nodeOf(key, 'bha-dodge__bara');
      n.dataset.lane = String(b.lane);
      n.dataset.x = x.toFixed(3);
      if (!n.firstChild) n.append(el('i'));
      if (sh && !n.style.width) {
        const ball = n.firstChild as HTMLElement;
        const k = R / look.baraBall.r;
        const [fx, fy] = framePos(sh, look.baraBall.frame);
        n.style.width = n.style.height = `${2 * R}px`;
        ball.style.backgroundImage = `url("${ART_BASE}fx/${sh.image}")`;
        ball.style.backgroundSize = `${sh.columns * sh.frame[0] * k}px auto`;
        ball.style.backgroundPosition = `${R - RIM - (fx + look.baraBall.center[0]!) * k}px ${R - RIM - (fy + look.baraBall.center[1]!) * k}px`;
      }
      if (!calm) (n.firstChild as HTMLElement).style.transform = `rotate(${(Math.floor(s.t * 12) % 4) * 90}deg)`; // 90° 씩 돌아 도트가 안 뭉갠다
      n.style.zIndex = String(b.lane * 10 + 6);
      n.style.transform = `translate3d(${p.x - R}px, ${fly(p) - R}px, 0) scale(${p.k})`;
      shadow(`${key}s`, p, R, b.lane);
    }
    for (const v of s.waves) {
      const key = `w${v.id}`;
      live.add(key);
      const n = nodeOf(key, 'bha-dodge__wave');
      const p = at(v.x, v.lane);
      const k = Math.max(1, Math.round((gap * 1.3) / 40));
      const sh = readyPixelFx(look.strike);
      if (sh && paint(n, look.strike, WAVE_FRAME, k)) n.style.transformOrigin = `${WAVE_CENTER[0] * k}px ${WAVE_CENTER[1] * k}px`;
      n.style.zIndex = String(v.lane * 10 + 7);
      n.style.transform = `translate3d(${p.x - WAVE_CENTER[0] * k}px, ${fly(p) - WAVE_CENTER[1] * k}px, 0) scale(${-p.k}, ${p.k})`;
      shadow(`${key}s`, p, gap * 0.4, v.lane);
    }
    beams = beams.filter((b) => (s.t - b.at) * 1000 < BEAM[b.kind].ms);
    for (const b of beams) {
      const B = BEAM[b.kind];
      const key = `z${b.lane}-${b.at}`;
      live.add(key);
      const n = nodeOf(key, 'bha-dodge__beam');
      const sh = readyPixelFx(look[b.kind]);
      if (!sh) continue;
      const p = at(DX.enemyAt - 0.6, b.lane);
      const x0 = p.x;
      const k = Math.ceil((W - x0) / ((sh.frame[0] - sh.pivot[0]) * B.use) * 2) / 2;
      paint(n, look[b.kind], Math.min(sh.frames - 1, B.from + (calm ? 1 : Math.floor(((s.t - b.at) * 1000) / 33))), k);
      n.style.zIndex = String(b.lane * 10 + 8);
      n.style.transform = `translate3d(${x0 - sh.pivot[0] * k}px, ${fly(p) - sh.pivot[1] * k}px, 0)`;
    }
    for (const [key, n] of nodes) if (!live.has(key)) (n.remove(), nodes.delete(key));

    hpFill.style.transform = `scaleX(${(Math.max(0, s.enemyHp) / s.enemyMax).toFixed(4)})`;
    hp.setAttribute('aria-valuenow', String(s.enemyHp));
    hp.setAttribute('aria-valuemax', String(s.enemyMax));
    lifeEls.forEach((n, i) => n.classList.toggle('is-lost', i >= s.lives));
    lives.setAttribute('aria-label', `목숨 ${s.lives}`);
  }

  // ── 입력: 기기 버튼(누르는 순간) · PC 키 ──
  o.dev?.setPad({ scope: app, press: (k) => press(k === 'ok' ? 'attack' : k) });
  const KEYS: Record<string, DodgeMove> = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Enter: 'attack', NumpadEnter: 'attack', Space: 'attack', KeyF: 'attack' };
  const onKey = (e: KeyboardEvent): void => {
    if (!app.isConnected) return cleanup();
    const move = KEYS[e.code] ?? KEYS[e.key];
    if (!move || s.status !== 'playing' || halted() || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!e.repeat) press(move);
  };
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', measure);
  // 처음 화면 확인 창이 떠 있는 동안 멈춘다 (전투·모험과 같은 신호)
  const offHold = onHold((sig) => { held = sig === 'hold'; });
  function cleanup(): void {
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', measure);
    offHold();
    o.dev?.setPad(null);
  }

  let last = performance.now();
  const frame = (now: number): void => {
    if (!app.isConnected) return cleanup();
    const dt = Math.min(0.1, Math.max(0, now - last) / 1000); // 화면이 숨으면 프레임이 멈추므로 시간도 멈춘다
    last = now;
    if (!halted()) show(stepDodge(s, dt));
    draw();
    if (s.status === 'playing') return void requestAnimationFrame(frame);
    cleanup();
    const won = s.status === 'won';
    if (!calm) meAnim?.setLoop('idle');
    meAnim?.play(won ? 'win' : 'lose');
    if (won) foeAnim?.play('lose');
    finish(won);
  };
  function finish(won: boolean): void {
    const ov = el('div', `bha-dodge__end ${won ? 'is-win' : 'is-lose'}`);
    const go = asBack(button({ label: '확인', variant: 'primary', size: 'lg', onClick: () => o.onDone(won) }));
    go.dataset.devHoldUntil = String(performance.now() + END_GUARD_MS);
    const extra = o.onEnd?.(won);
    const row = el('div', 'bha-dodge__endrow');
    row.append(go);
    if (extra?.retry) {
      const again = button({ label: extra.retry.label, size: 'lg', disabled: extra.retry.disabled, onClick: extra.retry.onClick });
      again.dataset.devHoldUntil = go.dataset.devHoldUntil;
      row.append(again);
    }
    ov.append(el('h2', undefined, won ? '성공' : '실패'), ...(extra?.note ? [el('p', 'bha-dodge__endnote', extra.note)] : []), row);
    field.append(ov);
    go.focus();
  }
  draw();
  requestAnimationFrame(frame);
  return { state: s };
}

const ART_BASE = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
