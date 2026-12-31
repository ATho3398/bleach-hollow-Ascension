// 전설 장비 상세 창 (GDD 9-1 v6.425 ③안 — 사용자 2026-12-08 "전설은 c안으로 가되 … 그냥 공통효과1 - 수치 이걸, 공통효과는 맨위에 하고 줄바꿈해서 등급 - 수치 일케 쓰고 ㅈ같은 그래프 없애.
// 그리고 변환 세공 진화는 버튼형태로 3개 가로로 나열하고, 누르면 재료 뜨게. 버튼엔 변환 세공 진화 말고 다른 거 쓰지마. 그리고 이것들의 정보를 담은 i 버튼 만들어서, 누르면 도움말 창 뜨고 …
// 세공 버튼 누르면 세공 재료 뜨는데에다가도 i하나 넣어놓고, 그거 누르면 … 공통 효과 상세정보 띄워주고 … 그 상세정보창에서 스텟 별로 눌르면 그제서야, 몇부터 몇이 노멀인지, 레어인지 영웅인지 보여주라고"):
// 왼쪽 = 고유 효과 칸 + 공통 효과 3줄(이름·수치·+n, 수치 색 = 노멀~전설 — 누르면 고름) / 오른쪽 = '공통 효과 N' · '<효과 이름> <수치>'(등급은 색만) · [변환][세공][강화].
// 버튼 → 재료·골드 확인 칸 → [확인]. 머리 ⓘ = 도움말, 세공 확인 칸 ⓘ = 공통 효과 상세정보(효과마다 최소~최대, 누르면 등급별 구간). 아래 = [닫기][착용/해제]만(판매는 상점).
// 수치는 전부 엔진(legendOptLines·legendOptRange·legendOptGradeRanges) 그대로. 종족 무관 — 이름은 종족 설정 statName·elementName.
import { GEAR_GRADE_NAMES } from '../data/gear';
import { gearFxOf } from '../data/extraFx';
import type { Stats } from '../data/schema';
import { currentStats } from '../engine/evolution';
import { ownBlockOf } from '../home';
import { uniqueFxDetailLines } from './uniqueText';
import { getMaterial } from '../data/materials';
import type { FactionConfig } from '../engine/faction';
import {
  findGear, legendOptGrade, legendOptGradeRanges, legendOptLines, legendOptMaxUp, legendOptPool, legendOptRange, type GearItem, type GearStat,
} from '../engine/gear';
import { statBonusOf, type SaveData } from '../game';
import { mainShareNote } from '../blockShares';
import { gearLineLabel, gearName } from '../inventory';
import { costBlock, legendOptAction, optActionCost, type OptAction } from '../smith';
import { costCards, goldCard, materialCards } from './bha/costCards';
import { button, h } from './bha/dom';
import { iconArt, itemDialog } from './bha/itemUi';
import { showToast } from './bha/nest';
import { equipTitle, gearArt, gearVersus, wearActions } from './equipView';

const ACT_NAMES: Record<OptAction, string> = { convert: '변환', refine: '세공', optUp: '강화' };
type Lines = Partial<Record<GearStat, number>>;

/** 효과 이름 (줄 이름표에서 수치를 뺀 것): 체력 · 회피 · 받는 피해 · 불 피해 · 올스탯 … */
export function optLabel(kind: GearItem['kind'], key: string, factionId: string): string {
  if (key === 'allStat') return '올스탯';
  const k = Object.keys(legendOptRange(kind, key).max)[0] as GearStat | undefined;
  return k ? gearLineLabel(k, 1, factionId).replace(/ [+−].*$/, '') : key;
}
/** 수치만 ('+212' · '+2.6%' · '−2.3%') — 올스탯은 능력치 하나 값 */
function valueText(lines: Lines, factionId: string, base?: Stats): string {
  const k = Object.keys(lines)[0] as GearStat | undefined;
  if (!k) return '';
  return gearLineLabel(k, lines[k]!, factionId, base).replace(/^.*? (?=[+−])/, '');
}
const gradeCls = (g: string): string => `bha-lgv bha-lgv--${g}`;

