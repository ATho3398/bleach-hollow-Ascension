// 모험 걷기·진화 연출·결산 (app.ts 에서 나눔, C.940)

import { evolutionStatSnapshot, growthPowerOf } from '../../home';
import type { StatDisplay } from '../../statDisplay';
import type { StatId } from '../../data/schema';
import { baseStatsOf, formDisplayName, isFailLine, playerElementsOf, type EvolveResult } from '../../engine/evolution';
import { EVOLVE_HINT, evolveGateHint, type GrowthInput } from '../bha/growthLogic';
import { hasLaps, giveUpConditionLoss, hpShownOf, autoRunStopReason, hpFractionOf, summarize, isTimeOver, type ExpeditionState } from '../../engine/expedition';
import { type FactionConfig, marketOf, roomOf, specialDungeonLabels } from '../../engine/faction';
import { careBlock, artSkinOf, battleItemUnlocked, recordExpedition, artTierIndexOf, type SaveData, evolveAfterReturn, cancelEvolution, pendingEvolution, evolutionCancelAllowed, firstEvolutionGated, evolutionWaitsForChapter, meetWanderer, wandererHere } from '../../game';
import { confirmDialog } from '../confirmDialog';
import { el } from '../bha/dom';
import { setBgm } from '../bgm';
import { BALANCE } from '../../config/balance';
import { breakthroughView } from '../breakthroughView';
import { abortSummaryLine, resultView, type ResultAuto, type ResultWanderer } from '../resultView';
import { evChipRow, evGains } from '../bha/evChips';
import { powerGainRow } from '../bha/combatPower';
import { expeditionView } from '../expeditionView';
import { showTitleToasts } from '../titleDexView';
import { evolutionView, gainExtra, type EvolveCutHooks } from '../evolutionPanel';
import { rewardGrid } from '../bha/rewardGrid';
import { expeditionRewardSpecs, rewardItemsOf, type RewardSpec } from '../rewardItems';
import { evolvedArtOf } from '../evolvedArt';
import type { ArtUrls } from '../../data/art/manifest';
import { showToast } from '../bha/nest';
import { wandererResultLine } from '../bha/wandererChip';
import { wandererRemainingMs } from '../../engine/wanderer';
import { gearToastWanted } from '../../config/notify';
import { isGearGrade } from '../../data/gear';
import { featureName, unlockLockText } from '../../engine/unlocks';
import { gearFull } from '../../engine/gear';
import { consumableName, lapItemLine, gearNoticeOf, HEAL_ITEM_IDS, lapItemLock, ownedBattleItems, petNoticeOf, setLapItem, slotOnlyText, useSlotItemOnWalk } from '../../inventory';
import { healBag } from '../bha/healBag';
import { battleItemBrief, battleItemText } from '../../shop';
import { pickDialog } from '../pickDialog';
import { GIVE_UP_TEXT } from '../../data/adventure';
import { giveUpPenaltyContent } from '../bha/expedition';
import { shownName } from '../displayName';
import { trackFaction, AUTO_STOP_TEXT, titleLabel } from './labels';
import type { AppCtx } from './ctx';

