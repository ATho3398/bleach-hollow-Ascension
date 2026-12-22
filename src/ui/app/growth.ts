// 붕옥·융합·수련·환생·출발 전 확인 (app.ts 에서 나눔, C.940)

import { careBlockText } from '../bha/roomLogic';
import { type FactionConfig, roomOf } from '../../engine/faction';
import { careBlock, departHpOf, performRebirth, recordTraining, type SaveData, developHogyoku, developHogyokuTo, performFusion } from '../../game';
import { fusionConfirmView, fusionFinalText, fusionPickView, fusionView, hogyokuView, transcendentDexView } from '../hogyokuView';
import { rebirthConfirmView, rebirthFinalText, rebirthView } from '../rebirthView';
import { beginTraining, trainingGate, trainingLevel, type TrainingGameId } from '../../engine/training';
import { trainingPlayView, trainingResultView, trainingView } from '../trainingView';
import { confirmDialog } from '../confirmDialog';
import { stashSlot } from '../../saveSlots';
import { setBgm } from '../bgm';
import { BALANCE } from '../../config/balance';
import { lowDepartHp } from '../planView';
import { showTitleToasts } from '../titleDexView';
import { evolvedArtOf } from '../evolvedArt';
import { showToast } from '../bha/nest';
import { trackFaction } from './labels';
import type { AppCtx } from './ctx';

