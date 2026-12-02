// 세이브 슬롯 (Q-3, C.31): 슬롯 3개, 슬롯별 localStorage 키. 슬롯 1 = 기존 키 그대로라 옛 세이브는 마이그레이션 없이 슬롯 1이 된다.
// 슬롯 밖 정보(마지막 플레이 시각)는 별도 키 하나에 둔다 → SaveData 구조와 SAVE_FORMAT_VERSION 은 그대로.
// 입력 설정(bha-input-settings)·전투 효과 설정(bha-fx-settings)은 기기별이라 슬롯과 무관하다.
import { migrateSave, noEvolutionLabel, tutorialFinished, saveFormatGate, SAVE_FORMAT_VERSION, SAVE_KEY, saveFormatStatus, writeSave, type SaveData, type StorageLike } from './game';
import { collectChunks, parseSaveText } from './saveCodec';
import { rankOf } from './engine/rank/rank';

export const SLOT_COUNT = 3;
/** 슬롯별 마지막 플레이 시각 */
export const SLOTS_META_KEY = `${SAVE_KEY}.slots`;

/** 슬롯 번호(1~SLOT_COUNT)의 세이브 키. 슬롯 1 은 예전 단일 세이브 키 */
export const slotKey = (slot: number): string => (slot === 1 ? SAVE_KEY : `${SAVE_KEY}.slot${slot}`);
/** 슬롯의 백업(덮어쓰기 직전 한 번 보관) 키. 슬롯 1 은 C.29 의 백업 키와 같다 */
export const slotBackupKey = (slot: number): string => `${slotKey(slot)}.backup`;

export const slotNumbers = (): number[] => Array.from({ length: SLOT_COUNT }, (_, i) => i + 1);

export type SlotSummary =
  | { slot: number; state: 'empty' }
  /** recoverable: 본 세이브는 손상됐지만 슬롯 백업이 읽힌다 → 열면 백업으로 복구한다 (C.70) */
  | { slot: number; state: 'broken'; recoverable: boolean }
  /** 세이브 형식이 이 버전에서 열리지 않는다 (GDD 61장): old = 이전 버전 세이브, newer = 더 새로운 버전 세이브. 원문은 그대로 두고 내보내기·새로 시작만 된다 */
  | { slot: number; state: 'incompatible'; reason: 'old' | 'newer'; format: number }
  | {
      slot: number;
      state: 'ok';
      factionId: string;
      tierIndex: number;
      expeditions: number;
      /** 마지막 플레이 시각(ms). 슬롯 기록이 없던 옛 세이브는 null */
      playedAt: number | null;
      /** 원정 중간 저장이 있는가 */
      inExpedition: boolean;
      /** 번호 쟁탈전·진급 시험 순위 (1 = 맨 위, 없으면 null) — 슬롯 제목 칭호 (GDD 129장 1) */
      rank?: number | null;
      /** 환생 횟수 — 1 이상일 때만 슬롯 제목 옆 '+환생 n회' (GDD 129장 1) */
      rebirths?: number;
      /** 진화 없는 트랙(초월자)이 지금 트랙이면 슬롯 제목 = '초월자 이치고' — 단계 이름 대신 (사용자 2026-11-15, GDD 12-4) */
      ownTitle?: string;
      /** 지은 캐릭터 이름 (GDD 16-1 v6.348 '슬롯 줄 이름 = 내가 지은 캐릭터 이름', C.627) — 지금 트랙이 캐릭터이고 이름이 있을 때만(초월자 트랙 = ownTitle, 이름 없는 옛 세이브 = 없음) */
      name?: string;
      /** 이 슬롯이 튜토리얼을 끝까지 마쳤다 (GDD 13-1 v6.334 튜토리얼 건너뛰기, C.623) */
      tutorialDone?: boolean;
    };

interface SlotsMeta {
  played: Record<string, number>;
}

