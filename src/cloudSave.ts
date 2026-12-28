// 클라우드 세이브 = 계정이 세이브 전체의 주인 (GDD 16-4 v6.336, C.616 — 옛 C.323 '문서 하나 = 마지막으로 플레이한 슬롯 하나' 대체).
// - 계정 세이브 = 이 기기 세이브 통째(슬롯 1~3 + 계정 공용 키 ACCOUNT_COMMON_KEYS). 서버가 원본, 기기는 그 사본. Firestore 는 users/{uid}(목록·요약 = CloudAccountMeta)
//   + users/{uid}/slots/{n}(슬롯 원문) 으로 나눠 문서 크기 한도(1MiB)를 슬롯마다 따로 받는다. 올릴 때는 바뀐 슬롯만(해시 비교) 한 번에 묶어(batch) 쓴다.
// - 기기 데이터의 주인 기록(CLOUD_OWNER_KEY): 이 기기 세이브가 어느 계정의 사본인가. null = 로그인 없이 만든 기기 세이브.
// - 로그인했을 때(GDD 16-4 ①~⑤, 모바일 게임 계정 연동 관례 — 서버가 원본, 계정을 바꾸면 기기 데이터 교체, 게스트 진행은 빈 계정에만 옮기고 아니면 경고 후 버림):
//   주인 = 그 계정 → 같은 계정 맞추기(아래) · 주인 = 다른 정식 계정 → ④ 데이터 있으면 그 계정 것으로 교체 / ⑤ 없으면 빈 슬롯부터(옛 계정은 서버에 남음, 바꾸기 전에 마지막 저장을 올림)
//   · 주인 = 로그인 없이·게스트 → 기기에 진행이 없으면 계정 것으로 · ② 계정이 비었으면 기기 세이브가 그 계정 것 · ③ 둘 다 있으면 '이 기기의 진행은 사라진다' 확인 창.
// - 같은 계정 맞추기: 서버가 내가 맞춘 판 그대로면 바뀐 것만 올리고, 다른 기기가 올린 판이면 — 이 기기가 그 뒤 바뀐 게 없으면 받고, 둘 다 바뀌었으면 더 최근 쪽(진 쪽은 슬롯 백업에 한 벌).
// - 로그아웃: 마지막 저장을 올리고(못 올리면 막는다) 이 기기의 그 계정 데이터를 지운 뒤 처음 로그인 창으로.
// - 서버 판을 모르는 동안(읽기 실패·오프라인으로 켬)에는 올리지 않는다 — 모르는 채 덮으면 다른 기기의 진행을 지운다. 연결되면 읽고 맞춘다.
// - 한 기기만(devices/{uid}), 오류 표시·다시 올리기, Google 팝업만·SDK 미리 받기는 C.325·C.383 그대로.
// - Firebase SDK 는 여기서 import 하지 않는다 — CloudBackend 뒤(cloudFirebase.ts, 동적 import). 테스트는 가짜 백엔드. 기기 세이브 구조는 건드리지 않는다. 큰 슬롯 원문은 올릴 때만 묶는다(cloudPack, C.934). 종족 분기 없음.
import { migrateSave, saveFormatGate, SAVE_FORMAT_VERSION, tutorialFinished, type SaveData, type StorageLike } from './game';
import { packCloudText, unpackCloudText } from './cloudPack';
import { CLOUD_PARTS_MAX, joinParts, parsePointer, partIds, pointerText, readPendingParts, splitText, writePendingParts, type CloudPart, type PartPointer } from './cloudParts';
import { parseSaveText } from './saveCodec';
import { parseImport, serializeSave } from './saveBackup';
import { collectSlotChunks, markTutorialDoneHere, slotBackupKey, slotBackupMetaKey, slotKey, slotNumbers, slotSummary, SLOTS_META_KEY, stashRescue, touchSlot, writeSlotSave, TUTORIAL_DONE_KEY, tutorialDoneHere, writeBackupMeta } from './saveSlots';

/** 진행 요약 (슬롯 목록용) */
export interface CloudSummary {
  factionId: string;
  tierIndex: number;
  expeditions: number;
  /** 지은 캐릭터 이름 (GDD 16-1 v6.348, C.627 — 선택: 이름 없는 세이브·옛 문서는 없음) */
  name?: string;
  /** 이 슬롯이 튜토리얼을 끝까지 마쳤다 (C.631 — 계정 목록 문서만 봐도 '한 번 마침'을 안다. 없으면 모름/아님) */
  tutorialDone?: true;
}

/** 옛 문서 꼴 (C.323~C.615: users/{uid} 하나 = 슬롯 하나). 받을 때만 읽고 슬롯 1로 옮긴다 (GDD 16-4 v6.336 '형식') */
export interface CloudDoc {
  format: number;
  savedAt: number;
  slot: number;
  device: string;
  build: string;
  base: number | null;
  summary: CloudSummary;
  text: string;
}

/** 계정 문서 판 번호 (users/{uid}.v) */
export const CLOUD_ACCOUNT_VERSION = 2;

/** 계정 문서의 슬롯 한 줄 (원문은 users/{uid}/slots/{n}) */
export interface CloudSlotMeta {
  slot: number;
  /** 그 슬롯을 마지막으로 플레이한 시각(기기 슬롯 기록) */
  savedAt: number;
  format: number;
  summary: CloudSummary;
  /** 원문 해시 — 바뀐 슬롯만 올리고, 받은 판과 기기 판이 같은지 본다 */
  hash: string;
}

/** 계정 문서 users/{uid} */
export interface CloudAccountMeta {
  v: number;
  /** 이 판을 올린 앱의 세이브 형식 (더 새 형식이면 받지도 덮지도 않는다) */
  format: number;
  /** 올린 시각(ms, 올린 기기 시계) */
  savedAt: number;
  /** 올린 기기 id (CLOUD_DEVICE_KEY) */
  device: string;
  build: string;
  /** 이 판이 바탕으로 삼은 서버 판(savedAt) */
  base: number | null;
  slots: CloudSlotMeta[];
  /** 계정 공용 키 (ACCOUNT_COMMON_KEYS → 값) */
  common: Record<string, string>;
}

/** 슬롯 원문 문서 users/{uid}/slots/{n} */
export interface CloudSlotDoc {
  slot: number;
  format: number;
  savedAt: number;
  text: string;
}

export interface CloudAccount {
  meta: CloudAccountMeta;
  slots: CloudSlotDoc[];
}

/** 서버에서 읽은 계정: 새 꼴 · 옛 문서 하나 · 없음 */
export type CloudRead = { kind: 'account'; account: CloudAccount } | { kind: 'legacy'; doc: CloudDoc } | null;

export interface CloudUser {
  uid: string;
  name: string | null;
  email: string | null;
  /** 게스트(익명 로그인) — 계정을 연동하면 false */
  anonymous: boolean;
  /** 로그인 방법 (GDD 16-4 지금 로그인한 계정 표시) — SDK providerData 에서. 모르면 없음(옛 기억) */
  provider?: CloudProvider;
}

export type CloudProvider = 'google' | 'email' | 'guest';

/** SDK providerData 의 providerId 목록 → 로그인 방법 (Google 이 붙어 있으면 Google 먼저) */
export function providerOf(ids: readonly string[], anonymous: boolean): CloudProvider | undefined {
  if (ids.includes('google.com')) return 'google';
  if (ids.includes('password')) return 'email';
  return anonymous ? 'guest' : undefined;
}

/** devices/{uid} 문서: 이 계정을 마지막으로 켠 기기 (GDD 16-4 한 기기만) */
export interface ActiveDevice {
  device: string;
  at: number;
  name: string;
  build: string;
}

export type LinkKind = 'google' | 'email';

/** 계정 연동 결과 (백엔드) */
export type LinkResult =
  /** 같은 uid 에 로그인 방법이 붙었다 — 게스트 세이브가 그대로 그 계정 것 */
  | { kind: 'linked'; user: CloudUser }
  /** 그 계정이 이미 있다. hasSave = 그 계정에 세이브가 있는가. switchTo = 그 계정으로 바꿔 로그인(게스트 계정은 버린다) */
  | { kind: 'in-use'; hasSave: boolean; switchTo(): Promise<void> };

/** Firebase 를 감싼 얇은 층 (cloudFirebase.ts). 테스트는 가짜로 끼운다 */
export interface CloudBackend {
  watchAuth(cb: (user: CloudUser | null) => void): () => void;
  signIn(): Promise<void>;
  signInGuest(): Promise<void>;
  signInEmail(email: string, password: string): Promise<void>;
  signUpEmail(email: string, password: string): Promise<void>;
  resetPassword(email: string): Promise<void>;
  link(kind: LinkKind, email?: string, password?: string): Promise<LinkResult>;
  signOut(): Promise<void>;
  /** 계정 세이브 읽기: 목록 문서 + 목록에 있는 슬롯 원문. 옛 문서면 legacy */
  readAccount(uid: string): Promise<CloudRead>;
  /**
   * 계정 세이브 쓰기(한 묶음): 목록 문서 + 바뀐 슬롯 원문(put) + 없어진 슬롯(del).
   * expect = 이 기기가 알고 있는 서버 판(목록 문서 savedAt, 문서 없음 = null) — 주면 서버 판이 그것과 같을 때만 쓴다(트랜잭션).
   * 다르면(다른 기기가 그 사이 올렸다) 아무것도 쓰지 않고 code = CLOUD_STALE_CODE 오류 (C.904 — 모르는 판을 덮지 않는다). 안 주면 검사 없이 쓴다
   */
  writeAccount(uid: string, meta: CloudAccountMeta, put: readonly CloudSlotDoc[], del: readonly number[], expect?: number | null): Promise<void>;
  readActive(uid: string): Promise<ActiveDevice | null>;
  writeActive(uid: string, d: ActiveDevice): Promise<void>;
  watchActive(uid: string, cb: (d: ActiveDevice | null) => void): () => void;
  /** 서버 보안 규칙 판 알아보기 (권한 거부 때만): 슬롯 원문 문서(users/{uid}/slots/1) 읽기 — 새 규칙은 본인이면 허용, 옛 규칙(C.615 까지)은 하위 경로가 없어 거절 */
  probeRules?(uid: string): Promise<CloudRulesProbe>;
  /** 조각 문서(users/{uid}/parts/{id}, C.936): 문서 한도를 넘는 슬롯에만 쓴다. put 은 서버가 확인한 뒤에 끝난다. 규칙이 아직 없으면 permission-denied → 옛 방식(그 슬롯만 못 올림) */
  putPart?(uid: string, id: string, part: CloudPart): Promise<void>;
  readPart?(uid: string, id: string): Promise<CloudPart | null>;
  deletePart?(uid: string, id: string): Promise<void>;
}

/** 쓰려는데 서버 판이 이 기기가 아는 판과 다르다 (writeAccount expect 불일치) — 오류가 아니라 '다시 읽어 맞추라'는 신호 */
export const CLOUD_STALE_CODE = 'bha/server-changed';
/** 서버 판이 달라 다시 맞추기를 연달아 이만큼 하고도 안 맞으면(목록 문서가 깨져 판을 읽을 수 없는 경우) 검사 없이 쓴다 */
export const CLOUD_STALE_MAX = 2;

/** 이 기기 저장 공간이 모자라 백업을 남기거나 계정 판을 쓰지 못했다 (C.933) — 지우거나 덮지 않고 멈춘다 */
export const CLOUD_NO_SPACE_CODE = 'bha/no-space';
/** 기기 시계가 이보다 많이 틀렸을 때만 서버 시각으로 고쳐 견준다 (S8, C.936) */
export const CLOCK_SKEW_MIN_MS = 60_000;

/** 규칙 판 알아보기 결과: current = 새 규칙(슬롯 문서 읽힘) · outdated = 옛 규칙(슬롯 문서 읽기도 거절) · unknown = 알 수 없음(연결 등) */
export type CloudRulesProbe = 'current' | 'outdated' | 'unknown';

/** 로그인 기억(uid·이름·이메일): 있으면 켤 때 SDK 를 바로 불러 자동 로그인을 확인한다 */
export const CLOUD_PREF_KEY = 'bha-cloud';
/** 이 기기 id */
export const CLOUD_DEVICE_KEY = 'bha-cloud-device';
/** 옛 빌드(C.323)의 리다이렉트 로그인 표시 — 남아 있으면 켤 때 SDK 를 불러 결과를 받고 지운다 */
export const CLOUD_REDIRECT_KEY = 'bha-cloud-redirect';
/** 처음 로그인 창에서 한 번 골랐다는 기억 — 로그아웃하면 지운다 */
export const CLOUD_GATE_KEY = 'bha-cloud-gate';
/** 복귀 때 다시 차지하는 최소 간격 */
export const CLOUD_RECLAIM_MIN_MS = 30_000;
/** 마지막으로 맞춘 서버 판: { uid, savedAt(서버 판), hashes(그때 슬롯 원문 해시), localAt } */
export const CLOUD_SYNC_KEY = 'bha-cloud-sync';
/** 이 기기 세이브를 통째로 바꾸거나 지울 때마다 새 값 (C.933): 다른 탭이 열어 둔 슬롯이 옛 계정 것인지 안다 */
export const CLOUD_SWAP_KEY = 'bha-cloud-swap';
/** 이 기기 세이브의 주인 계정 (GDD 16-4 v6.336): { uid, anonymous }. 없으면 로그인 없이 만든 기기 세이브 */
export const CLOUD_OWNER_KEY = 'bha-cloud-owner';
export const CLOUD_DEBOUNCE_MS = 3000;
export const CLOUD_MAX_WAIT_MS = 15000;
export const CLOUD_RETRY_MS: readonly number[] = [5000, 15000, 30000, 60000, 120000];
/** 켤 때 로딩에서 로그인·계정 판 확인을 기다리는 최대 시간 = 로딩 상한(bootArt BOOT_PRELOAD_MAX_MS 가 이 값을 쓴다) (GDD 16-4 v6.618, C.905 — provisional 8초, 옛 5초). 넘으면 이 기기 세이브로 처음 화면(v6.579 규칙) */
export const CLOUD_BOOT_WAIT_MS = 8000;
/** 켤 때 기다린 결과: none = 로그인 기억 없음(SDK 안 받음) · ready = 확인 끝 · timeout = 시간 초과 · offline = 연결 없음/불러오기 실패 */
export type CloudBootResult = 'none' | 'ready' | 'timeout' | 'offline';

/**
 * 켠 뒤 로그인·기기 되찾기의 로딩 (GDD 16-4, C.984 — 사용자 2026-12-28 "로그인하고 정보 불러오기할 때 조작 못하게 로그인하면 로딩 다시해"):
 * loading = 로딩 화면을 띄워라(게임을 닫고 조작을 막는다) · ask = 확인 창에서 고르는 중(시간을 세지 않는다) · failed = 못 받았다([다시 시도]/[돌아가기]) ·
 * ready = 맞추기 끝(처음 화면부터) · cancelled = 로그인 전으로(기기 진행 그대로) · blocked = 다른 기기가 쓰는 중(막기 창)
 */
export type AccountLoadPhase = 'loading' | 'ask' | 'failed' | 'ready' | 'cancelled' | 'blocked';
/** 슬롯 원문 최대 바이트 — Firestore 문서 1MiB 한도 아래 (firestore.rules 의 text.size() 한도와 같은 뜻) */
export const CLOUD_TEXT_MAX_BYTES = 900_000;
/** 계정 공용 키 최대 바이트 (목록 문서 안) */
export const CLOUD_COMMON_MAX_BYTES = 100_000;
/**
 * 계정 공용 키: 슬롯 밖이지만 계정 데이터에 들어가는 기기 저장소 키 (GDD 16-4 '슬롯 전부 + 슬롯 공용 데이터 한 벌'). 이 목록의 키는 올라가고, 계정을 바꾸면 지워지고 받은 값으로 바뀐다.
 * 설정·입력·브금처럼 기기별인 키는 넣지 않는다. 새 공용 기록(예: 튜토리얼 한 번 마침)을 만들면 여기에 키를 더한다
 */
