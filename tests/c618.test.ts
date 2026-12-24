// C.618 (GDD 5-5 v6.333 → v6.337, 사용자 2026-12-02 "우라하라 상점도, 처음 조우할 때 있잖아. 그때 홈으로 돌아오면 우라하라 상점에 관한 설명 튜토리얼로 진행하고,
// 첫 상점에서 뜨는 템은 고정시켜. 일단 임의로 고정시키고, 템값 반값으로 할인해준다고 하셈."): 첫 마주침 = 품목 고정·반값 + 방에서 우라하라 안내(한 번).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { getWandererItem } from '../src/data/shop';
import { GUIDES } from '../src/data/help';
import { getFaction } from '../src/data/factions';
import { meetWanderer, migrateSave, newSaveData, SAVE_FORMAT_VERSION, SAVE_MIGRATIONS } from '../src/game';
import { guidePending } from '../src/engine/tutorial';
import { firstVisitStock, sanitizeWanderer, wandererFirstPrice, wandererPrice } from '../src/engine/wanderer';
import { buyWandererItem, wandererRows } from '../src/shop';
import { uiSource } from './helpers/uiSource';

const FV = BALANCE.provisional.wanderer.firstVisit;
const exp = { seed: 12345, runId: 7 };

describe('첫 방문 품목 = 고정 목록·반값 (provisional)', () => {
  it('목록 4칸 — 해금과 상관없이 바로 쓰는 종류만(먹이·소모품), 값 = 정가 × 0.5 내림·최소 1', () => {
    expect(FV.priceRate).toBe(0.5);
    const st = firstVisitStock();
    expect(st.map((x) => x.itemId)).toEqual(FV.items);
    expect(st).toHaveLength(FV.items.length); // C.681: 진열 7칸이 되어도 첫 방문은 고정 4품목
    for (const x of st) {
      const kind = getWandererItem(x.itemId)!.kind;
      expect(['pet', 'gear', 'rareTile', 'trainingTicket', 'hogyokuMat', 'engrave', 'evBook']).not.toContain(kind); // 해금·화면이 필요한 종류는 넣지 않는다
      expect(x.price).toBe(Math.max(1, Math.floor(wandererPrice(x.itemId) / 2)));
      expect(x.price).toBe(wandererFirstPrice(x.itemId));
      expect(x.sold).toBe(false);
    }
    // 등급마다 하나
    expect(new Set(st.map((x) => getWandererItem(x.itemId)!.grade)).size).toBe(4);
  });
});

describe('첫 마주침 → 고정·반값·안내 예약, 두 번째부터 지금 규칙', () => {
  it('새 세이브: 처음 마주치면 first 방문·met·안내 pending·런 로그 first', () => {
    const s = newSaveData('hollow', 1);
    expect(s.shared.wanderer.met).toBe(false);
    const v = meetWanderer(s, exp, { lap: 1, cell: 3, at: 1000 })!;
    expect(v.first).toBe(true);
    expect(v.stock.map((x) => x.itemId)).toEqual(FV.items);
    expect(v.stock.every((x) => x.price === wandererFirstPrice(x.itemId))).toBe(true);
    expect(s.shared.wanderer.met).toBe(true);
    expect(guidePending(s.help, 'wanderer-intro')).toBe(true);
    expect(s.runLog.wanderer.at(-1)).toMatchObject({ kind: 'arrive', first: true, lap: 1, cell: 3 });
  });
  it('두 번째 방문 = 무작위·정가, first 없음, 안내 다시 안 띄움', () => {
    const s = newSaveData('shinigami', 1);
    meetWanderer(s, exp, { lap: 1, cell: 3, at: 1000 });
    s.help.guides['wanderer-intro'] = 'done';
    s.shared.wanderer.visit = null; // 떠남
    const v = meetWanderer(s, { seed: 999, runId: 8 }, { lap: 2, cell: 5, at: 5_000_000 })!;
    expect(v.first).toBeUndefined();
    expect(v.stock.every((x) => x.price === wandererPrice(x.itemId))).toBe(true);
    expect(s.help.guides['wanderer-intro']).toBe('done');
    expect(s.runLog.wanderer.at(-1)!.first).toBeUndefined();
  });
  it('창: 첫 방문 줄은 정가(fullPrice)를 같이 넘기고, 사면 반값만 낸다', () => {
    const s = newSaveData('hollow', 1);
    const f = getFaction('hollow');
    meetWanderer(s, exp, { lap: 1, cell: 3, at: Date.now() });
    s.shared.tradeCoins = 10_000;
    const rows = wandererRows(s, f);
    for (const r of rows) expect(r.fullPrice).toBe(wandererPrice(r.id));
    const id = FV.items[0]!;
    const r = buyWandererItem(s, f, id, Date.now());
    expect(r.ok).toBe(true);
    expect(s.shared.tradeCoins).toBe(10_000 - wandererFirstPrice(id));
  });
});

