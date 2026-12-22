// 히든 칭호 정식 조건 + 이긴 번호 재도전 (GDD 11-1·11-3 v6.663, 사용자 2026-12-22 — 값은 provisional)
// 칭호마다: 정확히 채우면 열림 / 하나라도 빠지면 안 열림 / 환생 3번 뒤에도 가능
import { BOSS_RUSH, bossRushDisplayName } from '../src/data/bossRush';
import { rematchHolder } from '../src/engine/rank';
import { wearTitle, wornTitle } from '../src/titleWear';
import { describe, expect, it } from 'vitest';
import { RANK_HOLDERS } from '../src/data/ranks';
import { TITLES, parseTitle, splitTitleId, titleConditionText, titleName, titlesForFaction } from '../src/data/titles';
import type { TitleCondition } from '../src/data/schema';
import { createCombat, type CombatState } from '../src/engine/combat';
import { evCapFilled, evCapsOf } from '../src/engine/evolution';
import { STAT_IDS } from '../src/data/schema';
import { addTitleCounts, checkCondition, leafKey } from '../src/engine/titles';
import { emptyRunLog, type AbsorbRecord, type BattleRecord, type RunRecord, type SpecialRunRecord } from '../src/engine/runLog';
import { rankOf } from '../src/engine/rank';
import {
  allTracks, characterTracks, checkTitles, checkTrackOpen, developHogyoku, fusionGate, migrateSave, newSaveData, performFusion, performRebirth, performRevive, rankChallenge, rankRematchable,
  beginRankBattle, recordRankBattle, resumeRankBattle, SAVE_FORMAT_VERSION, settleSpecialRun, type SaveData,
} from '../src/game';
import { HOGYOKU_TRACK_IDS } from '../src/engine/transcend';
import { titleCellView } from '../src/ui/titleDexView';
import { clearStory } from './helpers/storyClear';

const T4 = { tierIndex: 3, formId: 't4:fire:physical', formHistory: ['t2:base', 't3:fire', 't4:fire:physical'] };
const char = (fid: string): SaveData => { const s = newSaveData(fid, 0); Object.assign(s.evolution, structuredClone(T4)); return s; };
const battle = (o: Partial<BattleRecord>): BattleRecord => ({ won: true, enemyClass: 'normal', durationSeconds: 5, blocksByChain: [0, 0, 0], guardSuccesses: 0, liberationUsed: false, ...o }) as BattleRecord;
const run = (o: Partial<RunRecord>): RunRecord => ({ runId: 1, laps: 1, outcome: 'returned', endReason: 'returned', ...o }) as RunRecord;
const absorb = (element: string): AbsorbRecord => ({ absorbed: true, element }) as AbsorbRecord;
const boss = (o: Partial<SpecialRunRecord>, seconds = 5): SpecialRunRecord => ({ at: 1, mode: 'boss', target: 'br-byakuya', star: 1, won: true, quit: false, battles: [{ enemyId: 'x', won: true, durationSeconds: seconds, startHp: 1 }], ...o }) as SpecialRunRecord;
const evo = (toFormId: string) => ({ fromTier: 3, toTier: 4, fromFormId: null, toFormId, formId: toFormId, at: 1 }) as unknown as SaveData['runLog']['tiers']['evolutions'][number];
const fight = (status: 'won' | 'lost', o: Partial<CombatState> = {}): CombatState => Object.assign(createCombat(42, { enemy: RANK_HOLDERS[7]! }), { status }, o);
const wearHaori = (s: SaveData): void => {
  s.shared.gear.items.push({ uid: 'haori', kind: 'armor', grade: 'legendary', star: 1, lines: [], legend: 'lg-captain-haori' } as unknown as SaveData['shared']['gear']['items'][number]);
  s.shared.gear.equipped.armor = 'haori' as never;
};
const fillEv = (s: SaveData, short = 0): void => {
  const cap = evCapsOf(s.evolution);
  let left = cap.total - short;
  for (const k of STAT_IDS) { const v = Math.min(left, cap.perStatOf[k]); s.evolution.ev[k] = v; left -= v; }
};
const ranks = TITLES.filter((t) => t.kind === 'rank').map((t) => t.id);
const own = (s: SaveData, ids: string[]): void => { for (const id of ids) s.titles.push({ titleId: id, at: 1, trigger: 'rank', seen: true, snapshot: { factionId: s.factionId } } as SaveData['titles'][number]); };
const got = (s: SaveData, id: string): boolean => { checkTitles(s, 'load', 9); return s.titles.some((t) => t.titleId === id); };
const rebirth3 = (s: SaveData): void => { for (let i = 0; i < 3; i++) { Object.assign(s.evolution, structuredClone(T4)); expect(performRebirth(s, 100 + i).ok).toBe(true); } Object.assign(s.evolution, structuredClone(T4)); };
const ELS = ['normal', 'water', 'fire', 'earth', 'thunder', 'blood', 'poison'];

