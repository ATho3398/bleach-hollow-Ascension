// 특수던전 화면 (GDD 6-16 v6.017 → v6.246, C.427·C.564): 월드맵 장소(옛 탑 자리). 위 탭 [탑][요일던전][보스전], 처음 = 탑.
//  - 탑 탭 = 옛 도전의 탑 화면 그대로(towerView 에 머리만 바꿔 끼움)
//  - 요일던전(C.564, 옛 주간던전): 붕옥 재료 던전 3개는 열린 요일에만(닫힌 날 = 자물쇠 + '월·목에 열린다'), 골드·장비·장신구·장비 재료 던전은 매일(장비·장신구는 그 기능 해금 전 자물쇠). 횟수 = 하루 단위
//  - 요일던전·보스전 = 사용자 스케치(docs/design/user-art/special-dungeon-1112/layout-sketch.jpg, 세로 폰 그림을 가로로 읽음):
//    왼쪽 = 위아래로 끌어 넘기는 버튼 목록, 누르면 선택 강조 + 오른쪽 큰 칸에 그 던전/보스 그림 + 이름·★ 고르기·이번 주 남은 횟수·보상·[입장].
//    그림은 아직 없어 사냥터 배경·무대 장면으로 대신 — 장면 키는 종족 설정 specialDungeon.daily[던전].art · bossArt[칸 id](파일만 바꾸면 된다)
// 문구는 종족 설정, 화면은 종족 id 로 분기하지 않는다.
import { numText } from '../numText';
import { rewardGrid } from './bha/rewardGrid';
import { rewardItemsOf, specialRewardSpecs } from './rewardItems';
import { sceneBg } from '../data/art/backgrounds';
import { bossRushDisplayName } from '../data/bossRush';
import { foeEl } from './bha/battle';
import { HOGYOKU_MATERIAL_NAMES, HOGYOKU_TRACK_NAMES } from '../data/hogyoku';
import { difficultyLabels, difficultyText, specialDungeonLabels, towerFloorText, towerLabels, type FactionConfig } from '../engine/faction';
import {
  bossKey, bossRushDiffRA, bossRushEntries, bossRushOpen, bossRushReward, contentDiffs, raidDiffRA, raidEntries, raidKey, raidOpen, raidReward, DAILY_DUNGEONS, dailyFeature, dailyKey, dailyLevels, dailyOpenText, dailyOpenToday, dailyRA, dailyReward, dailyRewardGearStar, isDailyTicket, isHogyokuDungeon,
  nextDayAt, nextResetAt, ticketOf, ticketsLeft,
  type BossRushEntry, type RaidEntry, type DailyDungeonId, type SpecialMode, type SpecialTab, type TicketKind,
} from '../engine/specialDungeon';
import { BALANCE } from '../config/balance';
import { featureUnlocked, unlockWhenText } from '../engine/unlocks';
import { getMaterial } from '../data/materials';
import { isEvItem } from '../engine/evItems';
import { evItemName } from '../inventory';
import { GEAR_GRADE_NAMES, getGearLegend, type GearGrade, type GearKind } from '../data/gear';
import { gearKindName } from '../inventory';
import { fixParticles } from '../engine/josa';
import { TOWER_FLOORS } from '../engine/tower';
import { isCleared } from '../engine/adventure';
import { contentDiffOf, stageEquivOf, type ContentDiff } from '../engine/contentLevels';
import { HOGYOKU_TRACK_IDS, type HogyokuTrackId } from '../engine/transcend';
import type { SaveData } from '../game';
import { combatPowerOfSave } from '../home';
import { recPowerLine } from './bha/combatPower';
import { button, el, icon, mountApp, seg } from './bha/dom';
import { showToast } from './bha/nest';
import { enableDragScrollY } from './bha/dragScroll';
import { lcdPage, selectLast } from './bha/lcdpage';
import { sceneBgEl } from './bha/sceneBg';
import { shownName } from './displayName';
import { elapsedSeconds, type CombatState } from '../engine/combat';
import type { SpecialOutcome } from '../game';
import { iconInfo, type IconInfoRow } from './bha/expedition';
import { splitApp } from './bha/split';
import { panel } from './bha/dom';
import { asBack } from './bha/screenBack';
import { TICKET_ICONS } from './bha/corner';
import { playCosmeticFx } from './bha/cosmeticFx';
import { battleLabels } from './labels';

