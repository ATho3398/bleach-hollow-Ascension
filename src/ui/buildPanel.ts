// 흡수 빌드 표시 — 보관함 '슬롯' 화면 (GDD 94장 A, C.149): 왼쪽 = 장착 칸(본체 슬롯 — 해방 칸은 C.167 에 폐지, 98장 B) 큰 아이콘 바둑판, 오른쪽 = 내가 가진 특성 카드 바둑판.
// 배치 = ① 카드·칸을 끌어다 놓기 ② 카드(✓)를 열어 [칸 고르기] → 칸을 눌러(✓) 놓기. 칸·카드를 누르면 상세 창. 문구는 종족 설정(slotName 등)에서 읽는다.
import { BALANCE } from '../config/balance';
import { elementName } from '../data/elements';
import { formBlockOfTrait } from '../engine/evolution/formBlock';
import { getTrait, traitDescription, traitName } from '../data/traits';
import { basicAttackMultiplier, cloneBuild, emptySlot, enhanceAttackBonus, enhanceAttackMultiplier, enhanceLevel, isBasicBlockTrait, isMainSlot, normalCellCount, setBlank, setSlot, slotKind, type BuildResult, type BuildState } from '../engine/absorb';
import { cellShares } from '../blockShares';
import { BLANK_BLOCK, hasBlankBlock, type SaveData } from '../game';
import { blockCells, cellCountText, LOCKED_SEAT_NOTE, mainLockText, type BlockCell } from './blockCells';
import { NORMAL_ELEMENT } from '../data/elements';
import { numLine } from '../data/help/textFormat';
import type { FactionConfig } from '../engine/faction';
import { button, h, icon, panel } from './bha/dom';
import { enableDrag } from './bha/dragdrop';
import { elementDot, paintElement } from './bha/element';
import { iconArt, itemCard, itemDialog } from './bha/itemUi';
import { blockTileEl } from './bha/blockTile';
import { fitAbbr } from './bha/battle';
import { v2AttackKind } from './bha/v2/battle';
import { battleLabels, skillBlockLabel } from './labels';
import { plainText } from './displayName';


/** 장착 칸 하나: 본체 슬롯 (해방 블록 칸 'lib' 은 C.167 에 폐지 — GDD 98장 B: 해방 중에는 장착 블록이 나온다) */
export interface SlotCell {
  area: 'body';
  index: number;
}

/** 슬롯 화면 상태: 집어 든 특성(상세 창의 [칸 고르기]) — 다음에 누른 칸에 놓는다. from = 칸에서 집었으면 그 칸 */
export interface TraitsTabState {
  held?: { id: string; from: SlotCell | null } | null;
}

/** 집어 든 것이 빈 블록('등장 안 함' 블록, GDD 8-3)일 때의 id — 블록 데이터에는 없다 */
export const BLANK_ID = 'blank';

/** 칸에 끼운 것 (빈 블록 포함, 흐린 노멀 블록은 끼운 것이 아니다) */
const idAt = (b: BuildState, c: SlotCell): string | null => (slotKind(b, c.index) === 'blank' ? BLANK_ID : b.slots[c.index] ?? null);
const putAt = (b: BuildState, index: number, id: string): BuildResult => (id === BLANK_ID ? setBlank(b, index) : setSlot(b, index, id));

/** 특성을 칸에 놓는다 (끌어놓기·고르기 공용). from 이 있으면 그 칸에서 옮기는 것: 자리를 바꾼다 */
export function placeTrait(b: BuildState, to: SlotCell, id: string, from: SlotCell | null = null): BuildResult {
  const prev = idAt(b, to);
  const r = putAt(b, to.index, id);
  if (!r.ok) return r;
  if (from && prev && prev !== id) putAt(b, from.index, prev);
  return { ok: true };
}

/** 칸을 비운다 (빼기). 빠진 특성은 보유 목록에 그대로 남는다 */
export function clearCell(b: BuildState, c: SlotCell): BuildResult {
  return setSlot(b, c.index, null);
}

/** 이 칸에 놓을 수 있나 */
export function canPlace(b: BuildState, to: SlotCell): boolean {
  return to.index >= 0 && to.index < b.slots.length && !['main', 'locked'].includes(slotKind(b, to.index)); // 메인 칸·착용 불가 칸은 잠금
}

