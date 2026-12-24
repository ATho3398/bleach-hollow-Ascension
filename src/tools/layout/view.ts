// 'UI 배치' 탭 (C.978, GDD 17-5): 게임 화면을 그대로 띄워 끌어 옮긴다. 게임 CSS 가 툴 화면과 섞이지 않게 안쪽 화면(tools/layout.html)에 띄우고, 편집본은 LayoutStore 가 쥔다.
import { splitPath } from '../../config/patch/core';
import { normalizeDraft } from '../../ui/bha/layoutDraft';
import type { LayoutFrame, LayoutHost } from '../../ui/bha/layoutTool';
import { artStem } from '../../data/art/files';
import { el } from '../../ui/bha/dom';
import { pickOldPic } from '../art/history';
import type { ToolTab } from '../ctx';

declare global {
  interface Window {
    /** 안쪽 화면이 부른다: 준비되면 화면을 넘기고 편집본을 받는다 */
    bhaLayoutHost?: { host: LayoutHost; ready(frame: LayoutFrame): void };
  }
}

export const layoutTab: ToolTab = {
  id: 'layout', name: 'UI 배치',
  mount(box, ctx) {
    const { layout, draft, catalog } = ctx;
    let frame: LayoutFrame | null = null;
    let want: string | undefined;
    let own = false;
    let stale = false;
    const host: LayoutHost = {
      draft: () => normalizeDraft(JSON.parse(JSON.stringify(layout.mine))),
      save(d, label) {
        own = true;
        try {
          return layout.set(d, label);
        } finally {
          own = false;
        }
      },
      rename(factionId, namePath, name) {
        const path = `data/factions/${factionId}#${namePath}`;
        if (!catalog.byPath.has(path)) return false;
        own = true;
        try {
          draft.set([path], name);
        } finally {
          own = false;
        }
        return true;
      },
      values: () => Object.fromEntries(Object.entries(draft.mine.values).filter(([p]) => splitPath(p)?.tree.startsWith('data/factions/')).map(([p, e]) => [p, e.v])),
      async oldPic(artKey, name) {
        const pic = await pickOldPic(artStem(artKey), name);
        return pic ? toDataUrl(pic.bytes, pic.ext) : null;
      },
      sent: layout.sent,
    };
    window.bhaLayoutHost = {
      host,
      ready(f) {
        frame = f;
        wait.remove();
        if (want) f.open(want);
        want = undefined;
      },
    };
    const wait = el('p', 'bha-pt-note bha-pt-empty', '게임 화면을 띄우는 중입니다.');
    const view = el('iframe', 'bha-pt-frame');
    view.title = 'UI 배치';
    view.src = new URL('layout.html', location.href).href;
    box.append(wait, view);
    const changed = (): void => {
      if (own) return;
      if (box.hidden) stale = true; // 안 보이는 동안은 크기를 못 재니 볼 때 다시 그린다
      else frame?.refresh();
    };
    layout.onChange(changed);
    draft.onChange(changed);
    return {
      show(item) {
        if (!frame) want = item;
        else if (item) frame.open(item);
        else if (stale) frame.refresh();
        stale = false;
      },
    };
  },
};

function toDataUrl(bytes: Uint8Array, ext: string): Promise<string> {
  return new Promise((ok, bad) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => bad(r.error);
    r.readAsDataURL(new Blob([bytes as BlobPart], { type: `image/${ext}` }));
  });
}
