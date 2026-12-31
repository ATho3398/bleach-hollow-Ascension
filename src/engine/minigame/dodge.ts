// 미니게임 '피하기' 핵심 규칙 (GDD 17-4, C.1009). 종족 무관 순수 로직 — 단계와 시드만 받는다(능력치·장비와 무관). 화면은 그리기만 한다.
// 가로 줄 3개 × 컨베이어처럼 이어서 흐르는 바둑판. 나는 오른쪽(x = 0), 적은 왼쪽(x = enemyAt). 바라는 칸(col)에 붙어 나에게 온다: x = col − 흐른 칸 수.
// 바라는 나올 때마다 '지금 내 자리에서, 보이는 것 전부를 안 맞고 지나갈 길이 남는가'를 보고 놓는다 → 공격 없이도 늘 피할 길이 있다.
// 수치는 BALANCE.provisional.minigameDodge.

import { BALANCE } from '../../config/balance';
import { createRng, nextFloat, nextInt, type Rng } from '../rng';

const DX = BALANCE.provisional.minigameDodge;

export type DodgeStatus = 'playing' | 'won' | 'lost';
/** 줄 (0 = 위, 1 = 가운데, 2 = 아래) */
export type Lane = 0 | 1 | 2;
export const DODGE_LANES: readonly Lane[] = [0, 1, 2];
export const DODGE_LEVELS = 5;
export type DodgeMove = 'up' | 'down' | 'attack';
export type DodgeSpecial = 'cero' | 'oscuras';

const byLevel = <T>(arr: readonly T[], level: number): T => arr[Math.max(0, Math.min(arr.length - 1, level - 1))]!;

export interface Bara { id: number; lane: Lane; col: number }

export interface DodgeState {
  level: number;
  rng: Rng;
  t: number;
  status: DodgeStatus;
  lane: Lane;
  /** 마지막으로 줄을 옮긴 시각 */
  movedAt: number;
  lives: number;
  /** 공격 게이지 0~1 */
  charge: number;
  /** 이 시각까지 안 맞는다 */
  safeUntil: number;
  /** 적 체력 = 남은 맞을 횟수 */
  enemyHp: number;
  enemyMax: number;
  baras: Bara[];
  nextCol: number;
  nextId: number;
  /** 나간 검기 (x = 내 자리에서 적 쪽으로 간 칸) */
  waves: { id: number; lane: Lane; x: number }[];
  /** 다음 경고 공격 (체력 구간 전이면 null) */
  next: { kind: DodgeSpecial; at: number } | null;
  oscurasSeen: boolean;
  /** 오스큐라스 구간에 들어선 시각 */
  lowAt: number | null;
  /** 지금 경고 중인 공격 (한 번에 하나) */
  warn: { kind: DodgeSpecial; lane: Lane; from: number; fireAt: number } | null;
  /** 세로가 지나가는 중 */
  beam: { lane: Lane; until: number } | null;
}

/** 이번 걸음에 일어난 일 (화면 연출용) */
export type DodgeEvent =
  | { kind: 'attack'; lane: Lane }
  | { kind: 'break'; lane: Lane; x: number }
  | { kind: 'enemyHit'; lane: Lane }
  | { kind: 'warn'; special: DodgeSpecial; lane: Lane }
  | { kind: 'fire'; special: DodgeSpecial; lane: Lane }
  | { kind: 'cancel' }
  | { kind: 'hurt'; by: 'bara' | DodgeSpecial };

const slope = (level: number): number => (byLevel(DX.speedAt20, level) - byLevel(DX.speedStart, level)) / 20;
/** 지금 빠르기 (칸/초) */
export const dodgeSpeed = (level: number, t: number): number => byLevel(DX.speedStart, level) + slope(level) * t;
/** t 초까지 흐른 칸 수 (이어서 흐른다) */
export const dodgeScroll = (level: number, t: number): number => byLevel(DX.speedStart, level) * t + (slope(level) * t * t) / 2;
/** 바라의 지금 자리 (칸, 내 자리 = 0, 적 쪽 = +) */
export const baraX = (s: Pick<DodgeState, 'level' | 't'>, b: Pick<Bara, 'col'>): number => b.col - dodgeScroll(s.level, s.t);

/** 그림이 화면에 걸치는 폭을 덮는 칸 수 */
const WINDOW = Math.ceil(DX.spawnAt + DX.behind + 1);