/** 계열 아이콘 id (84장 5번): 공격 = 계열의 연출 종류, 막기·회복 = 방패·잎, 그 밖의 특성(외형·패시브) = 특성 아이콘 */
export function traitIconId(faction: FactionConfig, id: string): string {
  const t = getTrait(id);
  if (t.kind !== 'skill') return t.kind === 'part' ? 'i-rare' : 'i-slot';
  if (t.role === 'guard') return 'i-guard';
  if (t.role === 'heal') return 'i-heal';
  const fx = faction.families.find((f) => f.id === t.family)?.fx;
  return fx ? `i-fx-${fx}` : 'i-attack';
}

/** 블록 이름 (84장 4번): 조·탄·교 / 막기·회복. 블록이 아닌 특성은 특성 이름.
 *  formId = 지금 몸(전투 기반)의 진화체 — 그 몸이 이 속성 블록을 오리지널 블록으로 바꿨으면 그 이름(GDD 8-8 v6.160 ③ 호로 허무형 '적막 블록'·사신 허무형 '낙화 블록', C.532) */
export function traitBlockShort(faction: FactionConfig, id: string, tierIndex = 0, formId: string | null = null): string {
  const t = getTrait(id);
  const original = formBlockOfTrait(formId, faction.id, id); // 진화체 고유 블록 (GDD 8-7 v6.487, C.757 — 속성·계열 대응표)
  if (original) return original.name;
  return (t.kind === 'skill' ? skillBlockLabel(battleLabels(faction, tierIndex), t.family, t.role ?? null) : null) ?? traitName(id, faction.id);
}

/** 가방 블록 칸·카드·상세 창 이름 (C.755, GDD 8-3 v6.485 '1번 물 권' 표기): 속성 이름 + 계열 이름 — 같은 계열 다른 속성이 구별되게.
 *  이름에 속성이 이미 들어 있으면(혈 블록·허무 블록) 그대로, 보스 블록·오리지널 블록은 자기 이름 */
export function traitBlockName(faction: FactionConfig, id: string, tierIndex = 0, formId: string | null = null): string {
  const t = getTrait(id);
  const short = traitBlockShort(faction, id, tierIndex, formId);
  if (t.boss) return traitName(id, faction.id); // 보스 블록 = 자기 이름 (계열 약어 '조'만 남지 않게)
  if (formBlockOfTrait(formId, faction.id, id)) return short;
  const el = elementName(t.element, faction.id);
  return short.startsWith(`${el} `) ? short : `${el} ${short}`;
}

/** 데이터 설명 앞의 "[임시]" 표시는 플레이어 화면에서는 뺀다 (94장 A-2, 테스트 모드에서만 보인다) */
const plainDesc = plainText;

/** 카드의 짧은 효과 줄: 블록 = 계열·위력, 그 밖 = 설명 */
export function traitBrief(faction: FactionConfig, id: string, formId: string | null = null): string {
  const t = getTrait(id);
  // 오리지널 블록으로 바뀐 블록(C.532): 그 특수 블록 설명
  const original = formBlockOfTrait(formId, faction.id, id); // 진화체 고유 블록 (GDD 8-7 v6.487, C.757 — 속성·계열 대응표)
  if (original?.description) return original.description;
  // C.185 (GDD 111장 후속): 노멀 skill 특성 = 기본 블록 — 위력 대신 '고르면 노멀 강화 +1'
  if (isBasicBlockTrait(id)) return `고르면 ${elementName(t.element, faction.id)} 강화 +1`;
  if (t.kind !== 'skill' || t.powerInAttacks === undefined) return plainDesc(traitDescription(id, faction.id));
  const kind = t.role === 'guard' ? '막기' : t.role === 'heal' ? '회복' : faction.families.find((f) => f.id === t.family)?.name ?? '공격';
  return `${kind} · 위력 ${t.powerInAttacks}회분`;
}

/** 블록 특성의 블록 칸 그림 (GDD 7-6 v6.385, C.658 — 전투 블록 바와 같은 blockTileEl): 색 = 역할(막기·회복) 또는 속성, 안 그림 = 기본 블록만 계열 그림(종족 설정 families[].blockArt).
 *  블록이 아닌 특성(외형·패시브) = null */