interface Case { id: string; faction: string; name: string; full: (s: SaveData) => void; missing: Record<string, (s: SaveData) => void> }
const CASES: Case[] = [
  { id: 'hidden-rank-1', faction: 'hollow', name: '에스파다 0번',
    full: (s) => s.runLog.specialRuns.push(boss({ title: 'rank-1' })),
    missing: {
      '칭호 없이': (s) => s.runLog.specialRuns.push(boss({})),
      '다른 칭호': (s) => s.runLog.specialRuns.push(boss({ title: 'rank-4' })),
      '다른 보스': (s) => s.runLog.specialRuns.push(boss({ title: 'rank-1', target: 'br-grandfisher' })),
      '짐': (s) => s.runLog.specialRuns.push(boss({ title: 'rank-1', won: false })),
      '연습': (s) => s.runLog.specialRuns.push(boss({ title: 'rank-1', practice: true })),
    } },
  { id: 'hidden-rank-2', faction: 'hollow', name: '웨코문도의 왕',
    full: (s) => s.runLog.runs.push(run({ title: 'rank-no2', stageMode: 'endless', laps: 6 })),
    missing: {
      '6바퀴째에 짐': (s) => s.runLog.runs.push(run({ title: 'rank-no2', stageMode: 'endless', laps: 6, outcome: 'defeated', endReason: 'battle-lost' })),
      '5바퀴': (s) => s.runLog.runs.push(run({ title: 'rank-no2', stageMode: 'endless', laps: 5 })),
      '두 모험 3바퀴씩': (s) => s.runLog.runs.push(...[1, 2].map(() => run({ title: 'rank-no2', stageMode: 'endless', laps: 3 }))),
      '칭호 없이': (s) => s.runLog.runs.push(run({ stageMode: 'endless', laps: 6 })),
      '무한 모험 아님': (s) => s.runLog.runs.push(run({ title: 'rank-no2', laps: 6 })),
    } },
  { id: 'hidden-rank-3', faction: 'hollow', name: '에스파다 No.100',
    full: (s) => { rebirth3(s); s.rank.history.best = 8; recordRankBattle(s, fight('won'), 1000, false, 8); },
    missing: {
      '환생 전': (s) => { s.rank.history.best = 8; recordRankBattle(s, fight('won'), 1000, false, 8); },
      '짐': (s) => { rebirth3(s); s.rank.history.best = 8; recordRankBattle(s, fight('lost'), 1000, false, 8); },
      '9번': (s) => { rebirth3(s); s.rank.history.best = 8; recordRankBattle(s, fight('won'), 1000, false, 9); },
    } },
  { id: 'tag-1', faction: 'hollow', name: '최초의 호로',
    full: (s) => s.runLog.tiers.evolutions.push(evo('h3:fail'), evo('h4:awakened')),
    missing: { '망한 것만': (s) => s.runLog.tiers.evolutions.push(evo('h3:fail')), '각성형만': (s) => s.runLog.tiers.evolutions.push(evo('h4:awakened')) } },
  { id: 'tag-2', faction: 'hollow', name: '모든 것을 먹은 자',
    full: (s) => s.runLog.absorbs.push(...ELS.flatMap((e) => Array.from({ length: 10 }, () => absorb(e)))),
    missing: Object.fromEntries(ELS.map((x) => [`${x} 9번`, (s: SaveData) => { s.runLog.absorbs.push(...ELS.flatMap((e) => Array.from({ length: e === x ? 9 : 10 }, () => absorb(e)))); }])) },
  { id: 'hidden-rank-1-shinigami', faction: 'shinigami', name: '총대장',
    full: (s) => { own(s, ranks); fillEv(s); wearHaori(s); },
    missing: {
      '칭호 하나 없음': (s) => { own(s, ranks.slice(1)); fillEv(s); wearHaori(s); },
      '노력치 1 모자람': (s) => { own(s, ranks); fillEv(s, 1); wearHaori(s); },
      '하오리 없음': (s) => { own(s, ranks); fillEv(s); },
      '하오리를 갖고만 있음': (s) => { own(s, ranks); fillEv(s); wearHaori(s); s.shared.gear.equipped.armor = null as never; },
      '3단계 상한': (s) => { own(s, ranks); Object.assign(s.evolution, { tierIndex: 2, formId: 't3:fire' }); fillEv(s); wearHaori(s); },
    } },
  { id: 'hidden-rank-2-shinigami', faction: 'shinigami', name: '0번대',
    full: (s) => (s.runLog.towerBattles ??= []).push({ won: true, floor: 50 } as never),
    missing: { '49층': (s) => (s.runLog.towerBattles ??= []).push({ won: true, floor: 49 } as never), '50층 짐': (s) => (s.runLog.towerBattles ??= []).push({ won: false, floor: 50 } as never) } },
  { id: 'hidden-rank-3-shinigami', faction: 'shinigami', name: '대귀도장',
    full: (s) => s.runLog.battles.push(battle({ blocksByChain: [200, 100, 300] }), battle({ won: false, blocksByChain: [100, 200, 0] })),
    missing: Object.fromEntries([0, 1, 2].map((i) => [`${i + 1}체인 299번`, (s: SaveData) => { const c = [300, 300, 300]; c[i] = 299; s.runLog.battles.push(battle({ blocksByChain: c as never })); }])) },
  { id: 'tag-1-shinigami', faction: 'shinigami', name: '은밀기동대장',
    full: (s) => s.runLog.specialRuns.push(boss({ evade: 0.2 }, 10)),
    missing: { '첫 보스': (s) => s.runLog.specialRuns.push(boss({ evade: 0.25, target: BOSS_RUSH[0]!.id }, 3)), '회피 19.9%': (s) => s.runLog.specialRuns.push(boss({ evade: 0.199 }, 5)), '10.1초': (s) => s.runLog.specialRuns.push(boss({ evade: 0.25 }, 10.1)), '회피 기록 없음(옛 기록)': (s) => s.runLog.specialRuns.push(boss({}, 3)) } },
  { id: 'tag-2-shinigami', faction: 'shinigami', name: '기술개발국장',
    full: (s) => (s.runLog.smith ??= []).push(...[1, 2, 3].map(() => ({ kind: 'craft', legend: 'lg-captain-haori' }) as never)),
    missing: { '2번': (s) => (s.runLog.smith ??= []).push(...[1, 2].map(() => ({ kind: 'craft', legend: 'lg-captain-haori' }) as never)), '설계도만': (s) => (s.runLog.smith ??= []).push(...[1, 2, 3].map(() => ({ kind: 'craft' }) as never)) } },
  { id: 'tag-3-shinigami', faction: 'shinigami', name: '켄파치',
    full: (s) => s.runLog.battles.push(...Array.from({ length: 5 }, () => battle({ enemyClass: 'rank' }))),
    missing: Object.fromEntries(([['4번', { won: false }], ['막기 1번', { guardSuccesses: 1 }], ['소모품', { itemUsed: 'x' }], ['해방', { liberationUsed: true }], ['진급 시험 아님', { enemyClass: 'boss' }]] as [string, object][])
      .map(([n, bad]) => [n, (s: SaveData) => { s.runLog.battles.push(...Array.from({ length: 4 }, () => battle({ enemyClass: 'rank' })), battle({ enemyClass: 'rank', ...bad } as never)); }])) },
];

