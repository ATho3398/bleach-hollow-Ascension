// C.715 (GDD 6-16·11-2·7-16 v6.445, 레벨 디자인 v3 코딩 F): 탑 층 R·A · 요일던전 8단계 · 보스전/토벌전 쉬움·노멀·어려움 · 번호 쟁탈전 R·A · 세이브 형식 122 · 챕터 보스/강적 배율
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { bossRushRA, contentDiffOf, contentRewardMult, DAILY_LEVELS, dailyLevelRA, dailyLevelStage, rankHolderRA, raidRA, scaleRA, stageEquivOf, contentStageRA } from '../src/engine/contentLevels';
import {
  bossRushEntries, bossRushEnemy, bossRushReward, contentDiffs, dailyEnemies, dailyLevels, dailyReward, dailyRewardGearStar, migrateSpecialBest, raidEntries, raidReward,
} from '../src/engine/specialDungeon';
import { chapterBossScaleOf, chapterEliteAttack } from '../src/engine/expedition';
import { RANK_HOLDERS } from '../src/data/ranks';
import { holderEnemy, holderRA } from '../src/engine/rank';
import { migrateSave, newSaveData, recordTowerBattle, settleSpecialRun, SAVE_FORMAT_VERSION } from '../src/game';
import { createTowerCombat, towerFloor } from '../src/engine/tower';
import { difficultyRefStat } from '../src/engine/difficulty';
import type { CombatState } from '../src/engine/combat';

const CX = BALANCE.provisional.adventure.content;
const NOW = Date.UTC(2026, 11, 7, 3); // 월요일 낮 (KST)
const fake = (won: boolean): CombatState => ({ status: won ? 'won' : 'lost', lossReason: won ? null : 'hp', tick: 100, seed: 11, enemy: { def: { id: 'e1' } }, player: { hp: 60, maxHp: 100 }, params: { playerStartHpFraction: 1 } } as unknown as CombatState);

describe('요일던전 8단계', () => {
  it('단계 = 1-3 · 2-7 · 3-7 · 3-10 · 4-6 · 5-6 · 6-4 · 7-5 스테이지(노멀) A · 다른 콘텐츠용 고정 R(C.903 content.refR), R 이 오른다', () => {
    expect(DAILY_LEVELS).toBe(8);
    expect([1, 2, 3, 4, 5, 6, 7, 8].map(dailyLevelStage)).toEqual(['1-3', '2-7', '3-7', '3-10', '4-6', '5-6', '6-4', '7-5']);
    for (let n = 1; n <= 8; n++) expect(dailyLevelRA(n)).toEqual(contentStageRA(dailyLevelStage(n)));
    for (let n = 2; n <= 8; n++) expect(dailyLevelRA(n).R).toBeGreaterThan(dailyLevelRA(n - 1).R);
  });
  it('보상 8단계: 붕옥 재료 표·골드 = 단계 × goldPerStar · 장비 ★ = 단계(최대 4)', () => {
    const SX = BALANCE.provisional.specialDungeon;
    for (let n = 1; n <= 8; n++) {
      expect(dailyReward('soul', n).hogyoku!.amount).toBe(SX.daily.material[n - 1]);
      expect(dailyReward('gold', n).gold).toBe(SX.daily.gold.goldPerStar * n);
    }
    expect(dailyRewardGearStar(2)).toBe(2);
    expect(dailyRewardGearStar(8)).toBe(4);
  });
  it('고를 수 있는 단계 = 1 + 그 던전에서 이긴 다음 단계 + 기준 스테이지를 깬 단계까지', () => {
    expect(dailyLevels(0, () => false)).toEqual([1]);
    expect(dailyLevels(3, () => false)).toEqual([1, 2, 3, 4]);
    expect(dailyLevels(0, (id) => id === '3-10')).toEqual([1, 2, 3, 4]);
    expect(dailyLevels(8, () => false)).toHaveLength(8);
  });
  it('적 = 단계 R·A × 단계 배율 (같은 날·던전·단계 = 같은 적)', () => {
    const a = dailyEnemies('gold', 5, NOW), b = dailyEnemies('gold', 5, NOW);
    expect(a).toEqual(b);
    expect(a).toHaveLength(3);
    expect(dailyEnemies('gold', 8, NOW)[0]!.hpInAttacks).not.toBe(dailyEnemies('gold', 1, NOW)[0]!.hpInAttacks);
  });
});