export const ACCOUNT_COMMON_KEYS: string[] = [TUTORIAL_DONE_KEY]; // 튜토리얼 '한 번 마침' (GDD 13-1 v6.334, C.623 — 계정에 같이 올라가고 계정을 바꾸면 같이 바뀐다, C.624)

export type CloudStatus = 'signed-out' | 'loading' | 'synced' | 'pending' | 'saving' | 'offline' | 'error' | 'blocked' | 'too-big' | 'other-device';

export interface CloudState {
  status: CloudStatus;
  user: CloudUser | null;
  savedAt: number | null;
  blockedBy: ActiveDevice | null;
  lastError: CloudError | null;
  retrying: boolean;
}

/** 클라우드 실패 기록 (GDD 16-4 실패 표시) */
export interface CloudError {
  code: string;
  stage: 'sdk' | 'auth' | 'read' | 'write' | 'device';
  /** 권한 거부 때 알아본 서버 규칙 판 (없으면 못 알아봄) */
  rules?: CloudRulesProbe;
}

/** 실패 단계 이름 (로그인 줄에 — 캡처만 보고도 어디서 났는지 알게) */
export const CLOUD_ERROR_STAGE_LABEL: Readonly<Record<CloudError['stage'], string>> = { sdk: '불러오기', auth: '로그인', read: '읽기', write: '올리기', device: '기기 등록' };

/** 오류 → 코드 문자열: Firebase `code` → 없으면 `name` → 'unknown' */
export function cloudErrorCode(e: unknown): string {
  const o = (typeof e === 'object' && e !== null ? e : {}) as { code?: unknown; name?: unknown };
  if (typeof o.code === 'string' && o.code) return o.code.replace(/^firestore\//, '');
  if (typeof o.name === 'string' && o.name) return o.name;
  return 'unknown';
}

/** 코드별 쉬운 말 (GDD 232장 1) */
export const CLOUD_ERROR_LABEL: Readonly<Record<string, string>> = {
  'permission-denied': '거절됨 — 서버 보안 규칙이 이 버전과 맞지 않습니다(Firebase 콘솔에서 firestore.rules 를 다시 게시해야 합니다)',
  'not-found': '데이터베이스 없음',
  'failed-precondition': '데이터베이스 없음',
  unavailable: '연결 불안정',
  'deadline-exceeded': '연결 불안정',
  [CLOUD_NO_SPACE_CODE]: '이 기기 저장 공간 부족',
};
export const CLOUD_ERROR_SDK_LABEL = '불러오기 실패(앱 다시 열기)';
/** 권한 거부 + 규칙 판을 알아봤을 때 (GDD 16-4 실패 표시) */
export const CLOUD_RULES_LABEL: Readonly<Record<Exclude<CloudRulesProbe, 'unknown'>, string>> = {
  outdated: '거절됨 — 서버 보안 규칙이 옛 판입니다(슬롯 문서 읽기도 거절). Firebase 콘솔 > Firestore Database > 규칙에 새 firestore.rules 를 붙여 넣고 [게시]해야 합니다',
  current: '거절됨 — 서버 규칙은 새 판인데 이 계정의 쓰기가 막혔습니다(로그인 계정을 확인)',
};

/** 설정 '로그인' 줄에 붙는 실패 설명: "권한 없음 — … 다시 게시해야 한다 · permission-denied" · SDK 준비 실패 "불러오기 실패(앱 다시 열기) · TypeError" · 그 밖 "알 수 없음(코드)" */
export function cloudErrorText(err: CloudError): string {
  if (err.stage === 'sdk') return `${CLOUD_ERROR_SDK_LABEL} · ${err.code}`;
  if (err.stage === 'auth') return `${(AUTH_ERROR_TEXT[err.code] ?? AUTH_ERROR_DEFAULT).replace(/\.$/, '')} · ${err.code}`;
  const rules = err.code === 'permission-denied' && err.rules && err.rules !== 'unknown' ? CLOUD_RULES_LABEL[err.rules] : null;
  const label = rules ?? CLOUD_ERROR_LABEL[err.code];
  return label ? `${label} · ${err.code}` : `알 수 없음(${err.code})`;
}

/** 실패 알림(화면 토스트)용 짧은 이유 (GDD 16-4 실패 표시, C.904 — 합니다체) */
export const CLOUD_ERROR_SHORT: Readonly<Record<string, string>> = {
  'permission-denied': '권한 없음',
  unauthenticated: '로그인 만료',
  'not-found': '데이터베이스 없음',
  'failed-precondition': '데이터베이스 없음',
  unavailable: '연결 불안정',
  'deadline-exceeded': '응답 없음',
  'resource-exhausted': '사용량 초과',
};
export const CLOUD_ERROR_TOAST_TITLE: Readonly<Record<CloudError['stage'], string>> = {
  sdk: '클라우드 연결을 불러오지 못했습니다.',
  auth: '로그인하지 못했습니다.',
  read: '클라우드 세이브를 불러오지 못했습니다.',
  write: '클라우드 저장에 실패했습니다.',
  device: '클라우드에 이 기기를 등록하지 못했습니다.',
};
/** 실패 알림 한 벌: 제목 '클라우드 저장에 실패했습니다. (권한 없음)' + 다음에 할 일 */
export function cloudErrorToast(err: CloudError): { title: string; meta: string } {
  const why = err.stage === 'sdk' ? '불러오기 실패' : (CLOUD_ERROR_SHORT[err.code] ?? err.code);
  const meta = err.code === 'permission-denied'
    ? 'Firebase 콘솔에 보안 규칙을 다시 게시해야 합니다. 이 기기에는 저장됩니다.'
    : err.code === 'unauthenticated' ? '로그아웃한 뒤 다시 로그인해 주십시오. 이 기기에는 저장됩니다.'
    : '이 기기에는 저장됩니다. 잠시 뒤 다시 시도합니다.';
  return { title: `${CLOUD_ERROR_TOAST_TITLE[err.stage]} (${why})`, meta };
}

/** 콘솔 한 줄용 메시지 정리 (GDD 232장 3): uid·이메일을 지우고 짧게 */
export function scrubCloudMessage(msg: string, uid: string | null): string {
  let m = msg.replace(/[^\s@()]+@[^\s@()]+\.[^\s@()]+/g, '<email>');
  if (uid) m = m.split(uid).join('<uid>');
  m = m.replace(/(users|devices)\/[^\s)/]+/g, '$1/<uid>');
  return m.length > 200 ? `${m.slice(0, 200)}…` : m;
}


export function summaryOf(save: Pick<SaveData, 'factionId' | 'evolution' | 'runLog' | 'help'> & { name?: string | null; transcendentId?: string | null }): CloudSummary {
  const name = !save.transcendentId && typeof save.name === 'string' ? save.name.trim() : '';
  return { factionId: save.factionId, tierIndex: save.evolution.tierIndex, expeditions: save.runLog.runs.length, ...(name ? { name } : {}), ...(tutorialFinished(save) ? { tutorialDone: true as const } : {}) };
}

/** 글의 UTF-8 바이트 수 */
export function utf8Bytes(text: string): number {
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(text).length;
  return Buffer.byteLength(text, 'utf8');
}

/** 원문 해시 (FNV-1a 32비트 두 번 — 같은 원문인지만 본다) */
export function textHash(text: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ c, 0x5bd1e995) >>> 0;
  }
  return `${h1.toString(36)}.${h2.toString(36)}.${text.length.toString(36)}`;
}

const isRec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function sanitizeSummary(s: unknown): CloudSummary | null {
  if (!isRec(s) || typeof s.factionId !== 'string' || !num(s.tierIndex) || !num(s.expeditions)) return null;
  return { factionId: s.factionId, tierIndex: s.tierIndex, expeditions: s.expeditions, ...(typeof s.name === 'string' && s.name.trim() ? { name: s.name.trim().slice(0, 40) } : {}), ...(s.tutorialDone === true ? { tutorialDone: true as const } : {}) };
}

/** 옛 문서(슬롯 하나) 모양 검사. 틀리면 null */
export function sanitizeCloudDoc(raw: unknown): CloudDoc | null {
  if (!isRec(raw)) return null;
  const summary = sanitizeSummary(raw.summary);
  if (!num(raw.format) || !num(raw.savedAt) || !num(raw.slot) || typeof raw.text !== 'string' || !summary) return null;
  return {
    format: raw.format, savedAt: raw.savedAt, slot: raw.slot, device: typeof raw.device === 'string' ? raw.device : '', build: typeof raw.build === 'string' ? raw.build : '',
    base: num(raw.base) ? raw.base : null, summary, text: raw.text,
  };
}

/** 계정 문서 모양 검사. 틀리면 null (슬롯 번호는 1~SLOT_COUNT 만, 같은 번호는 앞의 것) */
export function sanitizeAccountMeta(raw: unknown): CloudAccountMeta | null {
  if (!isRec(raw) || !num(raw.v) || !num(raw.format) || !num(raw.savedAt) || !Array.isArray(raw.slots)) return null;
  const valid = new Set(slotNumbers());
  const slots: CloudSlotMeta[] = [];
  for (const s of raw.slots) {
    if (!isRec(s) || !num(s.slot) || !valid.has(s.slot) || !num(s.savedAt) || !num(s.format) || typeof s.hash !== 'string') continue;
    const summary = sanitizeSummary(s.summary);
    if (!summary || slots.some((x) => x.slot === s.slot)) continue;
    slots.push({ slot: s.slot, savedAt: s.savedAt, format: s.format, summary, hash: s.hash });
  }
  const common: Record<string, string> = {};
  if (isRec(raw.common)) for (const [k, v] of Object.entries(raw.common)) if (typeof v === 'string') common[k] = v;
  return {
    v: raw.v, format: raw.format, savedAt: raw.savedAt, device: typeof raw.device === 'string' ? raw.device : '', build: typeof raw.build === 'string' ? raw.build : '',
    base: num(raw.base) ? raw.base : null, slots: slots.sort((a, b) => a.slot - b.slot), common,
  };
}

/** 슬롯 원문 문서 모양 검사 */
export function sanitizeSlotDoc(raw: unknown): CloudSlotDoc | null {
  if (!isRec(raw) || !num(raw.slot) || !num(raw.format) || !num(raw.savedAt) || typeof raw.text !== 'string') return null;
  return { slot: raw.slot, format: raw.format, savedAt: raw.savedAt, text: raw.text };
}

/** 서버 문서 한 벌(목록 문서 원본) → 새 꼴인지 옛 문서인지 (백엔드가 쓴다). 슬롯 원문은 따로 읽어 넣는다 */
export function classifyUserDoc(raw: unknown): { kind: 'account'; meta: CloudAccountMeta } | { kind: 'legacy'; doc: CloudDoc } | null {
  if (isRec(raw) && num(raw.v)) {
    const meta = sanitizeAccountMeta(raw);
    return meta ? { kind: 'account', meta } : null;
  }
  const doc = sanitizeCloudDoc(raw);
  return doc ? { kind: 'legacy', doc } : null;
}

/**
 * 서버 판을 계정 꼴로 맞춘다: 옛 문서(슬롯 하나)는 슬롯 1 하나짜리 계정으로 (GDD 16-4 v6.336 '옛 슬롯 하나 문서만 있는 계정은 슬롯 1로').
 * 문턱(MIN_LOADABLE)보다 옛 형식 슬롯은 없는 것으로(16-3 클라우드도 같은 규칙). 원문이 빠진 슬롯도 없는 것으로
 */
export function normalizeRead(r: CloudRead): CloudAccount | null {
  if (!r) return null;
  // 올릴 때 묶은 원문(cloudPack)은 여기서 풀어, 그 뒤로는 묶은 꼴을 아무도 모른다. 깨져서 못 풀면 그대로 두고 받을 때 '읽을 수 없는 원문' 으로 본다
  if (r.kind === 'legacy') {
    const d = r.doc;
    if (d.format < saveFormatGate.min) return { meta: { v: 0, format: d.format, savedAt: d.savedAt, device: d.device, build: d.build, base: d.base, slots: [], common: {} }, slots: [] };
    const hash = textHash(d.text);
    return {
      meta: { v: 0, format: d.format, savedAt: d.savedAt, device: d.device, build: d.build, base: d.base, slots: [{ slot: 1, savedAt: d.savedAt, format: d.format, summary: d.summary, hash }], common: {} },
      slots: [{ slot: 1, format: d.format, savedAt: d.savedAt, text: d.text }],
    };
  }
  const { meta } = r.account;
  const byNo = new Map(r.account.slots.map((s) => [s.slot, s]));
  const slots = meta.slots.filter((s) => s.format >= saveFormatGate.min);
  return { meta: { ...meta, slots }, slots: slots.map((s) => {
    const doc = byNo.get(s.slot);
    if (!doc) return { slot: s.slot, format: s.format, savedAt: s.savedAt, text: '' }; // 목록에는 있는데 원문이 없다 = 읽을 수 없는 슬롯 (없는 슬롯으로 보면 기기 진행을 비운다, C.936)
    const text = unpackCloudText(doc.text);
    return { ...doc, slot: s.slot, text: text !== null && (text === doc.text || textHash(text) === s.hash) ? text : doc.text };
  }) };
}

/** 받은 판에서 읽을 수 없는 슬롯: 원문이 목록의 해시와 다르고 세이브로도 열리지 않는다 (조각이 빠짐·손상, C.936). 더 새 형식은 여기 들지 않는다 */
export function unreadableSlots(a: CloudAccount | null): number[] {
  if (!a) return [];
  return a.slots.filter((s) => {
    if (textHash(s.text) === a.meta.slots.find((m) => m.slot === s.slot)?.hash) return false;
    const r = parseImport(s.text);
    return !r.ok && r.reason !== 'newer';
  }).map((s) => s.slot);
}

/** 계정에 진행이 있는가 */
export const accountHasData = (a: CloudAccount | null): boolean => !!a && a.slots.length > 0;

/** 서버 판 중 이 앱보다 새 형식이 있는가 (받지도 덮지도 않는다) */
export const accountTooNew = (a: CloudAccount | null, format: number = SAVE_FORMAT_VERSION): boolean =>
  !!a && (a.meta.format > format || a.slots.some((s) => s.format > format));

/** 기기 슬롯 하나를 올릴 꼴로 (칭호 판정 같은 부작용 없이 마이그레이션만). 못 읽으면 null */
export function loadSlotForCloud(storage: StorageLike, slot: number): SaveData | null {
  try {
    const text = storage.getItem(slotKey(slot));
    return text ? migrateSave(parseSaveText(text, false, storage)) : null;
  } catch {
    return null;
  }
}

/** 기기 슬롯 한 칸의 올릴 꼴 */
export interface LocalSlot {
  slot: number;
  text: string;
  hash: string;
  savedAt: number;
  summary: CloudSummary;
}

function readPlayed(storage: StorageLike): Record<string, number> {
  try {
    const raw = JSON.parse(storage.getItem(SLOTS_META_KEY) ?? 'null') as { played?: Record<string, unknown> } | null;
    const out: Record<string, number> = {};
    if (raw?.played) for (const [k, v] of Object.entries(raw.played)) if (num(v)) out[k] = v;
    return out;
  } catch {
    return {};
  }
}

