// 도전의 탑 화면 (GDD 6-16): 특수던전 [탑] 탭. 가운데 탑 그림(bha/towerScene) + 왼쪽 구간 바로 가기 + 오른쪽 고른 층 상세. 결과 화면도 여기.
// 문구는 종족 설정 tower, 화면은 종족 id 로 분기하지 않는다.
import { numText } from '../numText';
import { rewardGrid, type RewardItem } from './bha/rewardGrid';
import { bossName } from '../data/bosses';
import { pickFaction, type StatId } from '../data/schema';
import { TITLES, titleName } from '../data/titles';
import { elapsedSeconds, type CombatState } from '../engine/combat';
import { towerFloorText, towerLabels, type FactionConfig } from '../engine/faction';
import { powerText } from './specialDungeonView';
import { nextTowerFloor, TOWER_FLOORS, towerFloor, towerFloorKind, towerOpen, type TowerFloor, type TowerReward } from '../engine/tower';
import type { SaveData, TowerOutcome } from '../game';
import { gearUnlocked } from '../game';
import { combatPowerOfSave } from '../home';
import { recPowerLine } from './bha/combatPower';
import { button, el, icon, panel } from './bha/dom';
import { infoTip } from './bha/infoTip';
import { stageArt, stageLine } from './bha/stagePage';
import { towerScene } from './bha/towerScene';
import { towerSceneBg } from './bha/sceneBg';
import { foeArtOf } from './bha/battle';
import { elementColor } from './bha/element';
import { TOWER_ZONES } from '../data/art/towerArt';
import { stageEquivOf } from '../engine/contentLevels';
import { iconInfo, type IconInfoRow } from './bha/expedition';
import { lcdPage, selectLast } from './bha/lcdpage';
import { splitApp } from './bha/split';
import { battleLabels } from './labels';
import { playCosmeticFx } from './bha/cosmeticFx';
import { shownName } from './displayName';
import { asBack } from './bha/screenBack';
import { evChipRow, evGains } from './bha/evChips';

export interface TowerViewHandlers {
  onChallenge: (f: TowerFloor) => void;
  onHelp: () => void;
}

/** 층의 적 이름: 꼭대기 = 종족 설정 finalBossName, 보스 = 보스 이름, 아니면 적 이름 */
export function towerEnemyName(faction: FactionConfig, f: TowerFloor): string {
  if (f.final) return shownName(towerLabels(faction).finalBossName);
  if (f.bossId) return shownName(bossName(f.bossId, faction.id));
  return shownName(pickFaction(f.enemy.name, faction.id));
}

export const TOWER_KIND_LABEL: Record<TowerFloor['kind'], string> = { normal: '일반', elite: '강적', boss: '보스' };

/** 보상 한 줄: "골드 30 · 든든한 먹이 1 · 영옥 3 · 칭호 「탑 30층 돌파」" */
export function towerRewardText(faction: FactionConfig, r: TowerReward, gearOpen = true): string {
  const parts = [`골드 ${numText(r.gold)}`];
  if (r.food) parts.push(`${faction.foodNames[r.food]} 1`);
  if (r.jade > 0) parts.push(`영옥 ${numText(r.jade)}`);
  const t = r.titleId ? TITLES.find((x) => x.id === r.titleId) : undefined;
  if (t) parts.push(`칭호 「${titleName(t, faction.id).replace(/ /g, '\u00a0')}」`); // 칭호 이름은 한 덩어리 (C.770)
  if (r.accessory) parts.push(gearOpen ? '영웅 장신구 1개' : '영웅 장신구 1개(장비가 열리면 받음)'); // 10층마다 (GDD 6-16 v6.445, 코딩 F)
  return parts.join(' · ');
}

/** 지난번에 보여 준 다음 층 (이기고 돌아오면 그 층에서 올라오는 움직임). 저장 안 함 */
const lastNext = new WeakMap<SaveData, number>();

/** 이 층 적의 이름을 보여도 되나: 일반 층은 지나온 층·다음 층만 (강적·보스는 늘) */
export function towerFoeKnown(f: TowerFloor, best: number, next: number | null): boolean {
  return f.kind !== 'normal' || f.floor <= best || f.floor === next;
}

/** 탑 화면 (GDD 6-16): 가운데 = 층 그림이 이어 붙은 탑, 왼쪽 = 이름·최고 층·10층 구간 바로 가기, 오른쪽 = 고른 층 상세.
 *  head = 특수던전 머리(이름·위 탭) — 주면 탑 자체 머리 대신 쓴다 */
