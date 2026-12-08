// 원정 결과 (U-4, 기획서 2-1·9장): 종료 이유 4가지 → 귀환 계열 = 승리 톤, 패배 계열 = 패배 톤. 요약·시드·기록 저장 줄, [둥지로].
import { chapterOfStage } from '../data/adventure';
import { fullnessOf } from './bha/fullness';
import { BALANCE } from '../config/balance';
import { tileName } from '../data/tiles';
import { TRADE_CURRENCY_NAME } from '../data/economy';
import { traitNameWithElement } from '../data/traits';
import type { ExpeditionState } from '../engine/expedition';
import { summarize } from '../engine/expedition';
import { groundName, type FactionConfig, type FoodId } from '../engine/faction';
import { GROUNDS } from '../data/grounds';
import { countFoods } from '../engine/food';
import { button, el, icon, mountApp, panel } from './bha/dom';
import { playCosmeticFx } from './bha/cosmeticFx';
import { endTone, iconInfo, val, type IconInfoRow } from './bha/expedition';
import { endReasonText } from './labels';
import { EVOLVE_HINT, growthLines, type GrowthInput } from './bha/growthLogic';
import { chapterClearJade, chapterContent, getEpisode, STORY_CHAPTERS } from '../data/story';
import { bossName } from '../data/bosses';
import { BALANCE as B } from '../config/balance';
import { chapterLabel } from './storyView';
import { toward } from './bha/nestLogic';
import { expeditionEndVitals } from '../engine/nest';
import { difficultyGoldMultiplier } from '../engine/difficulty';
import { asBack } from './bha/screenBack';
import { devText } from './displayName';
import { evChipRow, evGains } from './bha/evChips';
import { wandererResultLine } from './bha/wandererChip';
import { rewardGrid, type RewardItem } from './bha/rewardGrid';

/** 스토리 화 결과 줄 (GDD 25-4·25-7): 클리어/실패, 화 보상(골드·먹이), 첫 클리어·장 클리어·보스 첫 처치 영옥 */
export function storyResultLines(exp: ExpeditionState, faction: FactionConfig): string[] {
  // 스테이지 클리어 (C.680): '3-5 클리어!' · 첫 클리어 · 새로 열린 스테이지 (영옥은 바둑판 칸)
  const ss = exp.stageSettled;
  const stageLines = ss ? [`${ss.stage} 클리어!${ss.firstClear ? ' 첫 클리어' : ''}`, ...(ss.opened ? [`${ss.opened} 열림`] : [])] : [];
  return exp.stage ? stageLines : [...stageLines, ...storyResultLinesBase(exp, faction)]; // 스테이지 모험 = 설명 줄 없이 클리어·열림만 (C.702)
}

function storyResultLinesBase(exp: ExpeditionState, faction: FactionConfig): string[] {
  // 자유 원정 보스 (GDD 37장 4번): 이기면 골드(× 원정 골드 배율)·잔치 — 전리품 줄에도 들어 있다
  const fb = exp.freeBoss?.result;
  if (fb) {
    const BR = B.provisional.boss.reward;
    const gold = Math.round(BR.gold * difficultyGoldMultiplier(exp.difficulty, exp.streak));
    return [fb.won
      ? `자유 모험 보스 ${bossName(fb.bossId, faction.id)} 처치! 보스 도감 처치 +1` // 골드 +${gold}·먹이는 전리품이라 획득 보상 바둑판 칸 (C.633)
      : `자유 모험 보스 ${bossName(fb.bossId, faction.id)}에게 졌다 (마지막 바퀴 전리품을 잃었다)`];
  }
  const r = exp.storySettled;
  if (!r) return [];
  const ep = getEpisode(faction.id, r.chapterId, r.episodeId);
  const out = [`${chapterLabel(faction.id, r.chapterId)} · ${ep.title} — ${r.cleared ? '클리어!' : '실패. 다시 도전할 수 있다'}`];
  // 화 보상 골드·먹이·영옥은 획득 보상 바둑판 칸 (GDD 6-12 v6.350, C.633 — expeditionRewardSpecs). 글 줄 = 첫 클리어·첫 처치·장 완료·칭호만
  if (r.cleared && r.firstClear) out.push('첫 클리어!');
  if (r.bossFirstKill) out.push(`보스 ${bossName(r.bossFirstKill, faction.id)} 첫 처치! 칭호`);
  if (r.chapterCleared) out.push(`${chapterLabel(faction.id, r.chapterId)} 완료! 칭호`);
  return out;
}

