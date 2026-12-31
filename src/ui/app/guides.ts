// 홈 도입·해금 안내·도움말·안내 다시 보기 (app.ts 에서 나눔, C.940)

import { trait4CondsOfNest } from '../../engine/evolution/traitPool';
import { ENEMIES } from '../../data/enemies';
import { FACTIONS } from '../../data/factions';
import { createCombat, liberationStartGaugeOf, newCombatScript } from '../../engine/combat';
import { buildCombatParams } from '../../engine/absorb';
import { GUIDES, guideVars, HOME_INTRO, type SceneGuideId, type TutorialScene } from '../../data/help';
import { tutorialOverlay, type TutorialAct } from '../tutorialOverlay';
import { runActGuide } from '../actGuide';
import { applyEvolutionToParams } from '../../engine/evolution';
import { applyDifficultyToParams, enemyAtDifficulty, recommendedDifficulty } from '../../engine/difficulty';
import { type FactionConfig, marketOf, roomOf, worldMapOf } from '../../engine/faction';
import { artSkinOf, firstRunPending, tilesUnlocked, artTierIndexOf, statBonusOf, hogyokuDamageOfSave, finishGuide, tileGuideSynthTile, wandererHere } from '../../game';
import { battleView } from '../battleView';
import { blockInput } from '../bha/overlayHost';
import { setBgm } from '../bgm';
import { openChestAtGear } from '../lcdScreens';
import { helpOverlay, type HelpScreenId } from '../helpView';
import { guidePending, markGuideDone, markTutorialSeen, shouldAutoShowTutorial, type TextGuideId } from '../../engine/tutorial';
import { playBirth } from '../birthFx';
import { showGuide } from '../guideView';
import { tutorialGoalsView } from '../tutorialGoalsView';
import { rankUnlocked } from '../../engine/rank';
import { FEATURE_IDS, featureName, featureUnlocked, UNLOCK_GUIDES } from '../../engine/unlocks';
import { trackFaction, battleBasis } from './labels';
import type { AppCtx } from './ctx';