export function towerView(root: HTMLElement, faction: FactionConfig, save: SaveData, h: TowerViewHandlers, specialHead?: HTMLElement): void {
  const L = towerLabels(faction);
  const best = save.tower.best;
  const open = towerOpen(save.adventure, best);
  const next = open ? nextTowerFloor(best) : null;
  const myPower = combatPowerOfSave(save);

  const help = button({ label: '도움말', icon: 'i-help', iconOnly: true, variant: 'ghost', size: 'small', onClick: h.onHelp });
  const head = el('header', 'bha-exp__head bha-depart-head');
  head.append(el('h2', 'bha-plan__title', L.name), selectLast(help));

  // ── 오른쪽: 고른 층 상세 (요일던전 상세창과 같은 부품) ──
  const stage = el('div', 'bha-sdg__stage bha-towerv__detail');
  let go: HTMLButtonElement | null = null;
  function detail(n: number): void {
    const f = towerFloor(n);
    const done = n <= best;
    const known = towerFoeKnown(f, best, next);
    const art = stageArt({
      bg: towerSceneBg(faction, f), art: `tower-${n}`, foe: { art: known ? foeArtOf(f.enemy.id) : null, aura: known ? elementColor(f.enemy.element) : null },
      eyebrow: `${towerFloorText(faction, n)} · ${TOWER_KIND_LABEL[f.kind]}`, name: known ? towerEnemyName(faction, f) : '알 수 없는 적',
    });
    const info = el('div', 'bha-sdg__info');
    const power = stageLine('i-flag-win', `비슷한 스테이지 ${stageEquivOf(f.ra.R)}`);
    // 강적·보스 층 배율은 ⓘ 를 눌러야 보인다 (GDD 159장 41) — 세기 자체는 층 R(스테이지와 같은 축, 코딩 F)
    if (f.floorMult > 1) power.append(infoTip('층 세기', { lead: '높은 층일수록 적이 셉니다', groups: [{ title: '이 층', lines: [`${TOWER_KIND_LABEL[f.kind]} 층 · 적 체력·공격 +${Math.round((f.floorMult - 1) * 100)}%`] }] }));
    const reward = stageLine('i-rare', `${done ? '받음' : '첫 클리어'} · ${towerRewardText(faction, f.reward, gearUnlocked(save))}`.replace(/ /g, '\u00a0').replace(/\u00a0·\u00a0/g, '\u00a0· '), `bha-sdg__reward${done ? ' is-got' : ''}`);
    const row = el('div', 'bha-sdg__go');
    go = null;
    if (n === next) {
      go = button({ label: '도전', icon: 'i-play', variant: 'primary', size: 'lg', onClick: () => h.onChallenge(f) });
      go.dataset.go = 'tower';
      go.addEventListener('bha-select', () => scene.alone());
      row.append(go);
    } else if (done) row.append(stageLine('i-check', best >= TOWER_FLOORS && n === TOWER_FLOORS ? `${L.name} 정상에 올랐습니다.` : '이긴 층입니다.', 'bha-sdg__left bha-towerv__note is-done'));
    else row.append(stageLine('i-lock', open ? `앞 층(${towerFloorText(faction, n - 1)})을 이기면 열립니다.` : L.locked, 'bha-sdg__left bha-towerv__note'));
    info.append(power, recPowerLine(myPower, f.ra.R), reward, row); // 권장 전투력 (GDD 6-16 v6.495, C.764)
    stage.replaceChildren(art, info);
    stage.dataset.tower = !open ? 'locked' : n === next ? 'next' : done ? 'cleared' : 'closed';
  }

  // ── 가운데: 탑 ──
  const floors = Array.from({ length: TOWER_FLOORS }, (_, i) => {
    const n = i + 1;
    const state = n <= best ? 'cleared' as const : n === next ? 'next' as const : 'locked' as const;
    return { n, state, label: `${towerFloorText(faction, n)}, ${TOWER_KIND_LABEL[towerFloorKind(n)]}, ${state === 'cleared' ? '이긴 층' : state === 'next' ? '지금 도전할 층' : '잠김'}` };
  });
  const scene = towerScene(floors, {
    label: '층 목록', floorText: (n) => towerFloorText(faction, n), onSelect: detail,
    onConfirm: () => go?.dispatchEvent(new CustomEvent('bha-goto', { bubbles: true })),
    onZone: (z) => zones.forEach((b, i) => b.classList.toggle('is-selected', i === z)),
  });

  // ── 왼쪽: 이름 · 최고 층 · 구간 바로 가기 (위가 높은 층) ──
  const status = el('div', 'bha-towerv__status');
  status.append(el('b', 'bha-tower__name', L.name), el('span', 'bha-faint', `최고 ${best > 0 ? towerFloorText(faction, best) : '없음'}`));
  const jump = el('div', 'bha-towerv__zones');
  jump.setAttribute('role', 'group');
  jump.setAttribute('aria-label', '구간 바로 가기');
  const zones = TOWER_ZONES.map((z) => {
    const b = el('button', 'bha-sdg__item bha-towerv__zone');
    b.type = 'button';
    b.dataset.zone = String(z.from);
    const cleared = Math.min(z.to, best) - z.from + 1;
    const all = z.to - z.from + 1;
    b.append(el('b', 'bha-num', `${z.from}-${z.to}`), cleared >= all ? icon('i-check') : cleared > 0 || next === z.from ? el('span', 'bha-sdg__count bha-num', `${Math.max(0, cleared)}/${all}`) : icon('i-lock'));
    if (cleared >= all) b.classList.add('is-done');
    b.setAttribute('aria-label', `${z.from}층부터 ${z.to}층으로`);
    b.onclick = () => scene.select(next !== null && next >= z.from && next <= z.to ? next : z.from, true);
    return b;
  });
  jump.append(...[...zones].reverse());
  selectLast(jump);

  const { app, right } = lcdPage(root, { cls: 'bha-tower bha-sdg bha-towerpage', cols: 'minmax(0, 1fr) var(--tower-w) minmax(0, 2fr)' }, specialHead ?? head, [status, jump], [stage]);
  const mid = el('div', 'bha-lcdpage__col bha-towerv__col');
  mid.append(scene.root);
  right.before(mid);
  app.dataset.screen = 'tower';
  const at = next ?? Math.max(1, best);
  const was = lastNext.get(save);
  lastNext.set(save, at);
  scene.start(at, was !== undefined && was < at ? was : null);
}

