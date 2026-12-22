// 환생 화면 (GDD 11-4): 확인 1(초기화·남김 목록 + 다음 생 미리보기) → 확인 2(최종, app 의 confirmDialog) → 연출(페이드만, 글자 없음) → 결과([둥지로], 첫 환생만 영옥 지급 창).
// 흡수한 블록은 고르기 없이 전부 이어진다 (v6.580, C.866). 연출·결과에 글자 없음 (v6.584, C.870 — 사용자 2026-12-14 "그 애니에 텍스트 자체를 띄우지마").
// 문구는 종족 설정(rebirth.name·tierNames·rankBattleName·riskGaugeName…)에서 읽는다 (종족 분기 없음). 수치는 BALANCE.provisional.rebirth.
import { evNum } from '../statDisplay';
import { rewardGrid } from './bha/rewardGrid';
import { rewardItemsOf } from './rewardItems';
import { BALANCE } from '../config/balance';
import { JADE_NAME, TRADE_CURRENCY_NAME } from '../data/economy';
import { statName } from '../data/elements';
import { STAT_IDS, type Stats } from '../data/schema';
import type { FactionConfig } from '../engine/faction';
import { formDisplayName, lastTierEvCapTotal } from '../engine/evolution';
import { nextCarry, rebirthEvCapGain, rebirthStars, startingCarry, statSum } from '../engine/rebirth';
import type { SaveData } from '../game';
import type { RebirthRecord } from '../engine/runLog';
import { button, h, icon, mountApp, notice, panel } from './bha/dom';
import type { Device } from './bha/device';
import { lcdHead, colMoreHint, lcdPage } from './bha/lcdpage';
import { toward } from './bha/nestLogic';
import { shownName } from './displayName';
import { asBack } from './bha/screenBack';
import { evText } from './bha/nest';
import { v2Icon } from './bha/iconMap';
import { heroEl } from './bha/battle';
import type { ArtUrls } from '../data/art/manifest';

/** 첫 환생 기념 영옥 줄 (C.866 사용자 2026-12-14 "첫 환생 기념 영옥 지급(최대 1회) 이렇게 적어서 보여주삼") */
export function firstJadeLine(): string {
  return `첫 환생 기념 ${JADE_NAME} 지급 (최대 1회)`;
}

/** 확인 창 '첫 환생 기념 영옥 지급 (최대 1회)' + 영옥 아이콘 ×수량. 첫 환생이 아니면 같은 크기 빈 자리(버튼 자리 고정) */
function firstJadeRow(n: number, show: boolean): HTMLElement {
  const p = h('p', 'bha-small bha-row bha-row--start');
  const amt = h('span', 'bha-row bha-row--start');
  amt.append(icon('v2-gem', 'sm'), h('span', '', `×${n}`));
  p.append(h('span', '', firstJadeLine()), amt);
  if (show) p.dataset.firstJade = String(n);
  else {
    p.style.visibility = 'hidden';
    p.setAttribute('aria-hidden', 'true');
  }
  return p;
}

/** 이름 옆 환생 표시 칩 (0회면 null) */
export function rebirthMark(count: number): HTMLElement | null {
  const stars = rebirthStars(count);
  if (!stars) return null;
  const chip = h('span', 'bha-chip bha-chip--rare', stars);
  chip.dataset.rebirths = String(count);
  chip.title = `환생 ${count}회`;
  chip.setAttribute('aria-label', `환생 ${count}회`);
  return chip;
}

/** 계승 노력치 한 줄 (0 인 능력치는 뺀다). 모두 0 이면 '없음' */
export function carryLine(factionId: string, carry: Stats): string {
  const parts = STAT_IDS.filter((s) => carry[s] > 0).map((s) => `${statName(s, factionId)} +${evNum(carry[s])}`);
  return parts.length ? parts.join(' · ') : '없음';
}

/** 초기화되는 것 / 남는 것 (GDD 22-7) */
export function rebirthLists(faction: FactionConfig): { resets: string[]; keeps: string[] } {
  const rate = Math.round(BALANCE.provisional.rebirth.evCarryRate * 100);
  return {
    resets: [
      `단계·진화체 → 1단계 ${faction.tierNames[0]}`,
      `${faction.ascension.name} (다시 도전)`,
      '탐색한 방',
      `${faction.rankBattleName} 번호·전적`,
      `노력치 (${rate}%는 다음 생에 쌓입니다)`,
      `${faction.riskGaugeName} 0 · 배부름·컨디션 처음 값`,
      '사냥터는 단계에 맞춰 다시 1곳부터',
    ],
    keeps: [
      '흡수한 블록·속성 강화 전부',
      '진화체 도감·칭호',
      '진화 때 받은 특성 (특성 칸 +1, 최대 4)',
      '등급 이력',
      '수련 완료·수련치·수련권',
      `${faction.foodGroupName}·${TRADE_CURRENCY_NAME}·${JADE_NAME}·붕옥 재료·가진 타일`,
      '입은 스킨',
    ],
  };
}

