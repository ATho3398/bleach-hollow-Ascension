// 칭호 도감 화면 (GDD 11-3, 14-7): 왼쪽 종류 탭 + 칭호 목록, 오른쪽 고른 칭호의 상세. 이름은 처음부터 전부 보인다.
// 히든 = 조건 '???'(해금 뒤에도 안 적음), 효과는 해금 뒤에. 나머지 = 조건(데이터 판정에서 만든 글, titleText.ts)·효과 공개
import { TITLES, titleName, titlesForFaction } from '../data/titles';
import type { TitleDef, TitleKind } from '../data/schema';
import type { FactionConfig } from '../engine/faction';
import { checkTitles, type SaveData } from '../game';
import type { TitleTrigger } from '../engine/titles';
import { titleConditionText } from '../titleText';
import { ownBlockOf } from '../home';
import { wearTitle, wornTitle } from '../titleWear';
import { button, h, icon, seg } from './bha/dom';
import { uniqueFxDetailLines } from './uniqueText';
import { lcdHead, lcdPage, masterDetail, selectLast, type ListRow } from './bha/lcdpage';
import { showToast } from './bha/nest';
import { getOverlayHost } from './bha/overlayHost';
import { titleRowKind } from './bha/nestLogic';
import { logoMark } from './bha/logo';

export const TITLE_TABS: { kind: TitleKind; label: string }[] = [
  // GDD 241-C 11 (C.406): '등급·히든 등급·특별 태그' → 일반·에픽·히든 (에픽 = 옛 특별 태그)
  { kind: 'rank', label: '일반' },
  { kind: 'tag', label: '에픽' },
  { kind: 'hidden-rank', label: '히든' },
  { kind: 'story', label: '스토리 모험' },
  { kind: 'tower', label: '탑' },
];

/** 히든 칭호의 조건 자리 (GDD 11-3) */
export const TITLE_CONDITION_SECRET = '???';

