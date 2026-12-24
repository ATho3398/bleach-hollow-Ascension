// 자동 진행 설정 창 (GDD 6-17 자동): 모험 창 [자동 진행]을 누르면 뜬다 — '자동 블록' · 흡수할 속성·블록 종류·능력치 칩 · 아래 고정 [진행](저장 + 자동 출발).
// + 자동 진행 중 창(걷기·전투 공용). 저장은 트랙 칸 autoAbsorb·autoBlocks. 종족 무관 — 표시 이름은 종족 설정(elementName·families·statName).
import { elementName, statName } from '../data/elements';
import type { StatId } from '../data/schema';
import { AUTO_ABSORB_ELEMENTS, AUTO_ABSORB_FAMILIES, AUTO_ABSORB_STATS, sanitizeAutoAbsorbOptions } from '../engine/absorb/auto';
import type { FactionConfig } from '../engine/faction';
import type { SaveData } from '../game';
import { button, el } from './bha/dom';
import { elementDot } from './bha/element';
import { iconArt, itemDialog } from './bha/itemUi';

/** 칩 한 묶음 (켜고 끄기 — role checkbox). 이름 줄 오른쪽 [모두 선택] [모두 해제] 작은 버튼 (C.732) */
function chipGroup(label: string, ids: readonly string[], on: Set<string>, text: (id: string) => (Node | string)[]): HTMLElement {
  const wrap = el('div', 'bha-autoabs__group');
  const paints: (() => void)[] = [];
  // 사용자 2026-12-08 "자동 전투 흡수 설정할 때 모두 선택, 모두 선택 해제 기능 만들고"
  const bar = el('div', 'bha-row bha-autoabs__head');
  const setAll = (v: boolean): void => {
    for (const id of ids) if (v) on.add(id); else on.delete(id);
    for (const p of paints) p();
  };
  const all = button({ label: '모두 선택', size: 'small', onClick: () => setAll(true) });
  all.dataset.autoAbsorbAll = label;
  const none = button({ label: '모두 해제', size: 'small', onClick: () => setAll(false) });
  none.dataset.autoAbsorbNone = label;
  bar.append(el('h4', 'bha-label', label), el('span', 'bha-grow'), all, none);
  wrap.append(bar);
  const row = el('div', 'bha-row bha-skinpick__chips');
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', label);
  for (const id of ids) {
    const b = el('button', 'bha-chip bha-skinpick__chip') as HTMLButtonElement;
    b.type = 'button';
    b.setAttribute('role', 'checkbox');
    b.dataset.autoAbsorb = id;
    b.append(...text(id));
    const paint = (): void => {
      b.classList.toggle('is-on', on.has(id));
      b.setAttribute('aria-checked', String(on.has(id)));
    };
    b.onclick = () => {
      if (on.has(id)) on.delete(id);
      else on.add(id);
      paint();
    };
    paint();
    paints.push(paint);
    row.append(b);
  }
  wrap.append(row);
  return wrap;
}

/** 켬/끔 한 줄 (설정 화면 켬/끔 줄과 같은 bha-setswitch 모양 — 설명 글 없음) */
function switchLine(label: string, on: boolean, changed: (on: boolean) => void): HTMLButtonElement {
  const b = el('button', 'bha-setswitch bha-setrow') as HTMLButtonElement;
  b.type = 'button';
  b.setAttribute('role', 'switch');
  const text = el('span', 'bha-setrow__text');
  text.append(el('span', 'bha-setswitch__label', label));
  const track = el('span', 'bha-setswitch__track');
  track.append(el('i', 'bha-setswitch__knob'));
  b.append(text, track);
  const paint = (): void => {
    b.classList.toggle('is-checked', on);
    b.setAttribute('aria-checked', String(on));
  };
  b.onclick = () => {
    on = !on;
    paint();
    changed(on);
  };
  paint();
  return b;
}

/**
 * 자동 진행 설정 창 (GDD 6-17 자동, C.703 — 사용자 2026-12-08 "자동진행 누르면 자동진행에 대한 설정창 띄우고. 설정창에 진행 버튼 하단에 메인고정으로"):
 * '자동 블록' 켬/끔 한 줄(C.731, 기본 켬) + 흡수할 속성·블록 종류·능력치 칩 + 아래 고정 [진행]. 설명 글 없음. [진행] = 옵션 저장(트랙 칸 autoBlocks·autoAbsorb) 뒤 go() — 갈림길·전투 블록·흡수 자동으로 출발
 */
