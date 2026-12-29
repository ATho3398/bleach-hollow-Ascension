// 무기 형태 (C.924, GDD 9-1 · 17절 테스트 모드 — 사용자 2026-12-19 "테스트모드 무기칸에 무기 형태 변경 만들어서, 코등이, 손잡이, 칼날 바꿀 수 있게"):
// 칼 = 칼날 · 코등이 · 손잡이 세 부품. 칼날 = 메인 칼 옆모습 그림 하나(그림에 코등이·손잡이가 들어 있음),
// 코등이·손잡이 = 'builtin'(칼 그림에 들어 있는 것) 또는 public/art/weapon-guard-<id>.png · weapon-handle-<id>.png 파일(넣으면 목록에 자동으로 뜸).
// 다른 부품을 고르면 칼 그림의 그 구간을 잘라 내고 그 자리에 부품 그림을 얹는다. 종족 무관 — 목록·자리는 src/data/weapons/parts.json.
import partsRaw from '../data/weapons/parts.json';
import { ART_FILES } from '../data/art/files';

export type WeaponLookPart = 'blade' | 'guard' | 'handle';
export const WEAPON_LOOK_PARTS: readonly WeaponLookPart[] = ['blade', 'guard', 'handle'];
/** 고른 조합: 칼날 id('' = 지금 진화체 칼 그대로) · 코등이·손잡이 id('builtin' = 칼 그림에 들어 있는 것) */
export interface WeaponLook { blade: string; guard: string; handle: string }
export const DEFAULT_WEAPON_LOOK: WeaponLook = { blade: '', guard: 'builtin', handle: 'builtin' };
export const BUILTIN = 'builtin';

export interface LookOption { id: string; name: string; provisional?: boolean }
export interface BladeOption extends LookOption { katana: string; blade: string }
/** art = 칼 그림 위에 얹는 그림 · zoom = 부위 확대 칸 그림(없으면 art) — C.991 코등이·손잡이 목록(parts.json items)은 칼 위엔 색만(옆모습 구간), 확대 칸엔 디자인 */
export interface PartFile extends LookOption { art: string; dx: number; dy: number; zoom?: string }

interface PartGroup { names: Record<string, string>; provisional: string[]; offsets: Record<string, { dx?: number; dy?: number }>; items?: { id: string; name: string; art: string; zoom?: string }[] }
interface PartsData { anchor: { handleEnd: number; guardEnd: number; guardX: number }; blades: BladeOption[]; guards: PartGroup; handles: PartGroup }
const DATA = partsRaw as unknown as PartsData;

/** 칼 그림 위 부품 자리(그림 px, 모든 칼 그림 공통) */
export const LOOK_ANCHOR = DATA.anchor;
export const BLADE_DEFAULT_NAME = '지금 진화체 칼';
export const BUILTIN_NAME = '기본(그림에 포함)';
const FILE_PREFIX: Record<'guard' | 'handle', string> = { guard: 'weapon-guard-', handle: 'weapon-handle-' };

/** 칼날 목록: 맨 앞 = 지금 진화체 칼('') + parts.json blades */
export function bladeOptions(): BladeOption[] {
  return [{ id: '', name: BLADE_DEFAULT_NAME, katana: '', blade: '' }, ...DATA.blades];
}

/** 코등이·손잡이 목록: 맨 앞 = 기본(그림에 포함) + public/art 의 `weapon-<guard|handle>-<id>.(png|webp)` 파일(이름 순).
 *  하위 폴더·다른 이름은 안 본다. id 는 영문 소문자·숫자·- 만 */
export function partFiles(part: 'guard' | 'handle', files: readonly string[] = ART_FILES): PartFile[] {
  const g = part === 'guard' ? DATA.guards : DATA.handles;
  const re = new RegExp(`^${FILE_PREFIX[part]}([a-z0-9-]+)\\.(png|webp)$`);
  const ids = [...new Set(files.map((f) => re.exec(f)?.[1]).filter((x): x is string => !!x))].sort();
  // C.991: 목록 앞 = parts.json items(진화체 코등이 107장 · 손잡이 끈 색 20 — scripts/pixelfx/weapon-form-art.mjs 가 만듦), 뒤 = 파일
  const items: PartFile[] = (g.items ?? []).map((it) => ({ id: it.id, name: it.name, art: it.art, dx: 0, dy: 0, ...(it.zoom ? { zoom: it.zoom } : {}) }));
  return [...items, ...ids.filter((id) => !items.some((it) => it.id === id)).map((id) => ({ id, name: g.names[id] ?? id, art: `weapon.${part}.${id}`, dx: g.offsets[id]?.dx ?? 0, dy: g.offsets[id]?.dy ?? 0, ...(g.provisional.includes(id) ? { provisional: true } : {}) }))];
}

export function lookOptions(part: WeaponLookPart, files: readonly string[] = ART_FILES): LookOption[] {
  if (part === 'blade') return bladeOptions();
  return [{ id: BUILTIN, name: BUILTIN_NAME }, ...partFiles(part, files)];
}

/** 없는 id(파일을 지웠거나 깨진 값)는 기본으로 */
export function resolveWeaponLook(look: Partial<WeaponLook> | null | undefined, files: readonly string[] = ART_FILES): WeaponLook {
  const out = { ...DEFAULT_WEAPON_LOOK };
  for (const p of WEAPON_LOOK_PARTS) {
    const v = look?.[p];
    if (typeof v === 'string' && lookOptions(p, files).some((o) => o.id === v)) out[p] = v;
  }
  return out;
}

/** 목록에서 앞뒤로 한 칸 (끝에서 돌아감) */
export function cycleLook(look: WeaponLook, part: WeaponLookPart, dir: 1 | -1, files: readonly string[] = ART_FILES): WeaponLook {
  const opts = lookOptions(part, files);
  const i = Math.max(0, opts.findIndex((o) => o.id === look[part]));
  return { ...look, [part]: opts[(i + dir + opts.length) % opts.length]!.id };
}

export const isDefaultLook = (l: WeaponLook): boolean => WEAPON_LOOK_PARTS.every((p) => l[p] === DEFAULT_WEAPON_LOOK[p]);

/** 칼 그림에서 남길 x 구간들 [x0, x1) — 다른 부품을 고른 구간은 잘라 낸다(칼날 구간은 늘 남김) */
export function keptRuns(look: Pick<WeaponLook, 'guard' | 'handle'>, w: number): [number, number][] {
  const A = LOOK_ANCHOR;
  const segs: [number, number, boolean][] = [[0, A.handleEnd, look.handle === BUILTIN], [A.handleEnd, A.guardEnd, look.guard === BUILTIN], [A.guardEnd, w, true]];
  const out: [number, number][] = [];
  for (const [a, b, keep] of segs) {
    if (!keep) continue;
    const last = out[out.length - 1];
    if (last && last[1] === a) last[1] = b;
    else out.push([a, b]);
  }
  return out;
}

/** 부품 그림을 칼 그림 위 어디에 둘지(그림 px, 왼쪽 위): 코등이 = 가운데가 (guardX, axis) · 손잡이 = 오른쪽 끝 handleEnd, 세로 가운데 axis. dx·dy = parts.json 보정 */
export function partPlace(part: 'guard' | 'handle', size: { w: number; h: number }, axis: number, off: { dx: number; dy: number } = { dx: 0, dy: 0 }): { x: number; y: number } {
  const x = part === 'guard' ? LOOK_ANCHOR.guardX - size.w / 2 : LOOK_ANCHOR.handleEnd - size.w;
  return { x: x + off.dx, y: axis - size.h / 2 + off.dy };
}