export function createDodge(level: number, seed: number): DodgeState {
  const hp = byLevel(DX.enemyHits, level);
  return {
    level, rng: createRng(seed), t: 0, status: 'playing', lane: 1, movedAt: -9, lives: DX.lives, charge: 0, safeUntil: 0, enemyHp: hp, enemyMax: hp,
    baras: [], nextCol: Math.ceil(DX.spawnAt), nextId: 1, waves: [], next: null, oscurasSeen: false, lowAt: null, warn: null, beam: null,
  };
}

/** 한 번 옮기면 gap 초 동안 다시 못 옮기는 사람이, 공격 없이 지금 보이는 바라(extra 포함)와 세로를 다 피할 수 있나 + 지금 할 움직임.
 *  seenAhead = 이 칸 안의 바라만 본다 (점검 봇의 반응 시간) */
export function planDodge(s: DodgeState, gap: number, extra: readonly { lane: Lane; col: number }[] = [], seenAhead = Infinity, seeWarn = true, margin = 0.03): { ok: boolean; move: 'up' | 'down' | null } {
  const dt = 0.025;
  const list = [...s.baras.filter((b) => baraX(s, b) <= seenAhead), ...extra];
  const pad = DX.hitHalf + margin;
  const cero = seeWarn && s.warn?.kind === 'cero' ? s.warn : null;
  const far = Math.max(0, ...list.map((b) => baraX(s, b)));
  const n = Math.ceil(Math.max((far + pad) / dodgeSpeed(s.level, s.t), cero ? cero.fireAt + DX.cero.beamSeconds - s.t : 0) / dt) + 1;
  const cool = Math.max(1, Math.ceil(gap / dt - 1e-6));
  const blocked: boolean[][] = [];
  for (let i = 0; i <= n; i++) {
    const row = [false, false, false];
    const t0 = s.t + i * dt;
    if (t0 + dt > s.safeUntil) {
      const a = dodgeScroll(s.level, t0);
      const b = dodgeScroll(s.level, t0 + dt);
      for (const o of list) if (o.col - b < pad && o.col - a > -pad) row[o.lane] = true;
      if (cero && t0 + dt > cero.fireAt && t0 <= cero.fireAt + DX.cero.beamSeconds) row[cero.lane] = true;
      if (s.beam && t0 <= s.beam.until) row[s.beam.lane] = true;
    }
    blocked.push(row);
  }
  // 뒤에서 앞으로: next[줄][c] = 그 줄에서 c 틱 뒤부터 옮길 수 있을 때 버티는 틱 수
  let next = DODGE_LANES.map(() => new Array<number>(cool + 1).fill(0));
  for (let i = n; i > 0; i--) {
    next = DODGE_LANES.map((l) => Array.from({ length: cool + 1 }, (_, c) => {
      if (blocked[i]![l]) return 0;
      let best = next[l]![Math.max(0, c - 1)]!;
      if (c === 0) for (const to of [l - 1, l + 1]) if (to >= 0 && to <= 2) best = Math.max(best, next[to]![cool]!);
      return 1 + best;
    }));
  }
  const at = (l: number, c: number): number => (l < 0 || l > 2 || blocked[0]![l] ? 0 : 1 + next[l]![c]!);
  const c0 = Math.max(0, Math.min(cool, Math.ceil((s.movedAt + gap - s.t) / dt - 1e-6)));
  const stay = at(s.lane, c0);
  const up = c0 > 0 ? 0 : at(s.lane - 1, cool);
  const down = c0 > 0 ? 0 : at(s.lane + 1, cool);
  const best = Math.max(stay, up, down);
  return { ok: best >= n + 1, move: best === stay ? null : best === up ? 'up' : 'down' };
}

/** 놓을 때는 부딪히는 폭을 이만큼(칸) 더 넉넉히 잡아 길을 남긴다 */
const SPAWN_MARGIN = 0.22;

/** 적 체력이 오스큐라스 구간인가 */
const inDanger = (s: DodgeState): boolean => s.enemyHp / s.enemyMax <= DX.oscuras.hpShare;

