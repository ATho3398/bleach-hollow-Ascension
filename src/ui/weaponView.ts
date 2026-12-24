// 가방 '무기' 탭 (GDD 9-1 v6.297, C.595 — 사용자 2026-12-01 "무기 눌렀을 떄 관련 새 창 뜨는게 아니라, 장비 앞에 무기 탭 따로 만들어 …
// 손잡이, 코등이, 칼날, 각인 이렇게 4개로 나누고, 붕옥처럼 칼 이미지에 4개 칸 딱딱 띄우고, 그거 하나씩 눌러서 세부 사항 볼 수 있게").
// 배치 = L3 (C.730, 사용자 2026-12-08 결정 'B 메인 + A 상세 팝업', docs/layouts/README.md): 메인 = 위 부위 카드 4장 + 지시선 · 가로 칼 · 오른쪽 아래 이름·부위 합 ·
// 맨 아래 무기 능력 칸(늘 보임, C.648) / 카드·칼 부위를 누르면 가운데 팝업(왼쪽 = 그 부위 확대, 오른쪽 = 단계 칸·지금→다음·비용·[강화], 각인은 각인석 칸 3개).
// 종족 무관 — 무기·부위·재화 이름은 종족 설정 weaponName·weaponParts·refineStoneName, 계산은 engine/weapon.ts, 기록은 src/weapon.ts.
// 무기 그림 = 임시 실루엣(SVG, 토큰 색) — 정식 그림은 사용자·픽셀FX 대기.
import { mainShareNote } from '../blockShares';
import { numText } from '../numText';
import { moreHint } from './bha/itemUi';
import { BALANCE } from '../config/balance';
import { fixParticles } from '../engine/josa';
import { statName } from '../data/elements';
import { getFaction } from '../data/factions';
import type { FactionConfig } from '../engine/faction';
import { combatEvolutionOf } from '../engine/evolution';
import { ENGRAVE_SLOTS, weaponCostBetween, weaponEnhanceCost, weaponMaxReachable, weaponPartStats, WEAPON_PARTS, WEAPON_SPOTS, type WeaponPart, type WeaponSpot } from '../engine/weapon';
import { statConvertNote } from '../home';
import type { SaveData } from '../game';
import { enhanceWeapon, enhanceWeaponTo, engraveFillText, engraveGradeName, engraveName, engraveOrder, setEngrave, weaponKeysOf, weaponPartText, withWeapon, WEAPON_MAX_LEVEL } from '../weapon';
import { evoInvestNowOf } from './evoInvest';
import { appendTextLines, evoUniqueLines } from './evolutionPanel';
import { button, h, icon, seg } from './bha/dom';
import { registerLayer } from './bha/overlayHost';
import { showToast } from './bha/nest';
import { pickDialog } from './pickDialog';
import { elbowLine } from './bha/elbowLine';
import { artSrc } from './bha/artIcon';
import { bulkEnhanceDialog } from './bha/bulkEnhance';
import { costChip, enhanceInfoBox, openEnhancePopup, stepBox, type EnhancePopup } from './bha/enhancePopup';
import { iconArt } from './bha/itemUi';
import { WEAPON_KINDS } from '../data/art/rig/pose';
import katanaArtRaw from '../data/art/katanaArt.json';
import { BUILTIN, bladeOptions, keptRuns, partFiles, partPlace, type WeaponLook } from '../engine/weaponLook';
import { isTestMode, testWeaponLook } from './testMode';
import { openWeaponLookDialog } from './weaponLookDialog';

/** 무기 형태 변경 (C.924)을 적용할 조합: 칼 스킨이거나 무기 스킨이 없을 때만 — 칼이 아닌 무기 스킨(나뭇가지)을 들었으면 null */
const formLookOf = (save: Pick<SaveData, 'weaponSkin'>): WeaponLook | null => (hasBlade(save) ? testWeaponLook() : null);
const hasBlade = (save: Pick<SaveData, 'weaponSkin'>): boolean => WEAPON_KINDS.find((w) => w.id === save.weaponSkin)?.blade ?? true;

const WX = BALANCE.provisional.weapon;

/** 무기 그림 (임시 실루엣) — 가로로 누운 칼(L3 B안, C.730 사용자 2026-12-08 결정 '칼을 가로로 크게').
 *  칼 축 = y 0 위 가로선, x = 축 위 거리 t (손잡이 끝 0 → 칼끝 121). 반폭은 옛 대각선 칼과 같은 값 */
const VB = { x: -4, y: -10, w: 128, h: 20 };
/** 부위 → 칼 축 위 거리 t (지시선이 닿는 점 · 팝업 확대 가운데) */
const PART_T: Record<WeaponSpot, number> = { handle: 18, guard: 36, blade: 70, engrave: 96 };
/** 칼에서 누를 수 있는 부위 영역(축 t0~t1, 반폭) — 각인 무늬는 칼날 끝쪽 위 */
const PART_ZONE: Record<WeaponSpot, [number, number, number]> = { handle: [0, 34.5, 4], guard: [34.5, 41.5, 9], blade: [41.5, 89, 4], engrave: [89, 102, 4] };
/** 부위 카드 가운데 x(필드 폭 %) — 손잡이·코등이가 가까워 카드끼리 안 겹치게 벌리고, 지시선은 가로 → 세로로 꺾여 부위에 닿는다 */
const CARD_X: Record<WeaponSpot, number> = { handle: 11, guard: 30.5, blade: 56, engrave: 80.5 };
/** 필드 안 칼 상자(필드 폭·높이 %, px) — CSS .bha-wpsword 와 같은 값 */
const SWORD_BOX = { left: 2, width: 93 };
/** 팝업 확대: 정사각 보기 칸 한 변(축 단위) — 긴 칼날은 덜, 작은 코등이·각인은 더 당긴다 · 기울기(도) */
const ZOOM: Record<WeaponSpot, { t: number; span: number }> = { handle: { t: 18, span: 58 }, guard: { t: 36, span: 42 }, blade: { t: 80, span: 91 }, engrave: { t: 96, span: 42 } };
const ZOOM_TILT = -27;
/** 부위 그림 키 (C.759): `public/art/weapon-<부위>.png` 가 있으면 팝업 확대 칸에 칼 실루엣 대신 그 도트 그림(정면도)을 띄운다.
 *  코등이 = 기본 코등이(코등이 번호 1, docs/design/tsuba — 사용자 2026-12-08 "기본 코등이는 무기 코등이 상세칸에 넣어라").
 *  메인 칼 그림은 옆모습(코등이 = 세로 타원)이라 정면도를 쓰지 않는다 */
