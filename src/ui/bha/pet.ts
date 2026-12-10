// 펫 표시 (GDD 90장, C.144 임시): 방·원정에서 캐릭터 옆에 작게. 그림 키(펫 데이터 art)에 파일이 있으면 그림, 없으면 효과 아이콘이 든 원.
import { artUrls } from '../../data/art/manifest';
import { findArtFile } from '../../data/art/files';
import CARD_FIT from '../../data/pets/cardFit.json';
import { getPet, petPlace, petWalkFlip, PET_ART_SCALE, ROOM_PET_REACH, type PetEffect } from '../../data/pets';
import type { FactionConfig } from '../../engine/faction';

/** 종족 설정에서 펫 그림 키만 읽는다 (GDD 9-4, C.477) */
export type PetArtFaction = Pick<FactionConfig, 'petArt'>;
import { el, icon } from './dom';
import { fitArt, footCenterOf, iconArt } from './itemUi';
import { currentFit } from './viewport';
import { rigRestSnapshot } from './rigAnim';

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
  return src ? fitArt(src, undefined, petCardBox(src)) : iconArt(petIconId(petId));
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

/** 모험 걷기 화면 펫 방향 (C.802 GDD 9-4 — 마스터 "걷는 동안 펫은 항상 캐릭터가 걷는(바라보는) 방향을 보게"): 그림 원본 방향(place.json facing)이 있으면
 *  캐릭터 그림 방향(charFacing — 그림 규칙 '왼쪽을 보는 그림')을 보게 반전. 걷기·멈춤 모두. 방·전투는 flip 그대로(이 함수를 안 부름). 한 번만 */
export function faceWalkDirection(box: HTMLElement): void {
  const key = box.dataset.artKey;
  const img = box.querySelector<HTMLImageElement>('img.bha-pet__img');
  if (!key || !img || box.dataset.walkFaced !== undefined) return;
  box.dataset.walkFaced = '';
  const flip = petWalkFlip(key);
  img.style.transform = flip ? 'scaleX(-1)' : '';
  if (flip) box.dataset.flip = ''; else delete box.dataset.flip;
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
    if (petPlace(key).flip) img.style.transform = 'scaleX(-1)'; // 좌우 반전 (C.486)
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
      if (petPlace(key).flip) box.dataset.flip = '';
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
interface BodyPixels { w: number; h: number; rowRight: Int16Array; feet: number; /** 몸 기둥 열 폭(칸) */ bodyW: number; /** 발 가운데 x (C.795 footCenterOf — C.819 방 펫 기준) */ footX: number | null }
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
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3]! > 60) { rowRight[y] = x; col[x]!++; }
        const tall = Math.max(...col) * 0.3;
        let feet = -1;
        for (let y = h - 1; y >= 0 && feet < 0; y--) for (let x = 0; x < w; x++) if (col[x]! >= tall && d[(y * w + x) * 4 + 3]! > 60) { feet = y + 1; break; }
        let c0 = -1, c1 = -1;
        for (let x = 0; x < w; x++) if (col[x]! >= tall) { if (c0 < 0) c0 = x; c1 = x; }
        if (feet > 0) out = { w, h, rowRight, feet, bodyW: c1 - c0 + 1, footX: footCenterOf(d, w, h) };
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
  const ty = pl.air ? pl.dy : map.y(body.feet) - pBottom;
  // 펫 높이 띠 안 캐릭터 가장 오른쪽 점
  const y0 = Math.max(0, Math.floor(map.inv(pTop + ty))), y1 = Math.min(body.h - 1, Math.ceil(map.inv(pBottom + ty)));
  let right = -1;
  for (let y = y0; y <= y1; y++) right = Math.max(right, body.rowRight[y]!);
  if (right < 0) for (let y = 0; y < body.h; y++) right = Math.max(right, body.rowRight[y]!); // 띠에 몸이 없으면(높이 뜬 펫) 몸 전체 오른쪽 끝
  // 틈 = 기본 틈 + 몸 기둥 폭의 WALK_PET_GAP_FRAC (걷는 동안 팔·다리·사슬이 정지 모습보다 뒤로 흔들려도 안 겹치게 — 몸이 클수록 넓게, 고정 px 아님)
  const gap = PET_BODY_GAP + (map.x(body.bodyW) - map.x(0)) * WALK_PET_GAP_FRAC;
  const tx = map.x(right + 1) + gap - pLeft;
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
    if (!fitRoomPet(buddy, art, still, key, pimg, ax, dx, dy)) return false;
    fittedTo.set(buddy, { key, w: art.offsetWidth });
    return placed(buddy);
  }
  const span = still ? opaqueSpanX(still) : null;
  if (!span) return false;
  const ar = art.getBoundingClientRect();
  if (!ax.len(ar)) return false;
  const mirrored = new DOMMatrixReadOnly(getComputedStyle(art).transform).a < 0;
  const bodyRight = mirrored ? ax.lo(ar) + ax.len(ar) - span.left * ax.len(ar) : ax.lo(ar) + span.right * ax.len(ar);
  buddy.style.translate = 'none';
  const shift = (bodyRight - ax.lo(buddy.getBoundingClientRect())) * ax.k + PET_BODY_GAP;
  buddy.style.translate = `${Math.round(shift + dx)}px ${dy}px`;
  fittedTo.set(buddy, { key, w: art.offsetWidth });
  return placed(buddy);
}

