// 시작 화면 (GDD 18-1·19-3·103장 1): 타이틀 + [이어하기][불러오기][새로 시작][설정]. 이어하기는 슬롯 선택 없이 가장 최근 슬롯을 바로 열고, 새로 시작·불러오기는 슬롯 선택 화면(slotView)을 연다.
// 종족 고르기(GDD 19-4)는 새로 시작 다음 화면(speciesView): 종족 수만큼 화면을 등분해 아이콘(이모티콘)과 이름만 크게. 칸마다 data-bha-theme 로 그 종족 테마를 입힌다.
import { emblemOf, type FactionConfig } from '../engine/faction';
import { formatPlayedAt, lastPlayedSlot, type SlotSummary } from '../saveSlots';
import { PATCH_LABEL } from '../version';
import { onAutoRestart } from '../pwa';
import { button, el, mountApp, notice } from './bha/dom';
import { logoMark } from './bha/logo';

export interface StartHandlers {
  onNew: () => void;
  onContinue: () => void;
  onImport: () => void;
  /** [설정] (GDD 103장 1, C.178): 시작 화면에서 연 설정은 공통 설정만 */
  onSettings?: () => void;
  /** 열 수 없는 형식 슬롯의 [옛 세이브 내보내기] (GDD 61장) */
  onExportOld?: (slot: number) => void;
}

/** 열 수 없는 형식(이전·더 새로운 버전) 세이브 알림 문구 (GDD 61장) */
export const INCOMPATIBLE_TEXT = {
  old: '이전 버전 세이브라 이어서 할 수 없습니다. 새로 시작합니다.',
  newer: '더 새로운 버전 세이브라 이어서 할 수 없습니다. 새로 시작합니다.',
} as const;

/** 슬롯 제목 (GDD 129장 1): 등급 이름만(단계 숫자·종족·원정 횟수 없음 — 종족은 왼쪽 로고). 번호 쟁탈전·진급 시험 칭호가 있으면 칭호, 환생했으면 옆에 '+환생 n회' */
export function slotTitle(sum: Extract<SlotSummary, { state: 'ok' }>, f: FactionConfig | undefined): string {
  if (sum.ownTitle) return sum.ownTitle; // 초월자 = 단계·등급 대신 '초월자 이름' (사용자 2026-11-15, GDD 12-4)
  const grade = (sum.rank ? f?.rankNames[sum.rank - 1] : undefined) ?? f?.tierNames[sum.tierIndex] ?? `${sum.tierIndex + 1}단계`;
  const n = sum.rebirths ?? 0;
  return n > 0 ? `${grade} +${f?.rebirth.name ?? '환생'} ${n}회` : grade;
}

/** 슬롯 한 줄의 글: 제목 / "비어 있음" / "손상됨" 과 마지막 플레이 시각.
 *  제목 (GDD 16-1 v6.348, C.627): 지은 이름이 있으면 큰 글자 = 이름, form = 작게 '단계(칭호) 이름 · 종족'(방 이름표와 같은 꼴). 이름 없는 옛 세이브·초월자 = slotTitle 그대로 */
export function slotLine(sum: SlotSummary, factions: readonly FactionConfig[]): { main: string; sub: string; form?: string } {
  if (sum.state === 'empty') return { main: '비어 있음', sub: '' };
  if (sum.state === 'incompatible') return { main: sum.reason === 'old' ? '이전 버전 세이브' : '더 새로운 버전 세이브', sub: '이어서 할 수 없습니다 · 내보내거나 새로 시작' };
  if (sum.state === 'broken') return sum.recoverable ? { main: '손상된 세이브', sub: '열면 슬롯 백업으로 복구합니다' } : { main: '읽을 수 없는 세이브', sub: '손상되었거나 알 수 없는 형식' };
  const f = factions.find((x) => x.id === sum.factionId);
  const at = sum.playedAt !== null ? formatPlayedAt(sum.playedAt) : '시각 기록 없음';
  const sub = `마지막 플레이 ${at}${sum.inExpedition ? ' · 모험 중' : ''}`;
  if (sum.name && !sum.ownTitle) return { main: sum.name, form: `${slotTitle(sum, f)} · ${f?.name ?? sum.factionId}`, sub };
  return { main: slotTitle(sum, f), sub };
}

