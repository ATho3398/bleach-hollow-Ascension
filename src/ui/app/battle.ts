// 첫 모험·이어 하기·모험 중 전투 (app.ts 에서 나눔, C.940)

import { getFaction } from '../../data/factions';
import { mutationName, synergyName, tileName } from '../../data/tiles';
import { createAutoPilot, myBlockRuleOf, type CombatState } from '../../engine/combat';
import { tryGetForm } from '../../data/evolution';
import { formCategoryOf, pickFaction } from '../../data/schema';
import { abortExpedition, canReturnMidway, giveUpConditionLoss, battleTimeFailOf, autoAbsorb, setBranchAuto, branchAutoBlocksOn, setBranchAutoBlocks, settleStageClear, createExpedition, drainEvents, finishBattle, hpFractionOf, inFrenzy, startBattle, ticketDropOf, type ExpeditionState } from '../../engine/expedition';
import { growthPowerOf } from '../../home';
import { type FactionConfig, roomOf } from '../../engine/faction';
import { markBattleEntry, restartBattleOnResume, departCareOf, departHpOf, artSkinOf, nextRunId, recordSpecialBattle, artTierIndexOf, type SaveData, statBonusOf, hogyokuDamageOfSave } from '../../game';
import { armEnterFx } from '../bha/cosmeticFx';
import { absorbView } from '../absorbView';
import { battleView } from '../battleView';
import { arenaSceneBg, groundSceneBg } from '../bha/sceneBg';
import { signalHold } from '../bha/hold';
import { setBgm } from '../bgm';
import { BALANCE } from '../../config/balance';
import { rewardItemsOf } from '../rewardItems';
import { openGrounds } from '../../data/grounds';
import { playWarning } from '../warningView';
import { warningKind } from '../warningLogic';
import { showGuide, tutorialAbsorbView, tutorialWoundView } from '../guideView';
import { heroArtOf } from '../bha/battle';
import { showToast } from '../bha/nest';
import { gearToastWanted } from '../../config/notify';
import { gearDropText } from '../../inventory';
import { withKitRiskName } from '../../engine/transcendKit';
import { shownName } from '../displayName';
import { RAID_RETURN_TEXT } from '../labels';
import { battleBasis } from './labels';
import type { AppCtx } from './ctx';

