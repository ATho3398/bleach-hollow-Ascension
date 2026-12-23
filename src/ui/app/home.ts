// 방·온천·시장·월드맵 (app.ts 에서 나눔, C.940)

import { getFaction } from '../../data/factions';
import { SPA_BLOCK_TEXT, spaEnter, spaLeave } from '../../home';
import { spaExitFx, spaView } from '../spaView';
import { towerOpen } from '../../engine/tower';
import { specialDungeonLabels, towerLabels, type FactionConfig, type WorldPlace, marketOf, roomOf, worldMapOf } from '../../engine/faction';
import { absenceLossLines, lossOnlyReturnShown } from '../bha/roomLogic';
import { checkTitles, performRevive, firstRunPending, gearUnlocked, readActiveExpedition, claimIdle, claimSkinUnlocks, idleClaimable, idlePendingYield, tickIdle, type SaveData, canSwitchFaction, allTracks, trackIdOf, trackNameOf, trackRulesOf, switchTrack } from '../../game';
import { resetHogyokuSel } from '../hogyokuView';
import { rankLockedText } from '../rankView';
import { rankUnlocked } from '../../engine/rank';
import { photoView } from '../photoView';
import { applyTheme } from '../bha/theme';
import { afterTutorials } from '../bha/overlayHost';
import { mountOffscreen } from '../bha/dom';
import { stashSlot } from '../../saveSlots';
import { setBgm } from '../bgm';
import { BALANCE } from '../../config/balance';
import { idleCounts } from '../../engine/idle';
import { bookView } from '../bookView';
import { dexArtUrls } from '../dexView';
import { preDecodeIdleLazy, whenIdle } from '../bha/preDecode';
import { anyWindowOpen } from '../bha/windowState';
import { precomputeArtBoxes } from '../bha/artBox';
import { skinPreviewUrls, openSkinUnlocks } from '../bha/skinPick';
import { deviceCardUrls } from '../bha/deviceCards';
import { checkTitlesNow, showTitleToasts } from '../titleDexView';
import { roomView } from '../roomView';
import { careView, chestView, openChestAtGear, skinArtUrls } from '../lcdScreens';
import { marketView } from '../marketView';
import { worldMapCancelWalk, worldMapView } from '../worldMapView';
import { backupView } from '../backupView';
import { guidePending } from '../../engine/tutorial';
import { showToast } from '../bha/nest';
import { unlockLockText } from '../../engine/unlocks';
import { smithView } from '../smithView';
import { smithOpen } from '../../smith';
import { toward } from '../bha/nestLogic';
import { shopPicker, shopView } from '../shopView';
import { characterPickerDialog } from '../characterPicker';
import { idleBadge, showAbsenceReturn, showIdlePanel, showIdleReturn } from '../idleView';
import { endlessUnlocked } from '../../engine/endless';
import { trackFaction, ROOM_PREDECODE_DELAY_MS } from './labels';
import type { AppCtx } from './ctx';