const ART_BASE = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';

export interface SpecialDungeonHandlers {
  onTab: (tab: SpecialTab) => void;
  onHelp: () => void;
  /** practice = 연습(입장권 없이, 보상·기록 없음 — C.564) */
  onDaily: (id: DailyDungeonId, star: number, practice: boolean) => void;
  onBoss: (e: BossRushEntry, star: number, practice: boolean) => void;
  /** 토벌전 작전 (C.566) */
  onRaid: (e: RaidEntry, star: number, practice: boolean) => void;
}

/** 보스전·토벌전 난이도 이름 (GDD 6-16 v6.445, 코딩 F — 일반 모험 갈래 이름과 따로) */
export const CONTENT_DIFF_NAMES: Readonly<Record<ContentDiff, string>> = { easy: '쉬움', normal: '노멀', hard: '어려움' };

/** 요일던전 단계 이름 "3단계" · 보스전·토벌전 난이도 이름 (단계·난이도 번호 → 글) */
export function specialLevelText(mode: SpecialMode, n: number): string {
  return mode === 'daily' ? `${n}단계` : CONTENT_DIFF_NAMES[contentDiffOf(n)];
}

/** 세기 한 줄 "세기 ≈ 3-5" (그 R 에 가장 가까운 일반 모험 스테이지 — GDD 6-16 v6.445) */
export function powerText(R: number): string {
  return `세기 ≈ ${stageEquivOf(R)}`;
}

/** 잠긴 난이도 번호 (어려움 = 노멀 이상을 이기기 전) */
function lockedDiffs(best: number): number[] {
  return [1, 2, 3].filter((n) => !contentDiffs(best).includes(n));
}

/** 화면 안에서 고른 것 (탭을 오가도 유지 — 앱이 다시 그릴 때 그대로) */
const pick: { daily: number; boss: number; raid: number; star: Record<string, number> } = { daily: 0, boss: 0, raid: 0, star: {} };

/** 특수던전 머리: 이름 + 위 탭 + 도움말. 탑 탭도 이 머리를 쓴다 */
/** 목록·그림 칸의 '…에 열린다' 조건 글은 숨긴다 — 자물쇠만 (C.674, 사용자 2026-12-07 "앞화 클리어 후 열린다. 이거랑 다른 칸도 아쥬커스에 열린다 이거 필요 없잖아. 없애고."). 누르면 뜨는 이유 한 줄은 그대로 */
const listLockText = (t: string): string => (/(열린다|열림)\.?$/.test(t) ? '' : t);
export function specialHead(faction: FactionConfig, tab: SpecialTab, h: Pick<SpecialDungeonHandlers, 'onTab' | 'onHelp'>): HTMLElement {
  const L = specialDungeonLabels(faction);
  const head = el('header', 'bha-exp__head bha-depart-head bha-sdg__head');
  const tabs = seg([
    { id: 'tower', label: L.tabs.tower },
    { id: 'daily', label: L.tabs.daily },
    { id: 'boss', label: L.tabs.boss },
    { id: 'raid', label: L.tabs.raid },
  ], tab, (id) => h.onTab(id as SpecialTab), { small: true });
  tabs.classList.add('bha-sdg__tabs');
  tabs.dataset.sdgTabs = '';
  const help = button({ label: '도움말', icon: 'i-help', iconOnly: true, variant: 'ghost', size: 'small', onClick: h.onHelp });
  head.append(el('h2', 'bha-plan__title', L.name), tabs, selectLast(help));
  return head;
}

/** 요일던전 이름: 종족 설정, 없으면 '<트랙 이름> 던전' / 던전 id */
export function dailyName(faction: FactionConfig, id: DailyDungeonId): string {
  return specialDungeonLabels(faction).daily[id]?.name ?? (isHogyokuDungeon(id) ? `${HOGYOKU_TRACK_NAMES[id]} 던전` : id);
}

