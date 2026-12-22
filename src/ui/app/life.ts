// 꾸밈·놀던 시간·대기 보상·앱 이탈 (app.ts 에서 나눔, C.940)

import { markExpeditionBack, markExpeditionLeft } from '../../engine/expedition';
import { resumeWindowMs, tickIdle, type WearState } from '../../game';
import { watchFullscreen } from '../fullscreen';
import { monoNow } from '../bha/expClock';
import { bgm } from '../bgm';
import { installAppAway, onAppAway } from '../bha/appAway';
import { setSfxSuspended } from '../fx';
import { refreshIdleBadge } from '../idleView';
import { applyCosmetics } from '../bha/cosmetics';
import { initTamago } from '../bha/tamago';
import { accruePlay } from '../bha/tamagoLogic';
import { keyringTestTap } from '../testMode';
import { trackFaction } from './labels';
import type { AppCtx } from './ctx';

/** 꾸밈·놀던 시간·대기 보상·앱 이탈 */
export function installLife(ctx: AppCtx): void {
  const { nav, dev, root } = ctx;
  // 다마고치 모드 (GDD 27장): 기기 둘레 몸체·키링·뒷면. 꾸밈을 걸 때마다 지금 캐릭터를 알려 준다
  const tama = initTamago(dev, { persist: () => ctx.persist(), onKeyringTap: () => keyringTestTap() });
  const dress = (wear: WearState | null) => {
    applyCosmetics(wear);
    tama.setContext(wear && ctx.save ? trackFaction(ctx.save) : null, wear ? ctx.save : null);
  };
  // 놀던 시간 (세이브 machine 기록, 화면에는 안 나옴): 슬롯을 열고 화면이 보이는 동안만 센다. 저장은 평소 저장 때 같이 된다
  ctx.playTick = monoNow(); // C.139: 경과 시간은 단조 시계
  const tickPlay = () => {
    const now = monoNow();
    if (ctx.save && ctx.slot !== 0 && !document.hidden) ctx.save.machine.playMs = accruePlay(ctx.save.machine.playMs, ctx.playTick, now);
    ctx.playTick = now;
  };
  window.setInterval(tickPlay, 15_000);
  // 대기 보상 상시 (GDD 95장 B1): 켜 둔 동안(방·원정·전투) 1분마다 흐른 시간을 받을 보상에 쌓고, 방이면 아이콘 배지를 고친다. 저장은 평소 저장 때 같이 된다
  window.setInterval(() => {
    if (!ctx.save || ctx.slot === 0) return;
    const alive = !ctx.save.nest.dead;
    tickIdle(ctx.save);
    refreshIdleBadge(root, ctx.save);
    // 빈사 시간이 켜 둔 동안 다 됐다 (GDD 102장 수정): 저장하고 방이면 사망 화면으로
    if (alive && ctx.save.nest.dead) {
      ctx.persist();
      if (nav.top?.id === 'room') ctx.nestScreen();
    }
  }, 60_000);
  watchFullscreen();
  document.addEventListener('visibilitychange', tickPlay);
  // 앱 이탈 (GDD 119장 2): 노래·효과음 멈춤 → 돌아오면 노래 다시(설정에서 끈 소리는 그대로). 전투·원정은 각 화면이 듣는다
  onAppAway((away) => {
    setSfxSuspended(away);
    try { bgm().setSuspended(away); } catch { /* 소리는 부가 */ }
  });
  // 원정 중 앱 이탈 (GDD 192장 1, C.311): 떠난 시각을 중간 저장에 적어 둔다(이어 하기 시한의 기준). 시한(30분)을 넘겨 돌아오면 이어 하지 않고 다시 열어
  // readActiveExpedition 이 모험 실패로 정산하게 한다(전투 일시정지·걷기 시계가 멈춰 있던 상태를 억지로 걷지 않는다). 시한 안에 돌아오면 떠난 시각을 지운다
  let awayAt = 0;
  let expiredReload = false; // 시한을 넘겨 다시 여는 중 — 새로고침의 pagehide 가 떠난 시각을 '지금'으로 덮지 않게
  onAppAway((away) => {
    if (expiredReload) return;
    if (!ctx.save || ctx.slot === 0 || !ctx.activeExp || ctx.activeExp.phase === 'ended') { awayAt = 0; return; }
    if (ctx.raidRuns.has(ctx.activeExp)) { awayAt = 0; return; } // 토벌전은 중간 저장이 없다 — 새로 열면 판이 사라지므로 시한 없이 그대로 이어 한다 (GDD 6-16 v6.668)
    const snap = ctx.save.activeExpedition;
    if (away) {
      awayAt = Date.now();
      if (snap) { markExpeditionLeft(snap, awayAt); ctx.persist(); }
      return;
    }
    const expired = awayAt > 0 && Date.now() - awayAt > resumeWindowMs();
    awayAt = 0;
    if (expired) { expiredReload = true; window.location.reload(); return; }
    if (snap?.leftAtMs !== undefined) { markExpeditionBack(snap); ctx.persist(); }
  });
  installAppAway();

  Object.assign(ctx, { tama, dress } satisfies Partial<AppCtx>);
}