/** 홈 도입·해금 안내·도움말·안내 다시 보기 */
export function installGuides(ctx: AppCtx): void {
  const { nav, root } = ctx;
  /** 처음 켰을 때 홈 안내가 떠 있다 (GDD 131장, C.207) */
  ctx.homeIntroOpen = false;
  /** 첫 모험 강제 중 (GDD 131장 2): 방은 월드맵 물건(모험 문)만, 월드맵은 모험만 */
  ctx.forceAdventure = false;
  const FORCE_HINT = { eyebrow: '튜토리얼', title: '먼저 모험을 떠나자', meta: '' };

  /** 홈 안내 카드 (GDD 131장 1): 첫 카드 + 방에 실제로 있는 물건·독 버튼(대상이 화면에 없으면 뺀다). 이름은 종족 설정에서 */
  function homeIntroScenes(faction: FactionConfig): { scenes: TutorialScene[]; vars: Record<string, string> } {
    const props = roomOf(faction).props;
    const mk = marketOf(faction);
    const wm = worldMapOf(faction);
    const care = (['feed', 'sleep'] as const).map((a) => faction.nestActionsShort?.[a] ?? faction.nestActions[a]).join('·'); // 교감 버튼 삭제 (C.914)
    const vars = {
      outsideName: props.outside, adventureName: wm.places.adventure, towerName: wm.places.tower, altarName: props.altar, bookName: props.book, chestName: props.chest, marketName: mk.name, worldName: wm.name, careNames: care,
    };
    const shown = (sc: TutorialScene) => sc.targets.some((t) => document.querySelector(t.slice(1)) !== null);
    const scenes: TutorialScene[] = [{ id: 'intro', ...HOME_INTRO.intro }, ...HOME_INTRO.items.filter(shown)]; // 3장 (GDD 193장 8): 방·상태·체력 → 돌보기 → 첫 모험
    return { scenes, vars };
  }

  /**
   * 처음 켰을 때 홈 안내 → 첫 모험 강제 (GDD 131장, C.207): 새 세이브(첫 원정 전)의 첫 방. 회색 덮개·건너뛰기 없음.
   * 카드마다 [다음] → 마지막 카드 = 월드맵 물건만 켜고 나머지 방 버튼 흐린 잠김, 월드맵은 모험만. 실제 버튼을 눌러 떠나면 끝(본 것으로 저장).
   * 뒤로 = 짧은 안내. 띄웠으면 true
   */
  function runHomeIntro(faction: FactionConfig): boolean {
    if (!ctx.save || ctx.homeIntroOpen || ctx.guideOpen || birthOpen || ctx.recoverOpen) return false;
    const s = ctx.save;
    if (!guidePending(s.help, 'home-intro') || !firstRunPending(s)) return false;
    ctx.homeIntroOpen = true;
    const intro = homeIntroScenes(faction);
    // 맨 앞 = 네루 환영 인사 (GDD 13-2, C.918): 새 세이브 첫 진입(홈 안내 차례)에만 — 다시 보기엔 없음. 대사 = lines.json welcome.*
    const scenes: TutorialScene[] = [{ id: 'welcome', ...HOME_INTRO.welcome }, ...intro.scenes];
    const vars = intro.vars;
    const total = scenes.length + 1;
    const show = (i: number): void => {
      const scene = scenes[i];
      if (scene) {
        tutorialOverlay(faction, {
          scenes: [scene], name: 'home-intro', pauseLabel: null, finishLabel: '다음', vars,
          script: { step: `홈 안내 ${i + 1} / ${total}`, onPrev: i > 0 ? () => show(i - 1) : undefined }, // [이전] (GDD 229장 1)
          onFinish: (st) => (st === 'completed' ? show(i + 1) : void (ctx.homeIntroOpen = false)),
        });
        return;
      }
      // 마지막: 첫 모험 강제 — 방을 잠금 모습으로 다시 그리고, 실제 버튼(월드맵 물건 → 모험)을 눌러 떠나야 끝난다
      ctx.forceAdventure = true;
      if (nav.top?.id === 'room') nav.top.render();
      const go = '.bha-prop--outside, .bha-worldmap [data-place="adventure"]';
      // 월드맵 물건 → 모험, 누를 때마다 카드·강조가 따라간다 (GDD 132장 1)
      const last = { ...HOME_INTRO.last, targets: go.split(', ').map((x) => `@${x}`) };
      window.setTimeout(() => tutorialOverlay(faction, {
        scenes: [last], name: 'home-intro', pauseLabel: null, finishLabel: '다음', vars,
        script: { step: `홈 안내 ${total} / ${total}`, act: { selector: go, autoFinish: true, done: () => nav.top !== undefined && nav.top.id !== 'room' && nav.top.id !== 'worldmap' } },
        onFinish: () => {
          ctx.forceAdventure = false;
          ctx.homeIntroOpen = false;
          markGuideDone(s.help, 'home-intro');
          ctx.persist();
        },
      }), 300); // 잠금 모습으로 다시 그린 뒤 대상 위치를 잰다
    };
    show(0);
    return true;
  }

  /** 해금 안내 카드 순서 = 해금 표 순서 (GDD 241-0) */
  const UNLOCK_GUIDE_ORDER: TextGuideId[] = ['hogyoku-appear', 'hogyoku-resonance', ...FEATURE_IDS.map((id) => UNLOCK_GUIDES[id])]; // 붕옥 등장 컷이 먼저 (GDD 243장 1)

  /** 한 번만 뜨는 안내 (C.120): 띄울 차례면 띄우고 본 것으로 저장. 띄웠으면 true */
  function runGuide(id: TextGuideId, faction: FactionConfig, o: { finishLabel?: string; pauseLabel?: string; onDone?: () => void } = {}): boolean {
    if (!ctx.save || ctx.guideOpen || !guidePending(ctx.save.help, id)) return false;
    ctx.guideOpen = true;
    showGuide(faction, id, { ...o, onDone: () => {
      ctx.guideOpen = false;
      finishGuide(ctx.save!, id); // 튜토리얼 끝(first-run-room)이면 그 직전까지 멈춘 시계로 정산한 뒤 끝낸다 (GDD 13-5 v6.200)
      ctx.persist();
      o.onDone?.();
    } });
    return true;
  }

  /** 해금 안내 카드 (GDD 241-0, C.394): 방에 돌아왔을 때 띄울 차례인 것을 표 순서대로 하나씩 이어서 — 장비 → 타일 → 출정품 → 본능 수련 → 번호 쟁탈전 → 펫 */
  function runUnlockGuides(faction: FactionConfig): boolean {
    for (const id of UNLOCK_GUIDE_ORDER) {
      if (id === 'unlock-gear') {
        if (runGearGuide(faction)) return true;
        continue;
      }
      if (runActedGuide(id, faction)) return true;
    }
    return false;
  }

  /**
   * 해금·타일 안내 = 따라 하기 (GDD 13-6 v6.568, C.854 — 사용자 2026-12-14 "합성이랑 이런거 초반 튜토처럼 직접 유도하고"):
   * 실제 버튼(가방 → 탭 → 합성 …)을 강조하고 직접 눌러 넘어간다 (actGuide.ts, 길은 guides.json stages). 타일 합성 장이 뜰 때 같은 타일 3장이 없으면 1번만 준다(tileGuideSynthTile, provisional)
   */
  function runActedGuide(id: TextGuideId, faction: FactionConfig): boolean {
    if (!ctx.save || ctx.guideOpen || !guidePending(ctx.save.help, id)) return false;
    const s = ctx.save;
    const feature = FEATURE_IDS.find((f) => UNLOCK_GUIDES[f] === id);
    if (feature === 'rankBattle' && !rankUnlocked(s.evolution)) return false; // 이번 생에 잠겨 있으면 따라 할 곳이 없다 — 열린 뒤에 띄운다 (C.1007)
    ctx.guideOpen = true;
    runActGuide(faction, id, {
      label: feature === 'tiles' ? '타일 안내' : feature ? `${featureName(faction, feature)} 안내` : id.startsWith('hogyoku') ? '붕옥 안내' : '안내',
      onShow: (sceneId): Record<string, string> | void => {
        if (id === 'tile-intro' && sceneId === 'synth') {
          const t = tileGuideSynthTile(s);
          ctx.persist();
          return t ? { synthTile: t } : {};
        }
        if (id === 'tile-intro' && sceneId === 'result') {
          const made = document.querySelector<HTMLElement>('.bha-tsynth[data-synthed]')?.dataset.synthed;
          return made ? { synthMade: made } : {};
        }
      },
      onDone: () => {
        ctx.guideOpen = false;
        finishGuide(s, id);
        ctx.persist();
        window.setTimeout(() => { if (nav.top?.id === 'room') runUnlockGuides(faction); }, 250);
      },
    });
    return true;
  }

  /**
   * 우라하라 첫 마주침 안내 (GDD 5-5 v6.333, C.618 — 사용자 "처음 조우할 때 … 홈으로 돌아오면 우라하라 상점에 관한 설명 튜토리얼로 진행"): 처음 마주친 모험에서 돌아와 방에 오면 한 번.
   * 카드 1 = 실제 조작(단계: 방 월드맵 물건 → 월드맵 시장 → 시장 우라하라, 강조가 지금 화면 대상을 따라감) — 우라하라 창이 열리면 저절로 다음,
   * 카드 2 = 품목·첫 방문 반값·떠나는 시간 설명. 이미 떠났으면 안내 없이 본 것으로(첫 방문 품목도 그 방문과 함께 끝). 한 번만(help.guides 'wanderer-intro')
   */
  function runWandererGuide(faction: FactionConfig): boolean {
    if (!ctx.save || ctx.guideOpen || !guidePending(ctx.save.help, 'wanderer-intro')) return false;
    const s = ctx.save;
    const finish = (): void => {
      ctx.holdForGuide();
      ctx.wandererHeld = null;
      ctx.guideOpen = false;
      markGuideDone(s.help, 'wanderer-intro');
      ctx.persist();
    };
    if (!wandererHere(s)) {
      finish();
      return false;
    }
    ctx.guideOpen = true;
    ctx.wandererHeld = { save: s, at: Date.now() }; // 안내 중에는 떠나지 않는다
    /** 와 있나 — 안내 중 멈춘 시간을 먼저 반영하고 본다 (앱을 오래 가려 두었다 돌아온 직후에도) */
    const here = (): boolean => {
      ctx.holdForGuide();
      return wandererHere(s);
    };
    const scenes = GUIDES['wanderer-intro'];
    const acts: Record<string, TutorialAct | undefined> = {
      go: { selector: '.bha-prop--outside, .bha-worldmap [data-place="market"], [data-spot="wanderer"]', autoFinish: true, done: () => nav.top?.id === 'wanderer' || !here() }, // 어떤 까닭으로든 떠났으면 가리킬 곳이 없다 → 안내를 끝낸다
    };
    const show = (i: number): void => {
      const scene = scenes[i];
      if (!scene || !here()) return finish();
      if (scene.id === 'go' && nav.top?.id === 'wanderer') return show(i + 1);
      tutorialOverlay(faction, {
        scenes: [scene], name: 'wanderer-intro', pauseLabel: null, finishLabel: i === scenes.length - 1 ? '알겠어요' : '다음', vars: guideVars(faction),
        script: { step: `우라하라 안내 ${i + 1} / ${scenes.length}`, act: acts[scene.id], skip: true },
        onFinish: (status) => {
          if (status !== 'completed') return finish();
          window.setTimeout(() => show(i + 1), 500); // 우라하라 창이 다 그려진 뒤
        },
      });
    };
    show(0);
    return true;
  }

  /**
   * 장비 해금 안내 = 따라 하기 (GDD 243장 3): ① 가방을 눌러 장비 탭 열기 ② 받은 낡은 방어구를 [착용](방어구 칸이 차면 [다음] — 무기는 고유 무기, C.583) ③ 강화 설명.
   * 실제 조작 카드(TutorialAct) — 그동안 눌러도 되는 것은 가방·장비 카드·상세 창뿐. 낄 장비가 없는 종류는 기다리지 않는다(보관함이 가득이라 못 받은 옛 세이브)
   */
  function runGearGuide(faction: FactionConfig): boolean {
    if (!ctx.save || ctx.guideOpen || !guidePending(ctx.save.help, 'unlock-gear')) return false;
    const s = ctx.save;
    ctx.guideOpen = true;
    const scenes = GUIDES['unlock-gear'];
    const worn = (): boolean => (['armor'] as const).every((k) => s.shared.gear.equipped[k] !== null || !s.shared.gear.items.some((it) => it.kind === k));
    const acts: Record<string, TutorialAct | undefined> = {
      open: { selector: '.bha-prop--chest', autoFinish: true, done: () => document.querySelector('.bha-equip-page') !== null },
      wear: { selector: '.bha-equip-page .bha-eqright .bha-itemcard, .bha-equip-page .bha-eqslot[data-slot], .bha-itemdialog, .bha-prop--chest', done: worn }, // 가방을 닫아 버려도 다시 열 수 있게 가방도
    };
    const finish = (): void => {
      ctx.guideOpen = false;
      markGuideDone(s.help, 'unlock-gear');
      ctx.persist();
      window.setTimeout(() => { if (nav.top?.id === 'room') runUnlockGuides(faction); }, 250);
    };
    const show = (i: number): void => {
      const scene = scenes[i];
      if (!scene) return finish();
      // 이미 한 단계는 건너뛴다 (가방이 이미 열려 있음 · 이미 다 낌)
      if (scene.id === 'open' && document.querySelector('.bha-equip-page')) return show(i + 1);
      if (scene.id === 'wear' && worn() && i > 0) return show(i + 1);
      if (scene.id === 'open') openChestAtGear();
      tutorialOverlay(faction, {
        scenes: [scene], name: 'unlock-gear', pauseLabel: null, finishLabel: i === scenes.length - 1 ? '알겠어요' : '다음', vars: guideVars(faction),
        script: { step: `장비 안내 ${i + 1} / ${scenes.length}`, act: acts[scene.id], skip: true }, // C.928 (검수504 8번): 타일·전투 소모품 따라 하기처럼 [건너뛰기]
        onFinish: (status) => {
          if (status !== 'completed') return finish();
          window.setTimeout(() => show(i + 1), 300);
        },
      });
    };
    show(0);
    return true;
  }

  /** 첫 시작 탄생 연출이 재생 중이다 (GDD 74장, C.126) */
  let birthOpen = false;
  /** 새 세이브가 방에 처음 들어올 때 한 번: help.guides['birth'] 가 pending 이면 재생하고 본 것으로 저장. 연출이 없는 종족은 바로 본 것으로 */
  function runBirth(faction: FactionConfig): void {
    if (!ctx.save || birthOpen || !guidePending(ctx.save.help, 'birth')) return;
    const room = () => root.querySelector<HTMLElement>('.bha-room');
    const h = playBirth(faction, {
      onReveal: () => {
        const r = room();
        r?.classList.remove('is-birthing');
        r?.classList.add('is-born');
        window.setTimeout(() => room()?.classList.remove('is-born'), 800);
      },
      onDone: () => {
        birthOpen = false;
        // 연출 끝 → 홈 안내가 뜰 때까지 입력을 막는다 (GDD 176장 5: 틈에 ✓ 가 월드맵을 열던 문제). 안내 레이어는 runHomeIntro 안에서 바로 등록된다
        const release = blockInput();
        window.setTimeout(() => {
          try {
            if (nav.top?.id === 'room') runHomeIntro(faction); // 탄생 연출 뒤 홈 안내 (GDD 131장)
          } finally {
            release();
          }
        }, 300);
        if (!ctx.save) return;
        markGuideDone(ctx.save.help, 'birth');
        ctx.persist();
      },
    });
    if (!h) {
      markGuideDone(ctx.save.help, 'birth');
      ctx.persist();
      return;
    }
    birthOpen = true;
    room()?.classList.add('is-birthing');
  }

  /** 도움말에 쓸 종족: 세이브가 있으면 그 종족, 없으면(시작 화면) 등록된 첫 종족 */
  const helpFaction = (): FactionConfig => (ctx.save ? trackFaction(ctx.save) : FACTIONS[0]!);

  /** 첫 전투 직전 튜토리얼 (GDD 14-2): 아직 안 봤을 때만. 끝내거나 건너뛰면 본 것으로 저장한다 */
  const tutorialFor = () =>
    ctx.save && shouldAutoShowTutorial(ctx.save.help)
      ? { onDone: () => { markTutorialSeen(ctx.save!.help); ctx.persist(); } }
      : undefined;

  /** 도움말을 연다. 튜토리얼 다시 보기는 체험 전투(기록 없음)에서 튜토리얼을 다시 연다 */
  function openHelp(screen: HelpScreenId | undefined, canReplay: boolean, onClose: () => void = () => {}): void {
    const faction = helpFaction();
    // canReplay 가 false 면(원정 화면: 시간이 흐르는 화면 위에서 체험 전투로 갈아타지 않는다) 다시 보기는 숨긴다
    // 첫 걸음 목표 (GDD 100장 #80): ··· 메뉴의 '튜토리얼' 대신 도움말 머리 [목표] — 세이브가 있고 화면을 바꿔도 되는 곳에서만
    const s = ctx.save;
    // 목표 화면 뒤로 = 연 도움말로 다시 (C.666 — 옛: 도움말을 건너뛰고 그 밑 화면으로 두 단계 갔다)
    const onGoals = canReplay && s ? () => nav.push({ id: 'tutorials', beforeBack: () => queueMicrotask(() => openHelp(screen, canReplay, onClose)), render: () => { setBgm('nest'); tutorialGoalsView(root, trackFaction(s), s, () => tutorialDemo(trackFaction(s))); root.scrollTop = 0; } }) : undefined;
    helpOverlay(faction, { screen, onClose, onReplayTutorial: canReplay ? () => tutorialDemo(faction) : undefined, replays: canReplay ? guideReplays(faction) : undefined, onGoals });
  }

  /** 안내 다시 보기 (GDD 64장 3번·67장 4번): 첫 원정 안내(걷기·조우 → 흡수 4갈래 → 다음 할 일), 타일 안내(받은 타일 → 덱·배치·조합 → 뽑기)는 타일이 열린 뒤에만 */
  function guideReplays(faction: FactionConfig): { label: string; run: () => void }[] {
    const chain = (ids: (TextGuideId | SceneGuideId)[]) => () => {
      const next = (i: number): void => {
        if (i < ids.length) showGuide(faction, ids[i]!, { finishLabel: i === ids.length - 1 ? '닫기' : '다음 안내', replay: true, onDone: () => next(i + 1) });
      };
      next(0);
    };
    const out = [{ label: '첫 모험 안내', run: chain(['first-run', 'first-absorb', 'first-run-room']) }];
    // 홈 안내 다시 보기 (GDD 131장 3): 방에서 연 도움말일 때만(대상이 방 버튼) — 설명 카드만, 강제 없음
    if (nav.top?.id === 'room') out.unshift({ label: '홈 안내', run: () => {
      const { scenes, vars } = homeIntroScenes(faction);
      tutorialOverlay(faction, { scenes, name: 'home-intro', pauseLabel: null, finishLabel: '닫기', vars, replay: true, onFinish: () => undefined });
    } });
    if (faction.birthFx) out.push({ label: '탄생 연출', run: () => void playBirth(faction) });
    if (ctx.save && tilesUnlocked(ctx.save)) out.push({ label: '타일 안내', run: chain(['tile-intro', 'tile-draw']) }); // 'tile-plan'(길 배치판 안내)은 뺌 — 미로 모험엔 배치판이 없다 (C.720)
    // 해금 안내 다시 보기 (GDD 241-0): 열린 것만
    if (ctx.save) for (const id of FEATURE_IDS) {
      const g = UNLOCK_GUIDES[id];
      if (g !== 'tile-intro' && featureUnlocked(ctx.save, id)) out.push({ label: `${featureName(faction, id)} 안내`, run: chain([g]) });
    }
    return out;
  }

  /** 튜토리얼 다시 보기: 연습 상대 하나와의 체험 전투를 튜토리얼과 함께 연다. 결과는 기록하지 않는다 */
  function tutorialDemo(faction: FactionConfig): void {
    ctx.open('tutorial-demo', () => runTutorialDemo(faction), true);
  }

  function runTutorialDemo(faction: FactionConfig): void {
    // 체험 전투의 적 = 내 단계의 권장 난이도 ★ (GDD 32-1)
    const star = recommendedDifficulty(ctx.save?.evolution.tierIndex ?? 0);
    const enemy = enemyAtDifficulty(ENEMIES.find((e) => e.class === 'normal' && !e.testOnly) ?? ENEMIES[0]!, star);
    const params = ctx.save ? buildCombatParams(ctx.save.build, faction.id) : undefined;
    if (ctx.save && params) {
      applyEvolutionToParams(params, ctx.save.evolution, faction.id, statBonusOf(ctx.save).total, ctx.save.training.completed, hogyokuDamageOfSave(ctx.save));
      if (params.trait4) params.trait4 = { ...params.trait4, conds: trait4CondsOfNest(ctx.save.nest, ctx.save.rebirth.count) }; // 4단계 특성 조건 (GDD 8-6)
      applyDifficultyToParams(params, star);
      params.liberationStartGauge = liberationStartGaugeOf();
    }
    // 다시 보기도 첫 원정 첫 전투와 같은 각본 전투 (GDD 123장 5, C.199 — 옛 '직접 해 보기' 대체)
    const s = createCombat(Math.floor(Math.random() * 2 ** 32), { enemy, params, script: newCombatScript(faction.tutorial?.blockFamily) }); // 각본 블록 계열 = 종족 설정 (GDD 13절 v6.243, C.562)
    setBgm('battle');
    battleView(root, faction, s, {
      tierIndex: ctx.save ? artTierIndexOf(ctx.save) : undefined,
      ...(ctx.save ? battleBasis(ctx.save) : {}),
      skinId: ctx.save ? artSkinOf(ctx.save) : undefined,
      notice: '튜토리얼 체험 전투 (기록되지 않음)',
      tutorial: { onDone: () => { if (ctx.save) { markTutorialSeen(ctx.save.help); ctx.persist(); } } },
      onQuit: () => nav.pop(),
      onEnd: () => nav.pop(),
    });
  }

  Object.assign(ctx, { FORCE_HINT, runHomeIntro, runGuide, runUnlockGuides, runWandererGuide, runBirth, helpFaction, tutorialFor, openHelp } satisfies Partial<AppCtx>);
}
