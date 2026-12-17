// 모험 출발 줄 (GDD 6-2 v6.554, C.839): [타일 배치 n/5] · [자동 진행] · [출발] (+ 앞 칸 [닫기]) — 같은 폭 칸으로 나눈 한 줄.
// 스토리 모험 = 챕터 맵 스테이지 창 맨 아래(옛 [출발 준비] 화면 없음), 무한 모험 = 모험 준비 화면 오른쪽 아래. 두 곳이 이 부품 하나를 쓴다.
// 칸이 버튼 자리·폭을 정해 글자·'n/5'·잠김 표시가 바뀌어도 1px 도 안 움직인다 (C.822). 종족 분기 없음.
import { BALANCE } from '../../config/balance';
import { confirmDialog } from '../confirmDialog';
import { openTilePick } from '../tilePickView';
import { button, el } from './dom';

export interface DepartRowOpts {
  factionId: string;
  /** 가진 타일 (장수만큼 반복된 id 목록) */
  deck: readonly string[];
  /** 가져갈 타일 — 이 배열을 그 자리에서 바꾼다(창을 닫았다 열어도 같은 배열이면 유지) */
  picked: string[];
  /** [타일 배치] 버튼을 둔다 (미로 모험 · 첫 진화 뒤) */
  tiles: boolean;
  /** [자동 진행]: 누르면 설정 창 → 창의 [진행]이 go() */
  onAutoStart?: (go: () => void) => void;
  /** [자동 진행] 잠김 짧은 표시 (예 '환생 1회') — 자물쇠 + 배지, 눌러도 안 열림 (C.732) */
  autoLocked?: string;
  /** 출발 체력 0~1 — 문턱 아래면 [출발] 때 확인 창 (GDD 193장 2) */
  hpFraction?: number;
  hpNoWarn?: boolean;
  /** 맨 앞 칸 (스테이지 창 [닫기]) — 같은 폭 칸 하나를 차지한다 */
  lead?: HTMLButtonElement;
  onGo: (auto: boolean) => void;
}

/** 출발 체력 경고 문턱 (GDD 193장 2): 이 비율 아래로 [출발]을 누르면 확인 창 */
export function lowDepartHp(hpFraction: number | undefined): boolean {
  return hpFraction !== undefined && hpFraction < BALANCE.provisional.nest.care.departWarnHp;
}

export interface DepartRow {
  row: HTMLElement;
  start: HTMLButtonElement;
}

export function departRow(o: DepartRowOpts): DepartRow {
  const tryGo = (auto: boolean) => {
    if (o.hpNoWarn || !lowDepartHp(o.hpFraction)) return o.onGo(auto);
    // 기본 선택 = 그만
    confirmDialog({
      title: '체력이 낮습니다',
      body: `체력이 ${Math.round((o.hpFraction ?? 1) * 100)}%입니다. 지면 이번에 얻은 것을 잃습니다. 그래도 나갑니다.`,
      yes: '출발', no: '그만', danger: true, onYes: () => o.onGo(auto),
    });
  };
  const btns: HTMLButtonElement[] = o.lead ? [o.lead] : [];
  if (o.tiles) {
    // [타일 배치] (C.790): 버튼 안 오른쪽 작은 숫자 배지 'n/5'(고정 폭) — 누르면 가져갈 타일 고르기 창, 닫으면 이 자리로
    const max = BALANCE.provisional.maze.picksMax;
    const sub = el('span', 'bha-badge bha-num bha-plan__tilecount');
    const b = button({ label: '타일 배치', icon: 'i-deck', size: 'lg', onClick: () => openTilePick({ factionId: o.factionId, deck: o.deck, picked: o.picked, max, onConfirm: (ids) => { o.picked.splice(0, o.picked.length, ...ids); paint(); } }) });
    const paint = () => { sub.textContent = `${o.picked.length}/${max}`; b.dataset.tilePicked = String(o.picked.length); };
    b.dataset.tileBtn = '';
    b.append(sub);
    paint();
    btns.push(b);
  }
  const onAuto = o.onAutoStart;
  if (onAuto) {
    const lock = o.autoLocked;
    const a = button({ label: '자동 진행', icon: lock ? 'i-lock' : 'i-loop', size: 'lg', onClick: () => { if (!lock) onAuto(() => tryGo(true)); } });
    a.dataset.autoStart = lock ? 'locked' : '';
    if (lock) {
      a.classList.add('is-locked', 'is-disabled');
      a.setAttribute('aria-disabled', 'true');
      a.append(el('span', 'bha-badge bha-plan__autolock', lock)); // 버튼 안 오른쪽 작은 배지 — 한 줄 (C.822)
    }
    btns.push(a);
  }
  const start = button({ label: '출발', icon: 'i-play', variant: 'primary', size: 'lg', block: true, onClick: () => tryGo(false) });
  start.dataset.sc = 'go';
  btns.push(start);
  const row = el('div', 'bha-plan__go bha-sdg__go');
  row.dataset.departRow = '';
  row.style.setProperty('--go-n', String(btns.length));
  row.append(...btns);
  return { row, start };
}