/** 방·온천·시장·월드맵 */
export function installHome(ctx: AppCtx): void {
  const { testOn, store, nav, dev, root, TUTORIAL_REWARD_TOAST_MS, FORCE_HINT } = ctx;
  /** 홈(방)으로: 스택을 비우고 방 하나만 남긴다 */
  function nestScreen(): void {
    if (!ctx.save) return ctx.titleScreen();
    ctx.activeExp = null;
    nav.reset({ id: 'room', home: true, render: () => { renderRoom(); root.scrollTop = 0; } });
    // 온천에 있던 채로 껐다 켰으면 온천 화면으로 (GDD 123장 4: 앱을 꺼도 온천 유지)
    if (ctx.save.nest.spa && !ctx.save.nest.dead) openSpa(trackFaction(ctx.save), ctx.save, false);
  }

  /** 온천 (GDD 123장 4): enter = 방 물건을 눌러 들어감(못 들어가면 이유 알림), false = 이미 온천에 있는 세이브를 다시 염. 뒤로 = 나와서 방 */
  /** 온천 나가기 연출이 끝나 실제로 뒤로 가는 중 (interceptBack 이 다시 맡지 않게) */
  let spaLeaving = false;
  function openSpa(faction: FactionConfig, s: SaveData, enter = true): void {
    const name = worldMapOf(faction).places.spa;
    if (enter) {
      if (ctx.careBlocked(s)) return;
      const why = s.nest.spa ? null : spaEnter(s, Date.now(), true); // 걸어 들어가 다 앉은 뒤부터 찬다 (GDD 241-B 4)
      if (why) return void showToast({ eyebrow: name, title: SPA_BLOCK_TEXT[why], meta: '' }, 0, 2600);
      ctx.persist();
    }
    // 월드맵에서 들어왔으면 [돌아가기] = 월드맵 (GDD 153장 1 — 시장 안 칸은 C.227 에서 삭제). 껐다 켜서 방에서 바로 열린 온천은 옛 이름 그대로
    const backLabel = nav.top?.id === 'worldmap' ? '월드맵으로 돌아가기' : undefined;
    nav.push({
      id: 'spa',
      render: () => {
        setBgm('nest');
        spaView(root, faction, s, {
          backLabel,
          onBack: () => nav.back(),
          onAutoLeave: (e) => {
            tickIdle(s); // 실제로 흘려 온천에서 나오고 런 로그에 남긴다 — 이 뒤로는 회복·배부름 감소 없음 (GDD 180장 2: 알림 2초 동안 멈춤)
            ctx.persist();
            // 저절로 나오면 방으로 (GDD 127장 2: 장터에서 들어갔어도 방 — C.198 그대로)
            // GDD 241-E 1: 월드맵에서 들어왔으면(backLabel = '월드맵으로 돌아가기') 나가는 곳도 월드맵 — 방으로 보내지 않는다
            const toRoom = () => {
              if (nav.top?.id !== 'spa') return;
              if (!backLabel) return nestScreen();
              spaLeaving = true; // 이미 나온 뒤라 나가기 연출은 건너뛴다
              nav.back();
              spaLeaving = false;
            };
            // 튜토리얼 회복 안내 중 (GDD 180장 2 보충, C.274): 알림·자동 방 이동 없이 온천에 그대로 — 안내 카드('체력이 가득 찼다!')와 [다음] 흐름이 방 이동을 정한다
            if (ctx.recoverOpen && nav.top?.id === 'spa') return;
            // 옛 '가득 뒤 2초 머묾 알림'(C.273)은 GDD v6.005 에서 삭제 — 평소 온천은 가득 차도 저절로 나오지 않고, 저절로 나올 때는 바로 방으로
            toRoom(); // 온천 끝 결과 알림은 뺐다 (GDD 233장 4) — 방 체력·배부름 막대로 보인다
          },
        });
        root.scrollTop = 0;
      },
      // 나가기 연출 (GDD 132장 4): 뒤로·[돌아가기] = 계단을 거꾸로 올라와 걸어 나간 뒤 실제로 뒤로
      interceptBack: () => {
        if (spaLeaving) return false;
        return spaExitFx(() => {
          spaLeaving = true;
          if (nav.top?.id === 'spa') nav.back();
          spaLeaving = false;
        });
      },
      beforeBack: () => {
        tickIdle(s); // 나오기 전까지 흐른 몫을 먼저 반영
        spaLeave(s);
        ctx.persist();
      },
    });
  }

  /** 방에서 띄운 알림 띠를 방에서만 보이게 (C.430): 다른 화면으로 가면 사라지는 연출로 지운다 */
  function roomOnlyToast(t: HTMLElement): void {
    let shown = false;
    const timer = window.setInterval(() => {
      if (!t.isConnected) { if (shown) window.clearInterval(timer); return; } // 아직 줄 서 있으면 기다린다
      shown = true;
      if (nav.top?.id !== 'room') {
        t.classList.replace('is-in', 'is-out');
        window.clearInterval(timer);
      }
    }, 200);
    window.setTimeout(() => window.clearInterval(timer), 30_000);
  }

  /** 장터 (GDD 127장 2, C.201): 상점·온천·우라하라가 있는 따로 된 공간. 뒤로 = 방 */
  function openMarket(faction: FactionConfig, s: SaveData): void {
    // 첫 안내 중 멈춘 시간을 먼저 반영 — 남은 시간이 1초 아래여도 우라하라가 빠진 채 그려지지 않게
    const render = (): void => marketView(dev, faction, s, {
      // 장비 상점 = 장비가 열린 뒤 (GDD 241-0: 2단계) — 그 전에는 자물쇠 + 여는 때 알림
      // 대장장이 = 해방 클리어 뒤 (C.663, GDD 10-2) — 그 전에는 자물쇠 + 여는 때 한 줄
      lockReasons: {
        ...(gearUnlocked(s) ? {} : { gearShop: unlockLockText(faction, 'gear') }),
        ...(smithOpen(s) ? {} : { smith: unlockLockText(faction, 'smith') }),
      },
      onLocked: (spot) => showToast({ eyebrow: marketOf(faction).props[spot], title: unlockLockText(faction, spot === 'smith' ? 'smith' : 'gear'), meta: '' /* 잠김 한 줄 통일 (C.675) */ }, 0, 2000),
      onShop: (kind) => ctx.open('shop', () => shopView(dev, faction, s, { persist: ctx.persist, kind, onWear: () => ctx.dress(s.wear), onClose: () => nav.back() })),
      onWanderer: () => ctx.open('wanderer', () => shopView(dev, faction, s, { persist: ctx.persist, mode: 'wanderer' })),
      // 대장장이 (C.663, GDD 9-2 v6.390): 전설 제작·소모품 제작
      onSmith: () => ctx.open('smith', () => smithView(dev, faction, s, { persist: ctx.persist })),
      // 시장의 월드맵 물건·뒤로 = 월드맵(스택 아래) (GDD 130장 3·158장 3)
      onBack: () => nav.back(),
    });
    ctx.open('market', () => { ctx.holdForGuide(); render(); });
  }

  /** 월드맵에서 캐릭터가 서 있는 곳 = 마지막으로 있던 장소 (GDD 132장 2) */
  let worldAt: WorldPlace = 'home';
  /** 월드맵 (GDD 130장 2, C.204): 방 [월드맵] → 홈·시장·수련장·모험·탑·온천. 고르면 걸어가서 페이드 전환 (137장 3). 홈 = 방, 시장 = 시장 화면(뒤로 = 월드맵), 모험 = 출발 준비 화면(뒤로 = 월드맵). 뒤로 = 방 */
  function openWorldMap(faction: FactionConfig, s: SaveData): void {
    worldAt = 'home'; // 방에서 나왔다 (GDD 132장 2)
    // 걷는 중 뒤로 = 취소하고 제자리 (GDD 137장 3)
    nav.push({ id: 'worldmap', interceptBack: worldMapCancelWalk, render: () => { setBgm('nest'); renderWorldMap(faction, s); root.scrollTop = 0; } });
  }
  function renderWorldMap(faction: FactionConfig, s: SaveData): void {
    ctx.holdForGuide();
    worldMapView(dev, faction, s, {
      // 캐릭터·처음 초점 = 지금 있던 곳 (시장·모험 준비에서 뒤로 돌아오면 그 장소 위). 첫 모험 강제 중 초점은 모험
      at: worldAt,
      focus: ctx.forceAdventure ? 'adventure' : worldAt,
      onHome: () => nestScreen(),
      onMarket: () => { worldAt = 'market'; openMarket(faction, s); },
      // 번호 쟁탈전·진급 시험 (GDD 241-C 3·241-E 3, C.394): 옛 수련장 자리. 뒤로 = 월드맵. 사망이면 막힘. 4단계 전이면 잠김(lockReasons)
      onRank: () => { if (ctx.careBlocked(s) || !trackRulesOf(s).rank) return; worldAt = 'rank'; ctx.open('rank', () => ctx.rankScreen(faction)); },
      onAdventure: () => { worldAt = 'adventure'; departFromHome(faction, s); },
      // 탑 (GDD 139장 1): 모험 화면 탭에서 월드맵 장소로. 사망이면 막힘 안내
      onTower: () => { if (ctx.careBlocked(s)) return; worldAt = 'tower'; ctx.towerScreen(faction); },
      // 온천 (GDD 153장 1): 시장 안 칸 → 월드맵 장소. 뒤로 = 월드맵, 저절로 나오면 방(그대로)
      onSpa: () => { openSpa(faction, s); if (nav.top?.id === 'spa') worldAt = 'spa'; }, // 못 들어갔으면(막힘 알림) 제자리
      // 첫 모험 강제 (GDD 131장 2): 홈·시장·수련장·탑·온천 잠김. 탑 해금 전(36장)이면 탑은 이유 한 줄과 함께 잠김
      locked: ctx.forceAdventure ? ['home', 'market', 'rank', 'tower', 'spa'] : undefined,
      lockReasons: {
        ...(towerOpen(s.adventure, s.tower.best) ? {} : { tower: towerLabels(faction).locked }),
        ...(rankUnlocked(s.evolution.tierIndex) ? {} : { rank: rankLockedText(faction) }), // 번호 쟁탈전 = 4단계부터 (GDD 241-0)
        ...(trackRulesOf(s).rank ? {} : { rank: ctx.trackLockedText(s) }), // 등급전 없는 트랙 (초월자, GDD 12-4 v6.028) — 자물쇠 + 이유
      },
      onLocked: (p) => showToast(ctx.forceAdventure ? FORCE_HINT
        : p === 'tower' ? { eyebrow: specialDungeonLabels(faction).name, title: towerLabels(faction).locked, meta: '' }
        : p === 'rank' ? { eyebrow: faction.rankBattleName, title: trackRulesOf(s).rank ? rankLockedText(faction) : ctx.trackLockedText(s), meta: '' } : FORCE_HINT, 0, 1800),
    });
  }

  /** 모험 떠나기: 사망이면 막힘, 빈사면 확인 창, 새 세이브의 첫 원정은 고정 길 튜토리얼 (옛 방 문 = 월드맵 모험이 같이 쓴다) */
  function departFromHome(faction: FactionConfig, s: SaveData): void {
    if (ctx.careBlocked(s)) return;
    ctx.askDying(s, () => {
      if (firstRunPending(s)) return ctx.startTutorialRun(faction);
      // 모험 기억: 마지막 출발이 무한 모험이면 챕터 맵 위에 무한 모험 창을 바로 연다 (C.792 → C.845 창 틀)
      ctx.chapterMapScreen(faction, s.adventure.memory.mode === 'endless' && endlessUnlocked(s.rebirth.count));
      // 모험 기억 (GDD 6-2 v6.516, C.792 — 사용자 "마지막에 무한모드 돌았으면, 모험 다시 켰을 때 무한모험으로 켜지게"): 챕터 맵 위에 무한 모험 준비를 바로 연다(뒤로 = 챕터 맵)
    });
  }

  function renderRoom(): void {
    if (!ctx.save) return ctx.titleScreen();
    const faction = trackFaction(ctx.save);
    applyTheme(faction);
    const s = ctx.save;
    ctx.dress(s.wear); // 꾸밈 착용 (GDD 25-9): 지금 트랙 것
    checkTitles(s, 'room'); // 장비 착용·노력치 책·제작으로 채운 칭호 (GDD 11-3)
    if (!ctx.holdRoomGuides) showTitleToasts(s, faction, ctx.persist);
    const active = readActiveExpedition(s);
    if (!active.ok && active.reason !== 'none') {
      ctx.persist(); // 정산·비운 것을 저장 (GDD 192장 1, C.311)
      ctx.showAbandonCard(active, faction); // C.709: 토스트 2.5초만 (방 한 줄 없음)
    }
    // 속성 스킨 (GDD 15절 '속성 스킨', C.850): 숨은 조건을 채운 스킨은 홈에 올 때 받는다(보유·런 로그) — 창은 방 안내 차례에서 한 번
    const unlocked = claimSkinUnlocks(s, Date.now());
    if (unlocked.length > 0) {
      ctx.skinUnlockQueue.push(...unlocked);
      ctx.persist();
    }
    const props = roomOf(faction).props;
    setBgm('nest');
    // 새 세이브의 첫 방: 탄생 연출 (GDD 74장). 방이 그려진 직후에 덮는다
    if (guidePending(s.help, 'birth')) window.setTimeout(() => { if (nav.top?.id === 'room') ctx.runBirth(faction); }, 30);
    // 첫 원정 뒤 "다음 할 일", 첫 진화 뒤 "타일 3장" 안내 (GDD 67장 4번·64장 3번): 방을 그린 다음, 진화 연출이 남아 있으면 그 뒤에
    if (!ctx.holdRoomGuides) window.setTimeout(() => {
      if (nav.top?.id !== 'room' || ctx.holdRoomGuides || ctx.recoverOpen) return;
      if (ctx.runRecover(faction)) return; // 튜토리얼 원정 뒤 회복 안내가 먼저 (GDD 123장 5 수정)
      // 첫 끼니를 먹고 결과 카드를 닫기 전에 껐다 켰으면 여기서 첫 식사 보상 알림 (GDD 13-5 v6.335) — 알림이 사라지면 방을 다시 그려 다음 안내
      if (ctx.firstMealToast(s, faction)) return void window.setTimeout(() => { if (nav.top?.id === 'room') nav.top.render(); }, TUTORIAL_REWARD_TOAST_MS);
      if (ctx.runHomeIntro(faction)) return; // 처음 켰을 때 홈 안내 → 첫 모험 강제 (GDD 131장). 탄생 연출 중이면 연출이 끝난 뒤
      if (ctx.homeIntroOpen) return;
      if (ctx.skinUnlockOpen) return;
      if (ctx.skinUnlockQueue.length > 0) {
        const ids = ctx.skinUnlockQueue;
        ctx.skinUnlockQueue = [];
        ctx.skinUnlockOpen = true;
        openSkinUnlocks(faction, s, ids, () => { ctx.persist(); if (nav.top?.id === 'room') nav.top.render(); }, () => { ctx.skinUnlockOpen = false; });
        return;
      }
      if (!ctx.runGuide('first-run-room', faction) && !ctx.runWandererGuide(faction)) ctx.runUnlockGuides(faction); // 우라하라 첫 안내가 먼저 — 15분 뒤 떠나므로 (GDD 5-5 v6.333)
    }, 400);
    const greet = ctx.hungryGreet;
    ctx.hungryGreet = false;
    // 비운 동안 줄어든 것 (GDD 237장): 옛 복귀 알림 띠(102-7·233장 1)는 지우고, 같은 내용을 대기 보상 창(또는 같은 모양 창) 안에 — 복귀 때 한 번
    const away = ctx.absence;
    ctx.absence = null;
    const loss = away && away.hours * 60 >= BALANCE.provisional.idle.minMinutes ? absenceLossLines(away, faction) : [];
    // 투트랙 개방·붕옥 탭 개방 알림 (GDD 22-3): 한 번만. 저장 때 뜨는 튜토리얼·도감 토스트와 겹치지 않게 조금 뒤에
    const notes: { eyebrow: string; title: string; meta: string }[] = [];
    // 붕옥 등장 컷(안내 카드 hogyoku-appear)이 두 번째 트랙까지 알리므로 그때는 알림을 띄우지 않는다 (GDD 243장 1)
    const appearCut = guidePending(s.help, 'hogyoku-appear');
    if (s.trackNotice && appearCut) s.trackNotice = null;
    if (s.trackNotice) {
      const notice = s.trackNotice;
      const t = allTracks(s).find((x) => trackIdOf(x) === notice);
      if (t?.transcendentId) {
        // 합체 직후 초월자 방 (GDD 12-4 v6.028): 지금 트랙 = 새 초월자
        const kind = trackRulesOf(t).label;
        notes.push({ eyebrow: `새 ${kind}`, title: `${trackNameOf(t)}의 방`, meta: `두 캐릭터가 키운 것을 그대로 이어받았습니다. 진화·${faction.rankBattleName}·${faction.rebirth.name} 없이 빌드를 깎습니다. 시간이 지나도 수치가 닳지 않습니다. 캐릭터는 ··· 더보기에서 바꿉니다.` });
      } else if (t) {
        const opened = getFaction(t.factionId);
        notes.push({ eyebrow: '새 트랙', title: `${opened.name} 트랙이 열렸습니다`, meta: `같은 슬롯에서 새 ${opened.name} 캐릭터를 1단계부터 키웁니다. 이름표 옆 [${toward(opened.name)}] 버튼으로 바꿉니다.` });
      }
      s.trackNotice = null;
    }
    if (s.hogyoku.tabNotice) {
      if (!appearCut) notes.push({ eyebrow: '붕옥', title: '붕옥이 나타났습니다', meta: '방의 붕옥을 누르면 붕옥 화면이 열립니다.' });
      s.hogyoku.tabNotice = false;
    }
    // 우라하라 도착 노란 알림(옛 GDD 85장 5번·127장 3)은 C.549 에 없앴다 — 모험 중 마주침 확인 창 + 머리 줄 남은 시간 칩(GDD 5-5)이 대신한다
    if (notes.length > 0) {
      ctx.persist();
      // 방 알림 띠는 방에서만 (C.430: 상태 화면 등 다른 창을 열면 숨긴다 — 내용을 가리지 않게). 그 사이 방을 떠났으면 띄우지 않는다
      window.setTimeout(() => { if (nav.top?.id === 'room') notes.forEach((n, i) => roomOnlyToast(showToast(n, i, 5200))); }, 2600);
    }
    // 대기 모드 복귀 창 (GDD 92장 2번): 방이 그려진 뒤 한 번 — [나중에]로 닫으면 보상은 방 '대기 보상' 아이콘에 남는다
    const claim = () => {
      const r = claimIdle(s);
      if (r) {
        ctx.persist();
        checkTitlesNow(s, faction, ctx.persist, 'gear'); // 받은 장비로 열리는 칭호 (GDD 11-3)
        nav.top?.render();
      }
      return r;
    };
    const idle = ctx.idleReport;
    ctx.idleReport = null;
    // 가방 (GDD 109장 4번): 장비는 가방 첫 탭. 상태 화면 장비 바로가기는 가방 장비 탭으로 연다
    // 상태·책장 = 보관하는 화면 (C.885): 그리기·서명을 이름 붙여 두고, 방이 한가할 때 화면 밖에서 미리 만든다(아래 prebuildWindows)
    const bookSig = (): string | null => ctx.keepSig(s, faction, false, false);
    const drawBook = (): void => bookView(root, faction, s, 'dex', ctx.persist);
    const openBook = (): void => ctx.openKept('dex', bookSig, drawBook);
    const careSig = (): string | null => ctx.keepSig(s, faction, s.nest.collapsed && !s.nest.dead);
    const drawCare = (): void => void careView(dev, faction, s, '상태', ctx.persist, { onDex: openBook, onHelp: () => ctx.openHelp('evolution', true), onRebirth: () => ctx.open('rebirth', () => ctx.renderRebirth(faction, s)), onGear: openEquip });
    const openChest = () => ctx.open('chest', () => chestView(dev, faction, s, props.chest, ctx.persist, () => ctx.dress(s.wear)));
    const openEquip = () => {
      openChestAtGear();
      openChest();
    };
    // 복귀 창은 이번에 minMinutes 이상 꺼 두었고 받을 만큼 쌓였을 때만 — 켜 둔 동안 쌓인 것은 아이콘으로 (95장 B1)
    // GDD 222장 1: 튜토리얼 안내 카드가 떠 있으면 카드가 끝난 뒤에 띄운다(겹쳐서 입력이 막히지 않게). 그사이 방을 떠났으면 띄우지 않는다 — 보상은 아이콘에 남는다.
    // 222장 3: 한 바퀴도 못 돌았으면(받을 것 0) 복귀 창을 띄우지 않는다
    if (idle && idleCounts(idle.awayHours) && idleClaimable(s) && (idlePendingYield(s)?.laps ?? 0) > 0) {
      afterTutorials(() => showIdleReturn(idle, s, faction, claim, loss), () => ctx.save === s && nav.top?.id === 'room');
    } else if (away && loss.length > 0 && lossOnlyReturnShown(away.hours)) {
      // 대기 보상 창이 안 뜨는 복귀 (237장 3): 같은 창 모양으로 줄어든 것만 + [확인]. 줄어든 것도 없으면 아무것도 안 띄움.
      // GDD 243장 8: 보상 없이 줄어든 것만이면 lossOnlyMinMinutes(1시간) 이상 비웠을 때만 — 10분마다 '배부름 −1' 창이 뜨지 않게
      afterTutorials(() => showAbsenceReturn(away.hours, loss), () => ctx.save === s && nav.top?.id === 'room');
    }
    /** 캐릭터 전환 (GDD 12-1): 지금 캐릭터를 쉬게 하고 그 캐릭터로 — 방이 그 캐릭터로 바뀐다 */
    const switchTo = (fid: string): void => {
      if (!canSwitchFaction(s) || !switchTrack(s, fid)) return;
      ctx.persist();
      nestScreen(); // 트랙 전환 알림은 뺐다 (GDD 233장 5) — 방이 그 트랙으로 바뀐다
    };
    roomView(dev, faction, s, {
      greet: greet ? 'hungry' : null,
      resume: active.ok
        ? { info: active.exp.branch ? `미로 · 탐색한 방 ${active.exp.branch.visited.length - 1}개` : `${active.exp.lap}바퀴 · ${active.exp.pos}번 칸`, onResume: () => ctx.open('expedition', () => ctx.resumeExpedition(active.exp), true) }
        : null,
      resumeNote: ctx.resumeNote,
      idle: { badge: idleBadge(s), onOpen: () => showIdlePanel(s, faction, claim) },
      persist: ctx.persist,
      // 부활 (GDD 102-3): 되돌릴 수 없어 자동 백업 후
      onRevive: () => {
        ctx.persist();
        stashSlot(store, ctx.slot, 'revive');
        const r = performRevive(s);
        if (!r.ok) return;
        ctx.persist();
        nestScreen();
        showToast({ eyebrow: '부활', title: `${faction.tierNames[0]}(으)로 다시 시작합니다`, meta: `노력치 −${Math.round(r.evLoss * 100)}% · 진화 초기화` }, 0, 4200);
      },
      onBook: openBook,
      onChest: openChest,
      // 수련장 물건 (GDD 241-C 2·3, C.394): 책장 아래(옛 진급 시험 자리)
      // 수련장 화면 = 특수던전식 목록 (GDD 8-9 v6.205, C.542): 왼쪽 훈련 인형·수련, 오른쪽 그림·설명·[시작]. 처음 = 훈련 인형 골라짐
      // (옛 C.498 '누르면 바로 전투 + 설정 창'·머리 제목 토글을 대체 — 훈련 인형 [시작] 뒤 흐름은 그대로)
      onTraining: () => { if (ctx.careBlocked(s)) return; ctx.askDying(s, () => ctx.open('practice', () => ctx.practiceScreen(faction))); },
      onStatus: () => ctx.openKept('care', careSig, drawCare),
      onSwitchTrack: canSwitchFaction(s) ? switchTo : null,
      // 더보기 [캐릭터 변경] → 캐릭터 카드 창 (GDD 12-1 v6.129, C.498): 카드를 누르면 아래 전환 흐름 그대로
      onCharacters: () => characterPickerDialog(s, switchTo),
      onHogyoku: s.hogyoku.tabOpen ? () => { resetHogyokuSel(); ctx.open('hogyoku', () => ctx.renderHogyoku(s)); } : null,
      onSettings: ctx.settingsOpener(true),
      onHelp: () => ctx.openHelp('nest', true),
      // 상점 (GDD 25-9·150장 2): 4곳 고르는 작은 창 → 그 상점
      onShop: () => shopPicker(faction, (kind) => ctx.open('shop', () => shopView(dev, faction, s, { persist: ctx.persist, kind, onWear: () => ctx.dress(s.wear), onClose: () => nav.back() }))),
      onOutside: () => openWorldMap(faction, s), // 월드맵 물건 (GDD 130장 1·137장 3·158장 2)
      forceOutside: ctx.forceAdventure, // 첫 모험 강제 (GDD 131장 2)
      onFed: () => {
        const f = ctx.recoverFedHook;
        ctx.recoverFedHook = null;
        f?.();
      },
      onPhoto: () => ctx.open('photo', () => photoView(dev, faction, s)),
      onTamago: () => ctx.tama.toggle(), // 다시 누르면 끈다 (GDD 176장 10)
      // 백업 화면은 진짜 저장소를 직접 다루므로 테스트 모드에서는 숨긴다 (38-2)
      onBackup: testOn ? null : () => ctx.open('backup', () => backupView(root, ctx.save, ctx.persist, { slot: ctx.slot, storage: ctx.store, onApplied: ctx.reloadSlot })),
      onTest: testOn ? () => ctx.open('test', () => ctx.renderTest(faction, s)) : null,
      onTitle: ctx.askReturnToTitle,
    });
    // 책장 카드·가방 스킨 그림 미리 디코드 (C.883 — 창 열 때 끊김 4차): 방이 뜬 뒤 한가할 때 몇 장씩. 이미 푼 주소는 건너뛴다
    window.setTimeout(() => {
      // 주소 목록 만들기도 한가할 때로, 같은 열쇠는 한 번만 (C.885 — 방이 뜬 1.5초 뒤 누른 창 열기와 겹치던 10~22ms@6배)
      const still = (): boolean => ctx.save === s && nav.top?.id === 'room';
      if (still()) preDecodeIdleLazy(`${faction.id}|${s.evolution.formId ?? ''}|${s.formDex.length}|${s.lookDex?.length ?? 0}`, () => {
        const urls = [...dexArtUrls(faction, s), ...skinArtUrls(faction, s)];
        // 카드 그림의 보이는 부분 상자를 화면 스레드 밖(Worker)에서 미리 잰다 (C.886 — 옛 = 그림이 처음 보일 때 화면 스레드에서 전체 픽셀 훑기). 기기 그림은 커서 디코드해 들고 있지는 않는다
        precomputeArtBoxes([...urls, ...skinPreviewUrls(faction, s, testOn), ...deviceCardUrls(s, faction)]);
        return urls;
      }, still);
      // 자주 여는 창 미리 만들기 (C.885): 한가할 때 한 번에 하나씩 화면 밖에서 만들어 보관 — 열 때 세이브가 그대로면 만들기 없이 붙인다(처음 열기도 다시 열기처럼)
      const prebuildOne = (id: string, sig: () => string | null, draw: () => void, next?: () => void): void => whenIdle(() => {
        if (!still() || anyWindowOpen()) return;
        ctx.kept.prebuild(id, sig(), () => mountOffscreen(ctx.prebuildBox, draw));
        next?.();
      });
      if (still()) prebuildOne('care', careSig, drawCare, () => prebuildOne('dex', bookSig, drawBook));
    }, ROOM_PREDECODE_DELAY_MS);
  }

  Object.assign(ctx, { nestScreen, openMarket, renderRoom } satisfies Partial<AppCtx>);
}