describe('보스전·토벌전 쉬움·노멀·어려움', () => {
  it('노멀 = 권장 스테이지 R·A, 쉬움 R × 0.85 · 어려움 R × 1.2 (A > 1 이면 A 도), 보상 × 0.7 / 1 / 1.5', () => {
    expect(CX.bossRush).toMatchObject({ 'br-grand-fisher': '2-7', 'br-byakuya': '3-10', 'br-aizen': '6-5', 'br-yhwach': '8-12' });
    expect(CX.raid).toMatchObject({ 'raid-seireitei': '4-7', 'raid-hueco': '5-6', 'raid-oken': '7-5', 'raid-tybw': '8-12' });
    expect(bossRushRA('br-byakuya', 'normal')).toEqual(contentStageRA('3-10'));
    expect(bossRushRA('br-byakuya', 'easy').R).toBeCloseTo(contentStageRA('3-10').R * 0.85, 9);
    expect(bossRushRA('br-byakuya', 'hard').R).toBeCloseTo(contentStageRA('3-10').R * 1.2, 9);
    expect(bossRushRA('br-byakuya', 'hard').A).toBe(1);
    const g = contentStageRA('8-3'); // C.960: 다른 콘텐츠 R·A 는 고정표
    expect(bossRushRA('br-ginjo', 'hard').A).toBeCloseTo(g.A * 1.2, 9);
    expect(scaleRA({ R: 100, A: 1.1 }, 'easy').A).toBe(1); // 1 아래로는 안 내려감
    const oken = contentStageRA('7-5'), ok = raidRA('raid-oken', 'normal'); // C.960: 작전마다 공격 배율 raidAttack
    expect(ok.R).toBe(oken.R);
    expect(ok.A).toBeCloseTo(oken.A * (CX.raidAttack['raid-oken'] ?? 1), 9);
    expect([1, 2, 3].map((n) => contentRewardMult(contentDiffOf(n)))).toEqual([0.7, 1, 1.5]);
  });
  it('세기 순서: 쉬움 < 노멀 < 어려움 (보스 체력·공격)', () => {
    const e = bossRushEntries()[1]!;
    const [a, b, c] = [1, 2, 3].map((d) => bossRushEnemy(e, d));
    expect(a!.hpInAttacks).toBeLessThan(b!.hpInAttacks);
    expect(b!.hpInAttacks).toBeLessThan(c!.hpInAttacks);
    expect(a!.attackInAttacks).toBeLessThan(c!.attackInAttacks);
  });
  it('보상 = 보스 권장 ★ 표 × 난이도 배율 · 토벌전 장비 ★ = 끝 보스 권장 ★', () => {
    const e = bossRushEntries()[3]!;
    const n = bossRushReward(e, 2), h = bossRushReward(e, 3), z = bossRushReward(e, 1);
    expect(h.gold).toBe(Math.round(n.gold * 1.5));
    expect(z.gold).toBe(Math.round(n.gold * 0.7));
    const r = raidEntries()[0]!;
    expect(raidReward(r, 2).gear.star).toBe(r.boss.star);
  });
  it('어려움 = 노멀을 한 번 이긴 뒤 · 이긴 최고 난이도가 기록된다 · 런 로그 R·A·diff', () => {
    const s = newSaveData('hollow', 1);
    expect(contentDiffs(s.shared.special.best['boss:br-grand-fisher'] ?? 0)).toEqual([1, 2]);
    settleSpecialRun(s, { mode: 'boss', target: 'br-grand-fisher', bossId: 'br-grand-fisher', star: 2, battles: [fake(true)], total: 1, quit: false }, NOW);
    expect(s.shared.special.best['boss:br-grand-fisher']).toBe(2);
    expect(contentDiffs(s.shared.special.best['boss:br-grand-fisher']!)).toEqual([1, 2, 3]);
    const rec = s.runLog.specialRuns.at(-1)!;
    expect(rec.diff).toBe('normal');
    expect(rec.R).toBeCloseTo(contentStageRA('2-7').R, 1);
    expect(rec.A).toBe(1);
  });
});