/** 요일던전 목록 작은 글씨: 무엇이 나오나 */
export function dailySub(faction: FactionConfig, id: DailyDungeonId): string {
  if (isHogyokuDungeon(id)) return HOGYOKU_MATERIAL_NAMES[id];
  return id === 'gold' ? '골드' : id === 'gear' ? '장비' : id === 'accessory' ? '장신구' : `${faction.refineStoneName}·장비 재료`; // 장비 재료 던전 = 제련석 + 재료 22종 (C.583 · C.589 GDD 6-16 v6.289)
}

const DAILY_ICONS: Record<DailyDungeonId, string> = { soul: 'i-rare', shard: 'i-rare', essence: 'i-rare', gold: 'i-sp', gear: 'i-attack', accessory: 'i-special', gearMat: 'i-shelf' };

/** 요일던전 보상 한 줄 (단계마다) */
export function dailyRewardText(faction: FactionConfig, id: DailyDungeonId, level: number): string {
  const r = dailyReward(id, level);
  const parts: string[] = [];
  if (r.hogyoku) parts.push(`${HOGYOKU_MATERIAL_NAMES[r.hogyoku.track]} ${r.hogyoku.amount}`);
  if (r.gear) parts.push(`${r.gear.kinds.length === 1 ? gearKindName(r.gear.kinds[0] as GearKind, faction) : '장비'} 1개(${difficultyText(faction, dailyRewardGearStar(level))} · 등급 무작위)`);
  if (r.gearMats > 0) parts.push(`${faction.refineStoneName} ${r.gearMats}개`); // 제련석 (C.583, GDD 9-1 v6.269)
  if (r.materials > 0) parts.push(`장비 재료 ${r.materials}개(무작위)`); // 재료 22종 (C.589, GDD 6-16 v6.289)
  if (r.gold > 0) parts.push(`골드 ${numText(r.gold)}`);
  return parts.join(' · ');
}

/** 토벌전 작전 이름 (C.566): 종족 설정 specialDungeon.raids, 없으면 id */
export function raidName(faction: FactionConfig, e: Pick<RaidEntry, 'id'>): string {
  return specialDungeonLabels(faction).raids[e.id]?.name ?? e.id;
}

/** 보스전 칸 이름 (C.565): 데이터 이름(두 종족 같은 이름) */
export function bossRushName(faction: FactionConfig, e: Pick<BossRushEntry, 'id'>): string {
  return shownName(bossRushDisplayName(e.id, faction.id));
}

/** 다음 초기화까지 "3일 4시간" (daily = 다음 날 바뀜까지) */
export function resetInText(nowMs: number, daily = false): string {
  const ms = Math.max(0, (daily ? nextDayAt(nowMs) : nextResetAt(nowMs)) - nowMs);
  const d = Math.floor(ms / 86_400_000);
  const h = Math.floor((ms % 86_400_000) / 3_600_000);
  return d > 0 ? `${d}일 ${h}시간` : h > 0 ? `${h}시간` : `${Math.max(1, Math.ceil(ms / 60_000))}분`;
}

interface Card {
  key: string;
  name: string;
  sub: string;
  icon: string;
  art: string | undefined;
  open: boolean;
  lockText: string;
  reward: string;
  enter: (star: number, practice: boolean) => void;
  /** 고를 수 있는 단계(요일던전 1~8)·난이도(보스전·토벌전 1 쉬움 · 2 노멀 · 3 어려움) — GDD 6-16 v6.445 */
  stars: number[];
  /** 보이지만 잠긴 칸 (보스전·토벌전 어려움 = 노멀 승리 전 — 흐림 + 누르면 알림 한 줄) */
  locked?: number[];
  /** 처음 고른 칸 (요일던전 = 열린 가장 높은 단계 · 보스전·토벌전 = 노멀) */
  defaultStar: number;
  /** 단계·난이도의 적 기준 능력치 R (세기 표시) */
  rOf: (n: number) => number;
  /** 그림 칸에 실루엣 (그림 없는 보스, C.565) */
  silhouette?: boolean;
}