export const PART_ART_KEY: Record<WeaponSpot, string> = { handle: 'weapon.handle', guard: 'weapon.guard', blade: 'weapon.blade', engrave: 'weapon.engrave' };
/** 부위 그림 키 (C.761): 종족 설정 weaponPartArt 에 그 부위 키가 있으면 그것(칼날 = 사신 먹색 · 호로 흰 칼날, 손잡이 = 쓰카(C.767) — 45° 대각선 판), 없으면 공용 키 */
export function partArtKey(faction: Pick<FactionConfig, 'weaponPartArt'> & Partial<Pick<FactionConfig, 'weaponFormArt'>>, p: WeaponSpot, formId?: string | null): string {
  if (p === 'blade' && formId) { const f = faction.weaponFormArt?.[formId]; if (f) return f.blade; }
  return faction.weaponPartArt?.[p] ?? PART_ART_KEY[p];
}
/** 무기 형태 변경 (C.924, 테스트 모드): 고른 부품의 확대 칸 그림 키 — 고른 게 없으면 null(원래 규칙) */
export function lookPartArtKey(look: WeaponLook | null, p: WeaponSpot): string | null {
  if (!look) return null;
  if (p === 'blade') return look.blade ? bladeOptions().find((b) => b.id === look.blade)?.blade ?? null : null;
  if (p === 'guard' || p === 'handle') return look[p] !== BUILTIN ? partFiles(p).find((f) => f.id === look[p])?.art ?? null : null;
  return null;
}
/** 메인 칼 그림 키 + 무기 형태 변경 (C.924): 테스트 모드에서 칼날을 골랐으면 그 칼 그림 */
export function lookMainArtKey(faction: Pick<FactionConfig, 'weaponArt'> & Partial<Pick<FactionConfig, 'weaponFormArt'>>, formId: string | null, look: WeaponLook | null): string | undefined {
  const b = look?.blade ? bladeOptions().find((o) => o.id === look.blade) : undefined;
  return b?.katana || mainArtKey(faction, formId);
}
/** 칼 그림 층 (C.924): 칼 그림에서 남길 구간만 보이고(clip-path), 고른 코등이·손잡이 그림을 부착 자리(parts.json anchor)에 얹는다.
 *  첫 층이 상자 크기를 정하고(흐름 안), 나머지는 상자 위 절대 자리 — 좌표는 그림 크기 비율(%)이라 배율과 무관 */
export function katanaLayers(key: string, src: string, m: KatanaArtMeta, look: WeaponLook | null): HTMLElement[] {
  const img = (cls: string, s: string, art: string): HTMLImageElement => {
    const i = h('img', cls) as HTMLImageElement;
    i.alt = '';
    i.draggable = false;
    i.dataset.art = art;
    i.src = s;
    return i;
  };
  if (!look || (look.guard === BUILTIN && look.handle === BUILTIN)) return [img('bha-wpsword__img', src, key)];
  const out: HTMLElement[] = keptRuns(look, m.w).map(([a, b], n) => {
    const i = img(n === 0 ? 'bha-wpsword__img' : 'bha-wpsword__img bha-wpsword__img--layer', src, key);
    i.style.clipPath = `inset(0 ${((m.w - b) * 100) / m.w}% 0 ${(a * 100) / m.w}%)`;
    i.dataset.run = `${a}-${b}`;
    return i;
  });
  for (const part of ['handle', 'guard'] as const) {
    if (look[part] === BUILTIN) continue;
    const f = partFiles(part).find((o) => o.id === look[part]);
    const s = f ? artSrc(f.art) : null;
    if (!f || !s) continue;
    const i = img('bha-wpsword__part', s, f.art);
    i.dataset.part = part;
    const put = (): void => {
      const w = i.naturalWidth, ht = i.naturalHeight, at = partPlace(part, { w, h: ht }, m.axis, f);
      Object.assign(i.style, { left: `${(at.x * 100) / m.w}%`, top: `${(at.y * 100) / m.h}%`, width: `${(w * 100) / m.w}%`, height: `${(ht * 100) / m.h}%` });
    };
    if (i.complete && i.naturalWidth) put();
    else i.addEventListener('load', put);
    out.push(i);
  }
  return out;
}
/** 메인 칼 그림 키 (C.922): 지금 전투 진화체에 전용 칼(종족 설정 weaponFormArt)이 있으면 그 칼, 없으면 종족 기본 칼(weaponArt) */
export function mainArtKey(faction: Pick<FactionConfig, 'weaponArt'> & Partial<Pick<FactionConfig, 'weaponFormArt'>>, formId?: string | null): string | undefined {
  return (formId ? faction.weaponFormArt?.[formId]?.katana : undefined) ?? faction.weaponArt;
}
/** 부위 그림 반짝 연출 있음/없음 (C.786 — 한 곳에서 정함, 사용자 2026-12-10 "손잡이 아직도 반짝거리잖아" · "여기 코등이 반짝 어디감??"):
 *  true = 그 부위 그림 파일이 움직이는 PNG(반짝), false = 정지 그림. 화면은 그림 파일을 그대로 띄우고(위에 얹는 광택 CSS·캔버스 없음),
 *  tests/c786.test.ts 가 public/art 의 그림 파일이 이 값과 맞는지 확인한다(손잡이 = 정지 · 코등이·칼날 = 반짝) */
export const PART_GLINT: Record<WeaponSpot, boolean> = { handle: false, guard: true, blade: true, engrave: false };
/** 확대 칸 크기 규칙 (C.767, 사용자 2026-12-09 "칼날 너무 작고"): 그림은 칸 짧은 변의 이 비율 안에서 가장 큰 정수 배율.
 *  칼날·손잡이 대각선 판은 이 크기(칸의 85~90%)로 뽑은 큰 원본이라 1배, 코등이 정면도(64)는 3배(4배는 칸을 넘음) */