function listPanel(title: string, items: string[], aria: string): HTMLElement {
  const p = panel({ title });
  p.setAttribute('aria-label', aria);
  const ul = h('ul', 'bha-stack bha-stack--tight');
  for (const t of items) ul.append(h('li', 'bha-small', t));
  p.append(ul);
  return p;
}

/**
 * 확인 1: 왼쪽 = 초기화 / 남는 것, 오른쪽 = 다음 생 미리보기(계승 노력치 · 노력치 상한 → · 능력치별 상한 +n · 첫 환생 영옥) + [다음 — 최종 확인].
 * 블록 고르기 없음 — 흡수한 블록은 전부 이어진다 (GDD 11-4 v6.580, C.866).
 */
export function rebirthConfirmView(dev: Device, faction: FactionConfig, save: SaveData, hd: { onNext: () => void }): void {
  const evo = save.evolution;
  const sub = h('span');
  sub.append(`지금 ${shownName(formDisplayName(evo, faction.id))} `);
  const mark = rebirthMark(save.rebirth.count);
  if (mark) sub.append(mark, ' ');
  sub.append(`· 환생 ${save.rebirth.count}회 → ${save.rebirth.count + 1}회`);
  const head = lcdHead({ title: `${faction.rebirth.name} — 확인 1/2`, sub });
  const lists = rebirthLists(faction);

  const carry = startingCarry(nextCarry(save.rebirth, evo));
  const info = panel({ title: '다음 생' });
  info.setAttribute('aria-label', '다음 생');
  const RB = BALANCE.provisional.rebirth;
  const stars = h('p', 'bha-small');
  stars.append('이름 옆 표시 ', rebirthMark(save.rebirth.count + 1)!);
  // 환생 노력치 상한 (GDD 8-1·11-4 v6.584, C.870): 이번 생 노력치 비례 — 총 상한 한 줄 + 능력치별 '상한 +n'
  const gain = rebirthEvCapGain(save.rebirth, evo);
  const before = statSum(save.rebirth.evCapBonus);
  const capLine = h('p', 'bha-small', rebirthCapText(save.rebirth.count, before, statSum(gain)));
  capLine.dataset.evCapNext = String(lastTierEvCapTotal(before + statSum(gain)));
  info.append(h('p', 'bha-small', statSum(carry) > 0 ? '시작 노력치(계승)' : '시작 노력치(계승): 없음'));
  if (statSum(carry) > 0) info.append(statGainGrid(faction.id, carry, '', '능력치별 시작 노력치'));
  info.append(capLine);
  if (save.rebirth.count < RB.evCapRebirthMax) info.append(statGainGrid(faction.id, gain, '상한 ', '능력치별 상한'));
  info.append(stars, firstJadeRow(RB.firstJade, save.rebirth.count === 0)); // 첫 환생만 보임 (두 번째부터 같은 크기 빈 자리)

  const blocked = save.activeExpedition != null;
  const next = button({ label: '다음 — 최종 확인', icon: 'i-chevron-right', variant: 'danger', block: true, disabled: blocked, onClick: () => hd.onNext() });
  next.dataset.sc = 'rebirth-next';
  const right: HTMLElement[] = [info];
  if (blocked) right.push(notice('danger', '진행 중인 모험이 있습니다. 모험을 끝내고 돌아와야 환생할 수 있습니다.', { icon: 'i-broken' }));
  right.push(next);
  const page = lcdPage(dev.view, { cls: 'bha-rebirth-page' }, head, [listPanel('초기화되는 것', lists.resets, '초기화되는 것'), listPanel('남는 것', lists.keeps, '남는 것')], right);
  requestAnimationFrame(() => { if (page.left.isConnected) colMoreHint(page.left); }); // C.873 ui:audit: 왼쪽 열이 넘치면 바닥 스크롤 화살표 — '남는다' 마지막 줄이 반쯤 잘린 채 끝나 보였다
}

