// 코드 점검 2026-12-22: 원정 밖 전투의 정산 시점(U2) · 번호 쟁탈전 도중 껐다 켜기(E4)
import { describe, expect, it } from 'vitest';
import { createCombat } from '../src/engine/combat';
import { RANK_HOLDERS } from '../src/data/ranks';
import { holderEnemy } from '../src/engine/rank';
import { beginRankBattle, loadSave, newSaveData, rankChallenge, recordRankBattle, resumeRankBattle, writeSave, type SaveData } from '../src/game';
import { uiSource } from './helpers/uiSource';
import { settleOnce } from '../src/ui/settleOnce';

function fighter(): SaveData {
  const s = newSaveData('hollow', 0);
  Object.assign(s.evolution, { tierIndex: 3, ascended: true }); // 등급전 해금 = 해방 클리어 (C.1007)
  s.shared.items = { 'heal-patch': 4 };
  s.shared.battleItem = 'heal-patch';
  return s;
}
const foeOf = (s: SaveData): string => { const c = rankChallenge(s); if (!c.ok) throw new Error('도전 불가'); return c.opponentId; };
const lostTo = (s: SaveData, id: string, seed: number) => {
  const c = createCombat(seed, { enemy: holderEnemy(RANK_HOLDERS.find((h) => h.id === id)!), params: {} });
  c.status = 'lost';
  return recordRankBattle(s, c, 5);
};

describe('판정 순간 정산 (U2)', () => {
  it('판정·[결과 보기]·연타가 모두 불러도 한 번만, 결과는 같은 것', () => {
    let gold = 0;
    const settle = settleOnce((s: { win: boolean }) => { if (s.win) gold += 100; return { gold }; });
    const a = { win: true };
    const first = settle(a);
    expect(settle(a)).toBe(first);
    expect(settle(a)).toBe(first);
    expect(gold).toBe(100);
    settle({ win: true }); // 다음 판은 따로
    expect(gold).toBe(200);
  });
  it('정산 결과가 null(다음 판이 있음)이어도 다시 돌지 않는다', () => {
    let n = 0;
    const settle = settleOnce(() => { n++; return null; });
    const a = {};
    settle(a); settle(a);
    expect(n).toBe(1);
  });
  it('결과를 저장하는 전투 화면은 모두 판정 순간(onDecided)에 정산한다', () => {
    const src = uiSource('app');
    for (const rec of ['recordSpecialBattle(s0, st)', 'recordTowerBattle(s0, f, done)', 'recordRankBattle(s0, done', 'recordTrialBattle(s0, done']) {
      const i = src.indexOf(rec);
      expect(i, rec).toBeGreaterThan(0);
      expect(src.lastIndexOf('settleOnce(', i), rec).toBeGreaterThan(i - 260);
      expect(src.indexOf('onDecided:', i), rec).toBeLessThan(i + 2600);
      expect(src.indexOf(rec, i + 1), rec).toBe(-1);
    }
  });
});

describe('번호 쟁탈전 도중 껐다 켜기 (E4, GDD 7-14·11-2)', () => {
  it('저장을 오가도 같은 상대·같은 시드, 소모품은 들어가기 직전 개수로', () => {
    const s = fighter();
    const id = foeOf(s);
    expect(beginRankBattle(s, id, 1234)).toBe(1234);
    s.shared.items['heal-patch'] = 3; // 전투 중 하나 썼다
    const mem = new Map<string, string>();
    const store = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
    writeSave(store as never, s, 'k');
    const t = loadSave(store as never, 'k')!;
    expect(resumeRankBattle(t)).toBe(id);
    expect(t.shared.items['heal-patch']).toBe(4);
    expect(t.runLog.battleRestarts).toHaveLength(1);
    expect(beginRankBattle(t, id, 999)).toBe(1234); // 시드를 다시 굴리지 못한다
  });
  it('끝난 도전은 표시가 없다 — 다음 도전은 새 시드', () => {
    const s = fighter();
    const id = foeOf(s);
    beginRankBattle(s, id, 1);
    lostTo(s, id, 1);
    expect(s.rank.pending).toBeUndefined();
    expect(resumeRankBattle(s)).toBeNull();
  });
  it('사망했거나 더는 도전할 수 없는 상대면 표시를 지운다', () => {
    const s = fighter();
    beginRankBattle(s, foeOf(s), 1);
    s.nest.dead = true;
    expect(resumeRankBattle(s)).toBeNull();
    expect(s.rank.pending).toBeUndefined();
    s.nest.dead = false;
    s.rank.pending = { opponentId: RANK_HOLDERS[0]!.id, seed: 1, itemId: null, itemCount: 0 };
    expect(resumeRankBattle(s)).toBeNull();
  });
});
