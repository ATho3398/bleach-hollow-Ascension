// 오른쪽 위 재화 칩 (GDD 14-4 v6.242 '오른쪽 위 재화 칩', C.561 — 사용자 2026-11-27 "수련장 외에도 오른쪽 위에 골드랑 영옥 갯수 항상(모험때 뺴고) 띄워놓고,
// 뭐 수련장 가면 그때만 수련권으로 바꾸는 식으로 해"): 모험(걷기·전투·바퀴 끝) 밖의 모든 화면 머리 줄 오른쪽 위에 골드·영옥 칩(상점 재화 칩과 같은 부품),
// 수련장 화면들에서는 그 자리를 수련권(지금 트랙 장수) 칩으로. 우라하라 남은 시간 칩(C.549)은 이 칸 안 재화 칩 왼쪽.
// 자리 (GDD 14-4 v6.319, C.612 — 사용자 2026-12-02 "그 어디 들어갈 떄마다, 오른쪽 위에 재화 위치 조금씩 바뀌는거 진짜 싫어. 이거 위치 무조건 고정시켜."):
// 모든 화면에서 LCD(기기 칸) 오른쪽 위 한 좌표·한 높이 상자(position: fixed — LCD 의 transform 이 기준 상자라 스크롤·머리 줄과 무관). 머리 줄 안으로 넣지 않고,
// 머리 줄이 있는 화면은 오른쪽 끝을 칩 상자 폭만큼 비운다(market.css). 칩 수가 달라도 오른쪽 끝 맞춤. 붙이기·갱신은 app.ts 가 한다.
// 특수던전 화면 전부(첫 화면·탑·요일던전·보스전·토벌전): 그 자리를 입장권 3종 장수(지금 트랙) 칩으로 — 누르면 이름 (사용자 2026-12-22 "특수던전은 오른쪽 위에 골드랑 영옥말고 각각 티켓 몇장 있는지 띄우고").
// 매일·매주 채움과 산 입장권은 한 주머니라 숫자 하나 = 지금 들어갈 수 있는 횟수.
import { numText } from '../../numText';
import { JADE_NAME, TRADE_CURRENCY_NAME } from '../../data/economy';
import type { SaveData } from '../../game';
import { TICKET_KINDS, ticketsLeft, type TicketKind } from '../../engine/specialDungeon';
import { el, icon } from './dom';
import { selectLast } from './lcdpage';

export type CornerKind = 'money' | 'tickets' | 'special';
type ChipKind = 'trade' | 'jade' | 'ticket' | 'special';

/** 입장권 종류 아이콘 = 특수던전 첫 화면 카드와 같은 아이콘 */
export const TICKET_ICONS: Record<TicketKind, string> = { daily: 'i-timer', boss: 'i-attack', raid: 'i-target' };

/** 수련장 화면들 = 수련권 칩 (GDD 8-9 v6.242): 카드 화면 · 본능 수련 목록 · 한 판 결과 */
export const TICKET_SCREENS: ReadonlySet<string> = new Set(['practice', 'training', 'training-result']);
/** 칩이 없는 화면: 처음·슬롯·연출·모험(걷기·전투·바퀴 끝·결산 = 'expedition' 한 덩어리)·미니게임 한 판·시험 */
const NO_CORNER: ReadonlySet<string> = new Set([
  'title', 'slot-new', 'slot-load', 'slot-import', 'intro', 'identity',
  'expedition', 'worldmap', 'adventure-hub', 'chapter-map', 'training-play', 'ascension-field', 'tutorial-demo', 'test', 'test-dodge', 'training-upgrade',
  'evolve-cutscene', 'fusion-scene', 'rebirth-scene',
]);

/** 화면 id → 오른쪽 위 칩 종류 (null = 없음). 전투(…-battle)와 그 결과(…-result)는 모험·전투 흐름이라 뺀다 — 수련 한 판 결과는 수련장 화면 */
export function cornerKindOf(screenId: string | undefined | null): CornerKind | null {
  if (!screenId || NO_CORNER.has(screenId)) return null;
  if (TICKET_SCREENS.has(screenId)) return 'tickets';
  if (screenId === 'tower') return 'special'; // 특수던전 화면들의 id 는 모두 'tower'
  if (screenId.endsWith('-battle') || screenId.endsWith('-result')) return null;
  return 'money';
}

/** 재화 칩 하나 (상점·가방 머리와 같은 부품: bha-chip + 아이콘 + 고정 폭 숫자) */
export function currencyChip(kind: Exclude<ChipKind, 'special'>, value: number): HTMLElement {
  const spec = { trade: ['bha-chip--gold', 'v2-coin', TRADE_CURRENCY_NAME], jade: ['bha-chip--jade', 'v2-gem', JADE_NAME], ticket: ['bha-chip--ticket', 'i-practice', '수련권'] }[kind];
  const c = el('span', `bha-chip ${spec[0]}`);
  c.setAttribute('aria-label', `${spec[2]} ${numText(value)}`);
  c.title = spec[2]!;
  c.dataset.currency = kind;
  c.append(icon(spec[1]!), el('b', 'bha-num', numText(value)));
  return c;
}

