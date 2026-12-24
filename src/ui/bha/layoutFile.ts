// 배치 파일 (C.978, GDD 17-5): 패치 툴 [UI 배치]가 고친 자리·크기·숨김·새 물건·배경을 담은 src/config/patch/layout.json 을 읽고·쓰고·합친다.
// 게임은 켜질 때 이 파일을 종족 설정 위에 얹는다(main.ts). 고친 것만 '칸 → 값' 으로 담고, 그림은 파일로 따로 올라가 여기엔 키만 남는다. 순수 함수.
import { roomOf, type FactionConfig, type PropSpot } from '../../engine/faction';
import { bgArtKey, emptyDraft, emptyScene, extraArtKey, isPic, layoutScenes, normalizeDraft, resolveScene, ROOM_ITEM_PROPS, type LayoutDraft, type PropLook, type SceneEdit } from './layoutDraft';

/** 저장소 안 배치 파일 (툴이 고친다) */
export const LAYOUT_PATH = 'src/config/patch/layout.json';

type Flat = Record<string, unknown>;
const esc = (s: string): string => s.replace(/~/g, '~0').replace(/\//g, '~1');
const unesc = (s: string): string => s.replace(/~1/g, '/').replace(/~0/g, '~');
const key = (...p: string[]): string => p.map(esc).join('/');

/** 편집본 → '칸 → 값' (합치기·견주기 단위) */
export function flatLayout(d: LayoutDraft): Flat {
  const out: Flat = {};
  for (const [id, s] of Object.entries(d.scenes)) {
    for (const [k, e] of Object.entries(s.items)) for (const [f, v] of Object.entries(e)) if (v !== undefined) out[key('scenes', id, 'items', k, f)] = v;
    for (const x of s.extras) out[key('scenes', id, 'extras', x.id)] = x;
    for (const f of ['bg', 'bgArt', 'bgView'] as const) if (s[f] !== undefined) out[key('scenes', id, f)] = s[f];
  }
  for (const [k, l] of Object.entries(d.looks)) for (const f of ['icon', 'art'] as const) if (l[f] !== undefined) out[key('looks', k, f)] = l[f];
  for (const [k, r] of Object.entries(d.rooms)) out[key('rooms', k)] = r;
  return out;
}

export function unflatLayout(flat: Flat): LayoutDraft {
  const d = emptyDraft();
  for (const [path, v] of Object.entries(flat)) {
    const [top, id, a, b, f] = path.split('/').map(unesc);
    if (!id) continue;
    if (top === 'rooms') d.rooms[id] = v as never;
    else if (top === 'looks' && a) d.looks[id] = { ...d.looks[id], [a]: v };
    else if (top === 'scenes') {
      const s: SceneEdit = (d.scenes[id] ??= emptyScene());
      if (a === 'items' && b && f) s.items[b] = { ...s.items[b], [f]: v };
      else if (a === 'extras') s.extras.push(v as never);
      else if (a === 'bg' || a === 'bgArt' || a === 'bgView') s[a] = v as never;
    }
  }
  return normalizeDraft(d);
}

/** 파일로 쓸 글: 칸 순서, 한 줄에 하나 (패치 파일과 같은 모양). 올린 그림(data URL)이 남아 있으면 안 된다 — publishForm 을 거친다 */
export function printLayout(d: LayoutDraft): string {
  const flat = flatLayout(d);
  const lines = Object.keys(flat).sort().map((k) => `    ${JSON.stringify(k)}: ${JSON.stringify(flat[k])}`);
  return `{\n  "format": 1,\n  "values": {${lines.length ? `\n${lines.join(',\n')}\n  ` : ''}}\n}\n`;
}

/** 글 → 편집본. 모양이 틀리면 던진다 */
export function parseLayout(raw: unknown): LayoutDraft {
  const r = (typeof raw === 'string' ? JSON.parse(raw) : raw) as { format?: number; values?: Flat } | null;
  if (!r || typeof r !== 'object' || r.format !== 1 || !r.values || typeof r.values !== 'object' || Array.isArray(r.values)) throw new Error('배치 파일 모양이 다릅니다');
  return unflatLayout(r.values);
}

const same = (a: unknown, b: unknown): boolean => stable(a) === stable(b);
/** 칸 순서와 상관없는 글 */
function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.entries(v).filter(([, x]) => x !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => `${JSON.stringify(k)}:${stable(x)}`).join(',')}}`;
  return JSON.stringify(v) ?? 'undefined';
}
export const sameLayout = (a: LayoutDraft, b: LayoutDraft): boolean => same(flatLayout(a), flatLayout(b));

/** 다른 칸만 */
export function diffLayout(from: LayoutDraft, to: LayoutDraft): { path: string; from: unknown; to: unknown }[] {
  const a = flatLayout(from);
  const b = flatLayout(to);
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => !same(a[k], b[k])).map((path) => ({ path, from: a[path], to: b[path] }));
}

/** 한 칸들만 from 의 값으로 되돌린다 */
export function revertLayout(mine: LayoutDraft, from: LayoutDraft, paths: readonly string[]): LayoutDraft {
  const m = flatLayout(mine);
  const f = flatLayout(from);
  for (const p of paths) {
    if (f[p] === undefined) delete m[p];
    else m[p] = f[p];
  }
  return unflatLayout(m);
}

/** 셋 합치기 (mergePatch 와 같은 규칙): 내가 안 건드린 칸은 저장소 것, 같은 칸을 서로 다르게 고쳤으면 conflicts(내 값) */
export function mergeLayout(start: LayoutDraft, mine: LayoutDraft, theirs: LayoutDraft): { doc: LayoutDraft; conflicts: string[]; taken: string[] } {
  const [s, m, t] = [flatLayout(start), flatLayout(mine), flatLayout(theirs)];
  const out: Flat = {};
  const conflicts: string[] = [];
  const taken: string[] = [];
  for (const k of new Set([...Object.keys(s), ...Object.keys(m), ...Object.keys(t)])) {
    let v = m[k];
    if (same(m[k], s[k]) && !same(t[k], s[k])) {
      v = t[k];
      taken.push(k);
    } else if (!same(m[k], s[k]) && !same(t[k], s[k]) && !same(m[k], t[k])) conflicts.push(k);
    if (v !== undefined) out[k] = v;
  }
  return { doc: unflatLayout(out), conflicts, taken };
}

/** 아직 안 올라간 그림 전부 (그림 키 → data URL) */
export function layoutPics(d: LayoutDraft): Map<string, string> {
  const out = new Map<string, string>();
  for (const [id, s] of Object.entries(d.scenes)) {
    if (isPic(s.bg)) out.set(bgArtKey(id), s.bg);
    for (const x of s.extras) if (isPic(x.art)) out.set(extraArtKey(id, x.id), x.art);
  }
  for (const [k, l] of Object.entries(d.looks)) if (isPic(l.art)) out.set(k, l.art);
  return out;
}

/** 파일에 적을 모양: 그림은 파일로 올라가니 키만 남긴다. withPics=false(그림을 못 올리는 길)면 그림이 필요한 칸은 옛 값 그대로 */
export function publishForm(d: LayoutDraft, start: LayoutDraft, withPics: boolean): LayoutDraft {
  const flat = flatLayout(d);
  const old = flatLayout(start);
  for (const [k, v] of Object.entries(flat)) {
    const [top, id, a] = k.split('/').map(unesc);
    if (top === 'scenes' && a === 'bg') {
      delete flat[k];
      const at = key('scenes', id!, 'bgArt');
      if (withPics) flat[at] = bgArtKey(id!);
      else if (old[at] !== undefined) flat[at] = old[at];
    } else if (top === 'scenes' && a === 'extras') {
      const x = v as { id: string; art?: string };
      if (!isPic(x.art)) continue;
      const { art: _pic, ...rest } = x;
      const was = (old[k] as { art?: string } | undefined)?.art;
      flat[k] = withPics ? { ...rest, art: extraArtKey(id!, x.id) } : was ? { ...rest, art: was } : rest;
    } else if (top === 'looks' && isPic(v as string)) {
      delete flat[k]; // 그림 파일이 곧 게임 그림 (파일 이름 규칙)
      if (!withPics && old[k] !== undefined) flat[k] = old[k];
    }
  }
  return unflatLayout(flat);
}

/** 못 쓰는 값 (반영 막음·CI) — 고칠 수 없는 장면·물건을 가리키거나 숫자가 화면 밖 */
export function layoutErrors(d: LayoutDraft, factions: readonly FactionConfig[]): string[] {
  const out: string[] = [];
  const defs = new Map(layoutScenes(factions, d).map((s) => [s.id, s]));
  const num = (v: unknown, lo: number, hi: number): boolean => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
  const spot = (at: string, e: { x?: unknown; y?: unknown; scale?: unknown }, all: boolean): void => {
    for (const [f, lo, hi] of [['x', 0, 100], ['y', 0, 100], ['scale', 0.05, 10]] as const) if ((all || e[f] !== undefined) && !num(e[f], lo, hi)) out.push(`${at}: ${{ x: '가로 자리', y: '세로 자리', scale: '크기' }[f]}를 쓸 수 없습니다`);
  };
  for (const [id, s] of Object.entries(d.scenes)) {
    const def = defs.get(id);
    if (!def) {
      out.push(`없는 장면입니다: ${id}`);
      continue;
    }
    const base = def.kind.read(factions.find((f) => f.id === def.factionId)!);
    const known = new Set([...base.items.map((i) => i.key), ...base.extras.map((x) => x.id), ...(def.roomKey ? Object.keys(s.items) : [])]);
    for (const [k, e] of Object.entries(s.items)) {
      if (!known.has(k)) out.push(`${def.label}: 없는 물건입니다 (${k})`);
      spot(`${def.label} · ${k}`, e, false);
    }
    for (const x of s.extras) {
      if (!/^[a-z0-9-]+$/.test(x.id) || !x.name || !x.icon) out.push(`${def.label}: 새 물건 모양이 다릅니다 (${x.id})`);
      spot(`${def.label} · ${x.name}`, x, true);
    }
  }
  return out;
}

/** 내보내기 파일 (GDD 175장 5): 초안 그대로(올린 그림은 data URL) + 장면별 최종 값 표(반영 패치가 읽기 쉽게) */
export function exportFile(d: LayoutDraft, factions: readonly FactionConfig[], patch: string, now = new Date()): string {
  const resolved: Record<string, unknown> = {};
  const rooms: Record<string, unknown> = {};
  for (const def of layoutScenes(factions, d)) {
    const ed = d.scenes[def.id] ?? (def.roomKey ? emptyScene() : undefined);
    if (!ed) continue;
    if (def.roomKey) {
      // 새 방 = 방 목록(src/data/rooms) 한 칸과 같은 모양 RoomDef { id, label, sceneArt, floor, layout, extras } (+ base = 보기 종족).
      // layout 은 방 물건 전부: 놓은 것 = 자리, 안 놓은 것 = hidden — 종족 방 위에 덮여도(roomOf) 이 방 그대로 보이게. 올린 배경은 sceneArt 'uploaded'(그림은 draft.scenes 에)
      const f = factions.find((x) => x.id === def.factionId)!;
      const r = resolveScene(def, f, d);
      const cr = d.rooms[def.roomKey]!;
      const placed = new Map(r.items.filter((i) => !i.extra).map((i) => [i.key, i]));
      const baseLayout = roomOf(f).layout as Record<string, PropSpot>;
      rooms[def.roomKey] = {
        id: def.roomKey, label: cr.name, base: cr.base, sceneArt: ed.bg ? 'uploaded' : cr.sceneArt, floor: r.floor,
        layout: Object.fromEntries(ROOM_ITEM_PROPS.map((p) => {
          const i = placed.get(p);
          const b = baseLayout[p]!;
          return [p, i ? { x: i.spot.x, y: i.spot.y, scale: i.spot.scale, ...(i.spot.hidden ? { hidden: true } : {}) } : { x: b.x, y: b.y, ...(b.scale !== undefined ? { scale: b.scale } : {}), hidden: true }];
        })),
        extras: r.items.filter((i) => i.extra).map((i) => ({ id: i.key, name: i.name, icon: i.icon, x: i.spot.x, y: i.spot.y, scale: i.spot.scale, art: ed.extras.find((x) => x.id === i.key)?.art ? 'uploaded' : null })),
      };
      continue;
    }
    const f = factions.find((x) => x.id === def.factionId)!;
    const r = resolveScene(def, f, d);
    resolved[def.id] = {
      faction: f.id, kind: def.kind.kind, bgChanged: !!r.bg, bgView: ed.bgView ?? null,
      items: r.items.map((i) => ({ key: i.key, extra: i.extra, name: i.name, ...i.spot, icon: i.icon, art: i.extra ? (ed.extras.find((x) => x.id === i.key)?.art ? 'uploaded' : null) : lookState(d.looks[i.artKey]) })),
    };
  }
  return JSON.stringify({ format: 'bha-layout', version: 1, patch, exportedAt: now.toISOString(), resolved, rooms, draft: d }, null, 1);
}

function lookState(l: PropLook | undefined): string | null {
  if (!l || l.art === undefined) return null;
  return l.art === null ? 'icon-only' : 'uploaded';
}