function readMeta(storage: StorageLike): SlotsMeta {
  try {
    const raw: unknown = JSON.parse(storage.getItem(SLOTS_META_KEY) ?? 'null');
    const played = (raw as SlotsMeta | null)?.played;
    if (played && typeof played === 'object') {
      const clean: Record<string, number> = {};
      for (const [k, v] of Object.entries(played)) if (typeof v === 'number' && Number.isFinite(v)) clean[k] = v;
      return { played: clean };
    }
  } catch {
    // 손상된 메타는 없는 것으로 본다
  }
  return { played: {} };
}

/** 슬롯을 플레이했다고 기록한다 (저장할 때마다). 저장소가 막혀 있으면 조용히 넘어간다 */
export function touchSlot(storage: StorageLike, slot: number, nowMs: number = Date.now()): void {
  try {
    const meta = readMeta(storage);
    meta.played[String(slot)] = nowMs;
    storage.setItem(SLOTS_META_KEY, JSON.stringify(meta));
  } catch {
    // 시각 기록만 못 남긴다
  }
}

/** 세이브 원문의 형식 번호 (JSON 맨 위 meta.format 만 본다 — 압축 덩어리는 풀지 않는다). 읽을 수 없으면 null */
export function rawSaveFormat(text: string | null): number | null {
  if (!text) return null;
  try {
    const f = (JSON.parse(text) as { meta?: { format?: unknown } })?.meta?.format;
    return typeof f === 'number' ? f : null;
  } catch {
    return null;
  }
}

/** 슬롯 하나의 요약. 비어 있음 / 손상 / 열 수 없는 형식 / 정상. 로드 부작용(칭호 평가)은 일으키지 않는다. min·current 는 테스트용(기본 = 지금 문턱·형식) */
export function slotSummary(storage: StorageLike, slot: number, min: number = saveFormatGate.min, current: number = SAVE_FORMAT_VERSION): SlotSummary {
  let text: string | null;
  try {
    text = storage.getItem(slotKey(slot));
  } catch {
    return { slot, state: 'empty' };
  }
  if (!text) return { slot, state: 'empty' };
  const format = rawSaveFormat(text);
  const status = saveFormatStatus(format, min, current);
  if ((status === 'old' || status === 'newer') && format !== null) return { slot, state: 'incompatible', reason: status, format };
  let save: SaveData | null = null;
  try {
    save = migrateSave(parseSaveText(text, true), min); // 요약만: 압축 덩어리는 풀지 않고 개수만 (C.72)
  } catch {
    save = null;
  }
  if (!save || !save.evolution || !save.runLog || !Array.isArray(save.runLog.runs)) return { slot, state: 'broken', recoverable: backupReadable(storage, slot) };
  return {
    slot,
    state: 'ok',
    factionId: save.factionId,
    tierIndex: save.evolution.tierIndex,
    expeditions: save.runLog.runs.length,
    playedAt: readMeta(storage).played[String(slot)] ?? null,
    inExpedition: save.activeExpedition != null,
    rank: (() => { try { return save.rank ? rankOf(save.rank) : null; } catch { return null; } })(),
    rebirths: save.rebirth?.count ?? 0,
    tutorialDone: tutorialFinished(save),
    ...(() => { try { const own = noEvolutionLabel(save); return own ? { ownTitle: `${own.kind} ${own.name}` } : {}; } catch { return {}; } })(),
    // 방 이름표와 같은 규칙 (statusNameTag): 초월자 트랙은 초월자 이름(ownTitle), 캐릭터는 지은 이름
    ...(!save.transcendentId && typeof save.name === 'string' && save.name.trim() ? { name: save.name.trim() } : {}),
  };
}

function backupReadable(storage: StorageLike, slot: number): boolean {
  try {
    const text = storage.getItem(slotBackupKey(slot));
    return !!text && migrateSave(parseSaveText(text, true)) !== null;
  } catch {
    return false;
  }
}

export const allSlotSummaries = (storage: StorageLike): SlotSummary[] => slotNumbers().map((n) => slotSummary(storage, n));

