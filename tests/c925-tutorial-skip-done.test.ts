// C.925 (GDD 13-1, 사용자 2026-12-19 "튜토 끝나고 튜토리얼 건너뛰기 안사라짐. 수정" · "튜토에 뭐 해방 설명에 레스렉시온하면 어쩌구 이건 빼")
// 원인: 버튼은 화면이 바뀌거나 새 안내 카드가 붙을 때만 다시 판정했다 — 마지막 안내('다음 할 일', first-run-room)를 닫아도 방 그대로라 남았다.
// 고침: 저장(persist)할 때마다 버튼이 떠 있고 조건이 깨졌으면 다시 판정. 조건 자체는 세이브 값(tutorialFinished)이라 옛 세이브도 같다.
// 브라우저 확인 = scripts/c925-proof.cjs (고치기 전 버튼 남음 → 고친 뒤 사라짐)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { finishGuide, newSaveData, tutorialFinished, tutorialInProgress } from '../src/game';
import { skipTutorial } from '../src/tutorialSkip';
import lines from '../src/data/tutorial/lines.json';
import { uiSource } from './helpers/uiSource';

/** app.ts 버튼 조건과 같은 세이브 쪽 조건 (슬롯·원정·기기 기록 빼고) */
const skipAllowed = (s: ReturnType<typeof newSaveData>) => tutorialInProgress(s) && !tutorialFinished(s);

describe('C.925 튜토리얼을 마친 세이브엔 [튜토리얼 건너뛰기]가 없다', () => {
  it('마지막 안내만 남은 판 = 버튼 조건 참 → 마지막 안내를 마치면 거짓', () => {
    const s = newSaveData('hollow', 1000);
    skipTutorial(s, 2000, 7);
    s.help.guides['first-run-room'] = 'pending';
    expect(skipAllowed(s)).toBe(true);
    finishGuide(s, 'first-run-room', 3000);
    expect(tutorialFinished(s)).toBe(true);
    expect(skipAllowed(s)).toBe(false);
  });
  it('튜토리얼 완료 옛 세이브(완료 = 기존 진행 기록) → 조건 거짓', () => {
    for (const fid of ['hollow', 'shinigami']) {
      const s = newSaveData(fid, 1000);
      skipTutorial(s, 2000, 7);
      expect(skipAllowed(s)).toBe(false);
    }
  });
  it('저장할 때마다 버튼을 다시 판정한다 (같은 화면에서 튜토리얼이 끝나도 사라짐)', () => {
    const app = uiSource('app');
    const persist = app.slice(app.indexOf('const persist = () => {'), app.indexOf('const persist = () => {') + 1200);
    expect(persist).toContain('if (tutSkipBtn && !canSkipTutorial()) tickTutorialSkip();');
  });
});

describe('C.925 해방 설명에서 레스렉시온(해방 이름 바뀜) 문장을 뺐다', () => {
  it('battle.liberation.body 에 승급·해방 이름 바뀜 설명이 없다 · 나머지 문장은 그대로', () => {
    const body = (lines as { lines: { id: string; text: string }[] }).lines.find((l) => l.id === 'battle.liberation.body')!.text;
    expect(body).not.toContain('{liberation.name}');
    expect(body).not.toContain('{ascensionName}');
    expect(body).toContain('캐릭터를 눌러 해방해유!');
    expect(body).toContain('{absorbActionName}할 수 있어유');
  });
});