describe('칭호별 조건', () => {
  for (const c of CASES) describe(`${c.name} (${c.id})`, () => {
    const def = TITLES.find((t) => t.id === c.id)!;
    it('이름·종족·임시 표시', () => {
      expect(titleName(def, c.faction)).toBe(c.name);
      expect(def).toMatchObject({ factions: [c.faction], hidden: true, provisional: true });
    });
    it('정확히 채우면 열린다', () => { const s = char(c.faction); expect(got(s, c.id)).toBe(false); c.full(s); expect(got(s, c.id)).toBe(true); });
    for (const [n, f] of Object.entries(c.missing)) it(`안 열림: ${n}`, () => { const s = char(c.faction); f(s); expect(got(s, c.id)).toBe(false); });
    it('환생 3번 뒤에도 딸 수 있고, 딴 뒤 환생·부활해도 남는다', () => {
      const s = char(c.faction);
      rebirth3(s);
      expect(got(s, c.id)).toBe(false);
      c.full(s);
      expect(got(s, c.id)).toBe(true);
      Object.assign(s.evolution, structuredClone(T4));
      performRebirth(s, 5000);
      s.nest.dead = true;
      performRevive(s, 6000);
      expect(s.titles.some((t) => t.titleId === c.id)).toBe(true);
    });
  });
  it('누계 칭호는 환생 전·후 기록이 이어진다', () => {
    const s = char('shinigami');
    s.runLog.battles.push(battle({ blocksByChain: [300, 300, 150] }));
    rebirth3(s);
    s.runLog.battles.push(battle({ blocksByChain: [0, 0, 150] }));
    expect(got(s, 'hidden-rank-3-shinigami')).toBe(true);
  });
  it('세군도 에타파: 보스가 정해지기 전에는 잠김, 보스 id 를 넣으면 이긴 뒤 해방 10번부터', () => {
    const s = char('hollow');
    s.hogyoku.tabOpen = true;
    s.runLog.battles.push(battle({ enemyId: 'some-boss' }), ...Array.from({ length: 30 }, () => battle({ liberationUses: 1 } as never)));
    expect(got(s, 'tag-3')).toBe(false);
    const c = (n: number): boolean => {
      const log = emptyRunLog();
      log.battles.push(battle({ liberationUses: 9 } as never), battle({ enemyId: 'some-boss' }), ...Array.from({ length: n }, () => battle({ liberationUses: 1 } as never)));
      return checkCondition({ type: 'liberationsAfterBoss', bossId: 'some-boss', min: 10 }, log);
    };
    expect([c(9), c(10)]).toEqual([false, true]);
    expect(checkCondition({ type: 'hogyokuOpen' }, emptyRunLog())).toBe(false);
  });
  it('노력치 상한: 계승분이 내림으로 조금 모자라 보여도 채운 것으로 친다', () => {
    const s = char('hollow');
    const cap = evCapsOf(s.evolution);
    s.evolution.carry = Object.fromEntries(STAT_IDS.map((k) => [k, Math.ceil(cap.total / STAT_IDS.length)])) as never;
    expect(evCapFilled(s.evolution)).toBe(true);
    s.evolution.carry = undefined;
    expect(evCapFilled(s.evolution)).toBe(false);
  });
});

