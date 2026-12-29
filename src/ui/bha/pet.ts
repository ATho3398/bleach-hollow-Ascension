// 펫 표시 (GDD 90장, C.144 임시): 방·원정에서 캐릭터 옆에 작게. 그림 키(펫 데이터 art)에 파일이 있으면 그림, 없으면 효과 아이콘이 든 원.
import { artUrls } from '../../data/art/manifest';
import { findArtFile } from '../../data/art/files';
import CARD_FIT from '../../data/pets/cardFit.json';
import { getPet, petBodyFormOf, petFormPlace, petIdleFlip, petPlace, petWalkFlip, PET_AIR_HEIGHT, PET_BODY_FORMS, PET_ART_SCALE, ROOM_PET_MAX_OVERLAP, ROOM_PET_OVERLAP_MARGIN, ROOM_PET_REACH, type PetEffect } from '../../data/pets';
import type { FactionConfig } from '../../engine/faction';

/** 종족 설정에서 펫 그림 키만 읽는다 (GDD 9-4, C.477) */
export type PetArtFaction = Pick<FactionConfig, 'petArt'>;
import { el, icon } from './dom';
import { fitArt, footCenterOf, iconArt } from './itemUi';
import { currentFit } from './viewport';
import { rigRestSnapshot } from './rigAnim';
import { artStemOfSrc, placeOf, tagPlace } from './artPlace';

const BASE = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
/** 그림이 없을 때 원 안 아이콘 (효과 종류별) */
const PET_ICON: Record<PetEffect, string> = { gold: 'i-rare', seek: 'i-target', none: 'i-care-pet' };

/** 펫 그림 주소 (파일이 없으면 null). 종족 설정 petArt 에 그 펫의 그림 키가 있으면 그쪽이 먼저 */
export function petArtSrc(petId: string, faction?: PetArtFaction): string | null {
  const def = getPet(petId);
  return def ? artUrls(faction?.petArt?.[petId] ?? def.art, BASE).src : null;
}

/** 목록·칸·창의 펫 그림 (C.739, GDD 9-4): 그림이 있으면 칸에 맞춰 크기를 스스로 정하는 그림(fitArt — 여백 뺀 전신이 칸의 약 80%, 정수 배율),
 *  없으면 효과 아이콘. 가방 펫 탭·장착 칸·펫 창·펫 스킨·보상 칸이 같이 쓴다 (방·전투에서 따라다니는 펫은 petBuddy — 크기 규칙 따로) */
export function petCardArt(petId: string, faction?: PetArtFaction): HTMLElement {
  const src = petCardSrc(petId, faction) ?? petArtSrc(petId, faction);
  if (!src) return iconArt(petIconId(petId));
  // 창 안은 정지 그림 (C.888): 움직이는 그림 대신 첫 장 한 장. 판 크기가 같아 상자·배치값은 원본 파일 기준 그대로 = 같은 자리·크기
  const still = petStillOf(src);
  const box = fitArt(still, undefined, petCenterBox(src) ?? petCardBox(src));
  if (still !== src) { const img = box.querySelector('img'); if (img) tagPlace(img, placeOf(artStemOfSrc(src))); }
  box.classList.add('is-still');
  return box;
}

/** 펫 창·목록 칸 정지 그림 꼬리 (C.888, GDD 9-4 — 사용자 2026-12-15 "그 펫창, 선택에서도 움직일 필요는 없는데. 걍 정지이미지로 ㄱㄱ"):
 *  카드 그림(움직이는 webp)의 첫 장(대기 동작 첫 장)을 같은 판 크기로 뗀 `<파일>-still` (scripts/pet-card-frame.py). 없으면 원본 그대로 */
export const PET_STILL_SUFFIX = '-still';
export function petStillOf(src: string, files?: readonly string[]): string {
  const name = src.slice(src.lastIndexOf('/') + 1).replace(/\.(webp|png)$/, '');
  const f = findArtFile(`${name}${PET_STILL_SUFFIX}`, files);
  return f ? `${src.slice(0, src.lastIndexOf('/art/') + 1)}${f}` : src;
}

/** 펫 창·목록 칸 가운데 상자 (C.877, GDD 9-4 — 사용자 2026-12-15 "펫 창에서 펫 위치 중간 안맞음"): 모든 장 실제 보이는 픽셀(알파 > 60) 합집합.
 *  옛 boxes(알파 > 8)는 희미한 빛까지 잡아 지옥나비·까마귀 카드가 판 전체 = 몸이 치우쳤다. scripts/pet-card-center.py 가 cardFit.json centers 에 쓴다 */
export function petCenterBox(src: string): { x: number; y: number; w: number; h: number } | undefined {
  return ((CARD_FIT as { centers?: Record<string, { x: number; y: number; w: number; h: number }> }).centers ?? {})[src.slice(src.lastIndexOf('/') + 1)];
}

/** 카드 맞춤 상자 (C.793, GDD 9-4 — 사용자 2026-12-10 "펫창에서 지옥나비 위치 가운데 아님"): 모든 장 보이는 부분 합집합(제자리 그림은 판 전체 = 몸 가운데).
 *  scripts/pet-card-still.py 가 src/data/pets/cardFit.json 에 쓴다 */
export function petCardBox(src: string): { x: number; y: number; w: number; h: number } | undefined {
  return (CARD_FIT.boxes as Record<string, { x: number; y: number; w: number; h: number }>)[src.slice(src.lastIndexOf('/') + 1)];
}

/** 카드 칸 안 '제자리' 그림 꼬리 (C.772, GDD 9-4): 날아다니는 펫(지옥나비·까마귀 등)은 칸 안에서 자리를 옮기며 날지 않는다 —
 *  `<그림 키>-card` 파일(scripts/pet-card-still.py — 프레임마다 위치 이동을 빼고 날갯짓만)이 있으면 카드·칸·창은 그것을 쓴다. 방·모험 따라다니는 펫(petArt)은 원본 그대로 */
export const PET_CARD_SUFFIX = '-card';
export function petCardSrc(petId: string, faction?: PetArtFaction): string | null {
  const def = getPet(petId);
  if (!def) return null;
  const f = findArtFile(`${faction?.petArt?.[petId] ?? def.art}${PET_CARD_SUFFIX}`);
  return f ? `${BASE.replace(/\/$/, '')}/${f}` : null;
}

/** 걷기 그림 꼬리 (C.800): `<그림 키>-walk` 파일이 있으면 모험 걷는 동안 그 그림 */
export const PET_WALK_SUFFIX = '-walk';

/** 서 있는 정지 그림 꼬리 (C.819 GDD 9-4 — 사용자 2026-12-10 "전투중에는 대기자세 말고 걷는 자세 중 한 프레임 써서 세워둬"):
 *  `<그림 키>-stand` 파일(scripts/pet-stand-still.py — 걷기 그림에서 네 다리가 땅에 붙은 한 장)이 있으면 전투 중 그 그림으로 선다. 없는 펫은 기본 그림 그대로 */
