import { currentStats } from '../src/engine/evolution';
// C.179 장비 화면 따로 · 소모품 칸 (GDD 108장): 자동 착용·일괄 판매·정렬·비교 ▲▼·소모품 칸 세이브·방/상태/보관함 연결
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getFaction } from '../src/data/factions';
import { grantGear, gearScore, autoEquipPlan, rollGear, type GearRoll } from '../src/engine/gear';
import { migrateSave, newSaveData, MIN_LOADABLE_SAVE_FORMAT, SAVE_FORMAT_VERSION, type SaveData } from '../src/game';
import { autoEquipGear, BATTLE_ITEM_IDS, equipGearItem, setBattleItem } from '../src/inventory';
import { gearPowerProbe } from '../src/gearPower';
import { gearCompareRows } from '../src/ui/gearCompare';
import { equipStats, sortGear, targetSlotOf } from '../src/ui/equipView';
import { useLegacyMigrations } from './helpers/legacyGate';
import { uiSource } from './helpers/uiSource';

// C.446: 게임은 형식 87 미만을 열지 않는다(MIN_LOADABLE_SAVE_FORMAT 87) — 이 파일의 옛 형식 마이그레이션 시험 동안만 문턱을 내린다
useLegacyMigrations();

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const H = getFaction('hollow');
const roll = (o: Partial<GearRoll> & Pick<GearRoll, 'kind' | 'grade'>): GearRoll => ({ star: 1, stats: {}, ...o });
function give(s: SaveData, o: Partial<GearRoll> & Pick<GearRoll, 'kind' | 'grade'>, at = 1) {
  return grantGear(s.shared.gear, roll(o), at)!;
}

describe('자동 착용 (108장 4번): 빈 칸과 더 센 것만', () => {
  it('빈 칸은 가장 센 것, 찬 칸은 더 셀 때만 바꾼다 · 장신구 두 칸에 같은 장비를 안 쓴다', () => {
    const s = newSaveData('hollow', 0);
    s.shared.items = {}; // 소모품 칸 채우기(193장 6)는 c222 에서 따로
    s.shared.unlocks = { ...s.shared.unlocks, accessory: 1 }; // 장신구 칸 = 2단계 해방 뒤 (GDD 10절)
    const weak = give(s, { kind: 'weapon', grade: 'normal', stats: { atk: 5 } });
    const strong = give(s, { kind: 'weapon', grade: 'rare', stats: { atk: 9 } });
    const a1 = give(s, { kind: 'accessory', grade: 'normal', stats: { spr: 3 } });
    const a2 = give(s, { kind: 'accessory', grade: 'normal', stats: { spr: 4 } });
    expect(gearScore(strong)).toBeGreaterThan(gearScore(weak));
    equipGearItem(s, weak.uid, 'weapon');
    const plan = autoEquipPlan(s.shared.gear);
    expect(plan).toEqual([['weapon', strong.uid], ['acc1', a2.uid], ['acc2', a1.uid]]);
    expect(autoEquipGear(s)).toBe(3);
    expect(s.shared.gear.equipped).toMatchObject({ weapon: strong.uid, acc1: a2.uid, acc2: a1.uid });
    expect(autoEquipPlan(s.shared.gear)).toEqual([]); // 다시 누르면 바꿀 것 없음
    expect(s.runLog.gear.filter((r) => r.kind === 'equip')).toHaveLength(4);
  });
  it('원정 중에는 0', () => {
    const s = newSaveData('hollow', 0);
    give(s, { kind: 'armor', grade: 'normal', stats: { hp: 2 } });
    s.activeExpedition = {} as SaveData['activeExpedition'];
    expect(autoEquipGear(s)).toBe(0);
  });
  it('점수: 종류가 달라도 같은 눈금(노말 ★1 줄 몇 배), 전설 강화·랜덤 옵션이 더한다 (C.657)', () => {
    const r = rollGear({ kind: 'armor', grade: 'legendary', star: 3, legend: 'lg-ouken' }, () => 0.3);
    const base = gearScore({ ...r, plus: 0 });
    expect(gearScore({ ...r, plus: 3 })).toBeGreaterThan(base);
    expect(gearScore({ ...r, stats: {}, plus: 0 })).toBeLessThan(base); // 전설 = 공통 효과 3줄 합(C.681 GDD 9-1 v6.408)
    expect(gearScore({ ...rollGear({ kind: 'armor', grade: 'epic', star: 3, opt: 'def' }, () => 0), plus: 0 })).toBeGreaterThan(gearScore({ ...rollGear({ kind: 'armor', grade: 'normal', star: 3, opt: 'def' }, () => 0), plus: 0 }));
  });
});

// 옛 가방 일괄 판매(노말·안 낀 것)는 삭제 (C.773) — 상점 [판매] 탭 일괄 판매 테스트는 c773

