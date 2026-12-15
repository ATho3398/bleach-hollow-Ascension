// 메인 방 화면의 장면 부품 (GDD 16장, T-1): 방 배경·물건·캐릭터. 그림은 src/data/art 매니페스트의 키로 참조하고,
// 파일이 없으면 코드로 만든 자리표시 도형(CSS)이 나온다. 나중에 매니페스트에 파일만 적으면 같은 자리에 그림이 들어간다.
import { artUrls, charArt, type ArtUrls } from '../../data/art/manifest';
import type { ExtraProp, MarketSpot, RoomConfig, RoomFloorConfig, RoomProp, WorldPlace } from '../../engine/faction';
import { animOf, bindAnim } from './animPlayer';
import { button, el, emptyArtMark, icon } from './dom';
import { bgBox, footOnFloor, REF_LIFT, REF_SCENE } from './roomFloor';
import { showToast } from './nest';

const BASE = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';

/** 물건 → 자리표시 아이콘(스프라이트). 그림이 들어오면 쓰이지 않는다. 장터 안 자리(GDD 127장 2)도 같은 물건 단추를 쓴다 */
export const PROP_ICON: Record<RoomProp | MarketSpot | WorldPlace, string> = {
  altar: 'i-practice', book: 'i-shelf', chest: 'i-deck', market: 'i-flag-win', shop: 'i-heal', spa: 'i-tile-rest', wanderer: 'i-special',
  gearShop: 'i-guard', skinShop: 'i-rare', traitShop: 'i-slot', smith: 'i-attack', // 상점 4곳 (GDD 150장 2): shop = 소모품 상점 · 대장장이 (153장 2)
  outside: 'i-loop', home: 'i-nest', adventure: 'i-loop', tower: 'i-title', // 월드맵 물건·월드맵 장소 (GDD 130장, C.204 · 탑 139장 1)
  hogyoku: 'i-evolve', // 방 붕옥 (GDD 12-2): 그림 prop-hogyoku.png(C.421)가 있으면 그림, 이 아이콘은 그림이 빠졌을 때만
  rank: 'i-flag-win', // 월드맵 번호 쟁탈전·진급 시험 (GDD 241-C 3): 그림 대기 — 진급 시험 화면의 깃발과 같은 아이콘
};

/** 방 장면 틀. 배경 그림이 있으면 --room-art 로 깔린다 */
export function sceneBox(room: Pick<RoomConfig, 'shape' | 'sceneArt'>): HTMLElement {
  const box = el('div', `bha-room__scene bha-room--${room.shape}`);
  const { src } = artUrls(room.sceneArt, BASE);
  if (src) {
    box.classList.add('has-art');
    // 사용자 정의 속성 안의 url() 은 CSS 파일 기준으로 풀려(상대 경로 배포에서 assets/ 아래를 찾는다) 문서 기준 절대 주소로 바꿔 넣는다
    const abs = typeof document === 'undefined' ? src : new URL(src, document.baseURI).href;
    box.style.setProperty('--room-art', `url("${abs}")`);
  }
  // 자리표시 배경: 벽·바닥 면 (그림이 있으면 CSS 가 숨긴다)
  box.append(el('span', 'bha-room__wall'), el('span', 'bha-room__floor'));
  return box;
}

export interface PropOpts {
  /** 물건 id. 새 물건(GDD 175장)은 자기 id 라 icon·artKey 를 같이 준다 */
  prop: RoomProp | MarketSpot | WorldPlace | string;
  name: string;
  x: number;
  y: number;
  /** 크기 배율 (기본 1) */
  scale?: number;
  art: boolean;
  /** 수치·상태 표시 (덱 비어 있음 등) */
  alert?: boolean;
  /** 제 그림(prop.<물건>)이 없을 때 대신 쓸 그림 키 — 장터 물건은 상점 그림 (C.201, 장터 그림 대기) */
  fallbackArt?: string;
  /** 그림 키를 prop.<물건> 대신 이것으로 (같은 물건이 화면마다 다른 그림 — 시장의 월드맵 물건 = 지도 그림, C.255 · 새 물건은 자기 키, GDD 175장) */
  artKey?: string;
  /** 그림이 없을 때 아이콘 (기본 PROP_ICON) — 새 물건·배치 도구에서 고른 아이콘 */
  icon?: string;
}