describe('번호 쟁탈전 R·A', () => {
  it('No.10 R200 · A1 → No.1 R575 · A2.0 (로그 보간)', () => {
    expect(rankHolderRA(10)).toEqual({ R: 200, A: 1 });
    expect(rankHolderRA(1).R).toBeCloseTo(575, 9);
    expect(rankHolderRA(1).A).toBeCloseTo(2.6, 9); // C.908 topA 2.0 → 2.6
    expect(rankHolderRA(5).R).toBeCloseTo(200 * Math.pow(575 / 200, 5 / 9), 9);
  });
  it('보유자 적 = 데이터 × R·A 배율 × holderScale, 위 번호일수록 세다', () => {
    const byRank = [...RANK_HOLDERS].sort((a, b) => a.rank - b.rank);
    for (const h of byRank) expect(holderRA(h)).toEqual(rankHolderRA(h.rank));
    expect(holderEnemy(byRank[0]!).attackInAttacks / byRank[0]!.attackInAttacks).toBeGreaterThan(holderEnemy(byRank[9]!).attackInAttacks / byRank[9]!.attackInAttacks);
  });
});

describe('탑 영웅 장신구 · 런 로그', () => {
  it('10층 첫 클리어 = 영웅 장신구 1개(장비 기록 source tower) · 탑 기록에 R·A', () => {
    const s = newSaveData('hollow', 1);
    { s.shared.unlocks.gear = 0; s.shared.unlocks.weapon = 0; } // C.840: 장비·무기 해금 뒤 (해금 전엔 드롭 없음)
    s.tower.best = 9;
    const n0 = s.shared.gear.items.length;
    const won = (): CombatState => { const c = createTowerCombat(towerFloor(10), {}, 3); c.status = 'won'; return c; };
    const out = recordTowerBattle(s, towerFloor(10), won(), NOW);
    expect(out.firstClear).toBe(true);
    expect(out.gear).toMatchObject({ kind: 'accessory', grade: 'epic' });
    expect(s.shared.gear.items.length).toBe(n0 + 1);
    expect(s.runLog.gear.at(-1)).toMatchObject({ source: 'tower', gearKind: 'accessory' });
    expect(s.runLog.towerBattles.at(-1)!.R).toBeCloseTo(towerFloor(10).ra.R, 1);
    // 다시 이겨도 없음
    const again = recordTowerBattle(s, towerFloor(10), won(), NOW);
    expect(again.gear).toBeUndefined();
  });
});

