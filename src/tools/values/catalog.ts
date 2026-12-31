// 편집기 목록 (C.976, GDD 17-5): 게임 데이터 목록 → '물건' 카드. 물건의 칸 = 경로에 그 물건 id 가 든 모든 칸(값이 여러 파일에 흩어져 있어도 한 카드에 모인다).
// 목록은 전부 게임 데이터·게임 이름 함수에서 온다. 분류마다 남는 칸은 '공통' 카드로 저절로 모이고, '그 밖 전체'에는 모든 칸이 있다.
import { FACTIONS } from '../../data/factions';
import { GEAR_GRADES, GEAR_GRADE_NAMES, GEAR_LEGENDS, GEAR_NAMED, ARMOR_TYPES, ARMOR_ITEM_NAMES, ARMOR_TYPE_NAMES, isGearItemKind } from '../../data/gear';
import { FORM_TABLE, formName, physBlockName } from '../../data/evolution';
import { TRAITS, traitNameWithElement } from '../../data/traits';
import { ELEMENTS, elementName } from '../../data/elements';
import { PETS } from '../../data/pets';
import { MATERIALS } from '../../data/materials';
import { ENEMIES, enemyDexName } from '../../data/enemies';
import { BOSSES, bossName } from '../../data/bosses';
import { BOSS_RUSH, bossRushDisplayName } from '../../data/bossRush';
import { RAIDS } from '../../data/raids';
import { RANK_HOLDERS } from '../../data/ranks';
import { CHAPTERS } from '../../data/adventure';
import { GROUNDS } from '../../data/grounds';
import { TRANSCENDENTS } from '../../data/transcendents';
import { TITLES, titleName } from '../../data/titles';
import { COSMETIC_ITEMS, GOLD_ITEMS, WANDERER_ITEMS, WANDERER_GRADE_NAMES } from '../../data/shop';
import { TERRAIN_TILES, tileName } from '../../data/tiles';
import { FOOD_IDS } from '../../engine/faction';
import { ENGRAVE_EFFECTS, engraveId } from '../../engine/weapon';
import { DETACH_TRAITS } from '../../engine/traitShop';
import { TRAIT_POOL_CELLS, traitPoolDef } from '../../engine/evolution/traitPool';
import { BATTLE_ITEM_IDS, CONSUMABLE_IDS, consumableName, evItemName, petName } from '../../inventory';
import { SORTIE_IDS } from '../../engine/sortie';
import { EV_ITEM_IDS } from '../../engine/evItems';
import { wandererItemName } from '../../shop';
import { gearIconId } from '../../ui/equipView';
import { engraveEffectText } from '../../weapon';
import type { FactionConfig } from '../../engine/faction';
import { collectLeaves, type Leaf } from './leaves';
import { samples } from './fxCatalog';
import { idName, learnNames, nameId, segName } from './labels';
import { PATCH_TREES } from '../../config/patch/runtime';
import { isFxList, pathOf } from '../../config/patch/core';

export const CATS = [
  ['gear', '장비', 'i-guard'], ['form', '진화체', 'i-dex'], ['block', '스킬 블록', 'i-attack'], ['trait', '특성', 'i-slot'], ['pet', '펫', 'i-care-pet'], ['title', '칭호', 'i-title'], ['weapon', '각인석·무기', 'i-rare'],
  ['shop', '상점 가격', 'i-shelf'], ['drop', '드롭·확률', 'i-special'], ['foe', '적·스테이지', 'i-risk'], ['text', '문구', 'i-basic'], ['rest', '그 밖 전체', 'i-practice'],
] as const;
export type CatId = (typeof CATS)[number][0];

/** 그림 고르는 법: 게임 그림 키 / 아이콘 / 먹이 / 소모품 */
export type ArtRef = { art?: string; icon: string; food?: string; item?: string };

