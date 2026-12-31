// 해방 수련 화면 (GDD 8-9): 방 수련장 → 맡겨 두는 수련(trainingView). 아래 미니게임 한 판·결과(trainingPlayView·trainingResultView)는 테스트 화면에서만 연다.
// 규칙·시간은 engine/training 이 정하고, 화면은 상태를 그리기만 한다. 문구·종목 이름은 종족 설정 training 에서 읽는다 (종족 id 분기 없음).
// 조작은 한 손가락: 화면 버튼 / 칸 누르기, PC 는 방향키·스페이스(숫자 1~9 = 먹이사슬 칸).
import { evChipRow } from './bha/evChips';
import { fullnessDeltaText } from './bha/fullness';
import { fixParticles } from '../engine/josa';
import { BALANCE } from '../config/balance';
import type { FactionConfig } from '../engine/faction';
import {
  clashZone, createMiniGame, DODGE_PLAYER_X, DUEL_DIRS, gameRule, stepMiniGame, allocSum, openStats, previewTraining, roundMs,
  type DuelDir, type MiniGameInput, type MiniGameState, type TrainingAlloc, type TrainingGameId, type TrainingOutcome,
} from '../engine/training';
import { maxTrainingRounds, trainingStartGate, trainingUpgradeCost, trainingUpgradeGate, type SaveData } from '../game';
import { trainingPreviewPower } from '../home';
import { currentStats } from '../engine/evolution';
import { powerGainRow } from './bha/combatPower';
import { durationText, trainingBlockText, watchTraining } from './trainingTimer';
import { STAT_IDS, type StatId } from '../data/schema';
import { statName } from '../data/elements';
import { artUrls } from '../data/art/manifest';
import { button, el, icon, mountApp, panel, tag } from './bha/dom';
import { enableDragScrollY } from './bha/dragScroll';
import type { Device } from './bha/device';
import { lcdHead, lcdPage } from './bha/lcdpage';
import { asBack } from './bha/screenBack';
import { evText } from './bha/nest';

/** 앞말 + 강조 조각 한 줄 (노력치 글자, GDD 160장 6) */
const labeled = (lead: string, strong: HTMLElement): HTMLElement => {
  const p = el('p');
  p.append(lead, strong);
  return p;
};

const TX = BALANCE.provisional.training;
const TM = TX.session;
const LB = BALANCE.provisional.liberation;

export function trainingLockedText(f: Pick<FactionConfig, 'tierNames' | 'training'>, what: string = f.training.title): string {
  const t4 = f.tierNames[LB.minTierIndex] ?? `${LB.minTierIndex + 1}단계`;
  return fixParticles(`${t4}${hasBatchim(t4) ? '이' : '가'} 되면 ${what}이(가) 열립니다.`);
}

function hasBatchim(word: string): boolean {
  const c = word.charCodeAt(word.length - 1);
  return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0;
}

/** "이름 +n / 이름 −n" (C.68: 컨디션만 하이픈 "-10" 으로 나와 배부름 "−15" 와 기호가 달랐다) */
export function signedText(name: string, delta: number): string {
  const d = Math.round(delta);
  return `${name} ${d < 0 ? '−' : '+'}${Math.abs(d)}`;
}

/** 한 판의 보상·비용 한 줄씩 (22-4 표) */
export function gameRuleLines(f: Pick<FactionConfig, 'riskGaugeName' | 'fullnessName'>, factionId: string, game: TrainingGameId): { reward: string; cost: string } {
  const r = gameRule(game);
  const evText = Object.entries(r.ev).filter(([k]) => (STAT_IDS as readonly string[]).includes(k)).map(([k, v]) => `${statName(k as StatId, factionId)} 노력치 +${v}`);
  const reward = [`수련치 +${r.points}`, ...evText, ...(r.winHunger ? [fullnessDeltaText(f.fullnessName, r.winHunger)] : [])].join(' · ');
  const cost = [r.condition ? signedText('컨디션', r.condition) : '', r.hunger ? fullnessDeltaText(f.fullnessName, r.hunger) : '', r.risk ? `${f.riskGaugeName} +${r.risk}` : ''].filter(Boolean).join(' · ') || '없음';
  return { reward, cost };
}

