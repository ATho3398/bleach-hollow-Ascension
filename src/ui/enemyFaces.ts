// 자주 나오는 적 미니 얼굴 바둑판 (C.692 — 사용자 2026-12-08 "자주나오는 적 미니 페이스 바둑판식으로 띄워서, 그거 누르면 적 정보 뜨게 하면 되고"):
// 글 없이 적 도트 얼굴만. 누르면 적 정보 창(이름 · 속성 · 공격 방식) — 적 도감 그림 칸·상세 창 부품을 다시 쓴다. 종족 무관
import { ENEMIES, enemyDexName, enemyPatternKind, getEnemy } from '../data/enemies';
import type { EnemyDef } from '../data/schema';
import type { FactionConfig } from '../engine/faction';
import { el } from './bha/dom';
import { elementDot, elementMark } from './bha/element';
import { itemDialog } from './bha/itemUi';
import { shownName } from './displayName';
import { ENEMY_KIND_LABEL, enemyArtBox } from './enemyDexView';
import { PATTERN_LABEL } from './practiceView';
import { enemyFaceBox } from './enemyFace';

/** 이 속성들이 주 속성인 곳에 자주 나오는 적: 일반 먼저, 강적 뒤 (시험용 적 제외), 최대 max */
export function frequentFoes(elements: readonly string[], max = 8): EnemyDef[] {
  const pick = (cls: 'normal' | 'elite') => ENEMIES.filter((e) => e.class === cls && !e.testOnly && elements.includes(e.element));
  return [...pick('normal'), ...pick('elite')].slice(0, max);
}

/** 적 정보 창: 이름 · 종류 · 속성 · 공격 방식 */
export function openFoeInfo(faction: FactionConfig, def: EnemyDef): void {
  const body = el('p', 'bha-mddetail__body bha-edex__body');
  const line = (label: string, value: Node | string) => {
    const row = el('span', 'bha-edex__line');
    row.append(el('span', 'bha-edex__label', label), typeof value === 'string' ? el('b', 'bha-edex__value', value) : value);
    return row;
  };
  body.append(line('속성', elementMark(def.element, faction.id)), line('공격', PATTERN_LABEL[enemyPatternKind(def)]));
  itemDialog({ heading: ENEMY_KIND_LABEL[def.class === 'elite' ? 'elite' : 'normal'], name: shownName(enemyDexName(def, faction.id)), desc: '', content: [body], art: enemyArtBox(def.id, true, 'bha-edex__art--hero'), hero: true, cls: 'bha-dexmodal bha-edex', actions: [] });
}

/** 얼굴 바둑판 (글 없음) */
export function foeFacesGrid(faction: FactionConfig, elements: readonly string[], max = 8): HTMLElement {
  const grid = el('div', 'bha-foefaces');
  grid.setAttribute('role', 'list');
  grid.setAttribute('aria-label', '자주 나오는 적');
  for (const def of frequentFoes(elements, max)) {
    const b = el('button', `bha-foefaces__cell${def.class === 'elite' ? ' is-elite' : ''}`);
    b.type = 'button';
    b.dataset.foe = def.id;
    b.setAttribute('aria-label', shownName(enemyDexName(def, faction.id)));
    b.append(enemyFaceBox(def.id, 'bha-foefaces__art')); // 미니 얼굴 공용 (C.704 — 얼굴 쪽 확대)
    b.onclick = () => openFoeInfo(faction, def);
    grid.append(b);
  }
  return grid;
}

/** 스토리 스테이지에 나오는 고정 적 바둑판 (GDD 6-2·6-7 v6.613, C.900 — 사용자 2026-12-17 "스토리 모험에 나오는 적 전부 지정해서 고정시켜." ·
 *  "원하는 속성 있는 1챕터 스테이지만 반복적으로 돌아서 흡수하고 강화하지"): 그 스테이지 전투·강적 칸의 적을 나오는 순서대로(같은 적은 한 번, 최대 max),
 *  칸 오른쪽 아래 = 그 적의 속성 로고 — 어느 스테이지에 어떤 속성이 나오는지 창에서 바로 보인다. 누르면 적 정보 창 */
export function stageFoesGrid(faction: FactionConfig, foeIds: readonly string[], max = 8): HTMLElement {
  const grid = el('div', 'bha-foefaces bha-foefaces--stage');
  grid.setAttribute('role', 'list');
  grid.setAttribute('aria-label', '나오는 적');
  for (const id of [...new Set(foeIds)].slice(0, max)) {
    const def = getEnemy(id);
    const b = el('button', `bha-foefaces__cell${def.class === 'elite' ? ' is-elite' : ''}`);
    b.type = 'button';
    b.dataset.foe = def.id;
    b.dataset.foeElement = def.element;
    b.setAttribute('aria-label', shownName(enemyDexName(def, faction.id)));
    b.append(enemyFaceBox(def.id, 'bha-foefaces__art'), elementDot(def.element, faction.id));
    b.onclick = () => openFoeInfo(faction, def);
    grid.append(b);
  }
  return grid;
}
