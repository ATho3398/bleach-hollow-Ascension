// C.617 (GDD 13-2 v6.333): 튜토리얼 갈림길 안내 카드 + 갈림길 바로 다음 칸 = 보물 방
// 사용자 "튜토 나뉜 길 볼 때, 튜토리얼 설명창 띄워야지. 갈림길이 나올때가 있다. 어느길로 가는지에 따라 나오는 타일이 달라진다. 선택해보자 이런 식으로.
//        그리고 갈림길 선택하고 다음 방에 보물방해서, 템 나오게 하라니까."
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GUIDES } from '../src/data/help';
import { getMazeDungeon } from '../src/data/maze';
import { advance, branchChoices, chooseAbsorb, createExpedition, enterBranchNode, finishBattle, resolveEvent, startBattle } from '../src/engine/expedition';
import { newSaveData, recordExpedition } from '../src/game';
import { uiSource } from './helpers/uiSource';

const src = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('튜토리얼 갈림길 안내 카드', () => {
  it('문구 = 사용자 문구 그대로(띄어쓰기만 맞춤) · 카드 1장 · 제목 갈림길 · 문장마다 줄바꿈(3줄 — 2줄 규칙 예외)', () => {
    const cards = GUIDES['first-junction'];
    expect(cards).toHaveLength(1);
    expect(cards[0]!.title).toBe('갈림길이에유!'); // C.897 네루 말투
    expect(cards[0]!.targets).toEqual([]);
    expect(cards[0]!.body.split('\n')).toHaveLength(3);
    expect(cards[0]!.body.replace(/\n/g, ' ')).toBe('가끔 이렇게 갈림길이 나와유. 어느 길로 가느냐에 따라 나오는 타일이 달라져유. 어디로 갈지 골라 봐유!');
  });
  it('튜토리얼 원정에서 갈림길 카드 창이 처음 뜰 때 한 번 — 다른 튜토리얼 카드와 같은 틀(showGuide)', () => {
    const v = uiSource('expeditionView');
    expect(v).toContain("if (exp.tutorial && !junctionGuided) {");
    expect(v).toContain("showGuide(faction, 'first-junction', { pauseLabel: '안내 중', onDone: () => holdJunctionCards(JUNCTION_GUIDE_HOLD_MS) });"); // C.694: 닫은 뒤 카드 ✓ 보호
    // 갈림길 카드 창이 떠 있으면 시계는 이미 멈춰 있다 (엔진이 갈림길에서 기다림)
    expect(v).toContain('if (exp.branch) return render();');
  });
});

describe('갈림길 바로 다음 칸 = 보물 방 (구급상자·첫 끼니)', () => {
  it('튜토리얼 던전: 출발 3걸음 뒤 갈림길 · 갈래마다 2걸음 뒤 보물 · 옛 보급 칸 없음 · 보물 내용 = 구급상자 1·첫 끼니 1 (C.694 — 사용자 2026-12-08 "좀 걸어가다가 위 아래 선택지 … 좀 걷다가 상자 나와야지", 옛 C.617 = 갈림길 바로 다음 칸 보물)', () => {
    const d = getMazeDungeon('tutorial')!;
    const m = d.layout!;
    // 출발에서 갈림길까지 걸음
    let at = m.start;
    let steps = 0;
    while (m.cells[at]!.next.length === 1) { at = m.cells[at]!.next[0]!; steps++; }
    expect(steps).toBe(3);
    const junction = m.cells[at]!;
    expect(junction.next).toHaveLength(2);
    for (const first of junction.next) {
      // 갈래 첫 칸은 빈 길, 2걸음 걸은 뒤 보물
      let c = first;
      expect(m.cells[c]!.kind).toBe('path');
      c = m.cells[c]!.next[0]!;
      expect(m.cells[c]!.kind).toBe('path');
      c = m.cells[c]!.next[0]!;
      expect(m.cells[c]!.kind).toBe('treasure');
    }
    expect(Object.values(m.cells).filter((c) => c.kind === 'treasure')).toHaveLength(2);
    expect(Object.values(m.cells).some((c) => c.kind === 'supply')).toBe(false);
    expect(d.supply).toEqual({ items: { 'med-cure': 1 }, food: { tutorial: 1 } });
  });
  it('보물 방은 일반 보물 방과 같은 연출(C.629 상자 조우 → 바둑판 — 옛 글 창 C.617) · 내용 = 정해 둔 물건 · 일반 미로 보물은 그대로 무작위', () => {
    const v = uiSource('expeditionView');
    expect(v).toContain("if (exp.eventPending?.event === 'treasure') return startChest();");
    const x = src('src/engine/expedition/expedition.ts');
    expect(x).toContain('const sup = b.dungeon ? getMazeDungeon(b.dungeon)?.supply : undefined;');
    expect(x).toContain(": makeEvent(exp.varRng, 'event-treasure', cell, exp);"); // 던전에 정해 둔 내용이 없으면(일반 미로) 무작위 보물 그대로
  });
  it('어느 갈래든: 갈림길 → 보물 방(챙긴다) → 각본 전투 → 정산 때 가방에 구급상자 1·첫 끼니 1 (이미 가졌으면 안 줌)', () => {
    for (const pick of [0, 1]) {
      const s = newSaveData('hollow', 1);
      s.help.tutorialSeen = true;
      const e = createExpedition({ factionId: 'hollow', seed: 11 + pick, runId: 1, hunger: s.nest.hunger, condition: s.nest.condition, deck: [], build: s.build, evolution: s.evolution, tutorial: true, branch: { dungeon: 'tutorial' } });
      for (let g = 0; g < 10 && branchChoices(e).length < 2; g++) advance(e);
      const ch = branchChoices(e);
      expect(ch).toHaveLength(2);
      expect(enterBranchNode(e, ch[pick]!)).not.toMatchObject({ kind: 'event' }); // 갈래 첫 칸 = 빈 길 (C.694)
      let ev = advance(e);
      for (let g = 0; g < 4 && !(ev && ev.kind === 'event'); g++) ev = advance(e);
      expect(ev).toMatchObject({ kind: 'event', event: 'treasure' });
      expect(e.phase).toBe('event');
      expect(resolveEvent(e, null)).toMatchObject({ ok: true });
      for (let g = 0; g < 40 && e.phase !== 'ended'; g++) {
        if (e.phase === 'moving') advance(e);
        else if (e.phase === 'battle') {
          const b = startBattle(e);
          b.enemy.hp = 0;
          b.status = 'won';
          finishBattle(e, b);
        } else if (e.phase === 'absorb') chooseAbsorb(e, null);
      }
      expect(e.endReason).toBe('tutorial-clear');
      recordExpedition(s, e, 2);
      expect(s.shared.items['med-cure']).toBe(1);
      expect(s.shared.food.tutorial).toBe(1);
    }
  });
});
