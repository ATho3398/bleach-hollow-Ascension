// 탑 화면 그림 찾기 (GDD 6-16·15): 층 그림 50장과 구간·층마다의 움직이는 배경(BGA). 파일을 넣기만 하면 나온다 — 규칙은 tower.json 의 about. 순수 함수
import { ART_ANIMS, ART_FILES, artStem, findArtFile } from './files';
import { resolveAnims, type AnimClip, type AnimOverrides } from './anim';
import { runtimeArt } from './manifest';
import raw from './tower.json';

export interface TowerZone { from: number; to: number; /** 임시 배경 = 사냥터 장면의 하늘 층 */ sky: string }
export const TOWER_ZONES: readonly TowerZone[] = raw.zones;
/** 층 그림 규격 (도트 칸) */
export const TOWER_FLOOR_ART = raw.floorArt;

const two = (n: number): string => String(n).padStart(2, '0');
export const towerFloorKey = (floor: number): string => `tower.floor.${two(floor)}`;

/** 층 → 구간 번호 (0부터) */
export function towerZoneAt(floor: number): number {
  const i = TOWER_ZONES.findIndex((z) => floor >= z.from && floor <= z.to);
  return i < 0 ? TOWER_ZONES.length - 1 : i;
}

const join = (base: string, p: string): string => `${base.replace(/\/$/, '')}/${p}`;

/** 층 그림 주소 (없으면 null) */
export function towerFloorArt(floor: number, base = '/', files: readonly string[] = ART_FILES): string | null {
  const trying = runtimeArt(towerFloorKey(floor)); // 패치 툴 해보기 (C.978)
  if (trying !== undefined) return trying;
  const f = findArtFile(towerFloorKey(floor), files);
  return f ? join(base, f) : null;
}

/** 임시 그림인가: scripts/art/tower-floors.py 가 만든 것 = webp, 사용자가 그림 바꾸기 도구로 올린 것 = png */
export function towerFloorProvisional(floor: number, files: readonly string[] = ART_FILES): boolean {
  return findArtFile(towerFloorKey(floor), files)?.endsWith('.webp') ?? true;
}

export type TowerBga =
  | { id: string; kind: 'video'; src: string }
  | { id: string; kind: 'frames'; clip: AnimClip }
  | { id: string; kind: 'image'; src: string }
  | { id: string; kind: 'sky'; scene: string };

const VIDEO_EXTS = ['webm', 'mp4'] as const;

/** 이 층 뒤의 배경: 층 전용 → 구간 → 임시 하늘. 같은 자리에 여러 꼴이 있으면 영상 → 그림 연속 → 한 장 */
export function towerBga(floor: number, base = '/', files: readonly string[] = ART_FILES, overrides: Readonly<Record<string, unknown>> = ART_ANIMS): TowerBga {
  const zone = towerZoneAt(floor);
  for (const key of [`tower.bga.${two(floor)}`, `tower.bga.zone.${zone + 1}`]) {
    const video = VIDEO_EXTS.map((e) => `${artStem(key)}.${e}`).find((f) => files.includes(f));
    if (video) return { id: key, kind: 'video', src: join(base, `art/${video}`) };
    const clip = resolveAnims([key], base, files, overrides as Readonly<Record<string, AnimOverrides>>).idle;
    if (clip) return { id: key, kind: 'frames', clip };
    const still = findArtFile(key, files);
    if (still) return { id: key, kind: 'image', src: join(base, still) };
  }
  return { id: `sky.${zone + 1}`, kind: 'sky', scene: TOWER_ZONES[zone]!.sky };
}