export interface TrainingHandlers {
  onStart: (alloc: TrainingAlloc, rounds: number) => void;
  /** [그만두기] = 확인 창 */
  onStop: () => void;
  /** 이 화면에 있는 동안 다 됐다 */
  onDone: () => void;
  /** [수련 강화] = 확인 창 → 미니게임 */
  onUpgrade: () => void;
  /** 테스트 모드 [바로 끝내기]. 아니면 null */
  onFinishNow: (() => void) | null;
}

/** 수련장 화면 id (옛 C.542 목록 두 항목). C.561 부터 카드 화면(trainingHallView HallCardId)이 쓴다 */
export type TrainingScreenId = 'train' | 'practice';

/** 고른 회 수 (나갔다 돌아와도 그대로) */
const pick = { rounds: 1 };

/** 처음 배분: 지난번 배분에서 이미 상한인 능력치 몫만 뺀 것 */
export function firstAlloc(save: SaveData): TrainingAlloc {
  const open = openStats(save.evolution);
  return Object.fromEntries(Object.entries(save.training.alloc).filter(([s]) => (open as string[]).includes(s)));
}

/** 본능 수련 화면 (GDD 8-9 v6.725): 왼쪽 = 능력치 7줄(− 점수 + · 지금 → 끝난 뒤 (+n)), 오른쪽 = 수련 레벨·강화 / 횟수 / 드는 것 / 전투력 / [시작].
 *  −·+ 를 누르는 즉시 다시 셈한다. 값은 정산과 같은 함수(previewTraining). 수련 중이면 배분 대신 남은 시간·[그만두기] */