/** 잠긴 물건 자물쇠: 그 물건 그림 칸 안쪽 오른쪽 아래 귀퉁이에 (다른 물건 이름표와 안 겹치게 — 방·월드맵·시장 공통, C.265) */
export function lockProp(b: HTMLElement): void {
  const lock = icon('i-lock');
  lock.classList.add('bha-prop__lock');
  (b.querySelector('.bha-prop__shape') ?? b).append(lock);
}

/** 방 안 물건 = 선택 항목(button). 이름표는 항상 보인다 */
export function propButton(o: PropOpts): HTMLButtonElement {
  const b = el('button', `bha-art bha-prop bha-prop--${o.prop}${o.alert ? ' is-alert' : ''}`);
  b.type = 'button';
  b.dataset.prop = o.prop;
  // 발 기준점 (x, y = 장면 %): 첫 그림용 값. 실제 위치는 layoutOnFloor 가 바닥 안으로 끌어 다시 놓는다
  b.style.left = `${o.x}%`;
  b.style.top = `${o.y}%`;
  // 배치 배율(종족 설정 layout) × 그림 배율(ART_MANIFEST prop.<물건>.scale — 월드맵 물건 1.5·장비 상점 1.2, GDD 160장 1·3)
  const key = o.artKey ?? `prop.${o.prop}`;
  const s = (o.scale ?? 1) * artUrls(key, BASE).scale;
  if (s !== 1) b.style.setProperty('--prop-s', String(s));
  b.setAttribute('aria-label', o.name);
  const shape = el('span', 'bha-prop__shape bha-art-img');
  const src = artUrls(key, BASE).src ?? (o.fallbackArt ? artUrls(o.fallbackArt, BASE).src : null);
  if (src) {
    const img = el('img', 'bha-prop__img') as HTMLImageElement;
    img.src = src;
    img.alt = '';
    shape.append(img);
    shape.classList.add('has-art');
  } else shape.append(icon(o.icon ?? PROP_ICON[o.prop as RoomProp] ?? 'i-special'));
  b.append(shape, el('span', 'bha-prop__tag', o.name));
  return b;
}

/** 새 물건 (GDD 175장 3): 아이콘(그림 키가 있으면 그림)만 서 있고 기능은 없다 — 누르면 '준비 중' 알림. 숨긴 것은 뺀다.
 *  장면에 붙이고 바닥 배치 목록에 더한 뒤 단추들을 돌려준다(기기 선택 목록용) */
export function extraPropButtons(scene: HTMLElement, extras: readonly ExtraProp[] | undefined, floor: FloorEntry[]): HTMLButtonElement[] {
  const out: HTMLButtonElement[] = [];
  for (const x of extras ?? []) {
    if (x.hidden) continue;
    const b = propButton({ prop: x.id, name: x.name, x: x.x, y: x.y, scale: x.scale, art: false, artKey: x.art ?? `prop.extra.${x.id}`, icon: x.icon });
    b.dataset.extra = x.id;
    b.onclick = () => showToast({ eyebrow: x.name, title: '준비 중' }, 0, 2200);
    scene.append(b);
    floor.push({ el: b, foot: x, kind: 'prop' });
    out.push(b);
  }
  return out;
}

/**
 * 돌봄 상태 자세 (GDD 171장, 사용자 2026-11-01 "빈사자세는 빈사 및 상태이상 걸렸을 때"): characterButton 으로 만든 캐릭터에.
 * 종이인형(빈사 자세 동작이 있는 그림)이면 사망 = 쓰러짐(끝 자세 유지), 빈사·쇠약·피곤 = 빈사 자세, 평소 = 대기(방 home 이면 홈 대기).
 * 종이인형이 아니면 옛 연출 그대로 — 빈사·사망 = .is-collapsed(눕히고 흐리게, GDD 102-7). 종족 분기 없음(그림·동작 데이터만 본다)
 */
export function applyCarePose(char: HTMLElement, care: { collapsed: boolean; dead: boolean; weakened?: boolean; tired?: boolean }, o: { home?: boolean } = {}): void {
  const anim = animOf(char);
  if (!anim?.has('dying')) {
    if (care.collapsed || care.dead) char.classList.add('is-collapsed');
    return;
  }
  if (care.dead) anim.play('lose');
  else if (care.collapsed || care.weakened || care.tired) anim.setLoop('dying');
  else if (o.home && anim.has('homeIdle')) anim.setLoop('homeIdle');
}