/** 전설 장비 상세 창. line = 고른 공통 효과 줄(0~2) */
export function openLegendGear(faction: FactionConfig, save: SaveData, uid: string, changed: () => void, line: number, instant = false): void {
  const it = findGear(save.shared.gear, uid);
  if (!it?.opts || !it.legend) return;
  const opts = it.opts;
  const sel = Math.max(0, Math.min(opts.length - 1, line));
  const locked = save.activeExpedition != null ? '모험 중에는 바꿀 수 없습니다' : null;
  let close: () => void = () => {};
  const reopen = (i: number) => { close(); changed(); openLegendGear(faction, save, uid, changed, i, true); }; // 같은 창 새 값 — 애니메이션 없이 (C.823 깜빡임 0)

  // ── 위: 고유 효과 칸(전체 폭) / 아래 왼쪽: 공통 효과 3줄 (C.853 — 창 왼쪽은 큰 그림, 이 틀은 오른쪽 칸 안) ──
  const uniq = h('div', 'bha-lguniq');
  uniq.dataset.legendUnique = '';
  uniq.hidden = gearFxOf(it).fx.length === 0; // 패치 툴로 다 뺀 경우 (C.1003)
  uniq.append(h('b', 'bha-lguniq__label', '고유 효과'), ...uniqueFxDetailLines(gearFxOf(it).fx, faction, ownBlockOf(save)).map((t) => h('span', 'bha-lguniq__line', t)));
  const left = h('div', 'bha-lgleft');
  left.append(h('b', 'bha-lghead', '공통 효과'));
  opts.forEach((o, i) => {
    const g = legendOptGrade(o.q);
    const b = h('button', `bha-lgline${i === sel ? ' is-on' : ''}`) as HTMLButtonElement;
    b.type = 'button';
    b.dataset.legendLine = String(i);
    b.classList.add(`is-g-${g}`);
    b.append(h('b', `bha-lgline__name ${gradeCls(g)}`, optLabel(it.kind, o.key, faction.id)), h('b', `bha-lgline__val ${gradeCls(g)}`, valueText(legendOptLines(it.kind, o), faction.id)), h('small', 'bha-lgline__up', `+${o.up}`));
    b.onclick = () => reopen(i);
    left.append(b);
  });

  // ── 오른쪽: 고른 줄 ──
  const o = opts[sel]!;
  const g = legendOptGrade(o.q);
  const right = h('div', 'bha-lgright');
  right.append(h('b', 'bha-lgright__title', `공통 효과 ${sel + 1}`), h('b', `bha-lgright__val ${gradeCls(g)}`, `${optLabel(it.kind, o.key, faction.id)} ${valueText(legendOptLines(it.kind, o), faction.id, currentStats(save.evolution, save.factionId, statBonusOf(save).total))}`)); // 등급명 없이 효과 이름 + 수치 — 등급은 색으로만 (사용자 2026-12-14 "영웅+17 이딴식 … 그냥 효과만 쓰면 되잖아")
  const note = 'block' in legendOptLines(it.kind, o) ? mainShareNote(save) : null;
  if (note) right.append(h('p', 'bha-hgcap', note));
  const acts = h('div', 'bha-lgacts');
  for (const act of ['convert', 'refine', 'optUp'] as OptAction[]) {
    const b = button({ label: ACT_NAMES[act], variant: act === 'optUp' ? 'primary' : undefined, onClick: () => {
      if (locked) return void showToast({ eyebrow: '전설 장비', title: locked }, 0, 2200);
      openConfirm(faction, save, uid, sel, act, () => reopen(sel));
    } });
    b.dataset.optAct = act;
    acts.append(b);
  }
  right.append(acts);

  const box = h('div', 'bha-lgframe');
  box.append(uniq, left, right);
  const help = button({ label: '도움말', icon: 'i-info', iconOnly: true, variant: 'ghost', size: 'small', onClick: () => openLegendHelp() });
  help.dataset.legendHelp = '';
  close = itemDialog({
    heading: equipTitle(faction), id: `legend-${uid}`, name: gearName(it, faction), art: gearArt(it.kind, it.grade, it.legend), lock: locked, cls: 'bha-petmodal bha-legendmodal', hero: true, // 일반 장비처럼 왼쪽 큰 그림 · 오른쪽 이름·효과 (C.853)
    desc: '', content: [box], headExtra: help, instant,
    extra: gearVersus(faction, save, uid),
    actions: wearActions(faction, save, uid, () => close(), changed),
  });
}