/** 슬롯 목록 (표시용 한 칸). 행을 눌러 고르게 하려면 onPick 을 준다. disabled 가 true 인 슬롯은 누를 수 없다 */
export function slotRows(
  summaries: readonly SlotSummary[], factions: readonly FactionConfig[], onPick?: (s: SlotSummary) => void, highlight?: number | null,
  disabled?: (s: SlotSummary) => boolean,
): HTMLElement {
  const list = el('div', 'bha-slots');
  if (onPick) list.dataset.scList = '';
  for (const sum of summaries) {
    const t = slotLine(sum, factions);
    const row = el(onPick ? 'button' : 'div', `bha-slot${sum.state === 'ok' ? '' : ' is-empty'}${highlight === sum.slot ? ' is-last' : ''}`);
    if (row instanceof HTMLButtonElement) {
      row.type = 'button';
      row.disabled = !!disabled?.(sum);
    }
    row.dataset.slot = String(sum.slot);
    const body = el('span', 'bha-slot__body');
    const main = el('span', 'bha-slot__main', t.main);
    if (t.form) main.append(' ', el('small', 'bha-slot__form', t.form)); // 작게 단계 이름 · 종족 (C.627)
    body.append(main);
    body.append(el('span', 'bha-slot__sub', t.sub || '\u00a0')); // 빈 슬롯도 둘째 줄 자리 유지 — 슬롯을 지우면 칸이 줄어 아래 칸이 움직였다 (C.182 UI 검수)
    const fac = sum.state === 'ok' ? factions.find((x) => x.id === sum.factionId) : undefined;
    const mark = fac ? logoMark(fac, 'bha-logo--sm') : null;
    row.append(el('span', 'bha-slot__no', `슬롯 ${sum.slot}`), body);
    if (mark) {
      row.prepend(mark);
      row.classList.add('bha-slot--logo');
    }
    if (onPick) row.onclick = () => onPick(sum);
    list.append(row);
  }
  return list;
}

/** 열 수 없는 형식 슬롯 알림: 한 줄 문구 + 슬롯별 [옛 세이브 내보내기] + [새로 시작] (GDD 61장). 슬롯 원문은 새로 시작해 덮어쓸 때까지 지우지 않는다 */
function incompatibleNotice(stale: readonly Extract<SlotSummary, { state: 'incompatible' }>[], h: StartHandlers): HTMLElement {
  const box = el('div', 'bha-start__stale');
  box.dataset.sc = 'start.stale';
  const text = stale.some((x) => x.reason === 'old') ? INCOMPATIBLE_TEXT.old : INCOMPATIBLE_TEXT.newer;
  box.append(notice('warn', text));
  const row = el('div', 'bha-start__stale-actions');
  for (const x of stale) {
    if (h.onExportOld) row.append(button({ label: `슬롯 ${x.slot} 옛 세이브 내보내기`, icon: 'i-deck', size: 'small', variant: 'ghost', onClick: () => h.onExportOld?.(x.slot) }));
  }
  row.append(button({ label: '새로 시작', icon: 'i-play', size: 'small', onClick: h.onNew }));
  box.append(row);
  return box;
}

/** 시작 화면 (GDD 18-1): 타이틀 중앙 상단 + [이어하기][불러오기][새로 시작] 세로 3개(241-A 1). 슬롯 고르기는 이어하기·새로 시작을 누르면 뜬다 */
export function brokenSaveText(slots: readonly number[], recoverable: boolean): string {
  return `슬롯 ${slots.join('·')} 세이브가 손상되었습니다.${recoverable ? ' [불러오기]에서 열면 백업으로 복구합니다.' : ' [불러오기]에서 확인하세요.'}`;
}

export function startView(root: HTMLElement, summaries: readonly SlotSummary[], h: StartHandlers, note = ''): void {
  const hero = el('header', 'bha-start__hero');
  const title = el('h1', 'bha-start__title');
  title.append(el('span', '', '블리치'), el('span', '', '할로우 어센션'));
  hero.append(el('span', 'bha-start__eyebrow', 'BLEACH HOLLOW ASCENSION'), title);

  const last = lastPlayedSlot(summaries);
  const menu = el('div', 'bha-start__menu');
  menu.dataset.scList = '';
  // C.170 (GDD 100장 #1): 세이브가 없으면 [이어하기]를 숨기고 [새로 시작]이 첫 줄 (비활성 밝은 버튼이 가장 눈에 띄던 문제)
  // 버튼은 모두 같은 어두운 모양, 고른 버튼은 초점 테두리 하나로만 (GDD 159장 16: 밝게 채운 버튼과 초점이 따로 보였다)
  if (last !== null) menu.append(button({ label: '이어하기', icon: 'i-loop', onClick: h.onContinue }));
  // GDD 241-A 1: 이어하기 · 불러오기 · 새로 시작 순
  menu.append(button({ label: '불러오기', icon: 'i-deck', onClick: h.onImport }));
  const fresh = button({ label: '새로 시작', icon: 'i-play', onClick: h.onNew });
  // 저장이 하나도 없으면 첫 선택 = [새로 시작] (순서·모양은 그대로, C.1007)
  if (summaries.every((x) => x.state === 'empty')) fresh.dataset.devStart = '';
  menu.append(fresh);
  if (h.onSettings) {
    const set = button({ label: '설정', icon: 'i-settings', onClick: h.onSettings });
    set.dataset.sc = 'start.settings';
    menu.append(set);
  }
  const nodes: Node[] = [hero, menu];
  if (note) nodes.push(notice('warn', note));
  // 손상된 세이브 (이어하기가 말없이 사라지지 않게): 어디서 여는지 한 줄
  const broken = summaries.filter((x) => x.state === 'broken');
  if (!note && broken.length > 0) nodes.push(notice('warn', brokenSaveText(broken.map((x) => x.slot), broken.some((x) => x.state === 'broken' && x.recoverable))));
  const stale = summaries.filter((x): x is Extract<SlotSummary, { state: 'incompatible' }> => x.state === 'incompatible');
  const hasStale = stale.length > 0;
  if (hasStale) nodes.push(incompatibleNotice(stale, h));
  // 첫 화면엔 버전 이름만 (#2). 단계·밸런스·커밋까지 든 자세한 줄은 설정 > 정보
  const ver = el('p', 'bha-start__ver', `v ${PATCH_LABEL}`);
  nodes.push(ver);
  // 새 버전 (GDD 184장 3, C.283): 처음 화면이면 누르지 않아도 자동 다시 시작 — 직전에 한 줄 안내
  // C.316: 안내는 버전 줄 오른쪽에 같은 줄로 붙인다 — 아래 새 줄로 달면 폰(796 터치·글자 1.15)에서 판 아래 끝에 걸려 잘렸다. 줄 수가 그대로라 메뉴 자리도 안 움직인다
  onAutoRestart(() => {
    if (ver.isConnected && !ver.querySelector('.bha-start__update')) ver.append(el('span', 'bha-start__update', '새 버전으로 다시 시작합니다…'));
  });
  // 열 수 없는 세이브 알림이 있으면 낮은 화면(가로 390)에서도 버전 줄까지 들어가게 메뉴 3개를 한 줄로 (C.119)
  // C.316: 경고 줄(note)이 있을 때도 같은 한 줄 메뉴 — 세로 4개 + 경고 줄이면 폰에서 버전 줄까지 판 아래로 밀렸다
  mountApp(root, { cls: `bha-start bha-start--title${hasStale ? ' bha-start--stale' : ''}${note || broken.length > 0 ? ' bha-start--note' : ''}` }, ...nodes);
}