export function trainingView(dev: Device, faction: FactionConfig, save: SaveData, title: string, hd: TrainingHandlers): void {
  const t = save.training;
  const active = t.active;
  const alloc: TrainingAlloc = active ? { ...active.alloc } : firstAlloc(save);
  const open = openStats(save.evolution);
  const level = active?.level ?? t.level;
  const left = (): number => TM.allotPoints - allocSum(alloc);
  const maxRounds = active ? 0 : maxTrainingRounds(save);
  let rounds = active ? active.rounds - active.done : Math.max(1, Math.min(pick.rounds, maxRounds));
  const cur = currentStats(save.evolution, faction.id);

  const step = (sign: '−' | '+', label: string, onClick: () => void): HTMLButtonElement => {
    const b = button({ label: sign, size: 'small', onClick });
    b.classList.add('bha-tsess__step');
    b.setAttribute('aria-label', label);
    return b;
  };

  // 왼쪽: 능력치 7줄
  const list = el('div', 'bha-tsess__list');
  list.dataset.trainAlloc = '';
  const rows = STAT_IDS.map((s) => {
    const name = statName(s, faction.id);
    const row = el('div', 'bha-tsess__row');
    row.dataset.stat = s;
    const minus = step('−', `${name} 점수 빼기`, () => put(s, -1));
    const plus = step('+', `${name} 점수 넣기`, () => put(s, 1));
    const n = el('b', 'bha-tsess__n bha-num');
    const val = el('span', 'bha-tsess__val bha-num');
    row.append(el('span', 'bha-tsess__name', name));
    if (active) row.append(n, val);
    else row.append(minus, n, plus, val);
    list.append(row);
    return { s, row, minus, plus, n, val };
  });
  function put(s: StatId, d: number): void {
    const v = (alloc[s] ?? 0) + d;
    if (v < 0 || (d > 0 && (left() <= 0 || !open.includes(s)))) return;
    if (v === 0) delete alloc[s];
    else alloc[s] = v;
    paint();
  }

  // 오른쪽
  const side = el('div', 'bha-tsess__side');
  const line = (label: string, ...more: (HTMLElement | string)[]): HTMLElement => {
    const p = el('div', 'bha-tsess__line');
    p.append(el('span', 'bha-label', label), ...more);
    return p;
  };
  const cost = trainingUpgradeCost(t.level);
  const why = trainingUpgradeGate(save);
  const lv = line('수련 레벨', el('b', 'bha-num', `${t.level}`));
  lv.dataset.trainLevel = String(t.level);
  if (cost) {
    const need = el('span', 'bha-tsess__cost');
    need.append(
      el('span', why === 'gold' ? 'bha-tsess__short' : '', `골드 ${cost.gold.toLocaleString()}`), ' · ',
      el('span', t.tickets < cost.tickets ? 'bha-tsess__short' : '', `수련권 ${cost.tickets}장`),
    );
    const up = button({ label: '수련 강화', icon: 'i-evolve', size: 'small', disabled: why !== null, onClick: hd.onUpgrade });
    up.dataset.trainUpgrade = '';
    lv.append(need, up);
  } else lv.append(tag('최대', 'kind'));
  const pts = line('남은 점수');
  const ptsNum = el('b', 'bha-num');
  ptsNum.dataset.trainLeft = '';
  pts.append(ptsNum);
  const fewer = step('−', '횟수 줄이기', () => { rounds = Math.max(1, rounds - 1); pick.rounds = rounds; paint(); });
  const more = step('+', '횟수 늘리기', () => { rounds = Math.min(Math.max(1, maxRounds), rounds + 1); pick.rounds = rounds; paint(); });
  const roundsN = el('b', 'bha-tsess__n bha-num');
  roundsN.dataset.trainRounds = '';
  const time = el('b', 'bha-num');
  if (active) time.dataset.trainClock = '';
  const need = el('div', 'bha-tsess__need');
  const power = el('div', 'bha-tsess__power');
  power.dataset.trainPower = '';
  const reason = el('p', 'bha-tsess__why');
  reason.dataset.trainLock = '';
  const act = el('div', 'bha-tsess__go');
  const go = active
    ? button({ label: '그만두기', icon: 'i-close', size: 'lg', onClick: hd.onStop })
    : button({ label: '시작', icon: 'i-play', variant: 'primary', size: 'lg', onClick: () => hd.onStart({ ...alloc }, rounds) });
  go.dataset.go = active ? 'stop' : 'start';
  if (active && hd.onFinishNow) act.append(button({ label: '바로 끝내기', icon: 'i-timer', size: 'lg', onClick: hd.onFinishNow }));
  act.append(go);
  side.append(lv);
  if (active) side.append(line('진행', el('b', 'bha-num', `${active.done + 1}/${active.rounds}회`)), line('남은 시간', time));
  else side.append(pts, line('횟수', fewer, roundsN, more), line('시간', time));
  side.append(need, power, reason, act);

  function paint(): void {
    const pre = previewTraining(save.evolution, alloc, level, rounds);
    const after = currentStats(pre.evolution, faction.id);
    for (const r of rows) {
      const v = alloc[r.s] ?? 0;
      const a = Math.round(cur[r.s]), b = Math.round(after[r.s]);
      const full = (pre.blocked[r.s] ?? 0) > 0.005 || !open.includes(r.s);
      r.n.textContent = String(v);
      r.row.classList.toggle('is-on', v > 0);
      r.minus.disabled = v <= 0;
      r.plus.disabled = left() <= 0 || !open.includes(r.s);
      r.val.replaceChildren(String(a), ...(b > a ? [' → ', el('b', '', String(b)), ' ', el('b', 'bha-tsess__up', `(+${b - a})`)] : []), ...(full ? [' ', tag('가득', 'kind')] : []));
    }
    ptsNum.textContent = `${left()}/${TM.allotPoints}`;
    pts.classList.toggle('is-short', left() > 0);
    roundsN.textContent = `${rounds}회`;
    fewer.disabled = rounds <= 1;
    more.disabled = rounds >= maxRounds;
    if (!active) time.textContent = durationText((roundMs(level) / 60_000) * rounds);
    need.replaceChildren(el('span', '', [
      active ? '' : `수련권 ${rounds}장`, fullnessDeltaText(faction.fullnessName, TM.fullnessCost * rounds), signedText('컨디션', -TM.conditionCost * rounds),
    ].filter(Boolean).join(' · ')));
    const p = trainingPreviewPower(save, pre.evolution, rounds);
    power.replaceChildren(powerGainRow(p) ?? el('p', 'bha-powergain', `전투력 ${p.from.toLocaleString()}`));
    if (active) return;
    const gate = trainingStartGate(save, alloc, rounds);
    go.disabled = gate !== null;
    reason.textContent = gate === null || gate === 'busy' ? '' : gate === 'tier' ? trainingLockedText(faction) : trainingBlockText(faction, gate);
    reason.hidden = reason.textContent === '';
  }

  const head = el('header', 'bha-exp__head bha-depart-head bha-sdg__head');
  head.append(el('h2', 'bha-plan__title', faction.training.title));
  const stat = el('span', 'bha-chip', `수련치 ${Math.min(t.points, TX.pointsToComplete)}/${TX.pointsToComplete}`);
  stat.dataset.trainStat = '';
  if (t.completed) stat.textContent = '수련 완료';
  head.append(stat);
  head.dataset.title = title;
  const { app } = lcdPage(dev.view, { cls: 'bha-tower bha-tsess', cols: '1.25fr 1fr' }, head, [list], [side]);
  app.dataset.screen = 'training-list';
  paint();
  watchTraining(list, save, (text) => { if (active) time.textContent = text; }, hd.onDone);
}