/** 종족·단계에 맞는 캐릭터 그림 (GDD 17-6) */
export function roomCharArt(room: RoomConfig, factionId: string, tierIndex: number, skinId?: string | null): ArtUrls {
  return charArt(factionId, tierIndex, room.characterArt, BASE, undefined, undefined, skinId);
}

const CHAR_BODY_H = 140; // room.css 의 .bha-char__body.has-art 높이와 맞출 것
const FOOT_GAP = 0.07; // 발바닥 = 그림 아래에서 약 8% 위(art-guide 2장). 그림은 몸 상자(130×140) 안에 정사각으로 맞춰져 높이 130 기준 7.4% → 상자 대비 약 7%

/** 캐릭터: 새 규칙의 그림 한 장(왼쪽을 보는 그림, 가만히) 또는 기존 제자리 2프레임 숨쉬기. 그림이 없으면 둥근 몸 + 눈 두 개 도형 */
export function characterButton(art: ArtUrls, label: string): HTMLButtonElement {
  const b = el('button', 'bha-art bha-char');
  b.type = 'button';
  b.setAttribute('aria-label', label);
  const body = el('span', 'bha-char__body bha-art-img');
  const { frames, src } = art;
  if (src) {
    const img = el('img', 'bha-char__frame bha-char__frame--solo') as HTMLImageElement;
    img.src = src;
    img.alt = '';
    img.draggable = false;
    img.style.setProperty('--art-scale', String(art.scale));
    img.style.setProperty('--art-dy', `${art.offsetY}%`);
    body.append(img);
    body.classList.add('has-art');
    // 그림을 못 읽으면(지운 그림을 요청하는 낡은 목록·캐시 등) 깨진 그림 대신 자리표시 도형으로 (C.345, GDD 206장 1)
    img.addEventListener('error', () => showPlaceholder(b, body), { once: true });
    bindAnim(b, img, art)?.setLoop('idle'); // 프레임 애니가 있는 동작만 (GDD 26장) — idle 이 없으면 정지 그림
  } else if (frames) {
    frames.forEach((f, i) => {
      const img = el('img', `bha-char__frame bha-char__frame--${i + 1}`) as HTMLImageElement;
      img.src = f;
      img.alt = '';
      body.append(img);
    });
    body.classList.add('has-art');
  } else if (art.empty) {
    body.classList.add('is-empty'); // 그림 없는 초월자 (C.505): 빈 자리 표시
    body.append(emptyArtMark());
  } else {
    body.append(el('span', 'bha-char__eye'), el('span', 'bha-char__eye'));
  }
  // 몸은 lift 상자 안(그림자보다 위 층). 이동 방식은 걷기 하나라 몸은 늘 땅에 붙고 발 = 그림자 (GDD 125장)
  const lift = el('span', 'bha-char__lift');
  lift.append(body);
  const shadow = el('span', 'bha-char__shadow');
  // 그림 캐릭터의 발바닥은 몸 상자 아래에서 8% 위(art-guide 규격, offsetY 만큼 더 위/아래) — 그림자 중심을 그 높이에 둔다(발이 떠 보이지 않게)
  if (body.classList.contains('has-art')) shadow.style.marginTop = `${-(CHAR_BODY_H * (FOOT_GAP - art.offsetY / 100) + 3.5)}px`;
  // 누운 모습(빈사·사망) 자리: 몸 길이(발 → 머리)·두께 절반 (C.200). room.css .is-collapsed 가 읽는다
  if (src) void fitLying(b, src, art);
  b.append(lift, shadow);
  return b;
}

/** 캐릭터 몸을 그림 없는 자리표시(둥근 몸 + 눈 두 개)로 바꾼다 — 그림 읽기 실패 때 (C.345) */
export function showPlaceholder(owner: HTMLElement, body: HTMLElement): void {
  body.replaceChildren(el('span', 'bha-char__eye'), el('span', 'bha-char__eye'));
  body.classList.remove('has-art');
  const shadow = owner.querySelector<HTMLElement>('.bha-char__shadow');
  if (shadow) shadow.style.marginTop = '';
}

/** 그림의 불투명 픽셀 범위 (원본 px, right·bottom 은 포함 끝 + 1) */
export interface OpaqueBox { left: number; top: number; right: number; bottom: number }

