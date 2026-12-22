// C.627 (GDD 16-1 v6.348 '슬롯 줄 이름 = 내가 지은 캐릭터 이름', 사용자 2026-12-02 "그리고 슬롯 이름을 내가 지은 이름으로 띄워라."):
// 슬롯 줄 큰 글자 = 지은 이름, 작게 '단계(칭호) 이름 · 종족'. 이름 없는 옛 세이브·초월자 트랙 = 옛 제목 그대로.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FACTIONS } from '../src/data/factions';
import { newSaveData } from '../src/game';
import { slotSummary, writeSlotSave, type SlotSummary } from '../src/saveSlots';
import { slotLine } from '../src/ui/startView';
import { summaryOf } from '../src/cloudSave';
import { summaryLine } from '../src/ui/cloudView';
import { uiSource } from './helpers/uiSource';

function memStore() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() { return m.size; },
  };
}
type Ok = Extract<SlotSummary, { state: 'ok' }>;

describe('슬롯 요약 = 지은 이름', () => {
  it('이름이 있으면 summary.name, 없거나 빈 글이면 없음', () => {
    const st = memStore();
    const s = newSaveData('shinigami', 1);
    s.name = '이치고';
    writeSlotSave(st, s, 1);
    expect((slotSummary(st, 1) as Ok).name).toBe('이치고');
    const t = newSaveData('hollow', 1);
    t.name = null;
    writeSlotSave(st, t, 2);
    expect((slotSummary(st, 2) as Ok).name).toBeUndefined();
  });
});

describe('슬롯 줄 글', () => {
  const ok = (o: Partial<Ok>): Ok => ({ slot: 1, state: 'ok', factionId: 'hollow', tierIndex: 0, expeditions: 3, playedAt: null, inExpedition: false, ...o });
  it('이름 = 큰 글자, 작게 단계 이름 · 종족 (번호 쟁탈전 칭호면 칭호)', () => {
    const H = FACTIONS.find((f) => f.id === 'hollow')!;
    const l = slotLine(ok({ name: '시험', tierIndex: 2 }), FACTIONS);
    expect(l.main).toBe('시험');
    expect(l.form).toBe(`${H.tierNames[2]} · ${H.name}`);
    expect(slotLine(ok({ name: '시험', tierIndex: 4, rank: 3 }), FACTIONS).form).toBe(`${H.rankNames[2]} · ${H.name}`);
  });
  it('이름 없는 옛 세이브 = 단계 이름 그대로, 초월자 트랙 = 초월자 제목 그대로', () => {
    const l = slotLine(ok({ tierIndex: 2 }), FACTIONS);
    expect(l.main).toBe('아쥬커스');
    expect(l.form).toBeUndefined();
    expect(slotLine(ok({ name: '시험', ownTitle: '초월자 이치고' }), FACTIONS)).toMatchObject({ main: '초월자 이치고' });
  });
  it('목록·오른쪽 상세 제목·삭제 확인 창이 같은 글을 쓴다', () => {
    expect(readFileSync('src/ui/startView.ts', 'utf8')).toContain("if (t.form) main.append(' ', el('small', 'bha-slot__form', t.form));");
    expect(readFileSync('src/ui/slotView.ts', 'utf8')).toContain("if (line.form) head.append(' ', el('small', 'bha-slot__form', line.form));");
    expect(uiSource('app')).toContain('`슬롯 ${sum.slot} ${slotLine(sum, FACTIONS).main}`');
  });
});

describe('계정(클라우드) 요약', () => {
  it('summaryOf 에 지은 이름(초월자 트랙 빼고), 한 줄 앞에 이름', () => {
    const s = newSaveData('hollow', 1);
    s.name = '시험';
    const sum = summaryOf(s);
    expect(sum.name).toBe('시험');
    expect(summaryLine(sum)).toMatch(/^시험 · /);
    expect(summaryOf({ ...s, transcendentId: 'tr-x' }).name).toBeUndefined();
  });
});