export const PET_STAND_SUFFIX = '-stand';

/** 정지(기본) 그림 자리에 다른 그림(걷기·서 있기)을 겹쳐 놓는다 (C.800 → C.819 공용): 상자·자리(place.json dx·dy·배율·flip)는 기본 그림 그대로 두고,
 *  바꿀 그림은 보이는 몸의 가로 가운데·발바닥(합집합 상자 cardFit.json, 반전이면 거울 좌표)이 기본 그림과 같은 곳에 오게 — 바꿀 때 튀지 않게. alt = null 이면 기본 그림으로 */
function swapPetArt(box: HTMLElement, alt: string | null): void {
  const img = box.querySelector<HTMLImageElement>('img.bha-pet__img');
  const idle = box.dataset.idle;
  if (!img || !idle) return;
  box.dataset.altWanted = alt ?? '';
  if (!alt) {
    box.classList.remove('is-walk-art');
    img.src = idle;
    for (const k of ['position', 'left', 'top', 'width', 'height', 'maxWidth', 'maxHeight'] as const) img.style[k] = '';
    return;
  }
  if (!img.naturalWidth) { img.addEventListener('load', () => { if (box.dataset.altWanted === alt) swapPetArt(box, alt); }, { once: true }); return; } // 기본 그림 크기를 알아야 맞춘다
  const scale = Number(box.dataset.scale) || PET_ART_SCALE;
  const pre = new Image();
  pre.onload = () => {
    if (box.dataset.altWanted !== alt) return;
    const flip = box.dataset.flip !== undefined;
    const ib = petCardBox(idle), wb = petCardBox(alt);
    const iw = img.naturalWidth || pre.naturalWidth, ww = pre.naturalWidth, wh = pre.naturalHeight;
    // 보이는 몸 가로 가운데(반전이면 거울 좌표)·발바닥 줄을 맞춘다 (상자를 모르면 그림 아래·가운데 맞춤)
    const icx = ib ? ib.x + ib.w / 2 : iw / 2, wcx = wb ? wb.x + wb.w / 2 : ww / 2;
    const ibot = ib ? ib.y + ib.h : img.naturalHeight, wbot = wb ? wb.y + wb.h : wh;
    const dx = flip ? (iw - icx) - (ww - wcx) : icx - wcx;
    box.classList.add('is-walk-art');
    Object.assign(img.style, { position: 'absolute', left: `${Math.round(dx * scale)}px`, top: `${Math.round((ibot - wbot) * scale)}px`, width: `${ww * scale}px`, height: `${wh * scale}px`, maxWidth: 'none', maxHeight: 'none' });
    img.src = alt;
    revealPet(box);
  };
  pre.src = alt;
}

/** 펫 걷기/정지 그림 바꾸기 (C.800, GDD 9-4): 걷기 그림이 있는 펫(petArt 가 data-walk 를 단 것)만. 걷는 동안 걷기 그림, 멈추면 기본 그림 */
export function setPetWalking(box: HTMLElement, walking: boolean): void {
  const walk = box.dataset.walk;
  if (!walk || box.dataset.idle === undefined || (box.dataset.altWanted === walk) === walking) return;
  swapPetArt(box, walking ? walk : null);
}

/** 전투 중 서 있는 자세 (C.819, GDD 9-4): 서 있기 그림(data-stand)이 있는 펫만 — 대기 그림 대신 걷기 한 장을 멈춘 그림. 방향·자리·발바닥 줄은 기본 그림 그대로 */
export function setPetStanding(box: HTMLElement): void {
  const stand = box.dataset.stand;
  if (stand) swapPetArt(box, stand);
}

/** 그림 좌우 반전을 건다 (자리 셈은 data-flip 을 읽는다) */
function setFlip(box: HTMLElement, img: HTMLElement, flip: boolean): void {
  img.style.transform = flip ? 'scaleX(-1)' : '';
  if (flip) box.dataset.flip = ''; else delete box.dataset.flip;
}

/** 방 대기 펫 방향 (C.992 GDD 9-4 — 사용자 2026-12-29 "요루이치 대기상태에서 오른쪽 보고있는게 의도임. 바꿔"): place.json idleFacing 이 있는 펫은 방에서 늘 그쪽을 본다.
 *  방만 부른다 — 모험 걷기·전투 몸통박치기는 움직이는 쪽 그대로. 붙이기 전에 부른다(자리 맞춤이 반전을 읽는다) */
export function faceIdleDirection(box: HTMLElement): void {
  const key = box.dataset.artKey;
  const img = box.querySelector<HTMLImageElement>('img.bha-pet__img');
  if (key && img) setFlip(box, img, petIdleFlip(key));
}

/** 모험 걷기 화면 펫 방향 (C.802 GDD 9-4 — 마스터 "걷는 동안 펫은 항상 캐릭터가 걷는(바라보는) 방향을 보게"): 그림 원본 방향(place.json facing)이 있으면
 *  캐릭터 그림 방향(charFacing — 그림 규칙 '왼쪽을 보는 그림')을 보게 반전. 걷기·멈춤 모두. 방·전투는 flip 그대로(이 함수를 안 부름). 한 번만 */
export function faceWalkDirection(box: HTMLElement): void {
  const key = box.dataset.artKey;
  const img = box.querySelector<HTMLImageElement>('img.bha-pet__img');
  if (!key || !img || box.dataset.walkFaced !== undefined) return;
  box.dataset.walkFaced = '';
  setFlip(box, img, petWalkFlip(key));
  fitPetToBody(box); // 반전이 바뀌면 보이는 왼쪽 끝도 바뀐다 (C.806)
}

/** 그림이 없을 때 쓰는 아이콘 id */
export function petIconId(petId: string): string {
  const def = getPet(petId);
  return def ? PET_ICON[def.effect] : 'i-unknown';
}

