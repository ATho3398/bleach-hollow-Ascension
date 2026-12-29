// 펫 (GDD 90장, C.144 가칭·provisional): 하나 데리고 다니는 작은 보조. 종류 4종(효과 하나씩) → C.569 (GDD 9-4 v6.256 모델 없는 펫 삭제): pet-belly·pet-guard 삭제,
// 종족마다 쓰는 펫 목록은 종족 설정 pets(사신은 pet-seek 없음).
// 이름은 종족 설정(faction json petNames), 효과 수치는 balance.ts provisional.pets, 그림 키(art)는 여기 — 그림 파일이 없으면 화면은 임시 아이콘 원.
import petsRaw from './pets.json';
import placeRaw from './place.json';

/** 'none' = 효과 미정(기획 [미정], GDD 9-4 v6.112) — 따라다니고 같이 공격만 한다 */
export const PET_EFFECTS = ['gold', 'seek', 'none'] as const; // C.569: belly·guard 효과는 그 펫과 같이 삭제
export type PetEffect = (typeof PET_EFFECTS)[number];

/** 펫 고유 특성 종류 (GDD 9-4 v6.386, C.659 — 사용자 2026-12-05 최종): n초마다 m초 버프(aspd 공격 속도·atk 힘·int 지능·allelem 모든 속성 피해) ·
 *  n초마다 한 번(spawn 블록 1개·shield 공격 무시 방어막·echo 따라 쓰기 횟수 +1·heal 체력 회복) · 원정 상시(reward 모험 보상·seek 탐색 — 숨긴 펫). 수치는 balance.ts provisional.pets.unique */
export const PET_UNIQUE_KINDS = ['aspd', 'atk', 'int', 'allelem', 'spawn', 'shield', 'echo', 'heal', 'reward', 'seek'] as const;
export type PetUniqueKind = (typeof PET_UNIQUE_KINDS)[number];
/** 전투에서 m초 켜지는 버프 종류 */
export const PET_BUFF_KINDS: readonly PetUniqueKind[] = ['aspd', 'atk', 'int', 'allelem'];
/** 전투에서 n초마다 한 번 일어나는 종류 (유지 시간 없음) */
export const PET_PULSE_KINDS: readonly PetUniqueKind[] = ['spawn', 'shield', 'echo', 'heal'];

export interface PetDef {
  id: string;
  effect: PetEffect;
  /** 고유 특성 종류 (C.650) */
  unique: PetUniqueKind;
  /** 그림 키 (artUrls 키). 파일이 없으면 임시 아이콘 */
  art: string;
  /** 얻는 길(바퀴 끝 굴림·펫 알·첫 선물)에 들어가나. false = 아직 얻는 법 없음(테스트 모드에서만) — 효과가 정해질 때까지 (C.482) */
  pool: boolean;
}

function parsePet(r: unknown): PetDef {
  const p = (r ?? {}) as Record<string, unknown>;
  const errors: string[] = [];
  if (typeof p.id !== 'string' || !p.id.startsWith('pet-')) errors.push('id: pet-…');
  if (!(PET_EFFECTS as readonly unknown[]).includes(p.effect)) errors.push(`effect: ${PET_EFFECTS.join(' | ')}`);
  if (typeof p.art !== 'string' || !p.art) errors.push('art');
  if (p.pool !== undefined && typeof p.pool !== 'boolean') errors.push('pool: true | false');
  if (!(PET_UNIQUE_KINDS as readonly unknown[]).includes(p.unique)) errors.push(`unique: ${PET_UNIQUE_KINDS.join(' | ')}`);
  if (errors.length) throw new Error(`펫 데이터 오류 (${String(p.id ?? '?')}): ${errors.join(', ')}`);
  return { id: p.id as string, effect: p.effect as PetEffect, unique: p.unique as PetUniqueKind, art: p.art as string, pool: p.pool !== false };
}

