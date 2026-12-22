// 3차 검수 치명 2건: 합체 직후 다시 켜면 초월자가 사라짐 · 우라하라 첫 안내 도중 떠나면 잠김
import { uiSource } from './helpers/uiSource';
import { describe, expect, it } from 'vitest';
import { FACTIONS } from '../src/data/factions';
import { FORM_TABLE } from '../src/data/evolution';
import { HOGYOKU_TRACK_IDS } from '../src/engine/transcend';
import { wandererStayMs } from '../src/engine/wanderer';
import {
  allTracks, checkTrackOpen, developHogyoku, expireWanderer, holdWanderer, loadSave, meetWanderer, newSaveData, performFusion, switchTrack, syncTrackFormMain, trackIdOf,
  wandererHere, writeSave, type SaveData, type StorageLike,
} from '../src/game';
import { slotBackupKey, slotKey, stashSlot } from '../src/saveSlots';
import { lostTranscendents, restoreLostTranscendents } from '../src/transcendRestore';
import { clearStory } from './helpers/storyClear';

function mem(): StorageLike & { m: Map<string, string>; removeItem(k: string): void } {
  const m = new Map<string, string>();
  return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}
const formsOf = (_fid: string) => FORM_TABLE.filter((f) => f.tier === 4 );

let ready: string | null = null;
/** 합체 조건을 채운 세이브 (진화체만 갈아 끼운다) */
function fusionReady(a: string, b: string): SaveData {
  if (!ready) {
    const s = newSaveData('hollow', 1000);
    clearStory(s);
    checkTrackOpen(s, 2000);
    clearStory(s, FACTIONS.find((f) => f.id !== 'hollow')!.id);
    for (const t of allTracks(s)) {
      t.evolution.tierIndex = 3;
      t.rank.ladder = ['player', ...t.rank.ladder.filter((x) => x !== 'player')];
      t.rank.history.everRanked = true;
    }
    checkTrackOpen(s, 3000);
    s.shared.soulCrystals += 5000;
    s.shared.hogyokuShards += 5000;
    s.shared.resonanceEssence += 5000;
    for (const t of HOGYOKU_TRACK_IDS) while (developHogyoku(s, t, 3500)) { /* 50강까지 */ }
    ready = JSON.stringify(s);
  }
  const s = JSON.parse(ready) as SaveData;
  allTracks(s).forEach((t, i) => {
    const id = i === 0 ? a : b;
    t.evolution.formId = id;
    t.evolution.formHistory = [id];
    t.evolution.ev.atk = 100 + i;
    t.build.owned = i === 0 ? ['t-fire-a'] : ['t-water-a'];
    t.build.slots = [null, i === 0 ? 't-fire-a' : 't-water-a', null];
    Object.assign(t.evolution.abilities!, { slots: 2, tier4Ever: true });
    syncTrackFormMain(t);
  });
  return s;
}
const [fa, fb] = ['hollow', FACTIONS.find((f) => f.id !== 'hollow')!.id] as const;

describe('합체 → 캐릭터 변경 → 다시 켜기', () => {
  it('4단계 조합 전부 초월자가 그대로 남는다', () => {
    const lost: string[] = [];
    let n = 0;
    for (const a of formsOf(fa)) for (const b of formsOf(fb)) {
      n++;
      const s = fusionReady(a.id, b.id);
      const r = performFusion(s, 5000);
      if (!r.ok) throw new Error(`${a.id}+${b.id}: ${r.missing.join()}`);
      const id = trackIdOf(s);
      const before = JSON.stringify([s.build, s.evolution.basis?.builds]);
      expect(switchTrack(s, fa, 6000)).toBe(true);
      const st = mem();
      writeSave(st, s, slotKey(1));
      const back = loadSave(st, slotKey(1))!;
      const t = back.otherTracks.find((x) => trackIdOf(x) === id);
      if (!t || JSON.stringify([t.build, t.evolution.basis?.builds]) !== before) lost.push(`${a.id}+${b.id}`);
    }
    expect(n).toBeGreaterThanOrEqual(784);
    expect(lost).toEqual([]);
  }, 120_000);
});

const pair = (): [string, string] => [formsOf(fa)[0]!.id, formsOf(fb)[0]!.id];
/** 합체한 뒤 초월자 트랙만 사라진 세이브 */
function broken(st: StorageLike | null): { s: SaveData; id: string; full: string } {
  const s = fusionReady(...pair());
  if (st) {
    writeSave(st, s, slotKey(1));
    stashSlot(st, 1, 'overwrite');
  }
  const r = performFusion(s, 5000);
  if (!r.ok) throw new Error('합체 실패');
  const full = JSON.stringify([s.build, s.evolution, s.runLog.transcendence]);
  switchTrack(s, fa, 6000);
  s.otherTracks = s.otherTracks.filter((t) => !t.transcendentId);
  return { s, id: r.def.id, full };
}

