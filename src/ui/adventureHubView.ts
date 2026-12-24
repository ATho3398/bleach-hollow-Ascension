// 모험 첫 화면 = 카드 2장 [스토리 모험][무한 모험] (GDD 6-2 — 사용자 2026-12-24 "그리고 모험 누르면 스토리 모험, 무한 모험 2개 카드식으로 띄우고 선택해서 들어가게 하자.")
//  - 특수던전 첫 화면과 같은 카드 부품(hubCard). 스토리 = 챕터 맵, 무한 = 이 화면 위 무한 모험 창(departWindow.ts openEndless)
//  - 마지막에 출발한 쪽 카드가 골라진 채로 열린다(모험 기억 — data-dev-start = 기기 선택 시작 자리)
//  - 장면 그림: 스토리 = 지금 챕터의 사냥터 배경, 무한 = 종족 설정 worldmap.endlessArt — 종족 id 분기 없음
import { chapterName, getChapter } from '../data/adventure';
import { frontierStage, hardModeOpen, type AdventureMode } from '../engine/adventure';
import { endlessUnlocked, isEndlessClear } from '../engine/endless';
import { groundBgId, worldMapOf, type FactionConfig } from '../engine/faction';
import type { SaveData } from '../game';
import { button, el, mountApp } from './bha/dom';
import { hubCardRow, type HubCard } from './bha/hubCard';
import { selectLast } from './bha/lcdpage';
import { DIFF_NAMES } from './chapterMapView';
import { ENDLESS_NAME, STORY_NAME } from './departWindow';

export interface AdventureHubCard extends HubCard { id: AdventureMode }

/** 카드 2장 (순수). recommended = 무한 모험 추천 난이도 · lockText = 무한 모험 여는 조건(잠겼을 때만 쓴다) */
export function adventureHubCards(faction: FactionConfig, save: Pick<SaveData, 'adventure' | 'endless' | 'rebirth'>, o: { recommended: number; lockText: string }): AdventureHubCard[] {
  const a = save.adventure;
  const diff = a.last.diff === 'hard' && hardModeOpen(a) ? 'hard' : 'normal'; // 챕터 맵이 열리는 갈래와 같게
  const st = frontierStage(a, diff);
  const ch = getChapter(st.chapter)!;
  const best = Math.max(0, ...Object.entries(save.endless.levels).filter(([, r]) => isEndlessClear(r)).map(([d]) => Number(d)));
  const open = endlessUnlocked(save.rebirth.count);
  return [
    { id: 'story', name: STORY_NAME, sub: `${diff === 'hard' ? `${DIFF_NAMES.hard} ` : ''}${st.id} · ${chapterName(ch, faction.storyNames)}`, icon: 'i-dex', art: groundBgId(faction, ch.groundId) },
    { id: 'endless', name: ENDLESS_NAME, sub: !open ? '잠김' : best > 0 ? `최고 난이도 ${best}` : `추천 난이도 ${o.recommended}`, icon: 'i-loop', art: worldMapOf(faction).endlessArt, ...(open ? {} : { lockText: o.lockText }) },
  ];
}

/** 처음 골라져 있을 카드: 마지막에 출발한 쪽 (잠긴 무한 모험이면 스토리) */
export function hubStartCard(save: Pick<SaveData, 'adventure' | 'rebirth'>): AdventureMode {
  return save.adventure.memory.mode === 'endless' && endlessUnlocked(save.rebirth.count) ? 'endless' : 'story';
}

export interface AdventureHubHandlers {
  recommended: number;
  lockText: string;
  onStory: () => void;
  onEndless: () => void;
  /** 잠긴 무한 모험을 눌렀다 */
  onLocked: () => void;
  onHelp: () => void;
}

export function adventureHubView(root: HTMLElement, faction: FactionConfig, save: SaveData, h: AdventureHubHandlers): void {
  const title = worldMapOf(faction).places.adventure;
  const row = hubCardRow(title, adventureHubCards(faction, save, h), (c) => (c.lockText ? h.onLocked() : c.id === 'endless' ? h.onEndless() : h.onStory()));
  row.querySelector(`[data-hub="${hubStartCard(save)}"]`)?.setAttribute('data-dev-start', '');
  const head = el('header', 'bha-exp__head bha-depart-head bha-sdg__head');
  const help = button({ label: '도움말', icon: 'i-help', iconOnly: true, variant: 'ghost', size: 'small', onClick: h.onHelp });
  head.append(el('h2', 'bha-plan__title', title), selectLast(help));
  const app = mountApp(root, { cls: 'bha-lcdpage bha-tower bha-thall bha-sdg-hub bha-adv-hub' }, head, row);
  app.dataset.screen = 'adventure-hub';
}