export const PETS_PROVISIONAL: boolean = petsRaw.provisional;
/** 옛 펫 나누기 (C.659, 세이브 114): from 펫이 종족마다 다른 그림이던 것 — 종족 id → 그 종족에서 쓰던 새 펫 id (데이터) */
export const LEGACY_PET_SPLIT: { from: string; to: Record<string, string> } = { from: petsRaw.legacySplit.from, to: { ...petsRaw.legacySplit.to } as Record<string, string> };
export const PETS: readonly PetDef[] = petsRaw.pets.map(parsePet);
export const PET_IDS: readonly string[] = PETS.map((p) => p.id);
/** 얻는 길에 들어가는 펫 (바퀴 끝 굴림·펫 알·첫 선물) */
export const PET_POOL_IDS: readonly string[] = PETS.filter((p) => p.pool).map((p) => p.id);

export function getPet(id: string): PetDef | undefined {
  return PETS.find((p) => p.id === id);
}

export function isPetId(id: unknown): id is string {
  return typeof id === 'string' && PET_IDS.includes(id);
}

/** 삭제된 펫 (GDD 9-4 v6.256 모델 없는 펫 삭제, C.569): 옛 세이브·원정 저장에서 없앤다. 종족별 삭제(사신 pet-seek)는 종족 설정 pets 가 정한다 */
export const REMOVED_PET_IDS: readonly string[] = ['pet-belly', 'pet-guard'];

/** 이 종족 펫 목록(종족 설정 pets) 가운데 얻는 길에 드는 것 (바퀴 끝·펫 알·첫 선물) */
export function petPoolOf(factionPets: readonly string[]): string[] {
  return PET_POOL_IDS.filter((id) => factionPets.includes(id));
}