describe('숨김 규칙과 데이터', () => {
  it('해금 전 히든은 이름·조건이 안 보이고, 모든 히든에 해금 뒤 보일 조건 한 줄이 있다', () => {
    for (const f of ['hollow', 'shinigami']) for (const d of titlesForFaction(f).filter((t) => t.hidden)) {
      expect(titleCellView(d, f, null)).toEqual({ locked: true, text: '?', sub: null });
      if (d.kind === 'hidden-rank' || /^tag-[123]/.test(d.id)) expect(titleConditionText(d, f)).toBeTruthy();
    }
  });
  it('모르는 보스·칭호·장비·번호는 데이터 오류', () => {
    const p = (condition: object) => () => parseTitle({ id: 'x', kind: 'tag', hidden: true, name: { '*': 'x' }, provisional: true, condition });
    expect(p({ type: 'bossRushWon', bossId: 'nope', min: 1 })).toThrow(/보스전/);
    expect(p({ type: 'gearWorn', legend: 'nope' })).toThrow(/전설/);
    expect(p({ type: 'rankNumberWon', number: 11, min: 1 })).toThrow(/number/);
    expect(p({ type: 'bossRushSwift', minEvade: 0.2, maxSeconds: 10, minBossOrder: 99, min: 1 })).toThrow(/순번/);
    expect(p({ type: 'liberationsAfterBoss', bossId: 'nope', min: 1 })).toThrow(/보스/);
  });
  it('해금 뒤 보이는 보스 이름 = 실제 최소 순번 보스 (순서가 바뀌면 글도 고친다)', () => {
    const d = TITLES.find((t) => t.condition?.type === 'bossRushSwift')!;
    const at = (d.condition as { minBossOrder: number }).minBossOrder;
    expect(titleConditionText(d, 'shinigami')).toContain(`${bossRushDisplayName(BOSS_RUSH[at - 1]!.id, 'shinigami').split(' ').at(-1)} 이후`);
  });
  it('leafKey 는 채울 횟수(min)를 빼서, 나중에 6바퀴를 7바퀴로 바꿔도 누계가 이어진다', () => {
    const k = (min: number) => leafKey({ type: 'endlessLapsCleared', min, title: 'rank-no2' });
    expect(k(6)).toBe(k(7));
    expect(k(6)).not.toBe(leafKey({ type: 'endlessLapsCleared', min: 6 }));
  });
});

