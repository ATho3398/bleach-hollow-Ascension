// 그림 바꾸기 도구 목록 (C.828, GDD 17절): 그림을 바꿀 수 있는 물건을 게임 데이터에서 그대로 모은다 — 목록을 손으로 적지 않는다.
// 새 물건이 데이터(names.json·items.json·wanderer.json·gear.json·materials.json …)에 생기면 다음 배포에서 자동으로 나온다.
// 그림 키 규칙은 게임과 같은 함수를 쓴다: 먹이 foodArtKey · 소모품 itemArtKey · 장비 = iconImages.json 의 gear-<id> 아이콘.
// 종족 분기 없음: 이름이 종족마다 다르면 모든 종족 이름을 ' / ' 로 잇는다.
import { FOOD_IDS } from '../engine/faction';
import { FACTIONS } from '../data/factions';
import { BATTLE_ITEM_IDS, CONSUMABLE_IDS, consumableName, evItemName } from '../inventory';
import { consumableGroupOf } from '../shop';
import { SORTIE_IDS } from '../engine/sortie';
import { EV_ITEM_IDS, evItemOf } from '../engine/evItems';
import { TICKET_KINDS } from '../engine/specialDungeon';
import { specialDungeonLabels } from '../engine/faction';
import { getGoldItem, MEDICINE_NAME, BATTLE_ITEMS_NAME, ITEM_CATEGORY_NAMES } from '../data/shop';
import { MATERIALS } from '../data/materials';
import { ARMOR_ITEM_NAMES, ARMOR_TYPE_NAMES, ARMOR_TYPES, GEAR_KIND_ICONS, GEAR_LEGENDS, GEAR_NAMED, isGearItemKind, type GearKind } from '../data/gear';
import { ENGRAVE_EFFECTS, engraveId } from '../engine/weapon';
import { engraveEffectText } from '../weapon';
import { foodArtKey } from '../ui/bha/foodRows';
import { bagIconId } from '../ui/bha/lootGrid';
import { ITEM_ICON_IDS, itemArtKey } from '../ui/bha/itemArt';
import { sortieIcon } from '../ui/sortieView';
import { artStem } from '../data/art/files';
import { TOWER_FLOOR_ART, towerFloorKey, towerFloorProvisional } from '../data/art/towerArt';
import { TOWER_FLOORS, towerFloorKind } from '../engine/tower';
import { ART_CANVAS } from './png';
import { blockArtUses } from '../ui/blockArt';
import { blockArtKey, type BlockTileKind } from '../ui/bha/blockTile';

/** 블록 안 그림 규격 — 구운 그림 크기 (blockArt.json frame, 62칸의 2배) */
export const BLOCK_ART_CANVAS = { w: 124, h: 124 };

/** 목록 분류 (가방 소모품 하위 탭 순서 → 장비 → 재료) */
export type StudioGroup = 'food' | 'medicine' | 'battle' | 'sortie' | 'engrave' | 'etc' | 'ticket' | 'gear' | 'material' | 'block' | 'tower';
export const STUDIO_GROUPS: readonly [StudioGroup, string][] = [
  ['food', ITEM_CATEGORY_NAMES.food], ['medicine', MEDICINE_NAME], ['battle', BATTLE_ITEMS_NAME], ['sortie', '출정품'], ['engrave', '각인'], ['etc', '기타'], ['ticket', '입장권'],
  ['gear', '장비'], ['material', '재료'], ['block', '블록'], ['tower', '탑 층'],
];

