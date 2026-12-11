// 그림 바꾸기 도구 — 커밋 내용 짜기 (C.828, GDD 17절). 순수 함수: 저장소의 지금 상태 + 올린 그림 → 한 커밋에 들어갈 파일 바뀜 목록·커밋 메시지
// 한 커밋 = 그림 public/art/<stem>.png + (장비) iconImages.json 항목 + 원본 보관 docs/design/user-art/studio/<stem>-<날짜>.png
// 그림 맞춤(여백·보이는 상자)은 게임이 그림을 읽을 때 계산한다(itemUi pixelFit·fitArt) — 따로 데이터 파일을 쓰지 않는다
import type { StudioItem } from './catalog';

export const ART_DIR = 'public/art';
export const ARCHIVE_DIR = 'docs/design/user-art/studio';
export const ICON_IMAGES_PATH = 'src/data/art/iconImages.json';
export const ART_PLACE_PATH = 'src/data/art/artPlace.json';

/** 배치값 (게임 src/ui/bha/artPlace.ts ArtPlace 와 같은 모양) */
export interface PlaceValue { scale: number; rot: number; x: number; y: number; snap?: boolean }

export interface Upload {
  item: Pick<StudioItem, 'id' | 'name' | 'stem' | 'artKey' | 'fallbackIcon' | 'iconId'>;
  /** PNG 바이트 (받은 그대로). 없으면 그림은 그대로 두고 배치만 바꾼다 */
  bytes?: Uint8Array;
  width: number;
  height: number;
  /** 배치값: 없으면(undefined) 안 건드림, null = 기본(자동 맞춤)으로 — 항목 지움 */
  place?: PlaceValue | null;
}

/** 저장소 지금 상태 (커밋할 바로 그 부모 커밋 기준) */
export interface RepoState {
  /** public/art 바로 아래 파일 이름 → blob sha */
  art: Record<string, string>;
  /** 보관 폴더 파일 이름 → blob sha */
  archive: Record<string, string>;
  /** iconImages.json 내용 (장비가 없으면 안 읽어도 된다) */
  iconImages?: string;
  /** artPlace.json 내용 (배치를 바꿀 때) */
  artPlace?: string;
}

/** 트리 바뀜 하나: bytes = 새 blob, sha = 이미 있는 blob, sha null = 지우기 */
export type TreeChange = { path: string; bytes: Uint8Array } | { path: string; sha: string | null } | { path: string; text: string };

export interface CommitPlan {
  message: string;
  changes: TreeChange[];
}

