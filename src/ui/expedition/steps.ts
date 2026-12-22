// 한 칸 걷기와 도착한 칸 처리 (expeditionView.ts 에서 나눔, C.935)

import { anyBossName } from '../../data/bossRush';
import { petName, consumableName } from '../../inventory';
import { advance, drainEvents, enterBranchNode, type PendingBattle, type StepEvent, type WandererMeet } from '../../engine/expedition';
import { getMazeDungeon } from '../../data/maze';
import { passWanderer } from '../bha/wandererPass';
import { fixParticles } from '../../engine/josa';
import { ENCOUNTER_DELAY_MS } from '../bha/expedition';
import { monoNow } from '../bha/expClock';
import { statName } from '../../data/elements';
import { foeAheadKind } from '../bha/walkAhead';
import { GREET_DUE, speed, PX, EX } from './options';
import type { ExpeditionCtx } from './ctx';

/** 한 칸 걷기와 도착한 칸 처리 */
export function setupSteps(ctx: ExpeditionCtx): void {
  const { h, exp, faction, root, tn, clock } = ctx;
  /** 진화 임박 알림 (GDD 20-5 v4.1): 다음 그냥 걷는 칸에서 말풍선으로 (문구는 종족 설정, 수치는 보이지 않는다) */
  let nearMsg: string | null = null;

  function tick(): void {
    const w = h.wanderer;
    const ev = advance(exp, w?.ctx());
    // 갈래 지도 (GDD 6-17, C.597): 수동이면 엔진이 고르기를 기다린다(null) — 지도 창이 이미 떠 있으니 다시 그리지 않는다(기기 초점 유지)
    if (!ev) {
      // 미로 갈림길(수동): 엔진이 카드를 기다린다(null) — 카드 창을 띄우고 시계는 멈춘다
      if (exp.branch) return ctx.render();
      return ctx.resumeClock();
    }
    afterStep(ev);
  }

  /** 갈래 지도 칸을 골랐을 때 (지도 창 칸 버튼 · 기기 ✓) */
  function pickBranch(nodeId: string): void {
    if (ctx.dead || exp.phase !== 'moving') return;
    const ev = enterBranchNode(exp, nodeId, h.wanderer?.ctx());
    if (!ev) return;
    ctx.justPicked = true; // 고른 칸이 바로 상자면 몇 걸음 걸은 뒤 나온다 (C.694)
    try {
      afterStep(ev);
    } finally {
      ctx.justPicked = false;
    }
  }

  /** 한 걸음 뒤처리 (바퀴 길 advance · 갈래 지도 칸 고르기 공통): 우라하라 마주침·진화 임박·폭주 연출 → 사건 처리 */
  function afterStep(ev: StepEvent): void {
    const w = h.wanderer;
    const events = drainEvents(exp);
    let met: WandererMeet | null = null;
    for (const e of events) {
      if (e.kind === 'wanderer-meet') met = { lap: e.lap, cell: e.cell, at: e.at };
      if (e.kind === 'evolution-near') nearMsg = h.evolveGate ?? faction.evolutionNearText[e.level - 1] ?? faction.evolutionNearText[0];
      // 뼈 표식/수련 말뚝 승리 노력치 (C.124): 다음 걷는 칸 말풍선
      else if (e.kind === 'tile-ev') nearMsg = e.amount > 0 ? `${statName(e.stat, faction.id)} 노력치 +${e.amount}` : `${statName(e.stat, faction.id)} 노력치가 상한입니다`;
    }
    const go = (): void => {
      if (events.some((e) => e.kind === 'breakthrough')) {
        // 폭주(호로화) 연출이 화면을 덮는다. [계속]을 누르면 이 원정 화면을 다시 붙이고 이어간다
        ctx.away = true;
        clock.cancel();
        const stage = ctx.main.parentElement!;
        h.onBreakthrough(() => {
          if (ctx.dead) return;
          root.replaceChildren(stage);
          ctx.away = false;
          ctx.lastWatch = monoNow();
          handle(ev);
        });
        return;
      }
      handle(ev);
    };
    if (met && w) {
      // 우라하라 마주침 (GDD 5-5 v6.239 '마주침 연출', C.558 — 옛 C.549 확인 창·C.553 꾸밈 폐기): 방문을 세우고(15분·저장) 걷기는 멈추지 않는다.
      // 인사 연출은 걷는 칸에서 — 이 칸이 전투·휴식·이벤트·바퀴 끝이면 다음에 걷는 칸에서(전투 뒤 이 화면을 다시 불러도 이어진다)
      w.onMeet(met);
      GREET_DUE.add(exp);
    }
    go();
  }

  function handle(ev: StepEvent): void {
    switch (ev.kind) {
      case 'move':
        ctx.msg = nearMsg ?? '';
        nearMsg = null;
        if (GREET_DUE.delete(exp)) passWanderer(ctx.walk.el, ctx.walk.walker, speed); // 우라하라가 배경 쪽에서 흘러와 인사 (C.558)
        break;
      case 'battle':
        ctx.msg = ''; // '…조우!' 말풍선 삭제 (C.750, 사용자 2026-12-09 "내가 조우!안외쳐도 누가봐도 적 나오는데") — 적이 걸어와 서는 연출만
        ctx.battleRef = ev.battle;
        ctx.encounterWait = 0;
        // 조우 연출 (GDD 128장 2, C.202): 적이 걷는 앞쪽에 서 있고 캐릭터가 걸어가 마주친 뒤 전투가 열린다(강적·보스 같음, 그림 없으면 실루엣)
        ctx.approaching = true;
        ctx.ahead.foe({ enemyId: ev.battle.enemy.id, element: ev.battle.enemy.element, kind: foeAheadKind(ev.battle), label: ev.battle.boss ? '보스' : '강적' }, speed, () => {
          ctx.approaching = false;
          if (!ctx.dead) ctx.render();
        });
        h.onSave(); // 전투 시작 직전 상태 (전투 중 새로고침하면 여기서 다시 시작한다)
        ctx.render();
        clock.set('phase', ENCOUNTER_DELAY_MS, ctx.enterBattle);
        return;
      case 'event':
        // 보물 방 = 상자 조우 → 때려서 열기 → 바둑판 결과 (GDD 6-17 v6.347 — 옛 '묻힌 보물' 글 창·[챙긴다] 대체)
        if (exp.eventPending?.event === 'treasure') return ctx.startChest();
        // 이벤트 타일 (GDD 25-5 ③): 장면 위 창에서 고른다. 시간은 멈춘다
        ctx.msg = `${tn(exp.eventPending?.tileId ?? exp.slots[ev.cell]!)}!`;
        ctx.eventNote = '';
        h.onSave();
        ctx.render();
        ctx.autoChoose();
        return;
      case 'rest': {
        // 갈래 지도 휴식 칸은 길에 타일이 없다 → 기본 휴식 타일 그림·이름 (C.597)
        const restTile = exp.slots[ev.cell] ?? 'rest-a';
        ctx.msg = `${tn(restTile)}에서 쉽니다.`;
        // 휴식 칸 장소 (GDD 128장 3, C.202): 장소가 앞쪽에서 다가와 닿으면 회복 연출. 시간은 휴식 시간 안에서 쓴다
        ctx.restArrived = false;
        ctx.ahead.place({ tileId: restTile, factionId: faction.id, label: tn(restTile), spring: exp.restSpring === true }, speed, () => {
          ctx.restArrived = true;
          if (!ctx.dead) ctx.render();
        });
        ctx.render();
        clock.set('phase', PX.restTimeTiles * EX.restSecondsPerTile * 1000, ctx.endRest);
        return;
      }
      case 'supply': {
        // 보급 칸 (튜토리얼 미로 — GDD 13-2 v6.313, C.611): 담백한 획득 한 줄 (GDD 14-6 — '구급상자를 얻었다' 식). 가방에는 귀환 정산 때 들어간다
        const sup = exp.branch?.dungeon ? getMazeDungeon(exp.branch.dungeon)?.supply : undefined;
        const names = [...Object.keys(sup?.items ?? {}).map((id) => consumableName(id)), ...Object.keys(sup?.food ?? {}).map((id) => faction.foodNames[id as keyof typeof faction.foodNames] ?? id)];
        ctx.msg = names.length ? fixParticles(`${names.join('·')}을(를) 얻었습니다`) : '보급을 얻었습니다';
        break;
      }
      case 'stage-lap-end':
        ctx.msg = `${ev.run}바퀴 끝`;
        h.onSave();
        ctx.render();
        ctx.autoChoose(); // 자동 진행: 창 없이 체력 기준으로 고른다 (autoNestChoice, C.732 규칙)
        return;
      case 'checkpoint':
        // 체크포인트 칸 (GDD 6-17 ⑪): 귀환/계속 창 — 고정 던전은 여기서 귀환하면 다음에 여기서 이어 간다
        ctx.msg = '체크포인트에 닿았습니다';
        h.onSave();
        ctx.render();
        ctx.autoChoose();
        return;
      case 'lap-complete':
        ctx.planner.reset();
        // 바퀴 끝 임시 타일 (GDD 210장 2, C.355): 고르기 창 없이 받은 1장을 한 줄로 (못 받으면 도착만)
        ctx.msg = `${ev.rewardTile ? `이번 모험 타일: ${tn(ev.rewardTile)} · ` : ''}${faction.nestName}에 도착했습니다`;
        // 펫 (GDD 90장): 바퀴 끝 보상 펫 · pet-seek 타일 +1장
        if (ev.petFound) ctx.msg = `펫 발견: ${petName(ev.petFound, faction)}! · ${ctx.msg}`;
        if (ev.petTile) ctx.msg = `${ctx.msg} · 펫이 타일을 물어 왔습니다: ${tn(ev.petTile)}`;
        h.onSave();
        break;
      case 'ended':
        GREET_DUE.delete(exp);
        ctx.dispose();
        h.onEnded();
        return;
    }
    ctx.render();
    ctx.nextStep();
  }

  const tn_enemy = (p: PendingBattle) => p.boss ? `보스 ${anyBossName(p.boss, faction.id)}` : `${p.elite ? '강적 ' : ''}${p.tileId ? `(${tn(p.tileId)}) ` : ''}`;

  Object.assign(ctx, { tick, pickBranch } satisfies Partial<ExpeditionCtx>);
}