/** 이 기기에 열 수 있는(또는 손상·형식 문제로 남아 있는) 슬롯이 하나라도 있는가 — ③ '사라지는 진행'의 기준 */
export function deviceHasProgress(storage: StorageLike): boolean {
  return slotNumbers().some((n) => slotSummary(storage, n).state !== 'empty');
}

/**
 * 이 기기 세이브 통째를 올릴 꼴로 모은다. current = 지금 열어 둔 슬롯(최신 값은 메모리 쪽). cache = 슬롯 원문이 그대로면 다시 풀지 않는다.
 * 열 수 없는 슬롯(손상·옛 형식)은 올리지 않는다(빈 칸으로)
 */
export function collectDevice(storage: StorageLike, current: { slot: number; save: SaveData | null }, cache?: Map<number, { raw: string; slot: LocalSlot }>, nowMs: number = Date.now()): { slots: LocalSlot[]; common: Record<string, string> } {
  const played = readPlayed(storage);
  const slots: LocalSlot[] = [];
  for (const n of slotNumbers()) {
    let raw: string | null = null;
    try {
      raw = storage.getItem(slotKey(n));
    } catch {
      raw = null;
    }
    const savedAt = played[String(n)] ?? 0;
    if (current.slot === n && current.save) {
      const text = serializeSave(current.save);
      slots.push({ slot: n, text, hash: textHash(text), savedAt: savedAt || nowMs, summary: summaryOf(current.save) });
      continue;
    }
    if (!raw) continue;
    const hit = cache?.get(n);
    if (hit && hit.raw === raw) {
      slots.push({ ...hit.slot, savedAt });
      continue;
    }
    const save = loadSlotForCloud(storage, n);
    if (!save) continue;
    const text = serializeSave(save);
    const ls: LocalSlot = { slot: n, text, hash: textHash(text), savedAt, summary: summaryOf(save) };
    cache?.set(n, { raw, slot: ls });
    slots.push(ls);
  }
  const common: Record<string, string> = {};
  for (const k of ACCOUNT_COMMON_KEYS) {
    try {
      const v = storage.getItem(k);
      if (v !== null) common[k] = v;
    } catch {
      /* 못 읽으면 뺀다 */
    }
  }
  return { slots, common };
}

/** 이 기기의 계정 데이터를 지운다: 슬롯·슬롯 백업·플레이 시각·계정 공용 키(옛 형식 보관 키·설정은 남긴다). 쓰지 않게 된 압축 덩어리도 치운다 */
export function clearDeviceSaves(storage: StorageLike & { removeItem?(key: string): void }): void {
  const rm = (k: string) => {
    try {
      storage.removeItem?.(k);
    } catch {
      /* 막혔으면 그대로 */
    }
  };
  for (const n of slotNumbers()) {
    rm(slotKey(n));
    rm(slotBackupKey(n));
    rm(slotBackupMetaKey(n));
  }
  rm(SLOTS_META_KEY);
  for (const k of ACCOUNT_COMMON_KEYS) rm(k);
  collectSlotChunks(storage);
}

export type ApplyAccountResult = 'ok' | 'newer' | 'failed';

/** 튜토리얼 '한 번 마침' 기록에 그 계정 uid 를 붙인다 (C.631 — 로그아웃 뒤 남겨 둘 때 누구 것인지) */
export function tagTutorialRecord(text: string, uid: string): string {
  let at = 0;
  try {
    const v = JSON.parse(text) as { at?: unknown } | null;
    if (typeof v?.at === 'number') at = v.at;
  } catch {
    /* 깨졌으면 시각 0 */
  }
  return JSON.stringify({ at, uid });
}

/** 이 기기를 계정 u 것으로 바꿀 때 기기의 '한 번 마침' 기록을 지킬까 (GDD 13-1, C.631): 다른 정식 계정에서 바꾸면 아니다(그 계정 값으로).
 *  로그인 없이·게스트·같은 계정이면 지킨다 — 단 로그아웃한 다른 계정의 기록(uid 붙음)이면 아니다 */
export function keepTutorialFor(storage: StorageLike, u: { uid: string }): boolean {
  const owner = readOwner(storage);
  if (owner && !owner.anonymous && owner.uid !== u.uid) return false;
  try {
    const v = JSON.parse(storage.getItem(TUTORIAL_DONE_KEY) ?? 'null') as { uid?: unknown } | null;
    return !(v && typeof v.uid === 'string' && v.uid !== u.uid);
  } catch {
    return true;
  }
}

/**
 * 계정 세이브로 이 기기를 바꾼다 (GDD 16-4 ①③④): 슬롯·플레이 시각·공용 키를 계정 것으로. keepBackups = 같은 계정 맞추기 — 기기 슬롯을 그 슬롯 백업에 한 벌('cloud') 남기고 바꾼다.
 * 아니면(계정 바꾸기) 기기 데이터를 먼저 지운다. 옛 형식 원문은 기존 마이그레이션으로 올린다. 읽을 수 없는 슬롯 원문은 빈 칸으로
 */
export function applyAccountToDevice(storage: StorageLike & { removeItem?(key: string): void }, a: CloudAccount, o: { keepBackups?: boolean; nowMs?: number; keepTutorial?: boolean } = {}): ApplyAccountResult {
  if (accountTooNew(a)) return 'newer';
  // 튜토리얼 '한 번 마침' (GDD 13-1, C.631): 계정에 기록이 없다는 이유로 이미 켜진 기록을 지우지 않는다 — 다른 계정으로 바꿀 때(keepTutorial false)만 그 계정 값으로
  const keepTutorial = o.keepTutorial ?? o.keepBackups === true;
  let prevTutorial: string | null = null;
  try {
    prevTutorial = storage.getItem(TUTORIAL_DONE_KEY);
  } catch {
    prevTutorial = null;
  }
  const parsed = new Map<number, string>();
  /** 읽을 수 없는 서버 원문 — 같은 계정 맞추기면 이 기기의 그 슬롯을 비우지 않는다 */
  const unreadable = new Set<number>();
  for (const s of a.slots) {
    const r = parseImport(s.text);
    if (r.ok) parsed.set(s.slot, serializeSave(r.save));
    else if (r.reason === 'newer') return 'newer';
    else unreadable.add(s.slot);
  }
  // 쓰다가 막히면(저장 공간) 기기를 원래대로 돌린다 (C.933) — 반쪽 판이 남거나 그 판이 서버를 덮지 않게. 압축 덩어리는 다 쓴 뒤에만 치운다
  const keys = [...slotNumbers().flatMap((n) => [slotKey(n), slotBackupKey(n), slotBackupMetaKey(n)]), SLOTS_META_KEY, ...ACCOUNT_COMMON_KEYS];
  const before = new Map<string, string | null>();
  try {
    for (const k of keys) before.set(k, storage.getItem(k));
    if (o.keepBackups) {
      for (const n of slotNumbers()) {
        if (unreadable.has(n)) continue;
        const cur = storage.getItem(slotKey(n));
        if (cur !== null && cur !== parsed.get(n)) {
          storage.setItem(slotBackupKey(n), cur);
          writeBackupMeta(storage, n, 'cloud', o.nowMs ?? Date.now());
        }
        if (!parsed.has(n)) storage.removeItem?.(slotKey(n));
      }
      if (unreadable.size === 0) storage.removeItem?.(SLOTS_META_KEY);
      for (const k of ACCOUNT_COMMON_KEYS) storage.removeItem?.(k);
    } else for (const k of keys) storage.removeItem?.(k);
    for (const [n, text] of parsed) {
      storage.setItem(slotKey(n), text);
      touchSlot(storage, n, a.meta.slots.find((s) => s.slot === n)?.savedAt ?? a.meta.savedAt);
    }
    for (const [k, v] of Object.entries(a.meta.common)) if (ACCOUNT_COMMON_KEYS.includes(k)) storage.setItem(k, v);
    if (keepTutorial && prevTutorial !== null && storage.getItem(TUTORIAL_DONE_KEY) === null) storage.setItem(TUTORIAL_DONE_KEY, prevTutorial);
  } catch {
    try {
      for (const k of before.keys()) storage.removeItem?.(k);
    } catch {
      /* 아래에서 되는 만큼 돌린다 */
    }
    for (const [k, v] of before) {
      try {
        if (v !== null) storage.setItem(k, v);
      } catch {
        /* 원래 들어 있던 만큼이라 막히지 않는다 */
      }
    }
    return 'failed';
  }
  // 계정 슬롯 요약에 마친 슬롯이 있으면 켠다 · 받은 슬롯 원문도 훑는다(요약에 칸이 없던 옛 판)
  if (a.meta.slots.some((m) => m.summary.tutorialDone === true)) markTutorialDoneHere(storage, o.nowMs);
  tutorialDoneHere(storage, o.nowMs);
  collectSlotChunks(storage);
  return 'ok';
}

/** 기기 판을 서버 판 옆 슬롯 백업으로 (같은 계정 맞추기에서 기기 쪽이 이겼을 때 — 진 서버 판을 한 벌 남긴다). 공간이 없어 하나라도 못 남기면 false — 부르는 쪽은 서버를 덮지 않는다 (C.933) */
export function stashAccountCopy(storage: StorageLike, a: CloudAccount, nowMs: number = Date.now(), local: Record<string, string> = {}): boolean {
  try {
    for (const s of a.slots) {
      if (!s.text || local[String(s.slot)] === a.meta.slots.find((m) => m.slot === s.slot)?.hash) continue; // 기기 것과 같은 판으로 쓸모 있는 백업을 덮지 않는다 (S11)
      storage.setItem(slotBackupKey(s.slot), s.text);
      writeBackupMeta(storage, s.slot, 'cloud', nowMs);
    }
    return true;
  } catch {
    return false;
  }
}

/** 같은 계정 맞추기 판정 (순수 함수 — 테스트) */
export type SameAccountPlan = 'none' | 'upload' | 'download' | 'upload-keep-cloud' | 'download-keep-device';
export function decideSameAccount(server: CloudAccount | null, local: { hashes: Record<string, string>; latestAt: number }, synced: SyncRecord | null, device: string, nowMs = Infinity): SameAccountPlan {
  const localHas = Object.keys(local.hashes).length > 0;
  if (!server) return localHas ? 'upload' : 'none';
  const touched = !synced || !sameHashes(local.hashes, synced.hashes, synced.legacyLocalAt, local.latestAt);
  const unchanged = !!synced && synced.savedAt === server.meta.savedAt;
  if (unchanged) return touched ? 'upload' : 'none';
  // 이 기기가 아는 판 위에 이 기기가 올린 판 = 응답만 잃은 내 판. 다른 기기 진행이 아니다 (S11, C.936)
  if (synced && localHas && server.meta.device === device && server.meta.base === synced.savedAt) return 'upload';
  const serverHashes = Object.fromEntries(server.meta.slots.map((s) => [String(s.slot), s.hash]));
  if (sameHashes(local.hashes, serverHashes)) return 'none';
  if (!touched || !localHas) return 'download';
  // 앞선 시계로 올린 판의 시각은 지금까지만 쳐 준다 (S8)
  return local.latestAt > Math.min(server.meta.savedAt, nowMs) ? 'upload-keep-cloud' : 'download-keep-device';
}

function sameHashes(a: Record<string, string>, b: Record<string, string> | null, legacyLocalAt?: number | null, latestAt?: number): boolean {
  if (!b) return legacyLocalAt != null && latestAt != null ? latestAt <= legacyLocalAt : false; // 옛 맞춤 기록(해시 없음): 그 뒤 플레이했나로
  const ka = Object.keys(a).sort();
  const kb = Object.keys(b).sort();
  return ka.length === kb.length && ka.every((k, i) => k === kb[i] && a[k] === b[k]);
}

/** 마지막으로 맞춘 서버 판 */
export interface SyncRecord {
  uid: string;
  savedAt: number;
  /** 그때 슬롯 원문 해시 (슬롯 번호 → 해시). 옛 기록(C.323)은 null */
  hashes: Record<string, string> | null;
  /** 옛 기록의 '맞춘 때 기기 플레이 시각' (해시가 없을 때만 쓴다) */
  legacyLocalAt: number | null;
}

/** 이 기기 세이브의 주인 */
export interface DeviceOwner {
  uid: string;
  anonymous: boolean;
}

function readJson<T>(storage: StorageLike, key: string): T | null {
  try {
    return JSON.parse(storage.getItem(key) ?? 'null') as T | null;
  } catch {
    return null;
  }
}
function writeJson(storage: StorageLike, key: string, value: unknown): void {
  try {
    if (value === null) storage.removeItem?.(key);
    else storage.setItem(key, JSON.stringify(value));
  } catch {
    /* 저장소가 막혀 있으면 기억만 못 한다 */
  }
}

/** 기억해 둔 로그인 (uid 가 있어야 한다) */
export function readCloudPref(storage: StorageLike): CloudUser | null {
  const p = readJson<Partial<CloudUser>>(storage, CLOUD_PREF_KEY);
  return p && typeof p.uid === 'string'
    ? { uid: p.uid, name: typeof p.name === 'string' ? p.name : null, email: typeof p.email === 'string' ? p.email : null, anonymous: p.anonymous === true,
      ...(p.provider === 'google' || p.provider === 'email' || p.provider === 'guest' ? { provider: p.provider } : {}) }
    : null;
}

/** 처음 로그인 창을 띄울까 (GDD 199장 2): 로그인 기억이 없고, 아직 고른 적이 없고, 온라인일 때. 오프라인이면 기기 저장으로 바로 들어간다(기억하지 않아 다음에 다시 묻는다) */
export function needsLoginGate(storage: StorageLike, online: boolean): boolean {
  if (!online || readCloudPref(storage)) return false;
  try {
    return storage.getItem(CLOUD_GATE_KEY) === null;
  } catch {
    return false;
  }
}

/** '로그인 없이 시작한다' 알림을 처음 한 번만 (GDD 222장 2): 처음이면 true 를 돌려주고 기억한다 */
export const CLOUD_GATE_NOTE_KEY = 'bha-cloud-gate-noted';
export function firstGateNote(storage: StorageLike): boolean {
  try {
    if (storage.getItem(CLOUD_GATE_NOTE_KEY) !== null) return false;
    storage.setItem(CLOUD_GATE_NOTE_KEY, '1');
    return true;
  } catch {
    return false;
  }
}

export function markLoginGateDone(storage: StorageLike, nowMs: number = Date.now()): void {
  writeJson(storage, CLOUD_GATE_KEY, { at: nowMs });
}

/** Firestore 에서 읽은 값 → 활성 기기. 모양이 틀리면 null */
export function sanitizeActive(raw: unknown): ActiveDevice | null {
  if (!isRec(raw) || typeof raw.device !== 'string' || !raw.device || !num(raw.at)) return null;
  return { device: raw.device, at: raw.at, name: typeof raw.name === 'string' ? raw.name : '', build: typeof raw.build === 'string' ? raw.build : '' };
}

/** 기기 이름 한 줄 (표시용, 다른 기기의 막기 창): "Android Chrome" · "Windows Chrome" · "iPhone Safari" · 홈 화면 앱이면 "· 앱" */
export function deviceLabel(ua: string, standalone = false): string {
  const os = /iPhone|iPod/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /CrOS/.test(ua) ? 'Chromebook' : /Linux/.test(ua) ? 'Linux' : '기기';
  const browser = /SamsungBrowser/.test(ua) ? '삼성 인터넷' : /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\/|CriOS\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '브라우저';
  return `${os} ${browser}${standalone ? ' · 앱' : ''}`;
}

