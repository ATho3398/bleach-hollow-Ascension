// 사라진 초월자 되살리기 (GDD 12-4): 합체 직후 캐릭터를 바꾸고 다시 켜면 초월자 트랙이 버려지던 버그로 도감·합체 기록만 남은 세이브를 고친다.
// 근거가 있는 것만 되살린다. 근거 순서: ① 기기 백업에 남은 그 초월자 트랙 ② 기기 백업에 남은 합체 직전 두 캐릭터(합체 때 자동 백업) ③ 세이브의 합체 기록(단계·진화체·노력치 합·환생 수).
import { tryGetTranscendent } from './data/transcendents';
import { allTracks, carryWeapons, characterTracks, inheritTranscendentTrack, migrateSave, raiseFromFusionRecord, summaryOf, TRACK_KEYS, type SaveData, type StorageLike, type TrackData } from './game';
import type { FusionRecord } from './engine/runLog';
import { parseSaveText } from './saveCodec';
import { readRescues, rescueTextKey, slotBackupKey, slotNumbers } from './saveSlots';

export type RestoreSource = 'track' | 'parents' | 'record';
export interface RestoredTranscendent {
  id: string;
  source: RestoreSource;
}

/** 도감에 있고 합체 기록도 있는데 트랙이 없는 초월자의 합체 기록들. 못 읽어 따로 둔 트랙(stranded)이 있으면 그쪽을 기다린다 */
export function lostTranscendents(save: SaveData): FusionRecord[] {
  const have = new Set<unknown>([...allTracks(save).map((t) => t.transcendentId), ...(save.stranded ?? []).map((x) => x.track.transcendentId)]);
  return save.slotLog.fusions.filter((f) => !have.has(f.transcendentId) && !!tryGetTranscendent(f.transcendentId) && save.transcendentDex.some((d) => d.id === f.transcendentId && d.at === f.at));
}

const trackOnly = (t: TrackData): Omit<TrackData, 'parkedAt'> => Object.fromEntries(TRACK_KEYS.map((k) => [k, t[k]])) as unknown as Omit<TrackData, 'parkedAt'>;

/** 이 기기에 남은 다른 판들 (슬롯 백업 → 계정 바꾸기 백업). 읽을 수 없는 것은 건너뛴다 */
function* otherCopies(storage: StorageLike): Generator<SaveData> {
  const keys = [...slotNumbers().map(slotBackupKey), ...readRescues(storage).flatMap((r) => r.slots.map((x) => rescueTextKey(r.id, x)))];
  for (const key of keys) {
    let copy: SaveData | null = null;
    try {
      const text = storage.getItem(key);
      copy = text ? migrateSave(parseSaveText(text, false, storage)) : null;
    } catch {
      copy = null;
    }
    if (copy) yield copy;
  }
}

/** 사라진 초월자를 쉬는 트랙으로 되살린다. 되살린 것이 없으면 빈 목록 (부른 쪽이 저장한다) */
export function restoreLostTranscendents(save: SaveData, storage: StorageLike | null, nowMs: number = Date.now()): RestoredTranscendent[] {
  const lost = lostTranscendents(save);
  if (lost.length === 0) return [];
  const copies = storage ? [...otherCopies(storage)] : [];
  const out: RestoredTranscendent[] = [];
  for (const rec of lost) {
    const def = tryGetTranscendent(rec.transcendentId)!;
    let track: Omit<TrackData, 'parkedAt'> | null = null;
    let source: RestoreSource = 'track';
    for (const c of copies) {
      const same = c.otherTracks.concat(c as unknown as TrackData).filter((t) => t.transcendentId === def.id && t.runLog.transcendence?.at === rec.at);
      const best = same[0];
      if (!best || (track && track.runLog.runs.length >= best.runLog.runs.length)) continue;
      track = trackOnly(best);
    }
    if (!track) {
      const parents = copies.map((c) => characterTracks(c)).find((chars) => JSON.stringify(chars.map(summaryOf)) === JSON.stringify(rec.characters));
      if (parents) {
        source = 'parents';
        track = inheritTranscendentTrack(parents, def, rec.index, rec.at);
        carryWeapons(track, parents); // 합체로 사라진 두 캐릭터의 무기 (GDD 12-4)
      }
    }
    if (!track) {
      if (!Array.isArray(rec.characters) || rec.characters.length === 0) continue; // 근거가 없으면 만들지 않는다
      source = 'record';
      track = inheritTranscendentTrack(characterTracks(save), def, rec.index, rec.at, true);
      raiseFromFusionRecord(track, rec);
    }
    save.otherTracks.push({ ...track, parkedAt: nowMs });
    out.push({ id: def.id, source });
  }
  return out;
}