/** 결과 화면 머리의 무대 이름 (GDD 43장 3번, C.96): 스토리 = "n장 m화 · 화 이름", 자유 원정 = 그 사냥터 이름. 이름은 종족 설정·데이터에서 읽는다 */
export function stageTitle(exp: Pick<ExpeditionState, 'story' | 'factionId' | 'groundId'> & Partial<Pick<ExpeditionState, 'stage'>>, faction: Pick<FactionConfig, 'huntingGroundName' | 'huntingGrounds'>): string {
  // 스테이지 모험 = 챕터 이름 (C.712 — 4~8챕터는 사냥터를 빌려 써서 사냥터 이름이 아니라 챕터 이름)
  const chap = exp.stage ? chapterOfStage(exp.stage.id) : null;
  if (chap) return `${exp.stage!.diff === 'hard' ? '어려움 · ' : ''}${chap.name}`;
  const st = exp.story;
  const ch = st ? STORY_CHAPTERS.find((c) => c.id === st.chapterId) : undefined;
  if (st && ch) {
    const eps = chapterContent(exp.factionId, st.chapterId)?.episodes ?? [];
    const i = eps.findIndex((e) => e.id === st.episodeId);
    if (i >= 0) return `${ch.number}장 ${i + 1}화 · ${eps[i]!.title}`;
  }
  return groundName(faction, exp.groundId, Math.max(0, GROUNDS.findIndex((g) => g.id === exp.groundId)));
}

/** 모험 결산의 우라하라 한 줄 (GDD 5-5 v6.239, C.558): 이번 모험에서 마주쳤거나 지금 와 있으면 부른 쪽이 넘긴다 (줄 = wandererResultLine) */
export interface ResultWanderer {
  name: string;
  /** 지금 남은 시간 (실제 시각 기준, 0 = 떠남) */
  remainingMs: () => number;
}

