// 수련 강화 = 피하기 미니게임 한 판을 이기면 수련 레벨 +1 (GDD 8-9 v6.725, C.1011): 확인 창 → 그림 준비 → 시작하는 순간 비용 → 승패.
// 사용자 2026-12-31 "아까 그 미니겜으로 수련렙 상승하고" · "수련 렙업 1번에 골드랑 수련권 3개 소모" · "질 때도 소모되게 해". 비용·레벨 규칙은 src/game/training.ts
import dodgeLook from '../../data/minigames/dodge.json';
import { type FactionConfig, roomOf } from '../../engine/faction';
import type { TrainingUpgradeRecord } from '../../engine/runLog';
import { artSkinOf, artTierIndexOf, payTrainingUpgrade, type SaveData, trainingUpgradeCost, trainingUpgradeGate, winTrainingUpgrade } from '../../game';
import { heroArtOf } from '../bha/battle';
import { showToast } from '../bha/nest';
import { loadPixelFx } from '../bha/pixelFx';
import { setBgm } from '../bgm';
import { confirmDialog } from '../confirmDialog';
import { dodgeGameView } from '../dodgeGame';
import type { AppCtx } from './ctx';

const costText = (c: { gold: number; tickets: number }): string => `골드 ${c.gold.toLocaleString()} · 수련권 ${c.tickets}장`;

/** [수련 강화]: 드는 것을 한 번 묻고 시작한다 */
export function askTrainingUpgrade(ctx: AppCtx, faction: FactionConfig, s: SaveData): void {
  const c = trainingUpgradeCost(s.training.level);
  if (!c || trainingUpgradeGate(s) !== null) return;
  confirmDialog({
    title: `수련 레벨 ${s.training.level} → ${s.training.level + 1}`,
    body: `${costText(c)}. 실패해도 돌려받지 않습니다.`,
    yes: '시작', no: '취소', onYes: () => void startUpgrade(ctx, faction, s, false),
  });
}

let loading = false;

/** 바라 그림이 준비된 뒤에 연다. 못 불러오면 비용을 쓰지 않고 돌아간다. again = 끝 창의 [다시 도전] (자리를 바꿔 끼운다) */
async function startUpgrade(ctx: AppCtx, faction: FactionConfig, s: SaveData, again: boolean): Promise<void> {
  if (loading) return;
  loading = true;
  const from = ctx.nav.top;
  const sheets = await Promise.all([dodgeLook.bara, dodgeLook.cero, dodgeLook.oscuras].map((n) => loadPixelFx(n).catch(() => null)));
  loading = false;
  if (ctx.nav.top !== from || ctx.save !== s) return; // 기다리는 사이 다른 화면으로 갔다
  if (sheets.some((x) => !x)) {
    showToast({ eyebrow: '수련 강화', title: '불러오지 못했습니다', meta: '비용은 쓰지 않았습니다.' }, 0, 4200);
    return;
  }
  let rec: TrainingUpgradeRecord | null = null;
  let over = false;
  const entry = {
    id: 'training-upgrade', locked: true,
    render: () => {
      if (over) return void ctx.nav.pop();
      setBgm('battle');
      const level = rec?.from ?? s.training.level;
      dodgeGameView(ctx.root, {
        level: level + 1, seed: Date.now() >>> 0, dev: ctx.dev, art: heroArtOf(roomOf(faction), faction.id, artTierIndexOf(s), artSkinOf(s)),
        onEnd: (won) => {
          over = true;
          if (won) {
            if (rec && winTrainingUpgrade(s, rec)) ctx.persist();
            return { note: `수련 레벨 ${level} → ${s.training.level}` };
          }
          const c = trainingUpgradeCost(s.training.level)!;
          return { note: costText(c), retry: { label: '다시 도전', disabled: trainingUpgradeGate(s) !== null, onClick: () => void startUpgrade(ctx, faction, s, true) } };
        },
        onDone: () => ctx.nav.pop(),
      });
      // 게임이 떴다 — 여기서 한 번만 쓰고 바로 저장한다 (지거나 나가거나 꺼도 돌려주지 않는다)
      if (!rec) {
        rec = payTrainingUpgrade(s);
        if (!rec) return void ctx.nav.pop();
        ctx.persist();
      }
      ctx.root.scrollTop = 0;
    },
  };
  if (again) ctx.nav.replace(entry);
  else ctx.nav.push(entry);
}
