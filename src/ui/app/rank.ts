// 승급전·각성전 (app.ts 에서 나눔, C.940)

import { settleOnce } from '../settleOnce';
import { trait4CondsOfNest } from '../../engine/evolution/traitPool';
import { createCombat, forfeitCombat, liberationStartGaugeOf, type CombatState } from '../../engine/combat';
import { buildCombatParams } from '../../engine/absorb';
import { applyEvolutionToParams } from '../../engine/evolution';
import { applyDifficultyToParams, bossAtDifficulty } from '../../engine/difficulty';
import { applyCareToParams, bossSetupOf } from '../../engine/expedition';
import { type FactionConfig, roomOf } from '../../engine/faction';
import { battleCareOf, artSkinOf, carriedPetsOf, rankChallenge, rankRematchable, recordRankBattle, beginRankBattle, settleLiberationRisk, ascensionAccess, recordAscension, artTierIndexOf, type SaveData, trackRulesOf, statBonusOf, hogyokuDamageOfSave } from '../../game';
import type { RankHolderDef } from '../../data/ranks';
import { holderLookId } from '../../data/ranks/look';
import { duelRuleOfHolder } from '../../data/ranks/rules';
import { duelAllows, withDuelRule } from '../../engine/combat/duelRule';
import { uniqueContext } from '../../engine/combat/legendUnique';
import { duelRuleView } from '../duelRuleText';
import { ascensionResultView, rankLabel, rankQuitText, rankResultView, rankView } from '../rankView';
import { holderEnemy, holderRA, rankOf, rematchHolder } from '../../engine/rank';
import { getBoss } from '../../data/bosses';
import { battleView } from '../battleView';
import { arenaSceneBg } from '../bha/sceneBg';
import { stashSlot } from '../../saveSlots';
import { setBgm } from '../bgm';
import { BALANCE } from '../../config/balance';
import { showTitleToasts } from '../titleDexView';
import { evolvedArtOf } from '../evolvedArt';
import { applyGearToParams } from '../../engine/gear';
import { loadoutCarry } from '../../weapon';
import { applyPetsToParams, carriedPet } from '../../engine/pet';
import { battleBasis } from './labels';
import { ascensionTexts } from '../labels';
import type { AppCtx } from './ctx';