/** 펫 그림 (그림이 없으면 아이콘 원) */
export function petArt(petId: string, cls = 'bha-pet', faction?: PetArtFaction, artId: string = petId): HTMLElement {
  const box = el('span', cls);
  box.dataset.pet = petId;
  if (artId !== petId) box.dataset.petSkin = artId; // 펫 스킨 (GDD 5절 v6.377, C.650): 겉모습만 다른 펫 그림
  petId = artId;
  const src = petArtSrc(petId, faction);
  if (src) {
    const img = el('img', 'bha-pet__img') as HTMLImageElement;
    img.src = src;
    img.alt = '';
    img.draggable = false;
    // 상자 = 그림 크기 × 배율 (C.486): 그림마다 칸 수가 달라도(돌아다니는 나비 128×88) 1칸 = 같은 굵기. 그림이 뜨기 전에는 CSS 기본(48칸 × 1.7)
    const key = faction?.petArt?.[petId] ?? getPet(petId)?.art ?? '';
    const scale = petPlace(key).scale ?? PET_ART_SCALE;
    // 좌우 반전 (C.486 → C.832): 그림 원본 방향(place.json facing)이 있으면 어느 화면이든 캐릭터 그림이 보는 쪽(charFacing)을 본다 —
    // 전투 몸통박치기·모험 걷기가 그쪽으로 움직인다(사용자 2026-12-11 "요루이치는 걷는 방향이 왜 반대냐"). facing 이 없으면 flip 그대로
    const flipped = petWalkFlip(key);
    if (flipped) { img.style.transform = 'scaleX(-1)'; box.dataset.flip = ''; }
    box.dataset.artKey = key;
    // 상자 크기는 기본(정지) 그림 기준 — 걷기 그림으로 바꿔도 상자·자리는 그대로 (C.800)
    const size = () => { if (img.naturalWidth > 0 && !box.classList.contains('is-walk-art')) { box.style.width = `${img.naturalWidth * scale}px`; box.style.height = `${img.naturalHeight * scale}px`; } };
    img.addEventListener('load', size);
    size();
    box.append(img);
    box.classList.add('has-art');
    // 걷기 그림 (C.800 GDD 9-4 — 사용자 2026-12-10 "요루이치랑 강아지는 걷는 모션 만들어줬잖아. 그거로 움직여야지 모험할 땐"): `<그림 키>-walk` 파일이 있는 펫이면 자동
    const walk = findArtFile(`${key}${PET_WALK_SUFFIX}`);
    const stand = findArtFile(`${key}${PET_STAND_SUFFIX}`); // 서 있기 그림 (C.819): 전투 중
    if (walk) box.dataset.walk = `${BASE.replace(/\/$/, '')}/${walk}`;
    if (stand) box.dataset.stand = `${BASE.replace(/\/$/, '')}/${stand}`;
    if (walk || stand) {
      box.dataset.idle = src;
      box.dataset.scale = String(scale);
    }
  } else box.append(icon(petIconId(petId)));
  return box;
}

/** 캐릭터 옆에 붙는 펫 (없으면 null). label = 펫 이름 */
export function petBuddy(petId: string | null, label: string, faction?: PetArtFaction, skin?: string | null): HTMLElement | null {
  if (!petId) return null;
  const b = petArt(petId, 'bha-pet bha-pet--buddy', faction, skin && getPet(skin) ? skin : petId);
  if (skin && getPet(skin)) petId = skin; // 자리·크기도 겉모습 그림 기준
  // 그림 펫 자리 (C.485): 그림 키마다 맞춘 값만큼 옮긴다 (transform 과 따로 도는 translate — 전투의 튀는 동작과 안 겹침)
  const def = getPet(petId);
  const pl = def && b.classList.contains('has-art') ? petPlace(faction?.petArt?.[petId] ?? def.art) : null;
  if (pl) {
    b.dataset.dx = String(pl.dx);
    b.dataset.dy = String(pl.dy);
    if (pl.dx || pl.dy) b.style.translate = `${pl.dx}px ${pl.dy}px`;
    // 몸 너비에 맞춰 옆으로 (C.487): 붙인 뒤 그림이 뜨는 대로 몇 번 맞춘다.
    // 자리를 다 잡기 전에는 숨겨 둔다 (C.819 — 사용자 2026-12-10 "홈 올 떄 마다 펫 위치잡느라 순간이동하는데 그거 고치고"): 첫 자리 맞춤(·서 있기 그림)이 끝나면 보인다
    b.classList.add('is-placing');
    if (typeof window !== 'undefined') window.setTimeout(() => b.classList.remove('is-placing'), PET_PLACE_TIMEOUT_MS); // 끝내 못 맞추면(몸 그림을 못 읽음) 기본 자리로라도 보인다
    const img = b.querySelector('img');
    const again = () => fitPetToBody(b);
    img?.addEventListener('load', again);
    if (typeof window !== 'undefined') for (const ms of [0, 150, 500, 1200, 2500, 5000]) window.setTimeout(again, ms);
  }
  b.setAttribute('aria-label', `펫: ${label}`);
  b.title = label;
  return b;
}


/** 펫 자리를 못 잡아도 이 시간 뒤에는 보인다 (C.819) */
export const PET_PLACE_TIMEOUT_MS = 2500;

/** 숨겨 둔 펫(is-placing)을 보인다 (C.819): 자리를 잡았고(data-placed) 바꿔 달 그림(서 있기)이 있으면 그것도 붙은 뒤 */
function revealPet(box: HTMLElement): void {
  if (!box.classList.contains('is-placing') || box.dataset.placed === undefined) return;
  if (box.dataset.altWanted && !box.classList.contains('is-walk-art')) return;
  box.classList.remove('is-placing');
}
function placed(box: HTMLElement): true {
  box.dataset.placed = '';
  revealPet(box);
  return true;
}

/** 몸 그림 픽셀 요약 (C.806): 줄마다 보이는 점의 오른쪽 끝(없으면 -1) · 발바닥 줄(몸 기둥 열의 맨 아래) — 그림 원래 칸 단위. 그림·크기별 캐시 */
interface BodyPixels { w: number; h: number; rowRight: Int16Array; feet: number; /** 머리 줄 = 몸 기둥 열의 맨 위 (C.832 — 치켜든 칼·뿔 끝 제외) */ head: number; /** 보이는 점(1) 지도 w×h (C.832 방 펫 겹침) */ mask: Uint8Array; /** 몸 기둥 열 폭(칸) */ bodyW: number; /** 발 가운데 x (C.795 footCenterOf — C.819 방 펫 기준) */ footX: number | null }
const bodyPixCache = new WeakMap<object, BodyPixels | null>();
function bodyPixels(src: HTMLCanvasElement | HTMLImageElement, cacheKey: object): BodyPixels | null {
  if (bodyPixCache.has(cacheKey)) return bodyPixCache.get(cacheKey)!;
  let out: BodyPixels | null = null;
  try {
    const w = src instanceof HTMLCanvasElement ? src.width : src.naturalWidth;
    const h = src instanceof HTMLCanvasElement ? src.height : src.naturalHeight;
    if (w && h) {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(src, 0, 0);
        const d = ctx.getImageData(0, 0, w, h).data;
        const rowRight = new Int16Array(h).fill(-1);
        const col = new Array<number>(w).fill(0);
        const mask = new Uint8Array(w * h);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3]! > 60) { rowRight[y] = x; col[x]!++; mask[y * w + x] = 1; }
        const tall = Math.max(...col) * 0.3;
        let feet = -1;
        for (let y = h - 1; y >= 0 && feet < 0; y--) for (let x = 0; x < w; x++) if (col[x]! >= tall && d[(y * w + x) * 4 + 3]! > 60) { feet = y + 1; break; }
        let c0 = -1, c1 = -1;
        for (let x = 0; x < w; x++) if (col[x]! >= tall) { if (c0 < 0) c0 = x; c1 = x; }
        let head = -1;
        for (let y = 0; y < h && head < 0; y++) for (let x = c0; x <= c1; x++) if (col[x]! >= tall && mask[y * w + x]) { head = y; break; }
        if (feet > 0) out = { w, h, rowRight, feet, head: Math.max(0, head), mask, bodyW: c1 - c0 + 1, footX: footCenterOf(d, w, h) };
      }
    }
  } catch { out = null; }
  bodyPixCache.set(cacheKey, out);
  return out;
}