/** 방 펫 자리 (C.819 GDD 9-4 — 사용자 2026-12-10 "호로일 때 너무 멀리있어 펫이. 붕옥을 가리잖아. 이거 호로일 때 펫 위치 좀 땡기고"):
 *  옛 기준(몸 아래 60% 의 오른쪽 끝 — 덩치 호로는 팔·발톱이 넓어 멀리 나감) 대신 캐릭터 발 가운데(C.795 몸 기둥 판정)에서 몸 기둥 반폭 × ROOM_PET_REACH(place.json roomReach) + 틈.
 *  펫 보이는 왼쪽 끝(합집합 상자 cardFit.json·반전 반영)이 그 자리에서 시작. 몸 폭은 그림에서 자동(종족 분기 없음). 펫은 캐릭터 뒤 레이어라 살짝 겹쳐도 캐릭터가 앞 */
function fitRoomPet(buddy: HTMLElement, art: HTMLElement, still: HTMLCanvasElement | HTMLImageElement, key: object, pimg: HTMLImageElement, ax: ReturnType<typeof hostAxisX>, dx: number, dy: number): boolean {
  const body = bodyPixels(still, key);
  if (!body || body.footX === null) return false;
  const ar = art.getBoundingClientRect();
  const alen = ax.len(ar);
  if (!alen) return false;
  const mirrored = new DOMMatrixReadOnly(getComputedStyle(art).transform).a < 0;
  const foot = ax.lo(ar) + (mirrored ? 1 - body.footX / body.w : body.footX / body.w) * alen;
  const half = (body.bodyW / 2 / body.w) * alen;
  const nw = pimg.naturalWidth;
  const b = petCardBox(buddy.dataset.idle ?? pimg.getAttribute('src') ?? '') ?? { x: 0, y: 0, w: nw, h: pimg.naturalHeight };
  const flip = petPlace(buddy.dataset.artKey ?? '').flip === true;
  buddy.style.translate = 'none';
  const br = buddy.getBoundingClientRect();
  const visLeft = ax.lo(br) + ((flip ? nw - (b.x + b.w) : b.x) / nw) * ax.len(br);
  const shift = (foot + half * ROOM_PET_REACH - visLeft) * ax.k + PET_BODY_GAP;
  buddy.dataset.roomFit = `${Math.round(foot)},${Math.round(half)}`; // 발 가운데·몸 기둥 반폭 (화면 px, 확인용)
  buddy.style.translate = `${Math.round(shift + dx)}px ${dy}px`;
  return true;
}
