// '화면 글' 분류 (C.979, GDD 17-5): 코드에 적힌 화면 글(버튼·안내·알림)을 물건 목록에 넣는다. 목록은 빌드가 코드에서 찾아 준다(scripts/patch/uiText).
// 똑같은 글은 한 물건 — 카드에서 '모두 바꾸기'와 '한 곳만'을 고른다.
import { textPath } from '../../config/patch/uiTextCore';
import type { Catalog, Item } from './catalog';
import type { Leaf } from './leaves';

export interface UiTexts { files: Record<string, [base: string, nth: number][]>; reserved: string[] }

/** 파일 → 어느 화면. 위에서부터 처음 맞는 것. 새 파일은 '그 밖의 화면'에 저절로 들어간다 */
const SCREENS: readonly [RegExp, string][] = [
  [/^ui\/(battle\/|battle|duelRuleText)|^ui\/bha\/(battle|v2\/battle|statusMarks|libReady|turnGate)|^engine\/combat\/|^ui\/app\/battle/, '전투'],
  [/^ui\/(absorb|buildPanel|autoAbsorb)|^engine\/absorb/, '블록 흡수'],
  [/^ui\/(shopView|marketView)|^shop$|^data\/(shop|economy)\/|^ui\/bha\/costCards/, '상점'],
  [/^ui\/gacha|^gachaDraw|^engine\/gachaTier/, '뽑기'],
  [/^ui\/(smithView)|^smith$|^engine\/blueprint/, '대장장이'],
  [/^ui\/(engrave|weapon)|^weapon$/, '무기'],
  [/^ui\/(equipView|gearCompare|legendGear)/, '장비'],
  [/^ui\/(lcd\/|evItem)|^(inventory|sell|foodText)$|^ui\/bha\/(itemUi|healBag|bulkEnhance|enhancePopup|evChips)|^data\/materials/, '가방·물건'],
  [/^ui\/(petView|petTraitPick)|^ui\/bha\/pet/, '펫'],
  [/^ui\/hogyoku|^data\/hogyoku/, '붕옥·초월자'],
  [/^ui\/(rankView|app\/rank)/, '번호 쟁탈전'],
  [/^ui\/(specialDungeon|app\/special)/, '던전·보스전'],
  [/^ui\/tower/, '탑'],
  [/^ui\/training|^ui\/practice/, '수련'],
  [/^ui\/rebirth/, '환생'],
  [/^ui\/(evolution|breakthrough|trait|labels|uniqueText|identity|evoInvest|app\/growth)|^engine\/(evolution|traitShop|gender)|^data\/evolution|^ui\/bha\/(growthLogic|combatPower|changeNote)|^statDisplay/, '성장·진화·특성'],
  [/^ui\/(adventureHub|chapterMap|planView|tile|depart|sortie|expedition|resultView|rewardItems|worldMap|idleView|app\/(adventure|expedition))|^ui\/bha\/(road|maze|walk|lapEnd|lapItem|tile|depart|expedition|rewardGrid)|^engine\/(expedition|sortie)|^(tilePresets)$|^game\/tiles/, '모험'],
  [/^ui\/(dexView|enemyDex|enemyFaces|bookView|galleryView|titleDex|photoView)|^titleText|^engine\/(dexSort|gallery)|^data\/dexRewards|^ui\/bha\/(dexGrid|photo)/, '도감·칭호·앨범'],
  [/^ui\/bha\/(skinPick|tamago|deviceCards)|^data\/skins|^engine\/skinLock/, '꾸미기'],
  [/^ui\/(helpView|guideView|tutorial|actGuide|app\/(guides|recover|tutorialSkip))|^data\/help|^engine\/unlocks/, '안내·도움말'],
  [/^ui\/(settingsView|shortcutMap|viewScale|installView|updateBanner|warning)|^data\/audio/, '설정·알림'],
  [/^ui\/(cloudView|backupView|slotView|startView|bootView|tabBlocked|characterPicker|birthFx|app\/(cloud|boot|title|save))|^(cloudSave|saveBackup|saveSlots)$|^engine\/playerName/, '시작·저장·계정'],
  [/^ui\/(roomView|spaView|app\/home)|^home$|^engine\/nest|^ui\/bha\/(room|nest|status|dock|corner)/, '홈'],
];
export const OTHER_SCREEN = '그 밖의 화면';
export const screenOf = (file: string): string => SCREENS.find(([re]) => re.test(file))?.[1] ?? OTHER_SCREEN;
export const SCREEN_ORDER: readonly string[] = [...new Set(['홈', '가방·물건', '전투', '상점', '모험', ...SCREENS.map(([, n]) => n), OTHER_SCREEN])];

const short = (s: string): string => {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length > 60 ? `${t.slice(0, 60)}…` : t;
};
const MANY = '여러 화면에 같이 나오는 글';

/** 목록에 화면 글을 더한다 */
export function addUiTexts(c: Catalog, texts: UiTexts): void {
  const box = new Map<string, Leaf[]>();
  for (const [file, list] of Object.entries(texts.files)) for (const [base, nth] of list) {
    const path = textPath(file, base, nth);
    const leaf: Leaf = { path, tree: `text/${file}`, segs: nth > 1 ? [base, String(nth)] : [base], key: 'text', base };
    c.leaves.push(leaf);
    c.byPath.set(path, leaf);
    (box.get(base) ?? box.set(base, []).get(base)!).push(leaf);
  }
  const items: Item[] = [...box].map(([base, leaves]) => {
    const screens = [...new Set(leaves.map(leafScreen))].sort((a, b) => SCREEN_ORDER.indexOf(a) - SCREEN_ORDER.indexOf(b));
    return { id: `ui:${base}`, cat: 'text', group: `화면 글 · ${screens.length > 1 ? MANY : screens[0]!}`, name: short(base), art: { icon: 'i-basic' }, leaves, screens };
  });
  const rank = (it: Item): number => (it.screens!.length > 1 ? -1 : SCREEN_ORDER.indexOf(it.screens![0]!));
  items.sort((a, b) => rank(a) - rank(b));
  // '문구' 분류 맨 앞에
  const at = c.items.findIndex((it) => it.cat === 'text');
  c.items.splice(at < 0 ? c.items.length : at, 0, ...items);
}
export const leafScreen = (l: Leaf): string => screenOf(l.tree.slice(5));
export const isUiItem = (it: Item): boolean => it.id.startsWith('ui:');
/** '한 곳만' 고를 때 자리 이름: 화면 이름 + 그 화면에서 몇 번째 */
export function placeNames(it: Item): string[] {
  const n = new Map<string, number>();
  const all = it.leaves.map(leafScreen);
  return all.map((s) => {
    const k = (n.get(s) ?? 0) + 1;
    n.set(s, k);
    return all.filter((x) => x === s).length > 1 ? `${s} ${k}번째 자리` : s;
  });
}
