// 3차 검수 '하' (docs/qa/qa-1222.md): 문구·표시 — 화면이 쓰는 함수로 확인
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { FACTIONS } from '../src/data/factions';
import { getTile } from '../src/data/tiles';
import { TRAITS, traitDescription } from '../src/data/traits';
import { BALANCE } from '../src/config/balance';
import { newSaveData, sanitizeBossDex } from '../src/game';
import { settleEndless, newEndlessState } from '../src/engine/endless';
import { bossRushEntries } from '../src/engine/specialDungeon';
import { riskText } from '../src/data/help/riskText';
import { absorbBlockName } from '../src/ui/absorbView';
import { absorbCardDetail } from '../src/ui/buildPanel';
import { rebirthLists } from '../src/ui/rebirthView';
import { eventHint, tileHint } from '../src/ui/labels';
import { gachaDrawState, gachaOdds } from '../src/gachaDraw';
import { bulkSellSummary, type SellEntry } from '../src/sell';
import { engraveOrder } from '../src/weapon';
import { engraveId, ENGRAVE_EFFECTS } from '../src/engine/weapon';
import { GEAR_GRADES } from '../src/data/gear';
import { lastPlayedSlot, allSlotSummaries, touchSlot, writeSlotSave } from '../src/saveSlots';
import { DETACH_TRAITS } from '../src/engine/traitShop';
import { uiSource } from './helpers/uiSource';

const [H, S] = [FACTIONS.find((f) => f.id === 'hollow')!, FACTIONS.find((f) => f.id === 'shinigami')!];
const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), key: (i: number) => [...m.keys()][i] ?? null, get length() { return m.size; } }; };

describe('3차 검수 하', () => {
  it('51 흡수 화면 블록 이름에 속성이 두 번 나오지 않는다', () => {
    for (const f of FACTIONS) for (const t of TRAITS) {
      const w = absorbBlockName(f, t.id).split(' ');
      expect(w[0] === w[1], `${f.id} ${t.id} ${w.join(' ')}`).toBe(false);
    }
  });
  it('53 노멀 강화 효과는 강화 몫만, 노멀 칸 몫은 따로', () => {
    const b = newSaveData('hollow', 0).build;
    const n = TRAITS.find((t) => t.element === 'normal' && t.kind === 'skill')!;
    const { lines } = absorbCardDetail(H, b, n.id);
    const empty = b.slots.filter((x) => x === null).length;
    expect(lines.at(-1)).toBe(`노멀 칸 ${empty}개 몫 +${Math.round(BALANCE.provisional.absorb.enhance.basicPerEmptySlot * empty * 1000) / 10}%`);
    expect(lines.at(-2)).toBe('강화 효과 +0% → +5%');
  });
  it('55·89 타일 글은 종족 게이지 이름, 샘+ 는 실제 값', () => {
    expect(eventHint('altar', 'hollow')).toContain('광기 +');
    expect(eventHint('altar', 'shinigami')).toContain('호로화 +');
    const up = tileHint(getTile('rest-spring-plus'), 'hollow');
    expect(up).toContain(`광기 −${BALANCE.provisional.tiles.spring.riskRelief * 2}`);
  });
  it('60 조사', () => { for (const t of TRAITS) for (const f of FACTIONS) expect(traitDescription(t.id, f.id)).not.toContain('스론를'); });
  it('62·63 상태 ⓘ', () => {
    for (const f of FACTIONS) {
      const r = riskText(f);
      expect(r.riskUp.join()).not.toMatch(/그\d/);
      expect(r.riskDown.join()).not.toContain('돌봄 요청');
    }
    expect(readFileSync('src/ui/bha/statusInfo.ts', 'utf8')).toContain('마지막으로 먹은 뒤 ${CP.weakAfterHours}시간이 지나면');
  });
  it('66 각인석은 높은 등급 먼저', () => {
    const e = ENGRAVE_EFFECTS[0]!;
    const ids = [GEAR_GRADES[0]!, GEAR_GRADES[2]!, GEAR_GRADES[1]!].map((g) => engraveId(e, g));
    expect([...ids].sort(engraveOrder)).toEqual([ids[1], ids[2], ids[0]]);
  });
  it('70·71 뽑기: 다 모으면 남은 횟수 없음 · 환경 확정 안내는 환경 묶음에 · B형 없음', () => {
    const s = newSaveData('hollow', 0);
    expect(gachaOdds(s, 'tile-draw').length).toBeGreaterThan(0);
    const note = gachaOdds(s, 'tile-draw').find((x) => x.note?.startsWith('첫 뽑기'));
    expect(note?.title).toMatch(/^환경/);
    expect(gachaOdds(s, 'tile-draw').map((x) => x.title).join()).not.toContain('B형');
    s.shared.traits = Object.fromEntries(DETACH_TRAITS.map((t) => [t.id, { n: 1, plus: 0 }]));
    expect(gachaDrawState(s, H, 'gacha-trait', 10).n).toBe(10);
    expect(gachaDrawState(s, H, 'tile-draw', 10).n).toBe(10);
  });
  it('72 일괄 판매 = 물건 수', () => {
    const row = (key: string, count: number) => ({ key, count, unit: 1, name: key, group: 'food', lock: null }) as unknown as SellEntry;
    expect(bulkSellSummary([row('a', 2), row('b', 1)], new Set(['a', 'b'])).count).toBe(3);
    expect(readFileSync('src/ui/shopView.ts', 'utf8')).toContain('`${sum.count}개 판매');
  });
  it('76 보스전 보스 처치 수도 다시 켜도 남는다', () => {
    const id = bossRushEntries()[0]!.id;
    expect(sanitizeBossDex({ [id]: { kills: 2, firstAt: 5 }, nope: { kills: 1, firstAt: 1 } })).toEqual({ [id]: { kills: 2, firstAt: 5 } });
  });
  it('77 환생 초기화 목록에 아란칼화·만해 구상화', () => {
    for (const f of [H, S]) expect(rebirthLists(f).resets.join()).toContain(f.ascension.name);
  });
  it('78 보스를 못 이기면 최고 기록이 아니다', () => {
    const st = newEndlessState();
    expect(settleEndless(st, 20, 1, 0).best).toBe(false);
    expect(settleEndless(st, 20, 1, 1).best).toBe(true);
    expect(settleEndless(st, 20, 1, 1).best).toBe(false);
  });
  it('81 시계가 뒤로 가도 방금 하던 슬롯', () => {
    const m = mem();
    for (const n of [1, 2]) writeSlotSave(m as never, newSaveData('hollow', 0), n);
    touchSlot(m as never, 2, 1_000_000); touchSlot(m as never, 1, 500_000);
    expect(lastPlayedSlot(allSlotSummaries(m as never))).toBe(1);
  });
  it('84 승패 창이 떠 있으면 회전 멈춤을 띄우지 않는다', () => { expect(uiSource('app')).toMatch(/\.bha-battle-ov--win, \.bha-battle-ov--lose/); });
});