/** 새 세로 칸 하나: 바라 0~2개. 막히는 배치면 덜 놓는다 */
function spawnColumn(s: DodgeState): void {
  const col = s.nextCol++;
  const gap = byLevel(DX.moveSeconds, s.level);
  const quiet = s.warn?.kind === 'oscuras' || (s.next?.kind === 'oscuras' && s.next.at - s.t < DX.oscuras.quietSeconds);
  // 난수는 늘 같은 개수를 쓴다 (같은 시드 + 같은 입력 = 같은 판)
  const [r1, r2, r3] = [nextFloat(s.rng), nextFloat(s.rng), nextFloat(s.rng)];
  const any = nextInt(s.rng, 3) as Lane;
  const turn = 1 + nextInt(s.rng, 2);
  if (r1 >= byLevel(DX.baraChance, s.level) * (quiet ? DX.oscuras.baraRate : inDanger(s) ? DX.oscuras.lowRate : 1)) return;
  const first = r2 < DX.aimChance ? s.lane : any;
  const want: Lane[] = r3 < byLevel(DX.pairChance, s.level) ? [first, ((first + turn) % 3) as Lane] : [first];
  const put: { lane: Lane; col: number }[] = [];
  for (const lane of want) {
    if (s.baras.filter((b) => b.lane === lane && b.col > col - WINDOW).length >= DX.perLane) continue;
    if (planDodge(s, gap, [...put, { lane, col }], Infinity, true, SPAWN_MARGIN).ok) put.push({ lane, col });
  }
  for (const p of put) s.baras.push({ id: s.nextId++, ...p });
}

function hurt(s: DodgeState, by: 'bara' | DodgeSpecial, out: DodgeEvent[]): void {
  s.lives--;
  s.safeUntil = s.t + DX.safeSeconds;
  out.push({ kind: 'hurt', by });
  if (s.lives <= 0) s.status = 'lost';
}

/** 다음 경고 공격 잡기: 세로는 체력 cero.hpShare 이하, 오스큐라스는 oscuras.hpShare 이하부터 */
function schedule(s: DodgeState, first: boolean): void {
  const share = s.enemyHp / s.enemyMax;
  if (share > DX.cero.hpShare) return;
  const [lo, hi] = (inDanger(s) ? DX.oscuras.gap : byLevel(DX.specialGap, s.level)) as readonly [number, number];
  const [r, g] = [nextFloat(s.rng), nextFloat(s.rng)];
  const osc = share <= DX.oscuras.hpShare && (!s.oscurasSeen || r < DX.oscuras.share);
  s.next = { kind: osc ? 'oscuras' : 'cero', at: s.t + (first ? DX.firstSpecial : lo + g * (hi - lo)) };
  if (osc && !s.oscurasSeen && s.lowAt !== null) s.next.at = Math.max(s.t + DX.firstSpecial, s.lowAt + lo + g * (hi - lo)); // 첫 오스큐라스 = 구간에 들어선 때부터 센다 (사이에 세로가 껴도 안 밀린다)
}

function stepSpecial(s: DodgeState, out: DodgeEvent[]): void {
  if (s.beam && s.t >= s.beam.until) s.beam = null;
  if (s.warn && s.t >= s.warn.fireAt) {
    const w = s.warn;
    s.warn = null;
    out.push({ kind: 'fire', special: w.kind, lane: w.lane });
    if (w.kind === 'cero') s.beam = { lane: w.lane, until: s.t + DX.cero.beamSeconds };
    else hurt(s, 'oscuras', out); // 줄·무적과 상관없이 목숨 하나
    if (s.status === 'playing') schedule(s, false);
  }
  if (s.beam && s.beam.lane === s.lane && s.t >= s.safeUntil && s.status === 'playing') hurt(s, 'cero', out);
  if (!s.next) return void (s.warn || schedule(s, true));
  if (s.warn || s.beam || s.t < s.next.at) return;
  const kind = s.next.kind;
  const warn = { kind, lane: s.lane, from: s.t, fireAt: s.t + (kind === 'cero' ? byLevel(DX.cero.warnSeconds, s.level) : DX.oscuras.warnSeconds) };
  if (kind === 'cero' && !planDodge({ ...s, warn }, byLevel(DX.moveSeconds, s.level), [], Infinity, true, SPAWN_MARGIN).ok) return; // 지금 쏘면 피할 길이 없다 → 길이 날 때까지 조금 미룬다
  s.warn = warn;
  s.next = null;
  if (kind === 'oscuras') s.oscurasSeen = true;
  out.push({ kind: 'warn', special: kind, lane: s.lane });
}

const SUB_STEP = 1 / 60;

