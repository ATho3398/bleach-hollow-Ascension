// C.613 (GDD 5-8·4절 v6.329): 빈사 치료 보상 싸구려 간식 5 삭제 — 사용자 "그거 왜 빈사치료 보상으로 줌? 주지 마. 먹이 튜토 하면 잔뜩 주잖아."
// 빈사 치료 보상 = 치료제·회복 물건만(tutorialRecover.cureReward). 먹이 안내('첫 끼니') 차례 가방 먹이 = 첫 끼니뿐 — 새 게임 처음부터 먹이 안내까지 한 줄로 묶는다
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/config/balance';
import { advance, branchChoices, chooseAbsorb, createExpedition, enterBranchNode, finishBattle, resolveEvent, startBattle } from '../src/engine/expedition';
import { claimTutorialGoals, newSaveData, recordExpedition } from '../src/game';
import { grantCureReward, recoverCure, recoverSpa, recoverStep } from '../src/recoverTutorial';

const foodOf = (s: ReturnType<typeof newSaveData>) => Object.fromEntries(Object.entries(s.shared.food).filter(([, n]) => (n as number) > 0));

describe('빈사 치료 보상 = 치료제·회복 물건만 (C.613)', () => {
  it('tutorialRecover 에 먹이 보상 칸(cureFood)이 없다 · 치료제는 그대로', () => {
    expect('cureFood' in BALANCE.provisional.tutorialRecover).toBe(false);
    expect(BALANCE.provisional.tutorialRecover.cureReward).toEqual({ 'med-cure': 3, 'med-iv': 3, 'med-energy': 3, 'heal-patch': 3, 'battle-potion': 2, 'heal-salve': 1 });
    expect(BALANCE.provisional.tutorialRecover.rewardEach).toBe(3); // 첫 끼니 뒤 일반 먹이 3개씩은 그대로 (v6.317)
  });
  it('빈사가 풀리면 치료제만 들어오고 먹이는 그대로', () => {
    const s = newSaveData('hollow', 1);
    s.help.guides.recover = 'pending';
    const before = foodOf(s);
    expect(grantCureReward(s)).toBe(true);
    expect(foodOf(s)).toEqual(before);
    expect(s.shared.items['med-cure']).toBe(3);
  });
});

describe('새 게임 → 튜토리얼 미로 → 빈사 치료 → 온천 → 먹이 안내 차례: 가방 먹이 = 첫 끼니뿐', () => {
  it('어느 갈래로 가도 먹이 안내 때 먹이는 첫 끼니 1개뿐 (주먹밥·구운 고기·간식 없음)', () => {
    for (const pick of [0, 1]) {
      const now = Date.UTC(2026, 11, 2, 9, 0, 0);
      const s = newSaveData('hollow', now);
      s.help.tutorialSeen = true;
      const e = createExpedition({ factionId: 'hollow', seed: 7 + pick, runId: 1, hunger: s.nest.hunger, condition: s.nest.condition, deck: [], build: s.build, evolution: s.evolution, tutorial: true, branch: { dungeon: 'tutorial' } });
      for (let g = 0; g < 40 && e.phase !== 'ended'; g++) {
        if (e.phase === 'moving') {
          const ch = branchChoices(e);
          if (ch.length) enterBranchNode(e, ch[pick]!);
          else advance(e);
        } else if (e.phase === 'battle') {
          const b = startBattle(e);
          b.enemy.hp = 0;
          b.status = 'won';
          finishBattle(e, b);
        } else if (e.phase === 'absorb') chooseAbsorb(e, null);
        else if (e.phase === 'event') resolveEvent(e, null); // 갈림길 다음 칸 보물 방 (C.617)
      }
      expect(e.endReason).toBe('tutorial-clear');
      recordExpedition(s, e, now);
      claimTutorialGoals(s, now);
      expect(recoverStep(s)).toBe('dying');
      recoverCure(s, now);
      recoverSpa(s, now);
      expect(recoverStep(s)).toBe('feed');
      expect(foodOf(s)).toEqual({ tutorial: 1 });
    }
  });
});