export function traitBlockTile(faction: FactionConfig, id: string, size: 'sm' | 'md' | 'lg' = 'sm'): HTMLElement | null {
  const t = getTrait(id);
  if (t.kind !== 'skill') return null;
  // 그림 없는 블록 = 글자 (GDD 7-6 v6.392, C.665): 블록 이름 약어(계열 약어·막기·회복·자기 이름)
  const text = fitAbbr(traitBlockShort(faction, id));
  if (t.role === 'guard' || t.role === 'heal') return blockTileEl(t.role, null, size, text);
  // 안 그림 = 계열 그림 하나 고정, 색만 속성 (GDD 7-6, 사용자 2026-12-08, C.700 — 옛 C.658 기본 블록만). 그림 없는 계열은 글자
  const art = t.family ? faction.families.find((f) => f.id === t.family)?.blockArt : undefined;
  return blockTileEl(v2AttackKind(t.element), art, size, text);
}

function traitArt(faction: FactionConfig, id: string): HTMLElement {
  const tile = traitBlockTile(faction, id, 'sm'); // 카드 그림 자리(44px) 안에 — 흡수 후보 카드와 같은 크기 (C.755: md 62px 는 넘쳐 이름을 덮었다)
  const art = paintElement(tile ? h('span', 'bha-itemart bha-itemart--block') : iconArt(traitIconId(faction, id)), getTrait(id).element);
  if (tile) art.append(tile);
  art.classList.add('bha-sgart');
  art.append(elementDot(getTrait(id).element, faction.id));
  return art;
}

/** 블록 상세 수치 줄 (GDD 158장 5): 흡수 화면에서 뺀 위력·강화 효과 수치를 가방 블록 상세에서 보인다. 문구 형식 = text-style 3장 수치 줄 */
export function traitNumberLines(faction: FactionConfig, build: Pick<BuildState, 'enhance' | 'slots' | 'main' | 'blank'>, id: string): string[] {
  const t = getTrait(id);
  const lv = enhanceLevel(build, t.element);
  const max = BALANCE.provisional.absorb.enhance.max;
  const pct = (x: number) => `+${(x * 100).toFixed(1).replace(/\.0$/, '')}%`;
  const lines: string[] = [];
  if (t.kind === 'skill' && t.role === 'attack' && t.powerInAttacks !== undefined && !isBasicBlockTrait(id)) {
    lines.push(numLine('위력', `일반 공격 ${t.powerInAttacks}회분`));
    lines.push(numLine(faction.chainName, '같은 속성·같은 계열 블록이 붙으면 함께 발동'));
  }
  // 속성 강화: 노멀 = 기본 공격 블록 배율(노멀 블록이 나오는 칸 몫 포함, GDD 8-3), 그 밖 = 그 속성 공격 블록
  const bonus = t.element === NORMAL_ELEMENT ? basicAttackMultiplier(build) - 1 : enhanceAttackBonus(lv);
  lines.push(numLine('속성 강화', `${lv}/${max}`, `${t.element === NORMAL_ELEMENT ? '일반 공격 블록' : '공격 블록'} ${pct(bonus)}`));
  return lines;
}

/** 흡수 후보 카드 설명 (GDD 8-3 v6.530, C.807 — 마스터 지시 2026-12-10 '카드 아래 = 블록 설명 + 위력 n회분 · 강화면 지금 → 다음'):
 *  desc = 가방 블록 상세와 같은 설명(진화체 고유 블록이면 그 기술 설명, 데이터 위력 줄은 수치 줄과 겹쳐 뺌) · lines = 위력(공격 블록) · 속성 강화 지금 → 고른 뒤 */
