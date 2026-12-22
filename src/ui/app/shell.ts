// 화면 열기·화면 보관·재화 칩·우라하라 칩 (app.ts 에서 나눔, C.940)

import { getFaction } from '../../data/factions';
import { specialDungeonLabels, type FactionConfig, marketOf } from '../../engine/faction';
import { fullnessOfNest } from '../../engine/nest';
import { type SaveData, expireWanderer, holdWanderer, wandererHere } from '../../game';
import { setMountHook } from '../bha/dom';
import { setBgm } from '../bgm';
import type { BgmTrack } from '../../data/audio/bgm';
import { ScreenKeep, screenSig } from '../bha/screenKeep';
import { endScreen } from '../bha/screenScope';
import { wandererChip, type WandererChip } from '../bha/wandererChip';
import { cornerKindOf, placeCorner } from '../bha/corner';
import { showToast } from '../bha/nest';
import { openGachaAt } from '../gachaView';
import { setPetTraitShop } from '../petTraitPick';
import { ticketRefillText } from '../specialDungeonView';
import { ticketsLeft } from '../../engine/specialDungeon';
import { wandererRemainingMs } from '../../engine/wanderer';
import { shopView } from '../shopView';
import { trackFaction } from './labels';
import type { AppCtx } from './ctx';

/** 화면 열기·화면 보관·재화 칩·우라하라 칩 */
export function installShell(ctx: AppCtx): void {
  const { nav, dev, root } = ctx;
  /** 화면 하나를 스택에 쌓고 그린다 (그릴 때마다 창 스크롤을 맨 위로). 배경 음악(GDD 24-4): 둥지 메뉴 화면은 nest, 잠긴 흐름(전투·원정·연출)은 그 화면이 정한다(null) */
  const open = (id: string, render: () => void, locked = false, track: BgmTrack | null = locked ? null : 'nest') =>
    nav.push({ id, locked, render: () => { if (track) setBgm(track); render(); tickCorner(); root.scrollTop = 0; } }); // 재화 칩을 스타일 계산 전에 붙인다 — 아래 scrollTop 이 화면 전체 스타일·레이아웃을 한 번 계산하므로 그 뒤에 붙이면 두 번 계산 (C.881)

  // ── 화면 보관 (C.885 — 창 열 때 끊김 4차, GDD 17절): 상태·책장은 한 번 만든 화면을 들고 있다가, 세이브 내용이 글자 하나까지 같을 때만 다시 붙인다(만들기 JS 생략).
  //    서명 = 종족 + 세이브 전체 직렬화 — 무엇이든 바뀌면 새로 그린다(오래된 값 표시 없음). 세이브 객체가 바뀌면(슬롯 다시 읽기) 전부 버린다 ──
  const kept = new ScreenKeep<Element>({ current: () => root.firstElementChild, attach: (n) => { endScreen(root); for (const e of n.querySelectorAll('.bha-sel')) e.classList.remove('bha-sel'); root.replaceChildren(n); } }); // 옛 기기 초점 표시는 지운다
  (window as unknown as { __bhaKeep?: unknown }).__bhaKeep = kept.stats; // 점검용 (scripts/perf/open-windows.cjs 가 다시 붙임·새로 그림 횟수를 읽는다)
  let keptFor: SaveData | null = null;
  /** 미리 만들 때 쓰는 화면 밖 칸 */
  const prebuildBox = document.createElement('div');
  /** 보관 서명. live = 시간에 따라 바뀌는 글이 있는 상태(빈사 남은 시간)면 true → 보관하지 않는다. nest = 둥지 수치를 읽는 화면인가(책장은 읽지 않는다) */
  const keepSig = (s: SaveData, faction: FactionConfig, live = false, nest = true): string | null => {
    if (keptFor !== s) { kept.drop(); keptFor = s; }
    if (live) return null;
    return nest
      ? screenSig(faction.id, s, [Math.round(fullnessOfNest(s.nest)), Math.round(s.nest.condition), Math.round(s.nest.risk), Math.round(s.nest.bond)])
      : screenSig(faction.id, s, [], ['nest']);
  };
  const openKept = (id: string, sig: () => string | null, render: () => void): void => open(id, () => void kept.open(id, sig(), render));

  // ── 우라하라 남은 시간 칩 (GDD 5-5, C.549): 와 있는 동안 방·월드맵·시장·모험 준비 화면 머리 줄 오른쪽(누르면 시장 우라하라 창), 우라하라 창·모험 걷기·전투는 표시만.
  //    1초마다 남은 시간을 고치고, 15분이 지나면 떠나보낸다(런 로그 leave) — 앱을 껐다 켜도 실제 시각 기준. 화면이 바뀌면 바로 다시 붙인다 ──
  const WCHIP_TAP = new Set(['room', 'worldmap', 'market', 'expedition-plan']);
  const WCHIP_SHOW = new Set([...WCHIP_TAP, 'wanderer', 'expedition']);
  let wchip: WandererChip | null = null;
  let wchipTap = false;
  /** 우라하라 첫 안내(guides.ts)가 떠 있으면 마지막으로 본 때부터 지금까지를 머무는 시간에서 뺀다. 떠남 판정보다 먼저 부른다 (GDD 5-5) */
  const holdForGuide = (now = Date.now()): void => {
    if (!ctx.wandererHeld) return;
    holdWanderer(ctx.wandererHeld.save, ctx.wandererHeld.at, now);
    ctx.wandererHeld.at = now;
  };
  const tickWandererChip = (): void => {
    holdForGuide();
    const s = ctx.save;
    const now = Date.now();
    if (s && ctx.slot !== 0 && expireWanderer(s, now)) {
      ctx.persist();
      const top = nav.top?.id;
      if (top === 'wanderer') nav.back(); // 열려 있던 우라하라 창 → 시장(우라하라 없이 다시 그림)
      else if (top === 'room' || top === 'worldmap' || top === 'market') nav.top!.render();
    }
    tickCorner();
    // 자리: 걷기 = 오른쪽 위 버튼 줄 앞, 전투 = 위 오른쪽 시간·버튼 줄 앞 (겹치지 않게 그 줄 안에), 그 밖 = 오른쪽 위 재화 칸 안 왼쪽 (GDD 14-4 v6.242, C.561 — 옛 '우라하라 창 = 재화 줄 앞'도 이 칸)
    const corner = root.querySelector<HTMLElement>('.bha-corner');
    const inline = root.querySelector<HTMLElement>('.bha-exp__cornerrow, .bha-v2bar') ?? corner;
    const host = inline ?? root.querySelector<HTMLElement>(':scope > .bha-stage > .bha-app');
    const id = nav.top?.id ?? '';
    // 모험 결산 화면은 제 한 줄(C.558 wandererResultLine)이 남은 시간을 보이니 칩은 뺀다 (같은 시계 두 개 방지)
    const resultLine = !!root.querySelector('[data-wanderer-result]');
    if (!s || ctx.slot === 0 || !host || !WCHIP_SHOW.has(id) || !wandererHere(s, now) || resultLine) {
      wchip?.el.remove();
      wchip = null;
      return;
    }
    const tap = WCHIP_TAP.has(id);
    if (!wchip || wchip.el.parentElement !== host || tap !== wchipTap) {
      wchip?.el.remove();
      const faction = trackFaction(s);
      wchip = wandererChip(marketOf(faction).props.wanderer, wandererRemainingMs(s.shared.wanderer, now), tap ? () => goWanderer(faction, s) : undefined);
      wchipTap = tap;
      if (inline) host.prepend(wchip.el);
      else host.append(wchip.el);
    }
    wchip.set(wandererRemainingMs(s.shared.wanderer, now));
  };
  // ── 오른쪽 위 재화 칩 (GDD 14-4 v6.242, C.561): 모험 밖 모든 화면 = 골드·영옥, 수련장 화면들 = 수련권(지금 트랙), 특수던전 화면들 = 입장권 3종(누르면 이름). 화면이 바뀔 때·1초마다·저장할 때 고친다 ──
  const tickCorner = (): void => {
    const app = root.querySelector<HTMLElement>(':scope > .bha-stage > .bha-app');
    // 도감 다시 보기(C.570, data-screen 'replay') = 연출 화면이라 칩 없음
    const kind = ctx.save && ctx.slot !== 0 && app?.dataset.screen !== 'replay' ? cornerKindOf(nav.top?.id) : null;
    if (!app || !kind) return void root.querySelector('.bha-corner')?.remove();
    const s = ctx.save!;
    const labels = specialDungeonLabels(getFaction(s.factionId)), names = labels.tickets;
    placeCorner(app, kind, s, { names, onTap: (k) => showToast({ eyebrow: labels.name, title: `${names[k]} ${ticketsLeft(s.tower.tickets, k, Date.now())}장`, meta: ticketRefillText(k, Date.now()) }, 0, 2400) });
  };
  // 창 열 때 끊김 (C.881): 재화 칩을 그 화면의 첫 스타일 계산 전에 붙인다 — 나중에(변화 감시 뒤) 붙이면 화면 전체 스타일을 한 번 더 계산했다(상태 화면 약 +34ms, CPU 6배 느림).
  // ① 화면을 붙이는 순간(mountApp — 화면 코드가 그리는 도중 크기를 재기 전) ② 화면을 다 그린 뒤(data-screen 으로 칩 종류가 갈리는 특수던전 탭)
  setMountHook((_app, mounted) => { if (mounted === root) tickCorner(); });
  nav.onRendered = () => tickCorner();
  /** 칩을 누름: 시장의 우라하라 창으로 (시장에 있으면 창만 연다) */
  const goWanderer = (faction: FactionConfig, s: SaveData): void => {
    if (!wandererHere(s)) return;
    if (nav.top?.id !== 'market') ctx.openMarket(faction, s);
    open('wanderer', () => shopView(dev, faction, s, { persist: ctx.persist, mode: 'wanderer' }));
  };
  /** 펫 창 [뽑기 상점] = 펫 특성 뽑기 배너로 (뒤로 = 있던 화면) */
  setPetTraitShop(() => {
    const s = ctx.save;
    if (!s) return;
    openGachaAt('gacha-pet-trait');
    open('shop', () => shopView(dev, trackFaction(s), s, { persist: ctx.persist, kind: 'trait', onWear: () => ctx.dress(s.wear), onClose: () => nav.back() }));
  });
  window.setInterval(tickWandererChip, 1000);
  new MutationObserver(() => tickWandererChip()).observe(root, { childList: true });

  Object.assign(ctx, { open, kept, prebuildBox, keepSig, openKept, tickCorner, holdForGuide } satisfies Partial<AppCtx>);
}
