// 툴 껍데기와 탭 사이 약속 (C.976 · C.978, GDD 17-5 · docs/tools/patch-tool.md). 새 탭 = ToolTab 하나를 만들어 main.ts 의 TABS 에 한 줄.
import type { ArtStore } from './art/store';
import type { LayoutStore } from './layout/store';
import type { Undo } from './shared/undo';
import type { Catalog } from './values/catalog';
import type { Draft } from './values/draft';

export interface ToolCtx {
  catalog: Catalog;
  /** 편집본 셋: 수치·문구 / UI 배치 / 그림 — 저장·되돌리기·해보기·반영은 껍데기와 [게임에 반영]이 한꺼번에 한다 */
  draft: Draft;
  layout: LayoutStore;
  art: ArtStore;
  undo: Undo;
  /** 다른 탭으로 (item = 그 물건 카드를 연다) */
  go(tab: string, item?: string): void;
  toast(text: string, tone?: 'ok' | 'warn' | 'fail'): void;
  /** 확인 창 */
  ask(title: string, body: string, yes: string): Promise<boolean>;
  /** 고친 값으로 게임을 새 탭에 연다 */
  tryOut(): void;
  /** 아직 게임에 없는 변경 수 */
  pending(): number;
}
export interface ToolTab {
  id: string;
  name: string;
  /** 처음 열 때 한 번. 돌려준 show 는 탭을 볼 때마다 (item = 열어 달라는 물건) */
  mount(box: HTMLElement, ctx: ToolCtx): { show(item?: string): void };
}