export function absorbCardDetail(faction: FactionConfig, build: Pick<BuildState, 'enhance' | 'slots' | 'main' | 'blank'>, id: string, formId: string | null = null): { desc: string; lines: string[] } {
  const t = getTrait(id);
  const fb = formBlockOfTrait(formId, faction.id, id);
  const desc = fb?.description ? plainDesc(fb.description) : plainDesc(traitDescription(id, faction.id)).split('\n').filter((l) => !/회분/.test(l)).join('\n');
  const lines: string[] = [];
  if (t.kind === 'skill' && t.role === 'attack' && t.powerInAttacks !== undefined && !isBasicBlockTrait(id)) lines.push(`위력 ${t.powerInAttacks}회분`);
  const max = BALANCE.provisional.absorb.enhance.max;
  const lv = enhanceLevel(build, t.element);
  const pct = (x: number) => `+${(x * 100).toFixed(1).replace(/\.0$/, '')}%`;
  const bonusAt = (n: number): number => {
    return t.element === NORMAL_ELEMENT ? enhanceAttackMultiplier({ enhance: { ...build.enhance, [NORMAL_ELEMENT]: n } }, NORMAL_ELEMENT) - 1 : enhanceAttackBonus(n);
  };
  // 짧게 (카드 3장 폭 — 강화 n/100 은 카드 위 줄에 있다): '강화 효과 +0% → +5%' · 최대면 '강화 효과 +500% 최대'
  lines.push(lv >= max ? `강화 효과 ${pct(bonusAt(max))} 최대` : `강화 효과 ${pct(bonusAt(lv))} → ${pct(bonusAt(lv + 1))}`);
  // 노멀은 노멀 블록이 나오는 칸마다 더 세진다 — 강화 몫과 섞어 적으면 칸을 채울 때 줄어드는 것처럼 보인다
  const empty = t.element === NORMAL_ELEMENT ? normalCellCount(build) : 0;
  if (empty > 0) lines.push(`노멀 칸 ${empty}개 몫 ${pct(BALANCE.provisional.absorb.enhance.basicPerEmptySlot * empty)}`);
  return { desc, lines };
}

/** 화면 한 장이 같이 쓰는 것 */
interface TabCtx {
  faction: FactionConfig;
  save: SaveData;
  build: BuildState;
  state: TraitsTabState;
  tierIndex: number;
  formId: string | null;
  onChange: () => void;
  /** 지금 칸마다 등장 확률 (null = 전용 블록만 쓰는 초월자 몸) */
  shares: number[] | null;
}

const sharePct = (x: number): string => `${(x * 100).toFixed(1).replace(/\.0$/, '')}%`;
/** 칸 안 짧은 표기 (정수 %) */
const sharePctShort = (x: number): string => `${Math.round(x * 100)}%`;
const nameOf = (c: TabCtx, id: string): string => (id === BLANK_ID ? BLANK_BLOCK.name : traitBlockName(c.faction, id, c.tierIndex, c.formId));

/** 이 칸에 놓으면 칸별 등장 확률이 어떻게 되나 (null = 놓을 수 없음·확률 없음) */
function sharesIfPlaced(c: TabCtx, index: number, id: string, from: SlotCell | null): { build: BuildState; shares: number[] } | null {
  if (!c.shares) return null;
  const build = cloneBuild(c.build);
  if (!placeTrait(build, { area: 'body', index }, id, from).ok) return null;
  const shares = cellShares(c.save, build);
  return shares && { build, shares };
}

/** 끼우기 전 → 후 (GDD 8-3): 그 칸·메인 블록의 등장 확률, 덮여서 안 나오는 노멀 블록 */
function placeLines(c: TabCtx, index: number, id: string): string[] {
  const after = sharesIfPlaced(c, index, id, null);
  if (!after || !c.shares) return [];
  const cell = blockCells(c.build)[index]!;
  const lines = [`${cell.no} 칸에 장착하면`];
  if (id !== BLANK_ID) lines.push(numLine('이 블록 등장', `0% → ${sharePct(after.shares[index]!)}`));
  if (cell.id) lines.push(numLine(`${nameOf(c, cell.id)} 등장`, `${sharePct(c.shares[index]!)} → 0%`));
  if (isMainSlot(c.build, 0)) lines.push(numLine('메인 블록 등장', `${sharePct(c.shares[0]!)} → ${sharePct(after.shares[0]!)}`));
  return lines;
}

function blankArt(): HTMLElement {
  const art = h('span', 'bha-itemart bha-sgart');
  art.append(icon('i-minus'));
  return art;
}

/** 빈 블록 상세 창: 가졌으면 끼우기·빼기, 아직이면 얻는 조건만 */
function openBlankDetail(c: TabCtx, from: SlotCell | null): void {
  const { build, state, onChange } = c;
  const actions: Parameters<typeof itemDialog>[0]['actions'] = [];
  let close: () => void = () => {};
  const owned = hasBlankBlock(c.save);
  const pick = () => { close(); state.held = { id: BLANK_ID, from }; onChange(); };
  if (from) {
    actions.push({ key: 'move', label: () => '다른 칸으로', variant: 'primary', onClick: pick });
    actions.push({ key: 'remove', label: () => '빼기', variant: 'ghost', onClick: () => { close(); setBlank(build, null); onChange(); } });
  } else if (owned) actions.push({ key: 'pick', label: () => '칸 고르기', variant: 'primary', onClick: pick });
  close = itemDialog({
    heading: from ? `${c.faction.slotName} ${blockCells(build)[from.index]!.no} 칸` : '블록 상세', name: BLANK_BLOCK.name,
    desc: [BLANK_BLOCK.description, owned ? '강화·판매·합성하지 않는 블록입니다' : `얻는 조건: ${BLANK_BLOCK.condition.text}`].join('\n'),
    art: blankArt(), actions,
  });
}