// ── 한 판 ──

export interface PlayHandlers {
  /** 한 판이 끝나고 [결과] 를 누르면 (won) */
  onDone: (won: boolean) => void;
}

const DIR_LABEL: Record<DuelDir, string> = { up: '위', mid: '정면', down: '아래' };
const DIR_ICON: Record<DuelDir, string> = { up: 'i-chevron-right', mid: 'i-chevron-right', down: 'i-chevron-right' };

/** 미니게임 한 판 (실시간). 끝나면 결과 줄과 [계속] 버튼 */
export function trainingPlayView(root: HTMLElement, faction: FactionConfig, game: TrainingGameId, level: number, seed: number, hd: PlayHandlers): { state: MiniGameState } {
  const cfg = faction.training.games[game];
  const s = createMiniGame(game, level, seed);
  const queue: MiniGameInput[] = [];
  let started = false;
  // "준비…" 동안 누른 것은 버린다 (C.68: 쌓였다가 시작 순간 한꺼번에 들어가 첫 판이 실패로 셌다)
  const push = (inp: MiniGameInput) => {
    if (s.status === 'playing' && started) queue.push(inp);
  };

  const head = el('header', 'bha-train__playhead');
  const hudLeft = el('div', 'bha-train__hud');
  const hudRight = el('div', 'bha-train__hud bha-train__hud--right');
  head.append(el('h1', 'bha-train__title', `${cfg.name} · ${level}단계`), hudLeft, hudRight);
  const field = el('div', `bha-train__field bha-train__field--${game}`);
  const help = el('p', 'bha-train__help', cfg.desc);
  const controls = el('div', 'bha-train__controls');
  const app = mountApp(root, { fixed: true, cls: `bha-train-play bha-train-play--${game}` }, head, field, help, controls);

  // ── 종목별 장면 ──
  let draw: () => void;
  if (s.kind === 'duel') {
    const foe = el('div', 'bha-train__foe');
    foe.append(el('span', 'bha-train__foename', faction.training.foe));
    const arrows = DUEL_DIRS.map((d) => {
      const a = el('div', `bha-train__lane bha-train__lane--${d}`);
      a.append(el('span', 'bha-train__lanemark', DIR_LABEL[d]));
      return a;
    });
    const lanes = el('div', 'bha-train__lanes');
    lanes.append(...arrows);
    field.append(lanes, foe);
    const btns = DUEL_DIRS.map((d) => {
      const b = button({ label: DIR_LABEL[d], icon: DIR_ICON[d], size: 'lg', onClick: () => push({ kind: 'duel', dir: d }) });
      b.classList.add('bha-train__btn', `bha-train__btn--${d}`);
      return b;
    });
    controls.append(...btns);
    draw = () => {
      if (s.kind !== 'duel') return;
      arrows.forEach((a, i) => {
        const d = DUEL_DIRS[i]!;
        a.classList.toggle('is-tele', s.phase === 'tele' && s.dir === d);
        a.classList.toggle('is-strike', s.phase === 'window' && s.dir === d);
        a.classList.toggle('is-hit', !!s.last && s.t - s.last.at < 0.45 && s.last.dir === d && s.last.ok);
        a.classList.toggle('is-miss', !!s.last && s.t - s.last.at < 0.45 && s.last.dir === d && !s.last.ok);
      });
      hudLeft.replaceChildren(el('span', 'bha-chip bha-chip--guard', `받아치기 ${s.hits}/${TX.duel.hits}`));
      hudRight.replaceChildren(el('span', 'bha-chip bha-chip--danger', `놓침 ${s.misses}/${TX.duel.misses}`));
    };
  } else if (s.kind === 'dodge') {
    const lanes = el('div', 'bha-train__lanes bha-train__lanes--two');
    const laneEls = [0, 1].map(() => el('div', 'bha-train__lane'));
    lanes.append(...laneEls);
    const me = el('div', 'bha-train__me');
    me.style.left = `${DODGE_PLAYER_X * 100}%`;
    field.append(lanes, me);
    const shotEls = new Map<number, HTMLElement>();
    const up = button({ label: '위로', size: 'lg', onClick: () => push({ kind: 'dodge', move: 'up' }) });
    const down = button({ label: '아래로', size: 'lg', onClick: () => push({ kind: 'dodge', move: 'down' }) });
    up.classList.add('bha-train__btn');
    down.classList.add('bha-train__btn');
    controls.append(up, down);
    draw = () => {
      if (s.kind !== 'dodge') return;
      me.style.top = s.lane === 0 ? '25%' : '75%';
      me.classList.toggle('is-hurt', !!s.last && s.t - s.last.at < 0.4);
      const live = new Set<number>();
      for (const shot of s.shots) {
        live.add(shot.id);
        let node = shotEls.get(shot.id);
        if (!node) {
          node = el('div', 'bha-train__shot', faction.training.games.dodge.shot ?? '');
          shotEls.set(shot.id, node);
          field.append(node);
        }
        node.style.left = `${shot.x * 100}%`;
        node.style.top = shot.lane === 0 ? '25%' : '75%';
        node.classList.toggle('is-hit', shot.hit);
      }
      for (const [id, node] of shotEls) if (!live.has(id)) (node.remove(), shotEls.delete(id));
      hudLeft.replaceChildren(el('span', 'bha-chip', `남은 시간 ${Math.max(0, Math.ceil(TX.dodge.seconds - s.t))}초`));
      hudRight.replaceChildren(el('span', 'bha-chip bha-chip--danger', `피격 ${s.hits}/${TX.dodge.hitsToLose}`));
    };
  } else if (s.kind === 'clash') {
    const bar = el('div', 'bha-train__bar');
    const z = clashZone(level);
    const zone = el('i', 'bha-train__zone');
    zone.style.left = `${z.lo * 100}%`;
    zone.style.width = `${(z.hi - z.lo) * 100}%`;
    const mark = el('i', 'bha-train__mark');
    bar.append(zone, mark);
    const rounds = el('div', 'bha-train__rounds');
    field.append(bar, rounds);
    const hit = button({ label: '맞대기!', size: 'lg', variant: 'primary', onClick: () => push({ kind: 'clash' }) });
    hit.classList.add('bha-train__btn', 'bha-train__btn--wide');
    controls.append(hit);
    draw = () => {
      if (s.kind !== 'clash') return;
      mark.style.left = `${s.pos * 100}%`;
      bar.classList.toggle('is-pause', s.t < s.pauseUntil);
      bar.classList.toggle('is-ok', !!s.last && s.t - s.last.at < 0.5 && s.last.ok);
      bar.classList.toggle('is-miss', !!s.last && s.t - s.last.at < 0.5 && !s.last.ok);
      rounds.replaceChildren(...Array.from({ length: TX.clash.rounds }, (_, i) => el('i', i < s.successes ? 'is-ok' : i < s.successes + s.fails ? 'is-miss' : '')));
      hudLeft.replaceChildren(el('span', 'bha-chip bha-chip--guard', `성공 ${s.successes}/${TX.clash.toWin}`));
      hudRight.replaceChildren(el('span', 'bha-chip', `${Math.min(TX.clash.rounds, s.round + 1)}번째 / ${TX.clash.rounds}`));
    };
  } else {
    const grid = el('div', 'bha-train__grid');
    const cells = Array.from({ length: TX.chain.cells }, (_, i) => {
      const c = el('button', 'bha-train__cell');
      c.type = 'button';
      c.setAttribute('aria-label', `${i + 1}번 칸`);
      c.onclick = () => push({ kind: 'chain', cell: i });
      return c;
    });
    grid.append(...cells);
    field.append(grid);
    const words = faction.training.games.chain;
    controls.append(el('span', 'bha-faint', `${words.prey} +${TX.chain.preyScore} · ${words.predator} ${TX.chain.predatorScore}`));
    draw = () => {
      if (s.kind !== 'chain') return;
      cells.forEach((c, i) => {
        const x = s.cells[i];
        const kind = x?.kind ?? '';
        if (c.dataset.kind !== kind) {
          c.dataset.kind = kind;
          c.textContent = x ? (x.kind === 'prey' ? words.prey ?? '' : words.predator ?? '') : '';
        }
        c.classList.toggle('is-flash', !!s.last && s.last.cell === i && s.t - s.last.at < 0.35);
      });
      hudLeft.replaceChildren(el('span', 'bha-chip bha-chip--guard', `점수 ${s.score}/${TX.chain.target}`));
      hudRight.replaceChildren(el('span', 'bha-chip', `남은 시간 ${Math.max(0, Math.ceil(TX.chain.seconds - s.t))}초`));
    };
  }

  // ── PC 키: 방향키·스페이스·숫자 (기기 이동 키보다 먼저 받는다) ──
  const onKey = (e: KeyboardEvent) => {
    if (!app.isConnected) return void window.removeEventListener('keydown', onKey, true);
    if (s.status !== 'playing' || e.repeat) return;
    let inp: MiniGameInput | null = null;
    if (s.kind === 'duel') inp = e.key === 'ArrowUp' ? { kind: 'duel', dir: 'up' } : e.key === 'ArrowDown' ? { kind: 'duel', dir: 'down' } : e.key === 'ArrowRight' || e.key === ' ' ? { kind: 'duel', dir: 'mid' } : null;
    else if (s.kind === 'dodge') inp = e.key === 'ArrowUp' ? { kind: 'dodge', move: 'up' } : e.key === 'ArrowDown' ? { kind: 'dodge', move: 'down' } : e.key === ' ' ? { kind: 'dodge', move: 'toggle' } : null;
    else if (s.kind === 'clash') inp = e.key === ' ' || e.key === 'Enter' ? { kind: 'clash' } : null;
    else if (/^Digit[1-9]$/.test(e.code)) inp = { kind: 'chain', cell: Number(e.code.slice(5)) - 1 };
    if (!inp) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    push(inp);
  };
  window.addEventListener('keydown', onKey, true);

  // ── 실시간 루프 ──
  let last = performance.now();
  const countdown = el('div', 'bha-train__countdown', '준비…');
  field.append(countdown);
  window.setTimeout(() => {
    started = true;
    countdown.remove();
    last = performance.now();
  }, 1000);
  const finish = () => {
    window.removeEventListener('keydown', onKey, true);
    const won = s.status === 'won';
    const ov = el('div', `bha-train__end ${won ? 'is-win' : 'is-lose'}`);
    const go = asBack(button({ label: '결과 보기', variant: 'primary', size: 'lg', onClick: () => hd.onDone(won) }));
    ov.append(el('h2', 'bha-train__endtitle', won ? '승리' : '패배'), go);
    // 끝나면 조작 버튼을 끈다 (C.68: 그대로 살아 있어 기기 확인 키 선택이 [결과 보기] 로 안 옮겨 갔다)
    for (const b of app.querySelectorAll('button')) b.disabled = true;
    field.append(ov);
    go.focus();
  };
  const frame = (now: number) => {
    if (!app.isConnected) return void window.removeEventListener('keydown', onKey, true);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (started && s.status === 'playing') {
      // 입력은 한 프레임에 하나씩(같은 프레임 두 번 누름도 순서대로)
      const inp = queue.shift() ?? null;
      stepMiniGame(s, dt, inp);
    }
    draw();
    if (s.status !== 'playing') return finish();
    requestAnimationFrame(frame);
  };
  draw();
  requestAnimationFrame(frame);
  return { state: s };
}