/** 걷기 화면 몸 그림의 그림 칸 → 걷는 캐릭터 상자(.bha-walker) 안 CSS px (C.806): object-fit contain·아래 가운데 + translateY(--art-dy %)·scale(--art-scale, 기준점 50% 92%).
 *  화면 사각형(getBoundingClientRect)을 안 써서 세로 폰 90° 회전·기기 배율과 상관없다 */
function walkArtMap(art: HTMLElement, sw: number, sh: number): { x: (px: number) => number; y: (py: number) => number; inv: (ly: number) => number } {
  const W = art.offsetWidth, H = art.offsetHeight;
  const s = parseFloat(art.style.getPropertyValue('--art-scale')) || 1;
  const dyp = parseFloat(art.style.getPropertyValue('--art-dy')) || 0;
  const k = Math.min(W / sw, H / sh);
  const l0 = (W - sw * k) / 2, t0 = H - sh * k;
  const ox = W * 0.5, oy = H * 0.92, ty = (dyp / 100) * H;
  const bx = art.offsetLeft, by = art.offsetTop;
  return {
    x: (px) => bx + ox + s * (l0 + px * k - ox),
    y: (py) => by + oy + s * (t0 + py * k - oy) + ty,
    inv: (ly) => ((ly - by - ty - oy) / s + oy - t0) / k,
  };
}

/** 모험 걷기 화면 펫 자리 (C.806 GDD 9-4 — 사용자 2026-12-10 "지금 펫 걸어가는 위치가 이상하단 생각은 안드니?"): 펫이 캐릭터 뒤쪽(보는 반대쪽 = 오른쪽)에
 *  ① 땅에 서는 펫 = 보이는 발바닥이 캐릭터 발바닥 줄(몸 기둥 열 맨 아래)과 같은 높이, 공중 펫(place.json air) = 높이 dy 그대로
 *  ② 가로 = 펫이 차지하는 높이 띠 안에서 캐릭터 보이는 점의 가장 오른쪽 + PET_BODY_GAP 에서 펫의 보이는 왼쪽 끝이 시작(겹침 0). 진화체·외형마다 그림에서 자동, 고정 px 없음.
 *  펫 보이는 상자 = 정지 그림 합집합 상자(cardFit.json)·반전 반영. 계산은 걷는 캐릭터 상자 안 CSS px */
function fitWalkPet(buddy: HTMLElement, walker: HTMLElement): boolean {
  const art = walker.querySelector<HTMLCanvasElement | HTMLImageElement>(':scope > .bha-walker__body > canvas.bha-rigcanvas, :scope > .bha-walker__body > img.bha-walker__img');
  const img = buddy.querySelector<HTMLImageElement>('img.bha-pet__img');
  const key = buddy.dataset.artKey;
  if (!art || !img || !key) return false;
  const restFn = rigRestSnapshot(art);
  if (restFn && art.tagName === 'IMG') return false; // 곧 캔버스로 바뀐다
  const still = restFn ? restFn() : art;
  if (!still || (still instanceof HTMLImageElement && !still.naturalWidth)) return false;
  const body = bodyPixels(still, restFn ?? still);
  if (!body || !art.offsetWidth) return false;
  const idleSrc = buddy.dataset.idle ?? img.getAttribute('src') ?? '';
  const pl = petPlace(key);
  const ps = pl.scale ?? PET_ART_SCALE;
  const nw = buddy.offsetWidth / ps, nh = buddy.offsetHeight / ps;
  if (!(nw > 0 && nh > 0)) return false;
  const b = petCardBox(idleSrc) ?? { x: 0, y: 0, w: nw, h: nh };
  const flip = buddy.dataset.flip !== undefined;
  const map = walkArtMap(art, body.w, body.h);
  // 펫 보이는 상자 (걷는 캐릭터 상자 안, 이동 전)
  const pLeft = buddy.offsetLeft + (flip ? nw - (b.x + b.w) : b.x) * ps;
  const pTop = buddy.offsetTop + b.y * ps, pBottom = buddy.offsetTop + (b.y + b.h) * ps;
  // 공중 펫 = 방·전투와 같은 어깨~머리 (C.838 — 보이는 몸 가운데 = 머리 + 키 × airHeight, 옛 C.806 dy 그대로) · 땅 펫 = 발바닥 줄
  // 몸 형태별 사용자 자리 (C.877): 캐릭터 발 가운데·발바닥 줄 + 값 × (키 ÷ refTall) 에 펫 발바닥 가운데
  const form = charBodyForm(art);
  const fp = petFormPlace(key, form);
  const pCx = pLeft + (b.w * ps) / 2;
  const footCss = map.x(body.footX ?? body.w / 2), feetCss = map.y(body.feet);
  const kf = form ? (feetCss - map.y(body.head)) / (PET_BODY_FORMS.refTall[form] ?? 100) : 0;
  if (form && fp) {
    const fx = footCss + fp.dx * kf - pCx, fy = feetCss + fp.dy * kf - pBottom;
    buddy.style.translate = `${Math.round(fx)}px ${Math.round(fy)}px`;
    buddy.dataset.formPlace = form;
    buddy.dataset.petAnchor = `${form},${fp.dx},${fp.dy}`;
    buddy.dataset.walkFit = `${Math.round(feetCss)}`;
    return true;
  }
  delete buddy.dataset.formPlace;
  const ty = pl.air ? map.y(body.head) + (map.y(body.feet) - map.y(body.head)) * PET_AIR_HEIGHT - (pTop + pBottom) / 2 : map.y(body.feet) - pBottom;
  // 펫 높이 띠 안 캐릭터 가장 오른쪽 점
  const y0 = Math.max(0, Math.floor(map.inv(pTop + ty))), y1 = Math.min(body.h - 1, Math.ceil(map.inv(pBottom + ty)));
  let right = -1;
  for (let y = y0; y <= y1; y++) right = Math.max(right, body.rowRight[y]!);
  if (right < 0) for (let y = 0; y < body.h; y++) right = Math.max(right, body.rowRight[y]!); // 띠에 몸이 없으면(높이 뜬 펫) 몸 전체 오른쪽 끝
  // 틈 = 기본 틈 + 몸 기둥 폭의 WALK_PET_GAP_FRAC (걷는 동안 팔·다리·사슬이 정지 모습보다 뒤로 흔들려도 안 겹치게 — 몸이 클수록 넓게, 고정 px 아님)
  const gap = PET_BODY_GAP + (map.x(body.bodyW) - map.x(0)) * WALK_PET_GAP_FRAC;
  const tx = map.x(right + 1) + gap - pLeft;
  if (form && kf > 0) buddy.dataset.petAnchor = `${form},${Math.round(((pCx + tx - footCss) / kf) * 10) / 10},${Math.round(((pBottom + ty - feetCss) / kf) * 10) / 10}`;
  buddy.style.translate = `${Math.round(tx)}px ${Math.round(ty)}px`;
  buddy.dataset.walkFit = `${Math.round(map.y(body.feet))}`;
  return true;
}