export const ZOOM_FILL = 0.9;
/** 도트 그림 정수 배율: 칸 안에 들어가는 가장 큰 정수 배, 최소 1 */
export function pixelScale(box: number, art: number): number {
  return art > 0 ? Math.max(1, Math.floor(box / art)) : 1;
}
/** 팝업 확대 칸 그림: 부위 그림 파일이 있으면 그 그림(픽셀 그대로·정수 배율), 없으면 칼 실루엣 확대 */
function partZoomArt(faction: Pick<FactionConfig, 'weaponPartArt' | 'weaponFormArt'>, p: WeaponSpot, pic: HTMLElement, formId: string | null, look: WeaponLook | null): Element {
  const key = lookPartArtKey(look, p) ?? partArtKey(faction, p, formId);
  const src = artSrc(key);
  if (!src) return weaponSilhouette({ zoom: p });
  const img = h('img', 'bha-wpzoom__img') as HTMLImageElement;
  img.alt = '';
  img.draggable = false;
  img.dataset.art = key;
  img.dataset.glint = PART_GLINT[p] ? '1' : '0';
  const fit = (): void => {
    const box = Math.floor(Math.min(pic.clientWidth, pic.clientHeight) * ZOOM_FILL);
    const k = pixelScale(box, Math.max(img.naturalWidth, img.naturalHeight));
    img.style.width = `${img.naturalWidth * k}px`;
    img.style.height = `${img.naturalHeight * k}px`;
  };
  img.addEventListener('load', () => requestAnimationFrame(fit));
  img.src = src;
  return img;
}
/** 부위 → 그 부위를 이루는 그림 조각 (팝업에서 강조) */
const PIECES: Record<WeaponSpot, string[]> = { handle: ['bha-wpart--handle', 'bha-wpart--pommel', 'bha-wpart__wrap'], guard: ['bha-wpart--guard', 'bha-wpart--collar'], blade: ['bha-wpart--blade', 'bha-wpart__edge'], engrave: ['bha-wpart__mark'] };

/** 칼 축 거리 t → 필드 폭 % */
const partX = (t: number): number => SWORD_BOX.left + (SWORD_BOX.width * (t - VB.x)) / VB.w;

/** 메인 칼 도트 그림 (C.761, 사용자 2026-12-09 "이거로 무기 넣어놔"): 종족 설정 weaponArt = 카타나 옆모습(pixelfx custom/katana, 212×32).
 *  그림 x(px) 자리: 손잡이 6~55 · 코등이 옆면 57~61 · 하바키 62~68 · 칼날 ~205(칼끝). 가로 3배(636px)로 필드(620px) 가운데 — 양 끝 투명 여백만 넘친다 */
export const KATANA_ART = { w: 212, h: 32, scale: 3, fieldW: 620 } as const;
/** 부위 → 그림 x(px): 지시선이 닿는 점 */
export const KATANA_T: Record<WeaponSpot, number> = { handle: 31, guard: 59, blade: 118, engrave: 178 };
/** 그림에서 누를 수 있는 부위 영역(x0~x1, 축(y 16) 위아래 반폭, 그림 px) */
const KATANA_ZONE: Record<WeaponSpot, [number, number, number]> = { handle: [4, 56.5, 6], guard: [56.5, 61.5, 12], blade: [61.5, 158, 6], engrave: [158, 208, 7] };
/** 그림 상자(필드 폭 %): 그림 폭 w · 배율 k 를 필드 가운데 (C.922 — 진화체 전용 칼은 배율이 다를 수 있음) */
export const katanaBox = (w: number, k: number): { width: number; left: number } => ({ width: (w * k * 100) / KATANA_ART.fieldW, left: 50 - (w * k * 50) / KATANA_ART.fieldW });
/** 기본 칼 그림 상자(필드 폭 %) */
export const KATANA_BOX = katanaBox(KATANA_ART.w, KATANA_ART.scale);
/** 그림 x(px) → 필드 폭 % (픽셀 가운데) */
export const katanaX = (x: number): number => KATANA_BOX.left + (KATANA_BOX.width * (x + 0.5)) / KATANA_ART.w;

/** 메인 칼 그림 정보 (C.922): 그림 크기 · 모든 장 합친 그림 상자 [x0, y0, x1, y1] · 손잡이 축 줄(y) — scripts/pixelfx/weapon-form-art.mjs 가 적음 */
export interface KatanaArtMeta { w: number; h: number; box: [number, number, number, number]; axis: number; cols?: ([number, number] | null)[] }
export const KATANA_ARTS = katanaArtRaw as unknown as Record<string, KatanaArtMeta>;
/** 메인 칼 자리 (필드 px): 기본 높이 · 기본 축 · 칼이 들어갈 위 끝(카드 아래) · 위아래 합 최대(이보다 크면 배율을 줄임) */
export const KATANA_FIELD = { h: 196, axis: 128, top: 68, span: 150 } as const;
/** 메인 칼 배율·자리 (C.922, 사용자 2026-12-18 "걍 칼 배율 좀 줄여서 넣음 되잖니?"): 위아래로 크게 휜 칼(7자·초승달·사모)은
 *  그림 위아래 합이 자리에 들어가는 가장 큰 정수 배율(3 → 2 → 1). 축은 기본 128px, 칼이 카드에 닿으면 아래로 · 아래가 넘치면 위로(카드 아래까지),
 *  그래도 넘치면 필드를 그만큼 키움(무기 능력 칸이 줄고 스크롤). 기본 칼(위 12 · 아래 15)은 3배 · 축 128 · 필드 196 그대로 */
export function katanaLayout(m: KatanaArtMeta): { k: number; axis: number; fieldH: number } {
  const F = KATANA_FIELD, up = m.axis - m.box[1], down = m.box[3] - m.axis + 1;
  const k = [3, 2, 1].find((n) => (up + down) * n <= F.span) ?? 1;
  let axis = Math.max(F.axis, F.top + up * k);
  if (axis + down * k > F.h) axis = Math.max(F.top + up * k, F.h - down * k);
  return { k, axis, fieldH: Math.max(F.h, axis + down * k) };
}
export const metaOf = (key: string): KatanaArtMeta => KATANA_ARTS[key] ?? { w: KATANA_ART.w, h: KATANA_ART.h, box: [0, 0, KATANA_ART.w - 1, KATANA_ART.h - 1], axis: KATANA_ART.h / 2 };