/** [변환]/[세공]/[강화] 확인 칸: 그 줄 · 재료(가진/드는) · 골드 → [확인]. 세공 칸에는 ⓘ(공통 효과 상세정보) */
function openConfirm(faction: FactionConfig, save: SaveData, uid: string, line: number, act: OptAction, done: () => void): void {
  const it = findGear(save.shared.gear, uid)!;
  const o = it.opts![line]!;
  const c = optActionCost(save, uid, line, act);
  const g = legendOptGrade(o.q);
  const rows = h('div', 'bha-lgconfirm');
  const head = h('div', 'bha-lgconfirm__head');
  head.append(h('b', '', `공통 효과 ${line + 1} · ${optLabel(it.kind, o.key, faction.id)} `), h('b', gradeCls(g), `${valueText(legendOptLines(it.kind, o), faction.id)}`));
  if (act === 'refine') {
    const info = button({ label: '공통 효과 상세정보', icon: 'i-info', iconOnly: true, variant: 'ghost', size: 'small', onClick: () => openOptInfo(faction, it) });
    info.dataset.optInfo = '';
    head.append(info);
  }
  rows.append(head);
  if (act === 'optUp') {
    const max = legendOptMaxUp();
    rows.append(h('span', '', o.up >= max ? `강화 +${o.up} (최대)` : `강화 +${o.up} → +${o.up + 1} · ${valueText(legendOptLines(it.kind, o, o.up + 1), faction.id)}`));
  }
  if (c) rows.append(costCards([...materialCards(save.shared.items, c.mats), goldCard(save.shared.tradeCoins, c.gold)])); // 재료 = 블록 카드 (C.823)
  const block = !c ? `최대 강화 (+${legendOptMaxUp()})` : costBlock(save, c.mats, c.gold);
  let close: () => void = () => {};
  close = itemDialog({
    heading: ACT_NAMES[act], id: `legend-${act}`, name: gearName(it, faction), art: gearArt(it.kind, it.grade, it.legend), cls: 'bha-lgconfirmmodal',
    desc: '', content: [rows],
    actions: [{
      key: 'confirm', label: () => '확인', variant: 'primary', disabled: block !== null, note: block ?? undefined,
      onClick: () => {
        const r = legendOptAction(save, uid, line, act);
        close();
        if (!r.ok) return void showToast({ eyebrow: ACT_NAMES[act], title: '할 수 없습니다', meta: r.reason }, 0, 2400);
        done();
      },
    }],
  });
}

/** 머리 ⓘ 도움말: 고유 효과 · 공통 효과 · 변환·세공·강화 */
function openLegendHelp(): void {
  const lines: [string, string][] = [
    ['고유 효과', '이 장비만 가진 효과. 변환·세공·강화로 바뀌지 않습니다.'],
    ['공통 효과', '서로 다른 효과 3줄. 수치 색 = 노멀·레어·영웅·전설.'],
    ['변환', '그 줄을 다른 효과로 바꿉니다. 수치는 새로 뽑고, 그 줄 강화는 0이 됩니다. 쓴 재료는 돌아오지 않습니다.'],
    ['세공', '효과는 그대로 두고 기본 수치를 다시 뽑습니다.'],
    ['강화', `그 줄 수치를 단계마다 같은 비율로 곱해 올립니다(최대 +${legendOptMaxUp()}). 세공 수치가 높을수록 강화도 크게 오릅니다.`],
  ];
  const box = h('div', 'bha-lghelp');
  for (const [t, d] of lines) { const r = h('div', 'bha-lghelp__row'); r.append(h('b', '', t), h('span', '', d)); box.append(r); }
  itemDialog({ heading: '도움말', id: 'legend-help', name: '전설 장비', art: iconArt('i-info'), desc: '', content: [box], actions: [] });
}

/** 공통 효과 상세정보: '기본 수치 범위' + 효과마다 '이름 최소 ~ 최대' — 줄을 누르면 등급별 구간 펼침 */
function openOptInfo(faction: FactionConfig, it: GearItem): void {
  const box = h('div', 'bha-lginfo');
  box.append(h('b', 'bha-lginfo__top', '기본 수치 범위'));
  for (const key of legendOptPool(it.kind)) {
    const r = legendOptRange(it.kind, key);
    const row = h('button', 'bha-lginfo__row') as HTMLButtonElement;
    row.type = 'button';
    row.dataset.optRow = key;
    row.append(h('span', '', optLabel(it.kind, key, faction.id)), h('b', 'bha-num', `${valueText(r.min, faction.id)} ~ ${valueText(r.max, faction.id)}`));
    const more = h('div', 'bha-lginfo__grades');
    more.hidden = true;
    for (const gr of legendOptGradeRanges(it.kind, key)) {
      const x = h('div', 'bha-lginfo__grade');
      x.append(h('b', gradeCls(gr.grade), GEAR_GRADE_NAMES[gr.grade]), h('span', 'bha-num', `${valueText(gr.min, faction.id)} ~ ${valueText(gr.max, faction.id)}`));
      more.append(x);
    }
    row.onclick = () => { more.hidden = !more.hidden; row.classList.toggle('is-on', !more.hidden); };
    box.append(row, more);
  }
  itemDialog({ heading: '전설 장비', id: 'legend-opt-info', name: '공통 효과 상세정보', art: gearArt(it.kind, 'legendary', it.legend), desc: '', content: [box], actions: [], cls: 'bha-lginfomodal' });
}

