// 아란칼화·만해 구상화 도전 (GDD 8-5, C.1008): 설명 창 → 필드(대상 고르기) ⇄ 전투 → 결과. 규칙은 engine/ascensionTrial.ts, 세이브 반영은 game/ascensionTrial.ts
import { BALANCE } from '../../config/balance';
import { buildCombatParams } from '../../engine/absorb';
import { trialEnemy, trialHintDue, trialSense } from '../../engine/ascensionTrial';
import { createCombat, forfeitCombat, type CombatState } from '../../engine/combat';
import { applyDifficultyToParams } from '../../engine/difficulty';
import { applyEvolutionToParams } from '../../engine/evolution';
import { trait4CondsOfNest } from '../../engine/evolution/traitPool';
import { applyCareToParams } from '../../engine/expedition';
import { type FactionConfig, roomOf } from '../../engine/faction';
import { applyGearToParams } from '../../engine/gear';
import { applyPetsToParams, carriedPet } from '../../engine/pet';
import {
  artSkinOf, artTierIndexOf, ascensionAccess, battleCareOf, beginTrial, carriedPetsOf, enterTrialBattle, hogyokuDamageOfSave, quitTrial, recordTrialBattle, settleLiberationRisk, spendTrialItem,
  statBonusOf, trialCarryTo, type SaveData, type TrialOutcome,
} from '../../game';
import { battleItemEffectOf } from '../../inventory';
import { stashSlot } from '../../saveSlots';
import { loadoutCarry } from '../../weapon';
import { ascensionTrialView, trialSpotSword } from '../ascensionTrialView';
import { battleView, type BattleViewOptions } from '../battleView';
import { setBgm } from '../bgm';
import { showToast } from '../bha/nest';
import { specialSceneBg } from '../bha/sceneBg';
import { confirmDialog } from '../confirmDialog';
import { evolvedArtOf } from '../evolvedArt';
import { ascensionIntro, ascensionTexts } from '../labels';
import { ascensionResultView } from '../rankView';
import { settleOnce } from '../settleOnce';
import { isTestMode } from '../testMode';
import { showTitleToasts } from '../titleDexView';
import { battleBasis } from './labels';
import type { AppCtx } from './ctx';

const newSeed = (): number => Math.floor(Math.random() * 2 ** 32);