/** 메인 칼 그림: 종족 그림(weaponArt · 진화체 전용 칼 weaponFormArt)이 있으면 도트 그림 + 부위 누름 칸, 없으면 칼 실루엣. 부위 점 x(필드 %)·칼 축(px)·필드 높이(px)도 같이 준다 */
function weaponMainArt(faction: Pick<FactionConfig, 'weaponArt' | 'weaponFormArt'>, formId: string | null, look: WeaponLook | null, onPart: (p: WeaponSpot) => void): { sword: HTMLElement; at: (p: WeaponSpot) => number; atY: (p: WeaponSpot) => number; axis: number; fieldH: number } {
  const sword = h('div', 'bha-wpsword');
  const key = lookMainArtKey(faction, formId, look);
  const src = key ? artSrc(key) : null;
  if (!src || !key) {
    sword.append(weaponSilhouette({ onPart }));
    return { sword, at: (p) => partX(PART_T[p]), atY: () => KATANA_FIELD.axis, axis: KATANA_FIELD.axis, fieldH: KATANA_FIELD.h };
  }
  const m = metaOf(key), { k, axis: axisPx, fieldH } = katanaLayout(m), box = katanaBox(m.w, k);
  sword.classList.add('bha-wpsword--art');
  sword.dataset.scale = String(k);
  sword.style.left = `${box.left}%`;
  sword.style.width = `${box.width}%`;
  sword.style.top = `${axisPx - m.axis * k}px`;
  const layers = katanaLayers(key, src, m, look);
  const hits = document.createElementNS(SVG, 'svg');
  hits.setAttribute('class', 'bha-wpsword__art');
  hits.setAttribute('viewBox', `0 0 ${m.w} ${m.h}`);
  hits.setAttribute('preserveAspectRatio', 'none');
  hits.setAttribute('aria-hidden', 'true');
  for (const p of WEAPON_SPOTS) {
    const [x0, x1] = KATANA_ZONE[p], [y0, y1] = katanaZoneY(m, p);
    const r = document.createElementNS(SVG, 'rect');
    r.setAttribute('class', 'bha-wpart__hit');
    for (const [k, v] of Object.entries({ x: x0, y: y0, width: x1 - x0, height: y1 - y0 })) r.setAttribute(k, String(v));
    r.dataset.part = p;
    r.addEventListener('click', () => onPart(p));
    hits.append(r);
  }
  sword.append(...layers, hits);
  return { sword, at: (p) => box.left + (box.width * (KATANA_T[p] + 0.5)) / m.w, atY: (p) => axisPx + (katanaSpotY(m, p) - m.axis) * k, axis: axisPx, fieldH };
}
/** 부위 점 y(그림 px, C.922): 휜 칼(열마다 그림 높이 cols 가 있는 그림)은 그 부위 x 열의 그림 가운데 — 칼이 축을 벗어나도 점이 칼 위. 곧은 칼은 축 */
export function katanaSpotY(m: KatanaArtMeta, p: WeaponSpot): number {
  const c = m.cols?.[KATANA_T[p]];
  return c ? (c[0] + c[1] + 1) / 2 : m.axis;
}
/** 부위 누름 칸 y 범위(그림 px): 휜 칼은 그 부위 x 범위 열들의 그림 높이 전체 + 여백 2, 곧은 칼은 축 위아래 반폭 */
export function katanaZoneY(m: KatanaArtMeta, p: WeaponSpot): [number, number] {
  const [x0, x1, w] = KATANA_ZONE[p];
  if (!m.cols) return [m.axis - w, m.axis + w];
  let a = Infinity, b = -Infinity;
  for (let x = Math.ceil(x0); x < x1; x++) { const c = m.cols[x]; if (c) { a = Math.min(a, c[0]); b = Math.max(b, c[1] + 1); } }
  return a < b ? [a - 2, b + 2] : [m.axis - w, m.axis + w];
}

export function weaponPartName(faction: Pick<FactionConfig, 'weaponParts'>, part: WeaponSpot): string {
  return faction.weaponParts[part];
}

const st = (faction: Pick<FactionConfig, 'id'>) => (k: 'aspd' | 'bspd') => statName(k, faction.id);

const SVG = 'http://www.w3.org/2000/svg';

/** 무기 그림 (임시 실루엣): 가로 칼 — 손잡이(감은 끈 무늬)·코등이·칼날·각인 무늬. 색은 토큰(CSS), 선 굵기는 non-scaling-stroke.
 *  onPart 를 주면 부위 영역(투명 칸)을 눌러 그 부위를 연다. zoom 을 주면 그 부위를 가운데 두고 기울여 확대하고 그 부위만 강조한다 */