/** 끼울 수 없거나 흐린 노멀 블록이 있는 칸의 안내 창 */
function openCellNote(c: TabCtx, cell: BlockCell | null): void {
  const share = cell && c.shares ? c.shares[cell.index]! : 0;
  const lock = h('span', 'bha-itemart bha-sgart');
  lock.append(icon('i-lock'));
  if (cell?.kind === 'basic') {
    itemDialog({
      heading: `${c.faction.slotName} ${cell.no} 칸`, name: nameOf(c, cell.id!), art: traitArt(c.faction, cell.id!), actions: [],
      desc: [c.shares ? numLine('등장 확률', sharePct(share)) : '', ...traitNumberLines(c.faction, c.build, cell.id!), '이 칸에 다른 블록을 장착하면 이 블록은 나오지 않습니다'].filter(Boolean).join('\n'),
    });
  } else itemDialog({
    heading: cell ? `${c.faction.slotName} ${cell.no} 칸` : '메인 칸', name: cell ? cell.text : '메인 블록', art: lock, actions: [],
    desc: cell ? LOCKED_SEAT_NOTE : `진화체 고유 블록이 들어가는 칸입니다\n${mainLockText(c.faction, c.tierIndex)}`,
  });
}

/** 상세 창 (아이템 탭 상세 창과 같은 컴포넌트): 이름 · 계열 · 속성 · 효과 · 속성 강화 · 등장 확률 · [장착]/[칸 고르기]/[빼기] */
function openTraitDetail(c: TabCtx, id: string, from: SlotCell | null): void {
  const { faction, build, state, tierIndex, formId, onChange } = c;
  const t = getTrait(id);
  const name = traitBlockName(faction, id, tierIndex, formId);
  const kind = t.role ? (t.role === 'attack' ? `${faction.families.find((f) => f.id === t.family)?.name ?? '공격'}` : t.role === 'guard' ? '막기' : '회복') : faction.traitKindNames[t.kind];
  const actions: Parameters<typeof itemDialog>[0]['actions'] = [];
  let close: () => void = () => {};
  const pick = () => { close(); state.held = { id, from }; onChange(); };
  const main = from !== null && isMainSlot(build, from.index);
  let shareLines: string[] = [];
  if (from && c.shares) shareLines = [numLine('등장 확률', sharePct(c.shares[from.index]!))];
  if (main) {
    // 진화체 메인 블록 (GDD 8-7): 메인 칸 잠금 — 옮기기·빼기 없음
  } else if (from) {
    actions.push({ key: 'move', label: () => '다른 칸으로', variant: 'primary', onClick: pick });
    actions.push({ key: 'remove', label: () => '빼기', variant: 'ghost', onClick: () => { close(); clearCell(build, from); onChange(); } });
  } else {
    const free = emptySlot(build, id);
    if (free >= 0) shareLines = placeLines(c, free, id);
    actions.push({
      key: 'equip', label: () => (free >= 0 ? '장착' : '칸 고르기'), variant: 'primary',
      onClick: () => {
        if (free < 0) return pick();
        close();
        setSlot(build, free, id);
        onChange();
      },
    });
    if (free >= 0) actions.push({ key: 'pick', label: () => '칸 고르기', variant: 'ghost', onClick: pick });
  }
  // 블록 상세 (GDD 158장 5): 설명 + 수치 줄(위력 기본 공격 n회분·체인·속성 강화). 데이터 설명의 위력 줄은 수치 줄과 겹쳐 뺀다
  const text = plainDesc(traitDescription(id, faction.id)).split('\n').filter((l) => !/회분/.test(l)).join('\n');
  // 진화체 고유 블록 (GDD 8-7, C.757): 지금 진화체에서 바뀐 블록이면 '고유 블록 · 원래 ○ ○' + 바뀐 기술 설명 (강화는 원래 블록 속성 그대로)
  const fb = formBlockOfTrait(formId, faction.id, id);
  const fbLines = fb ? [`진화체 고유 블록 · 원래 ${traitBlockName(faction, id, tierIndex, null)}`, ...(fb.description ? [plainDesc(fb.description)] : [])] : [];
  close = itemDialog({
    heading: from ? `${faction.slotName} ${blockCells(build)[from.index]!.no} 칸${main ? ' · 진화체 메인 블록' : ''}` : '블록 상세',
    name, desc: [`${kind} · ${elementName(t.element, faction.id)} 속성`, main ? '진화체 메인 블록 — 진화체가 바뀔 때까지 뺄 수 없습니다' : '', ...fbLines, fb ? '' : text, ...traitNumberLines(faction, build, id), ...shareLines].filter(Boolean).join('\n'),
    art: traitArt(faction, id), actions, // 속성 강화는 수치 줄 한 번만 (C.755 — 옛 아래 'have' 줄과 겹침)
  });
}