describe('정렬·비교·미리 보기 (108장 2·4번)', () => {
  it('정렬 3가지, 낀 것은 늘 앞', () => {
    const s = newSaveData('hollow', 0);
    const a = give(s, { kind: 'accessory', grade: 'normal', stats: { spr: 1 } }, 1);
    const b = give(s, { kind: 'weapon', grade: 'legendary', stats: { atk: 1 } }, 2);
    const c = give(s, { kind: 'armor', grade: 'rare', stats: { hp: 1 } }, 3);
    c.plus = 4;
    const worn = (u: string) => u === a.uid;
    expect(sortGear(s.shared.gear.items, 'grade', worn).map((i) => i.uid)).toEqual([a.uid, b.uid, c.uid]);
    expect(sortGear(s.shared.gear.items, 'kind', () => false).map((i) => i.kind)).toEqual(['weapon', 'armor', 'accessory']);
    expect(sortGear(s.shared.gear.items, 'plus', () => false)[0]!.uid).toBe(c.uid);
  });
  it('비교 ▲▼ 줄 · 끼울 칸 · 능력치 줄 미리 보기', () => {
    const s = newSaveData('hollow', 0);
    const cur = give(s, { kind: 'weapon', grade: 'normal', stats: { atk: 0.05, crit: 0.01 } });
    const nxt = give(s, { kind: 'weapon', grade: 'rare', stats: { atk: 0.09 } });
    equipGearItem(s, cur.uid, 'weapon');
    const rows = gearCompareRows(gearPowerProbe(s), 'weapon', nxt, cur, H, s);
    expect(rows.map((r) => [r.key, Math.sign(r.delta)])).toEqual([['atk', 1], ['crit', -1]]);
    expect(rows[1]).toMatchObject({ cur: { main: '1%' }, next: { main: '0' }, change: '1%' });
    expect(targetSlotOf(s, nxt)).toBe('weapon');
    expect(targetSlotOf(s, cur)).toBeNull();
    const now = equipStats(s);
    const after = equipStats(s, { slot: 'weapon', uid: nxt.uid });
    const atk = currentStats(s.evolution, 'hollow').atk;
    expect(after.atk - now.atk).toBe(Math.round(atk * 0.09) - Math.round(atk * 0.05));
    expect(now.crit).toBeCloseTo(0.01);
    expect(after.crit).toBe(0);
  });
});

describe('소모품 칸 세이브 (108장 3·6번)', () => {
  it('형식·문턱 48, 새 세이브 battleItem = null, 전투용이 아닌 품목은 못 넣고 깨진 값은 버린다', () => {
    expect([SAVE_FORMAT_VERSION, MIN_LOADABLE_SAVE_FORMAT]).toEqual([155, 87]); // C.919 형식 142 // C.777 형식 131 // C.767 형식 130 // C.748 형식 127 // C.732 형식 124 // C.731 형식 123 (옛 122) // C.672 형식 117 // C.661 형식 115 // C.659 형식 114 // C.650 형식 112 // C.648 형식 111 // C.618 형식 109 // C.595 형식 105 // C.506 펫 2번째 칸 // C.406 쇠약 시계·터치·숨은 모습 // C.363 도감 정렬 // C.361 노력치 상한 밖 몫 // C.354 수련권 기록 // C.330 적 도감 // C.326 // C.226 · C.225 · C.220 · C.223 · C.213 · C.198: 문턱 54 고정(123장 6) // C.195 // C.188 // C.184 // C.181
    const s = newSaveData('hollow', 0);
    expect(s.shared.battleItem).toBeNull();
    expect(setBattleItem(s, 'calm')).toBe(false); // 정화제 = 둥지용
    const raw = JSON.parse(JSON.stringify(s));
    raw.shared.battleItem = 'calm';
    expect(migrateSave(raw)!.shared.battleItem).toBeNull();
    raw.shared.battleItem = 123;
    expect(migrateSave(raw)!.shared.battleItem).toBeNull();
  });
  it('전투용 품목이면 넣고 빼기, 원정 중에는 못 바꾼다', () => {
    const ids = BATTLE_ITEM_IDS as string[];
    const added = ids.length === 0;
    if (added) ids.push('test-battle');
    try {
      const s = newSaveData('hollow', 0);
      const id = ids[0]!;
      expect(setBattleItem(s, id)).toBe(true);
      expect(s.shared.battleItem).toBe(id);
      expect(setBattleItem(s, id)).toBe(false); // 같은 것
      s.activeExpedition = {} as SaveData['activeExpedition'];
      expect(setBattleItem(s, null)).toBe(false);
      s.activeExpedition = null;
      expect(setBattleItem(s, null)).toBe(true);
    } finally {
      if (added) ids.pop();
    }
  });
});

describe('화면 연결 (108장 1·5·6번)', () => {
  it('장비 → 가방 첫 탭 (109장 4번, C.180): 방 [장비] 버튼 없음 · 상태 화면 바로가기 = 가방 장비 탭', () => {
    const app = uiSource('app');
    expect(app).not.toMatch(/open\('equip'/);
    expect(app).toMatch(/openChestAtGear\(\);\s*openChest\(\)/);
    expect(app).toMatch(/onGear: openEquip/);
    const room = read('src/ui/roomView.ts');
    expect(room).not.toMatch(/bha-room__gearbtn|onGear/);
    const lcd = uiSource('lcdScreens');
    expect(lcd).not.toMatch(/function gearPanel/);
    expect(lcd).toMatch(/gearShortcut\(faction, save, hd\.onGear\)/);
    expect(lcd).toMatch(/\{ id: 'gear', label: equipTitle\(faction\)/);
    expect(lcd).toMatch(/equipTab\(dev, faction, save/);
  });
  it('조작: 좌우 키·끌어다 놓기·확인 창 기본값(자동 착용 = 예)', () => {
    const v = read('src/ui/equipView.ts');
    expect(v).toMatch(/ArrowLeft/);
    expect(v).toMatch(/enableDrag/);
    expect(v).not.toMatch(/일괄 판매'/); // C.773 가방 일괄 판매 버튼 삭제 — 상점 [판매] 탭에만
    expect(v).not.toMatch(/title: '자동 착용'[^\n]*danger/);
    expect(v).not.toMatch(/faction\.id === '|factionId === '/); // 종족 분기 금지
  });
  it('종족 설정 문구 gearScreen (화면·소모품 칸 이름)', () => {
    for (const id of ['hollow', 'shinigami']) {
      const f = getFaction(id);
      expect(f.gearScreen?.title).toBeTruthy();
      expect(f.gearScreen?.battleSlot).toBeTruthy();
    }
  });
});