describe('이미 잃은 초월자 되살리기 — 근거가 있을 때만', () => {
  it('합체 직전 자동 백업이 있으면 합체 때와 똑같이', () => {
    const st = mem();
    const { s, id, full } = broken(st);
    expect(restoreLostTranscendents(s, st)).toEqual([{ id, source: 'parents' }]);
    const t = s.otherTracks.find((x) => x.transcendentId === id)!;
    expect(JSON.stringify([t.build, t.evolution, t.runLog.transcendence])).toBe(full);
    expect(restoreLostTranscendents(s, st)).toEqual([]);
  });
  it('백업에 초월자 트랙이 남아 있으면 그대로', () => {
    const st = mem();
    const s = fusionReady(...pair());
    performFusion(s, 5000);
    s.evolution.ev.hp = 77;
    writeSave(st, s, slotBackupKey(2));
    const { s: gone, id } = broken(null);
    expect(restoreLostTranscendents(gone, st)).toEqual([{ id, source: 'track' }]);
    expect(gone.otherTracks.find((x) => x.transcendentId === id)!.evolution.ev.hp).toBe(77);
  });
  it('백업이 없으면 합체 기록으로 (단계·진화체·노력치 합), 저장 왕복', () => {
    const { s, id } = broken(null);
    expect(restoreLostTranscendents(s, mem())).toEqual([{ id, source: 'record' }]);
    const st = mem();
    writeSave(st, s, slotKey(1));
    const t = loadSave(st, slotKey(1))!.otherTracks.find((x) => x.transcendentId === id)!;
    expect(t.evolution.tierIndex).toBe(3);
    expect(pair()).toContain(t.evolution.formId);
  });
  it('합체 기록이 없거나 도감에 없으면 만들지 않는다', () => {
    const a = broken(null).s;
    a.slotLog.fusions = [];
    expect(restoreLostTranscendents(a, mem())).toEqual([]);
    const b = broken(null).s;
    b.transcendentDex = [];
    expect(lostTranscendents(b)).toEqual([]);
  });
});

describe('못 읽는 쉬는 트랙은 버리지 않는다', () => {
  it('원문을 남기고, 읽을 수 있게 되면 되돌린다', () => {
    const s = fusionReady(...pair());
    const st = mem();
    const other = s.otherTracks[0]!;
    const nest = other.nest;
    delete (other as { nest?: unknown }).nest;
    writeSave(st, s, slotKey(1));
    const back = loadSave(st, slotKey(1))!;
    expect(back.stranded).toHaveLength(1);
    back.otherTracks = []; // 새 빈 트랙이 대신 열리지 않은 때
    back.stranded![0]!.track.nest = nest;
    writeSave(st, back, slotKey(1));
    const again = loadSave(st, slotKey(1))!;
    expect(again.stranded).toBeUndefined();
    expect(again.otherTracks.map((t) => t.evolution.formId)).toContain(other.evolution.formId);
  });
});

describe('우라하라 첫 안내', () => {
  const visit = () => {
    const s = newSaveData('hollow', 1);
    meetWanderer(s, { seed: 1, runId: 1 }, { lap: 1, cell: 3, at: 1000 });
    return s;
  };
  it('멈춘 동안은 떠나지 않고, 남은 시간이 그대로다', () => {
    const s = visit();
    const from = 1000 + wandererStayMs() - 5000;
    holdWanderer(s, from, from + 3_600_000);
    expect(expireWanderer(s, from + 3_600_000)).toBe(false);
    expect(wandererHere(s, from + 3_600_000 + 4999)).toBe(true);
    expect(wandererHere(s, from + 3_600_000 + 5000)).toBe(false);
  });
  it('이미 떠난 방문은 되살리지 않는다', () => {
    const s = visit();
    const gone = 1000 + wandererStayMs();
    holdWanderer(s, gone, gone + 10);
    expect(wandererHere(s, gone + 10)).toBe(false);
  });
  it('안내에 [건너뛰기]가 있고, 상인이 없으면 이동 장도 끝난다 (연결)', () => {
    const src = uiSource('app');
    const fn = src.slice(src.indexOf('function runWandererGuide'), src.indexOf('function runGearGuide'));
    expect(fn).toContain('skip: true');
    expect(fn).toMatch(/done: \(\) => nav\.top\?\.id === 'wanderer' \|\| !here\(\)/);
  });
  it('월드맵·시장은 안내 중 멈춘 시간을 먼저 반영하고 그린다 (남은 시간이 1초 아래여도 우라하라가 빠지지 않게)', () => {
    const src = uiSource('app');
    expect(src).toMatch(/open\('market', \(\) => \{ (ctx\.)?holdForGuide\(\); render\(\); \}\)/);
    expect(src).toMatch(/(ctx\.)?holdForGuide\(\);\n\s+worldMapView\(/);
  });
});