/** 누운 모습 자리(px, C.200): 몸 상자(130×140)를 발(92.6%)을 축으로 시계 방향 90° 눕힐 때,
 *  dx = 몸 가운데를 그림자(발) 위로 옮길 가로 이동, up = 몸 아래 끝을 바닥(발 높이)에 올릴 위 이동.
 *  그림 = 상자 안 contain·아래 맞춤, 확대 기준점 (50%, 92%), offsetY = 상자 높이 % (room.css .bha-char__frame--solo 와 맞출 것) */
export function lieBox(box: OpaqueBox, natW: number, natH: number, art: Pick<ArtUrls, 'scale' | 'offsetY'>): { dx: number; up: number } {
  const W = 130, H = CHAR_BODY_H;
  const k = Math.min(W / natW, H / natH);
  const ox = (W - natW * k) / 2, oy = H - natH * k;
  const px = W / 2, py = H * 0.92, dy = (art.offsetY / 100) * H;
  const toX = (x: number) => px + (ox + x * k - px) * art.scale;
  const toY = (y: number) => py + (oy + y * k - py) * art.scale + dy;
  const rx = W / 2, ry = H * 0.926; // 눕히는 축 = 발
  // 시계 방향 90°: (x, y) → 축 기준 (−(y − ry), x − rx)
  const below = toX(box.right) - rx; // 눕힌 뒤 발 줄 아래로 내려가는 몸 두께
  const mid = -((toY(box.top) + toY(box.bottom)) / 2 - ry); // 눕힌 뒤 몸 가로 가운데 (축 기준)
  return { dx: Math.round(-mid), up: Math.round(Math.max(0, below) + 2) }; // +2 = 발밑 그림자와 살짝 띄움
}

/** 그림 주소별 불투명 범위 (C.885 — 창 열 때 끊김 4차): 방·월드맵을 그릴 때마다 그림 전체 픽셀을 다시 훑던 것(6배 느림 약 80~96ms)을 한 번만. 못 읽으면 null */
const opaqueBoxes = new Map<string, Promise<OpaqueBox | null>>();

/** 픽셀 알파(>40)의 범위. 불투명 픽셀이 없으면 null (C.885 — 순수 계산, tests/c885) */
export function opaqueBoxOf(d: ArrayLike<number>, w: number, h: number): OpaqueBox | null {
  let left = w, top = h, right = 0, bottom = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (d[(y * w + x) * 4 + 3]! > 40) {
        if (x < left) left = x;
        if (x + 1 > right) right = x + 1;
        if (y < top) top = y;
        if (y + 1 > bottom) bottom = y + 1;
      }
  return right <= left ? null : { left, top, right, bottom };
}

async function readOpaqueBox(src: string): Promise<(OpaqueBox & { w: number; h: number }) | null> {
  const im = new Image();
  im.src = src;
  await im.decode();
  const c = document.createElement('canvas');
  c.width = im.naturalWidth;
  c.height = im.naturalHeight;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g || !c.width || !c.height) return null;
  g.drawImage(im, 0, 0);
  const box = opaqueBoxOf(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
  return box ? { ...box, w: c.width, h: c.height } : null;
}

/** 주소별로 한 번만 재는 불투명 범위 — 읽기 실패는 기억하지 않는다(다음에 다시 시도) */
export function opaqueBoxCached<T>(src: string, read: (src: string) => Promise<T | null>, cache: Map<string, Promise<T | null>>): Promise<T | null> {
  let p = cache.get(src);
  if (!p) {
    p = read(src).catch(() => { cache.delete(src); return null; });
    cache.set(src, p);
  }
  return p;
}

/** 그림을 읽어 불투명 범위를 재고 누운 모습 자리를 캐릭터 버튼에 붙인다 (못 읽으면 기존 회전 그대로) */
async function fitLying(owner: HTMLElement, src: string, art: ArtUrls): Promise<void> {
  try {
    const box = await opaqueBoxCached(src, readOpaqueBox, opaqueBoxes as Map<string, Promise<(OpaqueBox & { w: number; h: number }) | null>>);
    if (!box) return;
    const lie = lieBox(box, box.w, box.h, art);
    owner.style.setProperty('--lie-dx', `${lie.dx}px`);
    owner.style.setProperty('--lie-up', `${lie.up}px`);
  } catch {
    /* 테스트 환경·읽기 실패: 누운 자리 보정 없음 */
  }
}

