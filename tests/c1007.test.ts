// C.1007: 등급 도전 = 4단계 + 이번 생 해방 클리어 · 해방 없는 진화체의 구상화 · 시작 화면 첫 선택 · 내 전투력 줄 (GDD 11-1·11-2·8-5)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { FACTIONS, getFaction } from '../src/data/factions';
import { FORM_TABLE } from '../src/data/evolution';
import { RANK_HOLDERS } from '../src/data/ranks';
import { TITLES } from '../src/data/titles';
import { createCombat, type CombatState } from '../src/engine/combat';
import { rankOf } from '../src/engine/rank';
import { hasUniqueLiberation } from '../src/engine/evolution';
import { guidePending } from '../src/engine/tutorial';
import {
  ascensionAccess, beginRankBattle, checkUnlocks, loadSave, newSaveData, performRebirth, rankChallenge, rankRematchable, recordAscension, recordRankBattle, resumeRankBattle, writeSave, type SaveData,
} from '../src/game';
import { ascensionTexts, ascensionUnlockText } from '../src/ui/labels';

const fight = (status: 'won' | 'lost'): CombatState => { const s = createCombat(7, { enemy: RANK_HOLDERS[9]! }); s.status = status; return s; };
const body = (fid: string, formId: string): SaveData => { const s = newSaveData(fid, 0); Object.assign(s.evolution, { tierIndex: 3, formId, formHistory: [formId] }); return s; };
const memory = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };

describe('등급 도전 해금 (GDD 11-1)', () => {
  it('두 종족 모두: 4단계 미성공 = 잠김, 져도 잠김, 성공 = 열림(안내 카드도 이때)', () => {
    for (const f of FACTIONS) {
      const s = body(f.id, 't4:fire:physical');
      checkUnlocks(s, 1);
      expect(s.shared.unlocks.rankBattle).toBeUndefined();
      expect(rankChallenge(s)).toEqual({ ok: false, reason: 'locked' });
      recordAscension(s, fight('lost'), 2);
      expect(rankChallenge(s)).toEqual({ ok: false, reason: 'locked' });
      recordAscension(s, fight('won'), 3);
      expect(rankChallenge(s)).toMatchObject({ ok: true, targetRank: 10 });
      expect(s.shared.unlocks.rankBattle).toBe(3);
      expect(guidePending(s.help, 'unlock-rank')).toBe(true);
    }
  });
  it('모든 4단계 진화체가 구상화·아란칼화에 도전할 수 있고 깨면 열린다 (해방 없는 둔도·정심, 호로 실패형 포함)', () => {
    for (const f of FACTIONS) for (const form of FORM_TABLE.filter((x) => x.tier === 4)) {
      const s = body(f.id, form.id);
      expect(ascensionAccess(s), `${f.id} ${form.id}`).toEqual({ ok: true });
      recordAscension(s, fight('won'), 1);
      expect(rankChallenge(s).ok, `${f.id} ${form.id}`).toBe(true);
    }
    expect(hasUniqueLiberation({ ascended: true, formId: 'h4:fail' }, 'shinigami')).toBe(false); // 깨도 만해는 안 생긴다
  });
  it('옛 세이브: 미성공이어도 번호·최고 기록·전적·칭호가 그대로, 도전·재도전만 잠긴다', () => {
    const s = body('hollow', 't4:fire:physical');
    s.evolution.ascended = true;
    for (let i = 0; i < 3; i++) recordRankBattle(s, fight('won'), 10 + i);
    delete s.evolution.ascended;
    const st = memory();
    writeSave(st, s);
    const m = loadSave(st)!;
    expect(rankOf(m.rank)).toBe(8);
    expect(m.rank).toEqual(s.rank);
    expect(m.titles.map((t) => t.titleId)).toEqual(expect.arrayContaining(['rank-1', 'rank-no9', 'rank-no8']));
    expect(rankChallenge(m)).toEqual({ ok: false, reason: 'locked' });
    expect(rankRematchable(m, 9)).toBe(false);
    recordAscension(m, fight('won'), 30);
    expect(rankChallenge(m)).toMatchObject({ ok: true, targetRank: 7 });
    expect(rankRematchable(m, 9)).toBe(true);
  });
  it('환생하면 다시 잠기고, 4단계에 올라도 해방을 다시 깨야 열린다', () => {
    const s = body('shinigami', 't4:fire:physical');
    recordAscension(s, fight('won'), 1);
    recordRankBattle(s, fight('won'), 2);
    expect(performRebirth(s, 3).ok).toBe(true);
    Object.assign(s.evolution, { tierIndex: 3, formId: 't4:fire:physical' });
    expect(rankChallenge(s)).toEqual({ ok: false, reason: 'locked' });
    expect(rankRematchable(s, 10)).toBe(false);
    expect(s.rank.history.best).toBe(10);
    recordAscension(s, fight('won'), 4);
    expect(rankChallenge(s).ok).toBe(true);
  });
  it('싸우던 도전이 잠겨 버리면: 패배로 치지 않고 쓴 소모품을 돌려준다', () => {
    const s = body('hollow', 't4:fire:physical');
    s.shared.items = { 'heal-patch': 4 };
    s.shared.battleItem = 'heal-patch';
    beginRankBattle(s, RANK_HOLDERS[9]!.id, 5);
    s.shared.items['heal-patch'] = 3;
    expect(resumeRankBattle(s)).toBeNull();
    expect(s.shared.items['heal-patch']).toBe(4);
    expect(s.rank.pending).toBeUndefined();
    expect(s.rank.losses).toBe(0);
  });
});

describe('해방 없는 진화체의 글', () => {
  it('데이터로 판정: 둔도·정심은 만해를 쓸 수 있다고 하지 않는다, 나머지는 그대로', () => {
    const S = getFaction('shinigami');
    for (const id of ['h4:fail', 'h4:stable']) {
      const t = ascensionTexts(S, id);
      expect([t.desc, t.card, ...t.complete].join(' ')).not.toContain('쓸 수 있');
      expect(t.complete).toEqual(S.ascension.noRelease.completeText);
      expect(ascensionUnlockText(S, id)).toBe('');
    }
    expect(ascensionTexts(S, 't4:water:mixed').complete).toEqual(S.ascension.completeText);
    expect(ascensionTexts(getFaction('hollow'), 'h4:fail').complete).toEqual(getFaction('hollow').ascension.completeText);
  });
});

describe('글·화면', () => {
  it('고증 글자', () => {
    expect(TITLES.find((t) => t.id === 'tag-3')!.name).toEqual({ hollow: '세군다 에타파' });
    const raw = FACTIONS.map((f) => JSON.stringify(f)).join('');
    for (const bad of ['파도 2 백뢰', '웨코문도 바깥', '소울 소사이어티 바깥']) expect(raw).not.toContain(bad);
    expect(raw).toContain('파도 4 백뢰');
  });
  it('해금 표 = 해방 클리어, 시작 화면 첫 선택·내 전투력 줄 배선', () => {
    expect(BALANCE.provisional.unlocks.rankBattle).toEqual({ ascended: true });
    expect(readFileSync('src/ui/startView.ts', 'utf8')).toContain("if (summaries.every((x) => x.state === 'empty')) fresh.dataset.devStart = '';");
    expect(readFileSync('src/ui/rankView.ts', 'utf8')).toContain('recPowerVsLine(myPower, holderRA(foe).R)');
  });
});
