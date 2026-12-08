// 자동 흡수 설정 창 (GDD 6-17 v6.294 ③, C.600 — 사용자 2026-12-01 "흡수는 자동에 흡수 옵션 만들어서, 선택한 속성, 스텟만 흡수할 수 있게 해."):
// 흡수할 속성(여러 개)·능력치(여러 개)를 칩으로 켜고 끈다. 저장은 트랙 칸 autoAbsorb. 여는 곳 = 모험 준비(출발 전) 화면 · 흡수 화면 [자동 흡수 설정].
// 종족 무관 — 속성·능력치 표시 이름은 종족 설정(elementName·statName), 행위 이름은 absorbActionName.
import { elementName, statName } from '../data/elements';
import type { StatId } from '../data/schema';
import { AUTO_ABSORB_ELEMENTS, AUTO_ABSORB_STATS, sanitizeAutoAbsorbOptions, type AutoAbsorbOptions } from '../engine/absorb/auto';
import type { FactionConfig } from '../engine/faction';
import type { SaveData } from '../game';
import { el } from './bha/dom';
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

/** 칩 한 묶음 (켜고 끄기 — role checkbox) */
function chipGroup(label: string, ids: readonly string[], on: Set<string>, text: (id: string) => (Node | string)[], changed: () => void): HTMLElement {
  const wrap = el('div', 'bha-autoabs__group');
  wrap.append(el('h4', 'bha-label', label));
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

/**
 * 자동 진행 설정 창 (GDD 6-17 자동, C.703 — 사용자 2026-12-08 "자동진행 누르면 자동진행에 대한 설정창 띄우고. 설정창에 진행 버튼 하단에 메인고정으로"):
 * 흡수할 속성·능력치 칩 + 아래 고정 [진행]. 설명 글 없음. [진행] = 옵션 저장(트랙 칸 autoAbsorb) 뒤 go() — 갈림길·흡수 자동으로 출발
 */
export function openAutoRunSettings(faction: FactionConfig, save: Pick<SaveData, 'autoAbsorb'>, onSaved: () => void, go: () => void): () => void {
  const cur = sanitizeAutoAbsorbOptions(save.autoAbsorb);
  const els = new Set<string>(cur.elements);
  const sts = new Set<string>(cur.stats);
  const elGroup = chipGroup('흡수할 속성', AUTO_ABSORB_ELEMENTS, els, (id) => [elementDot(id, faction.id), elementName(id, faction.id)], () => {});
  const stGroup = chipGroup('흡수할 능력치', AUTO_ABSORB_STATS, sts, (id) => [statName(id as StatId, faction.id)], () => {});
  let close: () => void = () => {};
  close = itemDialog({
    heading: '자동 진행', id: 'auto-run', name: '자동 진행', art: iconArt('i-loop'),
    desc: '',
    content: [elGroup, stGroup],
    actions: [
      {
        key: 'go', label: () => '진행', variant: 'primary',
        onClick: () => {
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