describe('무한 모험 바퀴', () => {
  it('7바퀴째에 져도 마친 6바퀴는 센다', () => {
    const s = char('hollow');
    s.runLog.runs.push(run({ title: 'rank-no2', stageMode: 'endless', laps: 7, outcome: 'defeated', endReason: 'battle-lost' }));
    expect(got(s, 'hidden-rank-2')).toBe(true);
  });
});

describe('합체 뒤에도 누계가 이어진다', () => {
  const ready = (): SaveData => {
    const s = newSaveData('hollow', 1000);
    Object.assign(s.evolution, structuredClone(T4));
    clearStory(s);
    checkTrackOpen(s, 2000);
    Object.assign(s.otherTracks[0]!.evolution, structuredClone(T4));
    for (const t of allTracks(s)) { t.rank.ladder = ['player', ...t.rank.ladder.filter((x) => x !== 'player')]; t.rank.history.everRanked = true; }
    clearStory(s, s.otherTracks[0]!.factionId);
    checkTrackOpen(s, 3000);
    Object.assign(s.shared, { soulCrystals: 5000, hogyokuShards: 5000, resonanceEssence: 5000 });
    for (const t of HOGYOKU_TRACK_IDS) while (developHogyoku(s, t, 3500)) { /* 끝까지 */ }
    return s;
  };
  it('합체 전 절반 + 합체 뒤 절반 = 해금, 저장했다 불러와도 같다', () => {
    const s = ready();
    expect(fusionGate(s).ok).toBe(true);
    s.runLog.absorbs.push(...ELS.flatMap((e) => Array.from({ length: 6 }, () => absorb(e))));
    own(s, ['tag-1']);
    expect(performFusion(s, 5000).ok).toBe(true);
    expect(s.titles.some((t) => t.titleId === 'tag-1')).toBe(true);
    const l = migrateSave(JSON.parse(JSON.stringify(s)))!;
    expect(l.titleCounts).toEqual(s.titleCounts);
    expect(l.titleCounts.hollow![leafKey({ type: 'absorbCount', element: 'fire', min: 1 })]).toBe(6);
    const hollow = l.factionId === 'hollow' ? l : l.otherTracks.find((t) => t.factionId === 'hollow')!;
    hollow.runLog.absorbs.push(...ELS.flatMap((e) => Array.from({ length: 3 }, () => absorb(e))));
    l.factionId = 'hollow';
    expect(got(l, 'tag-2')).toBe(false);
    hollow.runLog.absorbs.push(...ELS.map(absorb));
    expect(got(l, 'tag-2')).toBe(true);
  });
  it('붕옥 완성: 합체할 때마다 두 캐릭터를 다시 키워 6종을 모두 모을 수 있다 (한 조합도 막히지 않는다)', () => {
    const s = ready();
    const forms = { physical: 't4:fire:physical', special: 't4:fire:special', mixed: 't4:fire:mixed' };
    for (const [i, [x, y]] of ([['physical', 'physical'], ['special', 'special'], ['mixed', 'mixed'], ['physical', 'special'], ['physical', 'mixed'], ['special', 'mixed']] as const).entries()) {
      expect(s.titles.some((t) => t.titleId === 'hogyoku-complete')).toBe(false);
      characterTracks(s).forEach((t, k) => {
        const formId = forms[k === 0 ? x : y];
        Object.assign(t.evolution, { tierIndex: 3, formId, formHistory: ['t2:base', 't3:fire', formId] });
        t.rank.ladder = ['player', ...t.rank.ladder.filter((q) => q !== 'player')];
        t.rank.history.everRanked = true;
      });
      Object.assign(s.shared, { soulCrystals: 9999, hogyokuShards: 9999, resonanceEssence: 9999 });
      for (const t of HOGYOKU_TRACK_IDS) while (developHogyoku(s, t, 3500)) { /* 끝까지 */ }
      expect(fusionGate(s).missing).toEqual([]);
      expect(performFusion(s, 5000 + i).ok).toBe(true);
    }
    expect(s.titles.some((t) => t.titleId === 'hogyoku-complete')).toBe(true);
  });
  it('한 모험 최고 바퀴는 더하지 않고 큰 쪽', () => {
    const c: TitleCondition = { type: 'endlessLapsCleared', min: 6 };
    const log = emptyRunLog();
    log.runs.push(run({ stageMode: 'endless', laps: 4 }));
    const def = [{ ...TITLES[0]!, condition: c }];
    const past = addTitleCounts(addTitleCounts({}, log, def), log, def);
    expect(past[leafKey(c)]).toBe(4);
    expect(checkCondition(c, log, { lineageKinds: [], tier: 1, statTotal: 0, past })).toBe(false);
  });
});