/** 능력치별 '체력 +n' 칸 (칸째 감김 — 한 줄로 이으면 오른쪽이 잘렸다). 0 인 능력치는 뺀다 */
export function statGainGrid(factionId: string, gain: Stats, mid: string, aria: string): HTMLElement {
  const row = h('p', 'bha-small bha-row bha-row--start bha-row--wrap bha-gaingrid');
  row.setAttribute('aria-label', aria);
  for (const k of STAT_IDS) {
    if (!(gain[k] > 0)) continue;
    const c = h('span', '', `${statName(k, factionId)} ${mid}+${evNum(gain[k])}`);
    c.dataset.gain = k;
    row.append(c);
  }
  return row;
}

/** 환생 확인 창 노력치 상한 한 줄 (C.870): 지금 4단계 총 상한 → 이번 환생 뒤. 5회 뒤(더 안 오름)면 '노력치 상한 최대' */
export function rebirthCapText(count: number, bonusNow: number, gain: number): string {
  const now = lastTierEvCapTotal(bonusNow);
  if (count >= BALANCE.provisional.rebirth.evCapRebirthMax) return `노력치 상한 최대 (${now})`;
  return `노력치 상한 ${now} → ${lastTierEvCapTotal(bonusNow + gain)}`;
}

/** 최종 확인(확인 2) 문구 */
export function rebirthFinalText(faction: FactionConfig): { title: string; body: string } {
  return { title: `${faction.rebirth.name} 최종 확인`, body: '되돌릴 수 없습니다. 흡수한 블록은 전부 이어집니다. (직전 상태는 자동 백업됩니다)' };
}

/** 연출 길이(ms): 빛 속에서 1단계 모습이 드러나는 애니(진화 연출과 같은 reveal)가 끝나면 결과 */
export const REBIRTH_SCENE_MS = 3000;

/**
 * 환생 연출 (GDD 11-4 v6.585, C.871 — 사용자 2026-12-14 "그 애니에 텍스트 자체를 띄우지마. 좆구리니까."): 흰 페이드 + 진화 연출과 같은 '변화' 빛 아이콘 속에서
 * 새 1단계 모습(art)이 드러난다 — 글자·버튼 없음(선택 커서가 남지 않게). 화면을 누르면 바로 결과. 그림이 없으면 빛 아이콘만.
 * 결과 = [둥지로] 하나 + 첫 환생이면 '첫 환생 기념 영옥 지급 (최대 1회)' 지급 창(영옥 아이콘·수량).
 */
export function rebirthView(root: HTMLElement, faction: FactionConfig, record: RebirthRecord, reward: { jade: number }, onDone: () => void, art?: ArtUrls): void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const scene = h('section');
  scene.dataset.rebirthScene = '';
  const crack = h('div', 'bha-evolve__crack');
  crack.append(v2Icon('spark', 'xl'));
  if (art && (art.src || art.frames?.length || art.rig)) {
    crack.classList.add('has-fig');
    const fig = h('div', 'bha-evolve__fig bha-evolve__fig--reveal');
    fig.dataset.evolveFig = '';
    fig.append(heroEl(art).root);
    crack.append(fig);
  }
  scene.append(crack);
  const result = h('section', 'bha-evolve__result');
  result.hidden = true;
  result.dataset.rebirthCount = String(record.count);
  const show = () => {
    if (timer !== undefined) clearTimeout(timer);
    scene.hidden = true;
    result.hidden = false;
  };
  scene.addEventListener('click', show); // 건너뛰기 = 화면 누르기 (버튼·글자 없음)

  const main = h('div', 'bha-evolve__resmain');
  const home = asBack(button({ label: toward(faction.nestName), icon: 'i-nest', variant: 'primary', size: 'lg', block: true, onClick: () => {
    if (timer !== undefined) clearTimeout(timer);
    onDone();
  } }));
  main.append(home);
  result.append(main);
  if (reward.jade) {
    const side = h('div', 'bha-evolve__resside');
    const got = panel({ title: firstJadeLine() });
    got.dataset.firstJade = String(reward.jade);
    got.append(rewardGrid(rewardItemsOf(faction, null, [{ kind: 'jade', n: reward.jade }]))); // 받은 것 = 획득 보상 바둑판 (GDD 6-12 v6.350, C.633)
    side.append(got);
    result.append(side);
  }

  mountApp(root, { cls: 'bha-evolve bha-v2 bha-evolvev2 bha-rebirth' }, scene, result);
  timer = setTimeout(show, REBIRTH_SCENE_MS);
}
