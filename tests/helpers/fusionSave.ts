// 합체 직전 세이브 (c429 와 같은 몸): 두 캐릭터 4단계·1위, 공명·붕옥 100%
import { FACTIONS } from '../../src/data/factions';
import { HOGYOKU_TRACK_IDS } from '../../src/engine/transcend';
import { allTracks, checkTrackOpen, developHogyoku, newSaveData, type SaveData, type TrackKey } from '../../src/game';
import { clearStory } from './storyClear';

const other = (fid: string) => FACTIONS.find((f) => f.id !== fid)!.id;

function toFinal(t: Pick<SaveData, TrackKey>, formId: string, ev: SaveData['evolution']['ev']): void {
  const e = t.evolution;
  e.tierIndex = 3;
  e.formHistory = ['t2:base', 't3:fire', formId];
  e.formId = formId;
  e.ev = { ...ev };
}
function makeTop(t: Pick<SaveData, TrackKey>): void {
  t.rank.ladder = ['player', ...t.rank.ladder.filter((x) => x !== 'player')];
  t.rank.history.everRanked = true;
}
function developAll(s: SaveData): void {
  s.shared.soulCrystals += 5000;
  s.shared.hogyokuShards += 5000;
  s.shared.resonanceEssence += 5000;
  for (const t of HOGYOKU_TRACK_IDS) while (developHogyoku(s, t, 3500)) { /* 50강까지 */ }
}
/** 두 캐릭터 모두 4단계·1위, 공명·개발 100% — 능력치·블록·특성·속성 강화가 서로 다른 세이브 */
export function fusionReady(): SaveData {
  const s = newSaveData('hollow', 1000);
  toFinal(s, 't4:fire:physical', { hp: 40, atk: 10, int: 0, def: 5, spr: 0, aspd: 0, bspd: 0 });
  s.build.owned = ['t-fire-a', 't-water-b'];
  s.build.slots = ['t-fire-a', null, null];
  s.build.enhance = { fire: 30, water: 2 };
  s.evolution.abilities!.owned = { 'el:fire': 1 };
  s.rebirth.count = 1;
  s.tower.best = 4;
  s.nest.bond = 20;
  clearStory(s);
  checkTrackOpen(s, 2000);
  const o = s.otherTracks[0]!;
  toFinal(o, 't4:water:special', { hp: 5, atk: 30, int: 12, def: 0, spr: 0, aspd: 8, bspd: 0 });
  o.build.owned = ['t-water-a', 't-water-b'];
  o.build.slots = ['t-water-a', 't-water-b', null];
  o.build.enhance = { fire: 10, water: 50 };
  o.evolution.abilities!.owned = { 'el:water': 2, 'el:fire': 3 };
  o.rebirth.count = 2;
  o.tower.best = 7;
  o.nest.bond = 35;
  for (const t of allTracks(s)) makeTop(t);
  clearStory(s, other('hollow'));
  checkTrackOpen(s, 3000);
  developAll(s);
  return s;
}