export function deviceIdOf(storage: StorageLike, rand: () => number = Math.random): string {
  try {
    const cur = storage.getItem(CLOUD_DEVICE_KEY);
    if (cur) return cur;
  } catch {
    /* 아래에서 새로 만든다 */
  }
  const id = `${Date.now().toString(36)}-${Math.floor(rand() * 2 ** 40).toString(36)}`;
  try {
    storage.setItem(CLOUD_DEVICE_KEY, id);
  } catch {
    /* 못 적으면 이 실행 동안만 쓴다 */
  }
  return id;
}

const AUTH_CANCEL_CODES = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled']);

export type EmailAction = 'login' | 'signup' | 'reset';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Firebase 인증 오류 코드 → 화면 문구 (text-style '~다') */
export const AUTH_ERROR_TEXT: Readonly<Record<string, string>> = {
  'auth/invalid-email': '이메일 주소가 올바르지 않습니다.',
  'auth/user-not-found': '이메일이나 비밀번호가 맞지 않습니다.',
  'auth/wrong-password': '이메일이나 비밀번호가 맞지 않습니다.',
  'auth/invalid-credential': '이메일이나 비밀번호가 맞지 않습니다.',
  'auth/invalid-login-credentials': '이메일이나 비밀번호가 맞지 않습니다.',
  'auth/email-already-in-use': '이미 가입된 이메일입니다. [로그인]을 누르세요.',
  'auth/weak-password': '비밀번호는 6자 이상이어야 합니다.',
  'auth/too-many-requests': '시도가 너무 많습니다. 잠시 뒤 다시 하세요.',
  'auth/network-request-failed': '연결을 확인하세요.',
  'auth/user-disabled': '쓸 수 없는 계정입니다.',
  'auth/operation-not-allowed': '이 로그인 방법이 꺼져 있습니다.',
  'auth/admin-restricted-operation': '게스트 로그인이 아직 꺼져 있습니다.', // GDD 222장 2 — 창에서는 '로그인 없이 하기로 계속' 과 함께
  'auth/missing-password': '비밀번호를 적으세요.',
  // 팝업 (GDD 199장 1): 누른 뒤 SDK 를 받느라 늦게 열리면 브라우저가 막는다 — 이제 SDK 가 받아져 있어 한 번 더 누르면 바로 열린다
  'auth/popup-blocked': '팝업이 막혔습니다. 한 번 더 누르세요.',
  'auth/popup-closed-by-user': '로그인을 그만뒀습니다.',
  'auth/cancelled-popup-request': '로그인을 그만뒀습니다.',
  'auth/user-cancelled': '로그인을 그만뒀습니다.',
  'auth/unauthorized-domain': '이 주소에서는 로그인할 수 없습니다.',
  // 계정 연동 (GDD 16-4)
  'auth/provider-already-linked': '이미 연동한 로그인 방법입니다.',
  'auth/credential-already-in-use': '이미 쓰는 계정입니다.',
  'auth/requires-recent-login': '다시 로그인한 뒤 연동하세요.',
};
export const AUTH_ERROR_DEFAULT = '로그인하지 못했습니다. 잠시 뒤 다시 하세요.';
/** 연동 거절 (GDD 199장 3): 그 계정에 세이브가 이미 있다 */
/** 연동하려는 계정에 진행이 있다 (③ 확인 창 제목 위 문구) */
export const LINK_TAKEN_TEXT = '이 계정에는 이미 저장된 진행이 있습니다.';

export function authErrorText(err: unknown): string {
  const code = (err as { code?: unknown } | null)?.code;
  return (typeof code === 'string' && AUTH_ERROR_TEXT[code]) || AUTH_ERROR_DEFAULT;
}

/** 계정 연동 결과 (CloudSync.linkAccount) */
export type LinkOutcome =
  /** moved = 그 계정이 이미 있었지만 세이브가 없어 그 계정으로 바꿔 로그인했다(기기 세이브가 그 계정 것이 된다) */
  | { ok: true; moved: boolean }
  /** 실패 문구. confirm 이 있으면 '그 계정에 진행이 있다' — 화면이 ③ 확인 창을 띄우고 [계속]이면 confirm() (기기 진행을 버리고 그 계정으로) */
  | { ok: false; text: string; confirm?: () => Promise<void> };

/** ③ 확인 창에 넘기는 것 (GDD 16-4 v6.336): guest = 지워질 진행이 게스트 것인가(문구) */
export interface DiscardAsk {
  guest: boolean;
  /** 이 기기에 다른 정식 계정의 '아직 올리지 못한' 진행이 있다 (C.933 — 다 올렸으면 묻지 않는다) */
  other?: true;
}

export interface CloudHost {
  storage: StorageLike & { removeItem?(key: string): void };
  loadBackend(): Promise<CloudBackend>;
  /** 진짜 시각 − 이 기기 시각(ms), 모르면 null (netClock.ts). 시계가 틀린 기기가 '더 최근'으로 이기지 않게 (S8, C.936) */
  clockSkew?(): Promise<number | null>;
  build: string;
  /** 지금 플레이 중인 슬롯(0 = 처음 화면)과 그 세이브(올릴 때 최신 값을 읽는다) */
  current(): { slot: number; save: SaveData | null };
  /** ③ '이 기기의 진행은 저장되지 않고 사라진다. 계속할까?' — true = 계속 */
  confirmDiscard(o: DiscardAsk): Promise<boolean>;
  /** 이 기기 세이브가 통째로 바뀌었다(계정 데이터로 교체·로그아웃으로 지움·같은 계정 판 받기) — 열어 둔 슬롯이 있으면 닫고 처음 화면을 다시 그린다 */
  onReplaced(): void;
  notify(title: string, meta?: string): void;
  deviceName: string;
  onBlocked(by: ActiveDevice): void;
  onUnblocked(): void;
  /** 계정 판 맞추기 로딩의 단계가 바뀌었다 (없으면 로딩 없이 뒤에서 맞춘다 — 시험용) */
  onAccountLoad?(phase: AccountLoadPhase): void;
  online(): boolean;
  now?(): number;
}

/** 로그아웃 결과 문구 (CloudSync.signOut): null = 됨 */
export const SIGN_OUT_UNSENT_TEXT = '마지막 진행을 올리지 못했습니다. 연결을 확인한 뒤 다시 로그아웃하세요.';
export const SWITCH_UNSENT_TEXT = '지금 계정의 마지막 진행을 올리지 못했습니다. 연결을 확인한 뒤 다시 하세요.';
/** 로그아웃·계정 바꾸기가 막힌 까닭과 할 일 (C.933) — 연결 문제(위 두 문구) 말고 */
export type LeaveBlock = 'unsent' | 'too-big' | 'unreadable' | 'newer' | 'no-space';
export const LEAVE_BLOCK_TEXT: Readonly<Record<Exclude<LeaveBlock, 'unsent'>, string>> = {
  'too-big': '세이브가 너무 커서 계정에 올리지 못했습니다. 설정의 [세이브 백업]에서 내보내 주세요.',
  unreadable: '열 수 없는 슬롯이 있어 계정에 올리지 못했습니다. 그 슬롯의 세이브를 내보낸 뒤 지워 주세요.',
  newer: '계정에 더 새 버전의 세이브가 있어 올리지 못했습니다. 앱을 새로 고친 뒤 다시 하세요.',
  'no-space': '저장 공간이 부족해 백업을 남기지 못했습니다. 세이브를 내보내고 쓰지 않는 슬롯을 지워 주세요.',
};
export const SWITCH_OFFLINE_TEXT = '연결된 뒤 계정을 바꾸세요.';

/** 로그인·올리기·내려받기·계정 바꾸기의 상태 기계. 화면(app.ts)은 persist 때 schedule(), 연결되면 onOnline(), 설정 화면은 state()·signIn()·signOut()·switchAccount()·onChange() 만 쓴다 */
export class CloudSync {
  readonly device: string;
  private backend: CloudBackend | null = null;
  private loading: Promise<CloudBackend> | null = null;
  private user: CloudUser | null = null;
  private authKnown = false;
  private signingIn = false;
  private dirty = false;
  private firstDirtyAt = 0;
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private retries = 0;
  private inflight: Promise<void> | null = null;
  private failed: 'offline' | 'error' | null = null;
  private blocked = false;
  private tooBig = false;
  /** '너무 커 올리지 못했다' 를 이미 알렸다 — 저장마다 되풀이하지 않는다. 다 올라가면 지운다 */
  private toldTooBig = false;
  /** 이 기기 진행을 이 계정(uid) 것으로 옮기는 중 (②) — 올리기가 끝나야 주인을 바꾼다. 그 전에 꺼지면 다음에 다시 판정한다 (C.933) */
  private adopting: string | null = null;
  /** 마지막으로 읽거나 올린 서버 목록 — 이번에 올리지 못하는 슬롯의 서버 줄을 그대로 둔다 */
  private serverSlots: CloudSlotMeta[] = [];
  /** 마지막으로 다 올렸을 때 기기 슬롯의 저장소 원문 — 그 뒤 바뀌지 않았으면 계정에 있는 판이다 */
  private uploadedRaw: { uid: string; raw: Map<number, string | null> } | null = null;
  /** 이 탭이 아는 기기 세이브 교체 표시 (CLOUD_SWAP_KEY) */
  private swap: string | null;
  /** 확인 창 번호 — 기다리는 사이 로그인이 바뀌면 옛 창의 답을 버린다 */
  private askSeq = 0;
  /** 이 계정의 서버 판을 읽어 맞췄는가 — 아니면 올리지 않는다 */
  private serverKnown = false;
  /** ③ 확인 창을 기다리는 중 — 올리지도 받지도 않는다 */
  private deciding = false;
  /** ③ 을 이미 물었다(게스트 연동 → 그 계정으로) — 다음 로그인에서 다시 묻지 않는다 */
  private discardConfirmed = false;
  private unwatchAuth: (() => void) | null = null;
  private unwatchActive: (() => void) | null = null;
  private readonly listeners = new Set<() => void>();
  private readonly cache = new Map<number, { raw: string; slot: LocalSlot }>();
  private blockedBy: ActiveDevice | null = null;
  private claiming = false;
  private claimed = false;
  private lastClaimAt = 0;
  private lastError: CloudError | null = null;
  /** 화면에 이미 알린 실패('단계:코드') — 같은 실패는 재시도마다 다시 알리지 않는다. 성공하면 지운다 */
  private toldError: string | null = null;
  /** 이 기기가 아는 서버 판(목록 문서 savedAt, 문서 없음 = null, 아직 모름 = undefined) — 쓸 때 이 판 위에만 쓴다 */
  private serverAt: number | null | undefined = undefined;
  /** 서버 판이 달라 다시 맞춘 횟수(연속) */
  private staleStreak = 0;
  /** 서버 슬롯 문서가 가리키는 조각들 (C.936). broken = 다 읽지 못한 것 — 치우지 않는다 */
  private serverParts = new Map<number, { p: PartPointer; broken: boolean }>();
  /** 이미 다 올린 조각 (목록 쓰기만 실패했을 때 다시 올리지 않게) */
  private readonly sentParts = new Map<number, { uid: string; hash: string; p: PartPointer }>();
  /** 서버 규칙이 아직 조각 문서를 허용하지 않는다 — 다시 켜거나 [다시 올리기] 때까지 옛 방식으로 */
  private partsDenied = false;
  private skew = 0;
  private retrying = false;
  /** 켤 때 기다림 (ready): 첫 확인이 끝나면 부른다 */
  private bootWaiters: (() => void)[] = [];
  /** 켤 때 시작한 첫 맞추기를 아직 끝내지 않았다 */
  private bootSyncPending = false;
  /** 켤 때 로그인 기억(또는 리다이렉트 결과)이 있어 확인을 시작했다 */
  private bootStarted = false;
  /** 로딩 화면 기다림이 시간 초과로 끝났다 — 그 뒤 도착한 첫 맞추기는 플레이 중 슬롯을 덮지 않는다 (C.865) */
  private bootLate = false;
  /** 켠 뒤 로그인·기기 되찾기 로딩 (C.984). by = 되찾기 전에 이 계정을 쓰던 기기([돌아가기] = 다시 막기 창), null = 로그인 */
  private load: { by: ActiveDevice | null; phase: 'loading' | 'ask' | 'failed'; timedOut: boolean; timer: ReturnType<typeof setTimeout> | null } | null = null;

  constructor(private readonly host: CloudHost) {
    this.device = deviceIdOf(host.storage);
    this.swap = this.readSwap();
  }

  private readSwap(): string | null {
    try {
      return this.host.storage.getItem(CLOUD_SWAP_KEY);
    } catch {
      return null;
    }
  }

  /** 이 기기 세이브를 바꾸기 직전: 다른 탭이 옛 슬롯을 덮어쓰지 않게 알린다 */
  private markSwap(): void {
    this.swap = `${this.now().toString(36)}-${Math.floor(Math.random() * 2 ** 32).toString(36)}`;
    try {
      this.host.storage.setItem(CLOUD_SWAP_KEY, this.swap);
    } catch {
      /* 못 적으면 다른 탭이 모른다 — 다른 탭은 로그인 알림으로도 안다 */
    }
  }

  /**
   * 다른 탭이 이 기기 세이브를 통째로 바꿨는가(로그아웃·계정 바꾸기·계정 판 받기). 그랬으면 이 탭이 열어 둔 진행은 옛 것이라 저장하거나 올리면 안 된다 —
   * 백업에 한 벌 남기고 닫는다(onReplaced). app.ts persist 가 저장하기 전에, 여기서는 기기 판을 모으기 전에 부른다 (C.933)
   */
  replacedElsewhere(): boolean {
    const cur = this.readSwap();
    if (cur === null || cur === this.swap) return false;
    this.cache.clear();
    this.uploadedRaw = null;
    const open = this.host.current();
    if (open.slot === 0 || !open.save) {
      this.swap = cur;
      return false;
    }
    if (!stashRescue(this.host.storage, { reason: 'tab', synced: false, nowMs: this.now(), only: { slot: open.slot, text: serializeSave(open.save) } })) {
      if (this.toldError !== CLOUD_NO_SPACE_CODE) this.notify('저장 공간이 부족해 저장하지 못했습니다. 세이브를 내보내 주세요', LEAVE_BLOCK_TEXT['no-space']);
      this.toldError = CLOUD_NO_SPACE_CODE;
      return true; // 닫지 않는다(진행이 메모리에만 있다) — 저장도 하지 않는다
    }
    this.swap = cur;
    this.serverKnown = false;
    this.notify('다른 창에서 바뀌어 이 창의 진행은 세이브 백업에 남겼습니다');
    this.host.onReplaced();
    const u = this.user;
    if (u && readOwner(this.host.storage)?.uid === u.uid) void Promise.resolve().then(() => this.syncWithServer()); // 같은 계정이면 서버 판을 다시 읽어 맞춘다
    return true;
  }

  private now(): number {
    return this.host.now ? this.host.now() : Date.now();
  }

  /**
   * 켤 때: 로그인 기억이 있으면 SDK 를 불러 로그인을 확인한다. 아니면 아무것도 받지 않는다.
   * 옛 빌드(C.615 이전) 기기: 로그인 기억은 있는데 주인 기록이 없고 그 계정과 맞춘 기록이 있으면 — 기기 세이브는 그 계정과 맞춰 오던 사본이었다, 주인 = 그 계정.
   * 맞춘 기록이 없으면 ③ 확인 창을 띄운 채 꺼진 것일 수 있다 — 주인으로 치지 않고 다시 판정한다 (C.933)
   */
  start(o: { blocked?: ActiveDevice | null } = {}): void {
    let redirect = false;
    try {
      redirect = this.host.storage.getItem(CLOUD_REDIRECT_KEY) !== null;
    } catch {
      redirect = false;
    }
    if (o.blocked) this.blockedBy = o.blocked;
    const pref = readCloudPref(this.host.storage);
    if (pref) {
      this.user = pref;
      if (!readOwner(this.host.storage) && this.readSynced()?.uid === pref.uid) writeOwner(this.host.storage, { uid: pref.uid, anonymous: pref.anonymous });
    }
    if (pref || redirect) {
      this.bootStarted = true;
      this.bootSyncPending = true;
      void this.loadOrRetry();
    }
  }