export interface TowerResultHandlers {
  /** 다음 층 바로 도전 (이겼고 다음 층이 있을 때) */
  onNext: (() => void) | null;
  onAgain: () => void;
  onBack: () => void;
}

export function towerResultView(root: HTMLElement, faction: FactionConfig, f: TowerFloor, s: CombatState, res: TowerOutcome, h: TowerResultHandlers, ev?: { start: Record<StatId, number>; end: Record<StatId, number> }, rewards?: RewardItem[]): void {
  const labels = battleLabels(faction);
  const L = towerLabels(faction);
  const won = res.won;
  const name = towerEnemyName(faction, f);
  const head = el('header', `bha-result bha-result--${won ? 'win' : 'lose'}`);
  const mark = el('span', 'bha-result__mark');
  mark.append(icon(won ? 'i-flag-win' : 'i-broken'));
  head.append(
    mark,
    el('span', 'bha-label', `${L.name} · ${towerFloorText(faction, f.floor)} · ${name}`),
    el('h1', 'bha-result__title', won ? (f.final ? `${L.name} 정상` : '돌파') : labels.defeatState),
    el('p', 'bha-result__reason', won ? `${name}을(를) 쓰러뜨렸습니다.` : s.lossReason === 'timeout' ? '시간 제한을 넘겼습니다. 그 층에서 다시 도전할 수 있습니다.' : s.lossReason === 'executed' ? '처형을 막지 못했습니다. 그 층에서 다시 도전할 수 있습니다.' : '체력이 다했습니다. 그 층에서 다시 도전할 수 있습니다.'),
  );
  const rows: IconInfoRow[] = [
    { label: '층', icon: 'i-flag-win', value: `${towerFloorText(faction, f.floor)} · ${TOWER_KIND_LABEL[f.kind]} · ${powerText(f.ra.R)}` },
    { label: '전투 시간', icon: 'i-timer', value: `${elapsedSeconds(s).toFixed(1)}초` },
  ];
  // 받은 것(첫 클리어 골드·먹이·영옥 · 수련권) = 공용 획득 보상 바둑판 (GDD 6-12 v6.350 — 옛 '첫 클리어 보상'·'수련권' 글 줄 대체). 칭호는 물건이 아니라 한 줄
  const title = res.firstClear && f.reward.titleId ? TITLES.find((x) => x.id === f.reward.titleId) : undefined;
  if (title) rows.push({ label: '칭호', icon: 'i-title', mod: 'good', value: `「${titleName(title, faction.id).replace(/ /g, '\u00a0')}」` });
  else if (won && !res.firstClear) rows.push({ label: '보상', icon: 'i-rare', value: '이미 받은 층' });
  rows.push({ label: '다음', icon: 'i-play', value: res.next === null ? '정상에 올랐습니다' : towerFloorText(faction, res.next) });
  // 이번에 오른 노력치 칩 (GDD 217장 3) — 오른 것 없으면 칩 없음
  const evRow = ev ? evChipRow(faction.id, evGains(ev.start, ev.end)) : null;
  if (evRow) head.append(evRow);
  const dock = el('div', 'bha-dock');
  if (h.onNext) dock.append(button({ label: `${towerFloorText(faction, res.next!)} 도전`, icon: 'i-play', variant: 'primary', size: 'lg', onClick: h.onNext }));
  else if (!won) dock.append(button({ label: '다시 도전', icon: 'i-loop', variant: 'primary', size: 'lg', onClick: h.onAgain }));
  dock.append(asBack(button({ label: L.name, icon: 'i-return', size: h.onNext || !won ? undefined : 'lg', variant: h.onNext || !won ? undefined : 'primary', onClick: h.onBack })));
  const got = rewards ?? [];
  const body: HTMLElement[] = got.length > 0 ? [panel({ title: '획득 보상' }, rewardGrid(got))] : [];
  body.push(panel({}, iconInfo(rows)));
  const app = splitApp(root, { cls: 'bha-resultpage', sticky: true }, null, [head, dock], body);
  app.dataset.screen = 'tower-result';
  if (won) playCosmeticFx('win', app);
}