/** 보관 파일 이름 시각 'YYYYMMDD-HHMMSS' */
export function stampOf(d: Date): string {
  const p = (n: number, w = 2) => String(n).padStart(w, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export interface HistoryEntry {
  /** 보관 파일 이름 */
  name: string;
  sha: string;
  /** 'orig' = 도구로 처음 바꾸기 전 그림, 아니면 시각 */
  stamp: string;
  /** 보기 좋은 시각 글 */
  label: string;
}

/** 이 그림의 교체 기록 (보관 폴더 기준, 최신이 앞) */
export function historyOf(stem: string, archive: Record<string, string>): HistoryEntry[] {
  const re = new RegExp(`^${escapeRe(stem)}-(\\d{8}-\\d{6}|orig)\\.(png|webp)$`);
  const out: HistoryEntry[] = [];
  for (const [name, sha] of Object.entries(archive)) {
    const m = re.exec(name);
    if (!m) continue;
    const s = m[1]!;
    const label = s === 'orig' ? '도구로 바꾸기 전 그림' : `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)} ${s.slice(9, 11)}:${s.slice(11, 13)}:${s.slice(13, 15)}`;
    out.push({ name, sha, stamp: s, label });
  }
  // 시각 내림차순, orig 는 맨 끝
  return out.sort((a, b) => (a.stamp === 'orig' ? 1 : b.stamp === 'orig' ? -1 : b.stamp.localeCompare(a.stamp)));
}

type IconEntry = { art: string; size: number; fallback: string };

/** 장비 아이콘 항목을 넣거나 고친다 (다른 항목·순서·모양 그대로). 바뀐 게 없으면 같은 글 */
export function withIconEntry(text: string, iconId: string, art: string, size: number, fallback: string): string {
  const j = JSON.parse(text) as { icons: Record<string, IconEntry> } & Record<string, unknown>;
  const prev = j.icons[iconId];
  j.icons[iconId] = { art, size, fallback: prev?.fallback ?? fallback };
  return JSON.stringify(j, null, 2) + '\n';
}

/** 배치 항목을 넣거나(값) 지운다(null — 자동 맞춤). 다른 항목·순서 그대로 */
export function withPlace(text: string, stem: string, place: PlaceValue | null): string {
  const j = JSON.parse(text) as { place: Record<string, PlaceValue> } & Record<string, unknown>;
  const r3 = (v: number) => Math.round(v * 1000) / 1000;
  const isDefault = !place || (place.scale === 1 && place.rot === 0 && place.x === 0 && place.y === 0 && place.snap !== false);
  if (isDefault) delete j.place[stem];
  else j.place[stem] = { scale: r3(place.scale), rot: Math.round(place.rot), x: r3(place.x), y: r3(place.y), ...(place.snap === false ? { snap: false } : {}) };
  return JSON.stringify(j, null, 2) + '\n';
}

function commitTitle(names: string[], verb: string): string {
  return `art(studio): ${names[0]}${names.length > 1 ? ` 외 ${names.length - 1}개` : ''} 그림 ${verb}`;
}

/** 그림 올리기 커밋 (여러 장이면 한 커밋) */
export function planUpload(uploads: readonly Upload[], state: RepoState, stamp: string): CommitPlan {
  if (uploads.length === 0) throw new Error('올릴 그림이 없다');
  const changes: TreeChange[] = [];
  let icons = state.iconImages;
  let places = state.artPlace;
  for (const u of uploads) {
    const { stem } = u.item;
    if (u.place !== undefined) {
      if (places === undefined) throw new Error('artPlace.json 을 못 읽었다');
      places = withPlace(places, stem, u.place);
    }
    if (!u.bytes) continue; // 배치만
    changes.push({ path: `${ART_DIR}/${stem}.png`, bytes: u.bytes });
    // 같은 이름 webp 가 있으면 게임이 webp 를 먼저 쓰므로 지운다
    if (state.art[`${stem}.webp`]) changes.push({ path: `${ART_DIR}/${stem}.webp`, sha: null });
    // 도구로 처음 바꾸는 그림이면 지금 그림을 'orig' 로 보관 (되돌리기용 — 이미 있는 blob 을 그대로 가리킨다)
    if (historyOf(stem, state.archive).length === 0) {
      const old = state.art[`${stem}.webp`] ? `${stem}.webp` : state.art[`${stem}.png`] ? `${stem}.png` : null;
      if (old) changes.push({ path: `${ARCHIVE_DIR}/${stem}-orig.${old.split('.').pop()}`, sha: state.art[old]! });
    }
    changes.push({ path: `${ARCHIVE_DIR}/${stem}-${stamp}.png`, bytes: u.bytes });
    if (u.item.iconId) {
      if (icons === undefined) throw new Error('iconImages.json 을 못 읽었다');
      icons = withIconEntry(icons, u.item.iconId, u.item.artKey, Math.max(u.width, u.height), u.item.fallbackIcon);
    }
  }
  if (icons !== undefined && icons !== state.iconImages) changes.push({ path: ICON_IMAGES_PATH, text: icons });
  if (places !== undefined && places !== state.artPlace) changes.push({ path: ART_PLACE_PATH, text: places });
  if (changes.length === 0) throw new Error('바뀐 것이 없다');
  const placeOnly = uploads.every((u) => !u.bytes);
  return { message: commitTitle(uploads.map((u) => u.item.name), placeOnly ? '배치 조정' : uploads.some((u) => u.place !== undefined) ? '교체·배치 조정' : '교체'), changes };
}

/** 되돌리기 커밋: 보관한 그림(entry)을 지금 그림으로. size = 그 그림 한 변(장비 아이콘 항목용) */
export function planRevert(item: Upload['item'], entry: Pick<HistoryEntry, 'name' | 'sha'>, state: RepoState, size: number): CommitPlan {
  const ext = entry.name.split('.').pop() === 'webp' ? 'webp' : 'png';
  const other = ext === 'png' ? 'webp' : 'png';
  const changes: TreeChange[] = [{ path: `${ART_DIR}/${item.stem}.${ext}`, sha: entry.sha }];
  if (state.art[`${item.stem}.${other}`]) changes.push({ path: `${ART_DIR}/${item.stem}.${other}`, sha: null });
  if (item.iconId) {
    if (state.iconImages === undefined) throw new Error('iconImages.json 을 못 읽었다');
    const icons = withIconEntry(state.iconImages, item.iconId, item.artKey, size, item.fallbackIcon);
    if (icons !== state.iconImages) changes.push({ path: ICON_IMAGES_PATH, text: icons });
  }
  return { message: commitTitle([item.name], '되돌리기'), changes };
}

/** 그림 지우기 커밋 (기본 아이콘으로): 도구 전에 그림이 없던 물건만 (원래 있던 그림은 'orig' 로 되돌린다). 장비 아이콘 항목은 남긴다 — 파일이 없으면 게임이 대신 아이콘을 쓴다 */
export function planRemove(item: Upload['item'], state: RepoState): CommitPlan {
  if (historyOf(item.stem, state.archive).some((h) => h.stamp === 'orig')) throw new Error('원래 그림이 있던 물건 — 지우지 말고 처음 그림으로 되돌린다');
  const changes: TreeChange[] = (['png', 'webp'] as const).filter((e) => state.art[`${item.stem}.${e}`]).map((e) => ({ path: `${ART_DIR}/${item.stem}.${e}`, sha: null }));
  if (changes.length === 0) throw new Error('지울 그림이 없다');
  return { message: commitTitle([item.name], '지우기 (기본 아이콘)'), changes };
}
