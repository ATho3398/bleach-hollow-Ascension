// 미니게임 '피하기' 화면 (GDD 17-4, C.1009): 왼쪽 적의 바라·세로를 세 줄에서 피하고 검기로 적 체력을 깎는다. 규칙·시간·판정은 engine/minigame/dodge, 여기는 그리기와 입력만.
// 어디에도 묶이지 않는다: 단계·내 몸 그림을 받아 한 판을 돌리고, 끝나면 onDone(이겼나) 만 부른다. 저장·보상·기록은 부르는 쪽(수련 강화 = app/trainingUpgrade)이 onEnd 에서 한다.
// 조작: 기기 ▲▼ = 한 줄, ✓ = 공격(누르는 순간 — device.setPad) · 화면 누르기 = 내 줄보다 위/아래/내 줄(공격) · PC 방향키·W/S, Enter·Space·F.
import { BALANCE } from '../config/balance';
import look from '../data/minigames/dodge.json';
import type { ArtUrls } from '../data/art/manifest';
import { baraX, createDodge, DODGE_LANES, dodgeSpeed, stepDodge, type DodgeEvent, type DodgeMove, type DodgeState } from '../engine/minigame/dodge';
import { animOf } from './bha/animPlayer';
import { isAppAway } from './bha/appAway';
import { foeArtOf, foeEl, heroEl } from './bha/battle';
import type { Device } from './bha/device';
import { button, el, icon, mountApp } from './bha/dom';
import { onHold } from './bha/hold';
import { frameAt, framePos, loadPixelFx, playPixelFx, readyPixelFx } from './bha/pixelFx';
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
/** 바라 시트에서 쓰는 머리 쪽 가로 폭 (그림 픽셀) · 배율 */
const BARA_CUT = 56;
const BARA_SCALE = 3;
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
  const row = el('div', 'bha-dodge__row');
  const warn = el('div', 'bha-dodge__warn');
  const warnText = el('span', 'bha-dodge__warntext');
  warn.append(el('i'));
  warn.hidden = warnText.hidden = true;
  const layer = el('div', 'bha-dodge__layer');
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
  field.append(...(bg ? [sceneBgEl(bg, !calm)] : []), row, warn, foe, me, layer, warnText, taps);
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
  let laneH = 0;
  let headRoom = 0;
  const measure = (): void => {
    cell = field.clientWidth / (DX.enemyAt + FOE_PAD + DX.behind);
    headRoom = field.clientHeight * 0.08; // 맨 윗줄 머리 위 게이지 자리
    laneH = (field.clientHeight - headRoom) / DODGE_LANES.length;
    field.style.setProperty('--cell', `${cell}px`);
    field.style.setProperty('--lane-h', `${laneH}px`);
    field.style.setProperty('--head-room', `${headRoom}px`);
  };
  const px = (x: number): number => (DX.enemyAt + FOE_PAD - x) * cell;
  const py = (lane: number): number => headRoom + (lane + 0.5) * laneH;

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
      } else if (e.kind === 'break') once(look.breakFx, px(e.x), py(e.lane), 2);
      else if (e.kind === 'enemyHit') {
        if (s.status === 'playing') foeAnim?.play('hit');
        once(look.enemyHitFx, px(DX.enemyAt), py(e.lane), 1, true);
      } else if (e.kind === 'fire') {
        foeAnim?.play('attack', { fromHit: true });
        for (const lane of e.special === 'cero' ? [e.lane] : DODGE_LANES) beams.push({ kind: e.special, lane, at: s.t });
      } else if (e.kind === 'hurt') {
        if (s.status === 'playing') meAnim?.play('hit');
        emitFeedback('hurt', fxSet);
        once(look.breakFx, px(0), py(s.lane), 2);
        hurtAt = s.t;
      }
    }
  }
  let hurtAt = -9;

  function draw(): void {
    if (!cell) measure();
    if (!cell) return;
    me.style.transform = `translate3d(${px(0)}px, ${py(s.lane)}px, 0)`;
    me.classList.toggle('is-hurt', s.t < s.safeUntil);
    field.classList.toggle('is-hurt', s.t - hurtAt < 0.2);
    row.style.transform = `translate3d(0, ${headRoom + s.lane * laneH}px, 0)`;
    foe.style.transform = `translate3d(${px(DX.enemyAt)}px, ${py(1)}px, 0)`;
    charge.style.setProperty('--fill', s.charge.toFixed(3));
    charge.classList.toggle('is-full', s.charge >= 1);

    // 경고: 세로 = 그 줄 띠 하나, 오스큐라스 = 화면 전체 테두리 + 공격 표시. 안쪽 채움이 발사까지 남은 시간
    const w = s.warn;
    warn.hidden = warnText.hidden = !w;
    if (w) {
      if (warn.dataset.kind !== w.kind) {
        warn.dataset.kind = warnText.dataset.kind = w.kind;
        warnText.replaceChildren(...(w.kind === 'oscuras' ? [icon('i-attack')] : []), WARN_TEXT[w.kind]);
      }
      warn.style.top = `${w.kind === 'cero' ? headRoom + w.lane * laneH : 0}px`;
      warnText.style.top = w.kind === 'cero' ? `${py(w.lane)}px` : '';
      warn.style.setProperty('--fill', Math.min(1, (s.t - w.from) / (w.fireAt - w.from)).toFixed(3));
    }

    const live = new Set<string>();
    for (const b of s.baras) {
      const key = `b${b.id}`;
      const x = baraX(s, b);
      if (x > DX.spawnAt) continue;
      live.add(key);
      const n = nodeOf(key, 'bha-dodge__bara');
      n.dataset.lane = String(b.lane);
      n.dataset.x = x.toFixed(3);
      const sh = readyPixelFx(look.bara);
      if (sh) paint(n, look.bara, calm ? 0 : frameAt(sh.durations, s.t * 1000, true), BARA_SCALE, sh.frame[0] - BARA_CUT, BARA_CUT);
      n.style.transform = `translate3d(${px(x)}px, ${py(b.lane)}px, 0) translate(-62%, -50%)`;
    }
    for (const v of s.waves) {
      const key = `w${v.id}`;
      live.add(key);
      const n = nodeOf(key, 'bha-dodge__wave');
      const k = Math.max(1, Math.round(laneH / 40));
      const sh = readyPixelFx(look.strike);
      if (sh && paint(n, look.strike, WAVE_FRAME, k)) n.style.transformOrigin = `${WAVE_CENTER[0] * k}px ${WAVE_CENTER[1] * k}px`;
      n.style.transform = `translate3d(${px(v.x) - WAVE_CENTER[0] * k}px, ${py(v.lane) - WAVE_CENTER[1] * k}px, 0) scaleX(-1)`;
    }
    beams = beams.filter((b) => (s.t - b.at) * 1000 < BEAM[b.kind].ms);
    for (const b of beams) {
      const B = BEAM[b.kind];
      const key = `z${b.lane}-${b.at}`;
      live.add(key);
      const n = nodeOf(key, 'bha-dodge__beam');
      const sh = readyPixelFx(look[b.kind]);
      if (!sh) continue;
      const x0 = px(DX.enemyAt - 0.45);
      const k = Math.ceil((field.clientWidth - x0) / ((sh.frame[0] - sh.pivot[0]) * B.use) * 2) / 2;
      paint(n, look[b.kind], Math.min(sh.frames - 1, B.from + (calm ? 1 : Math.floor(((s.t - b.at) * 1000) / 33))), k);
      n.style.transform = `translate3d(${x0 - sh.pivot[0] * k}px, ${py(b.lane) - sh.pivot[1] * k}px, 0)`;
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
  if (bg) field.style.setProperty('--walk-speed', String(dodgeSpeed(o.level, 10) / 2));
  draw();
  requestAnimationFrame(frame);
  return { state: s };
}

const ART_BASE = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