function weaponSilhouette(o: { onPart?: (p: WeaponSpot) => void; zoom?: WeaponSpot } = {}): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', o.zoom ? 'bha-wpzoom__art is-zoomed' : 'bha-wpsword__art');
  svg.setAttribute('aria-hidden', 'true');
  const z = o.zoom ? ZOOM[o.zoom] : null;
  if (z) {
    svg.setAttribute('viewBox', `${z.t - z.span / 2} ${-z.span / 2} ${z.span} ${z.span}`);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  } else {
    svg.setAttribute('viewBox', `${VB.x} ${VB.y} ${VB.w} ${VB.h}`);
    svg.setAttribute('preserveAspectRatio', 'none'); // 칼 상자 비율 = viewBox 비율(CSS) — 부위 x 가 필드 % 와 맞게
  }
  const g = document.createElementNS(SVG, 'g');
  if (z) g.setAttribute('transform', `rotate(${ZOOM_TILT} ${z.t} 0)`);
  svg.append(g);
  const add = (tag: string, cls: string, attrs: Record<string, string | number>) => {
    const n = document.createElementNS(SVG, tag);
    n.setAttribute('class', cls);
    n.setAttribute('vector-effect', 'non-scaling-stroke');
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    g.append(n);
    return n;
  };
  const pt = (t: number, off = 0) => `${t} ${off}`;
  /** 축 t0~t1, 양쪽 반폭 w0 → w1 인 띠 */
  const band = (t0: number, t1: number, w0: number, w1 = w0) => `M${pt(t0, -w0)} L${pt(t1, -w1)} L${pt(t1, w1)} L${pt(t0, w0)} Z`;
  // 칼날: 등(-) 쪽은 곧게, 날(+) 쪽은 끝에서 등 쪽으로 휘어 칼끝(t 121)
  add('path', 'bha-wpart bha-wpart--blade', { d: `M${pt(41, -3)} L${pt(110, -3)} Q${pt(118, -2.4)} ${pt(121, 0)} Q${pt(116, 3.2)} ${pt(108, 3.4)} L${pt(41, 3.4)} Z` });
  add('path', 'bha-wpart__edge', { d: `M${pt(41, 2.2)} L${pt(108, 2.2)} Q${pt(116, 2)} ${pt(121, 0)}` });
  add('path', 'bha-wpart bha-wpart--collar', { d: band(37.5, 41.5, 3.6) });
  add('ellipse', 'bha-wpart bha-wpart--guard', { cx: 36, cy: 0, rx: 2.4, ry: 8.5 });
  add('path', 'bha-wpart bha-wpart--handle', { d: band(4, 34, 2.8) });
  for (let t = 7; t < 33; t += 4.5) add('path', 'bha-wpart__wrap', { d: `M${pt(t, -2.8)} L${pt(t + 2.4, 0)} L${pt(t, 2.8)}` });
  add('path', 'bha-wpart bha-wpart--pommel', { d: band(0, 4.5, 3.2) });
  add('path', 'bha-wpart__mark', { d: `M${pt(92, -1.6)} L${pt(100, -1.6)} M${pt(93.5, 0.6)} L${pt(99, 0.6)} M${pt(92, -1.6)} L${pt(92, 0.8)}` });
  if (o.zoom) {
    for (const p of WEAPON_SPOTS) for (const c of PIECES[p]) g.querySelectorAll(`.${c}`).forEach((n) => n.classList.toggle('is-lit', p === o.zoom));
  }
  if (o.onPart) {
    const pick = o.onPart;
    for (const p of WEAPON_SPOTS) {
      const [t0, t1, w] = PART_ZONE[p];
      const r = add('rect', 'bha-wpart__hit', { x: t0, y: -w, width: t1 - t0, height: w * 2 });
      r.dataset.part = p;
      r.addEventListener('click', () => pick(p));
    }
  }
  return svg;
}

/** 무기 능력 (GDD 9-1 v6.375: 버튼 창 → 무기 탭에 늘 보이는 칸, 사용자 2026-12-05 "무기능력도 눌러서 보는게 아니라, 항상 띄워놔야지"):
 *  지금 진화체의 고유 능력·특수 블록·해방(8-7). 길면 칸 안에서 스크롤 */
export function weaponAbilityBox(faction: FactionConfig, save: SaveData): HTMLElement {
  const evo = combatEvolutionOf(save.evolution);
  const ability = evoUniqueLines(evo.formId, faction.id, faction.liberation.name, evoInvestNowOf(save, faction.id));
  const box = h('section', 'bha-wpability');
  box.dataset.act = 'weapon-ability';
  box.setAttribute('aria-label', '무기 능력');
  box.append(h('b', 'bha-wpability__title', '무기 능력'));
  const body = h('div', 'bha-wpability__body');
  if (ability.length === 0) body.append(h('p', 'bha-wpability__none', '고유 능력 없음 — 4단계 진화체부터 무기 능력이 붙습니다'));
  for (const l of ability) {
    const p = h('p', 'bha-wpability__line');
    p.append(h('b', '', `${l.label} `));
    appendTextLines(p, l.text);
    body.append(p);
  }
  box.append(body);
  // 넘치면 칸 바닥 스크롤 화살표 (C.770 UI 전수조사: 사신 긴 능력 문구의 마지막 줄이 칸 끝에 반쯤 잘린 채 끝난 것처럼 보였다)
  requestAnimationFrame(() => { if (body.isConnected) moreHint(body, box); });
  return box;
}

/** 메인(L3 B안): 위 부위 카드 4장(이름 · +n/10 · 지금 효과 한 줄) + 카드에서 칼 부위로 내려오는 지시선 · 가로 칼(부위 영역도 누름) ·
 *  오른쪽 아래 무기 이름 · 맨 아래 무기 능력 칸 */