  /**
   * 켤 때 로딩 화면 (GDD 16-4 v6.579, C.865): start() 뒤 로그인 확인·계정 판 맞추기가 끝날 때까지(최대 timeoutMs) 기다린다.
   * 로그인 기억이 없으면 바로 'none'(SDK 를 받지 않는다). 시간 초과면 그 뒤 늦게 끝난 첫 맞추기가 열어 둔 슬롯을 덮지 않는다
   */
  ready(timeoutMs: number = CLOUD_BOOT_WAIT_MS): Promise<CloudBootResult> {
    if (!this.bootStarted) return Promise.resolve('none');
    if (this.bootSettled()) return Promise.resolve(this.bootResult());
    return new Promise((resolve) => {
      let done = false;
      const timer = setTimeout(() => {
        if (done) return;
        done = true;
        this.bootLate = true;
        resolve('timeout');
      }, timeoutMs);
      this.bootWaiters.push(() => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(this.bootResult());
      });
    });
  }

  /** 켤 때 로딩 화면을 띄울 일이 있나 — 로그인 기억이 있고 확인이 아직 안 끝났다 */
  booting(): boolean {
    return this.bootStarted && !this.bootSettled();
  }

  /** 켤 때 확인이 끝났나: 로그인이 풀렸다·막혔다·서버 판을 맞췄다·불러오기/읽기 실패 */
  private bootSettled(): boolean {
    return !this.user || this.deciding /* 골라야 하는 창은 처음 화면 위에 뜬다 — 로딩을 붙잡지 않는다 (C.933) */ || this.blockedBy !== null || this.blocked || this.serverKnown || this.failed !== null;
  }

  private bootResult(): CloudBootResult {
    return this.failed ? 'offline' : 'ready';
  }

  private checkBoot(): void {
    if (!this.bootWaiters.length || !this.bootSettled()) return;
    const ws = this.bootWaiters;
    this.bootWaiters = [];
    for (const w of ws) w();
  }

  // ── 켠 뒤 로그인·기기 되찾기 로딩 (GDD 16-4, C.984) ──

  /** 되찾다가 [돌아가기]로 막기 창에 돌아왔다 — 늦게 온 '내가 차지했다' 알림으로 맞추지도 않은 채 풀리지 않게 */
  private heldBack = false;

  /** 계정 판을 맞추는 동안 게임을 만질 수 없게 로딩을 시작한다. 켤 때 로딩이 아직 기다리는 중이면 그 화면이 이미 막고 있다 */
  private beginLoad(by: ActiveDevice | null): void {
    if (!this.host.onAccountLoad || this.bootWaiters.length > 0) return;
    if (this.load?.timer) clearTimeout(this.load.timer);
    this.failed = null; // 예전 실패로 바로 '못 받았다' 가 되지 않게 — 곧 새로 맞춘다
    this.load = { by, phase: 'loading', timedOut: false, timer: null };
    this.armLoadTimer();
    this.host.onAccountLoad('loading');
  }

  private armLoadTimer(): void {
    const l = this.load;
    if (!l) return;
    if (l.timer) clearTimeout(l.timer);
    l.timer = setTimeout(() => {
      l.timer = null;
      if (this.load !== l) return;
      l.timedOut = true;
      this.stepLoad();
    }, CLOUD_BOOT_WAIT_MS);
  }

  /** 지금 상태로 로딩 단계를 다시 정한다 (emit 마다) */
  private stepLoad(): void {
    const l = this.load;
    if (!l) return;
    if (!this.user) return this.endLoad('cancelled');
    if (this.blockedBy) return this.endLoad('blocked');
    // ② 로 옮기는 중이면 올리기가 끝날 때까지(못 올려도 기기 진행이 원본이라 시작해도 된다 — 뒤에서 다시 올린다)
    if (this.blocked || (this.serverKnown && (this.adopting === null || this.tooBig || this.failed !== null || l.timedOut))) return this.endLoad('ready');
    const phase = this.deciding ? 'ask' : this.failed !== null || l.timedOut ? 'failed' : 'loading';
    if (phase === l.phase) return;
    l.phase = phase;
    if (phase === 'loading') this.armLoadTimer();
    else if (l.timer) {
      clearTimeout(l.timer);
      l.timer = null;
    }
    if (phase === 'ask') l.timedOut = false;
    this.host.onAccountLoad?.(phase);
  }

  private endLoad(how: 'ready' | 'cancelled' | 'blocked'): void {
    if (this.load?.timer) clearTimeout(this.load.timer);
    this.load = null;
    this.host.onAccountLoad?.(how);
  }

  /** 지금 로딩 단계 (없으면 null) */
  accountLoad(): 'loading' | 'ask' | 'failed' | null {
    return this.load?.phase ?? null;
  }

  /** 로딩 화면 [다시 시도]: 처음부터 다시 받는다. 아직 어느 쪽 세이브도 건드리지 않았다 */
  async retryLoad(): Promise<void> {
    const l = this.load;
    const u = this.user;
    if (!l || !u || l.phase !== 'failed') return;
    l.timedOut = false;
    this.failed = null;
    this.clearRetry();
    this.stepLoad();
    if (!this.backend) return this.loadOrRetry();
    if (!this.claimed) await this.claim();
    if (this.load === l && this.user?.uid === u.uid) await this.syncWithServer();
  }

  /** 로딩 화면 [돌아가기]: 로그인 전으로 — 로그인만 풀고 기기·계정 어느 쪽도 건드리지 않는다. 기기 되찾기였으면 다시 막기 창으로 */
  async cancelLoad(): Promise<void> {
    const l = this.load;
    if (!l || l.phase !== 'failed') return;
    if (l.by) {
      this.heldBack = true;
      return this.setBlocked(l.by);
    }
    this.onAuth(null); // 먼저 풀어 늦게 온 계정 판이 기기를 바꾸지 못하게 한다
    this.notify('로그인을 취소했습니다', '이 기기의 진행은 그대로입니다.');
    try {
      await this.backend?.signOut();
    } catch {
      /* 그래도 이 기기에서는 로그아웃 */
    }
  }

  /** 첫 맞추기를 마쳤다(받기·올리기·그대로 어느 쪽이든) — 늦은 도착 보호를 끈다 */
  private endBootSync(): void {
    this.bootSyncPending = false;
    this.bootLate = false;
  }

  /** 시간 초과 뒤 늦게 끝난 첫 맞추기인데 슬롯을 열어 플레이 중이다 = 덮으면 안 된다 */
  private lateWhilePlaying(): boolean {
    return this.bootLate && this.bootSyncPending && this.host.current().slot !== 0;
  }

  warm(): void {
    if (this.backend || this.loading || !this.host.online()) return;
    this.ensureBackend().catch(() => { /* 누를 때 다시 받는다 */ });
  }

  private loadOrRetry(): void {
    void this.ensureBackend().then(() => {
      this.failed = null;
      if (this.lastError?.stage === 'sdk') this.lastError = null;
      this.emit();
    }, (e: unknown) => {
      this.recordError('sdk', e);
      this.failed = this.host.online() ? 'error' : 'offline';
      this.emit();
      this.armRetry(() => this.loadOrRetry());
    });
  }

  state(): CloudState {
    const synced = this.readSynced();
    const savedAt = synced && this.user && synced.uid === this.user.uid ? synced.savedAt : null;
    const lastError = this.user || this.lastError?.stage === 'auth' ? this.lastError : null;
    return { status: this.status(), user: this.user, savedAt, blockedBy: this.user ? this.blockedBy : null, lastError, retrying: this.retrying };
  }

  private recordError(stage: CloudError['stage'], e: unknown): void {
    const code = cloudErrorCode(e);
    this.lastError = { code, stage };
    const raw = typeof e === 'object' && e !== null && typeof (e as { message?: unknown }).message === 'string' ? (e as { message: string }).message : String(e);
    console.warn(`[클라우드] ${stage} 실패: ${code} — ${scrubCloudMessage(raw, this.user?.uid ?? null)}`);
    // 화면에도 이유를 알린다 (C.904 — 실기기에서 설정을 열지 않아도 원인을 알게). 오프라인은 정상 상황이라 알리지 않는다(상태 줄 '오프라인')
    const key = `${stage}:${code}`;
    if (this.host.online() && this.toldError !== key) {
      this.toldError = key;
      const t = cloudErrorToast(this.lastError);
      this.notify(t.title, t.meta);
    }
  }

  /** 로그인 실패 기록 (그만둠은 남기지 않는다) — 로그인 줄에 '로그인 단계' 로 보인다 */
  private recordAuthError(e: unknown): void {
    const code = cloudErrorCode(e);
    if (AUTH_CANCEL_CODES.has(code)) return;
    this.lastError = { code, stage: 'auth' };
    const raw = typeof e === 'object' && e !== null && typeof (e as { message?: unknown }).message === 'string' ? (e as { message: string }).message : String(e);
    console.warn(`[클라우드] auth 실패: ${code} — ${scrubCloudMessage(raw, this.user?.uid ?? null)}`);
    this.emit();
  }

  /** [다시 올리기]: 재시도 대기를 무시하고 지금 한 번 — 서버 판을 모르면 읽어 맞추고, 밀린 것이 있으면 올린다 */
  async retryNow(): Promise<void> {
    if (!this.user || this.retrying || this.blockedBy || this.inflight) return;
    this.retrying = true;
    if (this.partsDenied) {
      this.partsDenied = false; // 그 사이 새 규칙을 게시했을 수 있다
      this.dirty = true;
    }
    this.clearRetry();
    this.emit();
    try {
      if (!this.backend) {
        try {
          await this.ensureBackend();
          this.failed = null;
          if (this.lastError?.stage === 'sdk') this.lastError = null;
        } catch (e) {
          this.recordError('sdk', e);
          this.failed = this.host.online() ? 'error' : 'offline';
          this.armRetry(() => this.loadOrRetry());
        }
        return;
      }
      if (!this.serverKnown) await this.syncWithServer();
      else if (this.dirty) await this.flush();
      else await this.syncWithServer();
    } finally {
      this.retrying = false;
      this.emit();
    }
  }

  private status(): CloudStatus {
    if (this.signingIn || this.deciding) return 'loading';
    if (!this.user) return 'signed-out';
    if (this.blockedBy) return 'other-device';
    if (!this.backend) return this.failed ?? 'loading';
    if (!this.authKnown) return 'loading';
    if (this.blocked) return 'blocked';
    if (this.tooBig) return 'too-big';
    if (this.inflight) return 'saving';
    if (this.dirty) return this.host.online() ? (this.failed === 'error' ? 'error' : 'pending') : 'offline';
    if (this.failed) return this.failed;
    if (!this.serverKnown) return 'loading';
    return 'synced';
  }

  onChange(cb: () => void): () => void {
    this.listeners.add(cb);
    return () => void this.listeners.delete(cb);
  }

  private emit(): void {
    this.checkBoot();
    this.stepLoad();
    for (const cb of [...this.listeners]) cb();
  }

  private notify(title: string, meta?: string): void {
    this.host.notify(title, meta);
  }

  private ensureBackend(): Promise<CloudBackend> {
    if (this.backend) return Promise.resolve(this.backend);
    if (!this.loading) {
      this.emit();
      this.loading = this.host.loadBackend().then((b) => {
        this.backend = b;
        this.unwatchAuth?.();
        this.unwatchAuth = b.watchAuth((u) => this.onAuth(u));
        this.emit();
        return b;
      }, (e: unknown) => {
        this.loading = null;
        this.emit();
        throw e;
      });
    }
    return this.loading;
  }

  /** [Google 로그인]: 팝업만 (GDD 16-4). 돌려주는 값 = 실패 문구(없으면 null) */
  async signIn(o: { quiet?: boolean } = {}): Promise<string | null> {
    return this.runAuth(o, async (b) => b.signIn());
  }

  /** [게스트로 시작] = 익명 로그인 */
  async signInGuest(o: { quiet?: boolean } = {}): Promise<string | null> {
    return this.runAuth(o, async (b) => b.signInGuest());
  }

  private async runAuth(o: { quiet?: boolean }, fn: (b: CloudBackend) => Promise<void>): Promise<string | null> {
    if (this.signingIn || this.deciding) return '로그인을 확인하는 중입니다. 잠시 뒤 다시 하세요.';
    this.signingIn = true;
    this.emit();
    try {
      const b = await this.ensureBackend();
      await fn(b);
      return null;
    } catch (e) {
      const code = (e as { code?: unknown } | null)?.code;
      this.recordAuthError(e);
      const text = typeof code === 'string' && AUTH_ERROR_TEXT[code] ? AUTH_ERROR_TEXT[code] : this.host.online() ? AUTH_ERROR_DEFAULT : AUTH_ERROR_TEXT['auth/network-request-failed']!;
      if (!o.quiet) this.notify(typeof code === 'string' && AUTH_CANCEL_CODES.has(code) ? '로그인을 그만뒀습니다' : '로그인하지 못했습니다', text);
      return text;
    } finally {
      this.signingIn = false;
      this.emit();
    }
  }

  /**
   * 게스트에 계정 연동: 같은 uid 에 붙으면 게스트 세이브가 그대로 그 계정 것(②). 그 계정이 이미 있으면 — 진행이 없으면 그 계정으로 바꿔 로그인하고 기기 세이브가 그 계정 것(②),
   * 진행이 있으면 ③: 기기에 진행이 없으면 묻지 않고 그 계정으로, 있으면 confirm 을 돌려준다(화면이 확인 창 → [계속]이면 기기 진행을 버리고 그 계정 데이터로)
   */
  async linkAccount(kind: LinkKind, email = '', password = ''): Promise<LinkOutcome> {
    if (!this.user?.anonymous) return { ok: false, text: '게스트 계정일 때만 연동합니다.' };
    const e = email.trim();
    if (kind === 'email') {
      if (!EMAIL_RE.test(e)) return { ok: false, text: AUTH_ERROR_TEXT['auth/invalid-email']! };
      if (password.length < 6) return { ok: false, text: AUTH_ERROR_TEXT['auth/weak-password']! };
    }
    if (this.signingIn || this.deciding) return { ok: false, text: '로그인을 확인하는 중입니다. 잠시 뒤 다시 하세요.' };
    this.signingIn = true;
    this.emit();
    try {
      const b = await this.ensureBackend();
      const r = await b.link(kind, e, password);
      if (r.kind === 'linked') {
        this.user = r.user;
        writeJson(this.host.storage, CLOUD_PREF_KEY, r.user);
        writeOwner(this.host.storage, { uid: r.user.uid, anonymous: false });
        this.notify('계정을 연동했습니다', r.user.name ?? r.user.email ?? undefined);
        return { ok: true, moved: false };
      }
      if (r.hasSave && deviceHasProgress(this.host.storage)) {
        return { ok: false, text: LINK_TAKEN_TEXT, confirm: async () => {
          this.discardConfirmed = true;
          try {
            await r.switchTo();
          } catch (err) {
            this.discardConfirmed = false;
            this.notify('로그인하지 못했습니다', authErrorText(err));
          }
        } };
      }
      // 기기에 진행이 없거나 그 계정이 비었다 — 물을 것이 없다. 그 사이 그 계정에 진행이 생겼으면 syncWithServer 가 묻는다 (C.933)
      await r.switchTo();
      if (!r.hasSave) this.notify('그 계정으로 옮겼습니다', '이 기기의 진행이 그 계정에 저장됩니다.');
      return { ok: true, moved: true };
    } catch (err) {
      this.discardConfirmed = false;
      this.recordAuthError(err);
      return { ok: false, text: authErrorText(err) };
    } finally {
      this.signingIn = false;
      this.emit();
    }
  }

  /** 이메일 로그인·가입·비밀번호 재설정. 돌려주는 값 = 실패 문구(없으면 null) */
  async emailAction(kind: EmailAction, email: string, password: string): Promise<string | null> {
    const e = email.trim();
    if (!EMAIL_RE.test(e)) return AUTH_ERROR_TEXT['auth/invalid-email']!;
    if (kind !== 'reset' && password.length < 6) return AUTH_ERROR_TEXT['auth/weak-password']!;
    if (this.signingIn || this.deciding) return '로그인을 확인하는 중입니다. 잠시 뒤 다시 하세요.';
    this.signingIn = true;
    this.emit();
    try {
      const b = await this.ensureBackend();
      if (kind === 'login') await b.signInEmail(e, password);
      else if (kind === 'signup') await b.signUpEmail(e, password);
      else await b.resetPassword(e);
      return null;
    } catch (err) {
      this.recordAuthError(err);
      return authErrorText(err);
    } finally {
      this.signingIn = false;
      this.emit();
    }
  }

  /**
   * [계정 바꾸기] (GDD 16-4 ④⑤): 지금 계정(정식)의 마지막 저장을 올린 뒤 다른 계정으로 로그인한다. 올리지 못하면 바꾸지 않는다(그 진행이 사라지지 않게).
   * 로그인이 되면 onAuth 가 ④(그 계정 데이터로)·⑤(빈 슬롯부터)를 한다. 같은 계정을 고르면 그대로
   */
  async switchAccount(kind: 'google' | 'email', email = '', password = ''): Promise<string | null> {
    if (!this.user || this.user.anonymous) return '로그인한 계정일 때만 바꿉니다.';
    if (!this.host.online()) return SWITCH_OFFLINE_TEXT;
    const block = await this.uploadBeforeLeave();
    if (block) return block === 'unsent' ? SWITCH_UNSENT_TEXT : LEAVE_BLOCK_TEXT[block];
    return kind === 'google' ? this.signIn({ quiet: true }) : this.emailAction('login', email, password);
  }

  /** 떠나기 전(계정 바꾸기·로그아웃) 마지막 저장을 올리고, 이 기기 슬롯이 전부 계정에 있는지 확인한다. null = 확인됨, 아니면 막힌 까닭 */
  private async uploadBeforeLeave(): Promise<LeaveBlock | null> {
    const u = this.user;
    if (!u) return null;
    if (this.blockedBy) return null; // 다른 기기가 이 계정을 쓰는 중 — 서버 판이 원본, 이 기기 것은 올리지 않는다(지우기 전 백업에는 남는다)
    if (this.replacedElsewhere()) return 'unsent';
    if (!this.serverKnown) await this.syncWithServer();
    if (this.blocked) return deviceHasProgress(this.host.storage) ? 'newer' : null;
    if (!this.serverKnown) return deviceHasProgress(this.host.storage) ? 'unsent' : null;
    this.dirty = true; // 저장 묶음 대기와 상관없이 지금 기기 판을 한 번 맞춰 본다(바뀐 슬롯만 올라간다)
    await this.flush();
    // 서버 판이 달라 거절됐다가 다시 맞춘 직후면 남은 것이 있다(연결 문제가 아니다) — 이어서 한 번 더
    for (let i = 0; i < CLOUD_STALE_MAX && this.dirty && !this.failed && this.serverKnown; i++) await this.flush();
    if (this.tooBig) return 'too-big';
    if (this.dirty) return 'unsent';
    return this.unsentReason(u.uid);
  }

  /** 이 기기 슬롯이 전부 그 계정 서버 판에 있는가: null = 있다. 올렸다는 기록과 저장소 원문을 견준다 (C.933) */
  private unsentReason(uid: string): 'unsent' | 'unreadable' | null {
    const st = this.host.storage;
    const synced = this.readSynced();
    const up = this.uploadedRaw?.uid === uid ? this.uploadedRaw.raw : null;
    let local: LocalSlot[] | null = null;
    for (const n of slotNumbers()) {
      let raw: string | null;
      try {
        raw = st.getItem(slotKey(n));
      } catch {
        return 'unsent';
      }
      if (raw === null || up?.get(n) === raw) continue;
      local ??= collectDevice(st, { slot: 0, save: null }, this.cache, this.now()).slots;
      const s = local.find((x) => x.slot === n);
      if (!s) return 'unreadable';
      if (synced?.uid === uid && synced.hashes?.[String(n)] === s.hash) continue;
      return 'unsent';
    }
    return null;
  }

  /**
   * 로그아웃 (GDD 16-4 v6.336, 관례): 마지막 저장을 올리고 → 이 기기 백업에 한 벌 남기고 → 이 기기의 그 계정 데이터를 지우고 → 처음 로그인 창으로(화면).
   * 올리지 못했거나 백업을 남기지 못하면 막는다(문구를 돌려준다, C.933). 게스트는 올려도 다시 들어올 수 없어 묻는 창이 먼저(화면) — 올리기 없이 지운다.
   * force = 올리지 못해도 로그아웃(막기 창에서 — 다른 기기가 쓰는 중이라 서버 판이 원본)
   */
  async signOut(o: { force?: boolean } = {}): Promise<string | null> {
    const u = this.user;
    if (u && !u.anonymous && !o.force && !this.blockedBy) {
      const block = await this.uploadBeforeLeave();
      if (block) return block === 'unsent' ? SIGN_OUT_UNSENT_TEXT : LEAVE_BLOCK_TEXT[block];
    }
    const st = this.host.storage;
    // 확인 창을 기다리는 중이거나 옮기기 전이면 기기 세이브의 주인은 이 계정이 아니다 — 지우지 않고 로그인만 푼다
    const mine = !!u && readOwner(st)?.uid === u.uid;
    const keep = (): boolean => stashRescue(st, { reason: 'signout', synced: !!u && !u.anonymous && this.unsentReason(u.uid) === null, nowMs: this.now() });
    if (mine && !keep()) return LEAVE_BLOCK_TEXT['no-space'];
    try {
      await this.backend?.signOut();
    } catch {
      /* 로그아웃 실패해도 이 기기 기억은 지운다 */
    }
    writeJson(st, CLOUD_GATE_KEY, null);
    this.onAuth(null);
    if (u && mine) {
      if (!keep()) return LEAVE_BLOCK_TEXT['no-space']; // 로그아웃하는 사이 저장된 진행까지 (바뀐 것이 없으면 새로 남기지 않는다)
      const tut = st.getItem(TUTORIAL_DONE_KEY);
      this.markSwap();
      clearDeviceSaves(st);
      // 튜토리얼 '한 번 마침'은 uid 를 붙여 남긴다 (C.631) — 같은 계정으로 다시 들어오면 그대로, 다른 계정이면 takeAccount 가 그 계정 값으로
      if (tut !== null) st.setItem(TUTORIAL_DONE_KEY, tagTutorialRecord(tut, u.uid));
      this.cache.clear();
      this.uploadedRaw = null;
      writeOwner(st, null);
      writeJson(st, CLOUD_SYNC_KEY, null);
    }
    if (u) this.host.onReplaced();
    return null;
  }

  private onAuth(u: CloudUser | null): void {
    this.authKnown = true;
    writeJson(this.host.storage, CLOUD_REDIRECT_KEY, null);
    const changed = (u?.uid ?? null) !== (this.user?.uid ?? null);
    const wasBlocked = this.blockedBy !== null;
    this.user = u;
    writeJson(this.host.storage, CLOUD_PREF_KEY, u);
    this.unwatchActive?.();
    this.unwatchActive = null;
    this.blocked = false;
    this.tooBig = false;
    this.toldTooBig = false;
    this.failed = null;
    this.lastError = null;
    this.claimed = false;
    this.claiming = false;
    this.serverKnown = false;
    this.toldError = null;
    this.staleStreak = 0;
    if (changed) {
      this.serverAt = undefined;
      this.serverSlots = [];
      this.serverParts.clear();
      this.adopting = null;
      this.askSeq++;
      this.deciding = false;
      this.blockedBy = null;
      this.dirty = false;
      this.clearTimers();
    }
    if (!u) {
      this.endBootSync();
      this.dirty = false;
      this.blockedBy = null;
      this.deciding = false;
      this.discardConfirmed = false;
      this.clearTimers();
      this.emit();
      this.replacedElsewhere(); // 다른 탭에서 로그아웃했으면 열어 둔 슬롯을 닫는다
      if (wasBlocked) this.host.onUnblocked();
      return;
    }
    if (changed) this.beginLoad(null);
    this.emit();
    void this.afterAuth(u);
  }

  /** 로그인 직후: 이 기기가 차지(막힌 채 켰으면 건너뜀) → 서버 판과 맞추기(계정 규칙) → 활성 기기 감시 */
  private async afterAuth(u: CloudUser): Promise<void> {
    if (!this.blockedBy) await this.claim();
    if (this.user?.uid !== u.uid) return;
    this.watchActiveStart();
    if (!this.blockedBy) await this.syncWithServer();
  }

  // ── 한 기기만 (GDD 16-4) ──

  async claim(): Promise<boolean> {
    const u = this.user;
    if (!u || this.claiming) return false;
    let b: CloudBackend;
    try {
      b = await this.ensureBackend();
    } catch (e) {
      this.recordError('sdk', e);
      return false;
    }
    if (this.user?.uid !== u.uid) return false;
    this.claiming = true;
    this.emit();
    try {
      await b.writeActive(u.uid, { device: this.device, at: this.now(), name: this.host.deviceName, build: this.host.build });
      if (this.user?.uid !== u.uid) return false;
      this.claimed = true;
      this.lastClaimAt = this.now();
      if (this.lastError?.stage === 'device') this.lastError = null;
      this.setBlocked(null, true);
      return true;
    } catch (e) {
      if (this.user?.uid === u.uid) this.recordError('device', e);
      return false;
    } finally {
      this.claiming = false;
      this.emit();
    }
  }

  /** [다시 이 기기에서 하기]: 차지한 뒤 서버 판과 맞춘다. 돌려주는 값 = 실패 문구(없으면 null) */
  async reclaim(): Promise<string | null> {
    if (!this.user) return '로그인이 풀렸습니다.';
    const ok = await this.claim();
    if (!ok) return this.host.online() ? '다시 차지하지 못했습니다. 잠시 뒤 다시 하세요.' : '연결을 확인하세요.';
    void this.syncWithServer();
    return null;
  }

  private watchActiveStart(): void {
    const b = this.backend;
    const u = this.user;
    if (!b || !u) return;
    this.unwatchActive?.();
    this.unwatchActive = b.watchActive(u.uid, (d) => {
      if (this.user?.uid !== u.uid || this.claiming) return;
      if (!d) {
        if (this.blockedBy) this.setBlocked(null);
        if (!this.claimed) void this.claim();
        return;
      }
      if (d.device === this.device) {
        this.claimed = true;
        if (this.blockedBy && !this.heldBack) this.setBlocked(null);
        return;
      }
      if (!this.blockedBy || this.blockedBy.device !== d.device || this.blockedBy.at !== d.at) this.setBlocked(d);
    });
  }

  /** follow = 풀린 뒤 곧바로 서버 판을 맞춘다(되찾기·다시 연결) — 그동안 로딩으로 조작을 막는다 (C.984) */
  private setBlocked(by: ActiveDevice | null, follow = false): void {
    const was = this.blockedBy;
    this.blockedBy = by;
    if (!by) this.heldBack = false;
    if (by) {
      if (this.flushTimer) clearTimeout(this.flushTimer);
      this.flushTimer = null;
      this.clearRetry();
      this.serverKnown = false; // 다른 기기가 올릴 수 있다 — 되찾으면 다시 읽는다
      this.emit();
      this.host.onBlocked(by);
      return;
    }
    if (was && follow) this.beginLoad(was);
    this.emit();
    if (was) this.host.onUnblocked();
  }

  onVisible(): void {
    if (!this.user || !this.backend || this.blockedBy || !this.host.online()) return;
    if (this.now() - this.lastClaimAt < CLOUD_RECLAIM_MIN_MS) return;
    void this.returnToDevice();
  }

  /**
   * 복귀 = 켜짐(다시 차지). 단 차지하기 전에 활성 기기를 읽어 본다 (C.904): 잠들어 있던 사이 다른 기기가 이 계정을 썼으면(감시 알림은 잠든 탭에 오지 않는다)
   * 서버에 그 기기의 진행이 있다 — 차지한 뒤 서버 판을 다시 읽어 맞추기 전에는 올리지 않는다. 옛 코드는 읽지 않고 차지만 해서 이 기기의 옛 진행이 서버 판을 덮었다(연동 안 됨의 원인)
   */
  private async returnToDevice(): Promise<void> {
    const b = this.backend;
    const u = this.user;
    if (!b || !u) return;
    this.lastClaimAt = this.now(); // 읽는 동안 겹쳐 부르지 않게
    let other = true; // 못 읽으면 썼을 수 있다고 본다
    let who: ActiveDevice | null = null;
    try {
      const d = await b.readActive(u.uid);
      other = !!d && d.device !== this.device;
      if (other) who = d;
    } catch {
      other = true;
    }
    if (this.user?.uid !== u.uid || this.blockedBy) return; // 그 사이 감시 알림으로 막혔으면 스스로 차지하지 않는다(핑퐁 방지)
    if (other) this.serverKnown = false;
    if (who) this.beginLoad(who); // 다른 기기가 쓴 것이 확인됐다 — 그 진행으로 갑자기 바뀌지 않게 로딩부터 (C.984)
    const ok = await this.claim();
    if (this.user?.uid !== u.uid || this.blockedBy) return;
    if (other && (ok || this.host.online() || this.load)) await this.syncWithServer();
  }

  private async judgeActiveOnline(): Promise<void> {
    const b = this.backend;
    const u = this.user;
    if (!b || !u) return;
    if (!this.claimed && !this.blockedBy) {
      await this.claim();
      return;
    }
    try {
      const d = await b.readActive(u.uid);
      if (this.user?.uid !== u.uid || this.claiming) return;
      if (!d || d.device === this.device) {
        if (this.blockedBy) this.setBlocked(null, true);
      } else if (!this.blockedBy || this.blockedBy.device !== d.device || this.blockedBy.at !== d.at) this.setBlocked(d);
    } catch (e) {
      this.recordError('device', e);
    }
  }

  // ── 계정 규칙 (GDD 16-4 v6.336 ①~⑤) ──

  /** 서버 판 읽기 + 조각으로 나눈 슬롯을 이어 붙인다 (C.936). 조각이 빠졌으면 그 사이 다른 기기가 새 판을 올린 것일 수 있어 한 번 더 읽고, 그래도 안 맞으면 가리키는 글 그대로 둔다(= 읽을 수 없는 슬롯) */
  private async readServer(b: CloudBackend, uid: string): Promise<{ read: CloudRead; parts: Map<number, { p: PartPointer; broken: boolean }> }> {
    for (let again = 0; ; again++) {
      const read = await b.readAccount(uid);
      const parts = new Map<number, { p: PartPointer; broken: boolean }>();
      if (read?.kind !== 'account') return { read, parts };
      const slots = await Promise.all(read.account.slots.map(async (s) => {
        const p = parsePointer(s.text);
        if (!p) return s;
        const got = b.readPart ? await Promise.all(partIds(p).map((id) => b.readPart!(uid, id))) : [];
        const text = joinParts(p, got, textHash);
        parts.set(s.slot, { p, broken: text === null });
        return text === null ? s : { ...s, text };
      }));
      if (again > 0 || ![...parts.values()].some((x) => x.broken)) return { read: { kind: 'account', account: { ...read.account, slots } }, parts };
    }
  }

  /** 진짜 시각으로 고친 지금 (시계가 거의 맞으면 그대로) */
  private trueNow(): number {
    return this.now() + this.skew;
  }

  /** 서버 판을 읽어 계정 규칙대로 맞춘다. 기기 세이브의 주인이 이 계정이 아니면 ②~⑤ 판정 — 로그인 직후든 다시 켰든 연결이 돌아왔든 같다 (C.933) */
  private async syncWithServer(): Promise<void> {
    const b = this.backend;
    const u = this.user;
    if (!b || !u || this.blockedBy || this.deciding) return;
    this.replacedElsewhere();
    let read: CloudRead;
    let parts: Map<number, { p: PartPointer; broken: boolean }>;
    try {
      const [got, skew] = await Promise.all([this.readServer(b, u.uid), this.host.clockSkew?.().catch(() => null) ?? null]);
      ({ read, parts } = got);
      if (skew !== null) this.skew = Math.abs(skew) < CLOCK_SKEW_MIN_MS ? 0 : skew;
    } catch (e) {
      if (this.user?.uid !== u.uid) return;
      this.discardConfirmed = false; // 바로 바꾸지 못했다 — 그 사이 더 플레이할 수 있어 다음에 다시 묻는다
      this.recordError('read', e);
      this.failed = this.host.online() ? 'error' : 'offline';
      this.emit();
      this.armRetry(() => void this.syncWithServer());
      await this.probeRulesAfterDenied(b, u.uid);
      return;
    }
    if (this.user?.uid !== u.uid || this.blockedBy || this.deciding) return;
    this.failed = null;
    if (this.lastError?.stage === 'read' || this.lastError?.stage === 'sdk') this.lastError = null;
    if (this.toldError?.startsWith('read:') || this.toldError?.startsWith('sdk:')) this.toldError = null;
    this.serverAt = read ? (read.kind === 'legacy' ? read.doc.savedAt : read.account.meta.savedAt) : null;
    const server = normalizeRead(read);
    this.serverSlots = server?.meta.slots ?? [];
    this.serverParts = parts;
    if (accountTooNew(server)) {
      this.blocked = true;
      this.notify('더 새 버전의 세이브입니다', '앱을 새로 고친 뒤 이어 하세요.');
      this.emit();
      return;
    }
    const legacy = read?.kind === 'legacy' || (read?.kind === 'account' && read.account.meta.slots.some((s) => s.format < saveFormatGate.min));
    const st = this.host.storage;
    const owner = readOwner(st);
    const confirmed = this.discardConfirmed;
    this.discardConfirmed = false;
    if (owner?.uid === u.uid) {
      if (owner.anonymous !== u.anonymous) writeOwner(st, { uid: u.uid, anonymous: u.anonymous });
      this.reconcileSame(u, server, legacy);
      return;
    }
    // 주인이 다르다 = 계정이 바뀌었다
    if (deviceHasProgress(st) && unreadableSlots(server).length > 0) {
      // 계정 원문이 다 읽히지 않는다(조각이 빠짐·손상) — 반쪽 판으로 이 기기 진행을 바꾸지 않는다. 로그인만 풀고 양쪽 다 그대로 둔다 (C.936)
      try {
        await this.backend?.signOut();
      } catch {
        /* 그래도 이 기기에서는 로그아웃 */
      }
      this.onAuth(null);
      this.notify('계정의 세이브를 다 읽지 못해 로그인하지 않았습니다', '이 기기의 진행은 그대로입니다. 잠시 뒤 다시 로그인하세요.');
      return;
    }
    const hasServer = accountHasData(server);
    const hasLocal = deviceHasProgress(st);
    const other = !!owner && !owner.anonymous;
    // ④⑤: 정식 계정 A → B 이고 A 것이 전부 서버에 있다(바꾸기 전에 올렸다) — 묻지 않는다. 올리지 못한 진행이 남았으면(로그인이 풀린 사이 플레이 등) 묻는다 (C.933)
    const sent = other && this.unsentReason(owner.uid) === null;
    if (hasLocal && !other && !hasServer) {
      // ②: 빈 계정 — 기기 진행이 그대로 그 계정 것. 주인은 올리기가 끝나야 바꾼다(doFlush) — 그 전에 꺼지거나 그 사이 다른 기기가 올리면 다시 판정한다
      this.adopting = u.uid;
      this.serverKnown = true;
      this.endBootSync();
      this.notify('이 기기의 진행을 계정에 저장합니다', u.anonymous ? undefined : (u.name ?? u.email ?? undefined));
      this.dirty = true;
      void this.flush();
      return;
    }
    // ③: 이 기기의 진행이 사라진다 — 고를 때까지 어느 쪽도 건드리지 않는다. 연동 창에서 방금 골랐을 때만 다시 묻지 않는다
    const ask = hasLocal && !sent;
    if (ask && !(confirmed && !other)) {
      const seq = ++this.askSeq;
      this.deciding = true;
      this.emit();
      let ok = false;
      try {
        ok = await this.host.confirmDiscard(other ? { guest: false, other: true } : { guest: owner?.anonymous === true });
      } finally {
        if (seq === this.askSeq) this.deciding = false;
      }
      if (seq !== this.askSeq || this.user?.uid !== u.uid) return; // 창이 떠 있는 사이 로그인이 바뀌었다 — 그 로그인에서 다시 판정한다
      if (!ok) {
        // 취소 = 로그인 취소, 기기 진행 그대로(로그인 없이)
        try {
          await this.backend?.signOut();
        } catch {
          /* 그래도 이 기기에서는 로그아웃 */
        }
        this.onAuth(null);
        this.notify('로그인을 취소했습니다', '이 기기의 진행은 그대로입니다.');
        return;
      }
      if (this.blockedBy) return; // 고르는 사이 다른 기기가 차지했다 — 되찾으면 다시 묻는다
    }
    this.takeAccount(u, server, hasServer ? '그 계정의 세이브를 불러왔습니다' : other ? '새 계정으로 시작합니다' : null, legacy, { synced: sent, chosen: ask });
  }

  /** 이 기기를 그 계정 것으로: 기기 데이터를 지우고 서버 판을 쓴다(없으면 빈 슬롯). 주인·맞춘 판 기록 */
  private takeAccount(u: CloudUser, server: CloudAccount | null, toast: string | null, legacy: boolean, o: { synced: boolean; chosen: boolean }): void {
    const st = this.host.storage;
    if (!stashRescue(st, { reason: 'account', synced: o.synced, nowMs: this.now() })) return this.applyFailed('failed');
    const empty: CloudAccount = { meta: { v: CLOUD_ACCOUNT_VERSION, format: SAVE_FORMAT_VERSION, savedAt: 0, device: '', build: '', base: null, slots: [], common: {} }, slots: [] };
    this.endBootSync();
    const keepTutorial = keepTutorialFor(st, u);
    this.markSwap();
    const res = applyAccountToDevice(st, server ?? empty, { nowMs: this.now(), keepTutorial });
    if (res !== 'ok') return this.applyFailed(res);
    this.cache.clear();
    writeOwner(st, { uid: u.uid, anonymous: u.anonymous });
    this.markSyncedToDevice(u, server);
    this.serverKnown = true;
    this.dirty = false;
    if (o.chosen) this.notify('바꾸기 전 진행은 세이브 백업에 있습니다');
    if (toast) this.notify(toast, u.anonymous ? undefined : (u.name ?? u.email ?? undefined));
    this.emit();
    this.host.onReplaced();
    if (legacy) this.uploadNow(); // 옛 문서·옛 형식에서 옮겼으면 새 꼴로 다시 올린다
  }

  /** 받은 판 = 지금 기기 판 으로 기록: 해시는 기기에 쓴 꼴로(받은 원문과 다시 묶은 원문이 글자 하나라도 다르면 '바뀜'으로 보지 않게) */
  private markSyncedToDevice(u: CloudUser, server: CloudAccount | null): void {
    if (!server) return this.writeSynced(null);
    const local = collectDevice(this.host.storage, { slot: 0, save: null }, this.cache, this.now());
    // 읽을 수 없던 슬롯에 남은 기기 판은 서버에 없다 — 맞춘 것으로 적지 않는다(로그아웃이 지우지 않게, C.936)
    const bad = unreadableSlots(server);
    this.writeSynced({ uid: u.uid, savedAt: server.meta.savedAt, hashes: hashesOfLocal(local.slots.filter((s) => !bad.includes(s.slot))), legacyLocalAt: null });
  }

  /**
   * 이 기기 판이 이겼다(모르는 서버 판 위에 올린다): 맞춘 판 기록을 서버 해시로 바꿔 서버와 다른 슬롯이 전부 올라가게 한다 — 목록과 원문이 어긋나지 않는다 (S6, C.936).
   * 이 기기가 가진 적 없는 서버 슬롯(다른 기기가 새로 만든 것)은 지우지 않고 빈 칸에 받아 온다
   */
  private rebaseOnServer(u: CloudUser, server: CloudAccount, local: readonly LocalSlot[], synced: SyncRecord | null): void {
    const st = this.host.storage;
    const hashes: Record<string, string> = {};
    const bad = unreadableSlots(server);
    for (const m of server.meta.slots) {
      const key = String(m.slot);
      if (bad.includes(m.slot)) continue;
      if (local.some((s) => s.slot === m.slot) || synced?.hashes?.[key]) {
        hashes[key] = m.hash;
        continue;
      }
      const doc = server.slots.find((s) => s.slot === m.slot);
      if (!doc || st.getItem(slotKey(m.slot)) !== null) continue;
      const r = parseImport(doc.text);
      if (!r.ok || writeSlotSave(st, r.save, m.slot, { evict: false }) === 'failed') continue;
      touchSlot(st, m.slot, m.savedAt);
      const mine = collectDevice(st, { slot: 0, save: null }, this.cache, this.now()).slots.find((s) => s.slot === m.slot);
      if (mine) hashes[key] = mine.hash;
    }
    this.writeSynced({ uid: u.uid, savedAt: server.meta.savedAt, hashes, legacyLocalAt: null });
  }

  /** 이 기기에서 마지막으로 진행한 때(진짜 시각): 맞춘 뒤 바뀐 슬롯만 센다. 시계가 앞선 기기가 늘 이기지 않게 (S8, C.936) */
  private localLatest(slots: readonly LocalSlot[], synced: SyncRecord | null): number {
    const h = synced?.hashes;
    if (synced && !h) return Math.max(0, ...slots.map((s) => s.savedAt)); // 옛 기록은 기기 시각끼리 견준다
    const changed = h ? slots.filter((s) => h[String(s.slot)] !== s.hash) : slots;
    return Math.max(0, ...changed.map((s) => Math.min(s.savedAt + this.skew, this.trueNow())));
  }

  private uploadNow(): void {
    this.dirty = true;
    void this.flush();
  }

  /** 같은 계정 맞추기 (decideSameAccount) */
  private reconcileSame(u: CloudUser, server: CloudAccount | null, legacy: boolean): void {
    const st = this.host.storage;
    const local = collectDevice(st, this.host.current(), this.cache, this.now());
    const synced = this.readSynced();
    const mine = synced && synced.uid === u.uid ? synced : null;
    const plan = decideSameAccount(server, { hashes: hashesOfLocal(local.slots), latestAt: this.localLatest(local.slots, mine) }, mine, this.device, this.trueNow());
    this.serverKnown = true;
    const late = this.lateWhilePlaying();
    this.endBootSync();
    if (late && (plan === 'download' || plan === 'download-keep-device') && server) {
      // 로딩 화면 시간 초과 뒤 늦게 도착한 계정 판(C.865): 이어하기로 이미 플레이 중 — 덮지 않는다. 서버 판은 슬롯 백업(cloud)에 한 벌 남기고 이 기기 진행을 올린다
      if (!stashAccountCopy(st, server, this.now())) return this.applyFailed('failed');
      this.rebaseOnServer(u, server, local.slots, mine);
      this.notify('이 기기의 진행으로 이어 합니다', '늦게 받은 클라우드 판은 슬롯 백업에 남았습니다.');
      this.dirty = true;
      void this.flush();
      return;
    }
    if (plan === 'download' || plan === 'download-keep-device') {
      this.markSwap();
      const res = applyAccountToDevice(st, server!, { keepBackups: true, nowMs: this.now() });
      if (res !== 'ok') return this.applyFailed(res);
      this.cache.clear();
      this.markSyncedToDevice(u, server);
      this.dirty = false;
      this.notify('다른 기기의 진행을 불러왔습니다', plan === 'download-keep-device' ? '이 기기에 있던 세이브는 슬롯 백업에 남았습니다.' : undefined);
      this.emit();
      this.host.onReplaced();
      if (legacy) this.uploadNow();
      return;
    }
    if (plan === 'upload' || plan === 'upload-keep-cloud' || legacy) {
      if (plan === 'upload-keep-cloud' && server) {
        const lost = server.meta.slots.some((m) => local.slots.some((s) => s.slot === m.slot && s.hash !== m.hash) && mine?.hashes?.[String(m.slot)] !== m.hash);
        if (!stashAccountCopy(st, server, this.now(), hashesOfLocal(local.slots))) return this.applyFailed('failed');
        this.rebaseOnServer(u, server, local.slots, mine);
        if (lost) this.notify('이 기기의 진행으로 이어 합니다', '다른 기기에서 올린 판은 슬롯 백업에 남았습니다.');
      } else if (plan === 'upload' && server && mine && mine.savedAt !== server.meta.savedAt) this.rebaseOnServer(u, server, local.slots, mine); // 응답을 잃은 내 판 (S11)
      if (server && (plan === 'none' || plan === 'upload') && !this.readSynced()) this.writeSynced({ uid: u.uid, savedAt: server.meta.savedAt, hashes: hashesOf(server), legacyLocalAt: null });
      this.dirty = true;
      void this.flush();
      return;
    }
    if (server && (!synced || synced.uid !== u.uid)) this.writeSynced({ uid: u.uid, savedAt: server.meta.savedAt, hashes: hashesOf(server), legacyLocalAt: null });
    this.emit();
  }

  private applyFailed(res: ApplyAccountResult): void {
    if (res === 'newer') {
      this.blocked = true;
      this.notify('더 새 버전의 세이브입니다', '앱을 새로 고친 뒤 이어 하세요.');
    } else {
      // 백업이나 계정 판을 쓸 공간이 없다: 기기·서버 어느 쪽도 건드리지 않고 멈춘다. 맞추기 전이라 올리지도 않는다 — [다시 올리기]·다시 연결·다시 켜기 때 다시 맞춘다 (C.933)
      this.serverKnown = false;
      this.failed = 'error';
      this.lastError = { code: CLOUD_NO_SPACE_CODE, stage: 'read' };
      if (this.toldError !== CLOUD_NO_SPACE_CODE) this.notify('저장 공간이 부족해 계정과 맞추지 못했습니다', LEAVE_BLOCK_TEXT['no-space']);
      this.toldError = CLOUD_NO_SPACE_CODE;
    }
    this.emit();
  }

  /** 저장할 때마다 (app.ts persist·슬롯 지우기·가져오기): 로그인 중이면 묶어서 올린다 */
  schedule(): void {
    if (!this.user || this.blocked || this.replacedElsewhere()) return;
    if (this.blockedBy || this.deciding) {
      this.dirty = true;
      return;
    }
    const now = this.now();
    if (!this.dirty) this.firstDirtyAt = now;
    this.dirty = true;
    this.tooBig = false;
    if (this.flushTimer) clearTimeout(this.flushTimer);
    const wait = Math.max(0, Math.min(CLOUD_DEBOUNCE_MS, this.firstDirtyAt + CLOUD_MAX_WAIT_MS - now));
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null;
      void this.flush();
    }, wait);
    this.emit();
  }

  /** 지금 올린다: 이 기기 세이브 통째에서 바뀐 슬롯만 + 계정 문서. 서버 판을 모르면(아직 못 읽음) 올리지 않는다 */
  async flush(): Promise<void> {
    if (this.inflight) {
      await this.inflight;
      if (this.dirty) return this.flush();
      return;
    }
    if (!this.dirty || !this.user || this.blocked || this.blockedBy || this.deciding || !this.serverKnown) return;
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    const p = this.doFlush();
    this.inflight = p;
    try {
      await p;
    } finally {
      this.inflight = null;
      this.emit();
      if (this.dirty && !this.failed && !this.blockedBy && !this.tooBig && this.user) this.schedule();
    }
  }

  private async doFlush(): Promise<void> {
    const u = this.user!;
    if (this.replacedElsewhere()) return;
    // 이 기기 세이브의 주인이 이 계정일 때만(또는 ② 로 옮기는 중일 때만) 올린다 (C.933)
    if (readOwner(this.host.storage)?.uid !== u.uid && this.adopting !== u.uid) {
      this.serverKnown = false;
      return;
    }
    const raws = new Map<number, string | null>();
    for (const n of slotNumbers()) raws.set(n, this.host.storage.getItem(slotKey(n)));
    const local = collectDevice(this.host.storage, this.host.current(), this.cache, this.now());
    this.dirty = false; // 여기서 모은 판을 올린다 — 아래에서 기다리는 사이의 새 저장은 다시 dirty 가 된다. 못 올리면 되돌린다
    const synced = this.readSynced();
    const prev = synced && synced.uid === u.uid ? synced : null;
    // 바뀐 슬롯 원문은 묶어서(cloudPack) 잰다. 그래도 문서 한도를 넘는 슬롯만 빼고 나머지는 올린다 — 뺀 슬롯의 서버 판은 그대로 둔다 (C.933)
    const put: CloudSlotDoc[] = [];
    const big: LocalSlot[] = [];
    const newParts = new Map<number, PartPointer>();
    for (const s of local.slots) {
      if (prev?.hashes?.[String(s.slot)] === s.hash) continue;
      let text = await packCloudText(s.text);
      if (utf8Bytes(text) > CLOUD_TEXT_MAX_BYTES) {
        let p: PartPointer | null;
        try {
          p = await this.sendParts(u.uid, s, text);
        } catch (e) {
          if (this.user?.uid !== u.uid) return;
          this.dirty = true;
          if (this.blockedBy) return;
          this.recordError(this.backend ? 'write' : 'sdk', e);
          this.failed = this.host.online() ? 'error' : 'offline';
          this.armRetry(() => void this.flush());
          return;
        }
        if (!p) {
          big.push(s);
          continue;
        }
        newParts.set(s.slot, p);
        text = pointerText(p);
      }
      put.push({ slot: s.slot, format: SAVE_FORMAT_VERSION, savedAt: s.savedAt, text });
    }
    if (this.user?.uid !== u.uid || this.blockedBy || !this.serverKnown) {
      if (this.user?.uid === u.uid) this.dirty = true;
      return;
    }
    const fit = local.slots.filter((s) => !big.includes(s));
    const commonBig = utf8Bytes(JSON.stringify(local.common)) > CLOUD_COMMON_MAX_BYTES;
    const isBig = commonBig || big.length > 0;
    this.tooBig = isBig;
    if (isBig && !this.toldTooBig) {
      this.toldTooBig = true;
      this.notify('세이브가 너무 커 올리지 못했습니다. 내보내기를 해 두세요', '이 기기에는 저장됐습니다.');
    }
    if (commonBig || (big.length > 0 && fit.length === 0)) return;
    const hashes = hashesOfLocal(fit);
    // 없어진 슬롯만 서버에서 지운다 — 원문은 있는데 열 수 없는(깨진) 슬롯은 서버 원문을 남긴다 (C.904: 기기 쪽 손상이 서버 사본까지 지우지 않게)
    const gone = (n: number): boolean => {
      try {
        return this.host.storage.getItem(slotKey(n)) === null;
      } catch {
        return false;
      }
    };
    const missing = Object.keys(prev?.hashes ?? {}).map(Number).filter((n) => !local.slots.some((s) => s.slot === n));
    const del = missing.filter(gone);
    // 남긴 슬롯은 맞춘 판 기록에도 남겨, 나중에 정말 지우면 그때 서버에서도 지운다
    for (const n of [...missing, ...big.map((s) => s.slot)]) if (!del.includes(n) && prev?.hashes?.[String(n)]) hashes[String(n)] = prev.hashes[String(n)]!;
    // 이번에 올리지 않는 슬롯의 서버 줄도 목록에 남긴다 — 빠지면 다른 기기·다시 로그인 때 없는 슬롯이 된다 (C.933)
    const kept = this.serverSlots.filter((m) => !fit.some((s) => s.slot === m.slot) && !del.includes(m.slot));
    if (big.length > 0 && put.length === 0 && del.length === 0) return;
    let nowMs = this.trueNow();
    if (nowMs === this.serverAt) nowMs++; // 판 번호이기도 하다 — 앞 판과 달라야 한다
    const meta: CloudAccountMeta = {
      v: CLOUD_ACCOUNT_VERSION, format: SAVE_FORMAT_VERSION, savedAt: nowMs, device: this.device, build: this.host.build, base: prev?.savedAt ?? null,
      slots: [...fit.map((s) => ({ slot: s.slot, savedAt: s.savedAt, format: SAVE_FORMAT_VERSION, summary: s.summary, hash: s.hash })), ...kept].sort((x, y) => x.slot - y.slot),
      common: local.common,
    };
    let b: CloudBackend;
    try {
      b = await this.ensureBackend();
    } catch (e) {
      this.dirty = true;
      this.recordError('sdk', e);
      this.failed = this.host.online() ? 'error' : 'offline';
      this.armRetry(() => void this.flush());
      return;
    }
    this.emit();
    try {
      if (this.blockedBy) throw new Error('blocked');
      // 이 기기가 아는 서버 판 위에만 쓴다 — 그 사이 다른 기기가 올렸으면 덮지 않고 다시 읽어 맞춘다 (C.904)
      const blind = this.staleStreak >= CLOUD_STALE_MAX;
      await b.writeAccount(u.uid, meta, put, del, blind ? undefined : this.serverAt);
      if (this.user?.uid === u.uid) {
        this.writeSynced({ uid: u.uid, savedAt: nowMs, hashes, legacyLocalAt: null });
        if (this.adopting === u.uid) {
          writeOwner(this.host.storage, { uid: u.uid, anonymous: u.anonymous });
          this.adopting = null;
        }
        for (const [n, raw] of raws) if (raw !== null && !fit.some((s) => s.slot === n)) raws.delete(n);
        this.uploadedRaw = { uid: u.uid, raw: raws };
        if (!isBig) this.toldTooBig = false;
        this.serverSlots = meta.slots;
        this.serverAt = nowMs;
        this.sweepParts(b, u.uid, put, del, newParts, blind);
        this.staleStreak = 0;
        this.failed = null;
        this.lastError = null;
        this.toldError = null;
        this.retries = 0;
      }
    } catch (e) {
      if (this.user?.uid !== u.uid) return;
      this.dirty = true;
      if (this.blockedBy) return;
      if (cloudErrorCode(e) === CLOUD_STALE_CODE) {
        // 서버에 모르는 판이 있다: 올리지 않고 서버 판을 다시 읽어 계정 규칙대로 맞춘다(받기 · 더 최근 쪽 + 진 쪽 백업). 맞춘 뒤 남은 것이 있으면 다시 올린다
        this.staleStreak++;
        this.sentParts.clear(); // 그 사이 다른 기기가 치웠을 수 있는 조각은 다시 쓰지 않는다
        this.serverKnown = false;
        console.warn('[클라우드] 서버 판이 이 기기가 아는 판과 다르다 — 다시 읽어 맞춘다');
        await this.syncWithServer();
        return;
      }
      this.recordError('write', e);
      this.failed = this.host.online() ? 'error' : 'offline';
      this.armRetry(() => void this.flush());
      await this.probeRulesAfterDenied(b, u.uid);
    }
  }

  /** 문서 한도를 넘는 슬롯 원문을 조각으로 올린다 (C.936). 전부 서버가 확인해야 가리키는 글을 돌려준다. 규칙이 없거나(게시 전) 백엔드가 모르면 null = 옛 방식대로 그 슬롯만 못 올린다 */
  private async sendParts(uid: string, s: LocalSlot, text: string): Promise<PartPointer | null> {
    if (this.partsDenied) return null;
    const b = await this.ensureBackend();
    if (!b.putPart || !b.readPart || !b.deletePart) return null;
    const sent = this.sentParts.get(s.slot);
    if (sent?.uid === uid && sent.hash === s.hash) return sent.p;
    const chunks = splitText(text);
    if (chunks.length > CLOUD_PARTS_MAX) return null;
    const p: PartPointer = { id: `${s.slot}-${this.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`, n: chunks.length, len: text.length, hash: textHash(text) };
    writePendingParts(this.host.storage, uid, [...readPendingParts(this.host.storage, uid), ...partIds(p)]); // 중간에 꺼져도 나중에 치울 수 있게 먼저 적는다
    try {
      for (const [i, id] of partIds(p).entries()) {
        if (this.user?.uid !== uid || this.blockedBy) throw new Error('blocked');
        await b.putPart(uid, id, { slot: s.slot, n: i, savedAt: s.savedAt, text: chunks[i]! });
      }
    } catch (e) {
      if (cloudErrorCode(e) !== 'permission-denied') throw e;
      this.partsDenied = true;
      console.warn('[클라우드] 서버 규칙이 조각 문서(parts)를 아직 허용하지 않는다 — firestore.rules 를 다시 게시해야 큰 세이브가 올라간다');
      return null;
    }
    this.sentParts.set(s.slot, { uid, hash: s.hash, p });
    return p;
  }

  /** 새 판이 자리 잡은 뒤에만: 이제 아무도 가리키지 않는 조각(옛 판·중간에 끊긴 올리기)을 치운다. 못 치운 것은 적어 두고 다음에 */
  private sweepParts(b: CloudBackend, uid: string, put: readonly CloudSlotDoc[], del: readonly number[], fresh: ReadonlyMap<number, PartPointer>, blind: boolean): void {
    const st = this.host.storage;
    const old: string[] = [];
    for (const n of [...put.map((d) => d.slot), ...del]) {
      const was = this.serverParts.get(n);
      if (was && !was.broken) old.push(...partIds(was.p));
      this.serverParts.delete(n);
      const now = fresh.get(n);
      if (now) this.serverParts.set(n, { p: now, broken: false });
      this.sentParts.delete(n);
    }
    const pending = readPendingParts(st, uid);
    if (old.length + pending.length === 0) return;
    const used = new Set([...this.serverParts.values()].flatMap((x) => partIds(x.p)));
    const trash = [...new Set([...pending, ...old])].filter((id) => !used.has(id));
    writePendingParts(st, uid, trash);
    if (blind || !b.deletePart) return; // 서버 판을 모르고 쓴 때는 무엇을 가리키는지 확실하지 않다
    void Promise.all(trash.map((id) => b.deletePart!(uid, id).then(() => id, () => null))).then((done) => {
      writePendingParts(st, uid, readPendingParts(st, uid).filter((id) => !done.includes(id)));
    });
  }

  /** 권한 거부면 서버 규칙 판을 알아봐 로그인 줄 문구를 정확히 (옛 규칙 = 슬롯 문서 읽기도 거절) */
  private async probeRulesAfterDenied(b: CloudBackend, uid: string): Promise<void> {
    if (this.lastError?.code !== 'permission-denied' || !b.probeRules) return;
    const err = this.lastError;
    let rules: CloudRulesProbe = 'unknown';
    try {
      rules = await b.probeRules(uid);
    } catch {
      rules = 'unknown';
    }
    if (this.lastError !== err || this.user?.uid !== uid) return;
    this.lastError = { ...err, rules };
    if (rules !== 'unknown') console.warn(`[클라우드] 서버 규칙 판: ${rules}`);
    this.emit();
  }

  /** 연결이 돌아왔다: 기기 판정 → 서버 판을 모르면 읽어 맞추고, 밀린 것이 있으면 올린다 */
  onOnline(): void {
    if (!this.user) return;
    this.clearRetry();
    this.retries = 0;
    this.failed = null;
    if (!this.backend) {
      this.loadOrRetry();
      this.emit();
      return;
    }
    void this.judgeActiveOnline().then(() => {
      if (!this.user || this.blockedBy) return;
      if (!this.serverKnown) void this.syncWithServer();
      else if (this.dirty) void this.flush();
      else void this.syncWithServer();
    });
    this.emit();
  }

  private armRetry(fn: () => void): void {
    this.clearRetry();
    const ms = CLOUD_RETRY_MS[Math.min(this.retries, CLOUD_RETRY_MS.length - 1)]!;
    this.retries++;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      fn();
    }, ms);
  }

  private clearRetry(): void {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
  }

  private clearTimers(): void {
    this.clearRetry();
    if (this.flushTimer) clearTimeout(this.flushTimer);
    this.flushTimer = null;
  }

  private readSynced(): SyncRecord | null {
    return readSyncRecord(this.host.storage);
  }

  private writeSynced(r: SyncRecord | null): void {
    writeJson(this.host.storage, CLOUD_SYNC_KEY, r);
  }

  /** 테스트용 */
  get pending(): boolean {
    return this.dirty;
  }

  get hasClaimed(): boolean {
    return this.claimed;
  }

  get knowsServer(): boolean {
    return this.serverKnown;
  }
}