/** 입장권 채움 한 줄: "매일 05:00 에 2장까지 채움 · 17시간 뒤" */
export function ticketRefillText(kind: TicketKind, nowMs: number): string {
  const n = BALANCE.provisional.specialDungeon.tickets[kind].refill;
  return isDailyTicket(kind) ? `매일 05:00 에 ${n}장까지 채움 · ${resetInText(nowMs, true)} 뒤` : `월요일 05:00 에 ${n}장까지 채움 · ${resetInText(nowMs)} 뒤`;
}

export function specialDungeonView(root: HTMLElement, faction: FactionConfig, save: SaveData, tab: Exclude<SpecialTab, 'tower'>, h: SpecialDungeonHandlers, nowMs: number = Date.now()): void {
  const L = specialDungeonLabels(faction);
  const st = save.shared.special;
  const myPower = combatPowerOfSave(save); // 전투력 (GDD 8-1 v6.495, C.764) — 화면 열 때 한 번
  const tk: TicketKind = ticketOf(tab);
  const tickets = ticketsLeft(save.tower.tickets, tk, nowMs);
  const cards: Card[] = tab === 'daily'
    ? DAILY_DUNGEONS.map((id) => {
      const feat = dailyFeature(id);
      const featOpen = !feat || featureUnlocked(save, feat);
      const today = dailyOpenToday(id, nowMs);
      const levels = dailyLevels(st.best[dailyKey(id)] ?? 0, (sid) => isCleared(save.adventure, sid));
      return {
        key: dailyKey(id), name: dailyName(faction, id), sub: dailySub(faction, id), icon: DAILY_ICONS[id], art: L.daily[id]?.art ?? faction.arenaBg,
        open: featOpen && today,
        lockText: !featOpen && feat ? fixParticles(`${unlockWhenText(faction, feat)} 열립니다`) : dailyOpenText(id),
        reward: '',
        enter: (star, practice) => h.onDaily(id, star, practice),
        stars: levels, defaultStar: levels.length,
        rOf: (n) => dailyRA(n).R,
      };
    })
    : tab === 'raid' ? raidEntries().map((e) => ({
      key: raidKey(e.id), name: raidName(faction, e), sub: `끝 보스 ${bossRushName(faction, e.boss)}`, icon: 'i-flag-win', art: L.raids[e.id]?.art ?? faction.arenaBg,
      open: raidOpen(e, st.clears),
      lockText: fixParticles(`보스전에서 ${bossRushName(faction, e.boss)}을(를) 이기면 열립니다`),
      reward: '',
      enter: (star, practice) => h.onRaid(e, star, practice),
      stars: [1, 2, 3], locked: lockedDiffs(st.best[raidKey(e.id)] ?? 0), defaultStar: 2,
      rOf: (n: number) => raidDiffRA(e, n).R,
      silhouette: true,
    }))
    : bossRushEntries().map((e) => {
      const prev = e.index > 0 ? bossRushEntries()[e.index - 1] : undefined;
      return {
        key: bossKey(e.id), name: bossRushName(faction, e), sub: `노멀 ${powerText(bossRushDiffRA(e, 2).R)}`, icon: 'i-attack', art: L.bossArt[e.id] ?? faction.arenaBg,
        open: bossRushOpen(e, st.clears),
        lockText: prev ? fixParticles(`${bossRushName(faction, prev)}을(를) 이기면 열립니다`) : '',
        reward: '',
        enter: (star, practice) => h.onBoss(e, star, practice),
        stars: [1, 2, 3], locked: lockedDiffs(st.best[bossKey(e.id)] ?? 0), defaultStar: 2,
        rOf: (n: number) => bossRushDiffRA(e, n).R,
        silhouette: true,
      };
    });
  const sel = Math.min(cards.length - 1, Math.max(0, pick[tab]));
  const mode: SpecialMode = tab;

  // 왼쪽: 위아래로 끌어 넘기는 버튼 목록
  const list = el('div', 'bha-sdg__list');
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', L.tabs[tab]);
  list.dataset.sdgList = tab;
  enableDragScrollY(list);
  const items = cards.map((c, i) => {
    const b = el('button', `bha-sdg__item${c.open ? '' : ' is-locked'}`);
    b.type = 'button';
    b.setAttribute('role', 'option');
    b.dataset.key = c.key;
    const best = st.best[c.key] ?? 0;
    const name = el('span', 'bha-sdg__itemname');
    name.append(el('b', '', c.name), el('small', 'bha-faint', c.open ? c.sub : listLockText(c.lockText)));
    // 오른쪽 작은 칸 = 이긴 최고 ★ (C.564: 던전마다 세던 남은 횟수 → 입장권으로 대체)
    b.append(icon(c.open ? c.icon : 'i-lock'), name, el('span', `bha-sdg__count bha-num${best <= 0 ? ' is-empty' : ''}`, best > 0 ? specialLevelText(mode, best) : '—'));
    b.onclick = () => show(i);
    list.append(b);
    return b;
  });

  // 오른쪽: 큰 그림 칸 + 이름·★·남은 횟수·보상·[입장]
  const stage = el('div', 'bha-sdg__stage');
  stage.dataset.sdgStage = tab;

  function show(i: number): void {
    pick[tab] = i;
    const c = cards[i]!;
    items.forEach((b, j) => {
      b.classList.toggle('is-selected', j === i);
      b.setAttribute('aria-selected', String(j === i));
    });
    const cStars = c.stars;
    const picked = pick.star[c.key];
    const locked = c.locked ?? [];
    const star = picked !== undefined && cStars.includes(picked) && !locked.includes(picked) ? picked : c.defaultStar;
    const art = el('div', 'bha-sdg__art');
    art.dataset.art = c.art ?? '';
    const bg = sceneBg(c.art, ART_BASE);
    if (bg) art.append(sceneBgEl(bg, false));
    if (c.silhouette) {
      const foe = el('div', 'bha-sdg__foe');
      foe.append(foeEl('foe-b', null));
      art.append(foe);
    }
    const cap = el('div', 'bha-sdg__cap');
    cap.append(el('span', 'bha-label', c.sub), el('b', 'bha-sdg__title', c.name));
    art.append(cap);
    if (!c.open) {
      const lock = el('div', 'bha-sdg__lock');
      lock.append(icon('i-lock'), el('span', '', listLockText(c.lockText)));
      art.append(lock);
    }
    const info = el('div', 'bha-sdg__info');
    // 같은 자리 교체 (코딩 F): 요일던전 = 단계 1~8(열린 데까지), 보스전·토벌전 = 쉬움·노멀·어려움 3칸
    const starSeg = seg(cStars.map((n) => ({ id: String(n), label: tab === 'daily' ? String(n) : specialLevelText(mode, n) })), String(star), (id) => { pick.star[c.key] = Number(id); show(i); }, { small: true });
    starSeg.classList.add('bha-sdg__stars');
    starSeg.dataset.levels = tab;
    // 잠긴 난이도 = 흐림 + 누르면 알림 한 줄 (설명 글 없음 — 마스터AW 상시 지시)
    for (const b of starSeg.querySelectorAll<HTMLButtonElement>('.bha-seg__item')) {
      if (!locked.includes(Number(b.dataset.id))) continue;
      b.classList.add('is-locked');
      b.setAttribute('aria-disabled', 'true');
      b.onclick = () => showToast({ eyebrow: c.name, title: '노멀을 이기면 열립니다' }, 0, 1800);
    }
    const be = tab === 'boss' ? bossRushEntries()[i] : undefined;
    const re = tab === 'raid' ? raidEntries()[i] : undefined;
    const br = be ? bossRushReward(be, star) : re ? raidReward(re, star) : null;
    const rewardText = tab === 'daily' ? dailyRewardText(faction, DAILY_DUNGEONS[i]!, star) : `${HOGYOKU_TRACK_IDS.map((t) => `${HOGYOKU_MATERIAL_NAMES[t]} ${br!.each}`).join(' · ')} · 골드 ${numText(br!.gold)} · ${faction.refineStoneName} ${br!.refine}${tab === 'raid' ? ' · 장비 1개(등급 무작위)' : ''}`;
    const reward = el('p', 'bha-sdg__reward');
    reward.append(icon('i-rare'), `승리 보상 · ${rewardText}`);
    const count = el('p', 'bha-sdg__left bha-faint');
    // 요일던전은 채움 줄 없음 (C.667, 사용자 2026-12-06 "요일던전은 추천대로해" — 마스터 추천 '매일 05:00 에 2장까지 채움' 줄 삭제, 채움 규칙은 그대로)
    count.append(icon('i-timer'), `${L.tickets[tk]} ${tickets}장${isDailyTicket(tk) ? '' : ` · ${resetInText(nowMs)} 뒤 채움`}`); // 짧게 (C.716 — 설명 글 금지)
    const go = button({ label: !c.open ? '잠김' : tickets > 0 ? '입장' : '입장권 없음', icon: 'i-play', variant: 'primary', size: 'lg', disabled: !c.open || tickets <= 0, onClick: () => c.enter(star, false) });
    go.dataset.go = tab;
    // 연습 (C.564, GDD 6-16 v6.248): 입장권 없이 같은 적·같은 ★ — 보상·도감·열림 진행·기록 없음. 잠긴 던전은 연습도 잠김
    const practice = button({ label: '연습', icon: 'i-practice', variant: 'ghost', size: 'lg', disabled: !c.open, onClick: () => c.enter(star, true) });
    practice.dataset.practice = tab;
    practice.title = '입장권을 쓰지 않습니다 · 보상·기록 없음';
    const row = el('div', 'bha-sdg__go');
    row.append(starSeg, practice, go);
    const power = el('p', 'bha-sdg__left bha-faint');
    power.dataset.power = tab;
    power.append(icon('i-attack'), `${specialLevelText(mode, star)} · ${powerText(c.rOf(star))}`);
    info.append(power, recPowerLine(myPower, c.rOf(star)), reward, count, row); // 권장 전투력 (GDD 6-16 v6.495, C.764) // 규칙 설명 줄 삭제 (C.716 — 설명 글 금지 상시 지시)
    stage.replaceChildren(art, info);
  }
  show(sel);

  const head = specialHead(faction, tab, h);
  const { app } = lcdPage(root, { cls: 'bha-tower bha-sdg', cols: '1fr 2.2fr' }, head, [list], [stage]);
  app.dataset.screen = `special-${tab}`;
  // 고른 버튼이 목록 안에 보이게 (스크롤 칸만)
  requestAnimationFrame(() => {
    const b = items[sel];
    if (b && list.scrollHeight > list.clientHeight) list.scrollTop = Math.max(0, b.offsetTop - list.clientHeight / 2);
  });
}

