// C.624 (GDD 13-1·13-5 v6.335): 튜토리얼 보상 = 노란 알림으로 보이고 그때 준다 · 튜토리얼 '한 번 마침' 공용 기록 = 계정 공용 키
// 사용자 "튜토에서 첫끼니 먹으면, 튜토창으로 설명하고, 그러고 첫 식사 보상, 모든 일반 먹이 +3 이런식으로 그 노란 창으로 띄우고 음식 줘. 빈사 치료도 똑같이 약들 그런식으로 주고"
import { readFileSync } from 'node:fs';
import { RECOVER_SCENES } from '../src/data/help';
import { describe, expect, it } from 'vitest';
import { ACCOUNT_COMMON_KEYS, applyAccountToDevice, collectDevice, type CloudAccount } from '../src/cloudSave';
import { BALANCE } from '../src/config/balance';
import { getFaction } from '../src/data/factions';
import { NORMAL_FOODS } from '../src/engine/foodPref';
import { sanitizeHelpState } from '../src/engine/tutorial';
import { newSaveData, SAVE_FORMAT_VERSION, type SaveData } from '../src/game';
import { cureRewardText, grantCureReward, grantFirstMealReward, recoverCure, recoverFeedDone, recoverGrantBag } from '../src/recoverTutorial';
import { markTutorialDoneHere, TUTORIAL_DONE_KEY, tutorialDoneHere } from '../src/saveSlots';
import { memStore } from './helpers/cloudTest';
import { uiSource } from './helpers/uiSource';

const account = (common: Record<string, string>): CloudAccount => ({
  meta: { v: 2, format: SAVE_FORMAT_VERSION, savedAt: 1000, device: 'other', build: '', base: null, slots: [], common },
  slots: [],
});

describe('튜토리얼 \'한 번 마침\' 기록 = 계정 공용 키 (C.624)', () => {
  it('계정에 같이 올라가고, 계정을 바꾸면 새 계정 것으로 바뀐다', () => {
    expect(ACCOUNT_COMMON_KEYS).toContain(TUTORIAL_DONE_KEY);
    const store = memStore();
    markTutorialDoneHere(store, 500);
    // 올리기: 기기 공용 키에 들어간다
    expect(collectDevice(store, { slot: 1, save: null }).common[TUTORIAL_DONE_KEY]).toBe(store.getItem(TUTORIAL_DONE_KEY));
    // 튜토리얼을 안 마친 계정으로 바꾸면 기록이 사라진다 (그 계정 슬롯에도 마친 판이 없으니 다시 생기지 않는다)
    expect(applyAccountToDevice(store, account({}))).toBe('ok');
    expect(store.getItem(TUTORIAL_DONE_KEY)).toBeNull();
    expect(tutorialDoneHere(store)).toBe(false);
    // 마친 계정으로 바꾸면 그 계정 기록이 들어온다
    const rec = JSON.stringify({ at: 777 });
    expect(applyAccountToDevice(store, account({ [TUTORIAL_DONE_KEY]: rec }))).toBe('ok');
    expect(store.getItem(TUTORIAL_DONE_KEY)).toBe(rec);
    expect(tutorialDoneHere(store)).toBe(true);
  });
});

describe('튜토리얼 보상 = 노란 알림 때 지급 (C.624, GDD 13-5 v6.335)', () => {
  const TR = BALANCE.provisional.tutorialRecover;
  const dying = () => {
    const s = newSaveData('hollow', 1000);
    s.help.tutorialSeen = true;
    s.help.guides.recover = 'pending';
    s.nest.collapsed = true;
    return s;
  };
  const normalFoods = (s: SaveData) => NORMAL_FOODS.map((f) => s.shared.food[f] ?? 0);

  it('빈사 치료: 화면 길(reward=false)은 치료만 — 치료제·회복 물건은 알림 때 grantCureReward 로 한 번', () => {
    const s = dying();
    recoverGrantBag(s);
    expect(recoverCure(s, 2000, false)).toBe(true);
    expect(s.nest.collapsed).toBe(false);
    for (const id of Object.keys(TR.cureReward)) expect(s.shared.items[id] ?? 0, id).toBe(0); // 알림 전엔 가방에 없음 (구급상자는 안내용 1개를 썼다)
    expect(grantCureReward(s)).toBe(true);
    for (const [id, n] of Object.entries(TR.cureReward)) expect(s.shared.items[id], id).toBe(n);
    expect(grantCureReward(s)).toBe(false); // 한 번만
  });

  it('첫 식사: 화면 길(reward=false)은 받을 차례로만 — 일반 먹이 6종 각 3은 알림 때 grantFirstMealReward 로 한 번 · 세이브 왕복에도 차례 유지', () => {
    const s = dying();
    s.nest.collapsed = false;
    const before = normalFoods(s);
    recoverFeedDone(s, false);
    expect(normalFoods(s)).toEqual(before);
    expect(s.help.guides.recover).toBe('done');
    expect(s.help.guides['recover-feed-reward']).toBe('pending');
    expect(sanitizeHelpState(JSON.parse(JSON.stringify(s.help))).guides['recover-feed-reward']).toBe('pending'); // 껐다 켜도 방에서 알림
    const got = grantFirstMealReward(s);
    expect(got?.map(([f]) => f)).toEqual([...NORMAL_FOODS]);
    expect(normalFoods(s)).toEqual(before.map((n) => n + TR.rewardEach));
    expect(grantFirstMealReward(s)).toBeNull();
    expect(normalFoods(s)).toEqual(before.map((n) => n + TR.rewardEach));
  });

  it('헤드리스·건너뛰기 길(기본 reward=true)은 지금처럼 바로 준다 · 이미 회복 안내를 마친 옛 세이브엔 다시 주지 않는다', () => {
    const s = dying();
    s.nest.collapsed = false;
    const before = normalFoods(s);
    recoverFeedDone(s);
    expect(normalFoods(s)).toEqual(before.map((n) => n + TR.rewardEach));
    expect(s.help.guides['recover-feed-reward']).toBe('done');
    const old = newSaveData('hollow', 1000);
    old.help.guides.recover = 'done'; // C.624 전에 마친 세이브 (그때 이미 받음)
    expect(grantFirstMealReward(old)).toBeNull();
  });

  it('알림 문구: 빈사 치료 보상 = 실제 지급 목록(같은 갈래·같은 개수끼리 묶음) · 첫 식사 보상 = 종족 돌보기 이름', () => {
    expect(cureRewardText()).toBe('구급상자·링거·에너지 드링크 +3 · 소형 회복약 +3 · 중형 회복약 +2 · 대형 회복약 +1');
    const app = uiSource('app');
    expect(app).not.toContain('가방에 회복 물건이 들어왔다');
    expect(app).toContain("eyebrow: '빈사 치료 보상'");
    expect(app).toContain("eyebrow: '첫 식사 보상', title: `모든 일반 ${faction.nestActionsShort?.feed ?? faction.foodGroupName} +${each}`");
    expect(getFaction('hollow').nestActionsShort?.feed).toBe('식사'); // C.708 호로 = 사신 음식 용어
    expect(getFaction('shinigami').nestActionsShort?.feed).toBe('식사');
    // 첫 끼니 결과 카드 (먹는 연출 뒤 같은 카드가 결과로 바뀌고 [다음] → 알림)
    const feed = RECOVER_SCENES.find((x) => x.id === 'feed'); // C.918: 대사 = lines.json recover.feed.done
    expect(feed?.done).toBe('이제 배가 든든해유~~!'); // C.897 네루 말투
  });
});