function weaponMain(faction: FactionConfig, save: SaveData, open: (p: WeaponSpot) => void, onLook?: () => void, pick?: () => HTMLElement): HTMLElement[] {
  const w = save.weapon;
  const field = h('div', 'bha-wpfield');
  field.setAttribute('aria-label', `${faction.weaponName} 부위`);
  // 지시선: 카드 아래 가운데 → 가로 → 세로로 부위 점까지 (꺾임 1번, 공용 elbowLine). 세로 좌표 = 필드 높이 % (CSS 와 같은 px 값)
  const leads = document.createElementNS(SVG, 'svg');
  leads.setAttribute('class', 'bha-wpfield__leads');
  leads.setAttribute('viewBox', '0 0 100 100');
  leads.setAttribute('preserveAspectRatio', 'none');
  leads.setAttribute('aria-hidden', 'true');
  const formId = combatEvolutionOf(save.evolution).formId;
  const { sword, at, atY, axis, fieldH } = weaponMainArt(faction, formId, formLookOf(save), open);
  if (fieldH !== KATANA_FIELD.h) field.style.flexBasis = `${fieldH}px`; // 위아래로 크게 휜 진화체 전용 칼 (C.922)
  field.dataset.axis = String(axis);
  for (const p of WEAPON_SPOTS) {
    const ln = elbowLine('bha-wpfield__lead', CARD_X[p], (LEAD_TOP_PX / fieldH) * 100, at(p), (atY(p) / fieldH) * 100, 'h');
    ln.dataset.part = p;
    leads.append(ln);
  }
  field.append(leads, sword);
  for (const p of WEAPON_SPOTS) {
    const dot = h('i', 'bha-wpfield__dot');
    dot.style.left = `${at(p)}%`;
    if (atY(p) !== KATANA_FIELD.axis) dot.style.top = `${atY(p)}px`;
    field.append(dot);
    // 각인 = 강화 없는 칸 3개 (C.796 — 사용자 2026-12-10 "각인 슬롯 자체는 강화 없애"): 카드 = 이름 · 장착 수/3 · 장착한 효과
    const lv = p === 'engrave' ? null : w.parts[p];
    const c = h('button', `bha-wpcard${lv !== null && lv >= WEAPON_MAX_LEVEL ? ' is-max' : ''}`) as HTMLButtonElement;
    c.type = 'button';
    c.style.left = `${CARD_X[p]}%`;
    c.dataset.part = p;
    if (p === 'engrave') {
      const fill = engraveFillText(w);
      const fx = w.engraves.filter((s): s is string => s !== null).map((s) => engraveName(s, faction).replace(/^각인석( \+\d+)? · /, '')).join(' · ') || '비어 있음';
      c.dataset.engraves = fill;
      c.setAttribute('aria-label', `${weaponPartName(faction, p)} ${fill}`);
      c.append(h('small', 'bha-wpcard__t', weaponPartName(faction, p)), h('b', 'bha-wpcard__n', fill), h('span', 'bha-wpcard__fx', fx));
    } else {
      c.dataset.level = String(lv);
      c.setAttribute('aria-label', `${weaponPartName(faction, p)} +${lv} / ${WEAPON_MAX_LEVEL}`);
      c.append(h('small', 'bha-wpcard__t', weaponPartName(faction, p)), h('b', 'bha-wpcard__n', `+${lv}/${WEAPON_MAX_LEVEL}`), h('span', 'bha-wpcard__fx', weaponPartText(save, p, st(faction))));
    }
    c.onclick = () => open(p);
    field.append(c);
  }
  const who = h('div', 'bha-hgorb__who bha-wpfield__who');
  who.append(h('b', '', faction.weaponName)); // 무기 이름만 (C.763 — '부위 강화 합 · 각인 칸 n/3' 줄 삭제, 사용자 2026-12-09 "부위 강화 합은 왜 있는데; 그냥 눈으로 보이잖아")
  field.append(who);
  if (onLook) {
    // 무기 형태 변경 (C.924, 테스트 모드만): 칼날·코등이·손잡이 고르기 창
    const b = button({ label: '무기 형태 변경', icon: 'i-swap', size: 'small', variant: 'ghost', onClick: onLook });
    b.classList.add('bha-wplook__open');
    field.append(b);
  }
  if (pick) field.append(pick()); // 초월자의 무기 고르기 (왼쪽 아래 빈 자리)
  return [field, weaponAbilityBox(faction, save)];
}
/** 지시선 위 끝(필드 px): 카드 아래 — CSS .bha-wpfield(높이)·.bha-wpcard·.bha-wpsword 의 px 값과 같이 고친다. 칼 축·필드 높이는 katanaLayout */
const LEAD_TOP_PX = 66;

export { costChip } from './bha/enhancePopup'; // 옛 자리 (engraveView 등) — 공용 강화 팝업으로 옮김 (C.824)

/** 팝업 오른쪽 반쪽(L3 A안): 이름 · '+n / 100'(단계 막대 없음 — C.748 사용자 2026-12-09 "강화수치를 왜 게이지로 보여주는거야") · 지금 → 다음 · (각인이면 각인 칸 3개) · 비용 칩 '/ 가진 것' · [강화 +n] */
function partInfo(faction: FactionConfig, save: SaveData, p: WeaponPart, enhance: () => void, bulk: () => void): HTMLElement {
  const lv = save.weapon.parts[p];
  const cost = weaponEnhanceCost(lv);
  // 능력치 환산 (C.655, GDD 7-2): 이 부위가 공격속도를 주고 이 몸이 일반 공격 없는 몸이면 한 줄
  const conv = (weaponPartStats(p, Math.max(1, lv), save.evolution, save.factionId) as { aspd?: number }).aspd ? statConvertNote(save) : p === 'guard' ? mainShareNote(save) : null;
  const locked = save.activeExpedition != null;
  const shortGold = !!cost && save.shared.tradeCoins < cost.gold;
  const shortStone = !!cost && save.shared.refineStones < cost.stones;
  const why = locked ? '모험 중' : !cost ? '최대 강화' : shortGold ? '골드 모자람' : shortStone ? `${faction.refineStoneName} 모자람` : null;
  // 공용 강화 팝업 오른쪽 (C.824 — 붕옥 트랙과 같은 부품): [강화 +n] 옆 [일괄 강화](GDD 9-1 v6.504) — 최대·모험 중·한 단계도 못 가면 흐림 + 이유
  return enhanceInfoBox({
    data: { part: p, level: String(lv) },
    name: weaponPartName(faction, p),
    level: `+${lv}`, levelMax: ` / ${WEAPON_MAX_LEVEL}`,
    now: { label: `지금 +${lv}`, text: weaponPartText(save, p, st(faction)) },
    next: cost ? { label: `다음 +${lv + 1}`, text: weaponPartText(save, p, st(faction), lv + 1).replace(/ · /g, '\u00a0· ') } : null,
    extra: conv ? [h('p', 'bha-hgcap', conv)] : undefined,
    chips: cost ? [
      costChip('v2-coin', 'bha-chip--gold', cost.gold, save.shared.tradeCoins, shortGold, '골드', false),
      ...(cost.stones > 0 ? [costChip('v2-refine', '', cost.stones, save.shared.refineStones, shortStone, faction.refineStoneName, true)] : []),
    ] : null,
    enhanceLabel: cost ? `강화 +${lv + 1}` : '최대 강화',
    why, act: 'weapon-enhance', eyebrow: weaponPartName(faction, p),
    onEnhance: enhance, onBulk: bulk,
    note: locked ? '모험 중에는 강화·각인을 바꿀 수 없습니다.' : null,
  });
}

