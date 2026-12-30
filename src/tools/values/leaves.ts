// 고칠 수 있는 칸 전부 (C.976, GDD 17-5): 게임이 읽는 값 나무(PATCH_TREES)에서 자동으로 모은다. 손으로 적은 목록은 없다 —
// 새 장비·블록·적이 데이터에 생기면 다음 배포 때 저절로 나온다. 고치면 안 되는 것(이어 주는 이름표·그림 자리·개발 메모)만 규칙으로 뺀다.
import { PATCH_RAW, PATCH_TREES } from '../../config/patch/runtime';
import { FACTIONS } from '../../data/factions';
import { pathOf, walkTree, type PatchValue } from '../../config/patch/core';

export interface Leaf {
  path: string;
  tree: string;
  segs: string[];
  /** 마지막 칸 이름 */
  key: string;
  base: PatchValue;
}

/** 글은 화면에 나오는 것만: 한글이 들었거나, 늘 화면 글인 칸 */
const TEXT_KEYS = new Set(['name', 'name4', 'short', 'abbr', 'title', 'body', 'text', 'description', 'releaseDescription', 'proc', 'label', 'tagline', 'desc']);
/** 개발 메모 */
const MEMO = /^_|^(note|about|concept|nature|when|resultNote)$|Note$|^_comment/;
/** 그림·이펙트·자리 자료 — 그림·배치 도구 몫. 안의 글(물건 이름)은 남긴다 */
const ART_BOX = new Set(['pixelFx', 'birthFx', 'evolveFx', 'layout', 'floor', 'characterFoot', 'bg', 'boxes', 'centers', 'places', 'place', 'bodyForms', 'weaponFormArt', 'byBody', 'motion', 'glitch', 'anchor', 'formLooks', 'skinColors', 'worldmap', 'market', 'room', 'art', 'hair', 'look']);
const ART_TREE = /^data\/(rooms\/|pets\/(place|cardFit)$|enemies\/(eliteHeavyFx|bodies|eliteBodies)$|weapons\/parts$|blockArt(Map)?$|evolution\/\w+Profiles$)/;
/** 툴·점검이 쓰는 값: 게임에 안 보인다 */
const DEV_BOX = new Set(['testMode', 'evoProfile', 'analysis', 'ladder', 'storyGuard', 'storyTarget', 'legacySplit', 'provisional', 'testOnly', 'snackFoodPerRunGuard', 'curves', 'leans', 'evoInvest', 'guardByKey']);
const REF_KEYS = new Set(['id', 'kind', 'icon', 'no', 'order', 'tier', 'unlockTierIndex', 'category', 'noValue', 'grid']);

const FACTION_IDS = new Set(FACTIONS.map((f) => f.id));
const HANGUL = /[가-힣]/;

export function editable(tree: string, segs: readonly string[], v: PatchValue): boolean {
  const key = segs[segs.length - 1]!;
  if (segs.some((s) => MEMO.test(s) || DEV_BOX.has(s))) return false;
  if (typeof v === 'string') {
    if (REF_KEYS.has(key)) return false;
    const last = key === '*' || FACTION_IDS.has(key) || /^\d+$/.test(key) ? segs[segs.length - 2] : key;
    return HANGUL.test(v) || (TEXT_KEYS.has(last ?? '') && !/^[a-z]+([-:.][\w-]+)*$/.test(v));
  }
  if (ART_TREE.test(tree) || segs.some((s) => ART_BOX.has(s)) || REF_KEYS.has(key)) return false;
  return true;
}

export function collectLeaves(trees: ReadonlyMap<string, unknown> = PATCH_TREES, raw: ReadonlyMap<string, string> = PATCH_RAW): Leaf[] {
  const out: Leaf[] = [];
  for (const [tree, root] of trees) walkTree(raw.has(tree) ? JSON.parse(raw.get(tree)!) : root, (segs, base) => {
    if (editable(tree, segs, base)) out.push({ path: pathOf(tree, segs), tree, segs, key: segs[segs.length - 1]!, base });
  });
  return out;
}

/** 모든 데이터를 불러온다 (나무 등록) — 편집기·검사가 맨 먼저 부른다 */
export async function loadAllTrees(): Promise<void> {
  await import('../../config/balance');
  import.meta.glob(['/src/data/**/*.json', '!/src/data/art/**', '!/src/data/**/*Profiles.json'], { eager: true });
}