/** 이어하기가 열 슬롯: 정상 세이브 중 마지막 플레이가 가장 최근인 것(시각이 같거나 없으면 번호가 작은 쪽). 없으면 null */
export function lastPlayedSlot(summaries: readonly SlotSummary[]): number | null {
  let best: { slot: number; at: number } | null = null;
  for (const s of summaries) {
    if (s.state !== 'ok') continue;
    const at = s.playedAt ?? 0;
    if (!best || at > best.at) best = { slot: s.slot, at };
  }
  return best ? best.slot : null;
}

/** 슬롯 지우기 (GDD 93장): 지우기 전 내용을 슬롯 백업에 한 번 보관하고(stashSlot) 세이브 키와 마지막 플레이 시각을 지운다. 세이브 구조는 건드리지 않는다. 지웠으면 true, 저장소가 막혔으면 false */
export function deleteSlot(storage: StorageLike, slot: number): boolean {
  if (!storage.removeItem) return false;
  if (!stashSlot(storage, slot, 'delete')) return false;
  try {
    storage.removeItem(slotKey(slot));
    const meta = readMeta(storage);
    delete meta.played[String(slot)];
    storage.setItem(SLOTS_META_KEY, JSON.stringify(meta));
    return true;
  } catch {
    return false;
  }
}

/** 백업을 남긴 까닭 (GDD 24-5): 되돌리기 화면에 "○○ 직전" 으로 보인다 */
export type BackupReason = 'overwrite' | 'import' | 'rank' | 'migration' | 'rebirth' | 'revive' | 'fusion' | 'revert' | 'delete' | 'ascension' | 'cloud';
export const BACKUP_REASONS: readonly BackupReason[] = ['overwrite', 'import', 'rank', 'migration', 'rebirth', 'revive', 'fusion', 'revert', 'delete', 'ascension', 'cloud'];
/** 슬롯 백업의 까닭·시각 기록 키 (세이브 밖 — SaveData 구조와 무관) */
export const slotBackupMetaKey = (slot: number): string => `${slotBackupKey(slot)}.meta`;

export interface BackupMeta {
  reason: BackupReason;
  at: number;
}

/** 백업 까닭·시각 기록을 읽는다 (없거나 깨졌으면 null) */
export function readBackupMeta(storage: StorageLike | null, slot: number): BackupMeta | null {
  try {
    const raw = JSON.parse(storage?.getItem(slotBackupMetaKey(slot)) ?? 'null') as Partial<BackupMeta> | null;
    if (raw && BACKUP_REASONS.includes(raw.reason as BackupReason) && typeof raw.at === 'number') return { reason: raw.reason as BackupReason, at: raw.at };
  } catch {
    // 깨진 기록은 없는 것으로
  }
  return null;
}

export function writeBackupMeta(storage: StorageLike, slot: number, reason: BackupReason, nowMs: number = Date.now()): void {
  try {
    storage.setItem(slotBackupMetaKey(slot), JSON.stringify({ reason, at: nowMs }));
  } catch {
    // 까닭 기록만 못 남긴다
  }
}

/** 슬롯을 덮어쓰기 전(또는 되돌릴 수 없는 일 직전, GDD 24-5)에 지금 내용을 그 슬롯의 백업 키에 보관한다(최근 1개). 비어 있으면 아무것도 하지 않는다. 저장소가 막히면 false */
export function stashSlot(storage: StorageLike, slot: number, reason: BackupReason = 'overwrite', nowMs: number = Date.now()): boolean {
  try {
    const cur = storage.getItem(slotKey(slot));
    if (cur !== null) {
      if (textTutorialDone(cur)) markTutorialDoneHere(storage, nowMs); // 마친 세이브를 덮거나 지우기 전에 기록 (C.630 — 마친 슬롯 위에 새 게임을 만들면 기록이 사라졌다)
      storage.setItem(slotBackupKey(slot), cur);
      writeBackupMeta(storage, slot, reason, nowMs);
    }
    return true;
  } catch {
    return false;
  }
}

export type SlotWrite = 'ok' | 'freed' | 'failed';