/** dt 초 진행. 입력은 바로 반영한다. 긴 dt(느린 폰)도 잘게 나눠 센다 */
export function stepDodge(s: DodgeState, dt: number, move?: DodgeMove | null): DodgeEvent[] {
  const out: DodgeEvent[] = [];
  if (s.status !== 'playing') return out;
  if (move === 'attack') {
    if (s.charge >= 1) { // 덜 찼으면 아무 일 없음
      s.charge = 0;
      s.waves.push({ id: s.nextId++, lane: s.lane, x: -DX.hitHalf });
      out.push({ kind: 'attack', lane: s.lane });
    }
  } else if (move) {
    const to = Math.max(0, Math.min(2, s.lane + (move === 'up' ? -1 : 1))) as Lane;
    if (to !== s.lane) s.movedAt = s.t;
    s.lane = to;
  }
  for (let left = dt; left > 1e-9 && s.status === 'playing'; left -= SUB_STEP) {
    const d = Math.min(SUB_STEP, left);
    s.t += d;
    s.charge = Math.min(1, s.charge + d / DX.chargeSeconds);
    // 검기: 지나간 자리의 바라를 지우고, 적에게 닿으면 체력 −1 · 오스큐라스 중단
    for (const w of s.waves) {
      w.x += d * DX.waveSpeed;
      s.baras = s.baras.filter((b) => {
        const x = baraX(s, b);
        if (b.lane !== w.lane || x <= -DX.hitHalf || x > w.x) return true;
        out.push({ kind: 'break', lane: b.lane, x });
        return false;
      });
      if (w.x < DX.enemyAt) continue;
      s.enemyHp--;
      const entered = s.lowAt === null && inDanger(s);
      if (entered) s.lowAt = s.t;
      out.push({ kind: 'enemyHit', lane: w.lane });
      if (s.enemyHp <= 0) {
        s.status = 'won';
        return out;
      }
      if (s.warn?.kind === 'oscuras') {
        s.warn = null;
        out.push({ kind: 'cancel' });
        schedule(s, false);
      } else if (entered && !s.warn && !s.beam) schedule(s, false); // 구간에 들어선 순간부터 오스큐라스 박자로
    }
    s.waves = s.waves.filter((w) => w.x < DX.enemyAt);
    while (s.nextCol - dodgeScroll(s.level, s.t) <= DX.spawnAt) spawnColumn(s);
    stepSpecial(s, out);
    if (s.status !== 'playing') break;
    const hit = s.t < s.safeUntil ? undefined : s.baras.find((b) => b.lane === s.lane && Math.abs(baraX(s, b)) < DX.hitHalf);
    if (hit) hurt(s, 'bara', out);
    s.baras = s.baras.filter((b) => b !== hit && baraX(s, b) > -DX.behind - 0.5);
  }
  return out;
}

/** 점검 봇 (길이·성공률 재기). save = 체력이 오스큐라스 구간이면 게이지를 아껴 두었다가 전체 경고에 쓴다, still = 안 움직인다.
 *  reaction = 새 바라·경고를 알아채는 시간(초), slip = 옮겨야 할 때 머뭇거릴 확률(0.25초 멈칫), press = 게이지가 차고 누르기까지(초) */
export function playDodgeBot(s: DodgeState, o: { save?: boolean; still?: boolean; reaction?: number; slip?: number; gap?: number; seed?: number; press?: number; onEvent?: (e: DodgeEvent) => void } = {}): DodgeState {
  const rng = createRng(o.seed ?? 7);
  const reaction = o.reaction ?? 0.3;
  const dt = 1 / 30;
  let frozen = 0;
  let press = 0;
  while (s.status === 'playing' && s.t < 120) {
    let move: DodgeMove | null = null;
    const seesWarn = !!s.warn && s.t - s.warn.from >= reaction;
    if (!o.still && s.t >= frozen) {
      move = planDodge(s, o.gap ?? 0.25, [], DX.spawnAt - reaction * dodgeSpeed(s.level, s.t), seesWarn).move;
      if (move && s.movedAt + (o.gap ?? 0.25) > s.t) move = null;
      if (move && nextFloat(rng) < (o.slip ?? 0)) {
        frozen = s.t + 0.25;
        move = null;
      }
    }
    if (!move && s.charge >= 1) {
      press += dt;
      const go = !o.save || !inDanger(s) || (seesWarn && s.warn?.kind === 'oscuras');
      if (go && press >= (o.press ?? 0.12)) move = 'attack';
    }
    if (move === 'attack') press = 0;
    for (const e of stepDodge(s, dt, move)) o.onEvent?.(e);
  }
  return s;
}