/** 붕옥·융합·수련·환생·출발 전 확인 */
export function installGrowth(ctx: AppCtx): void {
  const { store, nav, dev, root } = ctx;
  // ── 붕옥 (GDD 22-3 → 244장, C.414): 붕옥 개발 → 합체 미리보기(확인 1) → 최종 확인(확인 2) → 자동 백업 'fusion' → 합체 → 연출 → 새 1단계 방 ──
  function renderHogyoku(s: SaveData): void {
    hogyokuView(dev, s, {
      onDevelop: (track) => {
        // 붕옥 강화 1강 (GDD 12-3): 고른 트랙 재료만 바치고 그 트랙 +1강 — 붕옥 창이 제자리에서 다시 그린다(팝업 열린 채, C.826)
        const ok = developHogyoku(s, track) !== null;
        if (ok) ctx.persist();
        return ok;
      },
      onDevelopTo: (track, target) => {
        // 일괄 강화 (GDD 12-3 v6.544, C.826): 일괄 강화 창에서 고른 목표 강까지 그 트랙만 한 번에
        const r = developHogyokuTo(s, track, target);
        if (r.ok) ctx.persist();
        return r;
      },
      // 오른쪽 위 탭 2개 (C.425): 붕옥이 안 보이는 별도 창 — 뒤로 = 붕옥 창
      onFusion: () => ctx.open('hogyoku-fusion', () => fusionPickView(dev, s, { onPreview: () => ctx.open('fusion-confirm', () => renderFusionConfirm(s)) })),
      onDex: () => ctx.open('hogyoku-dex', () => transcendentDexView(dev, s)),
    });
  }

  function renderFusionConfirm(s: SaveData): void {
    fusionConfirmView(dev, s, {
      onNext: (def) => {
        const t = fusionFinalText(def);
        confirmDialog({ title: t.title, body: t.body, yes: '합체', no: '그만두기', danger: true, onYes: () => doFusion(s) });
      },
    });
  }

  function doFusion(s: SaveData): void {
    // 되돌릴 수 없는 일 직전 자동 백업 (GDD 24-5): 지금 상태를 저장하고 슬롯 백업에 보관한 뒤 합체한다
    ctx.persist();
    stashSlot(store, ctx.slot, 'fusion');
    const r = performFusion(s);
    if (!r.ok) return void nav.pop();
    ctx.persist();
    const faction = trackFaction(s);
    nav.reset({ id: 'fusion-scene', locked: true, render: () => { setBgm('nest'); fusionView(root, faction, r.record, s, ctx.nestScreen); root.scrollTop = 0; } });
  }

  // ── 해방 수련 (GDD 22-4·22-5, C.54) ──
  function renderTraining(faction: FactionConfig, s: SaveData): void {
    trainingView(dev, faction, s, roomOf(faction).props.altar, {
      onPlay: (game) => playTraining(faction, s, game, false),
      // 옛 onAscend(이 화면 아란칼화 칸)는 수련장 카드 화면 아란칼화 카드 → askAscension (GDD 8-9 v6.242, C.561)
    });
  }

  // 옛 머리 제목 토글(switchTraining·trainingHead, C.163·C.394)은 수련장 목록 화면(C.542)으로 대체 — 수련 화면 뒤로 = 목록
  /** 본능 수련이 이번 생에 아직 잠겼나 (4단계 전, GDD 241-0) */
  const trainLocked = (s: SaveData): boolean => s.evolution.tierIndex < BALANCE.provisional.liberation.minTierIndex;

  /** 한 판: 수련권을 먼저 쓰고(저장) 미니게임 → 결과. 흐름은 잠겨 있어 취소로 빠지지 않는다. again = 결과 화면의 [한 판 더](자리를 바꿔 끼운다) */
  function playTraining(faction: FactionConfig, s: SaveData, game: TrainingGameId, again: boolean): void {
    if (careBlocked(s)) return;
    if (!trainingGate(s.training, s.evolution.tierIndex, s.nest.condition).ok || !beginTraining(s.training)) return;
    ctx.persist();
    const level = trainingLevel(s.training, game);
    const seed = Math.floor(Math.random() * 2 ** 32);
    const e = {
      id: 'training-play', locked: true,
      render: () => {
        setBgm('battle');
        trainingPlayView(root, faction, game, level, seed, {
          onDone: (won) => {
            const out = recordTraining(s, game, won);
            ctx.persist();
            showTitleToasts(s, faction, ctx.persist);
            nav.replace({
              id: 'training-result', locked: true,
              render: () => {
                setBgm('nest');
                trainingResultView(dev, faction, s, out, {
                  onBack: () => nav.pop(),
                  onAgain: trainingGate(s.training, s.evolution.tierIndex, s.nest.condition).ok ? () => playTraining(faction, s, game, true) : null,
                });
                root.scrollTop = 0;
              },
            });
          },
        });
        root.scrollTop = 0;
      },
    };
    if (again) nav.replace(e);
    else nav.push(e);
  }

  // ── 환생 (GDD 22-1·22-7, C.56): 확인 1(목록·다음 생) → 확인 2(최종) → 자동 백업 → 환생 → 연출 → 1단계 방 ──
  function renderRebirth(faction: FactionConfig, s: SaveData): void {
    rebirthConfirmView(dev, faction, s, {
      onNext: () => {
        const t = rebirthFinalText(faction);
        confirmDialog({ title: t.title, body: t.body, yes: faction.rebirth.name, no: '그만두기', danger: true, onYes: () => doRebirth(faction, s) });
      },
    });
  }

  function doRebirth(faction: FactionConfig, s: SaveData): void {
    // 되돌릴 수 없는 일 직전 자동 백업 (GDD 24-5): 지금 상태를 저장하고 슬롯 백업에 보관한 뒤 환생한다
    ctx.persist();
    stashSlot(store, ctx.slot, 'rebirth');
    const r = performRebirth(s);
    if (!r.ok) return void nav.pop();
    ctx.persist();
    nav.reset({ id: 'rebirth-scene', locked: true, render: () => { setBgm('nest'); rebirthView(root, faction, r.record, r, ctx.nestScreen, evolvedArtOf(roomOf(faction), s)); root.scrollTop = 0; } });
  }

  /** 빈사로 모험 나가기 전 확인 창 (GDD 102장 수정 v5.228 5번): 기본 선택 = 아니요. 빈사가 아니면 바로 go */
  function askDying(s: SaveData, go: () => void): void {
    if (!s.nest.collapsed || s.nest.dead) return go();
    const k = BALANCE.provisional.nest.care.dying;
    confirmDialog({
      title: '빈사 상태로 나가기',
      body: `빈사 — 체력 ${Math.round(k.hpFraction * 100)}% · 공격·블록 속도와 보상 절반, 지면 사망합니다.`,
      yes: '나가기', no: '아니요', danger: true, onYes: go,
    });
  }

  /** 출발 체력이 문턱 아래면 확인 창 (GDD 193장 2, 자유 모험 [출발]과 같은 창 — planView). 빈사는 askDying 이 먼저 물었다 */
  function askLowHp(s: SaveData, go: () => void): void {
    const hp = departHpOf(s);
    if (s.nest.collapsed || !lowDepartHp(hp)) return go();
    confirmDialog({
      title: '체력이 낮습니다',
      body: `체력이 ${Math.round(hp * 100)}%입니다. 지면 이번에 얻은 것을 잃습니다. 그래도 나갑니다.`,
      yes: '출발', no: '그만', danger: true, onYes: go,
    });
  }

  /** 사망이면 원정·훈련·탑·쟁탈전을 막고 안내 띠 (GDD 102-3). 막았으면 true */
  function careBlocked(s: SaveData): boolean {
    const b = careBlock(s);
    if (!b) return false;
    showToast(careBlockText(b), 0, 4200);
    return true;
  }

  Object.assign(ctx, { renderHogyoku, renderTraining, trainLocked, renderRebirth, askDying, careBlocked } satisfies Partial<AppCtx>);
}