/** 모험 걷기 화면 펫 틈 = 몸 기둥 폭의 이 몫 (C.806 — 걷는 몸동작이 정지 모습보다 뒤로 흔들리는 만큼) */
export const WALK_PET_GAP_FRAC = 0.25;

/** 그림 펫과 몸 사이 틈 (CSS px): 펫 상자의 왼쪽 끝 = 몸 그림의 오른쪽 끝 + 이 값 */
export const PET_BODY_GAP = 4;

/** 몸 그림(종이인형 캔버스 또는 그림)의 불투명 칸이 가로로 어디서 어디까지인가 (0~1). 못 읽으면 null */
export function opaqueSpanX(art: HTMLCanvasElement | HTMLImageElement): { left: number; right: number } | null {
  try {
    const sw = art instanceof HTMLCanvasElement ? art.width : art.naturalWidth;
    const sh = art instanceof HTMLCanvasElement ? art.height : art.naturalHeight;
    if (!sw || !sh) return null;
    const w = Math.min(96, sw), h = Math.max(1, Math.round((sh / sw) * w));
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(art, 0, 0, w, h);
    const d = ctx.getImageData(0, 0, w, h).data;
    let lo = w, hi = -1;
    // 발치 쪽 60%만 본다 — 위로 치켜든 칼·뿔 끝이 아니라 몸통·팔 너비
    for (let y = Math.floor(h * 0.4); y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3]! > 60) { if (x < lo) lo = x; if (x > hi) hi = x; }
    return hi < 0 ? null : { left: lo / w, right: (hi + 1) / w };
  } catch {
    return null; // 캔버스를 못 쓰는 환경(테스트 등)
  }
}

/**
 * 화면 사각형(getBoundingClientRect) → host 안 가로 좌표(CSS px) 계산기 (C.556). 기기 배율(C.554 한 배율 맞춤)·PC 2배(zoom)·세로 폰 90° 회전·
 * 다마고치 줌이 걸려도 펫 이동(translate)은 host 안 px 이라, 화면 px 차이를 그대로 넣으면 배율만큼 어긋나고 돌린 화면에서는 세로 차이가 들어갔다.
 * rotated = 기기를 돌려 놓았나(기기 가로 = 화면 세로), k = host 안 px ÷ 화면 px
 */
export function hostAxisX(host: { offsetWidth: number }, hostRect: { width: number; height: number }, rotated: boolean): { k: number; lo: (r: { left: number; top: number }) => number; len: (r: { width: number; height: number }) => number } {
  const screenLen = rotated ? hostRect.height : hostRect.width;
  const k = host.offsetWidth > 0 && screenLen > 0 ? host.offsetWidth / screenLen : 1;
  return { k, lo: (r) => (rotated ? r.top : r.left), len: (r) => (rotated ? r.height : r.width) };
}

/** 그림 펫을 지금 몸 그림 너비에 맞춰 옆으로 옮긴다 (C.487, 사용자 "스킨 모델에 따라서 거리 자동으로 … 호로처럼 크면 좀 더 옆으로, 인간형같으면 좀 붙어있는 식으로"):
 *  펫 상자 왼쪽 끝 = 몸 그림의 불투명한 오른쪽 끝 + PET_BODY_GAP, 거기에 자리 값(dx·dy)을 더한다. 몸 그림을 못 읽으면 CSS 기본 자리 그대로 */
/**
 * 한 번 맞춘 펫 → 그때 잰 몸(종이인형이면 그 기본 정지 모습 스냅숏 함수, 아니면 그림 요소)과 몸 상자 크기 (C.563).
 * 같은 몸이면 다시 재지 않는다 — 대기·걷기·공격 동작 중 다시 불려도 펫 자리는 그대로. 몸이 바뀌면(진화·외형·스킨) 새로 잰다
 */
const fittedTo = new WeakMap<HTMLElement, { key: object; w: number }>();