export interface Item {
  id: string;
  cat: CatId;
  /** 분류 안 묶음 (제목 줄) */
  group: string;
  name: string;
  art: ArtRef;
  leaves: Leaf[];
  /** 카드 맨 위 한 줄 안내 */
  note?: string;
  /** 화면 글(uiTexts.ts): 이 글이 나오는 화면들 */
  screens?: string[];
  /** 저절로 계산되는 결과 (auto.ts 가 id·종류로 만든다) */
  auto?: { kind: 'item' | 'gearGrade' | 'engrave' | 'form' | 'trait' | 'pool' | 'pet' | 'wanderer'; ref: string };
}

export interface Field {
  /** 화면 이름 */
  name: string;
  /** 접어 묶을 제목 (없으면 '') */
  head: string;
  leaf: Leaf;
  /** 같이 바뀌는 칸 (같은 물건의 같은 값) */
  paths: string[];
  /** 이름을 모르는 칸 → '고급' */
  advanced: boolean;
}

const names = (f: (fc: FactionConfig) => string): string => [...new Set(FACTIONS.map(f).filter(Boolean))].join(' / ');
const strip = (s: string): string => s.replace(/^@/, '');

export interface Catalog { items: Item[]; leaves: Leaf[]; byPath: Map<string, Leaf> }