/** 방 발-그림자 차이(px, 양수 = 발이 그림자보다 아래) — 그림의 발 높이(footGap = 그림 아래 끝에서 발바닥까지, 그림 높이 대비)·배율·offsetY 로 (C.194, GDD 120장 3 점검용).
 *  그림 = 몸 상자(130×140) 아래쪽에 정사각 130, 확대 기준점 = 상자 92% 높이. 그림자 중심 = 상자 아래에서 CHAR_BODY_H × (FOOT_GAP − offsetY) 위. room.css 와 맞출 것 */
export function roomFootShadowPx(footGap: number, scale: number, offsetY = 0): number {
  const drawn = 130;
  const pivotUp = CHAR_BODY_H * (1 - 0.92); // 상자 아래에서 확대 기준점까지
  const footUp = pivotUp + (drawn * footGap - pivotUp) * scale - (offsetY / 100) * CHAR_BODY_H;
  const shadowUp = CHAR_BODY_H * (FOOT_GAP - offsetY / 100);
  return shadowUp - footUp;
}

/** 말풍선 자리 (C.194, GDD 120장 2): 머리 위(top = 아래 끝, translate −100%)에서 윗변이 방 위 끝(0)을 넘으면 옆 — 캐릭터가 오른쪽 절반이면 왼쪽, 아니면 오른쪽 */
export type BubbleSpot = 'above' | 'right' | 'left';
export function bubbleSpot(bottomY: number, bubbleH: number, charCenterX: number, sceneW: number): BubbleSpot {
  if (bottomY - bubbleH >= 0) return 'above';
  return charCenterX > sceneW / 2 ? 'left' : 'right';
}

/** 말풍선 자리가 비었는지 (GDD 208장 2): 방(scene) 안에 다 들어가고, 상태창·ⓘ·방 물건 버튼 어느 것과도 겹치지 않음 */
export function bubbleClear(b: RectLike, scene: RectLike, blockers: readonly RectLike[]): boolean {
  if (b.left < scene.left - 0.5 || b.top < scene.top - 0.5 || b.right > scene.right + 0.5 || b.bottom > scene.bottom + 0.5) return false;
  return blockers.every((r) => b.right <= r.left || b.left >= r.right || b.bottom <= r.top || b.top >= r.bottom);
}
export interface RectLike { left: number; top: number; right: number; bottom: number }

/** 방 캐릭터 그림의 윗변 높이: 캐릭터 상자 중심에서 위로 몇 px 인지(음수). 머리 위 상태 칩이 이 위에 놓인다. room.css 의 .bha-char 치수와 맞출 것 */
export function charTopOffset(art: ArtUrls): number {
  const PAD = 8, SHADOW = 10; // .bha-char 안쪽 여백, 그림자 줄(높이 6 + 위 여백 4)
  const hasArt = !!(art.src || art.frames);
  const bodyH = hasArt ? CHAR_BODY_H : 75;
  const boxTop = -(PAD * 2 + bodyH + SHADOW) / 2 + PAD; // 몸 상자 윗변
  if (!art.src) return boxTop;
  const drawn = 130; // 정사각 그림이 몸 상자(130×140) 안 아래쪽에 맞춰진 크기
  const pivot = bodyH * 0.92; // transform-origin 세로
  const top = pivot + (bodyH - drawn + drawn * (art.headTop ?? 0) - pivot) * art.scale + (art.offsetY / 100) * bodyH;
  // 종이인형(headTop)은 머리 위가 비어 있어 머리에 맞추면 칩이 캐릭터 버튼 상자 안으로 내려와 겹친다 — 상자 윗변보다 아래로는 안 내린다 (C.190)
  return boxTop + Math.min(top, art.headTop ? 0 : bodyH);
}

/** 그린 머리 윗변 (캐릭터 상자 중심 기준 px, GDD 209장 1): charTopOffset 과 같은 식이되 종이인형도 상자 윗변에 묶지 않는다 — 상태창 아래 ~ 머리 위 빈 공간을 잴 때 */
export function charHeadOffset(art: ArtUrls): number {
  const PAD = 8, SHADOW = 10;
  const hasArt = !!(art.src || art.frames);
  const bodyH = hasArt ? CHAR_BODY_H : 75;
  const boxTop = -(PAD * 2 + bodyH + SHADOW) / 2 + PAD;
  if (!art.src) return boxTop;
  const drawn = 130;
  const pivot = bodyH * 0.92;
  const top = pivot + (bodyH - drawn + drawn * (art.headTop ?? 0) - pivot) * art.scale + (art.offsetY / 100) * bodyH;
  return boxTop + Math.min(top, bodyH);
}