/** 그림 펫 자리 (C.485): 그림 키 → 기본 자리에서 옮긴 칸(CSS px, dx 오른쪽 +, dy 아래 +). 없으면 0,0 */
/** 그림 펫 기본 표시 배율 (GDD 9-4 v6.114): 그림 1칸 = 화면 1.7px */
export const PET_ART_SCALE = 1.7;
/** 몸 형태별 펫 자리 (C.877): 펫 발바닥 가운데 − 캐릭터 발 가운데·발바닥 줄 (CSS px, 배치 도구 무대 캐릭터 키 refTall 기준) */
export interface PetFormPlace { dx: number; dy: number }
export interface PetPlace { dx: number; dy: number; /** 몸 형태 → 사용자가 배치 도구에서 잡은 자리 (C.877). 있으면 그대로 쓴다(자동 비키기 없음) */ forms?: Record<string, PetFormPlace>; /** 표시 배율 (없으면 PET_ART_SCALE) */ scale?: number; /** 좌우 반전 */ flip?: boolean; /** 그림 원본이 보는 쪽 (C.802 — 모험 걷기 화면에서 캐릭터 쪽을 보게) */ facing?: Facing; /** 방에서 대기할 때 화면에서 늘 보는 쪽 (C.992) */ idleFacing?: Facing; /** 공중에 뜨는 펫 (C.806 — 걷기 화면 높이 = dy, 아니면 발바닥 = 캐릭터 발바닥 줄) */ air?: boolean }
export type Facing = 'left' | 'right';
/** 몸 형태 (C.877, place.json bodyForms): 펫 자리를 형태별로 따로 잡는다. 형태 판정은 캐릭터 그림의 '<뼈대 id>/<몸 id>' → byRig, 종이인형이 아니면 그림 파일 이름 → byArt. 종족 분기 없음 */
export interface PetBodyForms { labels: Record<string, string>; byRig: Record<string, string>; byArt: Record<string, string>; refTall: Record<string, number> }
function parseBodyForms(raw: unknown): PetBodyForms {
  const r = (raw ?? {}) as Record<string, unknown>;
  const rec = (v: unknown): Record<string, string> => Object.fromEntries(Object.entries((v ?? {}) as Record<string, unknown>).filter(([, x]) => typeof x === 'string')) as Record<string, string>;
  const labels = rec(r.labels);
  const byRig = rec(r.byRig), byArt = rec(r.byArt);
  for (const [k, f] of [...Object.entries(byRig), ...Object.entries(byArt)]) if (!(f in labels)) throw new Error(`펫 몸 형태 오류 (${k}): ${f} — labels 에 없음`);
  const refTall: Record<string, number> = {};
  for (const f of Object.keys(labels)) {
    const v = ((r.refTall ?? {}) as Record<string, unknown>)[f];
    if (typeof v !== 'number' || !(v > 0)) throw new Error(`펫 몸 형태 오류: refTall.${f} 양수`);
    refTall[f] = v;
  }
  return { labels, byRig, byArt, refTall };
}
export const PET_BODY_FORMS: PetBodyForms = parseBodyForms((placeRaw as { bodyForms?: unknown }).bodyForms);
/** 캐릭터 그림 → 몸 형태 (C.877). rigBody = '<뼈대 id>/<몸 id>'(종이인형), artFile = 그림 파일 이름(확장자 없이). 모르면 null(자동 자리) */
export function petBodyFormOf(rigBody: string | null | undefined, artFile?: string | null): string | null {
  if (rigBody) {
    const rig = rigBody.split('/')[0]!;
    return PET_BODY_FORMS.byRig[rigBody] ?? PET_BODY_FORMS.byRig[rig] ?? null;
  }
  return artFile ? PET_BODY_FORMS.byArt[artFile] ?? null : null;
}
/** 이 펫(그림 키)의 이 몸 형태 자리 (C.877). 없으면 null = 자동 자리 */
export function petFormPlace(artKey: string, form: string | null): PetFormPlace | null {
  return form ? petPlace(artKey).forms?.[form] ?? null : null;
}
function parsePlaces(raw: unknown): Record<string, PetPlace> {
  const out: Record<string, PetPlace> = {};
  for (const [k, v] of Object.entries((raw ?? {}) as Record<string, unknown>)) {
    const p = (v ?? {}) as Record<string, unknown>;
    if (typeof p.dx !== 'number' || typeof p.dy !== 'number' || !Number.isFinite(p.dx) || !Number.isFinite(p.dy)) throw new Error(`펫 자리 오류 (${k}): { dx, dy } 숫자`);
    if (p.scale !== undefined && (typeof p.scale !== 'number' || !(p.scale >= 0.3 && p.scale <= 5))) throw new Error(`펫 자리 오류 (${k}): scale 0.3~5`);
    if (p.flip !== undefined && typeof p.flip !== 'boolean') throw new Error(`펫 자리 오류 (${k}): flip true | false`);
    if (p.facing !== undefined && p.facing !== 'left' && p.facing !== 'right') throw new Error(`펫 자리 오류 (${k}): facing left | right`);
    if (p.idleFacing !== undefined && ((p.idleFacing !== 'left' && p.idleFacing !== 'right') || p.facing === undefined)) throw new Error(`펫 자리 오류 (${k}): idleFacing left | right (facing 과 같이)`);
    if (p.air !== undefined && typeof p.air !== 'boolean') throw new Error(`펫 자리 오류 (${k}): air true | false`);
    let forms: Record<string, PetFormPlace> | undefined;
    if (p.forms !== undefined) {
      forms = {};
      for (const [f, fv] of Object.entries((p.forms ?? {}) as Record<string, unknown>)) {
        const q = (fv ?? {}) as Record<string, unknown>;
        if (!(f in PET_BODY_FORMS.labels)) throw new Error(`펫 자리 오류 (${k}): forms.${f} — bodyForms.labels 에 없는 몸 형태`);
        if (typeof q.dx !== 'number' || typeof q.dy !== 'number' || !Number.isFinite(q.dx) || !Number.isFinite(q.dy)) throw new Error(`펫 자리 오류 (${k}): forms.${f} { dx, dy } 숫자`);
        forms[f] = { dx: q.dx, dy: q.dy };
      }
    }
    out[k] = { dx: p.dx, dy: p.dy, ...(forms && Object.keys(forms).length ? { forms } : {}), ...(p.scale !== undefined ? { scale: p.scale as number } : {}), ...(p.flip ? { flip: true } : {}), ...(p.facing ? { facing: p.facing as Facing } : {}), ...(p.idleFacing ? { idleFacing: p.idleFacing as Facing } : {}), ...(p.air ? { air: true } : {}) };
  }
  return out;
}
export const PET_PLACES: Readonly<Record<string, PetPlace>> = parsePlaces(placeRaw.places);
/** 캐릭터 그림이 보는 쪽 (C.802 — 그림 규칙 '왼쪽을 보는 그림', place.json charFacing) */
export const CHAR_FACING: Facing = (placeRaw as { charFacing?: Facing }).charFacing === 'right' ? 'right' : 'left';
/** 방 펫 거리 (C.819, place.json roomReach — 임시값 provisional): 펫 보이는 왼쪽 끝 = 캐릭터 발 가운데 + 몸 기둥 반폭 × 이 값. 종족 분기 없이 그림 폭에서 */
export const ROOM_PET_REACH: number = typeof (placeRaw as { roomReach?: number }).roomReach === 'number' ? (placeRaw as { roomReach: number }).roomReach : 1;
/** 공중 펫 높이 (C.832, place.json airHeight — 임시값 provisional): 방·전투 공중 펫(air) 보이는 몸 가운데 = 캐릭터 머리 + 키(머리~발바닥) × 이 값 = 어깨~머리 높이 */
export const PET_AIR_HEIGHT: number = typeof (placeRaw as { airHeight?: number }).airHeight === 'number' ? (placeRaw as { airHeight: number }).airHeight : 0.2;
/** 방 펫 겹침 한도 (C.832, place.json roomMaxOverlap — 임시값 provisional): 펫 보이는 점 중 캐릭터 보이는 점과 겹친 몫이 이보다 크면 오른쪽으로 비킨다(방 물건을 가리지 않는 데까지) */
/** 방 펫 겹침 여유 (C.838, place.json roomOverlapMargin — provisional): 정지 모습으로 잰 겹침을 한도 − 이 값까지 — 대기 동작으로 몸이 흔들려도 한도를 안 넘게 */
export const ROOM_PET_OVERLAP_MARGIN: number = typeof (placeRaw as { roomOverlapMargin?: number }).roomOverlapMargin === 'number' ? (placeRaw as unknown as { roomOverlapMargin: number }).roomOverlapMargin : 0.02;
export const ROOM_PET_MAX_OVERLAP: number = typeof (placeRaw as { roomMaxOverlap?: number }).roomMaxOverlap === 'number' ? (placeRaw as { roomMaxOverlap: number }).roomMaxOverlap : 0.15;
/** 펫 반전 (C.802 모험 걷기 → C.832 방·전투도): facing 이 있으면 캐릭터 쪽을 보게, 없으면 flip 그대로 */
export function petWalkFlip(artKey: string): boolean {
  const p = petPlace(artKey);
  return p.facing ? p.facing !== CHAR_FACING : !!p.flip;
}
/** 방 대기 펫 반전 (C.992 GDD 9-4): idleFacing 이 있으면 화면에서 늘 그쪽, 없으면 다른 화면과 같게 */
export function petIdleFlip(artKey: string): boolean {
  const p = petPlace(artKey);
  return p.idleFacing ? p.facing !== p.idleFacing : petWalkFlip(artKey);
}
export function petPlace(artKey: string): PetPlace {
  return PET_PLACES[artKey] ?? { dx: 0, dy: 0 };
}