/** 특수던전 첫 화면 카드 (C.805, 사용자 2026-12-10 "특수던전도 수련장처럼 종류들 블록형태로 띄워."): 탑·요일던전·보스전·토벌전 = 수련장 카드 모양(bha-thall).
 *  카드 = 그 종류 첫 장소 장면(종족 설정 그림 키) + 아이콘 + 이름 + 작은 상태 한 줄(탑 = 최고 층 · 나머지 = 입장권 n장). 누르면 그 종류의 기존 목록 화면(입장 흐름·입장권·권장 전투력 그대로) */
export interface SpecialHubCard { tab: SpecialTab; name: string; sub: string; icon: string; art: string | undefined }
const HUB_ICONS: Record<SpecialTab, string> = { tower: 'i-flag-win', ...TICKET_ICONS };
export function specialHubCards(faction: FactionConfig, save: SaveData, nowMs: number = Date.now()): SpecialHubCard[] {
  const L = specialDungeonLabels(faction);
  const firstBoss = bossRushEntries()[0];
  const firstRaid = raidEntries()[0];
  const art: Record<SpecialTab, string | undefined> = {
    tower: faction.arenaBg,
    daily: L.daily[DAILY_DUNGEONS[0]!]?.art ?? faction.arenaBg,
    boss: (firstBoss ? L.bossArt[firstBoss.id] : undefined) ?? faction.arenaBg,
    raid: (firstRaid ? L.raids[firstRaid.id]?.art : undefined) ?? faction.arenaBg,
  };
  return (['tower', 'daily', 'boss', 'raid'] as const).map((tab) => {
    let sub: string;
    if (tab === 'tower') sub = save.tower.best > 0 ? `최고 ${towerFloorText(faction, save.tower.best)}` : '—';
    else {
      const tk = ticketOf(tab);
      sub = `입장권 ${ticketsLeft(save.tower.tickets, tk, nowMs)}장`; // 산 입장권까지 합친 수라 '/채움' 은 뺐다 ('5/2' 처럼 보임)
    }
    return { tab, name: L.tabs[tab], sub, icon: HUB_ICONS[tab], art: art[tab] };
  });
}

