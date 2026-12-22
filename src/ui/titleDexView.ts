// 칭호 도감 화면 (GDD 8장, 14-7, T-3 가로 배치): 머리에 등급·히든 등급·특별 태그 탭, 왼쪽 칭호 목록, 오른쪽 고른 칭호의 상세. 해금한 칭호는 종족별 이름·해금 시각,
// 미해금 히든은 "?" 칸(조건 비공개), 일반 등급은 이름 목록. 조건은 전부 임시라 작게 표시한다.
import { TITLES, titleConditionText, titleName, titlesForFaction } from '../data/titles';
import type { TitleDef, TitleKind } from '../data/schema';
import type { FactionConfig } from '../engine/faction';
import type { SaveData } from '../game';
import { ownBlockOf } from '../home';
import { wearTitle, wornTitle } from '../titleWear';
import { button, h, icon, seg } from './bha/dom';
import { uniqueFxLines } from './uniqueText';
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

/** 일반 화면의 조건 문구 (GDD 100장 #75: 조건 자체는 11-7 [미정] 그대로 — 개발 메모 줄은 168장 4 에서 삭제) */
export const TITLE_CONDITION_SOON = '조건 공개 예정';

export function formatUnlockTime(ms: number): string {
  const d = new Date(ms + 9 * 3600_000); // KST 표기
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

/** 칸 하나의 표시 내용. 미해금 히든은 이름도 조건도 노출하지 않는다 */
export function titleCellView(def: TitleDef, factionId: string, unlockedAt: number | null): { locked: boolean; text: string; sub: string | null } {
  if (unlockedAt !== null) return { locked: false, text: titleName(def, factionId), sub: `해금 ${formatUnlockTime(unlockedAt)}` };
  if (def.hidden) return { locked: true, text: '?', sub: null };
  return { locked: false, text: titleName(def, factionId), sub: '미해금' };
}

interface WearCtl { save: SaveData; faction: FactionConfig; changed: () => void }

function titleRow(def: TitleDef, factionId: string, unlockedAt: number | null, ctl: WearCtl): ListRow {
  const worn = wornTitle(ctl.save)?.id === def.id;
  const v = titleCellView(def, factionId, unlockedAt);
  const rk = titleRowKind(def, unlockedAt);
  const ic = icon(rk === 'unlocked' ? 'i-title' : rk === 'locked' ? 'i-lock' : 'i-unknown');
  const name = rk === 'hidden' ? '???' : v.text;
  const state = worn ? '착용 중' : rk === 'unlocked' ? '해금' : '미해금';
  return {
    label: rk === 'hidden' ? '숨겨진 칭호' : name,
    cls: `bha-mdrow--${rk}`,
    content: [ic, h('span', 'bha-mdrow__name', name), h('small', 'bha-mdrow__state', state)],
    detail: () => {
      const head = h('div', 'bha-mddetail__head');
      head.append(h('h2', 'bha-mddetail__title', name), h('span', rk === 'unlocked' ? 'bha-chip bha-chip--good' : 'bha-chip', state));
      const body = h('p', 'bha-mddetail__body');
      if (rk === 'hidden') body.append('조건 비공개');
      else {
        body.append(rk === 'unlocked' ? (v.sub ?? '') : TITLE_CONDITION_SOON);
      }
      if (rk === 'hidden') return [head, body];
      // 단 효과 · 달기/해제 (GDD 11-3)
      const fx = h('p', 'bha-mddetail__body', def.effects?.length ? `달면: ${uniqueFxLines(def.effects, ctl.faction, ownBlockOf(ctl.save)).join(' · ')}` : '효과 없음');
      fx.dataset.titleFx = '';
      if (rk !== 'unlocked') return [head, body, fx];
      // 히든 조건은 해금한 뒤에만 보인다 (GDD 11-3)
      const text = titleConditionText(def, factionId);
      const cond = text ? [h('p', 'bha-mddetail__body', `조건 · ${text}`)] : [];
      const locked = ctl.save.activeExpedition != null;
      const btn = button({ label: worn ? '해제' : '달기', variant: worn ? 'ghost' : 'primary', disabled: locked, onClick: () => { if (wearTitle(ctl.save, worn ? null : def.id)) ctl.changed(); } });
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
    const cond = titleConditionText(def, faction.id); // 해금 순간 조건도 공개 (GDD 11-3)
    showToast({ eyebrow: '칭호 해금', title: `${titleName(def, faction.id)}${cond ? ` — ${cond}` : ''}`, meta: '책장 > 칭호 도감에서 확인' }, base + i);
    u.seen = true;
  });
  persist();
}