describe('세이브 형식 122 (121 → 122)', () => {
  it('옛 최고 ★ → 요일던전 단계(그 ★ R 이하 가장 높은 단계) · 보스전/토벌전 = 권장 ★ 이상이면 노멀, 아니면 쉬움', () => {
    expect(SAVE_FORMAT_VERSION).toBe(157) // C.919 형식 142 (옛 141) // C.915 형식 141; // C.820 형식 135 (옛 134) // C.798 형식 134 (옛 133) // C.792 형式 132 (옛 131) // C.777 형식 131 (옛 130) // C.767 형식 130 (옛 129) // C.755 형식 129 (옛 128) // C.751 형식 128 (옛 127) // C.748 형식 127 (옛 126) // C.738 형식 126 (옛 125) // C.732 형식 124 (옛 123) // C.731 형식 123 (옛 122)
    const m = migrateSpecialBest({ 'daily:soul': 4, 'daily:gold': 1, 'boss:br-byakuya': 2, 'boss:br-aizen': 3, 'raid:raid-seireitei': 2, 'raid:raid-oken': 1, 'boss:sand-maw': 2 }, difficultyRefStat);
    expect(m).toEqual({ 'daily:soul': 2, 'daily:gold': 1, 'boss:br-byakuya': 2, 'boss:br-aizen': 1, 'raid:raid-seireitei': 2, 'raid:raid-oken': 1, 'boss:sand-maw': 2 });
    const raw = JSON.parse(JSON.stringify(newSaveData('hollow', 1))) as Record<string, unknown> & { meta: { format: number }; shared: { special: { best: Record<string, number>; clears: Record<string, number> } } };
    raw.meta.format = 121;
    raw.shared.special = { best: { 'daily:soul': 4, 'boss:br-grand-fisher': 1 }, clears: { 'daily:soul': 3 } };
    const out = migrateSave(raw)!;
    expect(out.meta.format).toBe(157); // C.919 형식 142 (옛 141) // C.820 형식 135 (옛 134) // C.798 형식 134 (옛 133) // C.792 형式 132 (옛 131) // C.777 형식 131 (옛 130) // C.767 형식 130 (옛 129) // C.755 형식 129 (옛 128) // C.751 형식 128 (옛 127) // C.748 형식 127 (옛 126) // C.738 형식 126 (옛 125) // C.731 형식 123 (옛 122)
    expect(out.shared.special).toEqual({ best: { 'daily:soul': 2, 'boss:br-grand-fisher': 2 }, clears: { 'daily:soul': 3 } });
  });
});

describe('사다리 가드 배율 (일반 갈래만)', () => {
  it('챕터 보스 배율 = 챕터마다 덮어쓰기(일반) · 어려움 = chapterBossScale', () => {
    const ADV = BALANCE.provisional.adventure;
    expect(chapterBossScaleOf('2-7', 'normal')).toBe(ADV.chapterBossScaleBy[2]);
    expect(chapterBossScaleOf('2-7', 'hard')).toBe(ADV.chapterBossScale);
    expect(chapterEliteAttack('5-3', 'normal')).toBe(ADV.eliteAttackByChapter[5]);
    expect(chapterEliteAttack('5-3', 'hard')).toBe(1);
    expect(chapterEliteAttack('1-1', 'normal')).toBe(1);
  });
  it('세기 표시 = 가장 가까운 스테이지', () => {
    expect(stageEquivOf(170)).toBe('3-10');
    expect(stageEquivOf(600)).toBe('8-12');
  });
});

describe('화면·종족 분기 없음', () => {
  it('특수던전 화면 = 요일던전 단계 칸 · 보스전/토벌전 3칸(쉬움·노멀·어려움) 같은 자리, 종족 분기 없음', () => {
    const v = readFileSync('src/ui/specialDungeonView.ts', 'utf8');
    expect(v).toMatch(/CONTENT_DIFF_NAMES[^=]*= \{ easy: '쉬움', normal: '노멀', hard: '어려움' \}/);
    expect(v).toMatch(/starSeg\.dataset\.levels = tab/);
    // C.716: 규칙 설명 줄 삭제 · 잠긴 어려움 = 흐림 + 알림 한 줄 · 입장권 줄 짧게
    expect(v).not.toMatch(/bha-sdg__rule|보스 한 판 · 제한 시간|전투 3판 연속\(|모험 한 바퀴\(12칸\)/);
    expect(v).toMatch(/classList\.add\('is-locked'\)/);
    expect(v).toMatch(/title: '노멀을 이기면 열립니다'/);
    expect(v).toMatch(/\$\{tickets\}장/);
    expect(v).not.toMatch(/factionId === '|faction\.id === '/);
    for (const f of ['src/engine/contentLevels.ts', 'src/engine/tower.ts', 'src/engine/specialDungeon.ts']) expect(readFileSync(f, 'utf8')).not.toMatch(/'hollow'|'shinigami'/);
  });
});