export interface StudioItem {
  /** 목록 안에서 하나뿐인 id (게임 물건 id 또는 묶음 id) */
  id: string;
  name: string;
  group: StudioGroup;
  /** 그림 키 (예 item.calm) — 파일 = public/art/<stem>.png */
  artKey: string;
  stem: string;
  /** 그림이 없을 때 게임이 보이는 아이콘 */
  fallbackIcon: string;
  /** 장비처럼 iconImages.json 항목이 있어야 그림이 보이는 물건: 아이콘 id (gear-<id>) */
  iconId?: string;
  /** 한 줄 설명 (묶음 그림 등) */
  note?: string;
  /** 그림 규격이 아이템(64×64)과 다르면 그 크기 */
  canvas?: { w: number; h: number };
  /** 블록 안 그림이면 그 블록의 칸 종류 — 미리보기를 둥근 블록 칸으로 보인다 */
  tile?: BlockTileKind;
}

/** 종족마다 다른 이름이면 ' / ' 로 잇는다 */
function allNames(f: (fc: (typeof FACTIONS)[number]) => string): string {
  return [...new Set(FACTIONS.map(f))].join(' / ');
}

function make(id: string, name: string, group: StudioGroup, artKey: string, fallbackIcon: string, extra: Partial<StudioItem> = {}): StudioItem {
  return { id, name, group, artKey, stem: artStem(artKey), fallbackIcon, ...extra };
}

/** 기타 물건 아이콘 (가방 기타 칸 etcArt 와 같은 갈래) */
function etcIcon(id: string): string {
  const k = evItemOf(id)?.kind;
  return k === 'traitReset' ? 'i-slot' : k === 'reset' || k === 'resetAll' ? 'i-return' : k === 'book' ? 'i-dex' : id.startsWith('ticket-') ? 'i-timer' : 'i-practice';
}

const GEAR_KIND_LABEL: Record<string, string> = { armor: '방어구', accessory: '장신구', weapon: '무기' };

