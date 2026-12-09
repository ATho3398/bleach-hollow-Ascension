// C.773 (GDD 5-7·9-3·3-8 v6.503): 일괄 판매 = 상점 [판매] 탭에만(가방 버튼 삭제) · 등급 체크칸 자동 선택 + 카드로 빼고 더함 · 대기 보상 100%
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getFaction } from '../src/data/factions';
import { GEAR_GRADES } from '../src/data/gear';
import { equipGear, grantGear, rollGear, sellGold } from '../src/engine/gear';
import { idleYield } from '../src/engine/idle';
import { newSaveData } from '../src/game';
import { BULK_SELL_GRADES, bulkGradeKeys, bulkSellSummary, sellBulk, sellRows } from '../src/sell';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const H = getFaction('hollow');
const T = 1_700_000_000_000;

function withGear() {
  const s = newSaveData('hollow', T);
  s.help.guides.recover = 'done';
  s.shared.items = { 'med-cure': 2 };
  s.shared.tradeCoins = 0;
  const g = (grade: 'normal' | 'rare' | 'epic' | 'legendary', kind: 'armor' | 'accessory' = 'armor') => grantGear(s.shared.gear, rollGear({ kind, grade, star: 1 }, () => 0.4), T)!;
  const n1 = g('normal'), n2 = g('normal', 'accessory'), r1 = g('rare'), e1 = g('epic');
  equipGear(s.shared.gear, n1.uid); // 착용 중 = 목록에 없음
  return { s, n1, n2, r1, e1 };
}

describe('가방: 일괄 판매 없음', () => {
  it('가방 장비 탭 아래 줄에 [일괄 판매] 버튼·옛 함수 없음', () => {
    const e = read('src/ui/equipView.ts');
    expect(e).not.toContain("label: '일괄 판매'");
    expect(e).not.toContain('bulkSell');
    expect(e).toContain('foot.append(count, sortBtn, autoBtn);');
    expect(read('src/inventory.ts')).not.toMatch(/export function bulkSell/);
  });
});

describe('상점 [판매] 탭 일괄 판매', () => {
  it('등급 체크칸 = 게임 등급 전부, 처음엔 아무것도 안 켬', () => {
    expect([...BULK_SELL_GRADES]).toEqual([...GEAR_GRADES]);
    const v = read('src/ui/shopView.ts');
    expect(v).toContain('shopUi.bulk = { grades: new Set(), picked: new Set() };');
    expect(v).toContain("b.dataset.act = 'bulk-sell';");
    expect(v).toMatch(/title: '일괄 판매'[^\n]*\n[^\n]*danger: true, focusNo: true/); // 확인 창 기본 = 아니요
  });
  it('켠 등급 물건만 자동 선택 — 착용 중 장비는 목록에 없음, 등급 없는 소모품은 안 골라짐', () => {
    const { s, n1, n2, r1, e1 } = withGear();
    const rows = sellRows(s, H);
    expect(rows.some((r) => r.key === `gear:${n1.uid}`)).toBe(false);
    expect(bulkGradeKeys(rows, new Set())).toEqual([]);
    expect(bulkGradeKeys(rows, new Set(['normal']))).toEqual([`gear:${n2.uid}`]);
    expect(new Set(bulkGradeKeys(rows, new Set(['normal', 'rare'])))).toEqual(new Set([`gear:${n2.uid}`, `gear:${r1.uid}`]));
    expect(bulkGradeKeys(rows, new Set(['epic']))).toEqual([`gear:${e1.uid}`]);
    expect(bulkGradeKeys(rows, new Set(GEAR_GRADES)).includes('med-cure')).toBe(false);
  });
  it('판매 불가(잠김) 줄은 선택·합계·판매에서 빠진다', () => {
    const { s } = withGear();
    s.help.guides.recover = 'active' as never; // 튜토리얼 회복 안내 중 = 구급상자 잠김
    const rows = sellRows(s, H);
    expect(rows.find((r) => r.key === 'med-cure')!.lock).not.toBeNull();
    expect(bulkSellSummary(rows, new Set(['med-cure'])).lines).toBe(0);
    expect(sellBulk(s, H, ['med-cure'], 'consumable', T).lines).toBe(0);
    expect(s.shared.items['med-cure']).toBe(2);
  });
  it('합계 = 고른 줄의 개수 전부 × 한 개 값, 영웅 이상이 섞이면 경고 표시', () => {
    const { s, n2, r1, e1 } = withGear();
    const rows = sellRows(s, H);
    const cure = rows.find((r) => r.key === 'med-cure')!;
    const a = bulkSellSummary(rows, new Set([`gear:${n2.uid}`, `gear:${r1.uid}`, 'med-cure']));
    expect(a).toEqual({ lines: 3, count: 4, gold: sellGold(n2) + sellGold(r1) + cure.unit * 2, high: false });
    expect(bulkSellSummary(rows, new Set([`gear:${e1.uid}`])).high).toBe(true);
  });
  it('판매: 고른 것만 팔고 골드·런 로그, 착용 중·안 고른 것은 남는다', () => {
    const { s, n1, n2, r1, e1 } = withGear();
    const rows = sellRows(s, H);
    const want = bulkSellSummary(rows, new Set([`gear:${n2.uid}`, `gear:${r1.uid}`, 'med-cure']));
    const r = sellBulk(s, H, [`gear:${n2.uid}`, `gear:${r1.uid}`, 'med-cure', `gear:${n1.uid}`], 'consumable', T);
    expect(r).toEqual({ lines: 3, count: 4, gold: want.gold });
    expect(s.shared.tradeCoins).toBe(want.gold);
    const uids = s.shared.gear.items.map((i) => i.uid);
    expect(uids).toContain(n1.uid);
    expect(uids).toContain(e1.uid);
    expect(uids).not.toContain(n2.uid);
    expect(s.shared.items['med-cure']).toBeUndefined();
    expect(s.runLog.sales).toHaveLength(3);
  });
});

describe('대기 보상 100% (GDD 3-8 v6.503)', () => {
  it('share = 1: 1시간 = 기준량 그대로, 24시간 한도·쇠약 ×0.5 그대로', () => {
    const IX = BALANCE.provisional.idle;
    expect(IX.share).toBe(1);
    expect(IX.maxHours).toBe(24);
    expect(IX.weakenedRate).toBe(0.5);
    expect(idleYield(1).gold).toBe(IX.fullHour.gold);
    expect(idleYield(1).laps).toBe(IX.fullHour.laps);
    expect(read('src/ui/idleView.ts')).toContain('Math.round(IX.share * 100)');
  });
});