export interface FloorEntry {
  el: HTMLElement;
  /** 발 기준점 (장면 %) */
  foot: { x: number; y: number };
  kind: 'prop' | 'char';
}

/** 방 안 모든 것을 바닥 안에 놓는다 (GDD 95장 A1): 발 기준점 → 바닥 다각형 안으로 끌어 놓고, 그림 높이·이름표를 잰 만큼 위치를 맞춘다.
 *  새 물건·캐릭터는 이 함수에 항목만 더하면 늘 바닥 안에 놓인다. 장면 크기가 바뀌면 다시 놓는다 */
export function layoutOnFloor(scene: HTMLElement, floor: RoomFloorConfig, entries: readonly FloorEntry[]): void {
  const sw = scene.clientWidth;
  const sh = scene.clientHeight;
  const size = sw > 0 && sh > 0 ? { w: sw, h: sh } : REF_SCENE;
  // C.182 UI 검수: 위에 알림 띠(빈사·쇠약 등)가 붙어 장면이 기준보다 낮아지면 물건 그림도 같은 비율로 줄인다 — 발 높이만 줄고 그림 크기는 그대로라 책장·상점이 겹쳤다
  // 같은 값이면 다시 쓰지 않는다 (GDD 186장 1: 장면 전체 스타일 다시 계산을 막음 — 걷기 중 매 프레임 불린다)
  const setVar = (k: string, v: string) => { if (scene.style.getPropertyValue(k) !== v) scene.style.setProperty(k, v); };
  setVar('--room-fit', String(Math.min(1, Math.max(0.6, size.h / REF_SCENE.h))));
  // 배경 보기 (C.275, UI 배치 도구): 확대·위치가 있으면 배경 크기·자리를 바닥 계산과 같은 상자로 건다. 한 변만 정해 그림 비율은 그대로(찌그러지지 않게)
  if (floor.view) {
    const b = bgBox(size, floor.aspect, floor.view);
    scene.style.backgroundSize = b.wide ? `${b.w}px auto` : `auto ${b.h}px`;
    scene.style.backgroundPosition = `${floor.view.x}% ${floor.view.y}%`;
  } else {
    scene.style.removeProperty('background-size');
    scene.style.removeProperty('background-position');
  }
  for (const e of entries) {
    const measured = e.el.offsetHeight > 0;
    if (e.kind === 'prop') {
      const shape = e.el.querySelector<HTMLElement>('.bha-prop__shape');
      const lift = measured && shape ? e.el.offsetHeight - (shape.offsetTop + shape.offsetHeight) : REF_LIFT; // 그림 아래 → 이름표 아래 끝
      const p = footOnFloor(e.foot, floor, size, { below: lift, padX: measured ? e.el.offsetWidth / 2 : 0 });
      e.el.style.left = `${p.x}%`;
      e.el.style.top = `${(p.y / 100) * size.h + lift}px`;
    } else {
      const shadow = e.el.querySelector<HTMLElement>('.bha-char__shadow');
      const fromCenter = measured && shadow ? shadow.offsetTop + shadow.offsetHeight / 2 - e.el.offsetHeight / 2 : 62; // 상자 가운데 → 발
      const p = footOnFloor(e.foot, floor, size, { below: e.el.offsetHeight / 2 - fromCenter, padX: measured ? e.el.offsetWidth / 2 : 0 });
      const top = (p.y / 100) * size.h - fromCenter;
      e.el.style.left = `${p.x}%`;
      e.el.style.top = `${top}px`;
      setVar('--char-y', `${top}px`);
      setVar('--foot-y', `${top + fromCenter}px`); // 발 = 그림자 가운데 (발밑 체력 막대, GDD 123장 3)
      setVar('--char-x', `${p.x}%`);
    }
  }
}

/** 따로 된 공간 화면(장터·온천)의 '방으로 돌아가기' (GDD 128장 6·129-1): 왼쪽 위 작게, 화면마다 같은 모양·자리. 누르면 뒤로와 같다 */
/** label = 버튼 이름 (월드맵 켬이면 시장은 '월드맵으로', GDD 130장 3) */
export function spaceBackButton(onBack: () => void, label = '방으로 돌아가기'): HTMLButtonElement {
  const b = button({ label, icon: 'i-return', size: 'small', onClick: onBack });
  b.dataset.spaceBack = '';
  return b;
}