export function fitPetToBody(buddy: HTMLElement): boolean {
  const host = buddy.parentElement;
  if (!host || !buddy.isConnected) return false;
  const pimg = buddy.querySelector?.<HTMLImageElement>('img.bha-pet__img') ?? null;
  if (pimg && !pimg.naturalWidth) return false; // 펫 그림이 떠서 상자 크기가 정해진 뒤에 (C.819 — 먼저 맞추면 크기가 바뀌며 한 번 튐)
  if (host.classList?.contains('bha-walker') && !buddy.classList.contains('bha-pet--second')) return fitWalkPet(buddy, host) && placed(buddy); // 모험 걷기 화면 = 그림 픽셀 기준 (C.806)
  const dx = Number(buddy.dataset.dx ?? 0), dy = Number(buddy.dataset.dy ?? 0);
  const ax = hostAxisX(host, host.getBoundingClientRect(), currentFit().rotated);
  // 2번째 칸 펫 (C.506 추성): 1번째 펫 바로 오른쪽
  const lead = buddy.classList.contains('bha-pet--second') ? host.querySelector<HTMLElement>('.bha-pet:not(.bha-pet--second)') : null;
  if (lead) {
    const lf = fittedTo.get(lead);
    if (!lf) return false; // 1번째 펫이 자리를 잡은 뒤에 (그 자리 기준)
    const done = fittedTo.get(buddy);
    if (done && done.key === lf.key && done.w === lf.w) return true;
    buddy.style.translate = 'none';
    const lr = lead.getBoundingClientRect();
    const shift = (ax.lo(lr) + ax.len(lr) - ax.lo(buddy.getBoundingClientRect())) * ax.k + PET_BODY_GAP;
    buddy.style.translate = `${Math.round(shift)}px ${dy}px`;
    fittedTo.set(buddy, lf);
    return placed(buddy);
  }
  const art = [...host.querySelectorAll<HTMLCanvasElement | HTMLImageElement>('canvas.bha-rigcanvas, img')].find((e) => !e.closest('.bha-pet'));
  if (!art) return false;
  // 종이인형은 지금 그려진 동작 프레임이 아니라 기본 정지 모습(대기 첫 자세)으로 잰다 (C.563, GDD 9-4) — 부위 그림이 오기 전이면 나중에
  const restFn = rigRestSnapshot(art);
  if (restFn && art.tagName === 'IMG') return false; // 종이인형 정지 그림 img 는 곧 캔버스로 바뀐다 — 상자 크기가 달라 캔버스가 붙은 뒤에 잰다
  const key: object = restFn ?? art;
  const done = fittedTo.get(buddy);
  if (done && done.key === key && done.w === art.offsetWidth) return placed(buddy);
  const still = restFn ? restFn() : art;
  if (host.classList?.contains('bha-char') && pimg && still) { // 방 = 발 가운데 기준 (C.819)
    if (!fitRoomPet(buddy, art, still, key, pimg, ax, dx)) return false;
    fittedTo.set(buddy, { key, w: art.offsetWidth });
    return placed(buddy);
  }
  const span = still ? opaqueSpanX(still) : null;
  if (!span || !still) return false;
  const ar = art.getBoundingClientRect();
  if (!ax.len(ar)) return false;
  const mirrored = new DOMMatrixReadOnly(getComputedStyle(art).transform).a < 0;
  const bodyRight = mirrored ? ax.lo(ar) + ax.len(ar) - span.left * ax.len(ar) : ax.lo(ar) + span.right * ax.len(ar);
  buddy.style.translate = 'none';
  const shift = (bodyRight - ax.lo(buddy.getBoundingClientRect())) * ax.k + PET_BODY_GAP;
  // 높이 (C.832): 땅 펫 발바닥 = 캐릭터 발바닥 줄, 공중 펫 = 어깨~머리 높이 — 몸 그림을 못 읽으면 옛 dy
  const body = pimg ? bodyPixels(still, key) : null;
  const ay = hostAxisY(host, host.getBoundingClientRect(), currentFit().rotated);
  const frame = body ? artFrame(art, body, ax, ay) : null;
  const geo = frame ? petGeom(buddy, ax, ay) : null;
  if (geo && pimg && !buddy.dataset.stand) footFromMask(geo, petMask(pimg));
  const lift = body && frame && geo ? petLiftY(geo, frame, body, petPlace(buddy.dataset.artKey ?? '').air === true) : null;
  const ty = lift !== null ? Math.round(lift * ay.k) : dy;
  // 몸 형태별 사용자 자리 (C.877): 있으면 그대로 (자동 비키기 없음)
  const form = charBodyForm(art);
  const fp = petFormPlace(buddy.dataset.artKey ?? '', form);
  if (form && fp && body && frame && geo) {
    buddy.style.translate = 'none';
    const r = formShift(geo, frame, body, ax, ay, form, fp);
    markAnchor(buddy, geo, form, r, r.sx, r.sy, ax, ay);
    buddy.dataset.formPlace = form;
    buddy.style.translate = `${Math.round(r.sx * ax.k)}px ${Math.round(r.sy * ay.k)}px`;
    fittedTo.set(buddy, { key, w: art.offsetWidth });
    return placed(buddy);
  }
  delete buddy.dataset.formPlace;
  let tx = shift + dx;
  // 몸에 안 겹치게 (C.869 — 사용자 2026-12-14 "펫 … 다 몸에 겹치잖아"): 가로 기준은 몸 아래 60% 폭이라 어깨~머리 높이 공중 펫이 머리·어깨에 걸릴 수 있다 → 겹치면 1px씩 오른쪽, 비켰으면 틈만큼 더
  const pm = pimg && lift !== null && body && frame && geo ? petMask(pimg) : null;
  if (pm && body && frame && geo && lift !== null) {
    let sx = tx / ax.k;
    const sx0 = sx;
    for (let i = 0; i < 200 && petOverlap(pm, geo, frame, body, sx, lift) > 0; i++) sx += 1;
    if (sx > sx0) tx = (sx + PET_BODY_GAP / ax.k) * ax.k;
  }
  if (form && body && frame && geo) markAnchor(buddy, geo, form, formShift(geo, frame, body, ax, ay, form, null), tx / ax.k, ty / ay.k, ax, ay);
  buddy.style.translate = `${Math.round(tx)}px ${ty}px`;
  fittedTo.set(buddy, { key, w: art.offsetWidth });
  return placed(buddy);
}

/** 캐릭터 그림의 몸 형태 (C.877, place.json bodyForms): 종이인형 = '<뼈대 id>/<몸 id>'(rigAnim 이 붙인 data-rig-body), 아니면 그림 파일 이름. 모르면 null */
export function charBodyForm(art: HTMLElement): string | null {
  const rb = art.dataset?.rigBody;
  if (rb) return petBodyFormOf(rb);
  const src = art.getAttribute?.('src') ?? '';
  const file = src.slice(src.lastIndexOf('/') + 1).replace(/\.[a-z0-9]+(\?.*)?$/i, '');
  return petBodyFormOf(null, file);
}

/** 형태별 자리 계산 (C.877, 화면 단위 host 축): 캐릭터 발 가운데·발바닥 줄 + 사용자 값 × (이 화면 캐릭터 키 ÷ refTall) 에 펫 보이는 몸 아래 가운데가 오게 옮길 칸.
 *  anchor = 지금 자리의 (펫 발 가운데 − 캐릭터 발 가운데, 펫 발바닥 − 캐릭터 발바닥) ÷ 배율 = 형태 값과 같은 단위 (확인·배치 도구 처음 값용) */
function formShift(g: PetGeom, f: ArtFrame, body: BodyPixels, ax: AxisX, ay: AxisY, form: string, fp: { dx: number; dy: number } | null): { sx: number; sy: number; k: number; foot: number; feet: number } {
  const fx = body.footX ?? body.w / 2;
  const foot = f.left + ((f.mirrored ? body.w - fx : fx) / body.w) * f.w;
  const feet = f.top + (body.feet / body.h) * f.h, head = f.top + (body.head / body.h) * f.h;
  const k = ((feet - head) * ay.k) / (PET_BODY_FORMS.refTall[form] ?? 100); // CSS px 값 → 이 화면 배율
  const cx = (g.visLeft + g.visRight) / 2;
  return fp ? { sx: foot + (fp.dx * k) / ax.k - cx, sy: feet + (fp.dy * k) / ay.k - g.bot, k, foot, feet } : { sx: 0, sy: 0, k, foot, feet };
}
/** 놓은 뒤 확인값 (C.877): data-pet-anchor = "형태,dx,dy" (형태 값 단위, 소수 1자리) — 측정·배치 도구 처음 값 */
function markAnchor(buddy: HTMLElement, g: PetGeom, form: string | null, r: { k: number; foot: number; feet: number }, sx: number, sy: number, ax: AxisX, ay: AxisY): void {
  if (!form || !(r.k > 0)) return;
  const dx = (((g.visLeft + g.visRight) / 2 + sx - r.foot) * ax.k) / r.k, dy = ((g.bot + sy - r.feet) * ay.k) / r.k;
  buddy.dataset.petAnchor = `${form},${Math.round(dx * 10) / 10},${Math.round(dy * 10) / 10}`;
  buddy.dataset.charAnchor = `${Math.round(r.foot * 10) / 10},${Math.round(r.feet * 10) / 10},${Math.round(r.k * (PET_BODY_FORMS.refTall[form] ?? 100) * 10) / 10}`; // 캐릭터 발 가운데·발바닥 줄(화면 px)·키(CSS px)
}

