// 도감 상세 창 큰 그림 (GDD 14-8, C.994 — 사용자 2026-12-29 "진화체도감에서, 하나 누르면 여전히 존나 작음"):
// 옛 = 그림 칸이 104px 로 박혀 있고, 그 안에서 공용 맞춤(pixelFit)과 방 캐릭터 배율(--art-scale)이 겹쳐 작고 잘렸다.
// 지금 = 창 왼쪽 큰 칸에 '보이는 몸'(투명 여백 뺀 상자)을 맞춘다. 종족 무관 — 그림의 원본 크기·여백이 달라도 같은 높이로 보인다.
import type { ArtBox } from './artBoxCore';
import { opaqueBox } from './itemUi';

/** 몸이 칸 높이·너비에서 차지할 몫 (먼저 차는 쪽) */
export const DEX_HERO_FILL = 0.94;
export const DEX_HERO_FILL_W = 0.98;
/** 도트가 고르게 떨어지는 배율은 몸 높이가 칸의 이만큼은 될 때만 쓴다 — 아니면 고른 점보다 크기가 먼저 */
export const DEX_HERO_KEEP = 0.82;
/** 원본 그림의 도트 한 칸 (캐릭터 그림 대부분 4px) */
export const DEX_HERO_DOT = 4;

/** 배율: 칸에 맞는 값에서, 도트 한 칸이 화면 점 정수 개가 되는 가까운 아래 값으로. screen = CSS 1px 이 차지하는 화면 점 수 */
export function dexHeroScale(bw: number, bh: number, body: Pick<ArtBox, 'w' | 'h'>, screen = 1): number {
  const k = Math.min((bw * DEX_HERO_FILL_W) / body.w, (bh * DEX_HERO_FILL) / body.h);
  const step = 1 / (DEX_HERO_DOT * screen);
  const even = Math.floor(k / step + 0.05) * step; // 조금(점 한 개의 1/20) 모자란 것은 올려 맞춘다
  return even * body.h >= bh * DEX_HERO_KEEP ? even : k;
}

function fit(box: HTMLElement): void {
  const img = box.querySelector<HTMLImageElement>('img');
  const bw = box.clientWidth, bh = box.clientHeight;
  if (!img?.naturalWidth || !(bw > 0) || !(bh > 0)) return;
  const r = box.getBoundingClientRect();
  const zoom = Math.sqrt((r.width * r.height) / (box.offsetWidth * box.offsetHeight)) || 1; // 기기 틀 배율 (돌린 화면도 넓이로)
  const o = opaqueBox(img) ?? { x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight };
  const z = dexHeroScale(bw, bh, o, zoom * (window.devicePixelRatio || 1));
  img.style.width = `${img.naturalWidth * z}px`;
  img.style.height = `${img.naturalHeight * z}px`;
  img.style.left = `${Math.round((bw - o.w * z) / 2 - o.x * z)}px`;
  img.style.top = `${Math.round((bh - o.h * z) / 2 - o.y * z)}px`;
}

/** 그림 칸을 상세 창 큰 그림으로 쓴다. 그림을 바꿔 끼워도(색 칩) 칸 크기가 바뀌어도(화면 돌림) 다시 맞춘다 */
export function dexHero<T extends HTMLElement>(box: T): T {
  box.classList.add('bha-dexhero');
  box.addEventListener('load', () => fit(box), true); // load 는 안 올라오니 잡기 단계로
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => fit(box)).observe(box);
  return box;
}
