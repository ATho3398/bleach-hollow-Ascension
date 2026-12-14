// 환생 화면 (GDD 11-4): 확인 1(초기화·남김 목록 + 다음 생 미리보기) → 확인 2(최종, app 의 confirmDialog) → 연출(짧은 페이드 + 문구) → 결과 '환생 완료'.
// 흡수한 블록은 고르기 없이 전부 이어진다 (v6.580, C.866). 문구는 src/data/rebirthCopy.json(종족 무관, provisional) + 종족 설정(rebirth.name·tierNames·slotName…). 수치는 BALANCE.provisional.rebirth.
import { rewardGrid } from './bha/rewardGrid';
import { rewardItemsOf } from './rewardItems';
import { BALANCE } from '../config/balance';
import { fixParticles } from '../engine/josa';
import { traitName } from '../data/traits';
import REBIRTH_COPY from '../data/rebirthCopy.json';
import { formName, tryGetForm } from '../data/evolution';
import { JADE_NAME, TRADE_CURRENCY_NAME } from '../data/economy';
import { statName } from '../data/elements';
import { STAT_IDS, type Stats } from '../data/schema';
import type { FactionConfig } from '../engine/faction';
import { formDisplayName, lastTierEvCapTotal, playerElementsOf } from '../engine/evolution';
import { nextCarry, rebirthStars, startingCarry } from '../engine/rebirth';
import type { SaveData } from '../game';
import type { RebirthRecord } from '../engine/runLog';
import { button, h, icon, mountApp, notice, panel } from './bha/dom';
import type { Device } from './bha/device';
import { lcdHead, lcdPage } from './bha/lcdpage';
import { toward } from './bha/nestLogic';
import { shownName } from './displayName';
import { asBack } from './bha/screenBack';
import { evText } from './bha/nest';

/** 환생 문구 (rebirthCopy.json, provisional): n번째 환생 줄 */
export function rebirthCountLine(n: number): string {
  return REBIRTH_COPY.countLine.replace('{n}', String(n));
}

/** 첫 환생 기념 영옥 줄 */
export function firstJadeLine(): string {
  return REBIRTH_COPY.firstJadeLine.replace('{jade}', JADE_NAME);
}

/** '첫 환생 기념 영옥 지급 (최대 1회)' + 영옥 아이콘 ×수량. 첫 환생이 아니면 같은 크기 빈 자리(버튼 자리 고정) */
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
  const parts = STAT_IDS.filter((s) => carry[s] > 0).map((s) => `${statName(s, factionId)} +${carry[s]}`);
  return parts.length ? parts.join(' · ') : '없음';
}