/** 방 펫 자리 (C.819 GDD 9-4 — 사용자 2026-12-10 "호로일 때 너무 멀리있어 펫이. 붕옥을 가리잖아. 이거 호로일 때 펫 위치 좀 땡기고"):
 *  옛 기준(몸 아래 60% 의 오른쪽 끝 — 덩치 호로는 팔·발톱이 넓어 멀리 나감) 대신 캐릭터 발 가운데(C.795 몸 기둥 판정)에서 몸 기둥 반폭 × ROOM_PET_REACH(place.json roomReach) + 틈.
 *  펫 보이는 왼쪽 끝(합집합 상자 cardFit.json·반전 반영)이 그 자리에서 시작. 몸 폭은 그림에서 자동(종족 분기 없음). 펫은 캐릭터 뒤 레이어라 살짝 겹쳐도 캐릭터가 앞.
 *  C.832: 높이 = petLiftY(땅 펫 발바닥 = 캐릭터 발바닥 줄, 공중 펫 = 어깨~머리) · 겹침 > roomMaxOverlap 이면 오른쪽 방 물건을 가리기 직전까지 비킨다 */
function fitRoomPet(buddy: HTMLElement, art: HTMLElement, still: HTMLCanvasElement | HTMLImageElement, key: object, pimg: HTMLImageElement, ax: ReturnType<typeof hostAxisX>, dx: number): boolean {
  const body = bodyPixels(still, key);
  if (!body || body.footX === null) return false;
  const ar = art.getBoundingClientRect();
  const alen = ax.len(ar);
  if (!alen) return false;
  const mirrored = new DOMMatrixReadOnly(getComputedStyle(art).transform).a < 0;
  const foot = ax.lo(ar) + (mirrored ? 1 - body.footX / body.w : body.footX / body.w) * alen;
  const half = (body.bodyW / 2 / body.w) * alen;
  buddy.style.translate = 'none';
  const host = buddy.parentElement!;
  const ay = hostAxisY(host, host.getBoundingClientRect(), currentFit().rotated);
  const geo = petGeom(buddy, ax, ay);
  const frame = artFrame(art, body, ax, ay);
  if (!geo || !frame) return false;
  // 가로 (C.819): 펫 보이는 왼쪽 끝 = 발 가운데 + 몸 기둥 반폭 × roomReach + 틈 + 펫별 dx (화면 단위)
  let sx = foot + half * ROOM_PET_REACH - geo.visLeft + (PET_BODY_GAP + dx) / ax.k;
  // 세로 (C.832): 땅 펫 발바닥 = 캐릭터 발바닥 줄 · 공중 펫 = 어깨~머리 높이 (옛 dy 대신). 방은 기본 그림 그대로라 첫 장의 실제 발바닥 줄로 (합집합 상자보다 1~2px 정확)
  const pm = petMask(pimg);
  footFromMask(geo, pm);
  const sy = petLiftY(geo, frame, body, petPlace(buddy.dataset.artKey ?? '').air === true);
  // 몸 형태별 사용자 자리 (C.877 — 사용자 "내가 잡아놓은대로 하면 되는데"): 있으면 그대로, 자동 비키기 없음
  const form = charBodyForm(art);
  const fp = petFormPlace(buddy.dataset.artKey ?? '', form);
  if (form && fp) {
    const r = formShift(geo, frame, body, ax, ay, form, fp);
    markAnchor(buddy, geo, form, r, r.sx, r.sy, ax, ay);
    buddy.dataset.formPlace = form;
    buddy.dataset.roomFit = `${Math.round(foot)},${Math.round(half)}`;
    buddy.style.translate = `${Math.round(r.sx * ax.k)}px ${Math.round(r.sy * ay.k)}px`;
    return true;
  }
  delete buddy.dataset.formPlace;
  // 겹침 (C.832 — 사용자 2026-12-11 "펫 위치 조정 다시", 사신 방 펫이 다리·칼을 가림): 캐릭터와 겹친 몫이 roomMaxOverlap 보다 크면 1px씩 오른쪽으로 —
  // 오른쪽 방 물건(붕옥 등, 펫 높이 띠에 걸친 것)을 가리기 직전까지만 (C.819 붕옥 안 가림 유지). 종족 분기 없음, 그림에서 자동
  if (pm) {
    const gap = PET_BODY_GAP / ax.k;
    let cap = Infinity;
    for (const p of host.parentElement?.querySelectorAll<HTMLElement>('.bha-prop') ?? []) {
      const r = p.getBoundingClientRect();
      if (!ax.len(r) && !p.hidden && p.isConnected && getComputedStyle(p).display !== 'none') return false; // 방 물건 자리가 아직 안 잡힘 — 다음 맞춤에 (넘어서 붕옥을 가리지 않게)
      if (!ax.len(r) || ax.lo(r) <= foot) continue;
      // 물건 단추 상자가 아니라 안에 보이는 그림·이름표 하나하나 (C.838 — 단추 안쪽 빈 여백 11px 때문에 펫이 겹침 한도까지 못 비키던 것)
      const parts = [...p.querySelectorAll<HTMLElement>('img, canvas, svg, span, b, small')].filter((e) => !e.querySelector('img, canvas, svg')).map((e) => e.getBoundingClientRect()).filter((q) => ax.len(q) > 0 && ay.len(q) > 0);
      for (const q of parts.length ? parts : [r]) {
        const qLo = ay.lo(q), qHi = qLo + ay.len(q);
        if (qHi < geo.top + sy || qLo > geo.bot + sy) continue;
        cap = Math.min(cap, ax.lo(q) - gap - geo.visRight);
      }
    }
    cap = Math.max(cap, sx);
    const sx0 = sx;
    for (let i = 0; i < 400 && sx + 1 <= cap && petOverlap(pm, geo, frame, body, sx, sy) > ROOM_PET_MAX_OVERLAP - ROOM_PET_OVERLAP_MARGIN; i++) sx += 1; // 정지 모습 기준 + 대기 동작 흔들림 여유 (C.838)
    if (sx > sx0) sx = Math.min(cap, sx + gap); // 비켰으면 몸에서 틈만큼 더 (C.869 — 대기 동작 흔들림에도 몸에 안 닿게)
    buddy.dataset.roomOverlap = String(Math.round(petOverlap(pm, geo, frame, body, sx, sy) * 1000) / 10); // 확인용 %
  }
  buddy.dataset.roomFit = `${Math.round(foot)},${Math.round(half)}`; // 발 가운데·몸 기둥 반폭 (화면 px, 확인용)
  if (form) markAnchor(buddy, geo, form, formShift(geo, frame, body, ax, ay, form, null), sx, sy, ax, ay);
  buddy.style.translate = `${Math.round(sx * ax.k)}px ${Math.round(sy * ay.k)}px`;
  return true;
}

/** hostAxisX 의 세로판 (C.832): host 안 세로 좌표. 세로 폰 90° 회전(viewport.ts rotate(90deg)) = host 아래쪽 → 화면 왼쪽 */
export function hostAxisY(host: { offsetHeight: number }, hostRect: { width: number; height: number }, rotated: boolean): { k: number; lo: (r: { left: number; top: number; width: number }) => number; len: (r: { width: number; height: number }) => number } {
  const screenLen = rotated ? hostRect.width : hostRect.height;
  const k = host.offsetHeight > 0 && screenLen > 0 ? host.offsetHeight / screenLen : 1;
  return { k, lo: (r) => (rotated ? -(r.left + r.width) : r.top), len: (r) => (rotated ? r.width : r.height) };
}
type AxisX = ReturnType<typeof hostAxisX>;
type AxisY = ReturnType<typeof hostAxisY>;

