// 챕터 맵·모험 배치·무한 모험 (app.ts 에서 나눔, C.940)

import { mutationName, tileName } from '../../data/tiles';
import { combatPowerOfSave } from '../../home';
import { currentStats } from '../../engine/evolution';
import { beginPlanning, finishPlanning, pickBranchTiles, autoRunUnlocked, setBranchAuto, setBranchAutoBlocks, createExpedition, type ExpeditionState } from '../../engine/expedition';
import type { FactionConfig } from '../../engine/faction';
import { departCareOf, departHpOf, tilesUnlocked, petsUnlocked, carriedPetsOf, gearUnlocked, weaponUnlocked, battleItemUnlocked, liberationAccess, nextRunId, spendBranchTiles, type SaveData, statBonusOf, hogyokuDamageOfSave, defaultDifficulty, streakFor } from '../../game';
import { armEnterFx } from '../bha/cosmeticFx';
import { setBgm } from '../bgm';
import { BALANCE } from '../../config/balance';
import { showToast } from '../bha/nest';
import { featureUnlocked } from '../../engine/unlocks';
import { loadoutCarry } from '../../weapon';
import { autoRunPanel } from '../autoAbsorbView';
import { carriedPet } from '../../engine/pet';
import { departSortie } from '../../sortie';
import { consumableName, departFillBattleSlot } from '../../inventory';
import { ownedTileList } from '../../tilePresets';
import { applyTestExpeditionForce } from '../../engine/testMode';
import { frontierStage, isDiffOpen, isStageOpen, rememberDepart, rememberedTiles } from '../../engine/adventure';
import { pickableTile } from '../tilePickView';
import { clampEndlessLevel, endlessJadeOf, endlessRecommend, endlessUnlocked, isEndlessClear } from '../../engine/endless';
import { chapterMapView, type StageDepartOpts } from '../chapterMapView';
import { ENDLESS_NAME, openEndless, type DepartOpts, type EndlessDepartOpts } from '../departWindow';
import { adventureHubView } from '../adventureHubView';
import type { StageDiff } from '../../engine/difficulty';
import type { AppCtx } from './ctx';