/** 슬롯 저장 (C.70). 저장 공간이 가득 차 쓰기가 막히면 백업부터 지우고 다시 쓴다 — 이 슬롯 백업 → 다른 슬롯 백업 순.
 *  런 로그는 줄이지 않는다(CLAUDE.md 규칙 4). 지워서 썼으면 'freed', 그래도 막히면 'failed'(지금 세이브 원문은 그대로 남는다) */
export function writeSlotSave(storage: StorageLike, save: SaveData, slot: number): SlotWrite {
  if (writeSave(storage, save, slotKey(slot))) return 'ok';
  if (!storage.removeItem) return 'failed';
  // 먼저 아무 세이브도 가리키지 않는 압축 덩어리를 치운다 (C.72) — 백업은 그대로
  if (collectSlotChunks(storage) > 0 && writeSave(storage, save, slotKey(slot))) return 'ok';
  for (const n of [slot, ...slotNumbers().filter((x) => x !== slot)]) {
    try {
      if (storage.getItem(slotBackupKey(n)) === null) continue;
      storage.removeItem(slotBackupKey(n));
      storage.removeItem(slotBackupMetaKey(n));
    } catch {
      continue;
    }
    collectSlotChunks(storage); // 백업만 쓰던 덩어리도 같이 비운다
    if (writeSave(storage, save, slotKey(slot))) return 'freed';
  }
  return 'failed';
}

/** 슬롯·백업 어느 것도 가리키지 않는 압축 덩어리 키를 지운다 (C.72). 저장소가 막혔거나 키를 셀 수 없으면 0 */
export function collectSlotChunks(storage: StorageLike): number {
  try {
    const texts = slotNumbers().flatMap((n) => [storage.getItem(slotKey(n)), storage.getItem(slotBackupKey(n))]);
    return collectChunks(storage, texts);
  } catch {
    return 0;
  }
}

/** 옛 형식 세이브 보관 키 (C.446, GDD v6.055 8절): 슬롯 키 + 형식 번호. 게임은 읽지 않는다(백업 보관만) */
export const archiveKey = (slot: number, format: number): string => `${slotKey(slot)}.archive-f${format}`;
/** 세이브 초기화 안내 표시 키 (시작 화면 한 줄). 값 = { slots, at } */
export const SAVE_RESET_NOTICE_KEY = `${SAVE_KEY}.resetNotice`;
/** 시작 화면 한 줄 안내 (마스터 추천안 문구) */
export const SAVE_RESET_TEXT = '새 버전 — 세이브가 초기화되었습니다. 옛 세이브는 이 기기에 백업으로 남겨 두었습니다.';

/**
 * 옛 세이브 초기화 (C.446, 사용자 2026-11-13 '세이브 걍 날려, 새로 하는 거에만 적용'): 형식이 문턱(MIN_LOADABLE_SAVE_FORMAT)보다 옛 슬롯은
 * 원문(압축 덩어리를 풀어 한 덩어리로, 못 풀면 원문 그대로)을 archiveKey 에 옮기고 슬롯을 비운다 → 새로 시작. 옮긴 슬롯이 있으면 안내 키를 남긴다.
 * 백업 쓰기가 막히면 그 슬롯은 건드리지 않는다(예전처럼 '이전 버전 세이브'로 남아 내보내기만 된다). 옮긴 슬롯 번호를 돌려준다
 */