export function buildCatalog(): Catalog {
  learnNames(PATCH_TREES);
  samples(); // 옵션 기본값·권장 범위는 고치기 전 값으로
  const all = collectLeaves();
  const byPath = new Map(all.map((l) => [l.path, l]));
  const leaves = all.filter((l) => !l.inList); // 옵션 목록 안의 칸은 목록 하나로 (C.1003)
  const byId = new Map<string, Leaf[]>();
  for (const l of leaves) for (const s of new Set(l.segs.map(strip))) (byId.get(s) ?? byId.set(s, []).get(s)!).push(l);
  const items: Item[] = [];
  const used = new Map<CatId, Set<string>>();

  /** 경로에 id 가 들어 있고 within 중 하나로 시작하는 칸 */
  const own = (ids: readonly string[], within: readonly string[]): Leaf[] => {
    const out = new Map<string, Leaf>();
    for (const id of ids) for (const l of byId.get(id) ?? []) if (within.some((w) => l.path.startsWith(w))) out.set(l.path, l);
    return [...out.values()];
  };
  const add = (cat: CatId, group: string, id: string, name: string, art: ArtRef, list: Leaf[], auto?: Item['auto'], note?: string): void => {
    if (!list.length) return;
    const u = used.get(cat) ?? used.set(cat, new Set()).get(cat)!;
    for (const l of list) u.add(l.path);
    items.push({ id: `${cat}:${id}`, cat, group, name, art, leaves: list, auto, ...(note ? { note } : {}) });
  };
  /** 아직 안 쓴 칸을 위에서 depth 칸까지의 이름으로 묶는다 */
  const rest = (cat: CatId, group: string, within: readonly string[], depth: number, icon: string, keep: (l: Leaf) => boolean = () => true): void => {
    const box = new Map<string, Leaf[]>();
    for (const l of leaves) {
      if (isFxList(l.base) || used.get(cat)?.has(l.path) || !within.some((w) => l.path.startsWith(w)) || !keep(l)) continue;
      const k = pathOf(l.tree, l.segs.slice(0, Math.min(depth, l.segs.length - 1)));
      (box.get(k) ?? box.set(k, []).get(k)!).push(l);
    }
    for (const [k, list] of box) {
      const f = FACTIONS.find((x) => list[0]!.tree === `data/factions/${x.id}`);
      add(cat, group, k, `${headName(list[0]!, depth)}${f ? ` · ${f.name}` : ''}`, { icon }, list);
    }
  };
  const headName = (l: Leaf, depth: number): string => {
    const parts = l.segs.slice(0, Math.min(depth, l.segs.length - 1)).map((_, i) => segName(l, i, sizeOf).text).filter(Boolean);
    return parts.length ? parts.join(' · ') : (TREE_NAMES.find(([re]) => re.test(l.tree))?.[1] ?? '공통 값');
  };

  const hiddenPets = new Set((PATCH_TREES.get('data/pets/pets') as { pets: { id: string; hidden?: boolean }[] }).pets.filter((p) => p.hidden).map((p) => p.id));
  // ── 게임 함수가 지어 주는 이름을 먼저 배운다 ──
  for (const f of FORM_TABLE) nameId(f.id, names((fc) => formName(f, fc.id)));
  for (const id of [...CONSUMABLE_IDS, ...BATTLE_ITEM_IDS, ...SORTIE_IDS]) nameId(id, consumableName(id));
  for (const id of EV_ITEM_IDS) nameId(id, names((fc) => evItemName(id, fc)));
  for (const w of WANDERER_ITEMS) nameId(w.id, names((fc) => wandererItemName(w, fc)));
  for (const t of DETACH_TRAITS) if (!idName(t.id)) nameId(t.id, t.name);
  for (const e of ENGRAVE_EFFECTS) if (!idName(e)) nameId(e, engraveLabel(e));
  for (const t of TRAITS) nameId(t.id, names((fc) => traitNameWithElement(t.id, fc.id)));
  for (const t of TERRAIN_TILES) nameId(t.id, names((fc) => { const n = tileName(t.id, fc.id); return n === t.id ? '' : n; }));
  for (const p of PETS) nameId(p.id, hiddenPets.has(p.id) ? '숨은 펫' : names((fc) => petName(p.id, fc)));

  // ── 장비 ──
  const GEAR = ['balance/items#gear/', 'data/gear/gear#'];
  for (const l of GEAR_LEGENDS) add('gear', '전설 장비', l.id, l.name, { icon: gearIconId(l.kind, 'legendary', l.id) }, own([l.id], [...GEAR, 'balance/items#']));
  for (const g of GEAR_GRADES) add('gear', '등급별 수치', g, `${GEAR_GRADE_NAMES[g]} 장비`, { icon: gearIconId('armor', g) }, own([g], ['balance/items#gear/', 'balance/items#blueprint/', 'balance/items#smith/']), { kind: 'gearGrade', ref: g }, '이 등급 장비의 옵션은 떨어질 때 무작위로 붙어서 넣고 뺄 수 없습니다. 수치만 고칠 수 있습니다.');
  for (const t of ARMOR_TYPES) add('gear', '방어구 종류', t, ARMOR_ITEM_NAMES[t] ?? `${ARMOR_TYPE_NAMES[t]} 방어구`, { icon: gearIconId('armor', 'epic', undefined, undefined, t) }, [...leaves.filter((l) => l.tree === 'balance/items' && l.segs[1] === 'armorLines' && l.segs[3] === t), ...own([t], ['data/gear/gear#armorTypes/'])]);
  for (const n of GEAR_NAMED) if (isGearItemKind(n.kind)) add('gear', '이름 있는 장비', n.id, n.name, { icon: gearIconId(n.kind, n.grade, undefined, n.name) }, own([n.id], [...GEAR, 'data/extraFx#gear/']));
  for (const m of MATERIALS) add('gear', '재료', m.id, m.name, { icon: m.icon, item: m.id }, own([m.id], ['data/materials/', 'balance/items#']));
  rest('gear', '장비 공통', GEAR, 2, 'i-guard');
  rest('gear', '대장장이·설계도', ['balance/items#smith/', 'balance/items#blueprint/'], 2, 'i-practice');

  // ── 진화체 ──
  const FORM = ['data/evolution/forms#', 'data/evolution/uniques#forms/', 'data/evolution/releases#', 'data/evolution/formBlocks#', 'balance/evoUniques#evoUniques/forms/', 'data/extraFx#forms/'];
  for (const f of FORM_TABLE) add('form', `${f.tier}단계${f.hidden ? ' 히든' : ''}`, f.id, idName(f.id) ?? '', { icon: 'i-dex' }, own([f.id], FORM), { kind: 'form', ref: f.id });
  for (const t of TRANSCENDENTS) add('form', '초월자', t.id, t.name, { art: (t as { art?: string }).art, icon: 'i-dex' }, own([t.id], ['data/transcendents/', 'balance/transcend#transcendentKits/']));
  rest('form', '진화·성장 공통', ['balance/evolution#stats/', 'balance/evolution#evolution/', 'balance/evolution#statConvert', 'balance/evolution#evoAbilityCaps', 'balance/evolution#ascension', 'balance/transcend#', 'data/evolution/uniques#elementCommon/', 'data/evolution/releases#', 'data/evolution/cutscene#'], 2, 'i-dex');

  // ── 스킬 블록 ──
  for (const t of TRAITS) if (t.kind === 'skill') add('block', '속성 블록', t.id, idName(t.id) ?? t.id, { icon: 'i-attack' }, own([t.id], ['data/traits/']));
  for (const e of ELEMENTS) add('block', '진화체 고유 블록', `phys-${e.id}`, [names((fc) => physBlockName(e.id, fc.id) ?? ''), `${names((fc) => elementName(e.id, fc.id))} 물리 진화체 블록`].filter(Boolean).join(' · '), { icon: 'i-basic' }, own([e.id], ['data/evolution/physBlocks#', 'balance/combat#physBlocks/']));
  rest('block', '고유 블록 이름', ['data/evolution/formBlocks#'], 2, 'i-basic');
  rest('block', '고유 블록 공통', ['balance/combat#physBlocks/', 'data/evolution/physBlocks#'], 2, 'i-basic');
  rest('block', '블록·해방 공통', ['balance/combat#blockPool/', 'balance/combat#combat/', 'balance/combat#liberation/', 'balance/combat#elements/', 'balance/evolution#absorb/'], 2, 'i-attack');
  for (const f of FACTIONS) add('block', '블록 계열', `fam-${f.id}`, `${f.name} 블록 계열`, { icon: 'i-attack' }, leaves.filter((l) => l.tree === `data/factions/${f.id}` && (l.segs[0] === 'families' || /BlockName|chainName|roleNames|basicSkillName/.test(l.segs[0]!))));

  // ── 특성 ──
  for (const t of DETACH_TRAITS) add('trait', `뽑기 특성 ${t.tier}티어`, t.id, t.name, { icon: 'i-slot' }, own([t.id], ['data/traitShop/', 'balance/economy#traitShop/']), { kind: 'trait', ref: t.id });
  for (const c of TRAIT_POOL_CELLS) for (const id of c.traits) {
    const d = traitPoolDef(id);
    if (d && !items.some((x) => x.id === `trait:p-${id}`)) add('trait', '4단계 특성', `p-${id}`, d.name, { icon: 'i-slot' }, own([id], ['data/evolution/traitPool4#traits/', 'balance/evolution#trait4/']), { kind: 'pool', ref: id });
  }
  for (const id of new Set(leaves.filter((l) => l.tree === 'balance/evoUniques' && l.segs[1] === 'traits').map((l) => l.segs[2]!))) add('trait', '진화체 한 줄 특성', `u-${id}`, idName(id) ?? '한 줄 특성', { icon: 'i-slot' }, own([id], ['balance/evoUniques#evoUniques/traits/', 'data/evolution/uniques#traits/']));
  for (const t of TRAITS) if (t.kind !== 'skill') add('trait', '패시브', t.id, idName(t.id) ?? t.id, { icon: 'i-slot' }, own([t.id], ['data/traits/']));
  rest('trait', '특성 공통', ['balance/economy#traitEnhance/', 'balance/evolution#trait4/', 'balance/evolution#abilities/', 'balance/evolution#abilitySlots/', 'balance/evolution#abilityGain/', 'data/evolution/abilities#', 'data/evolution/uniques#traits/'], 2, 'i-slot');

  // ── 펫 ──
  for (const p of PETS) if (!hiddenPets.has(p.id)) add('pet', '펫', p.id, idName(p.id) ?? '', { art: p.art, icon: 'i-care-pet' }, own([p.id], ['data/pets/', 'balance/items#pets/', 'data/factions/', 'data/extraFx#pets/']), { kind: 'pet', ref: p.id });
  rest('pet', '펫 공통', ['balance/items#pets/'], 2, 'i-care-pet');

  // ── 칭호 ──
  for (const t of TITLES) add('title', '칭호', t.id, names((fc) => titleName(t, fc.id)), { icon: 'i-title' }, own([t.id], ['data/titles/']));

  // ── 각인석·무기 ──
  for (const e of ENGRAVE_EFFECTS) add('weapon', '각인석', e, engraveLabel(e), { icon: 'i-rare', item: engraveId(e, 'rare') }, leaves.filter((l) => l.path.startsWith(pathOf('balance/items', ['weapon', 'engrave', e]))), { kind: 'engrave', ref: e }, '각인석은 종류가 곧 효과 하나라 옵션을 넣고 뺄 수 없습니다. 수치만 고칠 수 있습니다.');
  rest('weapon', '무기 공통', ['balance/items#weapon/'], 2, 'i-practice');
  add('weapon', '이름', 'names', '무기 이름', { icon: 'i-basic' }, leaves.filter((l) => /^data\/factions\//.test(l.tree) && /^weapon|refineStone/.test(l.segs[0]!)));

  // ── 상점 가격: 파는 물건마다 값·설명·파는 값 한 카드 ──
  const SHOP = ['balance/confirmed#shop/', 'balance/economy#', 'balance/nest#nest/medicinePrices', 'balance/nest#nest/foods/', 'balance/combat#battleItems/', 'balance/adventure#tileVariants/events/merchant/', 'data/items/', 'data/foods/names#', 'data/shop/'];
  for (const f of FOOD_IDS) add('shop', '음식', `food-${f}`, idName(`food-${f}`) ?? f, { icon: 'i-hunger', food: f }, own([f, `food-${f}`], SHOP), { kind: 'item', ref: `food-${f}` });
  const sold = new Set<string>([...CONSUMABLE_IDS, ...BATTLE_ITEM_IDS, ...SORTIE_IDS, ...EV_ITEM_IDS, ...GOLD_ITEMS.filter((g) => g.kind !== 'food').map((g) => g.id)].filter((id) => !id.startsWith('food-') && !id.startsWith('w-')));
  for (const id of sold) add('shop', '소모품·상점 물건', id, idName(id) ?? '상점 물건', { icon: 'i-shelf', item: id }, own([id], [...SHOP, 'balance/items#smith/']), { kind: 'item', ref: id });
  for (const w of WANDERER_ITEMS) add('shop', `우라하라 · ${WANDERER_GRADE_NAMES[w.grade]}`, w.id, idName(w.id) ?? '', { icon: 'i-shelf', item: w.item ?? w.id, food: w.kind === 'food' ? w.food : undefined }, own([w.id], ['balance/economy#wanderer/', 'data/shop/wanderer#', 'data/items/']), { kind: 'wanderer', ref: w.id });
  rest('shop', '뽑기', ['balance/economy#gacha/', 'balance/adventure#tileDraw/'], 2, 'i-rare');
  rest('shop', '파는 값', ['balance/economy#sell/', 'balance/items#gear/shopPrice', 'balance/items#gear/sellLegendary'], 1, 'i-shelf');
  rest('shop', '우라하라 공통', ['balance/economy#wanderer/', 'data/shop/wanderer#text'], 2, 'i-shelf');
  rest('shop', '상점 공통', ['balance/confirmed#shop/', 'balance/economy#jadeShop', 'balance/economy#evItems/', 'balance/economy#sortie', 'balance/combat#battleItems/', 'balance/adventure#tileVariants/events/merchant/', 'balance/nest#nest/medicinePrices'], 2, 'i-shelf');
  for (const c of COSMETIC_ITEMS) add('shop', '꾸밈', c.id, c.name, { icon: 'i-special' }, own([c.id], ['data/shop/items#cosmetics/']));

  // ── 드롭·확률: 확률·드롭·비중 칸을 어디 있든 모은다 ──
  const ODDS = /chance|drop|weight|grades$|odds|Table$|tiers$|foodRate/i;
  rest('drop', '드롭·확률', ['balance/'], 2, 'i-special', (l) => typeof l.base === 'number' && l.segs.some((s) => ODDS.test(s)));
  rest('drop', '사냥터', ['data/grounds/'], 2, 'i-special');

  // ── 적·스테이지 ──
  for (const c of CHAPTERS) for (const s of c.stages) add('foe', `${c.no}장 ${c.name}`, s.id, `${s.id} ${c.name}`, { art: `scene.chapter.${c.no}`, icon: 'i-risk' }, own([s.id], ['balance/adventure#adventure/']));
  for (const e of ENEMIES) if (!e.id.startsWith('test-')) add('foe', e.class === 'elite' ? '강적' : '일반 적', e.id, names((fc) => enemyDexName(e, fc.id)), { art: `enemy.${e.id}`, icon: 'i-risk' }, own([e.id], ['data/enemies/enemies#']));
  for (const b of BOSSES) add('foe', '보스', b.id, names((fc) => bossName(b.id, fc.id)), { art: `enemy.${b.id}`, icon: 'i-risk' }, own([b.id], ['data/bosses/']));
  for (const b of BOSS_RUSH) add('foe', '보스전', b.id, names((fc) => bossRushDisplayName(b.id, fc.id)), { art: `enemy.${b.id}`, icon: 'i-risk' }, own([b.id], ['data/bossRush/', 'balance/combat#foeLeaning/', 'balance/adventure#']));
  for (const h of RANK_HOLDERS) add('foe', '번호 쟁탈전', h.id, `${h.rank}번 ${names((fc) => (typeof h.name === 'string' ? h.name : (h.name as Record<string, string>)[fc.id] ?? (h.name as Record<string, string>)['*'] ?? ''))}`, { art: `enemy.${h.id}`, icon: 'i-risk' }, own([h.id], ['data/ranks/']));
  for (const r of RAIDS) add('foe', '토벌전', r.id, idName(r.id) ?? '토벌전 작전', { icon: 'i-risk' }, own([r.id], ['data/raids/', 'balance/adventure#specialDungeon/', 'data/factions/']));
  for (const g of GROUNDS) add('foe', '사냥터', g.id, idName(g.id) ?? '사냥터', { icon: 'i-tile-combo' }, own([g.id], ['data/grounds/', 'data/factions/']));
  rest('foe', '쟁탈전 규칙', ['data/ranks/'], 2, 'i-risk');
  rest('foe', '모험·난이도 공통', ['balance/adventure#'], 2, 'i-tile-combo');
  rest('foe', '적 공통', ['balance/combat#specialEnemies/', 'balance/combat#foeExecute/', 'balance/combat#foeLeaning/', 'balance/combat#boss/', 'data/enemies/', 'data/raids/', 'data/maze/', 'data/adventure/'], 2, 'i-risk');

  // ── 문구: 화면에 나오는 글 전부 ──
  const isText = (l: Leaf): boolean => typeof l.base === 'string';
  const TEXT: [string, string, number][] = [
    ['대사', 'data/tutorial/', 2], ['안내·도움말', 'data/help/', 2], ['안내·도움말', 'data/tutorials/', 2], ['물건 이름·설명', 'data/items/', 1], ['물건 이름·설명', 'data/foods/', 1], ['물건 이름·설명', 'data/shop/blurbs#', 2],
    ['종족마다 다른 글', 'data/factions/', 1], ['모험', 'data/adventure/', 2], ['모험', 'data/maze/', 2], ['모험', 'data/tiles/', 1], ['장면', 'data/evolution/cutscene#', 1], ['전투', 'data/statusMarks#', 1], ['장면', 'data/rooms/', 1],
  ];
  for (const [g, w, d] of TEXT) rest('text', g, [w], d, 'i-basic', isText);
  rest('text', '그 밖의 글', ['data/'], 1, 'i-basic', (l) => isText(l) && !used.get('title')?.has(l.path));

  rest('rest', '모든 수치·글', ['balance/', 'data/'], 2, 'i-practice');
  for (const it of items) if (it.cat === 'rest') it.group = TREE_NAMES.find(([re]) => re.test(it.leaves[0]!.tree))?.[1] ?? '그 밖의 데이터';
  // 같은 묶음끼리 모으고(처음 나온 순서), 한 묶음에서 이름이 같은 물건은 번호를 붙인다
  const order = new Map<string, number>();
  const twins = new Map<string, Item[]>();
  for (const it of items) {
    const g = `${it.cat}|${it.group}`;
    if (!order.has(g)) order.set(g, order.size);
    (twins.get(`${g}|${it.name}`) ?? twins.set(`${g}|${it.name}`, []).get(`${g}|${it.name}`)!).push(it);
  }
  for (const same of twins.values()) if (same.length > 1) same.forEach((it, i) => { it.name = `${it.name} ${i + 1}`; });
  items.sort((a, b) => order.get(`${a.cat}|${a.group}`)! - order.get(`${b.cat}|${b.group}`)!);
  return { items, leaves, byPath };
}

function engraveLabel(e: string): string {
  const stone = engraveId(e as Parameters<typeof engraveId>[0], 'rare');
  return `각인석 · ${names((fc) => engraveEffectText(stone, fc.id).replace(/\s*[+−-][\d.]+(%p?)?$/, ''))}`;
}

/** 파일 하나의 부르는 이름 */
const TREE_NAMES: [RegExp, string][] = [
  [/^balance\/adventure$/, '모험·탑·던전 수치'], [/^balance\/combat$/, '전투 수치'], [/^balance\/confirmed$/, '기본 규칙 수치'], [/^balance\/economy$/, '돈·상점 수치'], [/^balance\/evoUniques$/, '진화체 고유 능력 수치'],
  [/^balance\/evolution$/, '성장·진화 수치'], [/^balance\/items$/, '펫·장비·무기 수치'], [/^balance\/nest$/, '둥지·돌봄·수련 수치'], [/^balance\/transcend$/, '붕옥·초월자 수치'],
  [/^data\/factions\//, '종족 설정'], [/^data\/enemies\//, '적 데이터'], [/^data\/(adventure|maze|tiles|grounds)/, '모험 데이터'], [/^data\/evolution\//, '진화 데이터'], [/^data\/(help|tutorial)/, '안내 글'],
  [/^data\/shop\//, '상점 데이터'], [/^data\/(foods|items)\//, '물건 데이터'], [/^data\/(boss|raids|ranks)/, '보스·쟁탈전 데이터'], [/^data\/titles/, '칭호 데이터'],
];

const sizes = new Map<string, { size: number; pair: boolean }>();
/** 목록 칸이 몇 개짜리인지 (순서 이름 짓기) */
function sizeOf(path: string): { size: number; pair: boolean } {
  const hit = sizes.get(path);
  if (hit) return hit;
  const i = path.indexOf('#');
  let node: unknown = PATCH_TREES.get(path.slice(0, i));
  for (const s of path.slice(i + 1).split('/').filter(Boolean).map((x) => x.replace(/~1/g, '/').replace(/~0/g, '~'))) {
    if (!node || typeof node !== 'object') break;
    node = Array.isArray(node) && s.startsWith('@') ? node.find((x) => (x as { id?: string } | null)?.id === s.slice(1)) : (node as Record<string, unknown>)[s];
  }
  const a = Array.isArray(node) ? node : [];
  const out = { size: a.length, pair: a.length === 2 && typeof a[0] === 'number' && typeof a[1] === 'number' && a[0] <= a[1] };
  sizes.set(path, out);
  return out;
}

/** 물건 카드의 칸들: 물건 이름 뒤쪽 경로로 이름을 짓고, 같은 이름·같은 글(또는 같은 가격)은 한 칸으로 합친다 */
export function fieldsOf(it: Item): Field[] {
  // 화면 글은 자리마다 한 칸 — 카드(uiCard.ts)가 '모두 바꾸기'로 묶는다
  if (it.screens) return it.leaves.map((leaf) => ({ name: '글', head: '', leaf, paths: [leaf.path], advanced: false }));
  const ref = it.id.slice(it.id.indexOf(':') + 1).replace(/^(phys|u|p|fam)-/, '');
  const ids = new Set([ref, ref.replace(/^food-/, ''), it.auto?.ref ?? ref]);
  const out: Field[] = [];
  const linked = new Map<string, Field>();
  const depth = ref.includes('#') ? ref.split('#')[1]!.split('/').length : 0;
  for (const leaf of it.leaves) {
    if (isFxList(leaf.base)) {
      out.unshift({ name: '옵션', head: '', leaf, paths: [leaf.path], advanced: false });
      continue;
    }
    const segs = leaf.segs.map((_, i) => segName(leaf, i, sizeOf));
    const at = leaf.segs.findIndex((s) => ids.has(strip(s)));
    const root = depth && at < 0 ? depth : at + 1;
    // 물건 id 가 맨 끝이면(가격표) 표 이름이 곧 칸 이름, 아니면 id 뒤쪽. 밸런스 쪽 중간 칸은 앞 이름을 붙인다
    let parts = at === leaf.segs.length - 1 ? segs.slice(Math.max(0, at - 2), at) : segs.slice(root);
    const between = at > 0 && at < leaf.segs.length - 1 && !leaf.segs[at]!.startsWith('@') ? segs.slice(Math.max(1, at - 1), at) : [];
    parts = [...between, ...parts];
    const unknown = parts.some((p) => p.unknown) || typeof leaf.base === 'boolean';
    const texts = parts.map((p) => p.text).filter((t, i, a) => t && t !== a[i - 1]);
    const name = texts.pop() ?? (typeof leaf.base === 'string' ? '글' : '값');
    const f: Field = { name, head: texts.join(' · '), leaf, paths: [leaf.path], advanced: unknown };
    const linkKey = typeof leaf.base === 'string' ? `t|${leaf.key === '*' ? '' : ''}${leaf.base}` : /price|가격/i.test(`${leaf.key} ${name} ${f.head}`) ? `n|${leaf.base}` : null;
    const twin = linkKey && !depth ? linked.get(linkKey) : undefined;
    if (twin && typeof twin.leaf.base === typeof leaf.base) {
      twin.paths.push(leaf.path);
      if (typeof leaf.base === 'number') Object.assign(twin, { name: '가격', head: '' }); // 상점·상인 등 여러 곳의 같은 값
      continue;
    }
    if (linkKey) linked.set(linkKey, f);
    out.push(f);
  }
  // 이름이 겹치는 칸(보통·어려움 스테이지처럼 다른 표의 같은 칸)은 물건 앞쪽 표 이름을 붙여 가른다
  const seen = new Map<string, Field[]>();
  for (const f of out) (seen.get(`${f.head}|${f.name}`) ?? seen.set(`${f.head}|${f.name}`, []).get(`${f.head}|${f.name}`)!).push(f);
  for (const same of seen.values()) if (same.length > 1) for (const f of same) {
    const at = f.leaf.segs.findIndex((s) => ids.has(strip(s)));
    const from = at > 0 ? segName(f.leaf, at - 1, sizeOf).text : '';
    if (from && !f.head.startsWith(from)) f.head = [from, f.head].filter(Boolean).join(' · ');
  }
  return out;
}

const fold = (s: string): string => s.replace(/\s+/g, '').toLowerCase();
/** 검색: 이름 · 묶음 · 칸 이름 · 지금 글 */
export function searchText(it: Item): string {
  return fold([it.name, it.group, ...(it.screens ?? []), ...it.leaves.filter((l) => typeof l.base === 'string').map((l) => l.base as string)].join(' '));
}
export const matches = (hay: string, q: string): boolean => q.trim().split(/\s+/).every((w) => hay.includes(fold(w)));