/** 칩 값 (순수): 골드·영옥 = 공유 재화, 수련권 = 지금 트랙 장수, 특수던전 입장권 = 지금 트랙 종류마다 장수(날·주가 바뀌었으면 채운 값) */
export function cornerValues(kind: CornerKind, save: Pick<SaveData, 'shared' | 'training'> & Partial<Pick<SaveData, 'tower'>>, nowMs: number = Date.now()): { kind: ChipKind; value: number; ticket?: TicketKind }[] {
  if (kind === 'tickets') return [{ kind: 'ticket', value: save.training.tickets }];
  if (kind === 'special') return TICKET_KINDS.map((t) => ({ kind: 'special', ticket: t, value: save.tower ? ticketsLeft(save.tower.tickets, t, nowMs) : 0 }));
  return [{ kind: 'trade', value: save.shared.tradeCoins }, { kind: 'jade', value: save.shared.jade }];
}

/** 입장권 칩의 이름과 누름 (이름 = 종족 설정 specialDungeon.tickets) */
export interface TicketChips { names: Record<TicketKind, string>; onTap: (kind: TicketKind) => void }

/** 특수던전 입장권 칩: 아이콘 + 장수, 누르면 이름 */
function ticketChip(kind: TicketKind, value: number, t: TicketChips): HTMLElement {
  const b = el('button', 'bha-chip bha-chip--ticket');
  b.type = 'button';
  b.title = t.names[kind];
  b.setAttribute('aria-label', `${t.names[kind]} ${value}장`);
  b.dataset.currency = `ticket-${kind}`;
  b.append(icon(TICKET_ICONS[kind]), el('b', 'bha-num', String(value)));
  b.onclick = () => t.onTap(kind);
  return selectLast(b);
}

/** 오른쪽 위 칸을 화면에 붙이거나 값을 고친다 (같은 값이면 그대로 — 1초 시계가 불러도 깜빡이지 않게). 칸 = .bha-corner (안에 우라하라 칩 → 재화 칩) */
export function placeCorner(app: HTMLElement, kind: CornerKind, save: Pick<SaveData, 'shared' | 'training'> & Partial<Pick<SaveData, 'tower'>>, tickets?: TicketChips): HTMLElement {
  // 늘 화면(app) 바로 아래 한 상자 — 옛 '머리 줄 끝' 자리는 없다 (C.612)
  let box = app.querySelector<HTMLElement>(':scope > .bha-corner, :scope > header > .bha-corner');
  if (box && box.parentElement !== app) (box.remove(), (box = null));
  if (!box) {
    box = el('div', 'bha-corner is-float');
    box.dataset.corner = '';
    app.append(box);
  }
  const vals = cornerValues(kind, save);
  const key = `${kind}:${vals.map((v) => v.value).join(',')}`;
  if (box.dataset.corner !== key) {
    box.dataset.corner = key;
    box.dataset.kind = kind;
    box.querySelectorAll(':scope > [data-currency]').forEach((n) => n.remove());
    box.append(...vals.flatMap((v) => (v.kind !== 'special' ? [currencyChip(v.kind, v.value)] : tickets ? [ticketChip(v.ticket!, v.value, tickets)] : [])));
  }
  fitCornerSpan(app, box);
  return box;
}

/** 잰 폭 기억: 칩 글(우라하라 시간·재화 숫자) → 머리 줄이 비울 폭(px). 같은 글이면 폭도 같다 */
const spanMemo = new Map<string, number>();
/** 테스트용: 기억을 비운다 */
export function resetCornerSpanMemoForTest(): void {
  spanMemo.clear();
}

/** 머리 줄이 비울 오른쪽 폭 = 칩 상자 실제 폭 + 오른쪽 여백 (C.648, 사용자 2026-12-05 "물음표가 옆에 골드랑 겹침" — 고정 176px 로는 6자리 골드·영옥 + 오른쪽 여백을 못 덮어
 *  타일 배치 머리 [?] 가 칩 밑에 들어갔다). 레이아웃 px(offsetWidth — 폰 90° 회전 transform 과 무관)로 재어 화면(app)에 --bha-corner-span, 못 재면(아직 안 붙음) 고정 폭 그대로.
 *  창 열 때 끊김 (C.881): 이 변수는 화면 맨 위(app)에 걸려 값이 바뀌면 화면의 모든 요소 스타일을 다시 계산한다. 예전엔 화면을 그린 직후 재서(강제 레이아웃) 쓰는 바람에
 *  창을 열 때마다 화면 전체 스타일 계산이 두 번 돌았다(상태 화면 약 50ms + 34ms, CPU 6배 느림). 같은 칩 글의 폭은 기억해 두고, 화면을 그리자마자(스타일 계산 전) 그 값을 먼저 써서
 *  한 번으로 줄인다. 다음 프레임에 실제 폭을 재서 다르면 고친다(글꼴이 늦게 온 첫 화면 등) */
function fitCornerSpan(app: HTMLElement, box: HTMLElement): void {
  const key = box.textContent ?? '';
  const write = (span: number): void => {
    if (app.style.getPropertyValue('--bha-corner-span') !== `${span}px`) app.style.setProperty('--bha-corner-span', `${span}px`);
  };
  const measure = (): void => {
    if (!box.isConnected || box.offsetWidth === 0) return;
    const span = Math.ceil(box.offsetWidth + (parseFloat(getComputedStyle(box).right) || 0));
    if ((box.textContent ?? '') === key) spanMemo.set(key, span);
    write(span);
  };
  const known = spanMemo.get(key);
  if (known !== undefined) write(known);
  else measure();
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(measure);
}