export function formatUnlockTime(ms: number): string {
  const d = new Date(ms + 9 * 3600_000); // KST 표기
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

/** 칸 하나의 표시 내용. 이름은 히든도 처음부터 보인다 (locked = 미해금 히든) */
export function titleCellView(def: TitleDef, factionId: string, unlockedAt: number | null): { locked: boolean; text: string; sub: string | null } {
  if (unlockedAt !== null) return { locked: false, text: titleName(def, factionId), sub: `해금 ${formatUnlockTime(unlockedAt)}` };
  return { locked: def.hidden, text: titleName(def, factionId), sub: '미해금' };
}

interface WearCtl { save: SaveData; faction: FactionConfig; changed: () => void }

function titleRow(def: TitleDef, factionId: string, unlockedAt: number | null, ctl: WearCtl): ListRow {
  const worn = wornTitle(ctl.save)?.id === def.id;
  const v = titleCellView(def, factionId, unlockedAt);
  const rk = titleRowKind(def, unlockedAt);
  const ic = icon(rk === 'unlocked' ? 'i-title' : rk === 'locked' ? 'i-lock' : 'i-unknown');
  const name = v.text;
  const state = worn ? '장착 중' : rk === 'unlocked' ? '해금' : '미해금';
  return {
    label: name,
    cls: `bha-mdrow--${rk}`,
    content: [ic, h('span', 'bha-mdrow__name', name), h('small', 'bha-mdrow__state', state)],
    detail: () => {
      const head = h('div', 'bha-mddetail__head');
      head.append(h('h2', 'bha-mddetail__title', name), h('span', rk === 'unlocked' ? 'bha-chip bha-chip--good' : 'bha-chip', state));
      const line = (text: string): HTMLElement => h('p', 'bha-mddetail__body', text);
      if (rk === 'hidden') return [head, line(`조건 · ${TITLE_CONDITION_SECRET}`)];
      const text = titleConditionText(def, ctl.faction);
      const cond = text ? [line(`조건 · ${text}`)] : [];
      // 단 효과 · 달기/해제 (GDD 11-3)
      const fx = line(def.effects?.length ? `장착 효과: ${uniqueFxDetailLines(def.effects, ctl.faction, ownBlockOf(ctl.save)).join(' · ')}` : '효과 없음');
      fx.dataset.titleFx = '';
      if (rk !== 'unlocked') return [head, ...cond, fx];
      const body = line(v.sub ?? '');
      const locked = ctl.save.activeExpedition != null;
      const btn = button({ label: worn ? '해제' : '장착', variant: worn ? 'ghost' : 'primary', disabled: locked, onClick: () => { if (wearTitle(ctl.save, worn ? null : def.id)) ctl.changed(); } });
      btn.dataset.wearTitle = def.id;
      return [head, ...cond, body, fx, btn, ...(locked ? [h('p', 'bha-small bha-dim', '모험 중에는 바꿀 수 없습니다')] : [])];
    },
  };
}

export function titleDexView(root: HTMLElement, faction: FactionConfig, save: SaveData, kind: TitleKind = 'rank', title: string | Node = '칭호 도감', persist?: () => void): void {
  const at = new Map(save.titles.map((t) => [t.titleId, t.at]));
  // 종족 전용 칭호(특별 태그 등, GDD 49-8)는 그 종족 트랙에서만 보인다
  const defsAll = titlesForFaction(faction.id);
  const rowsOf = (k: TitleKind) => defsAll.filter((d) => d.kind === k).map((d) => titleRow(d, faction.id, at.get(d.id) ?? null, { save, faction, changed: () => { persist?.(); md.setRows(rowsOf(cur), defsAll.filter((x) => x.kind === cur).indexOf(d)); } }));
  let cur = kind;
  const md = masterDetail(rowsOf(kind), 0, '칭호');
  const tabs = seg(
    TITLE_TABS.map((t) => {
      const defs = defsAll.filter((d) => d.kind === t.kind);
      return { id: t.kind, label: t.label, count: `${defs.filter((d) => at.has(d.id)).length}/${defs.length}` };
    }),
    kind,
    (id) => { cur = id as TitleKind; md.setRows(rowsOf(cur)); },
    { stack: true },
  );
  tabs.setAttribute('aria-label', '칭호 종류');
  const sub = h('span');
  sub.append('해금 ', h('b', '', String(defsAll.filter((d) => at.has(d.id)).length)), ` / ${defsAll.length}`);
  // 종류 탭 5개는 목록 칸 맨 위(붙박이) — 머리 줄은 제목 + 오른쪽 위 재화 칸으로 폭이 모자라 탭이 제목을 덮었다 (C.770 UI 전수조사)
  tabs.classList.add('bha-titles__tabs');
  tabs.dataset.stickyHead = ''; // 붙박이 — 위 스크롤 화살표는 이 줄 아래에
  lcdPage(root, { cls: 'bha-titles-page' }, lcdHead({ title, sub, logo: logoMark(faction, 'bha-logo--md') ?? undefined }), [selectLast(tabs), md.list], [md.detail]);
}

/** 아직 알리지 않은 해금을 토스트(.bha-toast)로 보여 주고 seen 처리한다. 2.5초 뒤 올라가며(is-out) animationend 에서 제거한다 */
export function showTitleToasts(save: SaveData, faction: FactionConfig, persist: () => void): void {
  const fresh = save.titles.filter((t) => !t.seen);
  if (fresh.length === 0) return;
  const base = getOverlayHost().querySelectorAll('.bha-toast').length; // 튜토리얼 달성 토스트가 떠 있으면 그 아래로 (C.52)
  fresh.forEach((u, i) => {
    const def = TITLES.find((d) => d.id === u.titleId);
    if (!def) return;
    const kind = def.kind === 'hidden-rank' || def.kind === 'tag' ? `${TITLE_TABS.find((t) => t.kind === def.kind)!.label} ` : ''; // 히든·에픽은 종류도 (GDD 11-3)
    showToast({ eyebrow: `${kind}칭호 해금`, title: titleName(def, faction.id), meta: '책장 > 칭호 도감에서 확인' }, base + i);
    u.seen = true;
  });
  persist();
}

/** 물건을 얻은 직후: 칭호를 평가하고 새로 열린 것을 바로 알린다 (GDD 11-3 — 완장을 처음 얻는 순간 등) */
export function checkTitlesNow(save: SaveData, faction: FactionConfig, persist: () => void, trigger: TitleTrigger): void {
  if (checkTitles(save, trigger).length > 0) showTitleToasts(save, faction, persist);
}
