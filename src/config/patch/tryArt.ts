// 바꿀 그림 보관함 (C.978, GDD 17-5): 툴 [그림 바꾸기]에서 담은 그림을 이 브라우저 IndexedDB 에 둔다(localStorage 는 세이브와 자리를 나눠 써서 안 쓴다).
// 툴이 쓰고, [내 게임에서 해보기] 탭만 읽어 실행 중 그림으로 건다. 평소 게임은 이 파일을 부르지 않는다.
import iconImages from '../../data/art/iconImages.json';
import artPlace from '../../data/art/artPlace.json';
import { setRuntimeArt } from '../../data/art/manifest';

export interface PlaceValue { scale: number; rot: number; x: number; y: number; snap?: boolean }
export interface PicEdit {
  /** 그림 파일 이름(확장자 뺀 것) — 보관함 열쇠 */
  stem: string;
  id: string;
  name: string;
  artKey: string;
  fallbackIcon: string;
  iconId?: string;
  /** 새 그림 (없으면 배치만) */
  bytes?: Uint8Array;
  ext: 'png' | 'webp';
  width: number;
  height: number;
  warnings: string[];
  /** 배치: 없으면 안 건드림, null = 자동 맞춤으로 */
  place?: PlaceValue | null;
  /** 그림을 지워 기본 아이콘으로 */
  remove?: boolean;
}

const DB = 'bha-tool';
const PICS = 'pics';

function open(): Promise<IDBDatabase> {
  return new Promise((ok, bad) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(PICS, { keyPath: 'stem' });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => bad(r.error);
  });
}
async function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((ok, bad) => {
      const t = db.transaction(PICS, mode);
      const r = f(t.objectStore(PICS));
      t.oncomplete = () => ok(r.result);
      t.onerror = t.onabort = () => bad(t.error);
    });
  } finally {
    db.close();
  }
}
export const readPics = (): Promise<PicEdit[]> => run('readonly', (s) => s.getAll() as IDBRequest<PicEdit[]>);
export const writePic = (p: PicEdit): Promise<unknown> => run('readwrite', (s) => s.put(p));
export const dropPic = (stem: string): Promise<unknown> => run('readwrite', (s) => s.delete(stem));

export const picUrl = (p: Pick<PicEdit, 'bytes' | 'ext' | 'stem'>): string =>
  // 뒤에 붙인 파일 이름은 주소에 영향이 없고, 게임이 그림 이름(배치값)을 알아본다
  `${URL.createObjectURL(new Blob([p.bytes as BlobPart], { type: `image/${p.ext}` }))}#/art/${p.stem}.${p.ext}`;

/** 담은 그림·배치를 이 화면에 건다. 건 수를 돌려준다 */
export function applyPics(pics: readonly PicEdit[]): number {
  const icons = (iconImages as { icons: Record<string, { art: string; size: number; fallback: string }> }).icons;
  const places = (artPlace as { place: Record<string, PlaceValue> }).place;
  for (const p of pics) {
    if (p.remove) setRuntimeArt(p.artKey, null);
    else if (p.bytes) {
      setRuntimeArt(p.artKey, picUrl(p));
      if (p.iconId) icons[p.iconId] = { art: p.artKey, size: Math.max(p.width, p.height), fallback: icons[p.iconId]?.fallback ?? p.fallbackIcon };
    }
    if (p.place) places[p.stem] = p.place;
    else if (p.place === null) delete places[p.stem];
  }
  return pics.length;
}