export function openAutoRunSettings(faction: FactionConfig, save: Pick<SaveData, 'autoAbsorb' | 'autoBlocks'>, onSaved: () => void, go: () => void): () => void {
  const cur = sanitizeAutoAbsorbOptions(save.autoAbsorb);
  let blocks = save.autoBlocks !== false;
  const blockLine = switchLine('자동 블록', blocks, (on) => { blocks = on; });
  blockLine.dataset.autoBlocks = '';
  const els = new Set<string>(cur.elements);
  const fams = new Set<string>(cur.families);
  const sts = new Set<string>(cur.stats);
  const elGroup = chipGroup('흡수할 속성', AUTO_ABSORB_ELEMENTS, els, (id) => [elementDot(id, faction.id), elementName(id, faction.id)]);
  const kinds = faction.families.filter((f) => AUTO_ABSORB_FAMILIES.includes(f.id));
  const famGroup = chipGroup('흡수할 블록 종류', kinds.map((f) => f.id), fams, (id) => [kinds.find((f) => f.id === id)!.abbr]);
  const stGroup = chipGroup('흡수할 능력치', AUTO_ABSORB_STATS, sts, (id) => [statName(id as StatId, faction.id)]);
  let close: () => void = () => {};
  close = itemDialog({
    heading: '모험', id: 'auto-run', name: '자동 진행', art: iconArt('i-loop'),
    desc: '',
    content: [blockLine, elGroup, famGroup, stGroup], cls: 'bha-autorun',
    actions: [
      {
        key: 'go', label: () => '진행', variant: 'primary',
        onClick: () => {
          save.autoBlocks = blocks;
          save.autoAbsorb = sanitizeAutoAbsorbOptions({ elements: [...els], families: [...fams], stats: [...sts] });
          close();
          onSaved();
          go();
        },
      },
    ],
  });
  return close;
}

/** 자동 진행 중 창 조종 (걷기·전투 공용) */
export interface AutoRunVeilOpts {
  /** 지금 자동 블록 켜짐 */
  blocks: () => boolean;
  /** 자동 블록 켜기/끄기 — 즉시 반영(원정 칸·트랙 설정) */
  onBlocks: (on: boolean) => void;
  /** [중지] = 자동 진행 끄기(그 자리부터 손으로) */
  onStop: () => void;
}

/**
 * 자동 진행 중 창 (GDD 6-17 자동, C.864 — 사용자 2026-12-14 "자동 진행 중에 자동 블록 켜고 끌 수 있게 하고, 자동 진행중에, 화면 더 어둡게 깔아. 그 걸을때랑 전투때 자동 진행중 창을 바꾸지 말고,
 * 그냥 걸을 때 보여주는 자동 진행중 그거 그대로 띄워놓으면 될듯"): 화면 전체 어두운 덮개 + 가운데 같은 창('자동 진행 중' · '자동 블록' 켬/끔 · [중지]).
 * 걷기·전투가 이 부품 하나를 같이 쓴다 — 창 자리·폭은 상태와 무관하게 고정(켬/끔은 스위치 손잡이만 움직인다). 덮개 자체는 누름을 막지 않는다(전투 잠금은 battleView 가 따로)
 */
export function autoRunVeil(o: AutoRunVeilOpts): { root: HTMLElement; stopBtn: HTMLButtonElement; blockBtn: HTMLButtonElement; sync: () => void } {
  const root = el('div', 'bha-autoveil');
  const panel = el('div', 'bha-autoveil__panel');
  const blockBtn = switchLine('자동 블록', o.blocks(), (on) => o.onBlocks(on));
  blockBtn.dataset.autoBlocks = 'live';
  const stopBtn = button({ label: '중지', icon: 'i-pause', size: 'small', onClick: () => o.onStop() });
  stopBtn.dataset.autoStop = '';
  panel.append(el('b', 'bha-autoveil__label', '자동 진행 중'), blockBtn, stopBtn);
  root.append(panel);
  const sync = (): void => {
    const on = o.blocks();
    blockBtn.classList.toggle('is-checked', on);
    blockBtn.setAttribute('aria-checked', String(on));
  };
  return { root, stopBtn, blockBtn, sync };
}