/** 아란칼화·만해 구상화 도전 */
export function installAscension(ctx: AppCtx): void {
  const { store, nav, root } = ctx;
  const TX = BALANCE.provisional.ascension.trial;

  /** 수련장 카드 → 설명 창 → [시작] = 필드 */
  function askAscension(faction: FactionConfig, s: SaveData): void {
    if (ctx.careBlocked(s) || !ascensionAccess(s).ok) return;
    confirmDialog({
      title: faction.ascension.name, content: ascensionIntro(faction), yes: '시작', no: '취소',
      onYes: () => {
        if (ctx.careBlocked(s) || !beginTrial(s, newSeed())) return;
        ctx.persist();
        stashSlot(store, ctx.slot, 'ascension');
        ctx.open('ascension-field', () => ctx.ascensionField(faction), true);
      },
    });
  }

  /** 필드. came = 방금 가짜를 이기고 돌아온 자리 */
  function ascensionField(faction: FactionConfig, came?: { beaten: number }): void {
    const s = ctx.save;
    const t = s?.evolution.trial;
    if (!s || !t) return void nav.pop();
    const A = faction.ascension;
    setBgm('expedition');
    const fight = (spot: number, short = false): void => {
      if (!enterTrialBattle(s, spot, newSeed())) return;
      ctx.persist();
      nav.replace({ id: 'ascension-battle', locked: true, render: () => { ctx.runAscensionBattle(faction, short); root.scrollTop = 0; } });
    };
    ascensionTrialView(root, faction, s, {
      near: came?.beaten,
      reveal: isTestMode(),
      onPick: (spot) => confirmDialog({
        title: A.trial[trialSense(t, spot)], yes: '겨루기', no: '취소', onYes: () => fight(spot),
        ...(isTestMode() ? { alt: { label: '한 방에 이기기', onClick: () => fight(spot, true) } } : {}), // 시험 모드만: 상대 체력 1
      }),
      onQuit: () => confirmDialog({
        title: `${A.name} 그만두기`, body: '도전이 끝나고 다음에는 처음부터 합니다. 잃는 것은 없습니다.', yes: '그만두기', no: '계속하기', focusNo: true,
        onYes: () => {
          quitTrial(s);
          ctx.persist();
          showResult(faction, s, false, true);
        },
      }),
    });
    if (came) showToast({ eyebrow: A.name, title: A.trial.beaten, meta: `체력 ${Math.round(TX.healFraction * 100)}% 회복` });
    if (trialHintDue(t)) {
      confirmDialog({
        title: A.trial.hint, yes: '확인', single: true,
        onYes: () => {
          t.hinted = true;
          ctx.persist();
        },
      });
    }
  }

  /** 도전 중 소모품 (GDD 8-5): 도전 전체에서 합계 items 번 — 한 전투에서도 남은 만큼. 한 가지가 떨어지면 칸이 비어 다른 것을 고를 수 있다 */
  function trialItems(s0: SaveData, st: CombatState): Pick<BattleViewOptions, 'battleItem' | 'pickBattleItem' | 'sharedItems'> {
    const left = (): number => s0.evolution.trial?.itemsLeft ?? 0;
    const arm = (): void => {
      const it = left() > 0 ? battleItemEffectOf(s0) : null;
      st.params.battleItem = it;
      st.params.battleItemUses = (st.itemUses ?? 0) + (it ? Math.min(left(), s0.shared.items[it.id] ?? 0) : 0);
    };
    const armed = { count: 0, onUse: () => {
      const id = st.params.battleItem?.id;
      if (!id) return;
      spendTrialItem(s0, id);
      ctx.persist();
      arm();
    } };
    const base = ctx.battleItemOpts(s0, st).pickBattleItem!;
    arm();
    return { battleItem: armed, sharedItems: { left, max: TX.items }, pickBattleItem: { options: base.options, pick: (id) => { base.pick(id); arm(); return armed; } } };
  }

  /** 고른 대상과의 전투. short = 시험 모드의 짧은 전투(상대 체력 1) */
  function runAscensionBattle(faction: FactionConfig, short = false): void {
    if (!ctx.save) return;
    const s0 = ctx.save;
    const t = s0.evolution.trial;
    if (!t?.battle) return void nav.pop();
    const { spot, seed } = t.battle;
    const A = faction.ascension;
    setBgm('elite');
    const params = buildCombatParams(s0.build, faction.id);
    applyEvolutionToParams(params, s0.evolution, faction.id, statBonusOf(s0).total, s0.training.completed, hogyokuDamageOfSave(s0));
    if (params.trait4) params.trait4 = { ...params.trait4, conds: trait4CondsOfNest(s0.nest, s0.rebirth.count) }; // 4단계 특성 조건 (GDD 8-6)
    applyDifficultyToParams(params, BALANCE.provisional.ascension.difficulty);
    applyGearToParams(params, loadoutCarry(s0), true);
    applyPetsToParams(params, carriedPet(s0.shared.pets), carriedPetsOf(s0).pet2); // 펫 공격·고유 버프·공통 특성 (GDD 9-4 v6.377, C.650) · 2번째 칸 펫 (C.506)
    applyCareToParams(params, battleCareOf(s0));
    trialCarryTo(s0, params); // 이어 온 체력·해방 게이지·리스크 — 맨 뒤(위의 기본 시작값을 덮는다)
    const s = createCombat(seed, { enemy: trialEnemy(spot === t.answer, A.foe), params });
    if (short) s.enemy.hp = 1;
    let quit = false;
    const decide = settleOnce((done: CombatState): TrialOutcome => {
      const res = recordTrialBattle(s0, done, Date.now(), quit); // 그만두기 = 사망 판정 없음
      settleLiberationRisk(s0, done);
      ctx.persist();
      return res;
    });
    const weapon = trialSpotSword(faction, s0, t, spot)?.weapon;
    battleView(root, faction, s, {
      ...trialItems(s0, s),
      tierIndex: artTierIndexOf(s0),
      ...battleBasis(s0),
      skinId: artSkinOf(s0),
      foeLook: A.trial.foeLook,
      ...(weapon ? { foeWeapon: weapon } : {}), // 고른 칼의 모델용 무기 — 그림이 없으면 기본 칼
      banner: `${A.name} · ${A.foe}`,
      enter: true,
      bg: specialSceneBg(A.trial.scene),
      // C.826 (GDD 7절 v6.544 '모든 전투에 복귀', provisional): [그만두기] = 도전 실패와 같게(잃는 것 없음 · 다음엔 처음부터) → 같은 결과 화면
      onQuit: () => { forfeitCombat(s); quit = true; onAscensionEnd(s); },
      onDecided: (done) => void decide(done),
      onEnd: (done) => onAscensionEnd(done),
    });
    function onAscensionEnd(done: CombatState): void {
      const res = decide(done);
      if (res.kind === 'fake') nav.replace({ id: 'ascension-field', locked: true, render: () => { ctx.ascensionField(faction, { beaten: res.spot }); root.scrollTop = 0; } });
      else showResult(faction, s0, res.kind === 'cleared', quit);
    }
  }

  function showResult(faction: FactionConfig, s: SaveData, won: boolean, quit: boolean): void {
    const lines = won ? ascensionTexts(faction, s.evolution.formId).complete : [quit ? '도전을 그만뒀습니다. 잃은 것은 없습니다.' : `${faction.ascension.foe}에게 졌습니다. 잃은 것은 없습니다 — 처음부터 다시 도전할 수 있습니다.`];
    // 깬 뒤 모습 — 아란칼화 = 아란칼 모델 (GDD 246장 1)
    nav.replace({ id: 'ascension-result', locked: true, render: () => { ascensionResultView(root, faction, won, lines, { onBack: () => nav.pop() }, s.evolution.formId, won ? evolvedArtOf(roomOf(faction), s) : undefined); root.scrollTop = 0; } });
    showTitleToasts(s, faction, ctx.persist);
  }

  Object.assign(ctx, { askAscension, ascensionField, runAscensionBattle } satisfies Partial<AppCtx>);
}