/** 그림을 바꿀 수 있는 물건 전부 (분류 순서대로) */
export function studioCatalog(): StudioItem[] {
  const out: StudioItem[] = [];
  for (const f of FOOD_IDS) out.push(make(`food-${f}`, allNames((fc) => fc.foodNames[f] ?? f), 'food', foodArtKey(f), 'i-hunger'));
  for (const id of [...new Set([...CONSUMABLE_IDS, ...BATTLE_ITEM_IDS])]) {
    const g = consumableGroupOf(id);
    out.push(make(id, consumableName(id), g === 'medicine' || g === 'battle' || g === 'sortie' ? g : 'etc', itemArtKey(id), bagIconId(id, 'consumable')));
  }
  for (const id of SORTIE_IDS) out.push(make(id, consumableName(id), 'sortie', itemArtKey(id), sortieIcon(id)));
  for (const e of ENGRAVE_EFFECTS) {
    const stone = engraveId(e, 'rare');
    const label = allNames((fc) => engraveEffectText(stone, fc.id).replace(/\s*[+−-][\d.]+(%p?)?$/, ''));
    out.push(make(`engrave-${e}`, `각인석 · ${label}`, 'engrave', itemArtKey(stone), bagIconId(stone, 'etc'), { note: '모든 등급·강화가 같은 그림 (등급은 색)' }));
  }
  for (const id of EV_ITEM_IDS) out.push(make(id, allNames((fc) => evItemName(id, fc)), 'etc', itemArtKey(id), etcIcon(id)));
  out.push(make('blueprint', '설계도', 'etc', itemArtKey('bp:any'), 'i-practice', { note: '모든 설계도가 같은 그림' }));
  out.push(make('refine-stone', allNames((fc) => fc.refineStoneName), 'etc', itemArtKey('refine-stone'), 'i-practice', { iconId: ITEM_ICON_IDS['refine-stone'], note: '상점·보상 창·가방이 같은 그림' }));
  out.push(make('training-ticket', getGoldItem('training-ticket')?.name ?? '수련권', 'ticket', itemArtKey('training-ticket'), 'i-practice'));
  for (const k of TICKET_KINDS) out.push(make(`ticket-${k}`, allNames((fc) => specialDungeonLabels(fc).tickets[k]), 'ticket', itemArtKey(`ticket-${k}`), 'i-timer'));
  // 장비 (GDD 9-1): 전설 제 그림 → 이름 있는 영웅 → 방어구 종류(옵션)별 → 종류 기본 그림. iconImages.json 의 gear-<id> 아이콘
  const gear = (iconId: string, name: string, kind: GearKind, note?: string) =>
    out.push(make(iconId, name, 'gear', `gear.${iconId.slice('gear-'.length)}`, GEAR_KIND_ICONS[kind], { iconId, note }));
  for (const l of GEAR_LEGENDS) if (isGearItemKind(l.kind)) gear(`gear-${l.id}`, l.name, l.kind, `전설 ${GEAR_KIND_LABEL[l.kind] ?? l.kind}`);
  for (const n of GEAR_NAMED) if (isGearItemKind(n.kind)) gear(`gear-${n.id}`, n.name, n.kind, `이름 있는 ${GEAR_KIND_LABEL[n.kind] ?? n.kind}`);
  for (const t of ARMOR_TYPES) gear(`gear-armor-${t}`, ARMOR_ITEM_NAMES[t] ?? `${ARMOR_TYPE_NAMES[t]} 방어구`, 'armor', `노말~영웅 ${ARMOR_TYPE_NAMES[t]} 방어구`);
  for (const k of ['armor', 'accessory'] as const) if (isGearItemKind(k)) gear(`gear-${k}`, `${GEAR_KIND_LABEL[k]} 기본`, k, '노말~영웅 — 따로 그림이 없는 것 모두');
  for (const m of MATERIALS) out.push(make(m.id, m.name, 'material', itemArtKey(m.id), m.icon));
  for (const u of blockArtUses()) out.push(make(`block-${u.key}`, u.names.join(' / '), 'block', blockArtKey(u.key), 'i-slot', { canvas: BLOCK_ART_CANVAS, tile: u.kind, note: '둥근 칸 밖은 잘립니다' }));
  // 도전의 탑 층 그림 (GDD 6-16): 스크립트가 만든 임시 그림(webp) → 여기서 올리면 png 로 바뀌고 '임시' 표시가 사라진다
  for (let n = 1; n <= TOWER_FLOORS; n++) {
    const kind = { normal: '', elite: ' · 강적', boss: n === TOWER_FLOORS ? ' · 꼭대기' : ' · 보스' }[towerFloorKind(n)];
    out.push(make(`tower-floor-${n}`, `탑 ${n}층${kind}`, 'tower', towerFloorKey(n), 'i-flag-win', { canvas: TOWER_FLOOR_ART, note: `${towerFloorProvisional(n) ? '임시 그림 · ' : ''}위아래 층과 이어 붙는다` }));
  }
  // 같은 그림 키가 둘이면(데이터 겹침) 앞의 것만
  const seen = new Set<string>();
  return out.filter((x) => (seen.has(x.artKey) ? false : (seen.add(x.artKey), true)));
}

/** 이름·id 검색 (공백 무시, 대소문자 무시) */
export function matchItem(it: Pick<StudioItem, 'id' | 'name' | 'stem'>, q: string): boolean {
  const k = q.replace(/\s+/g, '').toLowerCase();
  if (!k) return true;
  return [it.id, it.name, it.stem].some((s) => s.replace(/\s+/g, '').toLowerCase().includes(k));
}

/** 이 물건의 그림 규격 (도트 칸) */
export const canvasOf = (it: Pick<StudioItem, 'canvas'>): { w: number; h: number } => it.canvas ?? { w: ART_CANVAS, h: ART_CANVAS };

/** 지금 그림 파일 (webp 우선 — 게임 findArtFile 과 같은 순서). 없으면 null */
export function currentFile(stem: string, files: readonly string[]): string | null {
  for (const ext of ['webp', 'png']) if (files.includes(`${stem}.${ext}`)) return `${stem}.${ext}`;
  return null;
}