describe('이긴 번호 재도전 (GDD 11-1)', () => {
  it('이긴 적 있는 번호만, 4단계부터, 1번을 딴 뒤에도 되고, 환생 뒤에는 4단계에 다시 오르면 된다', () => {
    const s = char('hollow');
    expect([8, 10].map((n) => rankRematchable(s, n))).toEqual([false, false]);
    for (let i = 0; i < 3; i++) recordRankBattle(s, fight('won'), i);
    expect([7, 8, 9, 10, 11].map((n) => rankRematchable(s, n))).toEqual([false, true, true, true, false]);
    for (let i = 0; i < 7; i++) recordRankBattle(s, fight('won'), 10 + i);
    expect(rankChallenge(s)).toMatchObject({ ok: false, reason: 'top' });
    expect(rankRematchable(s, 8)).toBe(true);
    performRebirth(s, 100);
    expect(rankRematchable(s, 8)).toBe(false);
    Object.assign(s.evolution, structuredClone(T4));
    expect(rankRematchable(s, 8)).toBe(true);
  });
  it('이겨도 져도 번호·사다리·전적·재도전 대기·보상이 그대로, 기록만 남는다', () => {
    const s = char('hollow');
    for (let i = 0; i < 3; i++) recordRankBattle(s, fight('won'), i);
    const before = JSON.stringify([s.rank, s.shared]);
    for (const st of ['won', 'lost'] as const) {
      expect(recordRankBattle(s, fight(st), 50, false, 9)).toMatchObject({ rematch: 9, before: 8, after: 8, firstRanked: false });
      expect(JSON.stringify([s.rank, s.shared])).toBe(before);
    }
    expect(rankOf(s.rank)).toBe(8);
    expect(s.runLog.rankBattles.at(-1)).toMatchObject({ rematch: true, targetRank: 9, won: false });
  });
  it('재도전 도중 껐다 켜면 같은 번호·같은 시드로 다시 싸우고, 본 도전과 섞이지 않는다 (GDD 7-14)', () => {
    const s = char('hollow');
    s.rank.history.best = 8;
    const id = rematchHolder(9).id;
    expect(beginRankBattle(s, id, 11, 9)).toBe(11);
    const t = migrateSave(JSON.parse(JSON.stringify(s)))!;
    expect(t.rank.pending?.rematch).toBe(9);
    expect(resumeRankBattle(t)).toBe(id);
    expect(beginRankBattle(t, id, 22, 9)).toBe(11);
    expect(beginRankBattle(structuredClone(t), id, 33)).toBe(33); // 본 도전은 다른 전투
    recordRankBattle(t, fight('won'), 5, false, 9);
    expect(t.rank.pending).toBeUndefined();
    s.rank.history.best = null; // 더는 재도전할 수 없는 표시
    expect(resumeRankBattle(s)).toBeNull();
  });
  it('재도전 승리는 등급 칭호를 새로 주지 않지만 켄파치(진급 시험 5번)에는 센다', () => {
    const s = char('shinigami');
    recordRankBattle(s, fight('won'), 1);
    const n = s.titles.length;
    for (let i = 0; i < 4; i++) recordRankBattle(s, fight('won'), 2 + i, false, 10);
    expect(s.titles.slice(n).map((t) => t.titleId)).toEqual(['tag-3-shinigami']);
  });
});