export function resultView(root: HTMLElement, faction: FactionConfig, exp: ExpeditionState, onHome: () => void, growth?: GrowthInput, wanderer?: ResultWanderer, rewards?: RewardItem[]): void {
  const s = summarize(exp);
  const win = endTone(exp.endReason!) === 'win';
  const wins = exp.battles.filter((b) => b.won).length;
  const names = (ids: string[], f: (id: string) => string) => ids.map(f).join(' · ');
  const countRow = (label: string, ic: string, ids: string[], f: (id: string) => string, unit: string, mod: 'good' | 'bad'): IconInfoRow => {
    const v = val(`${ids.length}${unit}`);
    if (ids.length > 0) v.append(el('br'), el('small', '', names(ids, f)));
    return { label, icon: ic, value: v, mod: ids.length > 0 ? mod : undefined };
  };

  // 영구 타일·임시 타일 (GDD 121장 4): 원정 끝 굴림 결과(꽝이면 '이번엔 없음'), 바퀴 중 받은 임시 타일은 원정과 함께 사라짐
  function permTileRows(): IconInfoRow[] {
    const out: IconInfoRow[] = [];
    // 받은 영구 타일은 획득 보상 바둑판 칸 (GDD 6-12 v6.350) — 꽝만 한 줄
    if (exp.permTile === null) out.push({ label: '영구 타일', icon: 'i-deck', value: val('이번엔 없음') });
    const temp = exp.tempLog?.length ?? 0;
    if (temp > 0) out.push({ label: '임시 타일', icon: 'i-deck', value: val(`${temp}장`, '이번 모험만') });
    return out;
  }

  // 잃은 것 한 줄 (GDD 6-12 v6.350 — 얻은 것은 바둑판, 잃은 것만 글): 패배로 잃은 골드·먹이·타일
  function lostRow(): IconInfoRow | null {
    const lostFood = exp.foodSettled?.lost ?? s.lostFood;
    const parts: string[] = [];
    if (s.lostGold > 0) parts.push(`${TRADE_CURRENCY_NAME} ${s.lostGold}`);
    if (lostFood.length > 0) parts.push(countFoods(lostFood).map(([id, n]) => `${faction.foodNames[id as FoodId]} ${n}`).join(', '));
    if (s.lost.length > 0) parts.push(names(s.lost, (id) => tileName(id, faction.id)));
    if (parts.length === 0) return null;
    const v = val('잃음');
    v.append(el('br'), el('small', '', parts.join(' · ')));
    return { label: '잃은 것', icon: 'i-broken', value: v, mod: 'bad' };
  }

  // 리디자인 v2 (GDD 183장 S13): 승리/패배 톤은 맨 위 4px 띠 + 제목 색만. 머리 = 제목 · 무대 이름 · 끝난 이유
  const head = el('header', `bha-head bha-result bha-result--${win ? 'win' : 'lose'}`);
  const mark = el('span', 'bha-result__mark');
  mark.append(icon(win ? 'i-return' : 'i-broken'));
  // 끝난 이유(한두 줄)는 왼쪽 판 결과 표시 아래 — 머리는 제목 + 무대 이름 한 줄
  // 끝난 이유 글: 스테이지 모험은 없음 (C.702 — 사용자 2026-12-08 "얻은 것은 모두 지킨다. 이딴거 빼라고") — 제목(클리어·귀환·쓰러짐)과 바퀴로 충분
  const reasonP = el('p', 'bha-result__reason', exp.stage ? '' : endReasonText(exp.endReason!, faction, growth?.died === true));
  reasonP.hidden = !!exp.stage;
  head.append(mark, el('h1', 'bha-result__title', exp.stage && exp.endReason === 'map-clear' ? '클리어' : win ? '귀환' : faction.defeatStateName), el('span', 'bha-label', stageTitle(exp, faction)));

  const home = expeditionEndVitals(exp);
  // 요약 두 칸 (GDD 222장 4): 오른쪽 '모험 요약' = 얻고 잃은 것(블록·골드·먹이·타일)이 위 — '▼ 더 있음' 아래로 숨지 않게.
  // 둥지로 가져가는 상태 값(리스크·안정·배부름·컨디션)은 왼쪽 판 빈 자리 '둥지 상태' 칸으로
  // 얻은 물건(골드·먹이·타일·장비·펫·수련권 …)은 맨 위 획득 보상 바둑판 (GDD 6-12 v6.350 — 옛 골드·먹이·지킨 타일 글 줄 대체). 아래 줄 = 블록·잃은 것·임시 타일
  const lost = lostRow();
  const rows: IconInfoRow[] = [
    countRow('얻은 블록', 'i-slot', s.keptTraits, (id) => traitNameWithElement(id, faction.id), '개', 'good'), // 속성까지 '흙 탄 · 물 조' (GDD 176장 17)
    countRow('잃은 블록', 'i-slot', s.lostTraits, (id) => traitNameWithElement(id, faction.id), '개', 'bad'),
    ...(lost ? [lost] : []),
    ...permTileRows(),
  ];
  const sideRows: IconInfoRow[] = [
    {
      label: `${faction.riskGaugeName} 최고/끝`, icon: 'i-risk', mod: exp.breakthrough ? 'em' : undefined,
      value: val(`${Math.round(exp.riskPeak)}/${Math.round(exp.risk)}`, exp.breakthrough ? faction.frenzyName : undefined),
    },
    // 영압 안정도 줄은 C.391 (GDD 239장 4) 에서 삭제
    // 둥지로 가져가는 값 = 패배·폭주 감소를 뺀 뒤 (둥지 상태와 같은 값, C.68)
    { label: `남은 ${faction.fullnessName}`, icon: 'i-hunger', value: val(`${Math.round(fullnessOf(home.hunger))}`) },
    { label: '남은 컨디션', icon: 'i-cond', value: val(`${Math.round(home.condition)}`, Math.round(home.condition) < Math.round(exp.condition) ? `(끝 ${Math.round(exp.condition)})` : undefined) },
  ];
  // 왼쪽 판 둥지 상태 = 2×2 (아이콘 + 값, 이름은 화면 읽기·툴팁 — 상태창 줄과 같은 아이콘)
  const side = el('dl', 'bha-result__info bha-result__side');
  for (const r of sideRows) {
    const row = el('div', r.mod ? `bha-info__row bha-info__row--${r.mod}` : 'bha-info__row');
    row.title = r.label;
    const dt = el('dt');
    if (r.icon) dt.append(icon(r.icon));
    dt.append(el('span', 'bha-sr-only', r.label));
    const dd = el('dd');
    dd.append(r.value);
    row.append(dt, dd);
    side.append(row);
  }
  // 모험 요약 = '이름: 값' 줄 두 열, 고정 높이 칸 안에서 스크롤. '▼ 더 있음'은 스크롤 칸 밖 제 띠(줄을 덮지 않음, 222장 4 · 168장 3)
  const info = iconInfo(rows);
  info.className = 'bha-result__info'; // 옛 dl 목록 이름(.bha-info)은 v2 에서 ⓘ 버튼 — 이 화면은 제 이름으로
  const scroller = el('div', 'bha-result__scroll');
  const more = el('div', 'bha-more bha-result__more', '▼ 더 있음'); // 공용 띠 (C.296)
  more.setAttribute('aria-hidden', 'true');
  if (rewards) {
    const got = el('div', 'bha-result__rewards');
    got.append(el('h3', 'bha-result__rewardsHead', '획득 보상'), rewardGrid(rewards, { empty: '이번엔 얻은 것 없음' }));
    scroller.append(got);
  }
  scroller.append(info);
  const syncMore = (): void => { more.hidden = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2; };
  scroller.addEventListener('scroll', syncMore, { passive: true });
  // 도달 바퀴·치른 전투는 칸 머리 한 줄 (222장 4 — 줄 하나를 얻고 잃은 것에)
  // 첫 모험(튜토리얼)은 1바퀴로 끝나는 각본이라 권장 바퀴를 적지 않는다 (C.511 점검C)
  // 스테이지 모험 = 이번 모험에서 돈 바퀴(미로 한 판 = 1바퀴 — 끝방 보스 확률, v6.463). 옛 '0바퀴 (권장 2)' 삭제 (C.702)
  const runLine = el('span', 'bha-result__runline bha-num', exp.stage
    ? `${exp.stage.id} · ${exp.stage.run ?? 1}바퀴 · 전투 ${exp.battles.length}회 (승 ${wins})`
    : `${s.laps}바퀴${exp.tutorial ? '' : ` (권장 ${BALANCE.expedition.defaultLaps})`} · 전투 ${exp.battles.length}회 (승 ${wins})`);
  const sum = panel({ title: '모험 요약', aside: runLine }, scroller, more);
  sum.classList.add('bha-result__sum');

  const seed = el('p', 'bha-faint bha-center bha-num bha-seedline');
  // 플레이어에겐 '기록을 남겼다'만, 시드·런 로그는 테스트 모드에서만 (GDD 176장 20·21 개발자 말 정리). 줄은 늘 있어 [둥지로] 자리가 같다
  if (devText()) seed.append(`시드 ${exp.seed} · `, icon('i-check', 'sm'), ' 기록이 런 로그에 저장됐다');
  else seed.append(icon('i-check', 'sm'), ' 모험 기록을 남겼다');

  const dock = el('footer', 'bha-dock bha-result__dock');
  const homeBtn = asBack(button({ label: toward(faction.nestName), icon: 'i-nest', variant: 'primary', onClick: onHome }));
  homeBtn.classList.add('bha-result__home');
  dock.append(seed, homeBtn);
  // 가로 LCD: 왼쪽 = 결과 제목·시드·[둥지로], 오른쪽 = 성장 요약 한두 줄 + 원정 요약 표 (왼쪽 열이 길어지면 스크롤이 생겨 오른쪽 맨 위에 둔다)
  const growthBox = growth ? el('div', 'bha-growth') : null;
  growthBox?.setAttribute('role', 'status');
  for (const line of growth ? growthLines(growth) : []) growthBox!.append(el('p', 'bha-growth__line', line));
  // 스토리 화 결과 (GDD 25-7): 성장 요약 위에
  const storyLines = storyResultLines(exp, faction);
  const storyBox = storyLines.length > 0 ? el('div', 'bha-growth bha-result__story') : null;
  storyBox?.setAttribute('role', 'status');
  for (const line of storyLines) storyBox!.append(el('p', 'bha-growth__line', line));
  // 진화했으면 [둥지로] 아래 한 줄 (GDD 176장 6): 이름 없이, 오른쪽 맨 위(알림 띠 자리)와 안 겹치게. 버튼 위가 아니라 아래라 버튼 자리는 그대로
  const evolveNote = growth?.evolvedTo ? el('div', 'bha-growth bha-result__evolve') : null;
  evolveNote?.setAttribute('role', 'status');
  evolveNote?.append(el('p', 'bha-growth__line', EVOLVE_HINT));
  // 왼쪽 판 = 결과 표시 · 성장 요약 · 진화 안내(배지) / 오른쪽 판 = 스토리 결과 + 모험 요약 / 아래 줄 = 기록 한 줄 · [둥지로] 오른쪽 고정 자리
  const band = el('span', 'bha-result__band');
  const left = el('section', 'bha-panel bha-result__left');
  const big = el('span', 'bha-result__big');
  big.append(icon(win ? 'i-return' : 'i-broken'));
  // 이번에 오른 노력치 칩 (GDD 217장 3): '힘 +3' · 상한에 막혔으면 '가득'
  const evRow = evChipRow(faction.id, evGains(exp.evStart, exp.evolution.ev, exp.evBlocked));
  left.append(big, reasonP, ...(growthBox ? [growthBox] : []), ...(evRow ? [evRow] : []), ...(evolveNote ? [evolveNote] : []), side);
  const right = el('section', 'bha-result__right');
  // 우라하라 한 줄 (C.558): 얼굴 + '우라하라가 시장에 왔다' + 남은 시간 — 모험 요약 위
  const wline = wanderer ? wandererResultLine(wanderer.name, wanderer.remainingMs) : null;
  right.append(...(storyBox ? [storyBox] : []), ...(wline ? [wline] : []), sum);
  const app = mountApp(root, { cls: `bha-v2 bha-resultv2 bha-resultv2--${win ? 'win' : 'lose'}` }, band, head, left, right, dock);
  requestAnimationFrame(syncMore);
  if (win) playCosmeticFx('win', app); // 승리 연출 꾸밈 (GDD 25-11)
}

/** 원정 도중 귀환 결과 카드 한 줄 (C.170, GDD 100장 #32): "전투 3 · 포식 1 · 골드 +40 · 먹이 2 · 타일 1장". 행동 이름은 종족 설정(absorbActionName) */
export function abortSummaryLine(exp: ExpeditionState, faction: Pick<FactionConfig, 'absorbActionName' | 'foodGroupName'>): string {
  // 얻은 물건(골드·먹이·타일 …)은 카드 안 획득 보상 바둑판 (GDD 6-12 v6.350, C.633) — 글 줄은 전투·흡수 수만
  return [
    `전투 ${exp.battles.length}`,
    `${faction.absorbActionName} ${exp.absorbRecords.filter((a) => a.absorbed).length}`,
  ].join(' · ');
}