export interface SpeciesHandlers {
  /** 칸을 눌러 고른 뒤 확인창에서 [예]를 눌렀을 때 */
  onPick: (faction: FactionConfig) => void;
  onSettings: () => void;
  onHelp: () => void;
  /** 고른 종족 확인 (확인 한 번). 확인창을 띄우고 네 → onYes, 아니요 → onNo */
  confirm: (faction: FactionConfig, onYes: () => void, onNo: () => void) => void;
}

/** 종족 고르기 (GDD 19-4): 종족 수만큼 등분한 칸에 아이콘 + 이름 + 한 줄 소개(C.170). 설정·도움말은 카드 밖 머리 줄 오른쪽 작은 아이콘 버튼. (C.63: 방의 종족 바꾸기는 지웠다 — 새 슬롯에서만) */
export function speciesView(root: HTMLElement, factions: readonly FactionConfig[], h: SpeciesHandlers): void {
  const species = el('div', 'bha-species bha-species--split');
  species.setAttribute('role', 'radiogroup');
  species.dataset.scList = '';
  species.setAttribute('aria-label', '종족 선택');
  // 종족 수만큼 등분 (3번째 종족이 생기면 3등분). 종족 id 로 분기하지 않는다
  species.style.gridTemplateColumns = `repeat(${Math.max(1, factions.length)}, minmax(0, 1fr))`;
  const cards: HTMLButtonElement[] = [];
  for (const f of factions) {
    const card = el('button', 'bha-species__card');
    card.type = 'button';
    card.dataset.bhaTheme = f.theme;
    card.dataset.faction = f.id;
    card.setAttribute('role', 'radio');
    card.setAttribute('aria-checked', 'false');
    card.setAttribute('aria-label', f.name);
    const mark = logoMark(f, 'bha-logo--xl');
    card.append(mark ?? el('span', 'bha-species__emblem', emblemOf(f)), el('span', 'bha-species__name', f.name));
    // GDD 241-A 2: 종족 칸은 아이콘 + 이름만 (한 줄 소개 tagline 은 다시 뺐다)
    card.onclick = () => {
      for (const c of cards) {
        const on = c === card;
        c.classList.toggle('is-selected', on);
        c.setAttribute('aria-checked', String(on));
      }
      h.confirm(f, () => h.onPick(f), () => {
        card.classList.remove('is-selected');
        card.setAttribute('aria-checked', 'false');
      });
    };
    cards.push(card);
    species.append(card);
  }

  const corner = el('div', 'bha-start__corner');
  const settings = button({ label: '설정', icon: 'i-settings', iconOnly: true, size: 'small', variant: 'ghost', onClick: h.onSettings });
  settings.dataset.sc = 'corner.settings';
  const help = button({ label: '도움말', icon: 'i-help', iconOnly: true, size: 'small', variant: 'ghost', onClick: h.onHelp });
  help.dataset.sc = 'corner.help';
  corner.append(settings, help);
  mountApp(root, { cls: 'bha-start bha-start--species' }, species, corner);
}