/** 한 판 결과: 승패·얻은 수련치·노력치·비용, 수련 완료면 완료 연출 */
export function trainingResultView(dev: Device, faction: FactionConfig, save: SaveData, out: TrainingOutcome, hd: { onBack: () => void; onAgain: (() => void) | null }): void {
  const cfg = faction.training.games[out.game];
  const t = save.training;
  const rows = el('div', 'bha-stack');
  const evStr = Object.entries(out.ev).filter(([, v]) => (v ?? 0) > 0).map(([k, v]) => `${statName(k as StatId, faction.id)} +${v}`).join(' · ');
  rows.append(
    el('p', '', `수련치 +${out.points} (지금 ${Math.min(t.points, TX.pointsToComplete)} / ${TX.pointsToComplete})`),
    // 오른 노력치 = 모험 결산·탑과 같은 칩 묶음 (C.634 — 옛 '노력치 힘 +n · …' 글 줄). 노력치는 물건이 아니라 바둑판 칸이 아니라 칩
    ...(evStr ? [evChipRow(faction.id, { gains: Object.entries(out.ev).filter(([, v]) => (v ?? 0) > 0).map(([k, v]) => ({ stat: k as StatId, amount: Math.round(v!), full: false })), fullOnly: [] })!] : out.won ? [el('p', 'bha-faint', '노력치는 이미 이 단계 상한입니다')] : []),
    // 줄어든 수치·리스크 비용만 글로 (GDD 201장 2·5). 회복(먹이사슬 배부름 등)은 아래 상태창 차오름으로 보여 준다
    ...(() => {
      const down = [out.condition < 0 ? signedText('컨디션', out.condition) : '', out.hunger > 0 ? fullnessDeltaText(faction.fullnessName, out.hunger) : '', out.risk ? `${faction.riskGaugeName} +${Math.round(out.risk)}` : ''].filter(Boolean).join(' · ');
      const rose = out.condition > 0 || out.hunger < 0;
      return down ? [el('p', 'bha-faint', down)] : rose ? [] : [el('p', 'bha-faint', `${faction.nestName} 수치 변화 없음`)];
    })(),
    // 옛 '남은 수련권 n' 줄은 오른쪽 위 수련권 칩으로 (GDD 14-4 v6.242, C.561)
  );
  const left = [panel({ title: `${cfg.name} · ${out.level}단계 ${out.won ? '승리' : '패배'}`, aside: out.won ? tag('승리', 'kind') : undefined }, rows)];
  const right: HTMLElement[] = [];
  if (out.completedNow) {
    const done = panel({ title: '수련 완료', mod: 'accent' });
    done.dataset.training = 'complete';
    done.append(el('p', 'bha-train__complete', faction.training.completeText), el('p', 'bha-faint', `칭호 해금 · 튜토리얼 목표 달성. ${faction.liberation.name} 능력치 ×${LB.uniqueStatMultiplier} → ×${LB.trainedStatMultiplier}.`));
    right.push(done);
  }
  const actions = el('div', 'bha-grid2');
  if (hd.onAgain) actions.append(button({ label: '한 판 더', icon: 'i-play', onClick: hd.onAgain }));
  actions.append(asBack(button({ label: '수련 화면으로', variant: 'primary', icon: 'i-return', onClick: hd.onBack })));
  right.push(actions);
  lcdPage(dev.view, { cls: 'bha-train-page bha-train-result' }, lcdHead({ title: faction.training.title }), left, right);
  // 옛 상태창 차오름(statusFillFx — 이름·배부름·컨디션·리스크·체력 막대 카드, GDD 201장 3·4 · 208장 3)은 화면 위에 떠서 버튼·목록을 가려 없앴다
  // (GDD 8-9 v6.242, C.561 — 사용자 "상태 창이 버튼이랑 ui 가리는게 맞아? 저거 없애고"). 바뀐 값은 왼쪽 결과 글(비용 줄)에 그대로 있다
}