describe('기록과 세이브', () => {
  it('보스전 기록에 그 판의 회피가 남고 바로 칭호를 평가한다', () => {
    const s = char('shinigami');
    const b = fight('won');
    b.params.evadeChance = 0.05; // 장비·전설 몫
    b.params.detach = { evade: 0.15 }; // 뽑기 특성 잔걸음 몫 — 전투가 더하는 것과 같은 합
    settleSpecialRun(s, { mode: 'boss', target: 'br-byakuya', star: 1, battles: [b], total: 1, quit: false }, 10);
    expect(s.runLog.specialRuns.at(-1)!.evade).toBe(0.2);
    expect(s.titles.map((t) => t.titleId)).toContain('tag-1-shinigami');
  });
  it('싸울 때 단 칭호가 기록에 남고, 떼거나 다른 종족 전용이면 남지 않는다', () => {
    const s = char('hollow');
    const boss = (): void => void settleSpecialRun(s, { mode: 'boss', target: 'br-byakuya', star: 1, battles: [fight('won')], total: 1, quit: false }, 10);
    recordRankBattle(s, fight('won'), 1);
    boss();
    expect(s.runLog.specialRuns.at(-1)!.title).toBeUndefined();
    expect(s.titles.map((t) => t.titleId)).not.toContain('hidden-rank-1');
    expect(wearTitle(s, 'rank-1')).toBe(true);
    boss();
    expect(s.runLog.specialRuns.at(-1)!.title).toBe('rank-1');
    expect(s.titles.map((t) => t.titleId)).toContain('hidden-rank-1');
    recordRankBattle(s, fight('won'), 2);
    expect(s.runLog.rankBattles.at(-1)!.title).toBe('rank-1');
  });
  it('전설 제작은 슬롯 전체를 한 번씩만 센다 (장비는 두 종족이 같이 씀)', () => {
    const s = char('shinigami');
    clearStory(s);
    checkTrackOpen(s, 5);
    const craft = { at: 1, kind: 'craft', legend: 'lg-captain-haori' } as never;
    (s.otherTracks[0]!.runLog.smith ??= []).push(craft);
    (s.runLog.smith ??= []).push(craft);
    expect(got(s, 'tag-2-shinigami')).toBe(false);
    s.otherTracks[0]!.runLog.smith!.push(craft);
    expect(got(s, 'tag-2-shinigami')).toBe(true);
  });
  it('형식 147 → 148: 같이 쓰던 히든 칭호를 받은 종족 것으로 바꾸고, 받은 칭호는 잃지 않는다', () => {
    const old = JSON.parse(JSON.stringify(newSaveData('shinigami', 0)));
    old.meta.format = 147;
    delete old.titleCounts;
    const t = (titleId: string, factionId: string) => ({ titleId, at: 1, trigger: 'load', seen: true, snapshot: { factionId, formId: null } });
    old.titles = [t('hidden-rank-3', 'shinigami'), t('tag-3', 'hollow'), t('rank-1', 'shinigami')];
    old.titleWorn = 'hidden-rank-3';
    const s = migrateSave(old)!;
    expect(s.meta.format).toBe(SAVE_FORMAT_VERSION);
    expect(s.titles.map((x) => x.titleId)).toEqual(['hidden-rank-3-shinigami', 'tag-3', 'rank-1']);
    expect(s.titleCounts).toEqual({});
    expect(wornTitle(s)?.id).toBe('hidden-rank-3-shinigami'); // 단 칭호도 따라간다
    expect(splitTitleId('rank-1', 'shinigami')).toBe('rank-1');
  });
});