/** 모험 걷기·진화 연출·결산 */
export function installExpedition(ctx: AppCtx): void {
  const { nav, root, raidRuns } = ctx;
  function showExpedition(faction: FactionConfig, exp: ExpeditionState, msg = ''): void {
    ctx.activeExp = exp;
    setBgm('expedition');
    expeditionView(root, faction, exp, {
      tierIndex: ctx.save ? artTierIndexOf(ctx.save) : undefined,
      // 첫 진화 관문 (C.848): 관문에 걸린 몸이면 진화 임박 말풍선 대신 이 안내
      evolveGate: ctx.save && firstEvolutionGated(ctx.save) ? evolveGateHint(BALANCE.provisional.evolution.firstGateChapter) : undefined,
      skinId: ctx.save ? artSkinOf(ctx.save) : undefined,
      ...(raidRuns.has(exp) ? { title: ctx.raidCaption(faction, exp) } : {}),
      onBattle: () => ctx.runBattle(faction, exp),
      onSave: () => ctx.saveProgress(exp),
      onAutoBlocks: (on) => { if (ctx.save) ctx.save.autoBlocks = on; }, // 자동 진행 중 창 스위치 (C.864): 트랙 설정도 같이 — 저장은 onSave
      rewardItems: (specs: RewardSpec[]) => rewardItemsOf(faction, ctx.save, specs), // 보물 상자 결과 칸 = 공용 획득 보상 바둑판 (GDD 6-12 v6.350 · 6-17 v6.347)
      // 바퀴 끝 창 소모품 칸 (GDD 212장 3): 가진 전투 소모품으로 바꿔 끼우기 · 빼기 — 바꾸면 바로 저장
      ...(ctx.save && battleItemUnlocked(ctx.save) ? { lapItem: { // 전투 소모품 칸이 열린 뒤에만 (GDD 241-0)
        line: () => (ctx.save ? lapItemLine(ctx.save, { lap: exp.lap + 1, lapItems: exp.lapItems }, '다음 바퀴') : ''), // 바퀴 끝 창 = 다음 바퀴 기준
        short: () => { const id = ctx.save?.shared.battleItem; return id ? `${consumableName(id)} ×${ctx.save?.shared.items[id] ?? 0}` : '소모품 비었음'; },
        filled: () => !!ctx.save?.shared.battleItem,
        canChange: () => !!ctx.save, // 0개여도 누르면 고르기 창(안에 '없음') — C.823 '소모품 없다고 … 없애지마'
        change: (after: () => void) => {
          const sv = ctx.save;
          if (!sv) return;
          const cur = sv.shared.battleItem;
          const opts = ownedBattleItems(sv).filter((id) => id !== cur).map((id) => ({ key: id, label: `${consumableName(id)} ×${sv.shared.items[id] ?? 0} · ${battleItemBrief(id)}`, onPick: () => { if (setLapItem(sv, exp, id)) { ctx.saveProgress(exp); after(); } } }));
          if (cur) opts.push({ key: 'none', label: `빼기 (${consumableName(cur)})`, onPick: () => { if (setLapItem(sv, exp, null)) { ctx.saveProgress(exp); after(); } } });
          pickDialog({ title: '다음 바퀴 소모품', body: opts.length === 0 ? '넣을 전투 소모품이 없습니다.' : '소모품 칸에 착용한 1개만 모험 중에 씁니다(걷기·전투 어디서든 바퀴당 1번).', options: opts, cls: opts.length > 3 ? 'bha-shoppick--two' : undefined });
        },
      } } : {}),
      onEnded: () => endExpedition(faction, exp),
      onBreakthrough: (resume) => breakthroughScreen(faction, exp, resume),
      // 우라하라 마주침 (GDD 5-5, C.549): 걷기 화면이 칸마다 굴릴 재료(와 있나)를 묻고, 마주치면 방문을 세우고 바로 저장
      wanderer: ctx.save && !exp.raid ? { // 토벌전은 우라하라를 만나지 않는다 (C.566)
        name: marketOf(faction).props.wanderer,
        ctx: () => ({ at: Date.now(), here: !!ctx.save && wandererHere(ctx.save) }),
        onMeet: (m) => { if (ctx.save) { meetWanderer(ctx.save, exp, m); ctx.saveProgress(exp); } },
      } : undefined,
      openHelp: (onClose) => ctx.openHelp('expedition', false, onClose),
      // 걷기 중 가방 (GDD 144장 3 + 212장 1·2): 회복 물건은 다 보이지만 쓰는 것은 소모품 칸에 착용한 1개만, 바퀴당 1번(전투에서 썼어도) — 쓰면 원정 체력이 차고 바로 저장
      openBag: (onClose) => {
        const sv = ctx.save;
        if (!sv) return onClose();
        if (raidRuns.get(exp)?.practice) {
          showToast({ eyebrow: specialDungeonLabels(faction).name, title: '연습에서는 소모품을 쓰지 않습니다', meta: '' }, 0, 2200);
          return onClose();
        }
        // 전투 소모품 칸이 열리기 전 (GDD 241-0: 3단계): 여는 때만 알린다
        if (!battleItemUnlocked(sv)) {
          showToast({ eyebrow: featureName(faction, 'battleItem'), title: unlockLockText(faction, 'battleItem'), meta: '' }, 0, 2200);
          return onClose();
        }
        healBag({
          items: () => {
            const slotId = sv.shared.battleItem;
            const ids = slotId && !HEAL_ITEM_IDS.includes(slotId) ? [slotId, ...HEAL_ITEM_IDS] : HEAL_ITEM_IDS;
            const lock = lapItemLock(sv, exp);
            return ids.map((id) => ({
              id, name: consumableName(id), count: sv.shared.items[id] ?? 0, detail: battleItemText(id),
              slotted: id === slotId,
              lock: id !== slotId ? slotOnlyText(exp) : lock ?? (HEAL_ITEM_IDS.includes(id) ? null : '전투 중에만 씁니다'),
            }));
          },
          status: () => lapItemLine(sv, exp),
          hp: () => hpFractionOf(exp),
          hpCap: () => hpShownOf(exp).cap, // 빈사 = 지금 / 원래 최대 (GDD 3절 v6.320, C.610)
          use: (id) => {
            const r = useSlotItemOnWalk(sv, exp, id);
            if (r.ok) ctx.saveProgress(exp);
            return r;
          },
          onClose,
        });
      },
    }, msg);
  }

  /** 폭주(호로화) 연출 (텍스트 수준). 정식 결과(폭주·진화 정체·가면 분기)는 미정이라 임시 페널티만 있다 */
  function breakthroughScreen(faction: FactionConfig, exp: ExpeditionState, resume: () => void): void {
    breakthroughView(root, faction, exp.risk, resume, exp.branch?.auto ? 2000 : undefined); // 자동 진행이면 2초 뒤 저절로 [계속] (C.732)
  }

  /** 귀환 펫 알림 (GDD 90장): 칭호 알림 뒤에 차례로 */
  let petNotes: { eyebrow: string; title: string; meta?: string }[] = [];
  function showPetNotes(): void {
    const notes = petNotes;
    petNotes = [];
    notes.forEach((n, i) => window.setTimeout(() => showToast(n, i, 4200), 900 + i * 300));
  }

  /** 진화 연출 (GDD 8-5): fromTier = 진화 전 단계. 연출이 끝나 방으로 돌아오면 onDone.
   *  hooks (C.568, GDD 8-5 v6.254): commit = 연출(애니)이 끝나 결과로 넘어가는 순간(진짜 진화) · cancel = 3번 터치 → [취소한다](없으면 터치 취소 없음) */
  function playEvolveCut(faction: FactionConfig, s: SaveData, fromTier: number, r: Extract<EvolveResult, { ok: true }>, onDone: () => void, fromArt?: ArtUrls, hooks: EvolveCutHooks = {}, statsBefore?: Record<StatId, StatDisplay>): void {
    // 진화 전 → 후 실제 능력치 (사용자 2026-12-09): 부른 쪽이 진화 직전 상태 화면 값을 넘기고, 후 = 진화한 세이브(s)의 같은 값
    const extra = { ...(statsBefore ? { statsBefore, statsAfter: evolutionStatSnapshot(s) } : {}), elements: playerElementsOf(s.evolution), ability: s.evolution.ability, ev: { ...s.evolution.ev }, failLine: isFailLine(s.evolution), look: s.evolution.look ?? null, stats: baseStatsOf(s.evolution, faction.id), ...gainExtra(s.evolution, r.abilityGain, r.abilitySlotsAdded), art: evolvedArtOf(roomOf(faction), s), fromArt }; // 새 진화체 그림 (GDD 241-B 7·246장 1: 바뀐 뒤 모습) · 진화 전 그림(도트 진화 연출이 이 모습으로 시작)
    ctx.open('evolve-cutscene', () => evolutionView(root, faction, fromTier, s.evolution.tierIndex, r.form, () => {
      nav.pop(); // 연출이 끝나 방으로 돌아오면 첫 진화 타일 안내 (GDD 64장)
      onDone();
    }, extra, {
      onCommit: hooks.onCommit,
      onCancel: hooks.onCancel && (() => {
        hooks.onCancel!();
        nav.pop(); // 진화하지 않고 방으로 — 그 단계에 머문다
        if (nav.top?.id === 'room') ctx.renderRoom();
        onDone();
      }),
    }), true);
  }

  /** 귀환 뒤 진화 연출 (GDD 8-5 v6.254, C.568 — 옛 [진화] [미루기] 창 폐지): 묻지 않고 곧바로 연출. 연출 차례(evolution.pending)가 세이브에 있어 연출 도중 껐다 켜도
   *  방에서 다시 튼다. 결과는 세이브 사본으로 미리 판정해 연출·결과 화면을 그리고(같은 시드라 같은 결과), 애니가 끝나는 순간 진짜 세이브를 진화시킨다.
   *  3번 터치 → [취소한다] 면 진화하지 않고 그 순간 후보를 배제(cancelEvolution). 강제 진화(취소 뒤 원정 7번)·튜토리얼 중엔 터치 취소 없음. 차례가 없으면 onDone 만 */
  function playPendingEvolution(faction: FactionConfig, s: SaveData, onDone: () => void): void {
    const pending = pendingEvolution(s);
    if (!pending) return onDone();
    const fromTier = s.evolution.tierIndex;
    const fromArt = evolvedArtOf(roomOf(faction), s); // 바뀌기 전 모습 (도트 진화 연출)
    const statsBefore = evolutionStatSnapshot(s); // 진화 직전 실제 능력치
    const preview = structuredClone(s);
    const pr = evolveAfterReturn(preview, pending);
    if (!pr.ok) return onDone();
    let committed = false;
    const commit = () => {
      if (committed) return;
      committed = true;
      evolveAfterReturn(s, pending);
      ctx.persist();
    };
    const cancel = evolutionCancelAllowed(s, pending) ? () => {
      cancelEvolution(s);
      ctx.persist();
    } : undefined;
    // 연출 끝 = 방으로 돌아올 때 혹시 commit 이 안 됐으면(애니 단계 없이 끝남) 여기서
    playEvolveCut(faction, preview, fromTier, pr, () => { commit(); onDone(); }, fromArt, { onCommit: commit, onCancel: cancel }, statsBefore);
  }

  /** 방에 들어올 때 연출 차례가 남아 있으면 진화 연출을 다시 튼다 (C.568 — 옛 C.508 묻다 만 창 자리): 결과 화면·연출 도중 껐다 켠 경우. 틀었으면 true(방 안내는 연출 뒤) */
  function resumePendingEvolution(): boolean {
    if (!ctx.save || !pendingEvolution(ctx.save)) return false;
    const s = ctx.save;
    ctx.holdRoomGuides = true;
    window.setTimeout(() => playPendingEvolution(trackFaction(s), s, () => {
      ctx.holdRoomGuides = false;
      if (nav.top?.id === 'room') ctx.renderRoom(); // 미뤄 둔 방 안내(회복·다음 할 일)를 이제
    }), 60);
    return true;
  }

  /** 전투가 끝나는 순간 미리 정산한 원정 (GDD 6-11 v6.147, C.510): 패배 판정 때 recordExpedition·저장까지 해 두고, [결과 보기] 뒤 endExpedition 이 결과 화면만 띄운다 */
  const settledEnds = new WeakMap<ExpeditionState, () => void>();

  /** 원정 끝 정산만 지금 한다(결과 화면은 아직) — 패배 판정 순간. 결과 화면에서 다시 켜도 패배(빈사·사망)가 그대로 남아 전투를 다시 하지 않는다(패배 무르기 없음) */
  function settleExpeditionEnd(faction: FactionConfig, exp: ExpeditionState): void {
    if (!settledEnds.has(exp)) settledEnds.set(exp, raidRuns.has(exp) ? ctx.prepareRaidEnd(faction, exp) : prepareExpeditionEnd(faction, exp));
  }

  function endExpedition(faction: FactionConfig, exp: ExpeditionState): void {
    const show = settledEnds.get(exp) ?? (raidRuns.has(exp) ? ctx.prepareRaidEnd(faction, exp) : prepareExpeditionEnd(faction, exp));
    settledEnds.delete(exp);
    show();
  }

  /** 자동 진행 모험이 끝난 뒤 (GDD 6-17 자동 ④, C.864 → C.879): 종료 사유가 있으면 결과 화면에 한 줄(자동 진행 끝).
   *  다시 자동 출발은 없다(C.879 사용자 2026-12-15 "자동진행 ㄴㄴ" — 옛 C.864 2.5초 뒤 같은 모험 재출발 삭제): 자동 진행 모험도 결과 화면에서 멈춘다.
   *  도중 귀환·튜토리얼·토벌전·[중지]로 끈 모험은 해당 없음 */
  function autoRunAfter(exp: ExpeditionState, evolve: boolean): ResultAuto | undefined {
    if (!ctx.save || !exp.branch?.auto || !exp.stage || exp.tutorial || exp.raid || exp.endReason === 'abort') return undefined;
    const s = ctx.save;
    const why = autoRunStopReason({
      defeated: exp.outcome === 'defeated' || s.nest.dead === true,
      bagFull: gearFull(s.shared.gear), // 가방(장비 보관함) 가득 — 칸 상한이 있는 가방
      evolve,
    });
    if (why) return { stop: AUTO_STOP_TEXT[why] };
    if (careBlock(s)) return { stop: `${trackFaction(s).nestName} 돌봄 필요` };
    return undefined;
  }

  /** 원정 끝 정산(recordExpedition·저장·알림 준비)을 하고, 결과 화면을 띄우는 함수를 돌려준다 */
  function prepareExpeditionEnd(faction: FactionConfig, exp: ExpeditionState): () => void {
    ctx.activeExp = null;
    let growth: GrowthInput | undefined;
    let afterResult: (() => void) | null = null;
    /** 진화 연출이 끝난 뒤 띄울 알림 (GDD 193장 18: 칭호·펫·장비 알림이 연출 위에 겹쳤다) */
    let afterEvolve: (() => void) | null = null;
    // 우라하라 결산 한 줄 (GDD 5-5 v6.239, C.558): 이번 모험에서 마주쳤거나 지금 와 있으면 — 남은 시간은 화면이 1초마다 실제 시각으로 다시 잰다
    const ws = ctx.save;
    const resultWanderer: ResultWanderer | undefined = ws && ((exp.wandererMeets?.length ?? 0) > 0 || wandererHere(ws))
      ? { name: marketOf(faction).props.wanderer, remainingMs: () => wandererRemainingMs(ws.shared.wanderer, Date.now()) }
      : undefined;
    if (ctx.save) {
      const had = new Set(ctx.save.titles.map((t) => t.titleId));
      const fromTier = ctx.save.evolution.tierIndex;
      const fromArt = evolvedArtOf(roomOf(faction), ctx.save); // 바뀌기 전 모습 (도트 진화 연출)
      const statsBefore = evolutionStatSnapshot(ctx.save); // 진화 직전 실제 능력치 (결과 화면 '능력치' 줄)
      // 걸음 수가 진화 타이밍에 닿았으면 귀환한 그 순간 자동 진화 (GDD 20-5 v4.1). 결과 화면 다음에 진화 연출을 보여 준다
      const petLog0 = ctx.save.runLog.pets.length;
      const gearLog0 = ctx.save.runLog.gear.length;
      // 진화 연출 (GDD 8-5 v6.254, C.568): 진화 기준에 닿았으면 결과 화면 뒤 묻지 않고 곧바로 연출(3번 터치 취소) — 튜토리얼 중이면 바로 진화(evo, 터치 취소 없음)
      const power = growthPowerOf(ctx.save, exp); // 합치기 전에 잰다 (C.1006)
      const evo = recordExpedition(ctx.save, exp, Date.now(), { holdEvolution: true });
      const askEvolve = evo === null && pendingEvolution(ctx.save) !== null;
      ctx.persist();
      // 펫 알림 (GDD 90장): 이번 귀환에서 얻은 펫·친밀도 오름·골드로 바뀐 펫 (첫 진화 선물 포함)
      petNotes = ctx.save.runLog.pets.slice(petLog0).map((r) => petNoticeOf(r, faction)).filter((n): n is NonNullable<typeof n> => n !== null);
      // 장비 알림 (GDD 91장): 귀환 때 보관함에 들어간 드롭 장비(넷 넘으면 한 줄로)·가득 차서 판 장비
      // 161장: 새 장비는 알림 최소 등급(NOTIFY) 이상만, '가득 차서 판매'는 경고라 남긴다
      const gearNotes = ctx.save.runLog.gear.slice(gearLog0).filter((r) => r.kind !== 'get' || (isGearGrade(r.grade) && gearToastWanted(r.grade))).map((r) => gearNoticeOf(r, faction)).filter((n): n is NonNullable<typeof n> => n !== null);
      petNotes.push(...(gearNotes.length > 4 ? [{ eyebrow: '장비', title: `장비 ${gearNotes.length}개를 가지고 돌아왔습니다`, meta: '가방 장비 탭에서 착용' }] : gearNotes));
      growth = {
        newTraits: summarize(exp).keptTraits.length,
        power,
        evolvedTo: evo?.ok ? shownName(formDisplayName(ctx.save.evolution, faction.id)) : askEvolve ? EVOLVE_HINT : null,
        evolveGate: evolutionWaitsForChapter(ctx.save) ? evolveGateHint(BALANCE.provisional.evolution.firstGateChapter) : null,
        newTitles: ctx.save.titles.filter((t) => !had.has(t.titleId)).map((t) => titleLabel(t.titleId, faction.id)),
        died: ctx.save.nest.dead === true, // 빈사 중 패배·탈진 사망 → 결과 문구 (C.511, GDD 3-6)
      };
      const s = ctx.save;
      /** 진화(또는 취소)가 끝나 방으로 돌아온 뒤: 첫 진화 타일 안내(GDD 64장)를 풀고 미뤄 둔 알림을 띄운다 */
      const afterEvolveDone = () => {
        ctx.holdRoomGuides = false;
        const later = afterEvolve;
        afterEvolve = null;
        later?.();
        if (nav.top?.id === 'room') ctx.renderRoom(); // 미뤄 둔 해금 안내를 이제 — 다시 켰을 때(resumePendingEvolution)와 같게
      };
      if (evo?.ok) afterResult = () => playEvolveCut(faction, s, fromTier, evo, afterEvolveDone, fromArt, {}, statsBefore);
      else if (askEvolve) afterResult = () => playPendingEvolution(faction, s, afterEvolveDone);
    }
    const autoResult = autoRunAfter(exp, afterResult !== null);
    const showResult = () => {
      setBgm('expedition'); // 결과 화면은 원정 음악
      resultView(root, faction, exp, () => {
        if (afterResult) ctx.holdRoomGuides = true;
        ctx.nestScreen();
        const next = afterResult;
        afterResult = null;
        // [둥지로] = 둥지 (C.720 — 옛 C.692 스테이지 귀환 → 챕터 맵은 글자와 가는 곳이 달라 뺌, GDD 6-2 ⑤)
        next?.();
      }, growth, resultWanderer, rewardItemsOf(faction, ctx.save, expeditionRewardSpecs(exp, faction)), autoResult); // 획득 보상 바둑판 (GDD 6-12 v6.350) · 자동 진행 줄 (C.864)
      notices();
    };
    /** 칭호·펫·장비 알림: 진화가 걸렸으면 연출이 끝난 뒤 (GDD 193장 18), 아니면 바로 */
    const notices = () => {
      const show = () => {
        if (ctx.save) showTitleToasts(ctx.save, faction, ctx.persist);
        showPetNotes();
      };
      if (afterResult) afterEvolve = show;
      else show();
    };
    return () => {
    // 원정 도중 [귀환하기] (GDD 81장): 결과 화면 대신 방 위에 짧은 결과 카드 1장 [확인] (C.170, GDD 100장 #32). 진화가 걸렸으면 그 연출은 그대로
    if (exp.endReason === 'abort') {
      if (afterResult) ctx.holdRoomGuides = true;
      ctx.nestScreen();
      // 오른 노력치 칩 (GDD 217장 3) — 결과 화면 대신인 짧은 카드에도 같은 칩
      const evRow = evChipRow(faction.id, evGains(exp.evStart, exp.evolution.ev, exp.evBlocked));
      // 우라하라 한 줄 (C.558): 짧은 결과 카드에도 노력치 칩 아래
      const wline = resultWanderer ? wandererResultLine(resultWanderer.name, resultWanderer.remainingMs) : null;
      // 얻은 것 = 공용 획득 보상 바둑판 (GDD 6-12 v6.350, C.633 — 옛 '골드 +n · 먹이 n · 타일 n장' 글)
      const got = rewardItemsOf(faction, ctx.save, expeditionRewardSpecs(exp, faction));
      const powerRow = isTimeOver(exp) ? null : powerGainRow(growth?.power); // 전투력 전 → 후 (C.1006)
      const parts = [...(got.length ? [rewardGrid(got)] : []), ...(evRow ? [evRow] : []), ...(powerRow ? [powerRow] : []), ...(wline ? [wline] : [])];
      let content: HTMLElement | null = parts[0] ?? null;
      if (parts.length > 1) {
        content = el('div', 'bha-stack bha-stack--tight');
        content.append(...parts);
      }
      // [포기]로 끝냈으면 (C.878) 제목 = 데이터 giveUp.json resultTitle + 받은 컨디션 패널티 칩(튜토리얼 없음)
      const penalty = exp.gaveUp ? giveUpPenaltyContent(giveUpConditionLoss(exp)).content : undefined;
      if (penalty) {
        const box = el('div', 'bha-stack bha-stack--tight');
        box.append(penalty, ...(content ? [content] : []));
        content = box;
      }
      if (!afterResult) confirmDialog({ title: exp.gaveUp ? GIVE_UP_TEXT.resultTitle : '귀환했습니다', body: abortSummaryLine(exp, faction), ...(content ? { content } : {}), yes: '확인', single: true, onYes: () => {} });
      notices();
      afterResult?.();
      return;
    }
    showResult();
    };
  }

  Object.assign(ctx, { showExpedition, breakthroughScreen, playEvolveCut, resumePendingEvolution, settleExpeditionEnd, endExpedition } satisfies Partial<AppCtx>);
}