describe('세이브 형식 109 · 옛 세이브', () => {
  it('108 → 109: 런 로그에 마주침이 있거나 지금 와 있으면 met = true(안내·고정·반값 없음), 없으면 false', () => {
    expect(SAVE_FORMAT_VERSION).toBe(157) // C.919 형식 142 (옛 141) // C.915 형식 141; // C.820 형식 135 (옛 134) // C.798 형식 134 (옛 133) // C.792 형式 132 (옛 131) // C.777 형식 131 (옛 130) // C.767 형식 130 (옛 129) // C.755 형식 129 (옛 128) // C.751 형식 128 (옛 127) // C.748 형식 127 (옛 126) // C.738 형식 126 (옛 125) // C.732 형식 124 (옛 123) // C.731 형식 123 (옛 122) // 코딩 F 형식 122 (옛 121) // C.702 형식 121 (옛 120) // C.680 형식 118 (옛 117) // C.663 형식 116 (옛 115) // C.661 형식 115 (옛 114) // C.659 형식 114 (옛 113) // C.657 형식 113 (옛 112) // C.650 형식 112 (옛 111) // C.648 형식 111 (옛 110)
    const old = newSaveData('hollow', 1) as unknown as { shared: { wanderer: Record<string, unknown> }; runLog: { wanderer: unknown[] } };
    delete old.shared.wanderer.met;
    old.runLog.wanderer.push({ at: 1, factionId: 'hollow', kind: 'arrive', tier: 1, lap: 1, cell: 1 });
    SAVE_MIGRATIONS[108]!(old as never);
    expect(old.shared.wanderer.met).toBe(true);
    const fresh = newSaveData('hollow', 1) as unknown as { shared: { wanderer: Record<string, unknown> } };
    delete fresh.shared.wanderer.met;
    SAVE_MIGRATIONS[108]!(fresh as never);
    expect(fresh.shared.wanderer.met).toBe(false);
  });
  it('저장 → 불러오기로 met·first 가 남는다, met 이 없는 깨진 값은 방문이 있으면 true', () => {
    const s = newSaveData('hollow', 1);
    meetWanderer(s, exp, { lap: 1, cell: 3, at: 1000 });
    const m = migrateSave(JSON.parse(JSON.stringify(s)))!;
    expect(m.shared.wanderer.met).toBe(true);
    expect(m.shared.wanderer.visit?.first).toBe(true);
    expect(sanitizeWanderer({ visit: null }).met).toBe(false);
    expect(sanitizeWanderer({ visit: { at: 1, runId: 1, tier: 1, stock: [{ itemId: 'w-calm-deep', price: 70, sold: false }] } }).met).toBe(true);
  });
});

describe('방(홈) 안내', () => {
  it('문구 = 실제 조작 카드(방 월드맵 → 월드맵 시장 → 시장 우라하라) + 품목·반값·떠나는 시간 카드, 이름은 종족 설정', () => {
    const g = GUIDES['wanderer-intro'];
    expect(g.map((x) => x.id)).toEqual(['go', 'shop']);
    expect(g[0]!.stages!.map((st) => st.targets[0])).toEqual(['@.bha-prop--outside', '@.bha-worldmap [data-place="market"]', '@[data-spot="wanderer"]']);
    expect(g[1]!.body).toContain('반값');
    expect(JSON.stringify(g)).not.toMatch(/우라하라|웨코문도|소울 소사이어티/); // 이름은 {wanderer}·{worldmap.name} 자리표시자
  });
  it('방에 돌아오면 다른 해금 안내보다 먼저, 이미 떠났으면 안내 없이 끝, 우라하라 창이 열리면 다음 카드', () => {
    const app = uiSource('app');
    expect(app).toContain("if (!runGuide('first-run-room', faction) && !runWandererGuide(faction)) runUnlockGuides(faction);");
    expect(app).toContain("done: () => nav.top?.id === 'wanderer'");
    expect(app).toMatch(/if \(!wandererHere\(s\)\) \{\n\s+finish\(\);\n\s+return false;/);
  });
  it('창: 첫 방문 한 줄·원래 값 줄 긋기 (토큰만)', () => {
    expect(readFileSync('src/ui/shopView.ts', 'utf8')).toContain("'첫 방문 할인: 모든 품목 반값'");
    expect(readFileSync('src/ui/bha/itemUi.ts', 'utf8')).toContain("el('s', 'bha-num bha-itemcard__was', numText(s.price.was))");
    const css = readFileSync('src/ui/bha/shop.css', 'utf8');
    const rule = css.slice(css.indexOf('.bha-itemcard__was'), css.indexOf('}', css.indexOf('.bha-itemcard__was')));
    expect(rule).toContain('text-decoration: line-through');
    expect(rule).not.toMatch(/#[0-9a-f]{3,6}\b|rgba?\(/i);
  });
});