/** 일괄 강화 창 (GDD 9-1 v6.504): 목표 ◀ +n ▶ (지금+1 ~ 가진 골드·재료로 갈 수 있는 최고, 최대 100) · 골드·재료 합계 / 보유 · 효과 지금 → 목표 · 각인 칸 열림 · [취소][강화] */
function openBulkEnhance(faction: FactionConfig, save: SaveData, p: WeaponPart, done: (target: number) => void): void {
  const from = save.weapon.parts[p];
  const have = { gold: save.shared.tradeCoins, stones: save.shared.refineStones };
  const reach = weaponMaxReachable(from, have);
  if (reach <= from) return;
  bulkEnhanceDialog({
    id: `weapon-bulk-${p}`, name: weaponPartName(faction, p), art: iconArt('v2-refine'), from, reach, hardMax: WEAPON_MAX_LEVEL,
    capNote: (r) => {
      const next = weaponCostBetween(from, r + 1);
      return fixParticles(`${next.gold > have.gold ? '골드' : faction.refineStoneName}이(가) 모자라 +${r}까지 올릴 수 있습니다`);
    },
    rows: (t) => {
      const need = weaponCostBetween(from, t);
      const chips = h('div', 'bha-wpcost');
      chips.append(
        costChip('v2-coin', 'bha-chip--gold', need.gold, have.gold, need.gold > have.gold, '골드', false),
        costChip('v2-refine', '', need.stones, have.stones, need.stones > have.stones, faction.refineStoneName, true),
      );
      return [chips, stepBox(`지금 +${from}`, weaponPartText(save, p, st(faction)), `목표 +${t}`, weaponPartText(save, p, st(faction), t))];
    },
    onConfirm: (t) => done(t),
  });
}

/** 각인 창 오른쪽(그림 없음 — C.796 사용자 2026-12-10 "각인칸은 이미지 없이 하고, 각인칸 3개 띄우는거로 가자"): 이름 · 장착 수/3 · 각인 칸 3개 · [각인 강화](가방 소모품 '각인' 칸의 각인 강화 창으로) */
function engraveInfo(faction: FactionConfig, save: SaveData, changed: () => void, toEnhance: (() => void) | undefined): HTMLElement {
  const box = h('div', 'bha-wpinfo');
  box.dataset.part = 'engrave';
  const head = h('div', 'bha-wpinfo__head');
  head.append(h('h2', 'bha-wpinfo__name', weaponPartName(faction, 'engrave')), h('span', 'bha-wpinfo__lv', engraveFillText(save.weapon)));
  box.append(head, engraveSlots(faction, save, changed));
  box.append(h('p', 'bha-hgcap', '칸을 눌러 각인석을 장착하거나 바꿉니다. 뺀 각인석은 가방으로 돌아옵니다.'));
  if (toEnhance) {
    const btn = button({ label: '각인 강화', icon: 'i-plus', variant: 'primary', block: true, onClick: toEnhance });
    btn.dataset.act = 'engrave-enhance';
    box.append(btn);
  }
  if (save.activeExpedition != null) box.append(h('p', 'bha-eqnote', '모험 중에는 강화·각인을 바꿀 수 없습니다.'));
  return box;
}

/** 각인 칸 3개: 각인석(누르면 장착·바꾸기·빼기) — 처음부터 전부 열려 있다 */
function engraveSlots(faction: FactionConfig, save: SaveData, changed: () => void): HTMLElement {
  const w = save.weapon;
  const slots = h('div', 'bha-wpengraves');
  for (let i = 0; i < ENGRAVE_SLOTS; i++) {
    const cur = w.engraves[i] ?? null;
    const b = h('button', `bha-eqslot bha-wpengrave${cur ? ` is-grade-${cur.split(':')[2] ?? ''}` : ' is-empty'}`) as HTMLButtonElement;
    b.type = 'button';
    b.dataset.engraveSlot = String(i);
    b.append(icon('i-rare'), h('span', 'bha-eqslot__name', cur ? engraveGradeName(cur) : `각인 ${i + 1}`));
    const label = cur ? `${engraveName(cur, faction)} (${engraveGradeName(cur)})` : '비어 있음';
    b.setAttribute('aria-label', `각인 ${i + 1}: ${label}`);
    b.title = label;
    b.onclick = () => pickEngraveStone(faction, save, i, changed);
    const cell = h('div', 'bha-wpengraves__cell');
    cell.append(b, h('small', 'bha-wpengraves__text', cur ? engraveName(cur, faction).replace(/^각인석/, '').replace(/^ · /, '').trim() : '비어 있음'));
    slots.append(cell);
  }
  return slots;
}

/** 각인석 고르기 (C.583 그대로): 지금 든 것 빼기 + 가진 각인석 목록 */
function pickEngraveStone(faction: FactionConfig, save: SaveData, slot: number, changed: () => void): void {
  if (save.activeExpedition != null) return void showToast({ eyebrow: faction.weaponName, title: '모험 중에는 바꿀 수 없습니다', meta: '' }, 0, 2400);
  const cur = save.weapon.engraves[slot] ?? null;
  const owned = Object.entries(save.shared.engraves).filter(([id, n]) => n > 0 && id !== cur).sort(([a], [b]) => engraveOrder(a, b));
  const options = [
    ...(cur ? [{ key: 'out', label: `빼기 — ${engraveName(cur, faction)}`, onPick: () => { if (setEngrave(save, slot, null)) changed(); } }] : []),
    ...owned.map(([id, n]) => ({ key: id, label: `${engraveName(id, faction)} (${engraveGradeName(id)}) ×${n}`, onPick: () => { if (setEngrave(save, slot, id)) changed(); } })),
  ];
  if (options.length === 0) {
    showToast({ eyebrow: faction.weaponName, title: '장착할 각인석이 없습니다', meta: '강적·보스 드롭·우라하라에게서 얻습니다' }, 0, 2400);
    return;
  }
  pickDialog({ title: `각인 ${slot + 1}`, body: `${cur ? `지금: ${engraveName(cur, faction)}` : '빈 칸 — 장착할 각인석을 고르세요'} · 빼거나 바꾼 각인석은 가방으로 돌아옵니다.`, options, cls: options.length > 3 ? 'bha-shoppick--two' : undefined });
}

export interface WeaponTabHost {
  persist: () => void;
  /** 각인 창 [각인 강화]: 가방 소모품 '각인' 칸으로 넘어가 각인 강화 창을 연다 (C.796) */
  onEngraveEnhance?: () => void;
}

