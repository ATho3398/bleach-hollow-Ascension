// 뽑기 상점 뽑기 화면 (GDD 5-3 v6.649, C.931 — 사용자 2026-12-22 "가챠상점 ui이런식으로 하라고": 옛 '큰 카드 2장 → 뽑기 창' 2단계를 한 화면으로).
// 왼쪽 세로 패널 = 상점 이름 + 뽑기 배너 목록(세로 스크롤) · 오른쪽 = 고른 뽑기의 큰 장면(시장 배경 + 멈춘 가라퐁 + 제목·한 줄 + [상세 확률]·[닫기] + 오른쪽 아래 [1회][10회]).
// 배너를 누르면 오른쪽 장면만 바뀐다. 재화 칩은 화면 공용 오른쪽 위 칩(bha/corner.ts — 자리 고정). 판정·뽑기·확률은 src/gachaDraw.ts, 모양은 data/shop/gacha.json. 종족 분기 없음.
import { numText } from '../numText';
import { JADE_NAME, TRADE_CURRENCY_NAME } from '../data/economy';
import { GEAR_GRADE_NAMES } from '../data/gear';
import { GACHA_KINDS, GACHA_LOOKS, getGoldItem, type GachaLook } from '../data/shop';
import { marketOf, type FactionConfig } from '../engine/faction';
import { detachEffectText, getDetachTrait, tierGrade } from '../engine/traitShop';
import { markGuideDone } from '../engine/tutorial';
import { parseEngraveId } from '../engine/weapon';
import type { SaveData } from '../game';
import { drawGacha, gachaBall, gachaConfirmText, gachaDrawState, gachaLine, gachaOdds, GACHA_DRAW_COUNTS, oddsText, type GachaDrawState } from '../gachaDraw';
import { goldGate, goldRows, type BuyResult, type ShopRow } from '../shop';
import { gateOpen } from '../unlockGate';
import { button, h, icon, mountApp } from './bha/dom';
import type { Device } from './bha/device';
import { iconArt, itemDialog } from './bha/itemUi';
import { showToast } from './bha/nest';
import { rewardGrid, type RewardItem } from './bha/rewardGrid';
import { sceneBox } from './bha/room';
import { confirmDialog } from './confirmDialog';
import { gachaFxReduced, gachaIdleScene, playGachaFx, preloadGachaFx } from './gachaFx';
import { showGuide, tileDrawCard } from './guideView';
import { petTraitArt } from './petTraitPick';
import { rewardItemOf } from './rewardItems';
import { petTraitGroup, petTraitTier } from '../engine/pet';
import { petTraitName, petTraitText } from '../inventory';
import { engraveEffectText } from '../weapon';

export interface GachaViewHandlers {
  /** 상점 이름 (종족 설정 market.props) */
  title: string;
  persist: () => void;
  onClose: () => void;
}

const CUR_ICON: Record<ShopRow['currency'], string> = { gold: 'v2-coin', jade: 'v2-gem' };
/** 마지막으로 본 뽑기 (다시 열면 그 배너) */
let lastPick: string | null = null;
/** 다음에 뽑기 상점을 열 때 이 뽑기부터 (펫 창 [뽑기 상점]) */
export function openGachaAt(id: string): void {
  lastPick = id;
}

const lookOf = (id: string): GachaLook => GACHA_LOOKS[getGoldItem(id)!.kind]!;

/** 뽑기 줄 (GACHA_KINDS 순서) — 늘 지금 세이브로 다시 만든다 */
export function gachaRows(save: SaveData, faction: FactionConfig): ShopRow[] {
  const rows = goldRows(save, faction);
  return GACHA_KINDS.flatMap((k) => rows.filter((r) => getGoldItem(r.id)?.kind === k));
}

/** 뽑은 것 하나의 결과 칸 (네 뽑기 공통): 그림 + 이름, 처음 얻은 것 NEW! · 이미 가진 것 ×n. 누르면 말풍선에 효과 */
export function gachaResultItem(faction: FactionConfig, save: SaveData, x: BuyResult & { ok: true }, i: number): RewardItem {
  const own = { count: null, ...(x.owned ? { owned: x.owned, have: `보유 ${x.owned}개` } : {}) };
  if (x.tile) {
    const it = rewardItemOf(faction, save, { kind: 'tile', id: x.tile, n: 1 });
    return { ...it, ...own, key: `${it.key}#${i}`, label: it.name };
  }
  if (x.engrave) {
    const it = rewardItemOf(faction, save, { kind: 'engrave', id: x.engrave, n: 1 });
    const label = engraveEffectText(x.engrave, faction.id).replace('장착 블록 등장 확률', '블록 확률'); // 칸에는 짧은 이름, 말풍선은 그대로
    return { ...it, ...own, key: `${it.key}#${i}`, label, grade: parseEngraveId(x.engrave)!.grade };
  }
  if (x.petTrait) {
    const { kind } = x.petTrait;
    const base = petTraitName(kind, faction.id);
    const name = petTraitGroup(kind) === 'elem' ? base.replace(/ 피해$/, ' 속성 피해') : base;
    return { ...own, key: `petTrait:${kind}#${i}`, name, label: name, art: () => petTraitArt(kind, faction.id), grade: petTraitTier(kind), kind: '펫 공통 특성', effect: petTraitText(kind, 0, faction.id) };
  }
  const t = x.trait ? getDetachTrait(x.trait) : undefined;
  const name = t?.name ?? x.detail;
  return { ...own, key: `trait:${x.trait ?? i}#${i}`, name, label: name, art: () => iconArt('i-slot'), kind: t ? `${GEAR_GRADE_NAMES[tierGrade(t.tier)]} 특성` : '특성', effect: t ? detachEffectText(t) : x.detail, ...(t ? { grade: tierGrade(t.tier) } : {}) };
}