/** 챕터 맵·모험 배치·무한 모험 */
export function installAdventure(ctx: AppCtx): void {
  const { testOn, nav, root } = ctx;
  // ── 원정 ──
  /** 모험 첫 화면 (GDD 6-2 — 사용자 2026-12-24 "모험 누르면 스토리 모험, 무한 모험 2개 카드식으로 띄우고 선택해서 들어가게 하자."): 월드맵 '모험' → 카드 2장.
   *  스토리 = 챕터 맵 · 무한 = 이 화면 위 무한 모험 창(닫으면 이 화면). 뒤로 = 월드맵 */
  function adventureHubScreen(faction: FactionConfig): void {
    if (!ctx.save) return;
    nav.push({
      id: 'adventure-hub', locked: false,
      render: () => {
        const s = ctx.save!;
        setBgm('expedition');
        const depart = departOpts(faction, s); // 창을 닫았다 열어도 고른 타일 유지
        const lockText = featureUnlockText({ rebirths: BALANCE.provisional.endless.minRebirths });
        adventureHubView(root, faction, s, {
          recommended: endlessRecOf(s),
          lockText,
          onStory: () => chapterMapScreen(faction),
          onEndless: () => openEndless(faction, s, depart, endlessDepartOpts(faction, s)),
          onLocked: () => showToast({ eyebrow: ENDLESS_NAME, title: lockText, meta: '' }, 0, 1800),
          onHelp: () => ctx.openHelp('expedition', false),
        });
        root.scrollTop = 0;
      },
    });
  }

  /** 스토리 모험 챕터 맵 (GDD 6-2, C.692): 모험 카드 [스토리 모험] → 챕터 맵 → 노드 → 스테이지 창 [닫기][자동 진행][출발] → 원정 (C.839 — 옛 모험 준비 화면 단계 없음). 뒤로 = 카드 화면 */
  function chapterMapScreen(faction: FactionConfig): void {
    if (!ctx.save) return;
    nav.push({
      id: 'chapter-map', locked: false,
      render: () => {
        setBgm('expedition');
        chapterMapView(root, faction, ctx.save!, {
          onWorld: () => { if (!nav.popTo('worldmap')) nav.back(); }, // 버튼 글자대로 월드맵까지 (기기 ◀ = 카드 화면)
          // 스테이지 창 아래 출발 줄 (GDD 6-2 v6.554, C.839 — 사용자 "출발준비 누르면 아예 새 창으로 넘기지 말고, 그 출발준비 누르는 창에다가 정보랑 설정할 수 있는 것들을 띄워"):
          // 가져갈 타일 = 모험 기억(C.792)으로 미리 골라 둔 것, 창을 닫았다 열어도 유지
          depart: storyDepartOpts(faction, ctx.save!),
          onChange: () => ctx.persist(),
        });
        root.scrollTop = 0;
      },
    });
  }

  /** 무한 모험 추천 난이도 (C.751, GDD 6-18): 지금 능력치(종족값·노력치·초월자 보너스) 평균 × (1 + 붕옥 데미지) → endlessRecommend */
  function endlessRecOf(s: SaveData): number {
    return endlessRecommend({ stats: currentStats(s.evolution, s.factionId, statBonusOf(s).total), hogyokuDamage: hogyokuDamageOfSave(s) });
  }

  /** 원정 한 판 만들기 (스토리 스테이지 · endLevel = 무한 모험 난이도) — 출발 전 상태(저장 안 함) */
  function buildAdventure(faction: FactionConfig, stageSel: { id: string; diff: StageDiff }, endLevel: number | null): ExpeditionState {
    const s = ctx.save!;
    const exp = createExpedition({
      factionId: faction.id,
      seed: Math.floor(Math.random() * 2 ** 32),
      runId: nextRunId(s),
      hunger: s.nest.hunger,
      condition: s.nest.condition,
      bond: s.nest.bond,
      rebirths: s.rebirth.count,
      care: departCareOf(s), // 쇠약·피곤 (GDD 102-2)
      hpFraction: departHpOf(s), // 홈 체력 그대로 출발 (GDD 123장 2)
      deck: ownedTileList(s.tiles, faction.id),
      risk: s.nest.risk,
      build: s.build,
      evolution: s.evolution,
      groundId: ctx.lastGround(s),
      // 원정 난이도 ★ (GDD 32-1): 기본 = 내 단계(권장), 배치 단계에서 연 ★ 안에서 바꾼다
      difficulty: defaultDifficulty(s),
      streak: streakFor(s, defaultDifficulty(s)),
      // 일반 모험 스테이지 (C.680, GDD 6-1 v6.407): 챕터 맵 화면 전 임시 = 지금 도전할 스테이지(열린 것 중 가장 높은 곳)·노멀
      stage: endLevel !== null ? { ...stageSel, mode: 'endless', level: endLevel } : stageSel, // 끝방 보스 확률 = 이번 모험의 바퀴 (v6.463) · 무한 모험 = 난이도 (엔진이 챕터 스테이지로 바꾼다)
      liberationTrained: liberationAccess(s).trained,
      // 타일 변수 5종 (GDD 25-5): 드래프트·인접 시너지·이벤트 타일·바퀴 변이. 상인은 가진 골드로 산다
      tileVariants: true,
      gold: s.shared.tradeCoins,
      statBonus: statBonusOf(s).total,
      hogyokuDamage: hogyokuDamageOfSave(s),
      // 첫 진화 전에는 타일 잠김 (GDD 64장): 드래프트·이벤트 타일 없음
      tilesLocked: !tilesUnlocked(s),
      // 펫 (GDD 90장): 데리고 다니는 펫(친밀도까지) · 바퀴 끝 보상 펫
      pet: petsUnlocked(s) ? carriedPet(s.shared.pets) : null, // 펫 = 첫 환생 뒤 (GDD 241-0)
      pet2: carriedPetsOf(s).pet2, // 2번째 칸 펫 (GDD 8-7 1차 추성, C.506)
      petDrops: petsUnlocked(s),
      gear: loadoutCarry(s),
      gearDrops: gearUnlocked(s), // 장비 = 2단계부터 (GDD 241-0)
      gearArmorOnly: !featureUnlocked(s, 'accessory'), // 장신구 해금(해방 클리어) 전 = 방어구만 (C.915 — 못 끼는 장신구가 나오던 것)
      weaponDrops: weaponUnlocked(s), // 무기 아이템(각인석) = 무기 해금 뒤에만 (C.840, GDD 10-2)
      // 미로 (GDD 6-17 — C.597 갈래 지도 → C.609 사각 미로): 일반 모험 = 바퀴 대신 사각 미로 한 판. 자동 모드는 갈림길 카드 창·걷기 지도의 [자동]
      branch: true,
    });
    // 모험 기억 (GDD 6-2 v6.516, C.792): 지난번 가져간 타일 구성을 미리 골라 둔다 — 지금 가진 것만(종류마다 가진 장수까지), 미로에 못 가져가는 타일은 뺀다
    if (tilesUnlocked(s)) {
      const mem = rememberedTiles(s.adventure.memory.tiles, exp.deck).filter(pickableTile);
      if (mem.length) pickBranchTiles(exp, mem);
    }
    // 테스트 패널 [불러오기] 원정 예약 (GDD 112장 2): 이벤트 타일은 첫 빈 칸, 변이는 1바퀴에
    if (testOn) {
      const f = applyTestExpeditionForce(exp);
      const what = [f.eventTile ? tileName(f.eventTile, faction.id) : null, f.mutation ? mutationName(f.mutation, faction.id) : null].filter(Boolean).join(' · ');
      if (what) showToast({ eyebrow: '테스트', title: '불러온 것을 놓았습니다', meta: what }, 0, 2400);
    }
    return exp;
  }

  /** 원정 출발 (옛 모험 준비 [출발] 몸통 — 스토리 스테이지 창 출발 줄·무한 모험 준비 화면이 같이 쓴다). replace = 준비 화면을 원정으로 바꾼다 */
  function launchAdventure(faction: FactionConfig, exp: ExpeditionState, replace: boolean): void {
    const s = ctx.save!;
    s.difficulty.last = exp.difficulty;
    if (exp.stage && exp.stage.mode !== 'endless') s.adventure.last = { stage: exp.stage.id, diff: exp.stage.diff };
    if (battleItemUnlocked(s)) departFillBattleSlot(s); // 출발 때 빈 소모품 칸이면 자동으로 (GDD 212장 4) — 칸이 열린 뒤에만 (241-0)
    const sortieUsed = departSortie(s, exp); // 출정품: 칸마다 1개 소모 → 이 원정 효과 (GDD 241-D 5)
    rememberDepart(s.adventure, { mode: exp.stage?.mode === 'endless' ? 'endless' : 'story', level: exp.stage?.level ?? null, tiles: exp.branch?.picked ?? [] }); // 모험 기억 (C.792): 다음에 모험을 열면 이 모드·난이도·타일로
    setBranchAutoBlocks(exp, s.autoBlocks); // 자동 블록 켜기/끄기 (GDD 6-17 자동 ②, C.731): 자동 진행 설정 창의 트랙 설정을 이 원정에
    spendBranchTiles(s, exp); // 미로 타일 = 소모품 (GDD 6-17 v6.314, C.611): 골라 가져간 타일은 출발하는 순간 가방에서 사라진다(이벤트 칸을 밟았는지·자동 모드와 무관)
    if (sortieUsed.length) showToast({ eyebrow: '출정품', title: sortieUsed.map((id) => consumableName(id)).join(' · '), meta: '이번 모험 동안 효과' }, 0, 2400);
    ctx.activeExp = exp;
    ctx.saveProgress(exp); // 이어하던 원정이 있었다면 여기서 덮어쓴다 = 패배 처리 없이 버려진다
    // 원정 흐름(지도·전투·흡수·결과)은 한 덩어리라 취소로 빠져나가지 않는다(locked). 끝나면 홈으로
    const entry = { id: 'expedition', locked: true, render: () => { armEnterFx(); ctx.showExpedition(faction, exp, '출발!'); root.scrollTop = 0; } };
    if (replace) nav.replace(entry);
    else nav.push(entry);
  }

  /** 무한 모험 창 설정 (GDD 6-18 v6.560, C.845): 처음 난이도 = 모험 기억 · 없으면 추천, 추천·내 전투력, 첫 깸 영옥. [출발] = 바로 원정 (스토리 창과 같은 순서) */
  function endlessDepartOpts(faction: FactionConfig, s: SaveData): EndlessDepartOpts {
    const rec = endlessRecOf(s);
    return {
      level: s.adventure.memory.level ?? rec,
      recommended: rec,
      myPower: combatPowerOfSave(s),
      jade: (d) => ({ n: endlessJadeOf(d), taken: isEndlessClear(s.endless.levels[String(d)]) }),
      onGo: (level, picked, auto) => {
        if (!ctx.save || ctx.careBlocked(ctx.save) || !endlessUnlocked(ctx.save.rebirth.count)) return;
        const a = ctx.save.adventure;
        const st = isStageOpen(a, a.last.stage, a.last.diff) ? { id: a.last.stage, diff: isDiffOpen(a, a.last.stage, a.last.diff) ? a.last.diff : 'normal' as const } : { id: frontierStage(a).id, diff: 'normal' as const };
        const exp = buildAdventure(faction, st, clampEndlessLevel(level)); // 엔진이 난이도 챕터 스테이지로 바꾼다
        ctx.resumeNote = '';
        beginPlanning(exp);
        if (exp.branch) pickBranchTiles(exp, picked);
        setBranchAuto(exp, auto);
        finishPlanning(exp);
        launchAdventure(faction, exp, false);
      },
    };
  }

  /** 기능 해금 조건 → '…후 해금' 문구 (C.896, 자동 진행 칸 '환생 n회 후 해금'과 같은 꼴) */
  function featureUnlockText(c: { tierIndex: number } | { ascended: true } | { rebirths: number }): string {
    if ('tierIndex' in c) return `${c.tierIndex + 1}단계 도달 후 해금`;
    if ('rebirths' in c) return `환생 ${c.rebirths}회 후 해금`;
    return '해방 클리어 후 해금';
  }

  /** 출발 창 공용 설정 (GDD 6-2 v6.554, C.839 — 스토리·무한 같이): 가진 타일·모험 기억 타일·자동 진행 잠김·출발 체력 */
  function departOpts(faction: FactionConfig, s: SaveData): DepartOpts {
    const deck = ownedTileList(s.tiles, faction.id);
    const tiles = tilesUnlocked(s);
    const autoLocked = !autoRunUnlocked(s.rebirth.count);
    return {
      deck,
      picked: tiles ? rememberedTiles(s.adventure.memory.tiles, deck).filter(pickableTile) : [],
      tilesLocked: !tiles,
      ...(tiles ? {} : { tilesLockText: featureUnlockText(BALANCE.provisional.unlocks.tiles) }), // 타일 잠김 바 (C.896): 해금 조건을 그대로 읽어 '…후 해금'
      autoPanel: () => autoRunPanel(faction, s, ctx.persist, autoLocked ? `환생 ${BALANCE.provisional.autoRun.minRebirths}회 후 해금` : undefined), // 자동 진행 설정 칸 (C.844): 바꾸는 즉시 저장 — [자동 진행] = 바로 출발 · 잠김 = 네모 판 + 자물쇠 + '환생 1회 후 해금'(C.847)
      ...(autoLocked ? { autoLocked: `환생 ${BALANCE.provisional.autoRun.minRebirths}회` } : {}),
      hpFraction: departHpOf(s),
      ...(s.nest.collapsed ? { hpNoWarn: true } : {}),
    };
  }

  /** 스토리 모험 스테이지 창 설정: 공용 설정 + [출발] = 바로 원정 */
  function storyDepartOpts(faction: FactionConfig, s: SaveData): StageDepartOpts {
    return {
      ...departOpts(faction, s),
      onGo: (id, diff, picked, auto) => {
        if (!ctx.save || ctx.careBlocked(ctx.save)) return;
        const exp = buildAdventure(faction, { id, diff }, null);
        ctx.resumeNote = '';
        // 모험 준비 화면 [출발] 과 같은 순서: 배치 단계 열기 → 가져갈 타일 → 자동 여부 → 배치 끝
        beginPlanning(exp);
        if (exp.branch) pickBranchTiles(exp, picked);
        setBranchAuto(exp, auto);
        finishPlanning(exp);
        launchAdventure(faction, exp, false);
      },
    };
  }

  Object.assign(ctx, { adventureHubScreen } satisfies Partial<AppCtx>);
}