/** 장착 칸 한 칸 (GDD 8-3): 끼운 블록 · 흐린 노멀 블록 · 빈 블록 · 착용 불가 · 비어 있음 */
function cellButton(c: TabCtx, view: BlockCell, flat = false): HTMLElement {
  const { faction, build, state, tierIndex, formId, onChange } = c;
  const cell: SlotCell = { area: 'body', index: view.index };
  const b = h('button', `bha-sgcell bha-sgcell--${view.kind === 'block' || view.kind === 'main' ? 'filled' : view.kind}`);
  b.type = 'button';
  b.dataset.area = cell.area;
  b.dataset.index = String(cell.index);
  b.dataset.kind = view.kind;
  const held = state.held ?? null;
  const ok = held !== null && canPlace(build, cell);
  if (held) {
    b.classList.add(ok ? 'is-target' : 'is-blocked');
    b.disabled = !ok;
  }
  const label = view.id ? traitBlockName(faction, view.id, tierIndex, formId) : view.text;
  // 등장 확률: 평소 = 이 칸, 놓을 칸을 고르는 중 = 이 칸 지금 → 놓은 뒤
  const share = c.shares?.[view.index];
  const next = held && ok ? sharesIfPlaced(c, view.index, held.id, held.from)?.shares[view.index] : undefined;
  const shareText = share === undefined || (view.kind === 'empty' && next === undefined) ? '' : next === undefined ? sharePctShort(share) : `${flat && view.id ? '' : sharePctShort(share)}→${sharePctShort(next)}`;
  b.setAttribute('aria-label', `${faction.slotName} ${view.no} 칸 ${label}${view.kind === 'basic' ? ' (기본)' : ''}${view.kind === 'main' ? ' · 진화체 메인 블록(뺄 수 없음)' : ''}${shareText ? ` · 등장 ${shareText}` : ''}`);
  b.append(h('span', 'bha-sgcell__num', view.kind === 'main' ? '' : view.no.replace('번', '')));
  if (view.id) {
    paintElement(b, getTrait(view.id).element);
    b.append(elementDot(getTrait(view.id).element, faction.id), traitBlockTile(faction, view.id) ?? icon(traitIconId(faction, view.id)), h('span', 'bha-sgcell__name', label));
  } else b.append(icon(view.kind === 'locked' ? 'i-lock' : view.kind === 'blank' ? 'i-minus' : 'i-plus'), h('span', 'bha-sgcell__name', ok && view.kind === 'empty' ? '여기에 놓기' : label));
  const lv = view.id && !(held && ok) && !flat ? `${enhanceLevel(build, getTrait(view.id).element)}강` : '';
  const small = [lv, view.kind === 'locked' ? '' : shareText].filter(Boolean).join(' · ');
  if (small) b.append(h('small', 'bha-sgcell__enh bha-num', small));
  if (view.kind === 'block' || view.kind === 'blank') b.dataset.drag = 'cell';
  if (view.kind === 'main') {
    // 진화체 메인 블록 (C.803): 굵은 겹테두리 + 위 '메인' 띠 + 자물쇠 — 빼기·옮기기 없음
    b.classList.add('bha-sgcell--main', 'is-locked');
    const lock = h('span', 'bha-sgcell__lock');
    lock.append(icon('i-lock'));
    b.append(h('span', 'bha-sgcell__band', '메인'), lock);
  }
  b.onclick = () => {
    if (held) {
      if (!ok) return;
      placeTrait(build, cell, held.id, held.from);
      state.held = null;
      return onChange();
    }
    if (view.kind === 'blank') openBlankDetail(c, cell);
    else if (view.kind === 'basic' || view.kind === 'locked') openCellNote(c, view);
    else if (view.id) openTraitDetail(c, view.id, cell);
  };
  return b;
}

