// 자동 흡수 설정 창 (GDD 6-17 v6.294 ③, C.600 — 사용자 2026-12-01 "흡수는 자동에 흡수 옵션 만들어서, 선택한 속성, 스텟만 흡수할 수 있게 해."):
// 흡수할 속성(여러 개)·능력치(여러 개)를 칩으로 켜고 끈다. 저장은 트랙 칸 autoAbsorb. 여는 곳 = 모험 준비(출발 전) 화면 · 흡수 화면 [자동 흡수 설정].
// 종족 무관 — 속성·능력치 표시 이름은 종족 설정(elementName·statName), 행위 이름은 absorbActionName.
import { elementName, statName } from '../data/elements';
import type { StatId } from '../data/schema';
import { AUTO_ABSORB_ELEMENTS, AUTO_ABSORB_STATS, sanitizeAutoAbsorbOptions, type AutoAbsorbOptions } from '../engine/absorb/auto';
import { sanitizeAutoRunStopOptions } from '../engine/expedition/autoRun';
import type { FactionConfig } from '../engine/faction';
import type { SaveData } from '../game';
import { button, el, icon } from './bha/dom';
import { elementDot } from './bha/element';
import { iconArt, itemDialog } from './bha/itemUi';

/** 규칙 한 줄 (창 위쪽) */
export function autoAbsorbRuleText(faction: Pick<FactionConfig, 'absorbModeNames' | 'riskGaugeName'>): string {
  const n = faction.absorbModeNames;
  return `둘 다 맞으면 ${n.both} · 속성만 ${n.trait} · 능력치만 ${n.stat} · 아니면 ${n.none} (새 블록 먼저 · ${faction.riskGaugeName} 한계면 ${n.none})`;
}

/** 지금 옵션 한 줄 요약: "속성 6/8 · 능력치 7/7" */
export function autoAbsorbSummary(o: AutoAbsorbOptions): string {
  return `속성 ${o.elements.length}/${AUTO_ABSORB_ELEMENTS.length} · 능력치 ${o.stats.length}/${AUTO_ABSORB_STATS.length}`;
}

/** 칩 한 묶음 (켜고 끄기 — role checkbox). bulk = 이름 줄 오른쪽 [모두 선택] [모두 해제] 작은 버튼 (자동 진행 설정 창, C.732) */
function chipGroup(label: string, ids: readonly string[], on: Set<string>, text: (id: string) => (Node | string)[], changed: () => void, bulk = false): HTMLElement {
  const wrap = el('div', 'bha-autoabs__group');
  const paints: (() => void)[] = [];
  const head = el('h4', 'bha-label', label);
  if (bulk) {
    // 사용자 2026-12-08 "자동 전투 흡수 설정할 때 모두 선택, 모두 선택 해제 기능 만들고"
    const bar = el('div', 'bha-row bha-autoabs__head');
    const setAll = (v: boolean): void => {
      for (const id of ids) if (v) on.add(id); else on.delete(id);
      for (const p of paints) p();
      changed();
    };
    const all = button({ label: '모두 선택', size: 'small', onClick: () => setAll(true) });
    all.dataset.autoAbsorbAll = label;
    const none = button({ label: '모두 해제', size: 'small', onClick: () => setAll(false) });
    none.dataset.autoAbsorbNone = label;
    bar.append(head, el('span', 'bha-grow'), all, none);
    wrap.append(bar);
  } else wrap.append(head);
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
      changed();
    };
    paint();
    paints.push(paint);
    row.append(b);
  }
  wrap.append(row);
  return wrap;
}