/** 첫 모험·이어 하기·모험 중 전투 */
export function installBattle(ctx: AppCtx): void {
  const { nav, root, raidRuns } = ctx;
  /** 첫 원정 튜토리얼 (GDD 67장): 고정 짧은 길(배치 단계·탭 없음) → 걷기·조우 안내 → 약한 적 1마리 → 튜토리얼 흡수 → 귀환 */
  function startTutorialRun(faction: FactionConfig): void {
    if (!ctx.save || ctx.careBlocked(ctx.save)) return;
    const exp = createExpedition({
      factionId: faction.id,
      seed: Math.floor(Math.random() * 2 ** 32),
      runId: nextRunId(ctx.save),
      hunger: ctx.save.nest.hunger,
      condition: ctx.save.nest.condition,
      bond: ctx.save.nest.bond,
      rebirths: ctx.save.rebirth.count,
      care: departCareOf(ctx.save), // 쇠약·피곤 (GDD 102-2)
      hpFraction: departHpOf(ctx.save), // 홈 체력 그대로 출발 (GDD 123장 2)
      deck: [],
      risk: ctx.save.nest.risk,
      build: ctx.save.build,
      evolution: ctx.save.evolution,
      gold: ctx.save.shared.tradeCoins,
      statBonus: statBonusOf(ctx.save).total,
      hogyokuDamage: hogyokuDamageOfSave(ctx.save),
      tutorial: true,
      // 튜토리얼 미로 (GDD 13-2 v6.313, C.611): 갈림길 카드 2장(힌트 없음) → 어느 쪽이든 보급 칸(구급상자·첫 끼니) → 각본 전투
      branch: { dungeon: 'tutorial' },
    });
    ctx.resumeNote = '';
    ctx.activeExp = exp;
    ctx.saveProgress(exp);
    let opened = false;
    nav.replace({
      id: 'expedition', locked: true,
      render: () => {
        armEnterFx();
        ctx.showExpedition(faction, exp, '첫 모험 출발!');
        root.scrollTop = 0;
        if (opened) return;
        opened = true;
        // 걷기·조우 안내 동안 원정 시간이 멈춘다
        signalHold('hold');
        showGuide(faction, 'first-run', { finishLabel: '걷기 시작', pauseLabel: '안내 중 — 모험 멈춤', onDone: () => {
          signalHold('release');
          // 회복 물건 안내 노란 알림은 뺐다 (GDD 161장 1번: 소모품은 알리지 않는다). 쓰는 법은 모험 안내·도움말에 있다
        } });
      },
    });
  }

  /** 사냥터 기본 선택 (GDD 24-2): 마지막 원정의 사냥터가 아직 열려 있으면 그것, 아니면 기본 사냥터 */
  function lastGround(s: SaveData): string | undefined {
    const last = s.runLog.runs[s.runLog.runs.length - 1]?.groundId;
    return openGrounds(s.evolution.tierIndex).some((g) => g.id === last) ? last : undefined;
  }

  /** 저장된 원정으로 돌아간다: 저장된 시점의 화면(전투 직전·흡수·둥지 칸 귀환 선택·이동 중)으로 복원 */
  function resumeExpedition(exp: ExpeditionState): void {
    const faction = withKitRiskName(getFaction(exp.factionId), exp.evolution.kit?.id);
    ctx.activeExp = exp;
    // 저장된 배속 값은 무시한다 (C.118, GDD 62장: 1배 고정)
    if (exp.phase === 'battle') {
      // 전투 재시작 (GDD 222장 6): 전투 중간 상태는 저장하지 않는다 — 들어가기 직전 상태(체력·블록 바·소모품)로 그 전투를 처음부터. 런 로그 battleRestarts
      if (ctx.save && restartBattleOnResume(ctx.save, exp)) {
        ctx.persist();
        showToast({ eyebrow: '전투 재시작', title: '싸우던 전투를 처음부터 다시 합니다', meta: '들어가기 직전 상태(체력·소모품)로 되돌렸습니다' }, 0, 3200);
      }
      runBattle(faction, exp);
    } else if (exp.phase === 'absorb') afterBattle(faction, exp);
    else if (drainEvents(exp).length > 0) ctx.breakthroughScreen(faction, exp, () => ctx.showExpedition(faction, exp, '모험을 이어갑니다'));
    else ctx.showExpedition(faction, exp, '모험을 이어갑니다');
  }

  /** 전투 직전 강적·보스 WARNING 경고가 떠 있다 (GDD 76장, C.128) */
  let warnOpen = false;

  function runBattle(faction: FactionConfig, exp: ExpeditionState): void {
    ctx.activeExp = exp;
    const p = exp.pending!;
    // 강적·보스·포식자 둥지 사냥꾼: 전투 시작 전 약 1.5초 경고 (누르면 건너뜀). 엔진·밸런스 변경 없음
    const kind = warningKind(p, Boolean(exp.tutorial));
    if (kind && !warnOpen) {
      warnOpen = true;
      playWarning({ kind, name: shownName(pickFaction(p.enemy.name, faction.id)), elementId: p.enemy.element, factionId: faction.id, onDone: () => { warnOpen = false; beginBattle(faction, exp); } });
      return;
    }
    beginBattle(faction, exp);
  }

  function beginBattle(faction: FactionConfig, exp: ExpeditionState): void {
    ctx.activeExp = exp;
    const p = exp.pending!;
    if (ctx.save && markBattleEntry(ctx.save, exp)) ctx.saveProgress(exp); // 222장 6: 전투 직전 소모품을 중간 저장에 (다시 켜면 이 값으로 되돌림)
    const s = startBattle(exp);
    /** 이 전투 결과 정산 (한 번만): finishBattle → 승리면 원정 중간 저장(흡수 대기 상태째), 패배면 원정 끝 정산(recordExpedition·저장) */
    let finds = -1;
    const settle = (done: CombatState) => {
      if (finds >= 0) return;
      finds = exp.gearFinds?.length ?? 0;
      const rr = raidRuns.get(exp);
      if (rr) { // 토벌전 (C.566): 판마다 결과를 모은다 — 연습이 아니면 판 기록·적 도감
        rr.battles.push(done);
        if (!rr.practice && ctx.save) recordSpecialBattle(ctx.save, done);
      }
      finishBattle(exp, done);
      if (exp.phase === 'ended') ctx.settleExpeditionEnd(faction, exp);
      else ctx.saveProgress(exp); // 전투가 끝날 때마다 저장 (흡수 대기 중이면 그 상태째)
    };
    const where = `${exp.branch ? `미로 · 탐색한 방 ${exp.branch.visited.length - 1}개` : `${exp.lap}바퀴 · ${p.cell}번 칸`}${p.tileId ? ` · ${tileName(p.tileId, faction.id)}` : ''}${p.combo ? ' · 조합!' : ''}${p.synergy ? ` · ${synergyName(p.synergy, faction.id)}${p.second ? ' 2연전' : ''}` : ''}${p.trap ? ' · 함정' : ''}${exp.mutation ? ` · ${mutationName(exp.mutation, faction.id)}` : ''}`;
    // 보스전 (GDD 25-3): 음악 boss, 등장 이름 띠
    setBgm(p.boss ? 'boss' : p.enemy.class === 'elite' ? 'elite' : 'battle');
    const timeFail = battleTimeFailOf(exp); // 전투 시간 초과 = 모험 실패 (C.767, GDD 6-18 — 무한 모험)
    battleView(root, faction, s, {
      ...(timeFail ? { timeFail: { warnSeconds: timeFail.warnSeconds } } : {}),
      ...(ctx.save && !raidRuns.get(exp)?.practice ? ctx.expBattleItemOpts(ctx.save, exp, s) : {}), // 연습은 소모품을 쓰지 않는다 (끝나면 원래 상태 그대로, GDD 6-16)
      tierIndex: ctx.save ? artTierIndexOf(ctx.save) : undefined,
      ...(ctx.save ? battleBasis(ctx.save) : {}),
      skinId: ctx.save ? artSkinOf(ctx.save) : undefined,
      banner: raidRuns.has(exp) ? ctx.raidCaption(faction, exp) : where,
      ...(p.boss ? { boss: { eyebrow: exp.raid ? '보스' : '보스 · 스토리 모험' } } : {}),
      // 배경 (GDD 34-1): 보스전은 무대(없으면 사냥터), 그 밖은 사냥터
      bg: (p.boss ? arenaSceneBg(faction) : null) ?? groundSceneBg(faction, exp.groundId),
      frenzy: inFrenzy(exp) ? faction.frenzyName : undefined,
      risk: exp.risk,
      absorb: !exp.raid, // 이기면 흡수 화면 (원정 전투만, C.457 — 토벌전은 흡수 없음 C.566)
      tutorial: ctx.tutorialFor(),
      // 수련권 드롭 (GDD 216장 1): 이 전투를 이기면 나올지 시드로 미리 안다 → 승리 창 보상 칸
      ...(ticketDropOf(exp) ? { winRewards: rewardItemsOf(faction, ctx.save, [{ kind: 'ticket', n: 1 }]) } : {}),
      // 원정 전투 일시정지 [귀환] (GDD 100장 v5.220, C.172): 패배로 치지 않고 걷기 중간 귀환과 같은 처리(짧은 결과 카드 · 방)
      // C.856·C.862 (GDD 6-17): 도중 귀환이 없는 모험(스토리·튜토리얼 — 모험 종류 데이터)은 [귀환] 대신 [포기], 무한·토벌전 등은 [귀환] 그대로
      ...(canReturnMidway(exp)
        ? { onReturn: () => {
          abortExpedition(exp);
          ctx.endExpedition(faction, exp);
        }, ...(exp.raid ? { returnBody: RAID_RETURN_TEXT } : {}) }
        : { onGiveUp: () => {
          // [포기] (C.862, 모험 종류 데이터 canGiveUp): 정산 = 옛 중간 귀환과 같음(사망 없음, 클리어 아님, 튜토리얼 완료 아님) + 컨디션 패널티(C.878, 튜토리얼 없음)
          abortExpedition(exp);
          ctx.endExpedition(faction, exp);
        }, giveUpCondition: giveUpConditionLoss(exp) }),
      // 전투가 끝나는 순간 결과 저장 (GDD 6-11 v6.147, C.510 — 점검C 2번): 승리·패배 판정 때 바로 finishBattle + 저장. [결과 보기]를 누르기 전에 다시 켜도
      // 그 결과로 이어진다 — 승리 = 흡수 화면(같은 후보·보상, 다시 굴리기 없음), 패배 = 원정 정산(빈사·빈사 중 패배면 사망). 전투를 처음부터 다시 하지 않는다
      onDecided: (done) => settle(done),
      // 자동 진행 전투 (GDD 6-17 자동 ②, C.731): 막기·소모품·장비·해방 = 밸런스 봇 규칙, 자동 블록 켜짐이면 블록도(내 블록 = 3체인만, 나머지 = 바로). [중지]로 자동이 꺼지면 그 틱부터 사람 손
      ...(exp.branch?.auto ? { autoPilot: autoPilotOf(exp, s) } : {}),
      // 자동 진행 중 전투 (GDD 6-17 자동, C.732): 입력 잠금 + [중지] — 누르면 자동 진행을 끄고 이 전투부터 손으로
      // C.864: 창 안 '자동 블록' 켬/끔 = 원정 칸 + 트랙 설정, 다음 틱부터 (autoPilotOf 가 매 틱 읽는다)
      ...(exp.branch?.auto ? { autoRun: { onStop: () => { setBranchAuto(exp, false); ctx.saveProgress(exp); }, blocks: () => branchAutoBlocksOn(exp), onBlocks: (on: boolean) => setAutoBlocksLive(exp, on) } } : {}),
      onEnd: (done) => {
        settle(done);
        // 장비 드롭 알림 (GDD 91장 2번): 이 전투에서 나온 장비 — 보관함에는 귀환 때 들어간다. 161장: 알림 최소 등급(NOTIFY) 이상만
        for (const f of (exp.gearFinds?.slice(finds) ?? []).filter((f) => gearToastWanted(f.roll.grade))) showToast({ eyebrow: f.from === 'boss' ? '보스 드롭' : f.from === 'elite' ? '강적 드롭' : '장비 드롭', title: `장비 발견: ${gearDropText(f.roll, faction)}`, meta: `★${f.roll.star} · 귀환하면 가방 장비 탭으로` }, 0, 3600);
        afterBattle(faction, exp);
      },
    });
  }

  /** 자동 진행 전투 조종 (C.731): 내 블록 = 진화체 속성·분류(진화 데이터) 또는 가장 강화된 블록(빌드 강화 단계) — 엔진 myBlockRuleOf */
  function autoPilotOf(exp: ExpeditionState, s: CombatState): (s: CombatState) => ReturnType<ReturnType<typeof createAutoPilot>> {
    const form = ctx.save?.evolution.formId ? tryGetForm(ctx.save.evolution.formId) : undefined;
    const rule = myBlockRuleOf(s.params, { enhance: exp.build.enhance, formCategory: form && ctx.save ? formCategoryOf(form, ctx.save.factionId) ?? null : null });
    const pilot = createAutoPilot({ get blocks() { return branchAutoBlocksOn(exp); }, rule }); // 자동 블록 켬/끔을 틱마다 읽는다 (C.864 — 자동 진행 중 바꾸면 바로)
    return (cs) => (exp.branch?.auto ? pilot(cs) : null);
  }

  /** 자동 진행 중 '자동 블록' 켬/끔 (GDD 6-17 자동, C.864): 이 원정 + 트랙 설정(다음 출발도 같게) — 바로 저장 */
  function setAutoBlocksLive(exp: ExpeditionState, on: boolean): void {
    setBranchAutoBlocks(exp, on);
    if (ctx.save) ctx.save.autoBlocks = on;
    ctx.saveProgress(exp);
  }

  /** 승리 후 흡수 가능하면 흡수 화면 → 폭주(호로화) 연출 → 원정으로 돌아간다 */
  function afterBattle(faction: FactionConfig, exp: ExpeditionState): void {
    ctx.activeExp = exp;
    const proceed = () => {
      ctx.saveProgress(exp);
      const next = () => {
        // 튜토리얼 원정 흡수 직후 (GDD 134장 2, C.211): 치명상 장면(비틀거림·체력 막대 붉게 깜빡 + 각본 카드) 뒤 귀환 → 방에서 빈사 설명부터 회복 안내
        if (exp.phase === 'ended' && exp.tutorial) {
          const art = heroArtOf(roomOf(faction), faction.id, ctx.save ? artTierIndexOf(ctx.save) : 0, ctx.save ? artSkinOf(ctx.save) : undefined);
          return tutorialWoundView(root, faction, art, hpFractionOf(exp), BALANCE.provisional.nest.care.dying.hpFraction, () => ctx.endExpedition(faction, exp));
        }
        // 스토리 모험 보스 처치 = 걷기로 돌아가지 않고 바로 클리어 결과 (C.864 — 사용자 "보스 잡으면 걸음 화면으로 넘어가지 말고 모험 1-1 클리어")
        settleStageClear(exp);
        if (exp.phase === 'ended') return ctx.endExpedition(faction, exp);
        ctx.showExpedition(faction, exp, '전투 승리!');
      };
      if (drainEvents(exp).length > 0) ctx.breakthroughScreen(faction, exp, next);
      else next();
    };
    // 첫 원정 튜토리얼의 흡수 화면 (GDD 67장 2·3번): 4갈래 설명 + 시스템상 흡수가 아닌 '모든 능력치 +n'
    if (exp.phase === 'absorb' && exp.tutorial) return tutorialAbsorbView(root, faction, exp, proceed, () => (ctx.save ? growthPowerOf(ctx.save, exp) : null));
    // 갈래 지도 자동 모드 = 자동 흡수 (GDD 6-17 자동 ③, C.601): 트랙의 자동 흡수 옵션(코딩363 C.600 autoAbsorb — 고른 속성·능력치 → 둘 다/속성만/능력치만/놓아주기)으로
    //   흡수 화면 없이 바로 처리한다. 엔진이 못 하면(튜토리얼 등) 흡수 화면을 사람이 고른다. 자동이 꺼진 지도·바퀴 원정은 흡수 화면 그대로
    if (exp.phase === 'absorb' && exp.branch?.auto && ctx.save && autoAbsorb(exp, ctx.save.autoAbsorb).ok) return proceed();
    if (exp.phase === 'absorb') absorbView(root, faction, exp, proceed);
    else proceed();
  }

  Object.assign(ctx, { startTutorialRun, lastGround, resumeExpedition, runBattle } satisfies Partial<AppCtx>);
}
