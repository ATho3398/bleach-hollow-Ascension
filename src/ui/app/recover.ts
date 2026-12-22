// 튜토리얼 회복 안내 (app.ts 에서 나눔, C.936)

import { homeHp, setHomeHpOf, spaLeave } from '../../home';
import { RECOVER_SCENES } from '../../data/help';
import { cureRewardText, grantCureReward, grantFirstMealReward, grantRecoverFood, recoverFeedDone, recoverGrantBag, recoverStep } from '../../recoverTutorial';
import { tutorialOverlay, type TutorialAct } from '../tutorialOverlay';
import { spaExitFx } from '../spaView';
import { fullnessOfNest, previewHomeHp } from '../../engine/nest';
import { type FactionConfig, roomOf, worldMapOf } from '../../engine/faction';
import type { SaveData } from '../../game';
import { getOverlayHost, registerLayer } from '../bha/overlayHost';
import { el } from '../bha/dom';
import { BALANCE } from '../../config/balance';
import { openChestAtConsumables } from '../lcdScreens';
import { showToast } from '../bha/nest';
import type { AppCtx } from './ctx';

/** 튜토리얼 회복 안내 */
export function installRecover(ctx: AppCtx): void {
  const { nav } = ctx;
  /** 튜토리얼 보상 노란 알림이 떠 있는 시간 — 그동안 다음 안내 카드를 미룬다 (GDD 13-5 v6.335, C.624) */
  const TUTORIAL_REWARD_TOAST_MS = 2600;
  /** 튜토리얼 회복 안내가 진행 중이다 (GDD 123장 5 수정 v5.280, C.199) */
  ctx.recoverOpen = false;
  /** 회복 안내 먹이 카드: 먹인 순간 각본 값(배부름·체력 가득)을 넣는다 (방 onFed, GDD 132장 3) */
  ctx.recoverFedHook = null;

  /** 튜토리얼 보상 노란 알림 (GDD 13-5 v6.335 사용자 "그 노란 창으로 띄우고 음식 줘" — 획득 알림 규칙의 예외): 알림이 뜨는 순간 가방에 넣는다. 줄 차례가 아니면 아무것도 안 함 */
  //  다음 안내 카드는 알림이 사라진 뒤에 띄운다(TUTORIAL_REWARD_TOAST_MS) — 맨 위 가운데 알림을 다음 카드가 덮지 않게. 띄웠으면 true
  function cureRewardToast(s: SaveData): boolean {
    if (!grantCureReward(s)) return false;
    ctx.persist();
    showToast({ eyebrow: '빈사 치료 보상', title: cureRewardText(), center: true }, 0, TUTORIAL_REWARD_TOAST_MS);
    return true;
  }
  function firstMealToast(s: SaveData, faction: FactionConfig): boolean {
    const got = grantFirstMealReward(s);
    if (!got) return false;
    ctx.persist();
    const each = BALANCE.provisional.tutorialRecover.rewardEach;
    showToast({ eyebrow: '첫 식사 보상', title: `모든 일반 ${faction.nestActionsShort?.feed ?? faction.foodGroupName} +${each}`, meta: got.map(([f]) => faction.foodNames[f]).join(' · '), center: true }, 0, TUTORIAL_REWARD_TOAST_MS);
    return true;
  }

  /**
   * 튜토리얼 원정 뒤 회복 안내 (GDD 123장 5 수정 v5.280, C.199 · 129-2 2, C.206 · 144장 4, C.223): 카드 4장(GDD 193장 8, C.304 — 옛 7장)을 순서대로. 건너뛰기 없음.
   * 카드는 눌러야 할 버튼을 가리키기만 하고, 사용자가 원래 조작으로 해야 [다음]이 켜진다(행동을 대신 해 주는 버튼 없음).
   * 빈사 설명·가방 열기(구급상자 지급) → 구급상자 [사용] → 방 → (월드맵 물건 → 월드맵 →) 온천 들어가기(80%, 튜토리얼 온천 10초 — GDD 145장 1) → 방 → 먹이 주기 → '다음 할 일'.
   * 껐다 켜면 세이브 값에서 이어 간다(recoverStep). 띄웠으면 true
   */
  function runRecover(faction: FactionConfig): boolean {
    if (!ctx.save || ctx.recoverOpen || ctx.guideOpen) return false;
    const s = ctx.save;
    const start = recoverStep(s);
    if (!start) return false;
    cureRewardToast(s); // 빈사를 고친 뒤 '빈사가 풀렸다' 카드를 닫기 전에 껐다 켰으면 여기서 치료제 보상 알림 (GDD 245장 9 · 13-5 v6.335)
    ctx.recoverOpen = true;
    const props = roomOf(faction).props;
    const wm = worldMapOf(faction); // 온천 = 월드맵 장소 (GDD 153장 1)
    const HH = BALANCE.provisional.nest.homeHp;
    const TR = BALANCE.provisional.tutorialRecover;
    const pct = (x: number) => String(Math.round(x * 100));
    const vars = {
      chestName: props.chest, spaName: wm.places.spa, worldMapName: wm.name, dyingPct: pct(BALANCE.provisional.nest.care.dying.hpFraction), spaToPct: pct(TR.spaTo),
      spaHpPct: pct(HH.tutorialSpa.hpPerSecond), spaFullness: String(HH.tutorialSpa.fullnessPerSecond), spaCond: String(HH.tutorialSpa.conditionPerSecond), spaNormalSec: String(Math.round(1 / HH.spa.hpPerSecond)), // 튜토리얼 온천 10초 · 평소 약 20초 (GDD 164장 1)
      idleHpPct: pct(HH.idlePerMinute), // 옛 7/7 '회복 끝' 문구용(193장 8 에서 카드 삭제) — 주석 안에 묻혀 빠져 있어 카드가 빈 채 멈췄다 (GDD 155장 2)
      foodName: faction.foodNames[BALANCE.provisional.tutorialRecover.food], foodId: TR.food, nestName: faction.nestName, // '방' = 종족 이름 (GDD 176장 9)
      fullnessNow: '', // 배부름 카드 지금 값 — 카드를 띄울 때 채운다 (GDD 241-B 5)
    };
    const toRoom = () => {
      if (nav.top?.id !== 'room') ctx.nestScreen();
      else nav.top.render();
    };
    const onRoomRender = () => { if (nav.top?.id === 'room') nav.top.render(); }; // 지급한 먹이 개수가 독에 보이게
    const EPS = 1e-6;
    // 카드마다 (GDD 129-2 2): 카드는 눌러야 할 버튼만 가리킨다 — act = 원래 게임 조작으로 할 것(하기 전에는 [다음] 잠김), show = 카드가 뜰 때 지급, next = [다음] 뒤 할 일
    // 실제 조작: 가방 열기 → 구급상자 카드 눌러 [사용] → 월드맵 → 온천 → 먹이 주기. [다음]만으로 넘어가는 것은 설명 카드뿐
    const spaWay = '.bha-prop--outside, .bha-worldmap [data-place="spa"]'; // 방 → 월드맵 → 온천 (GDD 153장 1, 157장 4 단계 안내)
    // 썼으면 물건 창을 닫는다 (C.214): 시작 구급상자 3개(C.211)라 쓰고도 남아 창이 그대로 떠 있었고, 기기 초점이 창 안(닫기·흐린 [사용])에 갇혀 카드 [다음]으로 못 갔다
    const closeItemWhen = (done: boolean): boolean => {
      if (done) document.querySelector<HTMLButtonElement>('.bha-itemdialog .bha-itemmodal__close')?.click();
      return done;
    };
    let fedAt = s.nest.lastFedAt;
    let soaked = false;
    let inSpa = false;
    const steps: Record<string, { act?: TutorialAct; show?: () => void; next?: (go: () => void) => void; skip?: () => boolean }> = {
      // 빈사 설명 + 가방 열기를 한 카드로 (GDD 193장 8, C.304 — 옛 '빈사'·'치료' 2장)
      dying: {
        show: () => { recoverGrantBag(s); ctx.persist(); openChestAtConsumables(); }, // 가방을 열면 소모품 칸부터
        // 가방이 열리면 [다음] 없이 바로 다음 카드(가방 안 구급상자 옆 안내)로 — 가방 화면에 '열어 보자' 카드가 남아 목록을 덮지 않게 (GDD 182장 1)
        act: { selector: '.bha-prop--chest', autoFinish: true, done: () => nav.top?.id === 'chest' },
      },
      // 구급상자 다음은 방에서 온천 카드 (GDD 144장 4 — 방에서 포션 마시는 단계 삭제)
      // 빈사 치료 보상 (GDD 245장 9 · 13-5 v6.335): '빈사가 풀렸다!' 카드 [다음] 뒤 노란 알림 '빈사 치료 보상 — …' 이 뜰 때 치료제·회복 물건을 넣는다 (그 전엔 가방에 없음 · 옛 '가방에 회복 물건' 알림 대체)
      cure: { skip: () => !s.nest.collapsed, act: { selector: '[data-item="med-cure"]', done: () => {
        return closeItemWhen(!s.nest.collapsed); // 썼으면 물건 창을 닫는다 (C.214)
      } }, next: (go) => {
        toRoom();
        if (cureRewardToast(s)) holdInput(TUTORIAL_REWARD_TOAST_MS, go);
        else go();
      } },
      'to-spa': {
        // 온천에 들어가면(원래 조작, 방 → 월드맵 → 온천 단계 안내 — GDD 157장 4) 실제 시간으로 찬다 (GDD 139장 2 — 10초에 가득이라 시간을 흘리는 연출 없이 막대가 실시간으로 차오름).
        // 체력이 spaTo 에 닿으면 [다음]. 배부름이 먼저 바닥나 나왔으면 각본 값 spaTo 까지 채운다
        // GDD v6.005: 튜토리얼 온천은 가득 차는 순간 바로 나간다(머묾 0) — 카드 [다음] 없이 '체력이 가득 찼다!' 알림과 함께 걸어 나가 방으로
        act: { selector: `${spaWay}, .bha-spa__actor`, autoFinish: true, done: () => {
          if (soaked) return true;
          if (!s.nest.spa) {
            if (!inSpa) return false;
            if (homeHp(s).fraction < TR.spaTo - EPS) setHomeHpOf(s, TR.spaTo);
            ctx.persist();
            return (soaked = true);
          }
          if (nav.top?.id !== 'spa') return false;
          inSpa = true;
          return (soaked = previewHomeHp(s.nest, Date.now()).fraction >= TR.spaTo - EPS);
        } },
        // C.274 (GDD 180장 2 보충): 가득 차도 튜토리얼 온천은 저절로 나가지 않으므로, '온천' 카드 [다음] 에서 걸어 나가 방으로 (옛 '쉬기' 카드는 193장 8 에서 삭제)
        next: (go) => {
          showToast({ eyebrow: wm.places.spa, title: '체력이 가득 찼습니다!', center: true }, 0, 2000);
          const leave = () => { spaLeave(s); ctx.persist(); ctx.nestScreen(); go(); };
          if (!spaExitFx(leave)) leave();
        },
      },
      // 배부름 카드 (GDD 241-B 5): 지금 배부름 수치를 먼저 보여 준다 — 설명 카드([다음]), 펼친 먹이 줄 없이 방에서
      fullness: { show: () => toRoom() },
      feed: {
        // 먹인 순간(방 onFed) 각본 값을 넣어, 방 막대가 약 1초에 걸쳐 그 값까지 차는 걸 보여 준다 (GDD 132장 3)
        show: () => { grantRecoverFood(s); fedAt = s.nest.lastFedAt; ctx.recoverFedHook = () => recoverFeedDone(s, false); ctx.persist(); onRoomRender(); },
        // 먹는 연출(막대 차오름) 동안 창을 숨기고, 끝나면 같은 카드가 결과 '배가 든든해졌다.'로 바뀐다(GDD 13-5 ⑤ — 사용자 v6.335 "튜토창으로 설명하고") → [다음] 뒤 첫 식사 보상 알림.
        // 옛 결과 카드 '회복 끝'은 193장 8(C.304)에서 삭제 — '방에서 쉬어도 체력이 찬다'는 도움말 방 화면 요약으로
        act: { selector: `.bha-homedock__carebtn--feed, .bha-homedock__food[data-food="${TR.food}"]`, done: () => {
          if (s.nest.lastFedAt === fedAt) return false;
          if (ctx.recoverFedHook) recoverFeedDone(s, false); // 훅을 못 탔으면(다른 길로 먹임) 여기서 — 첫 식사 보상은 받을 차례로만
          ctx.recoverFedHook = null;
          ctx.persist();
          return true;
        } },
        // 끝나면: 펼친 먹이 줄이 남아 있으면 닫는다 — 옛 '회복 끝' 카드가 하던 일 (GDD 162장 2)
        next: (go) => {
          document.querySelector<HTMLButtonElement>('.bha-homedock__carebtn--feed[aria-expanded="true"]')?.click();
          // 첫 식사 보상 (GDD 241-B 5 · 13-5 v6.335): 노란 알림 '첫 식사 보상 — 모든 일반 먹이 +3' 이 뜰 때 일반 먹이 6종 각 rewardEach 개를 넣는다
          const shown = firstMealToast(s, faction);
          onRoomRender(); // 받은 먹이 개수가 독에 보이게
          if (shown) holdInput(TUTORIAL_REWARD_TOAST_MS, go);
          else go();
        },
      },
    };
    /** 투명한 막(recover-wait)으로 ms 동안 터치·기기 버튼을 받지 않다가 then */
    const holdInput = (ms: number, then: () => void): void => {
      const hold = el('div', 'bha-tut is-script is-nodim');
      hold.dataset.tutorial = 'recover-wait';
      getOverlayHost().append(hold);
      const offHold = registerLayer(hold, () => {});
      window.setTimeout(() => {
        offHold();
        hold.remove();
        then();
      }, ms);
    };
    const ids = RECOVER_SCENES.map((x) => x.id);
    // 이어 가기: 빈사 = 처음, 온천 = 방에서 온천 카드, 먹이 = 방에서 배부름 카드(GDD 241-B 5 — 먹이 카드 앞)
    const first = start === 'dying' ? 0 : start === 'spa' ? ids.indexOf('to-spa') : ids.indexOf('fullness');
    const show = (i: number): void => {
      const scene = RECOVER_SCENES[i];
      if (!scene) {
        ctx.recoverOpen = false;
        ctx.persist();
        ctx.runGuide('first-run-room', faction);
        return;
      }
      const st = steps[scene.id] ?? {};
      if (st.skip?.()) return show(i + 1);
      st.show?.();
      tutorialOverlay(faction, {
        scenes: [scene], name: 'recover', pauseLabel: null, finishLabel: '다음', vars: { ...vars, fullnessNow: String(Math.round(fullnessOfNest(s.nest))) }, // 배부름 카드는 지금 값 (GDD 241-B 5)
        script: { step: `회복 안내 ${i + 1} / ${RECOVER_SCENES.length}`, act: st.act },
        onFinish: (status) => {
          if (status !== 'completed') {
            ctx.recoverOpen = false;
            return;
          }
          // 화면이 바뀐 뒤 대상 위치를 잰다. 그 틈에도 투명한 막으로 누름을 막는다 — 틈에 다른 버튼(상점 등)을 누르면 다음 카드가 대상 없는 화면에 떠 갇혔다 (C.214)
          const go = () => holdInput(450, () => show(i + 1));
          if (st.next) st.next(go);
          else go();
        },
      });
    };
    {
      // 방은 이미 그려졌다. 앞선 알림(튜토리얼 달성 등)이 맨 위에서 다 사라진 뒤 첫 카드 (GDD 129장 3 — 알림이 카드를 가리지 않게, 최대 약 10초)
      // 기다리는 동안은 투명한 막이 방을 덮어 누름(터치·기기 ✓)을 받지 않는다 — 다른 화면으로 가 버리지 않게
      const hold = el('div', 'bha-tut is-script is-nodim');
      hold.dataset.tutorial = 'recover-wait';
      getOverlayHost().append(hold);
      const offHold = registerLayer(hold, () => {});
      let quiet = 0;
      let tries = 0;
      const wait = (): void => {
        quiet = document.querySelector('.bha-toast') ? 0 : quiet + 1;
        if (quiet < 2 && ++tries <= 40) return void window.setTimeout(wait, 250);
        offHold();
        hold.remove();
        show(first);
      };
      wait();
    }
    return true;
  }

  Object.assign(ctx, { TUTORIAL_REWARD_TOAST_MS, firstMealToast, runRecover } satisfies Partial<AppCtx>);
}
