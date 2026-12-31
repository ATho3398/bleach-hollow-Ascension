// 승급전 (app.ts 에서 나눔, C.940)

import { settleOnce } from '../settleOnce';
import { trait4CondsOfNest } from '../../engine/evolution/traitPool';
import { createCombat, forfeitCombat, liberationStartGaugeOf, type CombatState } from '../../engine/combat';
import { buildCombatParams } from '../../engine/absorb';
import { applyEvolutionToParams } from '../../engine/evolution';
import { applyCareToParams } from '../../engine/expedition';
import { type FactionConfig } from '../../engine/faction';
import { battleCareOf, artSkinOf, carriedPetsOf, rankChallenge, rankRematchable, recordRankBattle, beginRankBattle, settleLiberationRisk, artTierIndexOf, type SaveData, trackRulesOf, statBonusOf, hogyokuDamageOfSave } from '../../game';
import type { RankHolderDef } from '../../data/ranks';
import { holderLookId } from '../../data/ranks/look';
import { duelRuleOfHolder } from '../../data/ranks/rules';
import { duelAllows, withDuelRule } from '../../engine/combat/duelRule';
import { uniqueContext } from '../../engine/combat/legendUnique';
import { duelRuleView } from '../duelRuleText';
import { rankLabel, rankQuitText, rankResultView, rankView } from '../rankView';
import { holderEnemy, holderRA, rankOf, rematchHolder } from '../../engine/rank';
import { battleView } from '../battleView';
import { arenaSceneBg } from '../bha/sceneBg';
import { stashSlot } from '../../saveSlots';
import { setBgm } from '../bgm';
import { showTitleToasts } from '../titleDexView';
import { applyGearToParams } from '../../engine/gear';
import { loadoutCarry } from '../../weapon';
import { applyPetsToParams, carriedPet } from '../../engine/pet';
import { battleBasis } from './labels';
import type { AppCtx } from './ctx';

/** 승급전 */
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

  Object.assign(ctx, { trackLockedText, rankScreen, runRankBattle } satisfies Partial<AppCtx>);
}