export function specialHubView(root: HTMLElement, faction: FactionConfig, save: SaveData, h: { onPick: (tab: SpecialTab) => void; onHelp: () => void }, nowMs: number = Date.now()): void {
  const L = specialDungeonLabels(faction);
  const row = el('div', 'bha-thall__cards');
  row.setAttribute('role', 'list');
  row.setAttribute('aria-label', L.name);
  row.dataset.sdgHub = '';
  for (const c of specialHubCards(faction, save, nowMs)) {
    const b = el('button', 'bha-thall__card');
    b.type = 'button';
    b.setAttribute('role', 'listitem');
    b.dataset.hub = c.tab;
    const art = el('span', 'bha-thall__art');
    art.dataset.art = c.art ?? '';
    const bg = sceneBg(c.art, ART_BASE);
    if (bg) art.append(sceneBgEl(bg, false));
    const mark = icon(c.icon);
    mark.classList.add('bha-thall__icon');
    art.append(mark);
    b.append(art, el('b', 'bha-thall__name', c.name), el('small', 'bha-thall__sub bha-faint', c.sub));
    b.setAttribute('aria-label', `${c.name}. ${c.sub}`);
    b.onclick = () => h.onPick(c.tab);
    row.append(b);
  }
  const head = el('header', 'bha-exp__head bha-depart-head bha-sdg__head');
  const help = button({ label: '도움말', icon: 'i-help', iconOnly: true, variant: 'ghost', size: 'small', onClick: h.onHelp });
  head.append(el('h2', 'bha-plan__title', L.name), selectLast(help));
  const app = mountApp(root, { cls: 'bha-lcdpage bha-tower bha-thall bha-sdg-hub' }, head, row);
  app.dataset.screen = 'special-hub';
}