/** 가방 무기 탭: 초월자는 키웠던 캐릭터의 무기 둘을 위 줄에서 골라 각각 강화·각인한다 (GDD 12-4 v6.668). 그 밖에는 바로 그 무기 */
export function weaponTab(faction: FactionConfig, save: SaveData, hd: WeaponTabHost): HTMLElement {
  const keys = weaponKeysOf(save);
  if (keys.length < 2) return oneWeaponTab(faction, save, hd);
  const basis = save.evolution.basis?.current ?? '';
  let key = keys.includes(basis) ? basis : keys[0]!;
  const root = h('div', 'bha-wptab');
  const pick = (): HTMLElement => {
    const box = h('div', 'bha-wpfield__pick');
    const sg = seg(keys.map((k) => ({ id: k, label: `키웠던 ${getFaction(k).name}` })), key, (id) => { key = id; draw(); }, { small: true });
    sg.setAttribute('aria-label', '무기 고르기');
    box.append(sg, h('small', 'bha-hgcap', keys.includes(basis) ? `전투에는 ${getFaction(basis).name} 무기를 씁니다` : '전투에는 부위마다 높은 단계를 씁니다'));
    return box;
  };
  const draw = (): void => root.replaceChildren(oneWeaponTab(getFaction(key), withWeapon(save, key), hd, pick));
  draw();
  return root;
}

/** 무기 하나의 탭 (L3 — C.730 사용자 2026-12-08 결정 'B 메인 + A 상세 팝업'): 탭 본문 전체 = 메인(카드 4장 · 가로 칼 · 무기 능력).
 *  카드나 칼의 부위를 누르면 가운데 팝업(왼쪽 = 그 부위 확대 그림, 오른쪽 = 상세 + [강화]). 닫기 = X · 바깥 누르기 · 뒤로.
 *  강화·각인을 바꾸면 팝업은 열린 채 숫자·칸·비용만, 뒤의 카드도 같이 다시 그린다(연속 강화) */
function oneWeaponTab(faction: FactionConfig, save: SaveData, hd: WeaponTabHost, pick?: () => HTMLElement): HTMLElement {
  const root = h('div', 'bha-wptab');
  const main = h('div', 'bha-wpmain');
  root.append(main);
  let openPart: WeaponSpot | null = null;
  let modal: EnhancePopup | null = null;

  const changed = () => {
    hd.persist();
    draw();
  };
  const enhance = () => {
    if (!openPart || openPart === 'engrave') return;
    const r = enhanceWeapon(save, openPart);
    if (!r.ok) {
      const why = r.reason === 'gold' ? '골드가 모자랍니다' : r.reason === 'stones' ? fixParticles(`${faction.refineStoneName}이(가) 모자랍니다`) : r.reason === 'max' ? '최대 강화' : '모험 중에는 강화할 수 없습니다';
      showToast({ eyebrow: weaponPartName(faction, openPart), title: '강화할 수 없습니다', meta: why }, 0, 2400);
      return;
    }
    changed();
  };
  /** [일괄 강화] → 창 → [강화] = 목표까지 한 번에 (재화·재료 차감, 팝업 갱신은 한 번) */
  const bulk = () => {
    const p = openPart;
    if (!p || p === 'engrave') return;
    openBulkEnhance(faction, save, p, (target) => {
      const r = enhanceWeaponTo(save, p, target);
      if (!r.ok) {
        const why = r.reason === 'gold' ? '골드가 모자랍니다' : r.reason === 'stones' ? fixParticles(`${faction.refineStoneName}이(가) 모자랍니다`) : r.reason === 'max' ? '최대 강화' : r.reason === 'expedition' ? '모험 중에는 강화할 수 없습니다' : '목표가 맞지 않습니다';
        showToast({ eyebrow: weaponPartName(faction, p), title: '강화할 수 없습니다', meta: why }, 0, 2400);
        return;
      }
      changed();
      showToast({ eyebrow: `${weaponPartName(faction, p)} 일괄 강화`, title: `+${r.from} → +${r.level}`, meta: `골드 ${numText(r.gold)}${r.stones > 0 ? ` · ${faction.refineStoneName} ${r.stones}` : ''}` }, 0, 2400);
    });
  };
  /** 메인과 (열려 있으면) 팝업 오른쪽 반쪽을 지금 값으로 */
  function draw(): void {
    main.replaceChildren(...weaponMain(faction, save, openModal, isTestMode() && hasBlade(save) ? openLook : undefined, pick));
    modal?.refresh();
  }
  /** 무기 형태 변경 창 (C.924, 테스트 모드): 바꿀 때마다 뒤 메인 칼도 다시 그린다 */
  function openLook(): void {
    modal?.close();
    openWeaponLookDialog(root, {
      preview: () => {
        // 미리보기 = 메인 칼과 같은 층(칼 그림 + 고른 부품), 칸 폭에 맞춘 비율 상자
        const look = formLookOf(save);
        const key = lookMainArtKey(faction, combatEvolutionOf(save.evolution).formId, look);
        const src = key ? artSrc(key) : null;
        const box = h('div', 'bha-wplook__pv');
        if (key && src) box.append(...katanaLayers(key, src, metaOf(key), look));
        else box.append(weaponSilhouette());
        return box;
      },
      onChange: draw,
    });
  }
  const infoOf = (p: WeaponSpot): HTMLElement => (p === 'engrave' ? engraveInfo(faction, save, changed, hd.onEngraveEnhance) : partInfo(faction, save, p, enhance, bulk));
  function openModal(p: WeaponSpot): void {
    modal?.close();
    openPart = p;
    // 공용 강화 팝업 (C.824): 왼쪽 = 부위 확대 그림(각인 = 그림 칸 없이 한 열, C.796) · 오른쪽 = 상세 + [강화 +n][일괄 강화]
    const pop = openEnhancePopup(root, {
      data: { part: p },
      label: p === 'engrave' ? weaponPartName(faction, p) : `${weaponPartName(faction, p)} 강화`,
      pic: p === 'engrave' ? undefined : (pic) => pic.append(partZoomArt(faction, p, pic, combatEvolutionOf(save.evolution).formId, formLookOf(save)), h('span', 'bha-wpzoom__t', weaponPartName(faction, p))),
      info: () => infoOf(p),
      onClose: () => {
        if (modal === pop) modal = null;
        if (openPart === p) openPart = null;
      },
    });
    modal = pop;
  }
  draw();
  return root;
}