/** 승급전·각성전 */
export function installRank(ctx: AppCtx): void {
  const { store, nav, root } = ctx;
  // ── 등급전 (GDD 21장, C.49): 둥지 빌드 그대로 일반 블록 전투. 결과는 세이브(사다리·등급 이력·런 로그·영혼 결정)에 바로 반영 ──
  // 들어오는 곳 = 방 책장 아래 물건 (GDD 174장 2, C.257): 머리 제목 = 종족 설정 rankBattleName, 뒤로 = 방
  /** 이 트랙에서 막힌 메뉴의 이유 한 줄 (트랙 종류 설정 lockedReason — 초월자, GDD 12-4 v6.028) */
  function trackLockedText(s: SaveData): string {
    const r = trackRulesOf(s);
    return r.lockedReason ?? `${r.label}은(는) 할 수 없습니다`;
  }

  function rankScreen(faction: FactionConfig): void {
    if (!ctx.save) return;
    const fight = (holder: RankHolderDef, rematch?: number): void => void (!ctx.careBlocked(ctx.save!) && ctx.open('rank-battle', () => runRankBattle(faction, holder, rematch), true));
    rankView(root, faction, ctx.save, { onChallenge: (holder) => fight(holder), onRematch: (n) => fight(rematchHolder(n), n) });
  }

  /** rematch = 이긴 번호 재도전 (GDD 11-1): 번호·사다리 그대로 */
  function runRankBattle(faction: FactionConfig, holder: RankHolderDef, rematch?: number): void {
    if (!ctx.save) return;
    const s0 = ctx.save;
    const c = rematch ? { ok: rankRematchable(s0, rematch), opponentId: holder.id, targetRank: rematch } : rankChallenge(s0);
    if (!c.ok || c.opponentId !== holder.id) return void nav.pop(); // 그사이 상황이 바뀌었으면(다른 탭 등) 목록으로
    // 되돌릴 수 없는 일 직전 자동 백업 (GDD 24-5): 지금 상태를 저장하고 슬롯 백업에 보관한 뒤 싸운다
    ctx.persist();
    stashSlot(store, ctx.slot, 'rank');
    const seed = beginRankBattle(s0, holder.id, Math.floor(Math.random() * 2 ** 32), rematch); // 싸우는 중 표시 — 다시 켜면 같은 시드로 이 전투부터 (GDD 7-14·11-2)
    ctx.persist();
    setBgm('rank');
    const params = buildCombatParams(s0.build, faction.id);
    applyEvolutionToParams(params, s0.evolution, faction.id, statBonusOf(s0).total, s0.training.completed, hogyokuDamageOfSave(s0));
    if (params.trait4) params.trait4 = { ...params.trait4, conds: trait4CondsOfNest(s0.nest, s0.rebirth.count) }; // 4단계 특성 조건 (GDD 8-6)
    // 보유자마다 정해진 세기 R·A (GDD 11-2 v6.445, 코딩 F: No.10 R200 → No.1 R575 · A 2.0)
    params.refStat = holderRA(holder).R;
    params.liberationStartGauge = liberationStartGaugeOf();
    // 상대 규칙 (GDD 11-2): 막힌 펫·소모품은 싣지 않고, 나머지는 withDuelRule 이 전투 재료에 입힌다
    const rule = duelRuleOfHolder(holder.id);
    const allow = duelAllows(rule);
    // 장비 (GDD 91장): 등급전 상대는 강적으로 본다
    applyGearToParams(params, loadoutCarry(s0, allow.pet), true);
    uniqueContext(params, 'rank'); // 번호 쟁탈전에서 꺼지는 고유 효과 (의혼환)
    if (allow.pet) applyPetsToParams(params, carriedPet(s0.shared.pets), carriedPetsOf(s0).pet2); // 펫 공격·고유 버프·공통 특성 (GDD 9-4 v6.377, C.650) · 2번째 칸 펫 (C.506)
    applyCareToParams(params, battleCareOf(s0)); // 빈사 (GDD 102장 수정): 지면 사망
    const s = createCombat(seed, withDuelRule({ enemy: holderEnemy(holder), params }, rule));
    let quit = false;
    const decide = settleOnce((done: CombatState) => {
      const res = recordRankBattle(s0, done, Date.now(), quit, rematch); // 그만두기 = 사망 판정 없음
      settleLiberationRisk(s0, done);
      ctx.persist();
      return res;
    });
    battleView(root, faction, s, {
      ...(allow.item ? ctx.battleItemOpts(s0, s) : {}),
      rule: duelRuleView(rule, faction),
      foeLook: holderLookId(holder, faction.id),
      tierIndex: artTierIndexOf(s0),
      ...battleBasis(s0),
      skinId: artSkinOf(s0),
      banner: `${faction.rankBattleName}${rematch ? ' 재도전' : ''} · ${rankLabel(faction, c.targetRank!)}`,
      enter: true,
      bg: arenaSceneBg(faction),
      // C.826 (GDD 7절 v6.544 '모든 전투에 복귀', provisional): 번호 쟁탈전 [그만두기] = 패배와 같게(도전 소모 유지 — 재도전은 모험 한 번 뒤) → 같은 결과 화면
      onQuit: () => { forfeitCombat(s); quit = true; onRankEnd(s); },
      onDecided: (done) => void decide(done),
      onEnd: (done) => onRankEnd(done),
      quitConfirm: { title: '전투 그만두기', body: rankQuitText(faction, rankOf(s0.rank), !!rematch) },
    });
    function onRankEnd(done: CombatState): void {
      {
        const res = decide(done);
        // 결과 화면은 전투 자리를 바꿔 끼운다: 돌아가면 등급표(다시 그려 새 번호를 보인다)
        nav.replace({ id: 'rank-result', locked: true, render: () => { rankResultView(root, faction, holder, done, res, { onBack: () => nav.pop() }); root.scrollTop = 0; } });
        showTitleToasts(s0, faction, ctx.persist);
      }
    }
  }

  // ── 아란칼화 / 만해 구상화 (GDD 126장 3, C.220): 지금은 보스전 임시 — 둥지 빌드 그대로, 이기면 레스렉시온/만해 해금 ──
  function runAscensionBattle(faction: FactionConfig): void {
    if (!ctx.save) return;
    const s0 = ctx.save;
    if (!ascensionAccess(s0).ok) return void nav.pop();
    ctx.persist();
    stashSlot(store, ctx.slot, 'ascension');
    setBgm('elite');
    const AX = BALANCE.provisional.ascension;
    const boss = getBoss(AX.bossId);
    const params = buildCombatParams(s0.build, faction.id);
    applyEvolutionToParams(params, s0.evolution, faction.id, statBonusOf(s0).total, s0.training.completed, hogyokuDamageOfSave(s0));
    if (params.trait4) params.trait4 = { ...params.trait4, conds: trait4CondsOfNest(s0.nest, s0.rebirth.count) }; // 4단계 특성 조건 (GDD 8-6)
    applyDifficultyToParams(params, AX.difficulty);
    params.liberationStartGauge = liberationStartGaugeOf();
    applyGearToParams(params, loadoutCarry(s0), true);
    applyPetsToParams(params, carriedPet(s0.shared.pets), carriedPetsOf(s0).pet2); // 펫 공격·고유 버프·공통 특성 (GDD 9-4 v6.377, C.650) · 2번째 칸 펫 (C.506)
    applyCareToParams(params, battleCareOf(s0));
    const s = createCombat(Math.floor(Math.random() * 2 ** 32), { enemy: { ...bossAtDifficulty(boss.enemy, AX.difficulty), name: { '*': faction.ascension.foe } }, params, boss: bossSetupOf(boss.id) });
    let quit = false;
    const decide = settleOnce((done: CombatState) => {
      const res = recordAscension(s0, done, Date.now(), quit); // 그만두기 = 사망 판정 없음
      settleLiberationRisk(s0, done);
      ctx.persist();
      return res;
    });
    battleView(root, faction, s, {
      ...ctx.battleItemOpts(s0, s),
      tierIndex: artTierIndexOf(s0),
      ...battleBasis(s0),
      skinId: artSkinOf(s0),
      banner: `${faction.ascension.name} · ${faction.ascension.foe}`,
      enter: true,
      bg: arenaSceneBg(faction),
      // C.826 (GDD 7절 v6.544 '모든 전투에 복귀', provisional): 아란칼화·구상화 [그만두기] = 패배와 같게(잃는 것 없음 · 다시 도전 가능) → 같은 결과 화면
      onQuit: () => { forfeitCombat(s); quit = true; onAscensionEnd(s); },
      onDecided: (done) => void decide(done),
      onEnd: (done) => onAscensionEnd(done),
    });
    function onAscensionEnd(done: CombatState): void {
      {
        const res = decide(done);
        const lines = res.won ? ascensionTexts(faction, s0.evolution.formId).complete : [`${faction.ascension.foe}에게 졌습니다. 잃은 것은 없습니다 — 다시 도전할 수 있습니다.`];
        nav.replace({ id: 'ascension-result', locked: true, render: () => { ascensionResultView(root, faction, res.won, lines, { onBack: () => nav.pop() }, s0.evolution.formId, res.won ? evolvedArtOf(roomOf(faction), s0) : undefined /* 깬 뒤 모습 — 아란칼화 = 아란칼 모델 (GDD 246장 1) */); root.scrollTop = 0; } });
        showTitleToasts(s0, faction, ctx.persist);
      }
    }
  }

  Object.assign(ctx, { trackLockedText, rankScreen, runRankBattle, runAscensionBattle } satisfies Partial<AppCtx>);
}