/** 테스트·캡처용: 화면 선택 초기화 */
export function resetSpecialPick(): void {
  pick.daily = 0;
  pick.boss = 0;
  pick.raid = 0;
  pick.star = {};
}

export interface SpecialRunView {
  mode: SpecialMode;
  /** 연습 (C.564): 보상 없음 */
  practice?: boolean;
  /** 전투에 진 것이 아니라 도중에 끝난 까닭 (토벌전): 나옴 · 배고파 쓰러짐 */
  left?: 'quit' | 'exhausted';
  target: string;
  name: string;
  star: number;
  total: number;
  battles: CombatState[];
}

/** 받은 보상 한 줄 */
export function specialRewardText(res: SpecialOutcome, faction: FactionConfig): string {
  const parts = Object.entries(res.materials).filter(([, n]) => (n ?? 0) > 0).map(([t, n]) => `${HOGYOKU_MATERIAL_NAMES[t as HogyokuTrackId]} +${n}`);
  for (const g of res.gear) parts.push(`${(g.legend ? getGearLegend(g.legend)?.name : undefined) ?? `${GEAR_GRADE_NAMES[g.grade as GearGrade]} ${gearKindName(g.kind as GearKind, faction)}`}${g.sold > 0 ? `(가방이 가득 — 골드 +${g.sold})` : ''}`);
  for (const [id, n] of Object.entries(res.items)) parts.push(`${getMaterial(id)?.name ?? (isEvItem(id) ? evItemName(id, faction) : id)} +${n}`);
  if (res.refine > 0) parts.push(`${faction.refineStoneName} +${res.refine}`);
  if (res.gold > 0) parts.push(`골드 +${numText(res.gold)}`);
  return parts.join(' · ') || '없음';
}