/** 메인 블록이 없는 몸의 가운데 칸: 잠금 + 언제 열리는지 */
function mainLockCell(c: TabCtx): HTMLElement {
  const b = h('button', 'bha-sgcell bha-sgcell--main bha-sgcell--locked');
  b.type = 'button';
  b.dataset.kind = 'main-locked';
  const text = mainLockText(c.faction, c.tierIndex);
  b.setAttribute('aria-label', `메인 칸 잠김 · ${text}`);
  b.disabled = !!c.state.held;
  b.append(icon('i-lock'), h('span', 'bha-sgcell__name', '메인 블록'), h('small', 'bha-sgcell__enh', text), h('span', 'bha-sgcell__band', '메인'));
  b.onclick = () => openCellNote(c, null);
  return b;
}

/** 보관함 '슬롯' 화면: [왼쪽 장착 칸, 오른쪽 가진 특성 카드] */
export function traitsTab(faction: FactionConfig, save: SaveData, state: TraitsTabState, onChange: () => void, tierIndex = 0, formId: string | null = null): HTMLElement[] {
  const build = save.build;
  const inHand = (id: string): boolean => (id === BLANK_ID ? hasBlankBlock(save) : build.owned.includes(id));
  if (state.held && (!inHand(state.held.id) || (state.held.from && idAt(build, state.held.from) !== state.held.id))) state.held = null;
  const c: TabCtx = { faction, save, build, state, tierIndex, formId, onChange, shares: cellShares(save) };
  const filled = build.slots.filter(Boolean).length;
  // 제목 = '블록 장착' (C.648: 사용자 2026-12-05 "슬롯은 뭐야? 특성슬롯임?" — 특성 칸과 다른 블록 칸임을 분명히. 칸 수 = 3 + 진화마다 +1, GDD 8-2)
  const left = panel({ title: '블록 장착', aside: h('span', '', `${faction.slotName} ${cellCountText(build)}`) });
  left.querySelector('.bha-panel__title')?.prepend(icon('i-slot'));
  let title: HTMLElement = h('h3', 'bha-sgrow__title', `${faction.slotName}`);
  if (state.held) {
    const bar = h('div', 'bha-sgbar');
    bar.append(h('span', '', `‘${nameOf(c, state.held.id)}’을(를) 놓을 칸을 누르세요`), button({ label: '취소', size: 'small', onClick: () => { state.held = null; onChange(); } }));
    title = bar; // 제목 자리를 그대로 써서 칸이 아래로 밀리지 않게
  }
  // 칸 배치 = B1 (C.803, 레이아웃 L5 — 사용자 2026-12-10 "블록 b안으로 가는데, 그 진화체 메인블록은 못빼게 하자" → "1번으로 하고, 연결되는 저 선은 필요 없음"):
  // 가운데 큰 메인 칸 + 둘레 서브 칸(1·2 위, 3·4 아래, 5·6 가운데 양옆). 메인 블록이 없는 몸은 가운데가 잠금 칸이고 전부 서브 칸. 잇는 선 없음
  const body = h('div', 'bha-sgrow bha-sgring');
  body.dataset.area = 'body';
  const cells = blockCells(build);
  const subs = cells.filter((x) => x.kind !== 'main');
  const rows = subs.length > 4 ? 3 : 2;
  body.dataset.rows = String(rows);
  const ring: readonly [number, number][] = rows === 3 ? [[1, 1], [1, 3], [3, 1], [3, 3], [2, 1], [2, 3]] : [[1, 1], [1, 3], [2, 1], [2, 3]];
  const center = cells[0]?.kind === 'main' ? cellButton(c, cells[0]) : mainLockCell(c);
  center.style.gridArea = `1 / 2 / ${rows + 1} / 3`;
  body.append(center);
  subs.forEach((x, i) => {
    const node = cellButton(c, x, rows === 3); // 납작한 칸은 강화 단계를 빼고 등장 %만
    const [r, col] = ring[i] ?? [rows + 1, 1 + ((i - ring.length) % 3)]; // 둘레가 모자라면 아래 줄
    node.style.gridArea = `${r} / ${col}`;
    body.append(node);
  });
  left.append(title, body);

  const heldId = state.held?.id ?? null;
  const spare = build.owned.filter((id) => !build.slots.includes(id));
  // 머리 숫자 = 안 낀(장착 안 한) 블록 수 — 내용과 같은 기준 (GDD 100장 #55, C.755 '남는' → '안 낀'). 빈 블록은 안 센다
  const right = panel({ title: '가진 블록', aside: `안 낀 블록 ${spare.length}개` });
  right.classList.add('bha-sgown');
  right.querySelector('.bha-panel__title')?.prepend(icon('i-absorb'));
  const grid = h('div', 'bha-itemgrid bha-sggrid');
  if (spare.length === 0) right.append(h('p', 'bha-faint', '안 낀 블록이 없습니다')); // 얻는 법·까닭 설명 삭제 (C.720 — 검수 1208 #10)
  for (const id of spare) {
    const t = getTrait(id);
    const card = itemCard({
      // 카드 = 이름·속성 로고·강화만, 설명은 누르면 뜨는 상세 창에만 (C.755 — 흡수 후보 카드 규칙 8-3 v6.427 과 같다)
      id, name: traitBlockName(faction, id, tierIndex, formId), art: traitArt(faction, id),
      foot: `${enhanceLevel(build, t.element)}강`, state: heldId === id ? 'worn' : undefined,
      onClick: () => openTraitDetail(c, id, null),
    });
    paintElement(card, t.element);
    card.dataset.drag = 'card';
    card.dataset.trait = id;
    grid.append(card);
  }
  // 빈 블록 (GDD 8-3): 안 가졌으면 잠긴 카드(누르면 얻는 조건), 가졌고 칸에 없으면 끼울 수 있는 카드
  if (build.blank === undefined) {
    const owned = hasBlankBlock(save);
    const card = itemCard({
      id: BLANK_ID, name: BLANK_BLOCK.name, art: blankArt(), foot: owned ? '등장 0%' : '잠김',
      state: !owned ? 'locked' : heldId === BLANK_ID ? 'worn' : undefined, onClick: () => openBlankDetail(c, null),
    });
    if (owned) {
      card.dataset.drag = 'card';
      card.dataset.trait = BLANK_ID;
    }
    grid.append(card);
  }
  if (grid.childElementCount > 0) right.append(grid);
  // 남는 특성이 없으면 빈 칸 대신 장착한 특성 설명 (GDD 100장 #55)
  if (spare.length === 0 && filled > 0) {
    const worn = h('div', 'bha-stack bha-stack--tight');
    for (const id of build.slots) if (id) worn.append(h('p', 'bha-small', `${traitBlockName(faction, id, tierIndex, formId)} — ${traitBrief(faction, id, formId)}`));
    right.append(worn);
  }
  // 개발 메모('임시 데이터다(기획 11-3, 11-4 미정)') 줄은 GDD 168장 4 에서 테스트 모드에서도 삭제

  // 끌어다 놓기: 카드·칸 → 칸 (놓기/옮기기), 칸 → 카드 쪽(밖) (빼기)
  type Src = { id: string; from: SlotCell | null };
  const wire = (node: HTMLElement) => enableDrag<Src>({
    root: node,
    scope: () => node.closest('.bha-lcdpage') ?? document.body,
    sourceOf: (n) => {
      if (n.dataset.drag === 'card' && n.dataset.trait) return { id: n.dataset.trait, from: null };
      if (n.dataset.drag === 'cell') {
        const c: SlotCell = { area: n.dataset.area as SlotCell['area'], index: Number(n.dataset.index) };
        const id = idAt(build, c);
        return id ? { id, from: c } : null;
      }
      return null;
    },
    targetSelector: '.bha-sgcell[data-area]:not(:disabled), .bha-sgown',
    onDrop: (src, target) => {
      state.held = null;
      if (target?.classList.contains('bha-sgcell')) {
        const to: SlotCell = { area: target.dataset.area as SlotCell['area'], index: Number(target.dataset.index) };
        if (canPlace(build, to)) placeTrait(build, to, src.id, src.from);
      } else if (src.from && target?.classList.contains('bha-sgown')) clearCell(build, src.from);
      onChange();
    },
  });
  wire(left);
  wire(right);
  return [left, right];
}