/** 자동 흡수 설정 창: 속성 칩(종족 설정 이름 + 속성 점) · 능력치 칩 7종 · [전부 켜기] [확인]. 확인하면 save.autoAbsorb 에 저장하고 onSaved */
export function openAutoAbsorbSettings(faction: FactionConfig, save: Pick<SaveData, 'autoAbsorb'>, onSaved: () => void): () => void {
  const cur = sanitizeAutoAbsorbOptions(save.autoAbsorb);
  const els = new Set<string>(cur.elements);
  const sts = new Set<string>(cur.stats);
  const sum = el('p', 'bha-small bha-autoabs__sum');
  const paintSum = (): void => {
    sum.textContent = autoAbsorbSummary({ elements: [...els], stats: [...sts] as StatId[] });
  };
  const elGroup = chipGroup('흡수할 속성', AUTO_ABSORB_ELEMENTS, els, (id) => [elementDot(id, faction.id), elementName(id, faction.id)], paintSum);
  const stGroup = chipGroup('흡수할 능력치', AUTO_ABSORB_STATS, sts, (id) => [statName(id as StatId, faction.id)], paintSum);
  paintSum();
  let close: () => void = () => {};
  close = itemDialog({
    heading: '자동 모드', id: 'auto-absorb', name: `자동 ${faction.absorbActionName} 설정`, art: iconArt('i-absorb'),
    desc: '',
    content: [el('p', 'bha-small', autoAbsorbRuleText(faction)), elGroup, stGroup, sum],
    actions: [
      {
        key: 'all', label: () => '전부 켜기', variant: 'ghost',
        onClick: () => {
          close();
          save.autoAbsorb = { elements: [...AUTO_ABSORB_ELEMENTS], stats: [...AUTO_ABSORB_STATS] };
          onSaved();
          openAutoAbsorbSettings(faction, save, onSaved);
        },
      },
      {
        key: 'ok', label: () => '확인', variant: 'primary',
        onClick: () => {
          save.autoAbsorb = sanitizeAutoAbsorbOptions({ elements: [...els], stats: [...sts] });
          close();
          onSaved();
        },
      },
    ],
  });
  return close;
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

/** 자동 진행 종료 조건 줄 (GDD 6-17 자동 ④, C.864 — 사용자 2026-12-14 "자동전투 종료 조건에 우라하라 상점 조우 시, 체크박스 만들어서"): 체크 칩 1개.
 *  강제 종료(사망·가방 가득·진화 조건 충족)는 늘 적용이라 칸이 없다. 바꾸면 changed(켜짐) */
function stopGroup(on: boolean, changed: (on: boolean) => void): HTMLElement {
  const set = new Set<string>(on ? ['urahara'] : []);
  const g = chipGroup('종료 조건', ['urahara'], set, () => [icon('i-check', 'sm'), '우라하라 상점 조우 시'], () => changed(set.has('urahara')));
  g.dataset.autoRunStop = '';
  return g;
}

/**
 * 자동 진행 설정 창 (GDD 6-17 자동, C.703 — 사용자 2026-12-08 "자동진행 누르면 자동진행에 대한 설정창 띄우고. 설정창에 진행 버튼 하단에 메인고정으로"):
 * '자동 블록' 켬/끔 한 줄(C.731, 기본 켬) + 흡수할 속성·능력치 칩 + 아래 고정 [진행]. 설명 글 없음. [진행] = 옵션 저장(트랙 칸 autoBlocks·autoAbsorb) 뒤 go() — 갈림길·전투 블록·흡수 자동으로 출발
 */
export function openAutoRunSettings(faction: FactionConfig, save: Pick<SaveData, 'autoAbsorb' | 'autoBlocks' | 'autoRunStop'>, onSaved: () => void, go: () => void): () => void {
  const cur = sanitizeAutoAbsorbOptions(save.autoAbsorb);
  let blocks = save.autoBlocks !== false;
  let urahara = sanitizeAutoRunStopOptions(save.autoRunStop).urahara;
  const stop = stopGroup(urahara, (on) => { urahara = on; });
  const blockLine = switchLine('자동 블록', blocks, (on) => { blocks = on; });
  blockLine.dataset.autoBlocks = '';
  const els = new Set<string>(cur.elements);
  const sts = new Set<string>(cur.stats);
  const elGroup = chipGroup('흡수할 속성', AUTO_ABSORB_ELEMENTS, els, (id) => [elementDot(id, faction.id), elementName(id, faction.id)], () => {}, true);
  const stGroup = chipGroup('흡수할 능력치', AUTO_ABSORB_STATS, sts, (id) => [statName(id as StatId, faction.id)], () => {}, true);
  let close: () => void = () => {};
  close = itemDialog({
    heading: '자동 진행', id: 'auto-run', name: '자동 진행', art: iconArt('i-loop'),
    desc: '',
    content: [blockLine, elGroup, stGroup, stop],
    actions: [
      {
        key: 'go', label: () => '진행', variant: 'primary',
        onClick: () => {
          save.autoBlocks = blocks;
          save.autoRunStop = { urahara };
          save.autoAbsorb = sanitizeAutoAbsorbOptions({ elements: [...els], stats: [...sts] });
          close();
          onSaved();
          go();
        },
      },
    ],
  });
  return close;
}

/**
 * 자동 진행 설정 칸 (GDD 6-2 v6.559, C.844 — 마스터AW 지시 '자동 진행 설정 항목을 스테이지 창 안에 바로'): 설정 창(openAutoRunSettings)과 같은 항목 —
 * '자동 블록' 켬/끔 · 흡수할 속성 · 흡수할 능력치(모두 선택·모두 해제). 바꾸는 즉시 트랙 칸(autoBlocks·autoAbsorb)에 저장하고 onSaved. 창 [자동 진행] = 바로 출발.
 * lockText = 자동 진행 잠김(환생 전) 문구 — 있으면 칸 전체를 같은 자리·크기의 네모 판으로 가리고 가운데 자물쇠 + 문구(C.847, 자리·폭 불변)
 */
export function autoRunPanel(faction: FactionConfig, save: Pick<SaveData, 'autoAbsorb' | 'autoBlocks' | 'autoRunStop'>, onSaved: () => void, lockText?: string): HTMLElement {
  const locked = lockText !== undefined;
  const cur = sanitizeAutoAbsorbOptions(save.autoAbsorb);
  const els = new Set<string>(cur.elements);
  const sts = new Set<string>(cur.stats);
  const store = (): void => {
    if (locked) return;
    save.autoAbsorb = sanitizeAutoAbsorbOptions({ elements: [...els], stats: [...sts] });
    onSaved();
  };
  const blockLine = switchLine('자동 블록', save.autoBlocks !== false, (on) => { if (locked) return; save.autoBlocks = on; onSaved(); });
  blockLine.dataset.autoBlocks = '';
  const elGroup = chipGroup('흡수할 속성', AUTO_ABSORB_ELEMENTS, els, (id) => [elementDot(id, faction.id), elementName(id, faction.id)], store, true);
  const stGroup = chipGroup('흡수할 능력치', AUTO_ABSORB_STATS, sts, (id) => [statName(id as StatId, faction.id)], store, true);
  const stop = stopGroup(sanitizeAutoRunStopOptions(save.autoRunStop).urahara, (on) => { if (locked) return; save.autoRunStop = { urahara: on }; onSaved(); }); // 종료 조건 (C.864)
  const box = el('div', `bha-autorun${locked ? ' is-locked' : ''}`);
  box.dataset.autoRunPanel = locked ? 'locked' : '';
  const head = el('div', 'bha-autorun__head');
  head.append(el('span', 'bha-label', '자동 진행 설정'), el('span', 'bha-grow'), blockLine); // 자동 블록 켬/끔 = 머리 줄 오른쪽 (칸 높이 아끼기)
  box.append(head, elGroup, stGroup, stop);
  if (locked) {
    // 잠김 (C.847 — 사용자 "네모 박스로 가리고 가운데에 자물쇠와 '환생 1회 후 해금'"): 칸 전체를 같은 자리·크기의 네모 판으로 덮고 가운데 자물쇠 + 문구.
    // 아래 항목은 자리만 잡고(크기 그대로) 누를 수 없다
    box.setAttribute('aria-disabled', 'true');
    for (const c of [head, elGroup, stGroup, stop]) c.inert = true;
    const cover = el('div', 'bha-autorun__lock');
    cover.dataset.autoRunLock = '';
    cover.append(icon('i-lock'), el('span', 'bha-autorun__locktext', lockText));
    box.append(cover);
  }
  return box;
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