const hashesOf = (a: CloudAccount): Record<string, string> => Object.fromEntries(a.meta.slots.map((s) => [String(s.slot), s.hash]));
const hashesOfLocal = (slots: readonly LocalSlot[]): Record<string, string> => Object.fromEntries(slots.map((s) => [String(s.slot), s.hash]));

/** 맞춘 판 기록 읽기 — 옛 기록(C.323 { uid, slot, savedAt, localAt })은 해시 없이 */
export function readSyncRecord(storage: StorageLike): SyncRecord | null {
  const s = readJson<Record<string, unknown>>(storage, CLOUD_SYNC_KEY);
  if (!s || typeof s.uid !== 'string' || !num(s.savedAt)) return null;
  const hashes = isRec(s.hashes) ? Object.fromEntries(Object.entries(s.hashes).filter(([, v]) => typeof v === 'string')) as Record<string, string> : null;
  return { uid: s.uid, savedAt: s.savedAt, hashes, legacyLocalAt: hashes ? null : num(s.localAt) ? s.localAt : null };
}

export function readOwner(storage: StorageLike): DeviceOwner | null {
  const o = readJson<Partial<DeviceOwner>>(storage, CLOUD_OWNER_KEY);
  return o && typeof o.uid === 'string' && o.uid ? { uid: o.uid, anonymous: o.anonymous === true } : null;
}

export function writeOwner(storage: StorageLike, o: DeviceOwner | null): void {
  writeJson(storage, CLOUD_OWNER_KEY, o);
}