/** 몸 그림이 실제로 그려진 칸 (C.832, 화면 단위 host 축): object-fit contain 이면 그림 비율·object-position 대로, 아니면 상자 전체. mirrored = 좌우 반전 */
interface ArtFrame { left: number; top: number; w: number; h: number; mirrored: boolean }
function artFrame(art: HTMLElement, body: BodyPixels, ax: AxisX, ay: AxisY): ArtFrame | null {
  const ar = art.getBoundingClientRect();
  const aw = ax.len(ar), ah = ay.len(ar);
  if (!aw || !ah) return null;
  const cs = getComputedStyle(art);
  let left = ax.lo(ar), top = ay.lo(ar), w = aw, h = ah;
  if (cs.objectFit === 'contain') {
    const k = Math.min(aw / body.w, ah / body.h);
    w = body.w * k; h = body.h * k;
    const [px = '50%', py = '50%'] = (cs.objectPosition || '50% 50%').split(' ');
    const frac = (v: string): number => (v.endsWith('%') ? parseFloat(v) / 100 : 0.5);
    left += (aw - w) * frac(px);
    top += (ah - h) * frac(py);
  }
  return { left, top, w, h, mirrored: cs.transform !== 'none' && new DOMMatrixReadOnly(cs.transform).a < 0 };
}

/** 펫 상자 (C.832, translate 없는 자리, 화면 단위 host 축): 기본(정지) 그림 칸 수 nw×nh · 보이는 몸(합집합 상자 cardFit.json, 반전 반영)의 위·아래·왼쪽·오른쪽 */
interface PetGeom { nw: number; nh: number; flip: boolean; bx: number; by: number; bw: number; bh: number; top: number; bot: number; visLeft: number; visRight: number }
function petGeom(buddy: HTMLElement, ax: AxisX, ay: AxisY): PetGeom | null {
  const ps = petPlace(buddy.dataset.artKey ?? '').scale ?? PET_ART_SCALE;
  const nw = buddy.offsetWidth / ps, nh = buddy.offsetHeight / ps;
  if (!(nw > 0 && nh > 0)) return null;
  const pimg = buddy.querySelector<HTMLImageElement>('img.bha-pet__img');
  const b = petCardBox(buddy.dataset.idle ?? pimg?.getAttribute('src') ?? '') ?? { x: 0, y: 0, w: nw, h: nh };
  const flip = buddy.dataset.flip !== undefined;
  const br = buddy.getBoundingClientRect();
  const bx = ax.lo(br), by = ay.lo(br), bw = ax.len(br), bh = ay.len(br);
  const l = flip ? nw - (b.x + b.w) : b.x;
  return { nw, nh, flip, bx, by, bw, bh, top: by + (b.y / nh) * bh, bot: by + ((b.y + b.h) / nh) * bh, visLeft: bx + (l / nw) * bw, visRight: bx + ((l + b.w) / nw) * bw };
}

/** 펫 세로 이동 (C.832 GDD 9-4 — 사용자 2026-12-11 "발 높이가 캐릭터랑 맞아야지" · "나비 위치 이상함", 화면 단위): 몸 그림 픽셀에서 자동, 고정 px·종족 분기 없음.
 *  땅 펫 = 보이는 발바닥이 캐릭터 발바닥 줄(몸 기둥 열 맨 아래 — 모험 걷기 C.806 과 같은 규칙) · 공중 펫(air) = 보이는 몸 가운데가 머리 + 키 × airHeight(어깨~머리) */
function petLiftY(g: PetGeom, f: ArtFrame, body: BodyPixels, air: boolean): number {
  const feetY = f.top + (body.feet / body.h) * f.h, headY = f.top + (body.head / body.h) * f.h;
  const tall = g.bot - g.top;
  const top = air ? headY + (feetY - headY) * PET_AIR_HEIGHT - tall / 2 : feetY - tall;
  return top - g.top;
}

/** 땅 펫 발바닥 줄을 합집합 상자 대신 기본 그림의 실제 맨 아래 보이는 줄로 (C.832 — 1~2px 정확). 다른 그림(서 있기)으로 바꾼 펫은 그대로 */
function footFromMask(geo: PetGeom, pm: { h: number; pts: Int16Array } | null): void {
  if (!pm || !pm.pts.length) return;
  let low = 0;
  for (let i = 1; i < pm.pts.length; i += 2) low = Math.max(low, pm.pts[i]! + 1);
  geo.bot = geo.by + (low / pm.h) * geo.bh;
}

/** 펫 기본 그림 보이는 점 지도 (C.832, 그림 칸 단위 — 겹침 셈). 그림별 캐시 */
const petMaskCache = new Map<string, { w: number; h: number; pts: Int16Array } | null>();
function petMask(img: HTMLImageElement): { w: number; h: number; pts: Int16Array } | null {
  const src = img.getAttribute('src') ?? '';
  if (petMaskCache.has(src)) return petMaskCache.get(src)!;
  let out: { w: number; h: number; pts: Int16Array } | null = null;
  try {
    const w = img.naturalWidth, h = img.naturalHeight;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (ctx && w && h) {
      ctx.drawImage(img, 0, 0);
      const d = ctx.getImageData(0, 0, w, h).data;
      const pts: number[] = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3]! > 60) pts.push(x, y);
      out = { w, h, pts: Int16Array.from(pts) };
    }
  } catch { out = null; }
  petMaskCache.set(src, out);
  return out;
}

/** 펫 보이는 점 중 캐릭터 보이는 점과 같은 곳에 놓인 몫 (C.832, 0~1): 펫을 (sx, sy) 만큼 옮겼을 때 */
function petOverlap(pm: { w: number; h: number; pts: Int16Array }, g: PetGeom, f: ArtFrame, body: BodyPixels, sx: number, sy: number): number {
  const n = pm.pts.length / 2;
  if (!n) return 0;
  let hit = 0;
  for (let i = 0; i < pm.pts.length; i += 2) {
    const px = pm.pts[i]!, py = pm.pts[i + 1]!;
    const x = g.bx + (((g.flip ? pm.w - 1 - px : px) + 0.5) / pm.w) * g.bw + sx;
    const y = g.by + ((py + 0.5) / pm.h) * g.bh + sy;
    let u = Math.floor(((x - f.left) / f.w) * body.w);
    const v = Math.floor(((y - f.top) / f.h) * body.h);
    if (f.mirrored) u = body.w - 1 - u;
    if (u >= 0 && v >= 0 && u < body.w && v < body.h && body.mask[v * body.w + u]) hit++;
  }
  return hit / n;
}