/** 주간던전·보스전 결과: 판마다 결과·받은 보상·이번 주 남은 횟수 → [특수던전] */
export function specialResultView(root: HTMLElement, faction: FactionConfig, save: SaveData, run: SpecialRunView, res: SpecialOutcome, h: { onBack: () => void }, nowMs: number = Date.now()): void {
  const L = specialDungeonLabels(faction);
  const won = res.won;
  const last = run.battles[run.battles.length - 1];
  const head = el('header', `bha-result bha-result--${won ? 'win' : 'lose'}`);
  const mark = el('span', 'bha-result__mark');
  mark.append(icon(won ? 'i-flag-win' : 'i-broken'));
  const reason = run.practice ? `연습 — 보상 없음. ${won ? '다 이겼습니다' : '졌습니다'} · 잃은 것도 없습니다(입장권·체력·기록 그대로).` // C.567
    : won ? (run.total > 1 ? `${run.total}판을 모두 이겼습니다.` : `${run.name}을(를) 쓰러뜨렸습니다.`)
    : run.left === 'exhausted' ? '배가 고파 쓰러졌습니다. 입장권은 돌려받지 못합니다.'
    : run.left === 'quit' || (run.battles.length < run.total && last?.status === 'won') ? '도중에 나왔습니다. 입장권은 돌려받지 못합니다.'
    : last?.lossReason === 'timeout' ? '시간 제한을 넘겼습니다. 입장권은 돌려받지 못합니다.' : last?.lossReason === 'executed' ? '처형을 막지 못했습니다. 입장권은 돌려받지 못합니다.' : '체력이 다했습니다. 입장권은 돌려받지 못합니다.';
  head.append(
    mark,
    el('span', 'bha-label', `${L.name} · ${L.tabs[run.mode]}${run.practice ? ' 연습' : ''} · ${run.name} · ${specialLevelText(run.mode, run.star)}`),
    el('h1', 'bha-result__title', won ? '클리어' : battleLabels(faction).defeatState),
    el('p', 'bha-result__reason', reason),
  );
  const rows: IconInfoRow[] = run.battles.map((b, i) => ({
    label: run.total > 1 ? `${i + 1}판` : '전투', icon: b.status === 'won' ? 'i-check' : 'i-broken', mod: b.status === 'won' ? 'good' : undefined,
    value: `${b.status === 'won' ? '승리' : '패배'} · ${elapsedSeconds(b).toFixed(1)}초 · 시작 체력 ${Math.round(b.params.playerStartHpFraction * 100)}%`,
  }));
  // 받은 보상 = 공용 획득 보상 바둑판 (GDD 6-12 v6.350 — 옛 '보상' 글 한 줄 대체). 연습·패배는 한 줄 그대로
  const gotRewards = won && !run.practice;
  if (!gotRewards) rows.push({ label: '보상', icon: 'i-rare', value: run.practice ? '연습 — 보상 없음' : '없음 (다 이겨야 받습니다)' });
  const tk = ticketOf(run.mode);
  rows.push({ label: '입장권', icon: 'i-timer', value: `${L.tickets[tk]} ${ticketsLeft(save.tower.tickets, tk, nowMs)}장` });
  const dock = el('div', 'bha-dock');
  dock.append(asBack(button({ label: L.name, icon: 'i-return', size: 'lg', variant: 'primary', onClick: h.onBack })));
  const body: HTMLElement[] = [];
  if (gotRewards) body.push(panel({ title: '획득 보상' }, rewardGrid(rewardItemsOf(faction, save, specialRewardSpecs(res)), { empty: '없음' })));
  body.push(panel({}, iconInfo(rows)));
  const app = splitApp(root, { cls: 'bha-resultpage', sticky: true }, null, [head, dock], body);
  app.dataset.screen = 'special-result';
  if (won) playCosmeticFx('win', app);
}