export function gachaView(dev: Device, faction: FactionConfig, save: SaveData, hd: GachaViewHandlers): void {
  const gated = (id: string): boolean => {
    const gate = goldGate(getGoldItem(id)!);
    return gate !== null && !gateOpen(save, gate);
  };

  // ── 왼쪽: 상점 이름 + 배너 목록 ──
  const banner = (row: ShopRow): HTMLButtonElement => {
    const b = h('button', 'bha-gacha__banner');
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.dataset.gacha = row.id;
    const lock = gated(row.id);
    b.classList.toggle('is-locked', lock);
    const text = h('span', 'bha-gacha__bannertext');
    text.append(h('b', 'bha-gacha__bannername', row.name));
    const sub = lock ? row.lock : row.have;
    if (sub) text.append(h('small', 'bha-gacha__bannersub', sub));
    b.append(icon(lock ? 'i-lock' : lookOf(row.id).icon), text);
    b.onclick = () => pick(row.id);
    return b;
  };

  // ── 오른쪽: 고른 뽑기의 장면 ──
  const stageOf = (row: ShopRow): HTMLElement => {
    const look = lookOf(row.id);
    const locked = gated(row.id);
    const stage = h('section', `bha-gacha__stage${locked ? ' is-locked' : ''}`);
    stage.dataset.gachaStage = row.id;
    stage.setAttribute('role', 'tabpanel');
    stage.setAttribute('aria-label', row.name);
    const bg = sceneBox(marketOf(faction));
    bg.classList.add('bha-gacha__bg');
    bg.style.backgroundPosition = `${look.bg.x}% ${look.bg.y}%`;
    bg.setAttribute('aria-hidden', 'true');

    const art = gachaIdleScene(); // 가운데 = 멈춘 가라퐁 (종류와 상관없이 같다, C.955)

    const top = h('div', 'bha-gacha__top');
    const odds = button({ label: '상세 확률', size: 'small', onClick: () => openOdds(row) });
    odds.dataset.act = 'gacha-odds';
    const close = button({ label: '닫기', iconOnly: true, icon: 'i-close', size: 'small', onClick: hd.onClose });
    close.dataset.act = 'gacha-close';
    top.append(odds, close);

    const titles = h('div', 'bha-gacha__titles');
    titles.append(h('h2', 'bha-gacha__name', row.name), h('p', 'bha-gacha__line', gachaLine(save, row.id)));

    // 못 뽑는 이유 한 줄: 둘 다 막혔으면 처음부터, 하나만 막혔으면 그 버튼을 누를 때 (옛 뽑기 창과 같은 규칙)
    const states = GACHA_DRAW_COUNTS.map((n) => gachaDrawState(save, faction, row.id, n));
    const why = h('p', 'bha-gacha__why', states[0]!.reason ?? '');
    why.setAttribute('role', 'status');
    why.hidden = !states.every((s) => s.reason);
    const acts = h('div', 'bha-gacha__acts');
    for (const st of states) {
      const b = button({ variant: 'primary', onClick: () => {
        if (!st.reason) return askDraw(row, st);
        why.textContent = st.reason;
        why.hidden = false;
      } });
      b.append(h('span', '', `${st.want}회${st.n < st.want ? ` · 남은 ${st.n}회` : ''}`), icon(CUR_ICON[row.currency]), h('b', 'bha-num', st.total === null ? '—' : numText(st.total))); // C.921 특성 = 남은 수만큼
      b.setAttribute('aria-label', `${row.name} ${st.want}회${st.n < st.want ? `, 남은 ${st.n}회` : ''}, ${row.currency === 'jade' ? JADE_NAME : TRADE_CURRENCY_NAME} ${st.total === null ? '—' : numText(st.total)}`);
      b.dataset.act = `draw-${st.want}`;
      if (st.reason) {
        b.classList.add('is-disabled');
        b.setAttribute('aria-disabled', 'true');
      }
      acts.append(b);
    }
    const foot = h('div', 'bha-gacha__foot');
    foot.append(why, acts);
    stage.append(bg, art, top, titles, foot);
    return stage;
  };

  const openOdds = (row: ShopRow): void => {
    const box = h('div', 'bha-gachaodds');
    box.dataset.gachaOdds = row.id;
    for (const part of gachaOdds(save, row.id)) {
      const sec = h('section', 'bha-gachaodds__part');
      sec.append(h('h4', `bha-gachaodds__title${part.grade ? ` is-grade-${part.grade}` : ''}`, part.title));
      if (part.note) sec.append(h('p', 'bha-gachaodds__note', part.note));
      const dl = h('dl', 'bha-gachaodds__rows');
      for (const r of part.rows) {
        const line = h('div', `bha-gachaodds__row${r.grade ? ` is-grade-${r.grade}` : ''}`);
        line.append(h('dt', '', r.name), h('dd', 'bha-num', oddsText(r.p)));
        dl.append(line);
      }
      sec.append(dl);
      box.append(sec);
    }
    itemDialog({ heading: '상세 확률', id: `gacha-odds:${row.id}`, name: row.name, desc: '', art: iconArt(lookOf(row.id).icon), content: [box], cls: 'bha-gachaoddsmodal', actions: [] });
  };

  const askDraw = (row: ShopRow, st: GachaDrawState): void => {
    const t = gachaConfirmText(row.name, st.n, st.total ?? 0, row.currency);
    confirmDialog({ title: t.title, body: t.body, yes: '뽑기', no: '아니요', onYes: () => runDraw(row, st.want) });
  };

  /** 연출 재생 중 — 끝나 결과 창이 뜰 때까지 다시 뽑지 않는다 */
  let drawing = false;
  const runDraw = (row: ShopRow, want: number): void => {
    if (drawing) return;
    const r = drawGacha(save, faction, row.id, want);
    if (!r.ok) {
      showToast({ eyebrow: hd.title, title: '뽑을 수 없습니다', meta: r.reason }, 0, 2600);
      return render();
    }
    hd.persist();
    render();
    // 첫 타일 뽑기면 타일 안내 (한 번 — GDD 64장 2번)
    const after = (): void => {
      if (!r.results.some((x) => x.tile) || save.help.guides['tile-draw'] === 'done') return;
      markGuideDone(save.help, 'tile-draw');
      hd.persist();
      showGuide(faction, 'tile-draw');
    };
    // 결과·저장은 위에서 끝났다 — 가라퐁 연출(C.932, 횟수와 상관없이 1번) 뒤 결과 창만 낸다
    drawing = true;
    playGachaFx(main.querySelector<HTMLElement>('.bha-gacha__stage')!, gachaBall(r.results, save.factionId), () => {
      drawing = false;
      showResult(row, r.results, after);
    });
  };

  const showResult = (row: ShopRow, results: (BuyResult & { ok: true })[], after: () => void): void => {
    const one = results[0];
    if (results.length === 1 && one?.tile) { tileDrawCard(faction, one.tile, save.tiles.collection[one.tile] ?? 1, after); return; } // 타일 1회 = 카드 한 장 뒤집기
    const items = results.map((x, i) => gachaResultItem(faction, save, x, i));
    const content = rewardGrid(items, { label: '뽑은 것' });
    content.dataset.gachaResult = String(items.length);
    confirmDialog({ title: `${row.name} ${items.length}회 결과`, cls: 'bha-gacharesult', content, single: true, yes: '확인', onYes: after, onNo: after, onCancel: after });
  };

  const side = h('aside', 'bha-gacha__side');
  const list = h('div', 'bha-gacha__list');
  list.setAttribute('role', 'tablist');
  list.setAttribute('aria-orientation', 'vertical');
  list.setAttribute('aria-label', '뽑기 종류');
  side.append(h('h1', 'bha-gacha__shop', hd.title), list);
  const main = h('div', 'bha-gacha__main');

  /** 오른쪽 장면만 바꾼다 (배너는 켜짐 표시만) */
  const pick = (id: string): void => {
    const row = gachaRows(save, faction).find((r) => r.id === id);
    if (!row) return;
    lastPick = id;
    for (const b of list.querySelectorAll<HTMLElement>('[data-gacha]')) {
      const on = b.dataset.gacha === id;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', String(on));
    }
    main.replaceChildren(stageOf(row));
    dev.refresh();
  };
  /** 배너(보유 수·잠김)와 장면을 지금 세이브로 */
  const render = (): void => {
    const rows = gachaRows(save, faction);
    list.replaceChildren(...rows.map(banner));
    pick(rows.find((r) => r.id === lastPick)?.id ?? rows[0]!.id);
  };
  const app = mountApp(dev.view, { cls: 'bha-lcdpage bha-gacha' }, side, main);
  app.dataset.shop = 'trait';
  app.dataset.tab = 'gacha';
  render();
  if (!gachaFxReduced()) void preloadGachaFx(); // 연출 그림을 미리 받아 둔다
}