/** 초기화되는 것 / 남는 것 (GDD 22-7) */
export function rebirthLists(faction: FactionConfig): { resets: string[]; keeps: string[] } {
  const rate = Math.round(BALANCE.provisional.rebirth.evCarryRate * 100);
  return {
    resets: [
      `단계·진화체 → 1단계 ${faction.tierNames[0]}`,
      '진화 걸음',
      `${faction.rankBattleName} 번호·전적`,
      `노력치 (${rate}%는 다음 생에 쌓인다)`,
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
 * 확인 1: 왼쪽 = 초기화 / 남는 것, 오른쪽 = 문구(n회째 환생 · 한 줄) + 다음 생 미리보기 + [다음 — 최종 확인].
 * 블록 고르기 없음 — 흡수한 블록은 전부 이어진다 (GDD 11-4 v6.580, C.866).
 */
export function rebirthConfirmView(dev: Device, faction: FactionConfig, save: SaveData, hd: { onNext: () => void }): void {
  const evo = save.evolution;
  const n = save.rebirth.count + 1;
  const sub = h('span');
  sub.append(`지금 ${shownName(formDisplayName(evo, faction.id))} `);
  const mark = rebirthMark(save.rebirth.count);
  if (mark) sub.append(mark);
  const head = lcdHead({ title: REBIRTH_COPY.title, sub });
  const lists = rebirthLists(faction);

  const stars = h('p', 'bha-small');
  stars.append(REBIRTH_COPY.tagline, ' ', rebirthMark(n)!);

  const carry = startingCarry(nextCarry(save.rebirth, evo));
  const info = panel({ title: rebirthCountLine(n) });
  info.setAttribute('aria-label', '다음 생');
  const RB = BALANCE.provisional.rebirth;
  // 환생 노력치 상한 (GDD 8-1·11-4 v6.406, C.679): '노력치 상한 3880 → 4220' · 더 안 오르면 '노력치 상한 최대'
  const capLine = h('p', 'bha-small', rebirthCapText(save.rebirth.count));
  capLine.dataset.evCapNext = String(lastTierEvCapTotal(n));
  info.append(stars, (() => { const p = h('p', 'bha-small'); p.append('시작 노력치(계승): ', evText(carryLine(faction.id, carry))); return p; })(), capLine);
  info.append(firstJadeRow(RB.firstJade, save.rebirth.count === 0)); // 첫 환생만 보임 (두 번째부터 같은 크기 빈 자리)

  const blocked = save.activeExpedition != null;
  const next = button({ label: '다음 — 최종 확인', icon: 'i-chevron-right', variant: 'danger', block: true, disabled: blocked, onClick: () => hd.onNext() });
  next.dataset.sc = 'rebirth-next';
  const right: HTMLElement[] = [info];
  if (blocked) right.push(notice('danger', '진행 중인 모험이 있다. 모험을 끝내고 돌아와야 환생할 수 있다.', { icon: 'i-broken' }));
  right.push(next);
  lcdPage(dev.view, { cls: 'bha-rebirth-page' }, head, [listPanel('초기화된다', lists.resets, '초기화되는 것'), listPanel('남는다', lists.keeps, '남는 것')], right);
}

/** 환생 확인 창 노력치 상한 한 줄 (C.679): 지금 환생 횟수 n → n+1 의 4단계 노력치 총 상한. 더 안 오르면 '노력치 상한 최대' */
export function rebirthCapText(count: number): string {
  const now = lastTierEvCapTotal(count);
  const next = lastTierEvCapTotal(count + 1);
  return next > now ? `노력치 상한 ${now} → ${next}` : `노력치 상한 최대 (${now})`;
}

/** 최종 확인(확인 2) 문구 */
export function rebirthFinalText(faction: FactionConfig): { title: string; body: string } {
  return { title: `${faction.rebirth.name} 최종 확인`, body: '되돌릴 수 없다. 흡수한 블록은 전부 이어진다. (직전 상태는 자동 백업된다)' };
}

/**
 * 환생 연출: 화면이 하얗게 바랬다가 돌아오며(페이드) 문구 3줄(환생 · n회째 환생 · 한 줄) → 결과('환생 완료' + ★, 계승 노력치·블록·보상) + [둥지로].
 * 3.4초 뒤 결과, [건너뛰기]로 바로.
 */
export function rebirthView(root: HTMLElement, faction: FactionConfig, record: RebirthRecord, reward: { jade: number }, onDone: () => void): void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const linesSection = h('section');
  const lines = h('div', 'bha-evolve__lines');
  lines.setAttribute('aria-live', 'polite');
  [REBIRTH_COPY.title, rebirthCountLine(record.count), REBIRTH_COPY.tagline].forEach((t, i) => {
    const line = h('p', 'bha-evolve__line', t);
    line.style.setProperty('--k', String(i));
    lines.append(line);
  });
  const result = h('section', 'bha-evolve__result');
  result.hidden = true;
  const show = () => {
    if (timer !== undefined) clearTimeout(timer);
    linesSection.hidden = true;
    result.hidden = false;
  };
  linesSection.append(h('span'), lines, asBack(button({ label: '건너뛰기', variant: 'ghost', onClick: show })));

  const main = h('div', 'bha-evolve__resmain');
  const title = h('h1', 'bha-evolve__title', REBIRTH_COPY.doneTitle);
  title.append(' ', rebirthMark(record.count)!);
  const home = asBack(button({ label: toward(faction.nestName), icon: 'i-nest', variant: 'primary', size: 'lg', block: true, onClick: () => {
    if (timer !== undefined) clearTimeout(timer);
    onDone();
  } }));
  main.append(h('span', 'bha-evolve__eyebrow', rebirthCountLine(record.count)), title, home);
  const side = h('div', 'bha-evolve__resside');
  const got = panel({ title: '가지고 온 것' });
  const dl = h('dl', 'bha-infotable');
  const row = (label: string, value: string | HTMLElement) => {
    const r = h('div', 'bha-info__row bha-info__row--stack');
    const dd = h('dd');
    dd.append(value);
    r.append(h('dt', '', label), dd);
    dl.append(r);
  };
  const prev = record.prevFormId ? tryGetForm(record.prevFormId) : undefined;
  row('이전 생', shownName(prev ? formName(prev, faction.id, record.prevElements) : faction.tierNames[record.prevTierIndex]!));
  const kept = record.keptTraitIds ?? (record.keptTraitId ? [record.keptTraitId] : []); // 옛 기록 = 고른 1개
  row('블록', kept.length ? (record.keptTraitIds ? `흡수한 블록 ${kept.length}개 전부` : traitName(kept[0]!, faction.id)) : '없음');
  row('계승 노력치', evText(carryLine(faction.id, record.carry as Stats))); // 노력치 글자 (GDD 160장 6)
  if (!reward.jade) row('보상', '없음');
  got.append(dl);
  if (reward.jade) got.append(h('p', 'bha-small', firstJadeLine()));
  if (reward.jade) got.append(rewardGrid(rewardItemsOf(faction, null, [{ kind: 'jade', n: reward.jade }]))); // 받은 것 = 획득 보상 바둑판 (GDD 6-12 v6.350, C.633)
  side.append(got);
  result.append(main, side);

  mountApp(root, { cls: 'bha-evolve bha-rebirth' }, h('span', 'bha-evolve__burst'), linesSection, result);
  timer = setTimeout(show, 3400);
}