export function archiveOldSaves(storage: StorageLike, min: number = saveFormatGate.min, nowMs: number = Date.now()): number[] {
  const moved: number[] = [];
  for (const slot of slotNumbers()) {
    let text: string | null;
    try {
      text = storage.getItem(slotKey(slot));
    } catch {
      continue;
    }
    const format = rawSaveFormat(text);
    if (!text || format === null || saveFormatStatus(format, min) !== 'old') continue;
    let full = text;
    try {
      full = JSON.stringify(parseSaveText(text, false, storage));
    } catch {
      full = text;
    }
    try {
      storage.setItem(archiveKey(slot, format), full);
    } catch {
      try {
        storage.setItem(archiveKey(slot, format), text);
      } catch {
        continue;
      }
    }
    try {
      storage.removeItem?.(slotKey(slot));
      const meta = readMeta(storage);
      delete meta.played[String(slot)];
      storage.setItem(SLOTS_META_KEY, JSON.stringify(meta));
    } catch {
      continue;
    }
    moved.push(slot);
  }
  if (moved.length > 0) {
    try {
      storage.setItem(SAVE_RESET_NOTICE_KEY, JSON.stringify({ slots: moved, at: nowMs }));
    } catch {
      // 안내만 못 남긴다
    }
    collectSlotChunks(storage);
  }
  return moved;
}

/** 세이브 초기화 안내를 띄울까: 안내 키가 있고 아직 새 세이브가 없을 때 */
export function saveResetNoticeActive(storage: StorageLike, summaries: readonly SlotSummary[]): boolean {
  try {
    if (storage.getItem(SAVE_RESET_NOTICE_KEY) === null) return false;
  } catch {
    return false;
  }
  if (summaries.some((x) => x.state === 'ok')) {
    try {
      storage.removeItem?.(SAVE_RESET_NOTICE_KEY);
    } catch {
      // 다음에 다시 지운다
    }
    return false;
  }
  return true;
}

/** "10/18 23:10" 꼴 (기기 시간대) */
export function formatPlayedAt(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

// ── 튜토리얼 '한 번 마침' 기록 (GDD 13-1 v6.334 '튜토리얼 건너뛰기', C.623): 슬롯 공용 — 이 기기 어느 슬롯이든 튜토리얼을 끝까지 마치면 켜진다 ──
// 세이브마다 마침 여부는 세이브 값(tutorialFinished)에서 다시 읽으므로 옛 세이브·클라우드에서 받은 세이브도 저절로 센다(세이브 형식 그대로).
// 한 번 켜지면 이 열쇠로 기억 — 그 슬롯을 지워도 그대로 (사용자 "한 계정에서, 첫 튜토 끝내면, 그 이후로 새 슬롯으로 만들어도 튜토리얼 건너뛸 수 있게")
export const TUTORIAL_DONE_KEY = `${SAVE_KEY}.tutorialDone`;

/** 기록을 켠다 (이미 켜졌으면 그대로) */
export function markTutorialDoneHere(storage: StorageLike, nowMs: number = Date.now()): void {
  try {
    if (storage.getItem(TUTORIAL_DONE_KEY) !== null) return;
    storage.setItem(TUTORIAL_DONE_KEY, JSON.stringify({ at: nowMs }));
  } catch {
    // 저장소를 못 쓰면 다음에 슬롯을 다시 읽어 센다
  }
}

/** 세이브 원문 하나가 튜토리얼을 끝까지 마친 판인가 (읽을 수 없으면 false) */
export function textTutorialDone(text: string | null): boolean {
  if (!text) return false;
  try {
    const save = migrateSave(parseSaveText(text, true));
    return !!save && tutorialFinished(save);
  } catch {
    return false;
  }
}

/** 이 기기에서 튜토리얼을 끝까지 마친 적이 있나: 기록이 있거나, 마친 슬롯·슬롯 백업이 하나라도 있으면(옛 세이브·덮어쓴 슬롯 — 그때 기록을 켠다, C.630) */
export function tutorialDoneHere(storage: StorageLike, nowMs: number = Date.now()): boolean {
  try {
    if (storage.getItem(TUTORIAL_DONE_KEY) !== null) return true;
  } catch {
    return false;
  }
  const backups = (): boolean => slotNumbers().some((n) => {
    try {
      return textTutorialDone(storage.getItem(slotBackupKey(n)));
    } catch {
      return false;
    }
  });
  const done = allSlotSummaries(storage).some((s) => s.state === 'ok' && s.tutorialDone === true) || backups();
  if (done) markTutorialDoneHere(storage, nowMs);
  return done;
}
